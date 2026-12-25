#!/usr/bin/env bash
# Proves a backup can be restored: loads it into a throwaway database and compares row counts.
# Usage: scripts/verify-backup.sh <dump> <url of a database that may create databases>
# Run against a quiet database, or counts will differ by what was written since the backup.
set -euo pipefail
dump=${1:?backup file}
source=${2:?source database url}
name=verify_$(date +%s)_$$
target=${source%/*}/$name
psql "$source" -qc "create database $name"
trap 'psql "$source" -qc "drop database $name"' EXIT
"$(dirname "$0")/restore.sh" "$dump" "$target" >/dev/null
counts() {
  for t in $(psql "$1" -Atc "select tablename from pg_tables where schemaname='public' order by 1"); do
    echo "$t $(psql "$1" -Atc "select count(*) from \"$t\"")"
  done
}
if diff <(counts "$source") <(counts "$target"); then
  echo "Verified: $(counts "$target" | wc -l) tables match"
else
  echo "MISMATCH" >&2
  exit 1
fi
