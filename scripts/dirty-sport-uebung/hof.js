// UEBUNGSHOF: die kleinste denkbare Disziplin, die den Baustein benutzt. Zwei Teams arbeiten an eigenen Pfosten; wer streitet oder wegläuft, arbeitet nicht.
// Läuft gleich im Browser (Film) und in Node (Saat-Suche, Test). `K` = die Kern-Funktionen aus kern-laden.mjs.
const HOF = { breite: 14, tiefe: 9, tempo: 2.3, abstandSzene: 1.0 };
const F = (bild, name, seite, post, p) => ({ bild, name, seite, post, p });
// cw = Persönlichkeit, a = Attribute (daraus die vier Dreck-Eignungen).
const mensch = (c, r, tp, tn, [AGG, TEA, NER, FAI, LOY], [power, health, stamina, intelligence, awareness, determination, dexterity, will, torment]) => ({
  c, r, sub: [], tp, tn, bz: {}, cw: { AGG, TEA, PRO: 55, NER, FAI, LOY },
  a: { power, health, stamina, intelligence, awareness, determination, speed: 50, dexterity, charisma: 50, will, spirit: 50, torment },
});

function hofKader() {
  const kader = [
    F("holzfaust", "Holzfaust", "gold", { x: 4.6, y: 2.0 }, mensch("Warrior", "Orc", ["Fearless"], ["Feisty"], [86, 40, 62, 18, 50], [88, 70, 66, 30, 40, 60, 50, 55, 78])),
    F("shield", "Shield", "gold", { x: 3.2, y: 4.4 }, mensch("Tank", "Human", ["Loyal", "Caring"], [], [38, 88, 70, 75, 85], [66, 90, 74, 45, 78, 82, 40, 76, 30])),
    F("conan", "Conan", "gold", { x: 4.6, y: 6.8 }, mensch("Scholar", "Human", ["Relaxed"], ["Timid"], [22, 55, 34, 58, 55], [34, 38, 40, 80, 62, 36, 55, 34, 20])),
    F("untaught-scribe", "Scribe", "tuerkis", { x: 9.4, y: 2.0 }, mensch("Scholar", "Human", [], ["FaintHearted", "Timid"], [18, 45, 28, 55, 50], [26, 34, 38, 84, 58, 30, 52, 32, 18])),
    F("abu-t", "Abu T", "tuerkis", { x: 10.8, y: 4.4 }, mensch("Rogue", "Human", ["Flexible", "Resourceful"], ["Paranoid", "Devious"], [58, 35, 45, 22, 30], [48, 50, 55, 70, 72, 45, 88, 42, 55])),
    F("caldor", "Caldor", "tuerkis", { x: 9.4, y: 6.8 }, mensch("Athlete", "Human", ["Disciplined", "Diligent"], [], [46, 62, 66, 72, 68], [68, 70, 72, 50, 60, 64, 60, 62, 40])),
  ];
  const von = (n) => kader.find((f) => f.name === n);
  von("Holzfaust").p.bz = { Scribe: -55 };
  von("Scribe").p.bz = { Holzfaust: -45, Caldor: 50 };
  von("Caldor").p.bz = { Scribe: 70 };
  von("Shield").p.bz = { Conan: 75 };
  return kader;
}

