#!/usr/bin/env bash
# Prueba 20261228140000_post_images_wait.sql (con las anteriores) en un Postgres LOCAL y vacío. Nunca contra la base real.
# Uso: PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/post_images_wait/run.sh
set -euo pipefail
cd "$(dirname "$0")/../../.."
DB=post_images_wait_check
P="psql -v ON_ERROR_STOP=1 -qX"
M=supabase/migrations T=supabase/tests
$P -d postgres -c "drop database if exists $DB" -c "create database $DB"
$P -d $DB -f $T/creem_test/00_stub.sql -f $T/mentions/00_stub.sql -f $T/post_titles/00_stub.sql -f $T/post_images/00_stub.sql -f $T/post_reports/00_stub.sql \
  -f $M/20261226120000_mentions.sql -f $M/20261226130000_free_post_colors.sql -f $M/20261226140000_post_titles.sql -f $M/20261227180000_post_images.sql
# Dos veces: aplicarla de nuevo no debe fallar.
for f in 20261228120000_post_reports 20261228130000_post_test_mode 20261228140000_post_images_wait 20261228140000_post_images_wait; do $P -1 -d $DB -f $M/$f.sql; done
if out=$($P -d $DB -f $T/post_images_wait/10_wait.test.sql 2>&1); then
  echo "$out" | grep -c "ok  " | xargs echo "post_images_wait: OK, comprobaciones:"
else
  echo "$out" | grep -E "FALLA|ERROR"; echo "post_images_wait: FALLÓ"; exit 1
fi
