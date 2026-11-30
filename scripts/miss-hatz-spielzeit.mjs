// HATZ: RHO JE SPIEL UND PP UEBER DEN NODE-MOTOR, je Spielzeit-Regel (30.11., docs/design/lange-disziplinen-kuerzen-30-11.md).
// Ohne Browser (der Chromium-Weg von scripts/miss-spurt-mischung.mjs braucht die Aufnahme-Sperre). Format Hatz ausdruecklich gesetzt.
// Aufruf: OLY_FORM_MODUS=echt node scripts/miss-hatz-spielzeit.mjs [spiele=24] [--spielzeit=alt|kurz|<json>] [--pp[=laeufe]]
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ladeKaderFamilieAusDatei, disziplinMessen, spurtFormatAnteile } from "./lib/rangtreue-messung.mjs";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const SPIELE = Number(args.find((a) => !a.startsWith("--")) || 24);
const SZ = (args.find((a) => a.startsWith("--spielzeit=")) ?? "").slice("--spielzeit=".length) || null;
const GEW = (args.find((a) => a.startsWith("--gewichte=")) ?? "").slice("--gewichte=".length) || null;
const PP = args.find((a) => a === "--pp" || a.startsWith("--pp="));
const PP_LAEUFE = PP && PP.includes("=") ? Number(PP.split("=")[1]) : 48;
const geladen = ladeKaderFamilieAusDatei(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
const MISCHUNG = args.includes("--mischung");
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"), MISCHUNG ? { kader: geladen.familie[0] } : {});
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
if (SZ) await seite.evaluate((w) => window.__arena.spielzeit(w), SZ.startsWith("{") ? JSON.parse(SZ) : SZ);
if (MISCHUNG) {
  // SPURT-MISCHUNG wie das Spiel sie spielt (Format je Saat per Hash), danach die drei Einzelformate (ausdruecklich gesetzt).
  console.log("Formatwahl:", JSON.stringify(await spurtFormatAnteile(seite)));
  const m = await disziplinMessen(seite, "spurt", { n: SPIELE, kaderFamilie: geladen.familie });
  console.log(`MISCHUNG rho je Spiel ${m.spielMed} (Spannweite ${m.spielSpan}), Saison ${m.saisonMed}`);
  for (const f of ["klassisch", "hatz", "hyrox"]) {
    await seite.evaluate((x) => window.__arena.bahnFlags({ spurtFormat: x }), f);
    const e = await disziplinMessen(seite, "spurt", { n: SPIELE, kaderFamilie: geladen.familie });
    console.log(`${f} rho je Spiel ${e.spielMed}, Saison ${e.saisonMed}`);
  }
  process.exit(0);
}
await seite.evaluate(() => window.__arena.bahnFlags({ spurtFormat: "hatz" }));
if (GEW) await seite.evaluate((g) => window.__arena.hatzGewichte(g), JSON.parse(GEW));
const r = await disziplinMessen(seite, "spurt", { n: SPIELE, kaderFamilie: geladen.familie });
console.log(`Hatz, Spielzeit ${SZ ?? "Motor-Vorgabe"}: rho je Spiel ${r.spielMed} (Spannweite ${r.spielSpan}), Saison ${r.saisonMed} (Spannweite ${r.saisonSpan})`);
if (PP) {
  for (const versatz of [0, 10000000]) {
    const e = await seite.evaluate(([n, v]) => {
      const st = window.setTimeout; window.setTimeout = () => 0;
      try { return window.__arena.einflussVon("spurt", n, undefined, v); } finally { window.setTimeout = st; }
    }, [PP_LAEUFE, versatz]);
    console.log(`Hatz Pp (Saatversatz ${versatz}): ${e.abweichungPp}`);
    if (args.includes("--detail")) console.log(JSON.stringify(e, (k, w) => (typeof w === "number" ? Math.round(w * 100) / 100 : w)).slice(0, 1500));
  }
}
