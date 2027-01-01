#!/bin/sh
# Runs every migration of supabase/migrations in order on a fresh throwaway PostgreSQL, then the checks of supabase/tests
# (all of them, or the ones named: tools/sqltest.sh construction economy). Needs PostgreSQL 16 (initdb, pg_ctl, psql); run as
# a user that may start it (root: through the user postgres). Nothing is sent anywhere, no live database is touched.
# An upgrade of old saves: tools/sqltest.sh --upgrade <version> <seed.sql> <check.sql> applies the migrations before
# <version>, plays seed.sql with them (old data made by the old functions), applies the rest and runs check.sql.
set -eu
cd "$(dirname "$0")/.."
BIN=${PGBIN:-/usr/lib/postgresql/16/bin}
DIR=$(mktemp -d /tmp/worsql.XXXXXX); PORT=${PGPORT_TEST:-55433}
run() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/sh -c "$*"; else sh -c "$*"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$DIR"
run "$BIN/initdb -D $DIR/data -A trust -U postgres >/dev/null"
run "$BIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR' -l $DIR/log -w start >/dev/null"
trap 'run "$BIN/pg_ctl -D $DIR/data -m immediate stop >/dev/null" || true; rm -rf "$DIR"' EXIT
PSQL="$BIN/psql -h $DIR -p $PORT -U postgres -d postgres -X -q -v ON_ERROR_STOP=1"
$PSQL -f supabase/tests/_auth_stub.sql >/dev/null
UPTO=; SEED=; CHECK=
if [ "${1:-}" = --upgrade ]; then UPTO=$2; SEED=$3; CHECK=$4; shift 4; fi
for f in supabase/migrations/*.sql; do
  if [ -n "$UPTO" ] && [ -n "$SEED" ] && [ "$(basename "$f" | cut -c1-14)" \> "$(echo "$UPTO" | cut -c1-14)" -o "$(basename "$f" | cut -c1-14)" = "$(echo "$UPTO" | cut -c1-14)" ]; then
    $PSQL -f "$SEED" >"$DIR/out" 2>&1 || { echo "FAIL seed $SEED"; grep -m5 -A3 -i "error" "$DIR/out"; exit 1; }
    echo "seed: $SEED played before $f"; SEED=
  fi
  $PSQL -f "$f" >/dev/null 2>"$DIR/err" || { echo "FAIL migration $f"; cat "$DIR/err"; exit 1; }
done
echo "migrations: $(ls supabase/migrations/*.sql | wc -l) applied"
if [ -n "$CHECK" ]; then
  if $PSQL -f "$CHECK" >"$DIR/out" 2>&1; then echo "ok   $CHECK"; exit 0; else echo "FAIL $CHECK"; grep -m5 -A3 -i "error" "$DIR/out"; exit 1; fi
fi
fail=0
if [ $# -gt 0 ]; then list=$(for n in "$@"; do echo "supabase/tests/${n}_test.sql"; done); else list=$(ls supabase/tests/*_test.sql); fi
for f in $list; do
  if $PSQL -f "$f" >"$DIR/out" 2>&1; then echo "ok   $f"; else echo "FAIL $f"; [ -n "${VERBOSE:-}" ] && cat "$DIR/out"; grep -m5 -A3 -i "error\|fatal" "$DIR/out" || tail -5 "$DIR/out"; fail=1; fi
done
exit $fail
