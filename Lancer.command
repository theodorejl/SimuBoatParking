#!/bin/bash
# Lance Simu Parking Bateau (double-clic) puis ouvre le navigateur.
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [ -f .server.pid ] && kill -0 "$(cat .server.pid)" 2>/dev/null; then
  echo "Déjà lancé."; open "http://127.0.0.1:5173"; exit 0
fi
[ -d node_modules ] || npm install
nohup npm run dev > .server.log 2>&1 &
echo $! > .server.pid
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:5173/ && break; sleep 0.5; done
open "http://127.0.0.1:5173"
echo "Application lancée sur http://127.0.0.1:5173 — utilisez Arreter.command pour l'arrêter."
