/**
 * Fehler- und Sperrgründe des Transfermarkts als deutscher Klartext (Chris, 28.11.: „roher Schlüssel
 * `vorstand_transferbudget_nicht_freigegeben` wird angezeigt“). Zeigt NIE einen rohen Schlüssel: bekannte Codes bekommen ihren Satz
 * (mit Lösungsweg), alles andere läuft über die Übersetzung der Verhandlungs-Signale, deren Rückfall ein generischer Hinweis ist.
 */
import { frischVerlaengertText, istFrischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import { formatNegotiationSignalLabel } from "@/lib/foundation/tabs/foundation-format-render-helpers";
import { formatMarketPreviewError } from "@/lib/room/parse-room-write-context";

/** Sieht der Text wie ein Schlüssel aus (`wort_wort`, `wort:wort`) und nicht wie ein Satz? */
export function siehtAusWieSchluessel(text: string): boolean {
  const t = text.trim();
  return /^[a-z0-9]+(?:[_:.-][a-z0-9]+)+$/i.test(t) && !/\s/.test(t);
}

export function marktGrundText(code: string | null | undefined): string | null {
  if (code == null) return null;
  const roh = code.trim();
  if (!roh) return null;
  if (istFrischVerlaengertGrund(roh)) return `${frischVerlaengertText(roh)}.`;
  const uebersetzt = formatMarketPreviewError(roh);
  if (uebersetzt && !siehtAusWieSchluessel(uebersetzt)) return uebersetzt;
  return formatNegotiationSignalLabel(roh);
}

/** Ist es ein Grund der Vorstands-Freigabe (Transfer- oder Gehaltstopf)? */
export function istVorstandFreigabeGrund(code: string | null | undefined): boolean {
  return code === "vorstand_transferbudget_nicht_freigegeben" || code === "vorstand_gehaltsbudget_nicht_freigegeben";
}
