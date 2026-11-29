/**
 * AUSWERTUNG KADERGROESSE, ZWEITE MESSUNG (29.11., docs/design/kadergroesse-messung2-29-11.md).
 *
 * Liest die Rohdaten der Messlaeufe `scripts/miss-teamfinanzen-saison.ts --kader-messung --seasons 2` (32 KI-Teams ab Saison 1,
 * je Variante mehrere Saatstroeme) und druckt je Variante Mittelwert und Spanne (min–max ueber die Laeufe) fuer Saison 1, Saison 2
 * und beide zusammen: Kader nach Draft und Kauflauf, Form, Last, Verletzungen, Besetzung, Finanzen, Kaderstaerke, Rangtreue.
 *
 *   npx tsx scripts/auswerte-kadergroesse-messung2.ts heute=/tmp/a.json,/tmp/b.json plus2=/tmp/c.json,/tmp/d.json plus4=...
 *   (Zusatz `--rho-je-disziplin`: Tabelle rho je Disziplin, Mittel ueber Laeufe und Saisons)
 */
import fs from "node:fs";

type TeamSnap = { kader: number; cash: number; budget: number; gehaltIst: number; marktwert: number; schuld: number; staerke: number };
type Snap = Record<string, TeamSnap>;
type Phase = {
  snap?: Snap;
  formLast?: { liga: Record<string, number>; teams: Array<Record<string, number | string>> };
  rho?: { liga: { rhoMittel: number; rhoOhneFormMittel: number; spiele: number }; disziplinen: Record<string, { spiele: number; rhoMittel: number; rhoOhneFormMittel: number }> };
  optJeTeam?: Record<string, number | null>;
  sponsorCashJeTeam?: Record<string, number>;
};
type Lauf = { label: string; kaderVerschiebung?: { plus: number; min: number; max: number; startkassePlus?: number }; phasen: Record<string, Phase> };

const summe = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mittel = (xs: number[]) => (xs.length ? summe(xs) / xs.length : NaN);

function kennzahlenSaison(l: Lauf, n: 1 | 2): Record<string, number> | null {
  const p = l.phasen;
  const sp = p[`s${n}_03_nach_spieltagen`];
  if (!sp?.formLast) return null;
  const min = l.kaderVerschiebung?.min ?? 8;
  const opt = sp.optJeTeam ?? {};
  const kauf = n === 1 ? p.s1_01_nach_draft?.snap : p.s2_01_nach_kaufphase?.snap;
  const start = p[`s${n}_02_saisonstart`]?.snap ?? kauf ?? {};
  const ende = p[`s${n}_04_nach_abschluss`]?.snap ?? sp.snap ?? {};
  const kaufTeams = Object.entries(kauf ?? {});
  const fl = sp.formLast.liga;
  const endeTeams = Object.values(ende);
  return {
    kaderNachKauf: mittel(kaufTeams.map(([, t]) => t.kader)),
    kaderMinWert: Math.min(...kaufTeams.map(([, t]) => t.kader)),
    kaderMaxWert: Math.max(...kaufTeams.map(([, t]) => t.kader)),
    amMinimum: kaufTeams.filter(([, t]) => t.kader <= min).length,
    aufOpt: kaufTeams.filter(([id, t]) => opt[id] != null && t.kader >= (opt[id] as number)).length,
    unterOpt: mittel(kaufTeams.map(([id, t]) => Math.max(0, ((opt[id] as number | null) ?? t.kader) - t.kader))),
    formMittel: fl.formMittel,
    formP10: fl.formP10,
    anteilSchlecht: fl.anteilSchlecht,
    verletzungsFaelle: fl.verletzungsFaelleJeTeam,
    verletzteTage: fl.verletzteSpielerTageJeTeam,
    einsaetze: fl.einsaetzeJeSpielerUndTag,
    bremsen: fl.erschoepfungsBremsenJeTeam,
    voll: fl.anteilVollBesetzt,
    vollGross: fl.anteilVollBesetztGross,
    fehlend: fl.fehlendePlaetzeJeTeam,
    gehaltJeTeam: mittel(Object.values(start).map((t) => t.gehaltIst)),
    gehaltSumme: summe(Object.values(start).map((t) => t.gehaltIst)),
    kasseEndeJeTeam: mittel(endeTeams.map((t) => t.cash)),
    kasseMin: Math.min(...endeTeams.map((t) => t.cash)),
    imMinus: endeTeams.filter((t) => t.cash < 0).length,
    schuld: summe(endeTeams.map((t) => t.schuld ?? 0)),
    ligaWert: summe(endeTeams.map((t) => t.cash + t.marktwert)),
    // Abnahme Sponsor-Topf (Chris): Liga-Wert je Saison innerhalb ±3 %. Anfang Saison 1 = Startkassen (noch kein Kader), Saison 2 = Ende Saison 1.
    ligaWertDelta: (() => {
      const anfang = Object.values((n === 1 ? p.s1_00_nach_anlage?.snap : p.s1_04_nach_abschluss?.snap) ?? {});
      const a = summe(anfang.map((t) => t.cash + (n === 1 ? 0 : t.marktwert)));
      return a > 0 ? summe(endeTeams.map((t) => t.cash + t.marktwert)) / a - 1 : NaN;
    })(),
    staerke: mittel(endeTeams.map((t) => t.staerke)),
    sponsor: summe(Object.values(p[`s${n}_04_nach_abschluss`]?.sponsorCashJeTeam ?? {})),
    rho: sp.rho?.liga.rhoMittel ?? NaN,
    rhoOhneForm: sp.rho?.liga.rhoOhneFormMittel ?? NaN,
  };
}

