/**
 * „Gefragt und fehlt“, Beliebtheit = Turnierdecks der letzten 4 Wochen (Chris, 13.12.2026): Die Aufrufe gesamt bei YGOPRODeck sind eine
 * Alltime-Liste (Effektverschleierin, Nibiru). Gezählt wird, in wie vielen der aktuellen Turnierdecks eine Karte vorkommt.
 * Reine Rechnung plus ein Abruf mit eingespritztem `fetch` (testbar ohne Netz); der Abruf selbst steht in `gefragtSync.ts`.
 *
 * Quelle: getDecks.php, Format „Tournament Meta Decks“, höchstens 20 Decks je Abruf, neueste zuerst, `submit_date` relativ („1 week ago“).
 */
export const DECKS_URL = "https://ygoprodeck.com/api/decks/getDecks.php";
export const DECKS_FORMAT = "Tournament Meta Decks";
export const DECKS_SEITE = 20;
/** Harte Obergrenze der Abrufe je Lauf (4 Wochen sind etwa 20 Seiten). */
export const DECKS_MAX_SEITEN = 40;
/** Mindestpause zwischen zwei Abrufen. */
export const DECKS_PAUSE_MS = 1000;

export interface DeckRoh {
  main_deck?: string | null;
  extra_deck?: string | null;
  side_deck?: string | null;
  submit_date?: string | null;
}

export interface DeckZaehlung {
  /** Haupt-ID -> in wie vielen Decks (je Deck einmal). */
  decks: Map<number, number>;
  /** Haupt-ID -> Kopien über alle Decks (main + extra + side). */
  kopien: Map<number, number>;
  /** Zahl der ausgewerteten Decks (Y). */
  anzahl: number;
}

/** „1 month ago“, „2 years ago“: außerhalb der 4 Wochen. */
export const istAlt = (submitDate: string | null | undefined): boolean => /month|year/i.test(submitDate ?? "");

function ids(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const a: unknown = JSON.parse(json);
    return Array.isArray(a) ? a.map(String) : [];
  } catch {
    return [];
  }
}

/** Alternative Artworks haben eigene IDs (`card_images`): auf die Haupt-ID abbilden. */
export function baueIdKarte(karten: { id?: number; card_images?: { id?: number }[] }[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const k of karten) {
    if (k.id === undefined) continue;
    m.set(k.id, k.id);
    for (const b of k.card_images ?? []) if (b.id !== undefined && !m.has(b.id)) m.set(b.id, k.id);
  }
  return m;
}

/** Zählt je Karte die Decks (je Deck einmal) und die Kopien. Decks außerhalb der 4 Wochen zählen nicht. Unbekannte IDs werden übersprungen. */
export function zaehleDecks(decks: DeckRoh[], idKarte: Map<number, number>): DeckZaehlung {
  const z: DeckZaehlung = { decks: new Map(), kopien: new Map(), anzahl: 0 };
  for (const d of decks) {
    if (istAlt(d.submit_date)) continue;
    z.anzahl++;
    const imDeck = new Set<number>();
    for (const roh of [...ids(d.main_deck), ...ids(d.extra_deck), ...ids(d.side_deck)]) {
      const id = idKarte.get(Number(roh));
      if (id === undefined) continue;
      imDeck.add(id);
      z.kopien.set(id, (z.kopien.get(id) ?? 0) + 1);
    }
    for (const id of imDeck) z.decks.set(id, (z.decks.get(id) ?? 0) + 1);
  }
  return z;
}

/**
 * Holt die Turnierdecks seitenweise, bis eine Seite überwiegend aus Decks „month/year“ besteht, leer ist oder die Obergrenze erreicht ist.
 * Decks außerhalb der 4 Wochen (auch auf der letzten Seite) werden verworfen. Zwischen den Abrufen mindestens `pauseMs`.
 */
export async function holeTurnierDecks(
  fetchFn: typeof fetch,
  opts: { pauseMs?: number; maxSeiten?: number; schlafen?: (ms: number) => Promise<void> } = {}
): Promise<{ decks: DeckRoh[]; seiten: number }> {
  const pause = opts.pauseMs ?? DECKS_PAUSE_MS;
  const max = opts.maxSeiten ?? DECKS_MAX_SEITEN;
  const schlafen = opts.schlafen ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const decks: DeckRoh[] = [];
  let seiten = 0;
  for (let i = 0; i < max; i++) {
    if (i > 0) await schlafen(pause);
    const url = `${DECKS_URL}?format=${encodeURIComponent(DECKS_FORMAT)}&offset=${i * DECKS_SEITE}&limit=${DECKS_SEITE}`;
    const res = await fetchFn(url, { headers: { "user-agent": "LEC-Einkauf-Radar" } });
    if (!res.ok) throw new Error(`ygoprodeck.com (Decks) antwortet mit HTTP ${res.status}`);
    const seite = (await res.json()) as DeckRoh[];
    seiten++;
    if (!Array.isArray(seite) || seite.length === 0) break;
    const alt = seite.filter((d) => istAlt(d.submit_date)).length;
    decks.push(...seite.filter((d) => !istAlt(d.submit_date)));
    if (alt * 2 >= seite.length) break;
  }
  return { decks, seiten };
}
