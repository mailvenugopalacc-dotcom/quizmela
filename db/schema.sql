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
