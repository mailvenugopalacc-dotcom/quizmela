create extension if not exists pgcrypto;
create table if not exists users(
  id uuid primary key default gen_random_uuid(), email text not null unique, name text not null,
  password_hash text not null, role text not null default 'host' check(role in ('host','admin')), created_at timestamptz not null default now());
create table if not exists auth_sessions(
  token_hash text primary key, user_id uuid not null references users on delete cascade, expires_at timestamptz not null);
create table if not exists quizzes(
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references users on delete cascade,
  title text not null, description text not null default '', category text not null default '', tags text[] not null default '{}',
  status text not null default 'draft' check(status in ('draft','published')), theme text not null default 'dark',
  settings jsonb not null default '{}', updated_at timestamptz not null default now());
create index if not exists quizzes_owner on quizzes(owner_id, updated_at desc);
-- quiz_id null = question bank entry
create table if not exists questions(
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references users on delete cascade,
  quiz_id uuid references quizzes on delete cascade, position int not null default 0, type text not null,
  text text not null default '', image_url text not null default '', video_url text not null default '',
  time_limit int not null check(time_limit between 5 and 120), points int not null check(points between 0 and 2000),
  explanation text not null default '', difficulty text not null default 'medium');
create index if not exists questions_quiz on questions(quiz_id, position);
create index if not exists questions_bank on questions(owner_id) where quiz_id is null;
create table if not exists answer_options(
  id uuid primary key default gen_random_uuid(), question_id uuid not null references questions on delete cascade,
  position int not null, text text not null, is_correct boolean not null default false);
create index if not exists options_question on answer_options(question_id, position);

-- live data: a session holds a frozen snapshot of the quiz
create table if not exists game_sessions(
  id uuid primary key default gen_random_uuid(), pin char(6) not null, host_id uuid not null references users on delete cascade,
  quiz_id uuid references quizzes on delete set null, snapshot jsonb not null,
  phase text not null default 'lobby', q_index int not null default -1, phase_ends_at timestamptz, paused_ms int,
  allow_late_join boolean not null default false, created_at timestamptz not null default now(), ended_at timestamptz);
create unique index if not exists active_pin_live on game_sessions(pin) where phase not in ('finished','cancelled');
drop index if exists active_pin; -- older name, did not know about cancelled games
create index if not exists sessions_host on game_sessions(host_id, created_at desc);
create table if not exists participants(
  id uuid primary key default gen_random_uuid(), session_id uuid not null references game_sessions on delete cascade,
  nickname text not null, token_hash text not null unique, score int not null default 0,
  streak int not null default 0, best_streak int not null default 0, kicked boolean not null default false,
  joined_at timestamptz not null default now());
create unique index if not exists participant_name on participants(session_id, lower(nickname)) where not kicked;
create table if not exists participant_answers(
  participant_id uuid not null references participants on delete cascade, session_id uuid not null references game_sessions on delete cascade,
  q_index int not null, response jsonb not null, response_ms int not null, is_correct boolean, points int not null default 0,
  primary key(participant_id, q_index));
create index if not exists answers_session on participant_answers(session_id, q_index);
create table if not exists scores(
  session_id uuid not null references game_sessions on delete cascade, participant_id uuid not null references participants on delete cascade,
  q_index int not null, score int not null, rank int not null, primary key(participant_id, q_index));
create index if not exists scores_session on scores(session_id, q_index, rank);
create table if not exists game_events(
  id bigserial primary key, session_id uuid not null references game_sessions on delete cascade,
  type text not null, payload jsonb not null default '{}', at timestamptz not null default now());
create index if not exists events_session on game_events(session_id, id);
create table if not exists achievements(
  participant_id uuid not null references participants on delete cascade, code text not null, primary key(participant_id, code));
alter table participants add column if not exists avatar smallint not null default 0;

-- Phase 3
alter table quizzes add column if not exists cover_url text not null default '';
alter table quizzes add column if not exists difficulty text not null default 'medium';
alter table quizzes add column if not exists visibility text not null default 'private';
create index if not exists quizzes_public on quizzes(updated_at desc) where visibility='public' and status='published';
-- null time/points = use the quiz default
alter table questions alter column time_limit drop not null;
alter table questions alter column points drop not null;
alter table questions add column if not exists shuffle boolean;
alter table questions add column if not exists category text not null default '';
alter table questions add column if not exists extras jsonb not null default '{}';
alter table answer_options add column if not exists image_url text not null default '';
create table if not exists media_assets(
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references users on delete cascade,
  name text not null, file text not null unique, kind text not null check(kind in ('image','video')),
  mime text not null, size int not null, width int, height int, duration real, created_at timestamptz not null default now());
create index if not exists media_owner on media_assets(owner_id, created_at desc);
create table if not exists quiz_versions(
  id bigserial primary key, quiz_id uuid not null references quizzes on delete cascade,
  label text not null, data jsonb not null, at timestamptz not null default now());
