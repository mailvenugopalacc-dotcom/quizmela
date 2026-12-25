#!/usr/bin/env bash
# Runs the load scenarios against a fresh production server and records server CPU, memory and database time.
# Usage: npm run build && DATABASE_URL=<scratch db> tests/load-run.sh [A B C D E F ...]
# The database needs pg_stat_statements (see docs/TESTING.md). Everything in it is test data.
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL to a scratch database}"
out=${OUT:-/tmp/load}; mkdir -p "$out"
npm run -s db:push >/dev/null
psql "$DATABASE_URL" -qc "create extension if not exists pg_stat_statements"
export PORT=3120 NODE_ENV=production JOIN_LIMIT=1000000 REGISTER_LIMIT=1000000 UPLOAD_DIR="$out/uploads"
url=http://localhost:$PORT

start_server() {
  node --import tsx server.ts > "$out/server-$1.log" 2>&1 & server=$!
  for _ in $(seq 60); do curl -fs $url/api/ready >/dev/null && return; sleep 0.5; done
  echo "server did not start" >&2; exit 1
}
# peak memory and average CPU of the server while the scenario runs
watch() {
  local peak=0 sum=0 n=0 rss cpu
  while kill -0 "$1" 2>/dev/null; do
    read -r rss cpu < <(ps -o rss=,pcpu= -p "$server") || break
    (( rss > peak )) && peak=$rss
    sum=$(echo "$sum + $cpu" | bc); n=$((n + 1)); sleep 0.5
  done
  echo "peakMemoryMb=$((peak / 1024)) avgCpuPercent=$(echo "$sum / ($n + ($n == 0))" | bc)"
}
scenario() { # name players questions games reconnect
  start_server "$1"
  psql "$DATABASE_URL" -Atqc "select pg_stat_statements_reset()" >/dev/null
  RECONNECT=$5 npx tsx tests/load.ts $url "$2" "$3" "$4" > "$out/$1.json" 2>"$out/$1.err" &
  local load=$!
  watch $load > "$out/$1.server"
  wait $load || { echo "$1 FAILED"; cat "$out/$1.err"; }
  psql "$DATABASE_URL" -Atc "select 'dbQueries=' || sum(calls) || ' dbMeanMs=' || round((sum(total_exec_time)/sum(calls))::numeric, 2) || ' dbMaxMs=' || round(max(max_exec_time)::numeric) from pg_stat_statements where dbid=(select oid from pg_database where datname=current_database())" >> "$out/$1.server"
  echo "errorLines=$(grep -c '"level":"error"' "$out/server-$1.log" || true)" >> "$out/$1.server"
  kill "$server"; wait "$server" 2>/dev/null || true
}

for s in "${@:-A B C D E F}"; do
  for name in $s; do
    case $name in
      A) scenario A 100 5 1 0 ;;    # 100 players in one game
      B) scenario B 100 5 5 0 ;;    # 500 players across 5 games
      C) scenario C 100 5 10 0 ;;   # 1,000 players across 10 games
      D) scenario D 1000 5 1 0 ;;   # 1,000 answers submitted at the same instant
      E) scenario E 10 3 50 0 ;;    # 50 games starting at the same instant
      F) scenario F 500 3 1 1 ;;    # 500 players drop and return at once
    esac
    echo "== $name"; cat "$out/$name.server"; cat "$out/$name.json"
  done
done
