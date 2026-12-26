-- Solo, own-pace play of one quiz through a private link.
create table homework(
  id uuid primary key default gen_random_uuid(), code text not null unique,
  owner_id uuid not null references users on delete cascade, quiz_id uuid not null references quizzes on delete cascade,
  snapshot jsonb not null, closes_at timestamptz, created_at timestamptz not null default now()
);
create index homework_owner on homework(owner_id, created_at desc);
create table homework_attempts(
  id uuid primary key default gen_random_uuid(), homework_id uuid not null references homework on delete cascade,
  token_hash text not null unique, nickname text not null, answers jsonb not null default '[]',
  score int not null default 0, correct int not null default 0,
  created_at timestamptz not null default now(), finished_at timestamptz
);
create index homework_attempts_homework on homework_attempts(homework_id);
