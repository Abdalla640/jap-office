B=/tmp/mdb/mariadb-11.4.5-linux-systemd-x86_64; D=~/jap-mysql
$B/bin/mariadbd --no-defaults --basedir=$B --datadir=$D/data --socket=$D/s.sock --port=3306 --bind-address=127.0.0.1 > $D/run.log 2>&1 &
for i in $(seq 20); do [ -S $D/s.sock ] && sleep 1 && break; sleep 1; done
