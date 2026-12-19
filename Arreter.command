#!/bin/bash
# Arrête SBS (Seazen Boat Simulator).
cd "$(dirname "$0")" || exit 1
if [ -f .server.pid ]; then
  PID=$(cat .server.pid)
  pkill -P "$PID" 2>/dev/null; kill "$PID" 2>/dev/null
  rm -f .server.pid; echo "Application arrêtée."
else
  echo "Aucune application lancée."
fi
