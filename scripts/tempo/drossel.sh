#!/usr/bin/env bash
# Kerne 0 und 1 auf Server-Tempo bremsen (root): drossel.sh an [anteil] | aus | probe
hier="$(cd "$(dirname "$0")" && pwd)"
case "$1" in
  an)
    for k in 0 1; do
      setsid python3 -I "$hier/brenner.py" "$k" "${2:-0.625}" >/dev/null 2>&1 &
      echo $! >>/tmp/tempo-brenner.pids
    done ;;
  aus) [ -f /tmp/tempo-brenner.pids ] && kill $(cat /tmp/tempo-brenner.pids) 2>/dev/null; rm -f /tmp/tempo-brenner.pids ;;
  probe)
    echo "frei (Kern 2): $(taskset -c 2 node "$hier/rechenprobe.mjs") ms"
    echo "Kern 0 allein: $(taskset -c 0 node "$hier/rechenprobe.mjs") ms"
    echo "Kern 0 und 1 gleichzeitig:"
    taskset -c 0 node "$hier/rechenprobe.mjs" & taskset -c 1 node "$hier/rechenprobe.mjs" & wait ;;
esac
