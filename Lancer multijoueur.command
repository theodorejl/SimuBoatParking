#!/bin/bash
# Lance le jeu ouvert au Wi-Fi local (téléphones = manettes) puis ouvre le navigateur sur le Mac.
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [ -f .server.pid ] && kill -0 "$(cat .server.pid)" 2>/dev/null; then
  echo "Un serveur tourne déjà (peut-être en mode solo, fermé au réseau). Lancez d'abord Arreter.command, puis relancez ce fichier."; exit 1
fi
[ -d node_modules ] || npm install
nohup npm run dev:lan > .server.log 2>&1 &
echo $! > .server.pid
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:5173/ && break; sleep 0.5; done
IP=$(ipconfig getifaddr en0 || ipconfig getifaddr en1)
open "http://127.0.0.1:5173/seazen.html"
echo "Jeu sur le Mac : http://127.0.0.1:5173/seazen.html"
echo "Manettes (téléphones sur le même Wi-Fi) : http://$IP:5173/manette.html"
echo "macOS peut demander d'autoriser les connexions entrantes : acceptez. Arreter.command pour arrêter."
