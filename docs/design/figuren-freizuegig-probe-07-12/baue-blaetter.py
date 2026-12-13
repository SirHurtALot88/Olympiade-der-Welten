#!/usr/bin/env python3
"""Baut die Vergleichsblaetter der Freizuegig-Probe (07.12.) mit ImageMagick.

    python3 -I docs/design/figuren-freizuegig-probe-07-12/baue-blaetter.py <kanon-roh-ordner>

<kanon-roh-ordner> enthaelt <slug>/<richtung>.png fuer cadrael, emilia, amarie (8 Richtungen per GET /characters/<id>
geholt; im Spiel liegen nur Sued/Ost/West/Nord). Ausgabe: <slug>-blatt.png je Probefigur und sammelblatt.png.
Rein lesend gegenueber PixelLab und dem Spiel.
"""
import json, os, subprocess, sys, tempfile

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
KANON = sys.argv[1]
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONTB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
RICHT = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"]
RLABEL = {"south": "Sued", "south-east": "Suedost", "east": "Ost", "north-east": "Nordost", "north": "Nord",
          "north-west": "Nordwest", "west": "West", "south-west": "Suedwest"}
PROBE = {
    "desiree": ("Desiree", "Human / Tactician / Whore"),
    "mia": ("Mia", "Demon / Sprinter / Whore, Succubus"),
    "eryndor": ("Eryndor", "Divine / Hero / Angel, Whore"),
}
VERGLEICH = [("cadrael", "Cadrael (Kanon)"), ("emilia", "Emilia (Kanon)"), ("amarie", "Amarie (Kanon)")]
BG = "#2b2f38"


def im(*a):
    subprocess.run(["convert", *a], check=True)


def text(dst, x, y, s, size=26, farbe="#e8e8e8", bold=False):
    im(dst, "-font", FONTB if bold else FONT, "-pointsize", str(size), "-fill", farbe,
       "-annotate", f"+{x}+{y}", s, dst)


def sprite(slug):
    return os.path.join(HIER, "roh", slug) if slug in PROBE else os.path.join(KANON, slug)


def arena_streifen(tmp, slug, faktor, breite, name):
    """Kulissenstreifen (Staffel-Arena) mit Probefigur und drei Kanon-Figuren, je Sued und Ost, gleicher Faktor."""
    hoehe = int(80 * faktor) + 70
    dst = os.path.join(tmp, f"streifen-{slug}-{faktor}.png")
    im(os.path.join(WURZEL, "public/sprites/kulissen/staffel/arena.jpg"), "-resize", f"{breite}x",
       "-gravity", "south", "-crop", f"{breite}x{hoehe}+0+0", "+repage", dst)
    figs = [(slug, name)] + VERGLEICH
    platz = breite // len(figs)
    for i, (s, n) in enumerate(figs):
        for j, r in enumerate(["south", "east"]):
            x = i * platz + 30 + j * int(80 * faktor + 10)
            im(dst, "(", os.path.join(sprite(s), f"{r}.png"), "-filter", "point", "-resize", f"{int(faktor*100)}%", ")",
               "-geometry", f"+{x}+{hoehe - int(80*faktor) - 8}", "-composite", dst)
        im(dst, "-fill", "#000000a0", "-draw", f"rectangle {i*platz+20},6 {i*platz+20+len(n)*13+20},34", dst)
        text(dst, i * platz + 28, 29, n, 20, "#ffffff", True)
    return dst, hoehe


def blatt(slug):
    name, art = PROBE[slug]
    info = json.load(open(os.path.join(HIER, "roh", slug, "charakter.json")))
    W, H = 2000, 1340
    tmp = tempfile.mkdtemp()
    dst = os.path.join(HIER, f"{slug}-blatt.png")
    im("-size", f"{W}x{H}", f"xc:{BG}", dst)
    text(dst, 24, 52, f"{name}", 40, "#ffd27a", True)
    text(dst, 24 + 30 * len(name) + 30, 50, f"{art}   |   PixelLab {info['id']}   |   80x80, 8 Richtungen   |   "
         f"{int(info['job']['usage']['generations'])} Generationen", 22, "#c8c8c8")
    # Portraet
    im(dst, "(", os.path.join(WURZEL, f"public/portraits/{slug}.jpg"), "-resize", "420x420", ")",
       "-geometry", "+24+90", "-composite", dst)
    text(dst, 24, 540, "Portraet (Konzeptbild)", 22, "#c8c8c8")
    # 8 Richtungen x4
    for k, r in enumerate(RICHT):
        cx, cy = 470 + (k % 4) * 380, 80 + (k // 4) * 370
        im(dst, "-fill", "#3a3f4a", "-draw", f"rectangle {cx},{cy} {cx+340},{cy+330}", dst)
        im(dst, "(", os.path.join(HIER, "roh", slug, f"{r}.png"), "-filter", "point", "-resize", "400%", ")",
           "-geometry", f"+{cx+10}+{cy}", "-composite", dst)
        text(dst, cx + 10, cy + 356, f"{RLABEL[r]} (x4)", 22, "#c8c8c8")
    # Arena-Groesse
    y = 840
    for faktor, label in [(1.2, "ungefaehre Arena-Groesse bei 1920x1080 (Canvas x1,2, Koerper rund 70 bis 75 px)"),
                          (1.6, "ungefaehre Arena-Groesse bei 2560x1440 (Canvas x1,6, Koerper rund 95 bis 100 px)")]:
        text(dst, 24, y + 22, label, 22, "#c8c8c8")
        s, h = arena_streifen(tmp, slug, faktor, W - 48, name)
        im(dst, s, "-geometry", f"+24+{y+34}", "-composite", dst)
        y += h + 60
    return dst


def sammel(kanon):
    W = 2000
    tmp = tempfile.mkdtemp()
    dst = os.path.join(HIER, "sammelblatt.png")
    zeilen = list(PROBE) + [s for s, _ in VERGLEICH]
    H = 90 + len(zeilen) * 210 + 20
    im("-size", f"{W}x{H}", f"xc:{BG}", dst)
    text(dst, 24, 52, "Freizuegig-Probe 07.12.: drei Probefiguren (oben) und drei Kanon-Figuren (unten), 8 Richtungen x2", 30, "#ffd27a", True)
    for z, s in enumerate(zeilen):
        y = 80 + z * 210
        port = os.path.join(WURZEL, f"public/portraits/{s}.jpg")
        if os.path.exists(port):
            im(dst, "(", port, "-resize", "190x190", ")", "-geometry", f"+24+{y}", "-composite", dst)
        for k, r in enumerate(RICHT):
            im(dst, "(", os.path.join(sprite(s), f"{r}.png"), "-filter", "point", "-resize", "200%", ")",
               "-geometry", f"+{240 + k*170}+{y+10}", "-composite", dst)
        nm = PROBE[s][0] if s in PROBE else dict(VERGLEICH)[s]
        text(dst, 1620, y + 100, nm, 26, "#ffd27a" if s in PROBE else "#c8c8c8", True)
        if z == len(PROBE) - 1:
            im(dst, "-stroke", "#666", "-draw", f"line 24,{y+200} {W-24},{y+200}", dst)
    return dst


def klein(pfad):
    """Palette (256 Farben) statt RGB: ein Drittel der Dateigroesse, Pixelkunst unveraendert lesbar."""
    im(pfad, "-colors", "256", f"PNG8:{pfad}")
    return pfad


if __name__ == "__main__":
    for s in PROBE:
        print(klein(blatt(s)))
    print(klein(sammel(KANON)))
