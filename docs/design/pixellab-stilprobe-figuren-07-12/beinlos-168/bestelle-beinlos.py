#!/usr/bin/env python3
"""Probe "168 ohne Beine" (Chris, 07.12.): Abyssalfin in 168x168 auf drei Wegen, je Weg nur die Grundfigur.
  a-basis  Weg A: create-character-v3 Textweg 168x168 mit scharfer Koerperbeschreibung (v3 hat KEIN negative-Feld;
           Hebel sind description, detail, outline, view, template_id=custom).
  a2-basis Weg A2: wie A, aber die Beschreibung ist vom Originalbild (portraet.jpg) abgeschrieben (v3 nimmt kein Konzeptbild).
  b-sued   Weg B Stufe 1: generate-image-v2 168x168 (4 Kandidaten in einem Auftrag) NUR mit dem Originalbild
           (portraet.jpg) als reference_image (Chris, 07.12.: Massstab ist das Bild, nicht die Kanon-Figur).
  b-basis  Weg B Stufe 2: create-character-v3 im Referenzmodus mit b-sued/gewaehlt.png (168x168).
  c-sued   (entfallen nach Chris' Praezisierung, nie bestellt) Weg C Stufe 1: /resize Kanon-Sued 80 -> 168 (Pixelart-Resize, kein naechster Nachbar).
  c-basis  (entfallen, nie bestellt) Weg C Stufe 2: create-character-v3 im Referenzmodus mit c-sued/south.png.
  pro-basis  Kurswechsel: create-character-pro 168x168, create_from_concept mit dem Originalbild (Kanon-Weg).
  walk-pro   eine pixminimax-Animation Sued, 12 Bilder, auf der Pro-Figur (nur nach bestandener QS).
  Bestellt wurden: a-basis, b-sued, b-basis, walk-b, pro-basis (und walk-pro, falls Protokoll vorhanden). a2-basis,
  walk-a, Weg C: nie bestellt, gesperrt.
  walk-a | walk-b | walk-c  GENAU EINE pixminimax-Animation Sued, 12 Bilder, auf der Figur des Weges.
Genau EIN POST je Schritt, nie wiederholt: die Protokolldatei wird VOR dem POST angelegt und sperrt einen zweiten Lauf.
Aufruf: PIXELLAB_API_KEY=... flock /tmp/pixellab-bestell.lock python3 -I bestelle-beinlos.py <schritt>"""
import base64, json, os, subprocess, sys, time, urllib.request, urllib.error

API = "https://api.pixellab.ai/v2"
HIER = os.path.dirname(os.path.abspath(__file__))
KEY = os.environ.get("PIXELLAB_API_KEY") or sys.exit("PIXELLAB_API_KEY fehlt")
KOERPER = ("Abyssalfin, a deep-sea naga creature: half fish-man, half sea serpent. It has NO legs and NO feet. "
           "Upper body: a slim scaly torso with two arms, webbed hands, a fish-like head with a spiky crest fin and "
           "fin ears. From the waist down the body is ONE single long thick serpentine fish tail that lies coiled on "
           "the ground and ends in a translucent tail fin. It rests upright on its coiled tail like a cobra or naga "
           "and slithers, it never stands on feet. Dark teal-blue bioluminescent skin with glowing cyan spots, pale "
           "cyan translucent fins. Pixel art game sprite.")
SUBJEKT = ("a deep-sea naga creature with a fish-man torso, two arms and one long coiled serpentine fish tail "
           "instead of legs, no legs, no feet, dark teal skin and pale cyan fins")
# Nach Chris' Praezisierung (07.12.): Massstab ist das Originalbild (portraet.jpg), nicht die Kanon-Figur.
KOERPER_P = ("Abyssalfin, a deep-sea naga creature: half fish-man, half sea serpent. It has NO legs and NO feet. "
             "Upper body: a lean dark torso with visible ribs, two long thin arms with clawed webbed hands, a smooth "
             "alien fish head with glowing blue eyes and long swept-back head fins. Long flowing translucent ribbon "
             "fins trail from the head, forearms and back. From the waist down the body is ONE single long thick "
             "serpentine fish tail with belly scales that lies coiled on the ground and ends in a wide translucent "
             "tail fin. It rests upright on its coiled tail like a cobra or naga and slithers, it never stands on feet. "
             "Very dark slate-blue and grey-teal skin, pale grey-blue fins. Pixel art game sprite.")
