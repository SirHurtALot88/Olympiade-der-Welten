function liste(v: string | null | undefined): { id?: string; ebayAktiv?: boolean }[] {
  if (!v) return [];
  try {
    const x = JSON.parse(v) as unknown;
    return Array.isArray(x) ? (x as { id?: string; ebayAktiv?: boolean }[]) : [];
  } catch {
    return [];
  }
}

/**
 * Verknüpfen mit einem alten Artikel nur, wenn er bei eBay AKTIV ist (Chris 28.12.2026: „Nie verknüpfen, neu anlegen“).
 * Inaktive Billbee-Artikel lassen sich per API nicht wieder aktiv setzen (PATCH erlaubt IsDeactivated nicht); eine
 * Verknüpfung über deren SKU hinge an einem deaktivierten Artikel. Solche Karten werden ein neuer, eigener Artikel.
 */
export function verknuepfbar(schonDaJson: string | null | undefined, articleId: string | null | undefined): boolean {
  if (!articleId) return false;
  return liste(schonDaJson).some((a) => a.id === articleId && a.ebayAktiv === true);
}
