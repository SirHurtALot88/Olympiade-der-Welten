/**
 * EINE REIHE FÜR ALLE GROSSEN RECHNUNGEN (27.12.). Spieltagsabschluss, Kalenderwoche, Fenster zum Saisonwechsel und KI-Käufe zum
 * Saisonstart rechnen je in einem eigenen Prozess mit bis zu 1,3 GB. Zwei zugleich passen nicht auf den 3,7-GB-Server, auch nicht aus
 * zwei Spielständen. Deshalb gibt es im ganzen Server EINEN Platz: wer ihn nicht bekommt, wartet, der Reihe nach.
 *
 * Den freien Speicher prüft jeder erst, wenn er dran ist. Vorausrechnungen, auf die niemand wartet, stellen sich nicht an.
 * An `globalThis`, weil `server.ts` und die Next-Routen Module getrennt laden.
 */
type Inhaber = { weicht?: () => void };
type Reihe = { inhaber: Inhaber | null; wartende: Array<{ inhaber: Inhaber; dran: (frei: () => void) => void }> };

const speicher = globalThis as typeof globalThis & { __olyRechenReihe?: Reihe };
const reihe = (speicher.__olyRechenReihe ??= { inhaber: null, wartende: [] });

/** So lange dauert es, bis das System den Speicher des beendeten Prozesses wieder als frei meldet. */
const LUFT_MS = 300;

function freigabe(): () => void {
  let offen = true;
  return () => {
    if (!offen) return;
    offen = false;
    const naechster = reihe.wartende.shift();
    reihe.inhaber = naechster?.inhaber ?? null;
    if (naechster) setTimeout(() => naechster.dran(freigabe()), LUFT_MS);
  };
}

/**
 * Entbehrliche kleine Rechen-Prozesse (reine Anzeige, z. B. Rang am Saisonende) stehen nicht in der Reihe: sie weichen, sobald eine
 * große Rechnung den Platz nimmt. Die Rückgabe meldet sie wieder ab.
 */
const entbehrlich = ((globalThis as Record<symbol, unknown>)[Symbol.for("oly.nebenKinder")] ??= new Set<() => void>()) as Set<() => void>;

export function meldeEntbehrlichesKind(beende: () => void): () => void {
  entbehrlich.add(beende);
  return () => void entbehrlich.delete(beende);
}

/** Rechnet gerade eine große Rechnung (oder wartet eine)? */
export function rechenPlatzBesetzt(): boolean {
  return reihe.inhaber !== null;
}

/**
 * Belegt den Platz, wenn er frei ist, sonst `null`. Die Rückgabe gibt ihn wieder frei.
 * `weicht`: wird gerufen, sobald sich jemand anstellt; der Inhaber darf dann aufhören.
 */
export function nimmRechenPlatzSofort(weicht?: () => void): (() => void) | null {
  if (reihe.inhaber) return null;
  reihe.inhaber = { weicht };
  for (const beende of [...entbehrlich]) beende();
  entbehrlich.clear();
  return freigabe();
}

/** Wartet, bis der Platz frei ist. */
export function nimmRechenPlatz(): Promise<() => void> {
  const sofort = nimmRechenPlatzSofort();
  if (sofort) return Promise.resolve(sofort);
  return new Promise((dran) => {
    reihe.wartende.push({ inhaber: {}, dran });
    reihe.inhaber?.weicht?.();
  });
}
