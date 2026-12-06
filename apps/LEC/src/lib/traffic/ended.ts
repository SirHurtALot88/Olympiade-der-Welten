/**
 * Beendete Angebote aus dem Traffic-Bericht erkennen (Chris, 02.12.2026): der eBay-Shop-Abruf scheitert mit HTTP 403, der Bericht
 * "Listings Traffic Report" führt aber jedes Angebot mit eBay-Artikelnummer (1.670 Angebote bei 1.669 aktiven). Was eine Artikelnummer in LEC
 * hat und im frischen Bericht fehlt, ist beendet; was wieder drin steht, ist wieder gelistet.
 */
export interface EndedArticle {
  id: string;
  ebayItemId: string | null;
  createdAt: Date;
  ebayEndedAt: Date | null;
}

export interface EndedResult {
  /** Neu als beendet erkannt (werden ausgeblendet). */
  ended: string[];
  /** Waren als beendet markiert, stehen aber wieder im Bericht (Markierung wird gelöscht, Einblenden bleibt Handarbeit). */
  relisted: string[];
  /** Grund, warum nichts als beendet erkannt wurde (zu kleiner Bericht), sonst null. */
  skipped: string | null;
}

/** Mindestzahl Angebote im Bericht und Anteil der LEC-Artikel mit Artikelnummer, die er treffen muss (Schutz vor Teil- oder Fremdberichten). */
export const ENDED_MIN_ROWS = 100;
export const ENDED_MIN_SHARE = 0.3;

export function detectEnded(reportItemIds: ReadonlySet<string>, articles: readonly EndedArticle[], periodEnd: Date): EndedResult {
  const withId = articles.filter((a) => a.ebayItemId);
  const inReport = withId.filter((a) => reportItemIds.has(a.ebayItemId as string));
  const relisted = inReport.filter((a) => a.ebayEndedAt !== null).map((a) => a.id);
  if (reportItemIds.size < ENDED_MIN_ROWS || withId.length === 0 || inReport.length < withId.length * ENDED_MIN_SHARE) {
    return { ended: [], relisted, skipped: `Bericht zu klein für die Beendet-Erkennung (${reportItemIds.size} Angebote, ${inReport.length} von ${withId.length} LEC-Artikeln getroffen)` };
  }
  // Artikel, die erst nach dem Berichtsende in LEC angelegt wurden, können noch gar nicht im Bericht stehen.
  const cutoff = periodEnd.getTime() - 86_400_000;
  const ended = withId.filter((a) => !reportItemIds.has(a.ebayItemId as string) && a.ebayEndedAt === null && a.createdAt.getTime() < cutoff).map((a) => a.id);
  return { ended, relisted, skipped: null };
}
