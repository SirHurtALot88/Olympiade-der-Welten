/**
 * „Im Postfach bestätigen“ soll die passende Meldung öffnen: der Knopf merkt sich ihre Kennung, das Postfach liest sie beim Aufbau.
 * Nur im Browser und nur für den nächsten Aufbau; „Zurück“ stellt weiter den gemerkten Seitenstand her.
 */
import { ABSCHLUSS_QUELLE } from "@/lib/foundation/inbox-abschluss";

let wunsch: string | null = null;

/** Dieselbe Kennung, die `buildAbschlussMeldungen` vergibt. */
export function merkeAbschlussWunsch(input: { saveId: string; teamId: string; art: "angebot" | "ausland"; id: string }): void {
  wunsch = `${ABSCHLUSS_QUELLE}:${input.saveId}:${input.teamId}:${input.art}:${input.id}`;
}

export const postfachWunsch = () => wunsch;

export function vergissPostfachWunsch(): void {
  wunsch = null;
}