function fmt(werte: number[], d: number, prozent = false): string {
  const ok = werte.filter((w) => Number.isFinite(w));
  if (!ok.length) return "–";
  const f = (v: number) =>
    prozent ? `${(v * 100).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d })} %` : v.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
  const m = mittel(ok);
  const lo = Math.min(...ok);
  const hi = Math.max(...ok);
  return ok.length > 1 && f(lo) !== f(hi) ? `${f(m)} (${f(lo)}–${f(hi)})` : f(m);
}

function main() {
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const varianten = args.map((a) => {
    const [label, pfade] = a.split("=");
    const laeufe = pfade!.split(",").map((pfad) => JSON.parse(fs.readFileSync(pfad, "utf8")) as Lauf);
    return { label: label!, laeufe };
  });
  const zeilen: Array<[string, string, number, boolean?]> = [
    ["Kader nach Draft bzw. Kauflauf Ø", "kaderNachKauf", 1],
    ["  kleinster Kader", "kaderMinWert", 0],
    ["  groesster Kader", "kaderMaxWert", 0],
    ["Teams auf dem Minimum", "amMinimum", 0],
    ["Teams auf (oder ueber) Opt", "aufOpt", 0],
    ["fehlende Plaetze bis Opt je Team", "unterOpt", 2],
    ["Form Ø", "formMittel", 1],
    ["Form p10", "formP10", 1],
    ["Anteil ▼-Spieltage", "anteilSchlecht", 0, true],
    ["Verletzungsfaelle je Team", "verletzungsFaelle", 1],
    ["verletzte Spieler-Spieltage je Team", "verletzteTage", 1],
    ["Einsaetze je Spieler und Spieltag", "einsaetze", 2],
    ["Erschoepfungs-Bremsen je Team", "bremsen", 1],
    ["Spieltage voll besetzt", "voll", 0, true],
    ["grosse Spieltage (10–12) voll", "vollGross", 0, true],
    ["fehlende Plaetze je Team und Saison", "fehlend", 1],
    ["Gehalt je Team (Saisonstart, C)", "gehaltJeTeam", 1],
    ["Σ Gehalt Liga (C)", "gehaltSumme", 0],
    ["Kasse am Saisonende je Team (C)", "kasseEndeJeTeam", 1],
    ["kleinste Kasse am Saisonende (C)", "kasseMin", 1],
    ["Teams im Minus", "imMinus", 0],
    ["Σ Schulden (C)", "schuld", 0],
    ["Liga-Wert Σ Kasse + Σ Kaderwert (C)", "ligaWert", 0],
    ["Liga-Wert gegen Saisonbeginn", "ligaWertDelta", 1, true],
    ["Kaderstaerke Ø (beste 6)", "staerke", 1],
    ["Σ Sponsor gebucht (C)", "sponsor", 0],
    ["rho je Spiel (Erwartung ~ Leistung), Mittel der Disziplinen", "rho", 3],
    ["rho je Spiel ohne Form-Anteil", "rhoOhneForm", 3],
  ];
  for (const n of [1, 2] as const) {
    console.log(`\n### Saison ${n}\n`);
    console.log(`| Kennzahl | ${varianten.map((v) => `${v.label} (n=${v.laeufe.length})`).join(" | ")} |`);
    console.log(`|---|${varianten.map(() => "---:").join("|")}|`);
    const k = varianten.map((v) => v.laeufe.map((l) => kennzahlenSaison(l, n)).filter((x): x is Record<string, number> => x != null));
    for (const [name, key, d, pz] of zeilen) console.log(`| ${name} | ${k.map((ks) => fmt(ks.map((x) => x[key]!), d, pz)).join(" | ")} |`);
  }
  if (process.argv.includes("--rho-je-disziplin")) {
    console.log(`\n### rho je Disziplin (ohne Form-Anteil, Mittel ueber Laeufe und beide Saisons)\n`);
    const alle = new Set<string>();
    const je = varianten.map((v) => {
      const m = new Map<string, number[]>();
      for (const l of v.laeufe)
        for (const n of [1, 2])
          for (const [d, w] of Object.entries(l.phasen[`s${n}_03_nach_spieltagen`]?.rho?.disziplinen ?? {})) {
            alle.add(d);
            (m.get(d) ?? m.set(d, []).get(d)!).push(w.rhoOhneFormMittel);
          }
      return m;
    });
    console.log(`| Disziplin | ${varianten.map((v) => v.label).join(" | ")} |`);
    console.log(`|---|${varianten.map(() => "---:").join("|")}|`);
    for (const d of [...alle].sort()) console.log(`| ${d} | ${je.map((m) => fmt(m.get(d) ?? [], 3)).join(" | ")} |`);
  }
}

main();
