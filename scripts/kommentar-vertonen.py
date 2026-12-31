#!/usr/bin/env python3
"""Vertont eine Auftragsliste mit Fish Audio (Modell s3-pro-free, 0 EUR; OLY_FISH_MODELL zum Ausweichen) und legt fertige Opus-Dateien ab.

Aufruf:  python3 scripts/kommentar-vertonen.py <auftraege.json> [--parallel 4] [--neu] [--protokoll pfad.jsonl]

Auftragsliste: JSON-Array aus {"datei": "<Zielpfad .ogg>", "text": "(marke) Satz", "stimme": "gorrak|vex|silas|dj", "tempo": 1.0}
- Der Schluessel steht nicht im Repo: der Cloud-Proxy setzt ihn (Header ist ein Platzhalter).
- Nachbearbeitung wie bei allen Kommentar-Dateien: Stille vorn und hinten kuerzen, Lautheit auf -19 LUFS integriert angleichen
  (Messung ffmpeg ebur128, Gain hoechstens +-14 dB, Spitze mit alimiter auf -1,5 dBFS begrenzt), mono Opus 32 kbit/s.
  Siehe docs/design/kommentar-stil-12-12.md.
- Ohne --neu werden vorhandene Zieldateien uebersprungen (Wiederaufnahme nach Abbruch).
- Regeln: docs/bereiche/kommentar-stimmen.md, docs/design/kommentar-stil-12-12.md. Fair Use: in Schueben laufen lassen.
"""
import json, os, subprocess, sys, tempfile, time, argparse
from concurrent.futures import ThreadPoolExecutor, as_completed

STIMMEN = {
    "gorrak": "f389411d1f424002b029075e2d9925a5",  # Orc Warlock, ohne Filter
    "vex": "d056e4cabd094165b66a1acd65e00cc0",
    "silas": "f7af7c05cc6042d8a8f90be8bb233044",   # Old Goblin, Hallensprecher (Marken (excited) (theatrical))
    "dj": "b6cd2532e0664256b56f776ccda2bcf9",      # Classic Radio DJ, Werbesprecher
}


ZIEL_LUFS = -19.0


# Das Modell der vorhandenen Aufnahmen. Ein Ausweichmodell (z. B. s2.1-pro-free) nur nach Hoervergleich, nur Gratis-Modelle.
MODELL = os.environ.get("OLY_FISH_MODELL", "s3-pro-free")


def tts(text, stimme, ziel_mp3):
    # Immer Tempo 1,0: s3-pro-free lehnt prosody.speed != 1.0 ab (HTTP 400, 31.12.). Das Tempo macht ffmpeg (atempo).
    body = json.dumps({"text": text, "reference_id": STIMMEN[stimme], "format": "mp3",
                       "prosody": {"speed": 1.0, "volume": 0}})
    r = subprocess.run(["curl", "-s", "-m", "300", "-o", ziel_mp3, "-w", "%{http_code}", "-X", "POST",
                        "https://api.fish.audio/v1/tts", "-H", f"model: {MODELL}",
                        "-H", "Authorization: Bearer platzhalter", "-H", "Content-Type: application/json",
                        "-d", body], capture_output=True, text=True)
    return r.stdout.strip()


def nachbearbeiten(mp3, ogg, tempo=1.0):
    # Stille vorn und hinten kuerzen (Schwelle -50 dB, 50 ms Rest), danach Spitzenpegel messen
    kette = ("silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,"
             "areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse")
    if tempo != 1.0:
        kette += f",atempo={tempo}"
    zw = mp3 + ".trim.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp3, "-af", kette, "-ac", "1", zw], check=True)
    m = subprocess.run(["ffmpeg", "-nostats", "-i", zw, "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    lauth = None
    teil = m.split("Summary:")[-1]
    for z in teil.splitlines():
        z = z.strip()
        if z.startswith("I:") and "LUFS" in z:
            lauth = float(z.split("I:")[1].split("LUFS")[0])
    gain = max(-14.0, min(14.0, ZIEL_LUFS - lauth)) if lauth is not None else 0.0
    os.makedirs(os.path.dirname(ogg), exist_ok=True)
    kette = f"volume={gain:.2f}dB,alimiter=limit=0.841:attack=3:release=40:level=0"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", zw, "-af", kette, "-ac", "1",
                    "-c:a", "libopus", "-b:a", "32k", ogg], check=True)
    os.remove(zw)
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", ogg],
                       capture_output=True, text=True)
    return int(round(float(r.stdout.strip()) * 1000))


def arbeit(a):
    ogg = a["datei"]
    mp3 = tempfile.mktemp(suffix=".mp3")
    try:
        for versuch in range(3):
            code = tts(a["text"], a["stimme"], mp3)
            if code == "200" and os.path.getsize(mp3) > 1000:
                break
            time.sleep(3 * (versuch + 1))
        else:
            return {"datei": ogg, "ok": False, "code": code}
        ms = nachbearbeiten(mp3, ogg, a.get("tempo", 1.0))
        return {"datei": ogg, "ok": True, "dauer_ms": ms}
    finally:
        if os.path.exists(mp3):
            os.remove(mp3)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("auftraege")
    p.add_argument("--parallel", type=int, default=4)
    p.add_argument("--neu", action="store_true", help="vorhandene Dateien ueberschreiben")
    p.add_argument("--protokoll", default=None)
    a = p.parse_args()
    jobs = json.load(open(a.auftraege))
    if not a.neu:
        jobs = [j for j in jobs if not os.path.exists(j["datei"])]
    print(f"{len(jobs)} Auftraege", flush=True)
    prot = open(a.protokoll, "a") if a.protokoll else None
    fehler = 0
    with ThreadPoolExecutor(max_workers=a.parallel) as ex:
        futs = [ex.submit(arbeit, j) for j in jobs]
        for i, f in enumerate(as_completed(futs), 1):
            r = f.result()
            if not r["ok"]:
                fehler += 1
            if prot:
                prot.write(json.dumps(r, ensure_ascii=False) + "\n"); prot.flush()
            if i % 25 == 0 or not r["ok"]:
                print(f"{i}/{len(jobs)} Fehler {fehler}", flush=True)
    print(f"fertig, Fehler {fehler}", flush=True)
    sys.exit(1 if fehler else 0)


if __name__ == "__main__":
    main()
