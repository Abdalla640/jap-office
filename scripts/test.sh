#!/bin/bash
# Dev test run: resets the DEV database, seeds synthetic data, builds, starts the server, runs Playwright, stops the server.
# Needs a local MySQL/MariaDB: set DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME (defaults: 127.0.0.1:3306 jap/jap). PW_CHANNEL=chrome uses system Chrome.
set -o pipefail
export DB_PASSWORD="${DB_PASSWORD:-devpw}" NUXT_DB_PASSWORD="${DB_PASSWORD:-devpw}" JAP_DEV=1
cd "$(dirname "$0")/.."
[ -x scripts/db-up.sh ] || true
[ "${SKIP_DB_UP:-0}" = 1 ] || bash scripts/db-up.sh
DBBIN=${DBBIN:-/tmp/mdb/mariadb-11.4.5-linux-systemd-x86_64/bin/mariadb}
if [ "$JAP_RESET" != "no" ]; then "$DBBIN" --no-defaults -uroot -S "${DBSOCK:-$HOME/jap-mysql/s.sock}" jap -e "DROP TABLE IF EXISTS app_settings,leave_records,letterhead_images,request_events,undo_log,saved_addressees,type_styles,letter_templates,login_attempts,letters,letter_counters,audit_log,sessions,employees,users,employee_documents,employee_bank,insurance_members,budget_months,backup_emails,payroll_current,payroll_sources,payroll_rows,payroll_snapshots,salary_history" || exit 1; fi
node scripts/seed.mjs || exit 1
if [ "$1" != "--nobuild" ]; then npx nuxt build > /tmp/jap-build.log 2>&1 || { tail -20 /tmp/jap-build.log; echo BUILD FAILED; exit 1; }; fi
pkill -f ".output/server/index.mjs" 2>/dev/null; sleep 1
PORT=3100 node .output/server/index.mjs > /tmp/jap-srv.log 2>&1 &
SRV=$!
for i in $(seq 30); do curl -sf -o /dev/null http://127.0.0.1:3100/ && break; sleep 1; done
rm -rf /tmp/jap-shots; mkdir -p /tmp/jap-shots
PW_CHANNEL=${PW_CHANNEL:-chrome} npx playwright test 2>&1 | grep -vE "^\s+at |^$|terminationAfter"; RC=${PIPESTATUS[0]}
kill $SRV 2>/dev/null
exit $RC
