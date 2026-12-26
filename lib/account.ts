/** Recovery, data export and deletion for signed-up accounts. */
import { q, tx } from "./db";
import { toExport } from "./importers";
import { log } from "./log";
import { appLink, sendMail } from "./mail";
import { getBank, getQuiz } from "./quizzes";
import { checkPassword, hashPassword, newToken, sha } from "./security";
import { removeFile } from "./storage";

type Purpose = "verify" | "reset";

async function sendLink(userId: string, email: string, purpose: Purpose) {
  const token = newToken();
  await q(`delete from email_tokens where user_id=$1 and purpose=$2`, [userId, purpose]); // only the newest link works
  await q(`insert into email_tokens(token_hash,user_id,purpose,expires_at) values($1,$2,$3,now()+$4::interval)`,
    [sha(token), userId, purpose, purpose === "reset" ? "1 hour" : "3 days"]);
  // the token sits after '#', so it never reaches a server log
  const link = appLink(`/${purpose}#${token}`);
  await sendMail(email, purpose === "reset" ? "Reset your QuizMela password" : "Confirm your QuizMela email",
    `${purpose === "reset" ? "Set a new password" : "Confirm this address"} by opening this link:\n\n${link}\n\nIf you didn't ask for this, ignore this email.`);
}

/** Mail failures are logged, never shown: the answer must not reveal whether an account exists. */
export const sendVerification = (userId: string, email: string) =>
  sendLink(userId, email, "verify").catch((e) => log("mail_failed", { purpose: "verify", message: e.message }, "error"));

export function requestReset(email: string) {
  // not awaited by the caller, so response time doesn't reveal it either
  return q(`select id from users where email=$1`, [email])
    .then(([u]) => u && sendLink(u.id, email, "reset"))
    .catch((e) => log("mail_failed", { purpose: "reset", message: e.message }, "error"));
}

const take = async (token: string, purpose: Purpose) =>
  (await q<{ user_id: string }>(`delete from email_tokens where token_hash=$1 and purpose=$2 and expires_at>now() returning user_id`, [sha(token), purpose]))[0]?.user_id;

export async function verifyEmail(token: string) {
  const id = await take(token, "verify");
  if (id) await q(`update users set email_verified_at=now() where id=$1`, [id]);
  return !!id;
}

/** Sets a new password and signs out every device. */
export async function setPassword(userId: string, password: string) {
  const hash = await hashPassword(password);
  await tx(async (c) => {
    await c.query(`update users set password_hash=$2 where id=$1`, [userId, hash]);
    await c.query(`delete from auth_sessions where user_id=$1`, [userId]);
    await c.query(`delete from email_tokens where user_id=$1 and purpose='reset'`, [userId]);
  });
}

export async function resetPassword(token: string, password: string) {
  const id = await take(token, "reset");
  if (!id) return false;
  await setPassword(id, password);
  await q(`update users set email_verified_at=coalesce(email_verified_at,now()) where id=$1`, [id]); // they read the mailbox
  return true;
}

export async function passwordMatches(userId: string, password: string) {
  const [u] = await q(`select password_hash from users where id=$1`, [userId]);
  return !!u && checkPassword(password, u.password_hash);
}

export const signOutEverywhere = (userId: string) => q(`delete from auth_sessions where user_id=$1`, [userId]);

/** Everything the account holds, as one JSON document. */
export async function exportData(userId: string) {
  const rows = (sql: string) => q(sql, [userId]);
  const quizzes = [];
  for (const { id } of await rows(`select id from quizzes where owner_id=$1 order by updated_at`)) quizzes.push(toExport((await getQuiz(id, userId))!));
  return {
    exportedAt: new Date().toISOString(),
    account: (await rows(`select email,name,role,created_at,email_verified_at from users where id=$1`))[0],
    playerProfile: (await rows(`select nickname,avatar,frame,theme,public,xp,created_at from player_profiles where user_id=$1`))[0] ?? null,
    quizzes,
    questionBank: await getBank(userId),
    media: await rows(`select name,'/uploads/'||file as url,kind,size,created_at from media_assets where owner_id=$1`),
    hostedGames: await rows(`select g.snapshot->>'title' as title, g.created_at, g.phase, (select count(*)::int from participants p where p.session_id=g.id) players from game_sessions g where host_id=$1 order by created_at`),
    gamesPlayed: await rows(`select title,category,mode,score,place,players,correct,graded,finished_at from player_games where user_id=$1 order by finished_at`),
    achievements: await rows(`select code,at from user_achievements where user_id=$1`),
    classes: await rows(`select g.name, coalesce(json_agg(m.name) filter (where m.name is not null),'[]') members from class_groups g left join class_members m on m.group_id=g.id where g.owner_id=$1 group by g.id`),
    homework: await rows(`select h.snapshot->>'title' as title, h.created_at, h.closes_at, coalesce(json_agg(json_build_object('nickname',a.nickname,'score',a.score,'correct',a.correct)) filter (where a.id is not null),'[]') results from homework h left join homework_attempts a on a.homework_id=h.id where h.owner_id=$1 group by h.id`),
    scoringPresets: await rows(`select name,rules from scoring_presets where owner_id=$1`),
    tournaments: await rows(`select name,description,format,status,created_at from tournaments where organizer_id=$1`),
    aiSources: await rows(`select kind,name,size,created_at from ai_sources where owner_id=$1`),
    aiProjects: await rows(`select title,topic,items,created_at from ai_projects where owner_id=$1`),
  };
}

/** Deletes the account and everything it owns. Other people's games keep the scores, without the name. */
export async function deleteAccount(userId: string): Promise<string | null> {
  const [live] = await q(`select 1 from game_sessions where host_id=$1 and phase not in ('finished','cancelled') limit 1`, [userId]);
  if (live) return "End your live games before deleting the account";
  const files = await q<{ file: string }>(`select file from media_assets where owner_id=$1 union all select file from ai_sources where owner_id=$1 and file<>''`, [userId]);
  await tx(async (c) => {
    const anon = `'Deleted player ' || left(id::text, 4)`;
    await c.query(`update participants set nickname=${anon} where user_id=$1`, [userId]);
    await c.query(`update tournament_members set name=${anon} where user_id=$1`, [userId]);
    await c.query(`delete from class_members where person=$1`, [`u:${userId}`]);
    await c.query(`delete from users where id=$1`, [userId]);
  });
  // someone who copied a public quiz still points at its pictures: those files stay
  for (const { file } of files) {
    const [used] = await q(`select 1 where exists(select 1 from questions where image_url=$1 or video_url=$1)
      or exists(select 1 from quizzes where cover_url=$1) or exists(select 1 from answer_options where image_url=$1)`, [`/uploads/${file}`]);
    if (!used) await removeFile(file).catch((e) => log("file_cleanup_failed", { file, message: e.message }, "error"));
  }
  log("account_deleted", {});
  return null;
}
