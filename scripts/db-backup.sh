#!/usr/bin/env bash
# Back up the StrongCoach Postgres database from the running `stronglog-db`
# container to a timestamped gzipped SQL dump under ./backups/.
#
#   ./scripts/db-backup.sh            # write backups/stronglog-<UTC>.sql.gz
#   KEEP=30 ./scripts/db-backup.sh    # keep the 30 most recent (default 14)
#
# Restore (destructive — replaces current data):
#   gunzip -c backups/stronglog-<stamp>.sql.gz | docker exec -i stronglog-db \
#     psql -U stronglog -d stronglog
#
# The dump uses --clean --if-exists, so restoring drops and recreates objects.
set -euo pipefail

CONTAINER="${DB_CONTAINER:-stronglog-db}"
DB_USER="${POSTGRES_USER:-stronglog}"
DB_NAME="${POSTGRES_DB:-stronglog}"
KEEP="${KEEP:-14}"

cd "$(dirname "$0")/.."
mkdir -p backups

if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
  echo "✗ container '$CONTAINER' is not running — start the stack first (docker compose up -d)" >&2
  exit 1
fi

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT="backups/stronglog-${STAMP}.sql.gz"

echo "→ dumping $DB_NAME from $CONTAINER to $OUT"
docker exec "$CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" --clean --if-exists | gzip > "$OUT"

SIZE="$(wc -c < "$OUT")"
if [ "$SIZE" -lt 1000 ]; then
  echo "✗ backup looks too small (${SIZE} bytes) — check the container/db" >&2
  exit 1
fi
echo "✓ wrote $OUT (${SIZE} bytes)"

# prune all but the newest $KEEP backups
COUNT="$(ls -1 backups/stronglog-*.sql.gz 2>/dev/null | wc -l | tr -d ' ')"
if [ "$COUNT" -gt "$KEEP" ]; then
  ls -1t backups/stronglog-*.sql.gz | tail -n +"$((KEEP + 1))" | while read -r old; do
    echo "· pruning old backup $old"
    rm -f "$old"
  done
fi
