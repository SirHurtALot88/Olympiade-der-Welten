/**
 * Namens-Normalisierer fuer den Billbee<->eBay-Abgleich (KONZEPT.md Abschnitt 5.2/5.3).
 *
 * - trim, Mehrfach-Leerzeichen zusammenfassen, Gross/Klein vereinheitlichen.
 * - Mengen-Praefix "3x"/"2x " am Anfang wird als Pack-Menge erfasst. Ein Pack
 *   (Menge > 1) und die Einzelkarte sind VERSCHIEDENE Artikel mit eigenem
 *   Bestand, EK und VK (Chris, 02.12.2026: Harpyien Kanalisiererin, 3,19 €
 *   Einzel gegen 14,99 € Pack): der Match-Key traegt die Menge einheitlich als
 *   "3x " (Billbee schreibt "3x ", "3 x " oder "3X"), die Einzelkarte hat keinen Praefix.
 */

const PACK_PREFIX_PATTERN = /^(\d+)\s*[xX]\s*/;

export interface NormalizedName {
  /** Match-Key: klein geschrieben, Whitespace vereinheitlicht, bei einem Pack mit Praefix "3x " (die Einzelkarte hat keinen). */
  normalized: string;
  /** Menge aus einem "3x"/"2x"-Praefix, sonst 1. */
  packQty: number;
  /** Name ohne Pack-Praefix, aber in Original-Schreibweise (fuer Anzeige). */
  displayName: string;
}

function collapseWhitespace(input: string): string {
  return input.trim().replace(/\s+/g, " ");
}

export function normalizeArticleName(raw: string): NormalizedName {
  const trimmed = collapseWhitespace(raw);

  const packMatch = trimmed.match(PACK_PREFIX_PATTERN);
  const packQty = packMatch ? parseInt(packMatch[1], 10) : 1;
  const withoutPackPrefix = packMatch ? trimmed.slice(packMatch[0].length) : trimmed;
  const displayName = collapseWhitespace(withoutPackPrefix);

  const qty = Number.isFinite(packQty) && packQty > 0 ? packQty : 1;
  const normalized = qty > 1 ? `${qty}x ${displayName.toLowerCase()}` : displayName.toLowerCase();

  return {
    normalized,
    packQty: qty,
    displayName,
  };
}

/** Nur der Match-Key, praktisch fuer schnelle Vergleiche. */
export function normalizedNameKey(raw: string): string {
  return normalizeArticleName(raw).normalized;
}