function bauHof(K, saat, optionen = {}) {
  const kader = hofKader();
  const punkte = { gold: 0, tuerkis: 0 };
  const rufe = [];
  const karten = [];
  for (const f of kader) Object.assign(f, { x: f.post.x, y: f.post.y, werk: (kader.indexOf(f) % 3) * 0.2, blick: f.seite === "gold" ? 1 : -1, geht: false, arbeitet: false });
  const d = K.dsNeu({
    saat,
    ort: (u) => ({ x: u.x, y: u.y }),
    frei: () => true,
    nutzen: (a, b) => (b.arbeitet ? 0.25 : 0),
    abgelenkt: (u) => u.arbeitet && u.werk > 0.65,
    schiriOrt: { x: 7.0, y: 1.0 },
    melde: (e) => rufe.push(e),
    schiri: (v) => karten.push(v),
    ...optionen,
  });
  for (const f of kader) K.dsFigur(d, f, { name: f.name, seite: f.seite, p: f.p });
  const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
  let naechste = 0;
  function gehe(f, ziel, dt, halt) {
    const dx = ziel.x - f.x, dy = ziel.y - f.y, l = Math.hypot(dx, dy);
    if (l <= halt + 0.02) return false;
    const s = Math.min(l - halt, HOF.tempo * dt);
    f.x = klemme(f.x + (dx / l) * s, 0.6, HOF.breite - 0.6);
    f.y = klemme(f.y + (dy / l) * s, 0.6, HOF.tiefe - 0.6);
    // Im Raute-Bild bleibt jeder im Ausschnitt (links und rechts sind x-y).
    f.x = klemme(f.x, f.y - 6.4, f.y + 10.8);
    const bild = dx - dy;
    if (Math.abs(bild) > 0.05) f.blick = bild > 0 ? 1 : -1;
    return true;
  }
  function schritt(dt) {
    K.dsTakt(d, dt);
    for (const f of kader) {
      f.geht = false;
      f.arbeitet = false;
      const szene = K.dsSzeneVon(d, f), wunsch = K.dsWunsch(d, f);
      if (szene) {
        // In der Szene ruecken die beiden auf Armlaenge zusammen (sie stehen beim Beginn schon nebeneinander).
        // Nebeneinander heisst im Bild: links und rechts voneinander (Richtung (1,-1) im Raum), damit sich keiner verdeckt.
        const anderer = szene.a === f ? szene.b : szene.a;
        if (!(K.dsBenommen(d, f) > 0 && szene.art === "tackling")) {
          const seite = f.x - f.y <= anderer.x - anderer.y ? -1 : 1, mx = (f.x + anderer.x) / 2, my = (f.y + anderer.y) / 2, h = HOF.abstandSzene * (szene.art === "duell" ? 0.68 : 1) * 0.42;
          f.geht = gehe(f, { x: mx + seite * h, y: my - seite * h }, dt, 0.03);
          f.blick = -seite;
        }
      } else if (K.dsBenommen(d, f) > 0) {
        // liegt oder taumelt
      } else if (K.dsRaus(d, f)) {
        // Platzverweis: an den Rand, dort bleibt er.
        f.geht = gehe(f, { x: f.seite === "gold" ? 0.8 : HOF.breite - 0.8, y: f.post.y }, dt, 0.05);
      } else if (wunsch) {
        f.geht = gehe(f, wunsch.punkt, dt, wunsch.art === "hin" || wunsch.art === "schutz" ? 0.9 : 0.05);
      } else {
        f.geht = gehe(f, f.post, dt, 0.05);
        if (!f.geht) {
          f.arbeitet = true;
          f.blick = f.seite === "gold" ? 1 : -1;
          f.werk += dt / 7;
          if (f.werk >= 1) { f.werk = 0; punkte[f.seite] += 1; }
        }
      }
    }
    // Niemand steht auf einem anderen: sanft auseinander (auch das ist nur Sache der Disziplin).
    for (let i = 0; i < kader.length; i++) for (let j = i + 1; j < kader.length; j++) {
      if (K.dsSzeneVon(d, kader[i]) && K.dsSzeneVon(d, kader[j])) continue;
      const a = kader[i], b = kader[j], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
      if (l >= 0.9) continue;
      const nx = l > 0.01 ? dx / l : 0.7, ny = l > 0.01 ? dy / l : -0.7, s = Math.min((0.9 - l) / 2, 1.2 * dt);
      a.x = klemme(a.x - nx * s, 0.6, HOF.breite - 0.6); a.y = klemme(a.y - ny * s, 0.6, HOF.tiefe - 0.6);
      b.x = klemme(b.x + nx * s, 0.6, HOF.breite - 0.6); b.y = klemme(b.y + ny * s, 0.6, HOF.tiefe - 0.6);
    }
    // Zufallsbegegnungen: wer ohnehin neben einem Gegner steht (z. B. im Vorbeigehen), kann zulangen.
    naechste -= dt;
    if (naechste <= 0) {
      naechste = 1;
      for (const a of kader) for (const b of kader) if (a.seite !== b.seite && !K.dsWunsch(d, a) && K.dsNah(d, a, b)) K.dsGelegenheit(d, a, b);
      // Wer keine Skrupel hat und gerade an einem arbeitenden Gegner steht, greift in dessen Arbeit (heimlich).
      for (const a of kader) for (const b of kader) {
        if (a.seite === b.seite || !b.arbeitet || !K.dsNah(d, a, b)) continue;
        const t = K.dsTrick(d, a, b);
        if (t && t.gelungen) { b.werk = 0; punkte[b.seite] = Math.max(0, punkte[b.seite] - 1); }
      }
    }
  }
  return { d, kader, punkte, rufe, karten, schritt };
}
if (typeof module !== "undefined") module.exports = { HOF, hofKader, bauHof };