# Kurswechsel (Chris, 07.12.): v3 wird nicht weiterverfolgt, weil es kein Bild als Vorlage nimmt. Neu: der Kanon-Weg
# (create-character-pro, create_from_concept mit dem Originalbild) in 168x168, Parameter wie
# scripts/figuren-erzeuge-basis-charakter.py (template custom, view low top-down, kein Stil-Anker).
KOERPER_PRO = ("Abyssalfin, an evil and menacing deep-sea naga creature exactly as in the concept image: glowing blue "
               "eyes, bared sharp teeth, long clawed webbed hands, spiky head fins and spines along the back, long "
               "flowing translucent fins. It has NO legs and NO feet: from the waist down the body is ONE single long "
               "thick sea serpent naga tail with belly scales that lies coiled on the ground and ends in a translucent "
               "tail fin. It rests upright on its coiled tail and slithers, it never stands on feet. Very dark "
               "slate-blue bioluminescent skin, pale grey-blue fins. Chibi proportions like a small retro game sprite: "
               "big head, short compact torso. Full body pixel art character.")
SUBJEKT_PRO = ("an evil deep-sea naga creature with glowing blue eyes, clawed hands, spiky fins and one long coiled "
               "sea serpent tail instead of legs, no legs, no feet, dark slate-blue skin and pale fins")
WALK = "slithers forward on its tail"
MAX_GEN = {"a-basis": 5, "a2-basis": 5, "b-sued": 10, "b-basis": 4, "c-sued": 1, "c-basis": 4, "walk-a": 2, "walk-b": 2, "walk-c": 2, "walk-a2": 2, "pro-basis": 25, "walk-pro": 2}