create index if not exists versions_quiz on quiz_versions(quiz_id, id desc);

-- Phase 4: abandoned games are expired by their last activity
alter table game_sessions add column if not exists last_activity timestamptz not null default now();
create index if not exists sessions_idle on game_sessions(last_activity) where phase not in ('finished','cancelled');

-- Phase 5: rules, player accounts, progression, teams
create table if not exists scoring_presets(
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references users on delete cascade,
  name text not null, rules jsonb not null, unique(owner_id, name));
create table if not exists organizations(
  id uuid primary key default gen_random_uuid(), name text not null, code text not null unique,
  created_by uuid references users on delete set null, created_at timestamptz not null default now());
create table if not exists player_profiles(
  user_id uuid primary key references users on delete cascade, nickname text not null, avatar smallint not null default 0,
  frame text not null default 'none', theme text not null default 'night', public boolean not null default false,
  friend_code text not null unique, org_id uuid references organizations on delete set null,
  xp int not null default 0, created_at timestamptz not null default now());
create table if not exists friends(
  user_id uuid not null references users on delete cascade, friend_id uuid not null references users on delete cascade,
  primary key(user_id, friend_id), check(user_id <> friend_id));
-- every XP grant has a key, so a repeated event can't pay twice
create table if not exists xp_ledger(
  id bigserial primary key, user_id uuid not null references users on delete cascade, amount int not null check(amount >= 0),
  reason text not null, key text not null, at timestamptz not null default now(), unique(user_id, key));
-- one row per account per finished game: match history and the source of the leaderboards
create table if not exists player_games(
  user_id uuid not null references users on delete cascade, session_id uuid not null references game_sessions on delete cascade,
  title text not null, category text not null default '', competition text not null default 'solo', mode text not null default 'classic',
  score int not null, place int not null, players int not null, correct int not null, graded int not null, best_streak int not null,
  won boolean not null, avg_ms int not null default 0, finished_at timestamptz not null default now(),
  primary key(user_id, session_id));
create index if not exists player_games_time on player_games(finished_at);
create index if not exists player_games_user on player_games(user_id, finished_at desc);
create table if not exists user_achievements(
  user_id uuid not null references users on delete cascade, code text not null,
  session_id uuid references game_sessions on delete set null, at timestamptz not null default now(), primary key(user_id, code));
create table if not exists game_teams(
  id uuid primary key default gen_random_uuid(), session_id uuid not null references game_sessions on delete cascade,
  position int not null, name text not null, color text not null, avatar smallint not null default 0,
  captain_id uuid, bonus int not null default 0, entry_id uuid);
create index if not exists teams_session on game_teams(session_id, position);
alter table participants add column if not exists user_id uuid references users on delete set null;
alter table participants add column if not exists team_id uuid references game_teams on delete set null;
alter table participants add column if not exists lives smallint;
alter table participants add column if not exists out_at int;
alter table participants add column if not exists frame text not null default 'none';
alter table participants add column if not exists member_id uuid;
create unique index if not exists participant_account on participants(session_id, user_id) where user_id is not null and not kicked;
alter table game_sessions add column if not exists settled_at timestamptz;
alter table game_sessions add column if not exists match_id uuid;

-- tournaments
create table if not exists tournaments(
  id uuid primary key default gen_random_uuid(), organizer_id uuid not null references users on delete cascade,
  name text not null, description text not null default '', rules_text text not null default '',
  format text not null check(format in ('single','double','round_robin','league','team')),
  status text not null default 'registration' check(status in ('registration','running','finished','published','cancelled')),
  starts_at timestamptz, max_participants int not null default 16, approval boolean not null default false,
  quiz_id uuid references quizzes on delete set null, scoring jsonb not null default '{}', rounds int not null default 3,
  code text not null unique, champion_id uuid, created_at timestamptz not null default now());
create index if not exists tournaments_org on tournaments(organizer_id, created_at desc);
-- a competitor: one person, or one team
create table if not exists tournament_participants(
  id uuid primary key default gen_random_uuid(), tournament_id uuid not null references tournaments on delete cascade,
  name text not null, avatar smallint not null default 0,
  status text not null default 'approved' check(status in ('pending','approved','withdrawn','rejected')),
  seed int, joined_at timestamptz not null default now());
create unique index if not exists entry_name on tournament_participants(tournament_id, lower(name)) where status <> 'rejected';
create table if not exists tournament_members(
  id uuid primary key default gen_random_uuid(), tournament_id uuid not null references tournaments on delete cascade,
  participant_id uuid not null references tournament_participants on delete cascade,
  user_id uuid references users on delete set null, name text not null, token_hash text not null unique);
