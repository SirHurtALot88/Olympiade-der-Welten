import json, sys
S = sys.argv[1]
fig = json.load(open(f"{S}/figuren-ruecken.json"))
rows = json.load(open(f"{S}/reparatur-liste.json"))
nur = set(sys.argv[3].split(",")) if len(sys.argv) > 3 and sys.argv[3] else None
VOR = "seen from behind, back to the camera the whole time, never turns around, face never visible: "
OBJ = {"her": "her", "his": "him", "its": "it"}
aus, fehlt = [], []
for r in rows:
    slug, name = r["slug"], r["name"]
    if nur and slug not in nur:
        continue
    art = name.rstrip("0123456789")
    f = fig[slug]
    p, o = f["p"], OBJ[f["p"]]
    kb = f.get("koerper", "zweibeiner")
    z = (" " + f["zusatz"]) if f.get("zusatz") else ""
    if art == "walk":
        gang = f.get("gang") or "walks away from the camera toward the top of the picture with a clear steady stepping stride, arms swinging naturally"
        if "top of the picture" not in gang:
            gang = gang.replace("away from the camera", "away from the camera toward the top of the picture", 1)
        text = VOR + gang + ", then returns to the starting pose." + z
    elif art == "angriff":
        if "angriff" not in f:
            fehlt.append(f"{slug}/angriff"); continue
        text = (VOR + ("shoulders stay square to the camera, head does not turn, " if kb == "zweibeiner" else "the body stays turned away from the camera, head does not turn, ") + f["angriff"]
                + f", the motion stays close around {o} toward the top of the picture, then returns to the starting pose."
                + f" Clean motion in {f['p']} own colors only. No other character anywhere in the picture." + z)
    elif art == "treffer":
        text = (VOR + "hunches forward and sways, knees buckling for a moment, " + f.get("treffer", "arms twitching")
                + ", then straightens back into the starting pose. Only the figure moves, the air around it stays empty." + z)
    elif art == "tod":
        if "tod" not in f:
            fehlt.append(f"{slug}/tod"); continue
        text = VOR + f["tod"] + ", lies still. No other character anywhere in the picture." + z
    subjekt = f"{f['wer']} seen from directly behind: {f['ruecken']}"
    if len(subjekt) > 300:
        fehlt.append(f"{slug}: subjekt {len(subjekt)} Zeichen")
    if kb == "vierbeiner":
        pose = "standing on all four legs with its back to the camera, tail toward the camera"
    elif kb == "beinlos":
        pose = f"hovering upright with {p} back to the camera"
    else:
        pose = f"standing with {p} back to the camera, arms low at {p} sides"
    aus.append({"slug": slug, "art": art, "name": name, "richtung": "north", "text": text, "subjekt": subjekt, "pose": pose, "team": r.get("team"), "kosten_geschaetzt": r["k"]})
if fehlt:
    sys.exit("FEHLT: " + ", ".join(fehlt))
json.dump(aus, open(sys.argv[2], "w"), ensure_ascii=False, indent=1)
print(len(aus), "Auftraege, geschaetzt", sum(a["kosten_geschaetzt"] for a in aus))
