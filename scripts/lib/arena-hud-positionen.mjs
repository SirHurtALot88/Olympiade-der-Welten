// DERSELBE KNOPF AN DERSELBEN STELLE (Chris, 02.01.): vergleicht die gemessenen Rechtecke der festen Elemente über alle Disziplinen.
// Eingabe: Zeilen aus messung.jsonl von scripts/arena-alle-disziplinen-aufnahmen.mjs (Feld `fest`: Kennung -> [x, y, breite, hoehe]).

/** Kennung(en) je Element (Mini-DM hat eigene Knöpfe) und welche Kanten fest sein müssen. */
export const FESTE_ELEMENTE = [
  { name: "Pause/Start", kennungen: ["play", "mdffaStart"], kanten: ["x", "y"] },
  { name: "Tempo", kennungen: ["spd", "mdffaSpeedBtn"], kanten: ["x", "y"] },
  { name: "HUD-Größe", kennungen: ["arena-hud-groesse"], kanten: ["x", "y"] },
  { name: "Vollbild", kennungen: ["voll"], kanten: ["x", "y"] },
  { name: "Hilfe", kennungen: ["hilfe"], kanten: ["x", "y"] },
  { name: "Seite", kennungen: ["oly-arena-vollflaeche-aus"], kanten: ["x", "y"] },
  { name: "Weiter", kennungen: ["oly-arena-buehne-weiter"], kanten: ["rechts", "y"] },
  { name: "Spielstand", kennungen: ["arena-hud-stand"], kanten: ["x", "y", "breite"] },
];

const kante = (r, k) => (k === "x" ? r[0] : k === "y" ? r[1] : k === "breite" ? r[2] : r[0] + r[2]);

/** Abweichungen je Aufnahmeart (also je Bildschirmgröße und Spielzustand); leer = alles steht fest. */
export function findeVerschiebungen(zeilen, toleranz = 2) {
  const funde = [];
  const arten = [...new Set(zeilen.filter((z) => z.fest).map((z) => z.name))];
  for (const art of arten) {
    const gruppe = zeilen.filter((z) => z.fest && z.name === art);
    for (const el of FESTE_ELEMENTE) {
      const werte = gruppe
        .map((z) => ({ d: z.d, r: el.kennungen.map((k) => z.fest[k]).find(Boolean) }))
        .filter((w) => w.r);
      for (const k of el.kanten) {
        if (werte.length < 2) continue;
        const sortiert = werte.map((w) => kante(w.r, k)).sort((a, b) => a - b);
        const mitte = sortiert[Math.floor(sortiert.length / 2)];
        for (const w of werte) {
          const ist = kante(w.r, k);
          if (Math.abs(ist - mitte) > toleranz) funde.push({ art, element: el.name, kante: k, disziplin: w.d, ist, soll: mitte });
        }
      }
    }
  }
  return funde;
}