def ruf(method, path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None,
                                 method=method, headers={"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.loads(r.read())


def get(path):
    for i in range(6):
        try:
            return ruf("GET", path)
        except Exception:  # nur GET wird wiederholt
            if i == 5:
                raise
            time.sleep(10)


def lade(url, ziel):
    subprocess.run(["curl", "-sS", "-A", "oly-figuren-export", "-o", ziel, url], check=True)


def b64datei(*teile):
    return base64.b64encode(open(os.path.join(HIER, *teile), "rb").read()).decode()


def bild(*teile):
    return {"type": "base64", "format": "png", "base64": b64datei(*teile)}


def warte_job(job, minuten=25):
    t0 = time.time()
    j = {}
    while time.time() - t0 < minuten * 60:
        j = get(f"/background-jobs/{job}")
        if j.get("status") in ("completed", "failed"):
            break
        time.sleep(8)
    return j


def ohne_bilder(x):
    if isinstance(x, dict):
        return {k: (f"<base64 {len(v)} Zeichen>" if k == "base64" and isinstance(v, str) else ohne_bilder(v)) for k, v in x.items()}
    if isinstance(x, list):
        return [ohne_bilder(v) for v in x]
    return x


def speichere_b64(b, ziel):
    if "," in b[:40]:
        b = b.split(",", 1)[1]
    open(ziel, "wb").write(base64.b64decode(b))


def main():
    schritt = sys.argv[1]
    if schritt not in MAX_GEN:
        sys.exit("schritt: " + " | ".join(MAX_GEN))
    if schritt.startswith("c-") or schritt == "walk-c":
        sys.exit("Weg C ist entfallen (Chris, 07.12.: Vorlage ist das Originalbild, nicht die Kanon-Figur)")
    if schritt in ("a2-basis", "walk-a", "walk-a2"):
        sys.exit("v3 wird nicht weiterverfolgt (Chris, 07.12.): dieser Schritt wurde nie bestellt und ist gesperrt")
    ziel = os.path.join(HIER, f"bestellung-{schritt}.json")
    if os.path.exists(ziel):
        sys.exit(f"{ziel} existiert: dieser Schritt wurde schon bestellt, kein zweiter POST")
    weg = schritt.split("-")[1] if schritt.startswith("walk") else schritt.split("-")[0]
    if schritt in ("a-basis", "a2-basis"):
        endpoint = "/create-character-v3"
        body = {"description": KOERPER if schritt == "a-basis" else KOERPER_P,
                "name": "Abyssalfin 168 Weg A (Text) 07.12." if schritt == "a-basis" else "Abyssalfin 168 Weg A2 (Text nach Portraet) 07.12.",
                "image_size": {"width": 168, "height": 168}, "view": "low top-down", "template_id": "custom",
                "outline": "single color black outline", "detail": "medium detail"}
    elif schritt == "pro-basis":
        endpoint = "/create-character-pro"
        body = {"description": KOERPER_PRO, "image_size": {"width": 168, "height": 168}, "method": "create_from_concept",
                "concept_image": {"type": "base64", "format": "jpeg", "base64": b64datei("portraet.jpg")},
                "template_id": "custom", "view": "low top-down"}
    elif schritt == "b-sued":
        endpoint = "/generate-image-v2"
        body = {"description": ("Full-body pixel art game sprite of the creature from the reference concept art, facing south "
                                "(front view), low top-down view, whole body inside the frame, transparent background. " + KOERPER_P),
                "image_size": {"width": 168, "height": 168}, "no_background": True,
                "reference_images": [
                    {"image": {"type": "base64", "format": "jpeg", "base64": b64datei("portraet.jpg")}, "size": {"width": 400, "height": 400},
                     "usage_description": "concept art of the creature: copy its head, colours, fins and its serpent lower body; it has no legs"}]}
    elif schritt == "c-sued":
        endpoint = "/resize"
        body = {"description": SUBJEKT, "reference_image": bild("kanon", "south.png"),
                "reference_image_size": {"width": 80, "height": 80}, "target_size": {"width": 168, "height": 168},
                "view": "low top-down", "direction": "south", "no_background": True}
    elif schritt in ("b-basis", "c-basis"):
        datei = ("b-sued", "gewaehlt.png") if weg == "b" else ("c-sued", "south.png")
        endpoint = "/create-character-v3"
        body = {"description": KOERPER_P if weg == "b" else KOERPER, "name": f"Abyssalfin 168 Weg {weg.upper()} (Referenz) 07.12.",
                "reference_image": bild(*datei), "n_directions": 8, "image_size": {"width": 168, "height": 168},
                "view": "low top-down", "template_id": "custom"}
    else:
        cid = json.load(open(os.path.join(HIER, f"bestellung-{weg}-basis.json")))["post_antwort"]["character_id"]
        endpoint = "/characters/animations"
        body = {"character_id": cid, "mode": "pixminimax", "frame_count": 12, "action_description": WALK,
                "animation_name": WALK, "subject_description": SUBJEKT_PRO if weg == "pro" else SUBJEKT, "directions": ["south"]}
    log = {"schritt": schritt, "endpoint": endpoint, "body_ohne_bild": ohne_bilder(body),
           "erwartet_generationen_hoechstens": MAX_GEN[schritt], "balance_vorher": get("/balance")["subscription"]["generations"]}
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)  # Sperrdatei VOR dem POST
    try:
        r = ruf("POST", endpoint, body)  # der eine POST
    except urllib.error.HTTPError as e:
        log["post_fehler"] = f"HTTP {e.code}: {e.read().decode(errors='replace')[:1500]}"
        json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
        sys.exit(log["post_fehler"])
    log["post_antwort"] = ohne_bilder(r)
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
    print("POST ok:", json.dumps(ohne_bilder(r))[:600], flush=True)
    if schritt == "c-sued":  # synchron: Bild und usage stehen in der Antwort
        os.makedirs(os.path.join(HIER, "c-sued"), exist_ok=True)
        speichere_b64(r["image"]["base64"], os.path.join(HIER, "c-sued", "south.png"))
        log["usage_generations"] = [(r.get("usage") or {}).get("generations")]
    else:
        jobs = [r["background_job_id"]] if r.get("background_job_id") else list(r.get("background_job_ids") or [])
        roh = [warte_job(j) for j in jobs]
        log["jobs"] = [ohne_bilder(j) for j in roh]
        log["usage_generations"] = [(j.get("usage") or {}).get("generations") for j in roh]
        json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
        if schritt == "b-sued":
            os.makedirs(os.path.join(HIER, "b-sued"), exist_ok=True)
            for i, im in enumerate(((roh[0].get("last_response") or {}).get("images")) or []):
                speichere_b64(im["base64"], os.path.join(HIER, "b-sued", f"kandidat-{i + 1}.png"))
        else:
            cid = r.get("character_id") or body.get("character_id")
            c = {}
            t0 = time.time()
            while time.time() - t0 < 20 * 60:
                c = get(f"/characters/{cid}")
                if schritt.endswith("basis") and c.get("status") in ("completed", "failed"):
                    break
                if schritt.startswith("walk") and any(d.get("frames") for a in c.get("animations", []) for d in a["directions"]):
                    break
                time.sleep(10)
            log["character"] = c
            if schritt.endswith("basis"):
                os.makedirs(os.path.join(HIER, weg), exist_ok=True)
                for richtung, url in (c.get("rotation_urls") or {}).items():
                    if url:
                        lade(url, os.path.join(HIER, weg, richtung + ".png"))
            else:
                os.makedirs(os.path.join(HIER, weg + "-walk-south"), exist_ok=True)
                for a in c.get("animations", []):
                    for d in a["directions"]:
                        for i, url in enumerate(d.get("frames") or []):
                            lade(url, os.path.join(HIER, weg + "-walk-south", f"{i:02d}.png"))
    log["balance_nachher"] = get("/balance")["subscription"]["generations"]
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
    print("usage:", log["usage_generations"], "balance:", log["balance_vorher"], "->", log["balance_nachher"])


main()
