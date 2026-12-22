#!/bin/bash
# Daily backup of the database (pg_dump) and uploaded documents (tar) into ./backups.
# Old backups are pruned after KEEP_DAYS. First run happens right after the stack starts.
set -u
mkdir -p /backups
while true; do
  stamp=$(date +%Y-%m-%d_%H%M)
  if pg_dump --no-owner | gzip > "/backups/db_${stamp}.sql.gz.tmp"; then
    mv "/backups/db_${stamp}.sql.gz.tmp" "/backups/db_${stamp}.sql.gz"
    echo "[backup] database dumped: db_${stamp}.sql.gz"
  else
    rm -f "/backups/db_${stamp}.sql.gz.tmp"
    echo "[backup] DATABASE DUMP FAILED" >&2
  fi
  tar -czf "/backups/uploads_${stamp}.tar.gz" -C /uploads . && echo "[backup] uploads archived: uploads_${stamp}.tar.gz"
  find /backups -type f \( -name 'db_*' -o -name 'uploads_*' \) -mtime +"${KEEP_DAYS}" -delete
  sleep 86400
done
