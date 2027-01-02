/**
 * WAS AM ENDE EINER WINTERPAUSEN-WOCHE PASSIERT (27.12., Paket P5): ein Durchgang der Klubs, mit denselben Schritten wie beim
 * Spieltagsabschluss, aber ohne Spieltag (kein Training, keine Erschöpfung, kein Spieltagsgeld).
 *   Woche 1 und 2: die Klubs antworten auf Preise und Gebote, legen neue Angebote an, die Bedenkzeit der Vorverträge läuft.
 *   Woche 3: sie antworten ein letztes Mal; was bei Menschen dann noch offen ist, verfällt. Der Spielervermittler für nicht
 *   verlängerte KI-Spieler kommt erst jetzt, nach allen Angeboten (`docs/regeln/vertrags-mitte.md`).
 * Fristen in Spieltagen laufen in der Pause nicht (`abschluss: false`).
 */
import { fuehreKiNachfassenAus } from "@/lib/market/ki-nachfassen";
import { fuehreNachrueckRunden } from "@/lib/ai/mehr-wechsel-runden";
import { gleicheVorstandsVertrauenAb, vertrauenErstAmEnde } from "@/lib/board/vertrauen-abgleich";
import { fuehreVertragsMitteAbgabenAus } from "@/lib/contracts/vertrags-mitte";
import type { GameState } from "@/lib/data/olyDataTypes";
import { notiereWinterWoche, sageKleineAnfragenAb, type WinterWoche } from "@/lib/foundation/saison-woche/winterpause-brett";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { menschEntscheidet } from "@/lib/market/abschluss-bestaetigung";
import { raeumeKaderUeberhang } from "@/lib/market/fenster-ueberhang-schluss";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { fuehreKiAngeboteAus } from "@/lib/market/ki-angebote";
import { legeKiAngeboteImAbschluss } from "@/lib/market/ki-kaeufer-ablauf";
import { gleicheTransferGeldAbUndSpeichere } from "@/lib/market/transfer-geld-sofort";
import { fuehreVorvertraegeAus } from "@/lib/market/vorvertrag";
import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import type { PersistenceService } from "@/lib/persistence/types";
import { erledigeWinterDurchgang, offenerWinterDurchgang } from "@/lib/season/winter-durchgang";
import { kiMachtDieWinterWoche } from "@/lib/season/winterpause-ki";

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

  const durchgang = () => {
    // Zuerst: der Merker fällt im selben Schreibvorgang wie der Durchgang, so läuft er nie doppelt.
    speichere(erledigeWinterDurchgang);
    // Wer seine Transfers dauerhaft der KI gegeben hat, muss nichts drücken: die KI handelt, bevor die Woche notiert wird.
    schritt("delegierte Teams", () => {
      const stand = persistence.getSaveById(saveId)?.gameState;
      for (const team of stand?.teams ?? []) {
        if (isBereichDelegiert(getTeamControlSettings(stand!, team.teamId), "transfers")) kiMachtDieWinterWoche({ saveId, persistence, teamId: team.teamId, woche });
      }
    });
    schritt("Notiz", () => speichere((stand) => notiereWinterWoche(stand, woche)));
    schritt("kleine Anfragen", () => speichere(sageKleineAnfragenAb));
    schritt("Antworten", klubs);
    if (woche < 3) {
      schritt("neue Angebote", () => {
        fuehreKiAngeboteAus({ saveId, persistence });
        legeKiAngeboteImAbschluss({ saveId, persistence });
        klubs();
      });
      // KI_BEOBACHTER (K3): wer in der Vorwoche eine Absage bekam, meldet sich wieder.
      schritt("Nachlegen", () => fuehreKiNachfassenAus({ saveId, persistence, kiAntworten: true }));
      schritt("Nachrücker", () => fuehreNachrueckRunden({ saveId, persistence }));
    }
    schritt("Vorverträge", () => fuehreVorvertraegeAus({ saveId, persistence }));
    if (woche === 3) {
      schritt("Verfall", () => speichere(verfalleOffeneDerMenschen));
      schritt("letzter Ausweg", () => fuehreVertragsMitteAbgabenAus({ saveId, persistence }));
      // Das Fenster schließt: KI-Klubs und Delegierte gehen mit erlaubter Kadergröße in die Rückrunde (Menschen prüft `meldeKalenderFertig`).
      schritt("Höchstkader", () => raeumeKaderUeberhang({ saveId, persistence }));
    }
    schritt("Geld", () => gleicheTransferGeldAbUndSpeichere({ saveId, persistence }));
  };
  gesammeltSpeichern(saveId, () => {
    vertrauenErstAmEnde(durchgang);
    // Jetzt einmal das Vorstandsvertrauen nachziehen. Nur wenn sich etwas bewegt: sonst zählte die Version ohne Änderung hoch.
    speichere(gleicheVorstandsVertrauenAb);
  });
}

/** Holt den Durchgang nach, wenn die Woche zu ist, er aber nie gebucht wurde (Neustart dazwischen). `false`: nichts offen. */
export function holeWinterDurchgangNach(saveId: string, persistence: PersistenceService): boolean {
  const save = persistence.getSaveById(saveId);
  const woche = save ? offenerWinterDurchgang(save.gameState) : null;
  if (!woche) return false;
  fuehreWinterpausenWocheAus({ saveId, persistence, woche });
  return true;
}

/** Serverstart: die zuletzt bewegten Spielstände prüfen. Ein Fehler bei einem hält die anderen nicht auf. */
export function holeOffeneWinterDurchgaengeNach(persistence: PersistenceService): void {
  for (const eintrag of persistence.listSaves().filter((s) => s.status !== "archived").slice(0, 5)) {
    try {
      if (holeWinterDurchgangNach(eintrag.saveId, persistence)) console.info(`[serverstart] Winterpausen-Durchgang nachgeholt: ${eintrag.saveId}`);
    } catch (error) {
      console.error(`[serverstart] Winterpausen-Durchgang ${eintrag.saveId} nicht nachgeholt`, error);
    }
  }
}
