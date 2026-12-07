import sys, os
from PIL import Image, ImageDraw, ImageFont
WT = sys.argv[1]; D = sys.argv[2]
F = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18)
f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
ORDER = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"]
NAMEN = ["Süd", "Südost", "Ost", "Nordost", "Nord", "Nordwest", "West", "Südwest"]
S = 4; C = 80 * S; PAD = 16; BG = (38, 40, 48, 255); KACHEL = (78, 82, 100, 255)
breite = PAD + 400 + PAD + 4 * (C + PAD)
hoehe = 40 + 2 * (C + 26 + PAD) + 40 + 2 * (80 * 2 + 26) + 60
out = Image.new("RGBA", (breite, hoehe), BG); d = ImageDraw.Draw(out)
d.text((PAD, 10), "Bluschel (player-2967-bluschel) – PixelLab-Grundfigur 80×80, create-character-pro / create_from_concept, 07.12.", font=F, fill="white")
y0 = 40
po = Image.open(os.path.join(WT, "public/portraits/bluschel.jpg")).convert("RGBA")
out.alpha_composite(po, (PAD, y0)); d.text((PAD, y0 + 404), "Originalbild public/portraits/bluschel.jpg", font=f, fill="white")
x0 = PAD + 400 + PAD
for i, k in enumerate(ORDER):
    im = Image.open(os.path.join(D, "grundfigur", f"{k}.png")).convert("RGBA")
    kx = x0 + (i % 4) * (C + PAD); ky = y0 + (i // 4) * (C + 26 + PAD)
    t = Image.new("RGBA", im.size, KACHEL); t.alpha_composite(im)
    out.paste(t.resize((C, C), Image.NEAREST), (kx, ky))
    d.rectangle([kx, ky, kx + C - 1, ky + C - 1], outline=(140, 140, 160))
    d.text((kx, ky + C + 4), f"{NAMEN[i]} ({k}) ×4", font=f, fill="white")
# Arena-Groesse
y1 = y0 + 2 * (C + 26 + PAD) + 10
d.text((PAD, y1), "Arena-Größe: Süd und Ost neben Kanon-Figuren, oben 1:1 (wie im Spiel bei Faktor 1), unten ×2 – Boden wie Arena", font=F, fill="white")
kanon = [("bluschel", None), ("mushu", "Mushu (Drache, Vierbeiner)"), ("brightpaw", "Brightpaw (Wolf, Vierbeiner)"), ("barkwing", "Barkwing (Chibi-Drache)"), ("fyrn", "Fyrn (Chibi-Drache)")]
boden = (52, 70, 44, 255)
for r, sk in enumerate([1, 2]):
    yy = y1 + 30 + r * (80 * 1 + 40) if sk == 1 else y1 + 30 + 120
    xx = PAD
    streifen_h = 80 * sk
    d.rectangle([PAD, yy, breite - PAD, yy + streifen_h], fill=boden)
    for slug, lab in kanon:
        for rich in ["south", "east"]:
            p = os.path.join(D, "grundfigur", f"{rich}.png") if slug == "bluschel" else os.path.join(WT, "public/sprites/figuren", slug, f"{rich}.png")
            im = Image.open(p).convert("RGBA").resize((80 * sk, 80 * sk), Image.NEAREST)
            out.alpha_composite(im, (xx, yy)); xx += 80 * sk + 4
        if sk == 2:
            d.text((xx - 2 * (80 * sk + 4), yy + streifen_h + 4), lab or "Bluschel (neu)", font=f, fill="white")
        xx += 24
out = out.crop((0, 0, breite, y1 + 30 + 120 + 160 + 30))
out.convert("RGB").save(os.path.join(D, "vergleichsblatt.png"))
print(out.size)
