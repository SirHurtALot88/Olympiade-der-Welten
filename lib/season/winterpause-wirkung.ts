/**
 * WAS AM ENDE EINER WINTERPAUSEN-WOCHE PASSIERT (27.12., Paket P5): ein Durchgang der Klubs, mit denselben Schritten wie beim
 * Spieltagsabschluss, aber ohne Spieltag (kein Training, keine Erschöpfung, kein Spieltagsgeld).
 *   Woche 1 und 2: die Klubs antworten auf Preise und Gebote, legen neue Angebote an, die Bedenkzeit der Vorverträge läuft.
 *   Woche 3: sie antworten ein letztes Mal; was bei Menschen dann noch offen ist, verfällt. Der Spielervermittler für nicht
 *   verlängerte KI-Spieler kommt erst jetzt, nach allen Angeboten (`docs/regeln/vertrags-mitte.md`).
 * Fristen in Spieltagen laufen in der Pause nicht (`abschluss: false`).
 */
import { fuehreNachrueckRunden } from "@/lib/ai/mehr-wechsel-runden";
import { fuehreVertragsMitteAbgabenAus } from "@/lib/contracts/vertrags-mitte";
import type { GameState } from "@/lib/data/olyDataTypes";
import { notiereWinterWoche, type WinterWoche } from "@/lib/foundation/saison-woche/winterpause-brett";
import { menschEntscheidet } from "@/lib/market/abschluss-bestaetigung";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { fuehreKiAngeboteAus } from "@/lib/market/ki-angebote";
import { legeKiAngeboteImAbschluss } from "@/lib/market/ki-kaeufer-ablauf";
import { gleicheTransferGeldAbUndSpeichere } from "@/lib/market/transfer-geld-sofort";
import { fuehreVorvertraegeAus } from "@/lib/market/vorvertrag";
import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import type { PersistenceService } from "@/lib/persistence/types";

/** Am Ende der Pause: offene Vorgänge, an denen ein Mensch beteiligt ist, verfallen. Einigungen bleiben bis zum Fensterende. */
export function verfalleOffeneDerMenschen(gameState: GameState): GameState {
  const liste = gameState.seasonState.angebote ?? [];
  let geaendert = false;
  const neu = liste.map((a) => {
    if (a.seasonId !== gameState.season.id || (a.status !== "offen" && a.status !== "gegenforderung")) return a;
    if (!menschEntscheidet(gameState, a.kaeuferTeamId) && !menschEntscheidet(gameState, a.verkaeuferTeamId)) return a;
    geaendert = true;
    return { ...a, status: "verfallen" as const, grund: "keine_antwort", reserviert: 0, aktualisiertAm: gameState.matchdayState.matchdayId };
  });
  return geaendert ? { ...gameState, seasonState: { ...gameState.seasonState, angebote: neu } } : gameState;
}

/** Jeder Schritt für sich: ein Fehler darf die übrigen nicht mitreißen. */
function schritt(name: string, ablauf: () => unknown): void {
  try {
    ablauf();
  } catch (error) {
    console.warn(`[winterpause] ${name} uebersprungen:`, error);
  }
}

export function fuehreWinterpausenWocheAus(input: { saveId: string; persistence: PersistenceService; woche: WinterWoche }): void {
  const { saveId, persistence, woche } = input;
  const speichere = (aendere: (stand: GameState) => GameState) => {
    const save = persistence.getSaveById(saveId);
    if (!save) return;
    const neu = aendere(save.gameState);
    if (neu !== save.gameState) persistence.saveSingleplayerState(saveId, neu, { status: save.status });
  };
  const klubs = () => fuehreAngeboteAus({ saveId, persistence, abschluss: false, kiAntworten: true });

  gesammeltSpeichern(saveId, () => {
    schritt("Notiz", () => speichere((stand) => notiereWinterWoche(stand, woche)));
    schritt("Antworten", klubs);
    if (woche < 3) {
      schritt("neue Angebote", () => {
        fuehreKiAngeboteAus({ saveId, persistence });
        legeKiAngeboteImAbschluss({ saveId, persistence });
        klubs();
      });
      schritt("Nachrücker", () => fuehreNachrueckRunden({ saveId, persistence }));
    }
    schritt("Vorverträge", () => fuehreVorvertraegeAus({ saveId, persistence }));
    if (woche === 3) {
      schritt("Verfall", () => speichere(verfalleOffeneDerMenschen));
      schritt("letzter Ausweg", () => fuehreVertragsMitteAbgabenAus({ saveId, persistence }));
    }
    schritt("Geld", () => gleicheTransferGeldAbUndSpeichere({ saveId, persistence }));
  });
}
