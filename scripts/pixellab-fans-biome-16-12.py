#!/usr/bin/env python3
"""Fans Teil 2 (16.12., Chris): boese/grummelige Fans und weitere Biome. Nutzt Weg, Protokoll und Funktionen aus pixellab-fans-16-12.py.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-fans-biome-16-12.py stand <name>
    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-fans-biome-16-12.py anim <name> <jubel|buhen>
    python3 -I scripts/pixellab-fans-biome-16-12.py summe | liste | bauen <name>

Grenze dieses Auftrags: 70 Generationen ueber den 51 aus Teil 1 (Koordinator 16.12.). Probe: 1 boeser Fan, max. 3 Gen, dann Halt.
"""
import importlib.util, os, sys

pfad = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pixellab-fans-16-12.py")
spec = importlib.util.spec_from_file_location("fans1", pfad)
f = importlib.util.module_from_spec(spec); spec.loader.exec_module(f)
BASIS = 51.0
f.OBERGRENZE = BASIS + 70.0

BOESE = " Even though cute chibi, the face looks grumpy and menacing."
# ---- Hoelle, boese ----
f.fan("hoelle_brutalo", 16741, "hoelle", "Hoelle-Fan boese 1: grummeliger Hellraiser-Fan, Dornenschultern",
      "a tiny chubby hulking demon brute spectator, dark crimson skin, two big curved black horns, small tusks, spiked black leather shoulder pads and a chain across the chest, "
      "a deep angry scowl with thick eyebrows, glowing red eyes, a short tail." + BOESE, f.STIL)

if __name__ == "__main__":
    k = sys.argv[1] if len(sys.argv) > 1 else "liste"
    if k == "guthaben": print(f.guthaben())
    elif k == "summe": print(f"verbraucht laut Protokoll: {f.verbraucht(f.protokoll()):.2f} von {f.OBERGRENZE} (Basis {BASIS}); Konto {f.guthaben():.3f}")
    elif k == "liste":
        p = f.protokoll()
        for n, a in f.A.items(): print(f"{n:18s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "stand": f.stand(sys.argv[2])
    elif k == "anim": f.anim(sys.argv[2], sys.argv[3])
    elif k == "bauen": f.bauen(sys.argv[2])
