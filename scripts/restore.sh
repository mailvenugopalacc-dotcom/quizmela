#!/usr/bin/env bash
# Restores a backup into an EMPTY database.  Usage: scripts/restore.sh db-<stamp>.dump <database url> [uploads-<stamp>.tar.gz <folder>]
set -euo pipefail
dump=${1:?backup file}
target=${2:?database url to restore into}
tables=$(psql "$target" -Atc "select count(*) from pg_tables where schemaname='public'")
if [ "$tables" != "0" ]; then
  echo "Refusing: the target database is not empty. Create a new one and point the app at it." >&2
  exit 1
fi
pg_restore --no-owner --exit-on-error --single-transaction --dbname="$target" "$dump"
if [ -n "${3:-}" ]; then
  mkdir -p "${4:?folder to unpack uploads into}"
  tar -xzf "$3" -C "$4"
fi
echo "Restored"
