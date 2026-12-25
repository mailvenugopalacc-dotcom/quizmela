# Database

PostgreSQL 13 or later (tested on 16). `db/schema.sql` is the baseline and is safe to re-run; each file in `db/migrations/` runs once and is recorded in `schema_migrations`. `npm run db:push` applies both under an advisory lock.

## Accounts

| Table | Holds |
|---|---|
| `users` | Accounts; role `host` or `admin` |
| `auth_sessions` | Login sessions (token hashes) |
| `email_tokens` | Single-use verification and reset links (hashes) |

## Content

| Table | Holds |
|---|---|
| `quizzes` | Quizzes |
| `questions` | Questions; `quiz_id` null means question bank |
| `answer_options` | Choices and the correct ones |
| `quiz_versions` | Saved versions |
| `media_assets` | Uploaded files |

## Live games

| Table | Holds |
|---|---|
| `game_sessions` | A game, its PIN, phase and frozen quiz snapshot |
| `participants` | Players in a game |
| `participant_answers` | One answer per player per question (primary key) |
| `scores` | Score and rank after each question |
| `game_events` | Event log |
| `achievements` | Badges earned in a game |
| `game_teams` | Teams |
| `scoring_presets` | Saved rule sets |

## Players and tournaments

| Table | Holds |
|---|---|
| `player_profiles` | Public profile and XP |
| `friends` | Friend links |
| `organizations` | Player groups |
| `xp_ledger` | XP grants, unique per key |
| `player_games` | One row per account per finished game |
| `user_achievements` | Account achievements |
| `tournaments` | Tournaments |
| `tournament_participants` | Competitors |
| `tournament_members` | People in a competitor |
| `tournament_matches` | Matches and results |
| `tournament_audit` | Append-only history |

## AI generator

| Table | Holds |
|---|---|
| `ai_sources` | Uploaded or imported material |
| `ai_projects` | Generation projects and draft questions |
| `ai_versions` | Draft history |
| `ai_jobs` | Background job queue |
| `ai_usage` | Tokens used |

## Analytics

| Table | Holds |
|---|---|
| `analytics_responses` | One row per question put to a player |
| `class_groups` | Classes |
| `class_members` | Class members |
| `class_assignments` | Quizzes set for a class |

## Integrity

- Foreign keys cascade from the owning account, so deleting an account removes its content.
- Unique indexes enforce one live PIN, one nickname per game, one seat per account, one answer per question, one running AI job per project.
- Multi-step writes (saving a quiz, closing a question, settling a game) run in transactions.

## Operations

- **Pool:** `DB_POOL_MAX` (20) for the app, plus a separate small pool for analytics reads.
- **Indexes:** migration 001 indexes the foreign keys that had none.
- **Retention:** expired login sessions and email links are deleted automatically. `RETENTION_DAYS` replaces old guest nicknames; other game data is kept until its owner deletes the account.
- **Changing the schema:** add `db/migrations/NNN_name.sql`; never edit an applied file. Migrations are forward-only, so keep them additive, try them on a copy of production data first, and take a backup before release.
- **Recovery:** see [DEPLOYMENT.md](DEPLOYMENT.md#backups-and-recovery).
