/** Welche Meldung auf welche Seite gehoert (02.01.). Rein nach Art der Meldung; die Titelseite nimmt Aufmacher und zwei mittlere. */
import type { Meldung } from "@/lib/zeitung/typen";

const MARKT = /^(T0|Z30|Z31|Z32|Z33|Z34|Z45|Z91|K10|K13|K17)/;
const MENSCHEN = /^(Z23|K12|Z25|K15|K14|Z90|K06|K07)/;
/** Was auf der Titelseite Vorrang hat, in dieser Reihenfolge; alles andere nach der Reihenfolge der Ausgabe. */
const VORRANG = ["Z25", "T01", "K11", "K16", "Z16", "Z03", "Z04", "K01", "Z06"];

export function teileAuf(meldungen: Meldung[]) {
  // Die Tabellen stehen als eigene Bloecke auf den Seiten.
  const alle = meldungen.filter((m) => !m.z.startsWith("Z01"));
  const aufmacher = alle.find((m) => m.platz === "A") ?? alle[0];
  const rang = (m: Meldung) => {
    const i = VORRANG.findIndex((z) => m.z.startsWith(z));
    return i < 0 ? VORRANG.length : i;
  };
  const uebrig = alle.filter((m) => m !== aufmacher).sort((a, b) => rang(a) - rang(b));
  const erste = uebrig[0];
  const duell = uebrig.find((m) => m.duell && m !== erste);
  const mitte = [erste, duell ?? uebrig[1]].filter((m): m is Meldung => Boolean(m));
  return {
    aufmacher,
    mitte,
    markt: alle.filter((m) => MARKT.test(m.z)),
    menschen: alle.filter((m) => MENSCHEN.test(m.z)),
    sport: alle.filter((m) => !MARKT.test(m.z) && !MENSCHEN.test(m.z)),
  };
}
