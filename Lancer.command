#!/bin/bash
# Lance SBS (Seazen Boat Simulator) (double-clic) puis ouvre le navigateur. Le serveur est ouvert au Wi-Fi local : les téléphones peuvent servir de manettes (multijoueur SeaZen).
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [ -f .server.pid ] && kill -0 "$(cat .server.pid)" 2>/dev/null; then
  echo "Déjà lancé."; open "http://127.0.0.1:5173/sbs.html"; exit 0
fi
[ -d node_modules ] || npm install
nohup npm run dev:lan > .server.log 2>&1 &
echo $! > .server.pid
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:5173/ && break; sleep 0.5; done
open "http://127.0.0.1:5173/sbs.html"
IP=$(ipconfig getifaddr en0 || ipconfig getifaddr en1)
echo "Application lancée sur http://127.0.0.1:5173/sbs.html — utilisez Arreter.command pour l'arrêter."
echo "Manettes (téléphones sur le même Wi-Fi) : http://$IP:5173/manette.html — macOS peut demander d'autoriser les connexions entrantes : acceptez."
