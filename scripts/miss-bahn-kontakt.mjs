// H4b (13.12.): Zaehler des Bahn-Kontakts im Zeitfahren je Spiel (Begegnungen, Rempler, Rausschub, Sturz, Hilfen, verlorene Sekunden)
// und die Spieldauer in Anzeige-Sekunden (Zielzeit des Letzten plus Startabstand). Node-Motor, kein Chromium.
// Aufruf: env -u NODE_OPTIONS node scripts/miss-bahn-kontakt.mjs [spiele] [--alt]
import path from "node:path";
import { fileURLToPath } from "node:url";
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { oeffneNodeSeite } = await import("./lib/node-arena-seite.mjs");
const spiele = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 24);
const regel = process.argv.includes("--alt") ? "alt" : "neu";
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
const ergebnis = await seite.evaluate(([n, r]) => {
  const A = window.__arena; A.bahnKontakt(r);
  const aus = [];
  for (let s = 0; s < n; s += 1) {
    const x = A.spieleBahn("time-trial", 7000 + s);
    const k = A.bahnKontaktStand();
    aus.push({ s, seiten: x ? x.seiten : null, k: { ...k, log: k.log.slice(0, 40) } });
  }
  return aus;
}, [spiele, regel]);
const sum = (f) => ergebnis.reduce((a, e) => a + f(e), 0) / ergebnis.length;
const z = (k) => sum((e) => e.k[k]).toFixed(2);
console.log(`Bahn-Kontakt ${regel}, ${spiele} Spiele: Begegnungen ${z("begegnungen")} | Platz ${z("platz")} | Tuer ${z("tuer")} | Ueberholt ${z("ueberholt")} | Rempler ${z("rempler")} | abgeprallt ${z("abgeprallt")} | Rausschub ${z("rausschub")} | Stuerze ${z("stuerze")} | Hilfen ${z("hilfen")} | Verlust s ${z("verlustS")}`);
console.log("Spiele mit Sturz:", ergebnis.filter((e) => e.k.stuerze).length, "von", ergebnis.length, "; mit Hilfe:", ergebnis.filter((e) => e.k.hilfen).length);
seite.schliessen();
