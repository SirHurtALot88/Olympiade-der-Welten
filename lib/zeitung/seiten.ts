/**
 * Welche Meldung auf welche Seite gehoert (02.01.). Die Titelseite waehlt nach Nachrichtenwert (Chris: Dinge, die nicht direkt
 * auffallen; Spieler, Transfers, Verletzungen, Streit): 1 Konflikte und Aussagen, 2 Transfers und Geruechte, 3 Verletzungen,
 * 4 Spieler, 5 Klubs. Ein Spiel kommt nur vor, wenn ein Spieler oder ein Konflikt die Geschichte ist. Je Art hoechstens zwei.
 */
import type { Meldung } from "@/lib/zeitung/typen";

const MARKT = /^(T0|Z30|Z31|Z32|Z33|Z34|Z45|Z91|K10|K13|K17)/;
const MENSCHEN = /^(Z23|K12|Z25|K15|K14|Z90|K06|K07)/;

/** `H0` ist fuer Herausforderungen zwischen Spielern reserviert (eigener Thread). */
const ARTEN: Array<[art: string, rang: number, muster: RegExp]> = [
  ["konflikt", 1, /^(H0|K15|K16|K07|K06|K05)/],
  ["transfer", 2, /^(T01|T02|T03|K13|K17(?!k)|Z31|Z32|Z45)/],
  ["verletzung", 3, /^(Z25|K12|Z23)/],
  // Ansagen sind Aussagen, aber die leichtesten: erst nach den Spielern.
  ["konflikt", 4.5, /^K09/],
  ["klub", 5, /^(K10|Z30|Z33|Z34|Z91)/],
];
/** Reine Spiel- und Tabellenmeldungen: nie auf der Titelseite. */
const NUR_SPIEL = /^(Z01|Z02|Z03|Z04|Z06|Z14|W01|K17k)/;

function einordnung(m: Meldung) {
  for (const [art, rang, muster] of ARTEN) if (muster.test(m.z)) return { art, rang };
  if (NUR_SPIEL.test(m.z)) return null;
  // Alles Uebrige, in dem ein Spieler die Geschichte ist.
  return m.spieler.length ? { art: "spieler", rang: 4 } : null;
}

export function titelMeldungen(meldungen: Meldung[]) {
  const alle = meldungen.filter((m) => !m.z.startsWith("Z01"));
  // Sonderausgaben (Halbzeit, Saisonende): ihr Aufmacher mit Kennzahlen bleibt vorn.
  const fest = alle.find((m) => m.platz === "A" && m.zahlen);
  const wahl = alle
    .filter((m) => m !== fest)
    .flatMap((m, i) => {
      const e = einordnung(m);
      return e ? [{ m, ...e, i }] : [];
    })
    .sort((a, b) => a.rang - b.rang || Number(b.m.platz === "A") - Number(a.m.platz === "A") || a.i - b.i);
  const je = new Map<string, number>();
  const aus: Meldung[] = fest ? [fest] : [];
  for (const w of wahl) {
    // Zweimal „Sensation“ nebeneinander ist eine zu viel.
    const schluessel = w.m.z.startsWith("K01") ? "sensation" : w.art;
    const n = je.get(schluessel) ?? 0;
    if (n >= (schluessel === "sensation" ? 1 : 2) || (je.get(`art:${w.art}`) ?? 0) >= 2) continue;
    je.set(schluessel, n + 1);
    if (schluessel !== w.art) je.set(`art:${w.art}`, (je.get(`art:${w.art}`) ?? 0) + 1);
    else je.set(`art:${w.art}`, n + 1);
    aus.push(w.m);
  }
  // Duenne Woche: keine Loecher. Erst eine weitere der uebrigen Meldungen, zur Not Serie oder Ueberraschung aus dem Sport.
  if (aus.length < 5) {
    for (const w of wahl) if (aus.length < 5 && !aus.includes(w.m) && !w.m.z.startsWith("K01")) aus.push(w.m);
    for (const m of alle) if (aus.length < 4 && !aus.includes(m) && /^(Z06|Z04)/.test(m.z)) aus.push(m);
  }
  return aus.slice(0, 7);
}

export function teileAuf(meldungen: Meldung[]) {
  // Die Tabellen stehen als eigene Bloecke auf den Seiten.
  const alle = meldungen.filter((m) => !m.z.startsWith("Z01"));
  const [aufmacher, ...rest] = titelMeldungen(alle);
  return {
    aufmacher,
    mitte: rest.slice(0, 3),
    anreisser: rest.slice(3),
    markt: alle.filter((m) => MARKT.test(m.z)),
    menschen: alle.filter((m) => MENSCHEN.test(m.z)),
    sport: alle.filter((m) => !MARKT.test(m.z) && !MENSCHEN.test(m.z)),
  };
}
