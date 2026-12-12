import type { PrismaClient } from "@prisma/client";
import { dayKey } from "../orders/days";
import { RUNDE_PREFIX, zielspanne, type RegelArtikel, type Stufe, type Zielspanne } from "./regelwerk";
import { ladeRegelArtikel } from "./regelwerkLoad";
import { clampRate, type RateEntry } from "./rates";
import { RATE_START } from "./step";

/**
 * Startsätze (Chris 12.12.2026: „heute schon analysieren und sofort anpassen und direkt mit unterschiedlichen Sätzen starten“).
 *
 * Einmalig für jeden Artikel OHNE Verlauf: Satz nach seiner Stufe im Regelwerk statt einheitlich 9 %, innerhalb seiner Zielspanne
 * (also auch unter der DB-Obergrenze). Die Änderung wird wie eine Runde gebucht (Charge `runde-JJJJ-MM-TT`), damit das Regelwerk sie nach
 * 2 vollen Wochen bewertet und bei Einbruch auf den alten eBay-Satz zurückgeht. `prevRate` ist der Satz, den das Angebot vorher bei eBay hatte.
 * Hat ein Angebot bei eBay schon genau den Startsatz, wird er nur vermerkt (Quelle „start“, keine Runde, keine Bewertung).
 */

/** Wunsch je Stufe: Mitte der Spanne laut Tabelle; Ladenhüter ganz oben („die übelsten Ladenhüter kriegen 15 %“). */
export const START_SATZ_JE_STUFE: Record<Stufe, number> = { selbstlaeufer: 5, laeufer: 7, normal: 9, schwach: 12, ladenhueter: 15 };

export interface StartVorschlag {
  articleId: string;
  name: string;
  listingId: string;
  stufe: Stufe;
  satz: number;
  /** Satz bei eBay vorher (null = nicht in einer Kampagne / unbekannt). */
  alt: number | null;
  grund: string;
}

const nf = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });

/** Startsatz eines Artikels aus seiner Zielspanne (rein). */
export function startSatz(z: Zielspanne): number {
  const anheben = z.stufe === "schwach" || z.stufe === "ladenhueter";
  // Ohne Traffic-Zahlen von eBay keine Einstufung nach Anteil: Standard 9 % (unter der Obergrenze); Ladenhüter erkennt man auch ohne Bericht.
  if (z.ohneZahlen && z.stufe !== "ladenhueter") return clampRate(Math.min(RATE_START, z.obergrenze));
  // Mehr Sichtbarkeit nur, soweit die Marge es trägt: trägt sie die Tabellenspanne nicht, geht der Satz bis an die DB-Obergrenze (z.max).
  // Ohne EK (Obergrenze unbekannt, dann 15 %): unterer Rand der Tabellenspanne (schwach 10, Ladenhüter 13 %); die Gebühr fällt nur beim
  // Verkauf an, und nach 2 Wochen bewertet das Regelwerk die Änderung.
  if (anheben && !z.margeTraegt) return clampRate(z.obergrenze >= z.tabelle.min - 1e-9 ? z.tabelle.min : z.max);
  return clampRate(Math.min(z.max, Math.max(z.min, START_SATZ_JE_STUFE[z.stufe])));
}

/** Plant die Startsätze für alle aktiven Angebote mit Bestand ohne Verlauf (rein). `alt`: listingId → Satz bei eBay. */
export function planeStartsaetze(artikel: RegelArtikel[], history: Map<string, RateEntry[]>, alt: Map<string, number | null>): StartVorschlag[] {
  const out: StartVorschlag[] = [];
  for (const a of artikel) {
    if (a.inTest || !a.active || !(a.stock !== null && a.stock > 0)) continue;
    if ((history.get(a.articleId) ?? []).length > 0) continue;
    const z = zielspanne(a);
    const satz = startSatz(z);
    const anteil = z.organischerAnteil === null ? "" : `, organisch ${nf(z.organischerAnteil * 100)} %`;
    const vorher = alt.get(a.itemId) ?? null;
    const grund = `Startsatz: ${z.ohneZahlen && z.stufe !== "ladenhueter" ? "keine Traffic-Zahlen" : z.label}${anteil} → Ziel ${nf(z.min)}–${nf(z.max)} %${vorher === null ? "" : `, vorher bei eBay ${nf(vorher)} %`}`;
    out.push({ articleId: a.articleId, name: a.name, listingId: a.itemId, stufe: z.stufe, satz, alt: vorher, grund });
  }
  return out;
}

export interface StartErgebnis {
  charge: string;
  geaendert: number;
  vermerkt: number;
  jeStufe: Record<Stufe, { anzahl: number; satz: number[] }>;
  schnittVorher: number | null;
  schnittNachher: number | null;
}

/** Schreibt die Startsätze in den Verlauf (nichts bei eBay; gesetzt wird danach über „Jetzt bei eBay setzen“ bzw. die Automatik). */
export async function uebernehmeStartsaetze(prisma: PrismaClient, alt: Map<string, number | null>, now: Date = new Date()): Promise<StartErgebnis> {
  const { artikel, history } = await ladeRegelArtikel(prisma, now);
  const plan = planeStartsaetze(artikel, history, alt);
  const charge = `${RUNDE_PREFIX}${dayKey(now.toISOString())}`;
  const data = plan.map((p) => {
    const vorher = p.alt ?? RATE_START;
    const gleich = p.alt !== null && Math.abs(p.alt - p.satz) < 1e-9;
    return { articleId: p.articleId, rate: p.satz, since: now, reason: gleich ? `${p.grund} (wie bisher)` : p.grund, prevRate: vorher, source: gleich ? "start" : "regel", batch: gleich ? null : charge };
  });
  if (data.length > 0) await prisma.adRate.createMany({ data });
  const jeStufe = {} as StartErgebnis["jeStufe"];
  for (const p of plan) {
    const e = (jeStufe[p.stufe] ??= { anzahl: 0, satz: [] });
    e.anzahl++;
    if (!e.satz.includes(p.satz)) e.satz.push(p.satz);
  }
  const mitAlt = plan.filter((p) => p.alt !== null);
  const schnitt = (l: number[]) => (l.length ? Math.round((l.reduce((s, x) => s + x, 0) / l.length) * 100) / 100 : null);
  return {
    charge,
    geaendert: data.filter((d) => d.batch !== null).length,
    vermerkt: data.filter((d) => d.batch === null).length,
    jeStufe,
    schnittVorher: schnitt(mitAlt.map((p) => p.alt as number)),
    schnittNachher: schnitt(plan.map((p) => p.satz)),
  };
}