create unique index if not exists member_name on tournament_members(tournament_id, lower(name));
create unique index if not exists member_account on tournament_members(tournament_id, user_id) where user_id is not null;
create table if not exists tournament_matches(
  id uuid primary key default gen_random_uuid(), tournament_id uuid not null references tournaments on delete cascade,
  key text not null, bracket text not null, round int not null, slot int not null,
  a_id uuid, b_id uuid, a_none boolean not null default false, b_none boolean not null default false,
  next_key text, next_side text, lose_key text, lose_side text,
  status text not null default 'pending', winner_id uuid, a_score int, b_score int, results jsonb,
  session_id uuid references game_sessions on delete set null, scheduled_at timestamptz, note text not null default '', dispute text not null default '',
  unique(tournament_id, key));
create table if not exists tournament_audit(
  id bigserial primary key, tournament_id uuid not null references tournaments on delete cascade,
  actor text not null, action text not null, data jsonb not null default '{}', at timestamptz not null default now());
create index if not exists audit_tournament on tournament_audit(tournament_id, id);
-- the history of a tournament is append-only
create or replace function audit_is_append_only() returns trigger language plpgsql as $$
begin
  raise exception 'the audit log cannot be changed';
end $$;
drop trigger if exists audit_no_update on tournament_audit;
create trigger audit_no_update before update on tournament_audit for each row execute function audit_is_append_only();

-- Phase 6: AI quiz generator
create table if not exists ai_sources(
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references users on delete cascade,
  kind text not null, name text not null, size int not null default 0, status text not null default 'processing' check(status in ('processing','ready','failed')),
  error text not null default '', warnings jsonb not null default '[]', sections jsonb not null default '[]', file text not null default '',
  created_at timestamptz not null default now());
create index if not exists ai_sources_owner on ai_sources(owner_id, created_at desc);
create table if not exists ai_projects(
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references users on delete cascade,
  title text not null, topic text not null default '', source_ids uuid[] not null default '{}', settings jsonb not null default '{}',
  outline jsonb not null default '[]', items jsonb not null default '[]', notes jsonb not null default '[]',
  quiz_id uuid references quizzes on delete set null, saved_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists ai_projects_owner on ai_projects(owner_id, updated_at desc);
create table if not exists ai_versions(
  id bigserial primary key, project_id uuid not null references ai_projects on delete cascade,
  label text not null, items jsonb not null, at timestamptz not null default now());
create index if not exists ai_versions_project on ai_versions(project_id, id desc);
create table if not exists ai_jobs(
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references users on delete cascade,
  project_id uuid references ai_projects on delete cascade, source_id uuid references ai_sources on delete cascade,
  kind text not null, input jsonb not null default '{}', state jsonb not null default '{}',
  status text not null default 'queued' check(status in ('queued','running','done','failed','cancelled')),
  progress int not null default 0, message text not null default '', error text not null default '', attempts int not null default 0,
  created_at timestamptz not null default now(), heartbeat timestamptz);
create index if not exists ai_jobs_queue on ai_jobs(created_at) where status in ('queued','running');
-- one job at a time per project keeps edits and model writes from colliding
create unique index if not exists ai_jobs_project on ai_jobs(project_id) where status in ('queued','running');
create table if not exists ai_usage(
  id bigserial primary key, owner_id uuid not null references users on delete cascade, job_id uuid, operation text not null,
  provider text not null, model text not null, input_tokens int not null, output_tokens int not null, at timestamptz not null default now());
create index if not exists ai_usage_owner on ai_usage(owner_id, at);

-- Phase 7: analytics. One row per question put to one player, built from a finished game's records.
alter table quizzes add column if not exists created_at timestamptz; -- unknown for quizzes made before this
alter table quizzes alter column created_at set default now();
alter table game_sessions add column if not exists analyzed_at timestamptz;
create table if not exists analytics_responses(
  session_id uuid not null references game_sessions on delete cascade, participant_id uuid not null references participants on delete cascade,
  q_index int not null, host_id uuid not null, quiz_id uuid, ended_at timestamptz not null, category text not null,
  qkey text not null, topic text not null, subtopic text not null default '', difficulty text not null, type text not null, time_limit int not null,
  answered boolean not null, correct boolean, response_ms int, points int not null default 0, picked text[] not null default '{}',
  primary key(participant_id, q_index));
create index if not exists analytics_host on analytics_responses(host_id, ended_at);
create index if not exists analytics_quiz on analytics_responses(host_id, quiz_id);
create index if not exists analytics_session on analytics_responses(session_id);
create table if not exists class_groups(
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references users on delete cascade,
  name text not null, created_at timestamptz not null default now(), unique(owner_id, name));
-- person: 'u:<account id>' or 'n:<nickname in lower case>', the same key analytics groups players by
create table if not exists class_members(
  group_id uuid not null references class_groups on delete cascade, person text not null, name text not null, primary key(group_id, person));
create table if not exists class_assignments(
  group_id uuid not null references class_groups on delete cascade, quiz_id uuid not null references quizzes on delete cascade,
  due date, primary key(group_id, quiz_id));
