#!/bin/sh
# Runs INSIDE the compose `backup` sidecar (postgres:16-alpine). Periodically
# dumps the `db` service to /backups (a host-mounted dir) and prunes old files.
# For a one-off host-side dump instead, use scripts/db-backup.sh.
#
# Config via env: PGHOST, PGUSER, PGDATABASE, PGPASSWORD, BACKUP_INTERVAL (s),
# BACKUP_KEEP, BACKUP_INITIAL_DELAY (s, lets the db settle before the first dump).
set -eu

PGHOST="${PGHOST:-db}"
PGUSER="${PGUSER:-stronglog}"
PGDATABASE="${PGDATABASE:-stronglog}"
INTERVAL="${BACKUP_INTERVAL:-86400}"
KEEP="${BACKUP_KEEP:-14}"
DELAY="${BACKUP_INITIAL_DELAY:-0}"
DIR=/backups

mkdir -p "$DIR"
echo "[backup] sidecar up — every ${INTERVAL}s, keep ${KEEP}, host=${PGHOST}, db=${PGDATABASE}"
[ "$DELAY" -gt 0 ] && sleep "$DELAY"

while true; do
  ts="$(date -u +%Y%m%dT%H%M%SZ)"
  out="$DIR/stronglog-${ts}.sql.gz"
  if pg_dump -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" --clean --if-exists 2>/tmp/pgerr | gzip > "$out"; then
    sz=$(wc -c < "$out")
    if [ "$sz" -lt 1000 ]; then
      echo "[backup] dump too small (${sz}b) — discarding"; cat /tmp/pgerr; rm -f "$out"
    else
      echo "[backup] wrote $out (${sz}b)"
    fi
  else
    echo "[backup] pg_dump failed:"; cat /tmp/pgerr; rm -f "$out"
  fi

  # keep only the newest $KEEP dumps
  ls -1t "$DIR"/stronglog-*.sql.gz 2>/dev/null | tail -n +"$((KEEP + 1))" | while read -r f; do
    echo "[backup] prune $f"; rm -f "$f"
  done

  sleep "$INTERVAL"
done
