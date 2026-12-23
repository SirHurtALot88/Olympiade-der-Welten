/**
 * „Neue Saison starten" wurde gedrueckt bzw. ist durch: ein Ereignis im Fenster statt eines geteilten Busy-Schluessels. Den
 * setzen andere Ladevorgaenge mitten im Start zurueck, und die Fortschrittstafel verschwand dann.
 */
export const SAISONSTART_AUFSETZEN_EREIGNIS = "oly:saisonstart-aufsetzen";

export function meldeSaisonstartAufsetzen(laeuft: boolean): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<boolean>(SAISONSTART_AUFSETZEN_EREIGNIS, { detail: laeuft }));
}
