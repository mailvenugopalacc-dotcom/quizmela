-- Phase 8: account recovery, and indexes for foreign keys that had none
alter table users add column if not exists email_verified_at timestamptz;
-- single-use links sent by email; only the hash is stored
create table email_tokens(
  token_hash text primary key, user_id uuid not null references users on delete cascade,
  purpose text not null check(purpose in ('verify','reset')), expires_at timestamptz not null);
create index email_tokens_user on email_tokens(user_id);

create index auth_sessions_user on auth_sessions(user_id);
create index auth_sessions_expiry on auth_sessions(expires_at);
create index ai_jobs_owner on ai_jobs(owner_id);
create index ai_jobs_by_project on ai_jobs(project_id);
create index ai_jobs_source on ai_jobs(source_id);
create index ai_projects_quiz on ai_projects(quiz_id);
create index assignments_quiz on class_assignments(quiz_id);
create index friends_friend on friends(friend_id);
create index sessions_quiz on game_sessions(quiz_id);
create index organizations_creator on organizations(created_by);
create index participants_session on participants(session_id);
create index participants_team on participants(team_id);
create index participants_user on participants(user_id);
create index player_games_session on player_games(session_id);
create index profiles_org on player_profiles(org_id);
create index questions_owner on questions(owner_id);
create index matches_session on tournament_matches(session_id);
create index members_entry on tournament_members(participant_id);
create index members_user on tournament_members(user_id);
create index entries_tournament on tournament_participants(tournament_id);
create index tournaments_quiz on tournaments(quiz_id);
create index user_achievements_session on user_achievements(session_id);
