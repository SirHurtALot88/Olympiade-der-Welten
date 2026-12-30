/**
 * GEHALT BEIM WECHSEL (Chris 22.12., Stempel `wechselGehalt`): Anschluss der gemeinsamen Zustimmungs-Funktion (`spieler-zustimmung.ts`) an die Wechsel zwischen Klubs.
 * Gerechnet wird VOR dem Verkauf (danach steht der Spieler in keinem Kader mehr, sein heutiges Gehalt und seine Moral waeren weg).
 */
import { gehaltOhneKuerzung } from "@/lib/contracts/abstiegs-klausel";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { mindestGehaltBeimWechsel, wechselAusnahmeAusSpielstand } from "@/lib/market/spieler-zustimmung";
import { previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { sichtFuerSpieler } from "@/lib/market/ausland-direktkauf";
import { wechselGehaltAktivFuer } from "@/lib/resolve/wechsel-gehalt";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";

/** Das Gehalt je Saison, unter dem dieser Spieler von seinem Klub nicht weggeht. 0 = keine Huerde (Regel aus, Ausnahme oder kein Vertrag). */
export function mindestGehaltImWechsel(gameState: GameState, eintrag: Pick<RosterEntry, "playerId" | "teamId" | "salary" | "ligaGehalt"> | null | undefined): number {
  if (!eintrag || !wechselGehaltAktivFuer(gameState)) return 0;
  const gehaltJetzt = eintrag.salary ?? 0;
  if (!(gehaltJetzt > 0)) return 0;
  // TEMPO (28.12.): beim Bieten fragt jeder Klub nach jedem Ziel; die Antwort hängt nur am Stand und am Kadereintrag.
  return gemerktJe("wechsel-mindestgehalt", gameState, eintrag, () => rechneMindestGehalt(gameState, eintrag, gehaltJetzt));
}

function rechneMindestGehalt(gameState: GameState, eintrag: Pick<RosterEntry, "playerId" | "teamId" | "salary" | "ligaGehalt">, gehaltJetzt: number): number {
  const spieler = gameState.players.find((p) => p.id === eintrag.playerId);
  const ausnahme = wechselAusnahmeAusSpielstand(gameState, {
    playerId: eintrag.playerId,
    teamId: eintrag.teamId,
    gehaltJetzt,
    mw: spieler ? marktwertFuer(gameState, spieler) : 0,
    gebuchteSpieltage: gebuchteSpieltage(gameState),
  });
  // LIGAKLAUSEL: der Aufschlag misst gegen das volle Gehalt, nicht gegen das nach dem Abstieg gekuerzte.
  return mindestGehaltBeimWechsel(gehaltOhneKuerzung(eintrag), ausnahme);
}

/**
 * DIE EINE Untergrenze je Spieler mit Vertrag, auch im Ausland (dessen Kader steht nicht in `rosters`, sondern in der Auslandswelt).
 * Verhandlung, Karten und Marktliste fragen hier; die Buchung reicht denselben Kadereintrag an `mindestGehaltImWechsel`.
 */
export function mindestGehaltFuerSpieler(gameState: GameState, playerId: string): number {
  return mindestGehaltImWechsel(gameState, sichtFuerSpieler(gameState, playerId).rosters.find((r) => r.playerId === playerId));
}

/**
 * Ein Kauf zu Standard-Konditionen (KI oder Mensch ohne Gespraech): zahlt der Kaeufer zu wenig, legt er genau so viel vor, dass der Spieler ja sagt.
 * Ob Kasse und Vorstand das tragen, prueft der Kauf wie immer. Ohne Huerde dieselben Parameter.
 */
export function mitWechselGehalt<T extends Parameters<typeof previewLocalTransfermarktBuy>[0]>(params: T, mindest: number): T {
  if (!(mindest > 0)) return params;
  const vorschau = previewLocalTransfermarktBuy(params);
  const gebucht = vorschau.gehaltMitKlausel ?? vorschau.offeredSalary ?? vorschau.salary ?? vorschau.expectedSalary;
  if (typeof gebucht !== "number" || gebucht >= mindest - 1e-9) return params;
  // Werbeklausel o. a. kuerzen das gebuchte Gehalt: das Angebot entsprechend hoeher ansetzen.
  const angebot = vorschau.offeredSalary ?? vorschau.salary ?? gebucht;
  const faktor = gebucht > 0 && angebot > 0 ? angebot / gebucht : 1;
  return { ...params, offeredSalary: Math.ceil(mindest * faktor * 100) / 100 };
}
