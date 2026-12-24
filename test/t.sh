#!/bin/bash
# test/t.sh start | stop | "js-code"   (steuert eine Testinstanz mit eigenem Datenordner)
cd "$(dirname "$0")/.."; D="$PWD/test/out/${RUN:-run}"; mkdir -p "$D"; W=$(cygpath -w "$D")
case "$1" in
 start) rm -f "$D"/*.cmd; SCHLEIMI_TEST="$W" SCHLEIMI_DATA="$W\\data" ELECTRON_ENABLE_LOGGING=1 node_modules/electron/dist/electron.exe . "${@:2}" > "$D/log.txt" 2>&1 & echo gestartet;;
 stop) echo 'require("electron").app.quit()' > "$D/z.cmd"; sleep 2;;
 *) id=$(date +%s%N); echo "$1" > "$D/$id.tmp"; mv "$D/$id.tmp" "$D/$id.cmd"; for i in $(seq 1 ${2:-60}); do sleep .25; grep -m1 "ERG $id" "$D/log.txt" && exit; done; echo "keine Antwort"; tail -5 "$D/log.txt";;
esac
