import type { PlayerProfileTabId } from "@/lib/foundation/player-profile-service";

/**
 * Reiter mit eigenem Kopf in der Seite (`ProfilKopf`: Porträt, Name, Kacheln). Für sie blendet das Regieband Porträt, Name und Teamzeile aus,
 * damit nichts doppelt steht. Ein neuer Reiter im Stil der Profilseiten (22.12.) trägt sich hier ein.
 */
export const TABS_MIT_SEITENKOPF: readonly PlayerProfileTabId[] = ["disciplines", "performance", "achievements"];
