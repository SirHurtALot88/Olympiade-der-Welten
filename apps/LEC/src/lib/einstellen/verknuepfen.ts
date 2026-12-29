import { rarityFromTitle } from "../market/rarity";

function liste(v: string | null | undefined): { id?: string; titel?: string; ebayAktiv?: boolean }[] {
  if (!v) return [];
  try {
    const x = JSON.parse(v) as unknown;
    return Array.isArray(x) ? (x as { id?: string; titel?: string; ebayAktiv?: boolean }[]) : [];
  } catch {
    return [];
  }
}

/**
 * Verknüpfen mit einem alten Artikel nur, wenn er bei eBay AKTIV ist (Chris 28.12.2026: „Nie verknüpfen, neu anlegen“).
 * Inaktive Billbee-Artikel lassen sich per API nicht wieder aktiv setzen (PATCH erlaubt IsDeactivated nicht); eine
 * Verknüpfung über deren SKU hinge an einem deaktivierten Artikel. Solche Karten werden ein neuer, eigener Artikel.
 */
export function verknuepfbar(schonDaJson: string | null | undefined, articleId: string | null | undefined, pack?: number): boolean {
  if (!articleId) return false;
  return liste(schonDaJson).some((a) => a.id === articleId && a.ebayAktiv === true && packPasst(a.titel, pack));
}

/** Packgröße aus dem Artikeltitel („3x …“ = 3er-Pack, sonst Einzelkarte). */
const packVon = (titel: string) => {
  const m = titel.match(/^\s*(\d+)\s*x\s+/i);
  return m ? Number(m[1]) : 1;
};
/** Ein 3er-Pack ist ein anderer Artikel als die Einzelkarte: kein „schon da“ und keine Verknüpfung (Chris 29.12.). Ohne Angabe: passt. */
export function packPasst(titel: string | undefined, pack: number | undefined): boolean {
  if (pack === undefined || !titel) return true;
  return packVon(titel) === Math.max(1, pack);
}
/**
 * Bei eBay aktive Artikel, die „trotzdem neues Angebot“ verlangen: gleiche Packgröße und, wenn `karte` angegeben ist, derselbe Set-Code
 * und dieselbe Seltenheit (Chris 29.12.: andere Codes oder andere Seltenheit sind höchstens ein Hinweis, keine Sperre).
 * Seltenheit im Titel nicht erkennbar: lieber als gleich werten.
 */
export function aktiveGleicherPack(schonDaJson: string | null | undefined, pack: number, karte?: { code: string; seltenheit: string | null }): { id?: string; titel?: string }[] {
  return liste(schonDaJson).filter((a) => a.ebayAktiv === true && packPasst(a.titel, pack) && (!karte || selbeKarte(a.titel, karte)));
}

export function selbeKarte(titel: string | undefined, karte: { code: string; seltenheit: string | null }): boolean {
  if (!titel) return true;
  if (!titel.toUpperCase().includes(karte.code.toUpperCase())) return false;
  const wunsch = karte.seltenheit ? rarityFromTitle(`x ${karte.seltenheit}`) ?? karte.seltenheit : null;
  const r = rarityFromTitle(titel);
  return !(wunsch && r && r !== wunsch);
}
