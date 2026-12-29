/**
 * Was die Figur in einem neuen Spiel als Vertrag kostet (Chris, 29.12.: „sind die gehälter im spiel wirklich so hoch?“).
 * Die Forderung allein liegt bei günstigen Spielern beim Zwei- bis Dreifachen; gerechnet wird deshalb mit der Gehaltsrechnung
 * des Spiels (`grundGehaltFuer`) am Stand eines frisch angelegten Spiels. Eigenes Modul: `rechnung.ts` hängt schon am
 * Spielaufbau, sonst gäbe es einen Ring. NUR SERVER.
 */
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { buildNewGameStateFromBaseline } from "@/lib/game/new-game-setup-service";
import type { WerkstattRechnung, WerkstattWerte } from "@/lib/werkstatt/typen";

// Auf `globalThis`: `server.ts` und die gebauten Routen laden getrennte Modul-Kopien.
const ablage = globalThis as typeof globalThis & { olyWerkstattNeuesSpiel?: GameState };
const neuesSpiel = () => (ablage.olyWerkstattNeuesSpiel ??= buildNewGameStateFromBaseline({ presetId: "solo_1", gameMode: "battle" }).gameState);

/** Beim Serverstart: der Spielaufbau dauert Sekunden und darf nicht die erste Anfrage in der Werkstatt anhalten. */
export function waermeVertragsgehaltVor() {
  try {
    neuesSpiel();
  } catch (grund) {
    console.error("werkstatt_gehalt_vorwaermen_fehlgeschlagen", grund);
  }
}

export function mitVertragsgehalt(rechnung: WerkstattRechnung, werte: WerkstattWerte): WerkstattRechnung {
  const figur = {
    id: "werkstatt-gehalt",
    race: werte.race,
    traitsPositive: werte.traitsPositive,
    traitsNegative: werte.traitsNegative,
    attributeSheetStats: { ...werte.attributes },
    marketValue: rechnung.marktwert,
    salaryDemand: rechnung.gehalt,
    coreStats: {},
    disciplineRatings: {},
  } as unknown as Player;
  return { ...rechnung, gehalt: grundGehaltFuer(neuesSpiel(), figur) ?? rechnung.gehalt, forderung: rechnung.gehalt };
}
