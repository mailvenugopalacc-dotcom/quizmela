#!/usr/bin/env bash
# Backs up the database and local uploads.  Usage: scripts/backup.sh [folder]
# Run from cron, e.g.  15 2 * * *  cd /srv/quizmela && set -a && . ./.env && scripts/backup.sh /var/backups/quizmela
# Copy the folder to another machine or bucket: a backup on the same disk is lost with the disk.
set -euo pipefail
umask 077
out=${1:-./backups}
keep=${BACKUP_KEEP_DAYS:-14}
: "${DATABASE_URL:?Set DATABASE_URL}"
mkdir -p "$out"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
pg_dump --format=custom --no-owner --file="$out/db-$stamp.dump.part" "$DATABASE_URL"
pg_restore --list "$out/db-$stamp.dump.part" >/dev/null   # the archive is readable
mv "$out/db-$stamp.dump.part" "$out/db-$stamp.dump"
uploads=${UPLOAD_DIR:-./uploads}
if [ -z "${S3_BUCKET:-}" ] && [ -d "$uploads" ]; then
  tar -czf "$out/uploads-$stamp.tar.gz" -C "$uploads" .
fi
find "$out" -maxdepth 1 \( -name 'db-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime +"$keep" -delete
echo "Backup written to $out ($stamp)"
