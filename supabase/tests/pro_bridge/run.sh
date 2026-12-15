#!/usr/bin/env bash
# Prueba local del puente Pro. Uso: PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/pro_bridge/run.sh
set -euo pipefail
DB=pro_bridge_check
D=supabase/tests/pro_bridge
P="psql -v ON_ERROR_STOP=1 -qX"
$P -d postgres -c "drop database if exists $DB" -c "create database $DB"
$P -d $DB -f $D/00_stub.sql -f $D/05_seed.sql
# Guardia de cantidades: con un pago menos no aplica nada.
$P -d $DB -c "begin; update paddle_subscriptions set status='canceled' where id='sub_p9'; update pro_members set until=now()-interval '1 day' where user_id='00000000-0000-0000-0000-000000000009';" \
  -f supabase/migrations/20261215150000_pro_bridge.sql > /tmp/pro_bridge_guard.log 2>&1 || true
grep -q "cantidades distintas: pagos 8, pruebas 18, fundador 2" /tmp/pro_bridge_guard.log && echo "ok guardia: con 8 pagos no aplica"
test "$($P -d $DB -tAc "select count(*) from pg_tables where tablename in ('pro_bridge','_pro_members_backup_20261215')")" = 0 && echo "ok guardia: nada creado"
$P -d $DB -f supabase/migrations/20261215150000_pro_bridge.sql
out=$($P -d $DB -f $D/10_bridge.test.sql 2>&1) || { echo "$out"; exit 1; }
echo "$out" | grep -c "NOTICE:  ok" | xargs echo "pro_bridge: OK, comprobaciones:"
# Vuelta atrás sobre una copia fresca
$P -d postgres -c "drop database if exists ${DB}_rb" -c "create database ${DB}_rb"
$P -d ${DB}_rb -f $D/00_stub.sql -f $D/05_seed.sql -f supabase/migrations/20261215150000_pro_bridge.sql -f docs/pro-bridge/rollback.sql
$P -d ${DB}_rb -tAc "select 'rollback: triggers ' || (select count(*) from pg_trigger where tgname like '%bridge%') || ', pagos con until original ' || (select count(*) from pro_members m join _pro_members_backup_20261215 k using (user_id) where m.until = k.until)"
