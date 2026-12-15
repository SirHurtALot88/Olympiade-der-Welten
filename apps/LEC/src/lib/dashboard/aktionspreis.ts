/**
 * Aktionspreise sind keine Preisänderung (Chris, 15.12.2026): Billbee übernimmt den eBay-Aktionspreis (15 % Rabatt) als VK und
 * springt nach dem Aktionsende zurück. Der Billbee-Abgleich hat beides als PriceChange gebucht ("Preis heute geändert", obwohl
 * nur die Aktion endete). Ein Paar aus Abschlag und Rücksprung um den Aktionsfaktor innerhalb von 90 Tagen zählt nicht als
 * Preisänderung. Nur Anzeige und Auswertung; im Protokoll bleibt alles erhalten.
 */
export interface PreisAenderung {
  at: Date;
  before: number;
  after: number;
}

export const AKTION_FAKTOR = 0.85;
const FAKTOR_TOLERANZ = 0.03;
const PAAR_TAGE = 90;
const WERT_TOLERANZ = 0.02;
const TAG_MS = 86_400_000;

const istAbschlag = (c: PreisAenderung) => c.before > 0 && Math.abs(c.after / c.before - AKTION_FAKTOR) <= FAKTOR_TOLERANZ;
const istRuecksprung = (c: PreisAenderung) => c.after > 0 && Math.abs(c.before / c.after - AKTION_FAKTOR) <= FAKTOR_TOLERANZ;

/** Indizes (in der übergebenen Reihenfolge, sortiert nach Zeit) der Änderungen, die zu einer Aktion gehören. */
export function aktionsAenderungen(sortiert: PreisAenderung[]): Set<number> {
  const aktion = new Set<number>();
  for (let j = 0; j < sortiert.length; j++) {
    const r = sortiert[j];
    if (!istRuecksprung(r)) continue;
    for (let i = j - 1; i >= 0; i--) {
      const a = sortiert[i];
      if (r.at.getTime() - a.at.getTime() > PAAR_TAGE * TAG_MS) break;
      if (aktion.has(i) || !istAbschlag(a)) continue;
      if (Math.abs(a.before - r.after) <= WERT_TOLERANZ && Math.abs(a.after - r.before) <= WERT_TOLERANZ) {
        aktion.add(i);
        aktion.add(j);
        break;
      }
    }
  }
  return aktion;
}

/** Zeitpunkt der letzten echten Preisänderung je Artikel, ohne Aktionsabschlag und Rücksprung. */
export function letzteEchteAenderung(zeilen: (PreisAenderung & { articleId: string })[]): Map<string, Date> {
  const je = new Map<string, (PreisAenderung & { articleId: string })[]>();
  for (const z of zeilen) (je.get(z.articleId) ?? je.set(z.articleId, []).get(z.articleId)!).push(z);
  const out = new Map<string, Date>();
  for (const [id, liste] of je) {
    liste.sort((a, b) => a.at.getTime() - b.at.getTime());
    const skip = aktionsAenderungen(liste);
    for (let i = liste.length - 1; i >= 0; i--) {
      if (!skip.has(i)) {
        out.set(id, liste[i].at);
        break;
      }
    }
  }
  return out;
}
