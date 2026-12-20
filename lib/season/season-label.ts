type SeasonLabelInput = {
  seasonId?: string | null;
  seasonName?: string | null;
};

function extractSeasonNumber(input: SeasonLabelInput) {
  const idMatch = String(input.seasonId ?? "").match(/season-(\d+)/i);
  if (idMatch) {
    return Number(idMatch[1]);
  }

  const nameMatch = String(input.seasonName ?? "").match(/\bseason\s+(\d+)\b/i);
  if (nameMatch) {
    return Number(nameMatch[1]);
  }

  return null;
}

export function getCanonicalSeasonLabel(input: SeasonLabelInput) {
  const seasonNumber = extractSeasonNumber(input);
  if (seasonNumber != null) {
    return `Season ${seasonNumber}`;
  }

  const trimmedName = String(input.seasonName ?? "").trim();
  return trimmedName || "Season";
}

export function getCanonicalSeasonLabelAtOffset(input: SeasonLabelInput, offset = 0) {
  const seasonNumber = extractSeasonNumber(input);
  if (seasonNumber != null) {
    return `Season ${seasonNumber + Math.max(0, offset)}`;
  }

  const baseLabel = getCanonicalSeasonLabel(input);
  return offset === 0 ? baseLabel : `${baseLabel} +${offset}`;
}

/**
 * Anzeige-Form eines Saison-Labels: „Season 3“ wird zu „Saison 3“ (die App ist deutsch). Nur fuer Texte auf dem Bildschirm;
 * der Name im Spielstand und alle Schluessel bleiben unveraendert (`getCanonicalSeasonLabel`).
 */
export function saisonAnzeige(label: string | null | undefined): string {
  return String(label ?? "").replace(/\bSeason(?=\s*\d)/gi, "Saison");
}
