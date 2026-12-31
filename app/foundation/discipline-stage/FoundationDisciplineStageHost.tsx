"use client";

import { Component, type ReactNode } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import type { LegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";
import type { PlayerRatingContractRow } from "@/lib/foundation/player-rating-contract";
import DisciplineStageArena from "@/app/foundation/discipline-stage/DisciplineStageArena";

// Die Disziplin-Bühne bekommt den vollen GameState + die Team-Auswahl bewusst
// über Props aus dem Router-Body statt über useFoundationState()/
// useFoundationGameState() — auch nachdem FoundationStateProvider um
// FoundationShellRouterBody gemountet ist (FoundationPageClient.tsx). Grund:
// die Bühne wird in `tests/discipline-stage-host.test.ts` isoliert ohne jeden
// Provider gerendert; useFoundationState() würde dort hart werfen. Props
// halten die Komponente providerunabhängig testbar.
export type FoundationDisciplineStageHostProps = {
  gameState: GameState;
  selectedTeamId: string;
  activeManagerTeamId: string | null;
  // Für den Engine-Modus (echte Resolve-Preview der Arena):
  saveId?: string | null;
  seasonId?: string | null;
  matchdayId?: string | null;
  // Kanonische „Weiter"-Aktion (identisch zur Arena) — wertet den Spieltag aus.
  onAdvanceMatchday?: ((optionen?: { ohneWarten?: boolean }) => void | Promise<void>) | null;
  // Bucht die zu Ende gespielte Disziplin (siehe DisciplineStageArenaProps).
  onCommitDiscipline?:
    | ((
        side: "d1" | "d2",
        shownPreview: LegacyMatchdayResolvePreview | null,
        /** `quickSim`: die Disziplin endete per "⏩ Quick-Sim" (s. `commitArenaDiscipline`). */
        optionen?: { quickSim?: boolean },
      ) => Promise<unknown>)
    | null;
  // Rechnet die Buchung waehrend der Disziplin vor (nichts wird geschrieben).
  onPrepareDiscipline?: ((side: "d1" | "d2", shownPreview: LegacyMatchdayResolvePreview | null) => void) | null;
  /** Multiplayer-Room-Kontext — aktiviert Co-op-Ready-Gate + host-getriebenen Lockstep-Reveal. */
  roomContext?: FoundationRoomContext | null;
  // Öffnet die normale Spieler-Karte (PlayerDetailDrawer), wie im Rest der App.
  onOpenPlayer?: ((playerId: string) => void) | null;
  // Öffnet die volle Team-Karte — nötig, damit der „Volles Profil"-Button im
  // Team-Drawer der Bühne nicht ins Leere läuft (S3).
  onOpenTeam?: ((teamId: string) => void) | null;
  // Öffnet die Einsatzliste — CTA des Pre-Matchday-Zustands („Einsatzliste öffnen →").
  onOpenLineup?: (() => void) | null;
  onOpenLineupForTeam?: ((teamId: string) => void) | null;
  /**
   * Kanonische, ligaweite OVR/Rang-Karte (Server-Slice auf dem VOLLEN Save) — dieselbe
   * Quelle wie Kader/Spielerprofil/Ranglisten. Fehlt sie (z. B. `dev-arena`-Vorschau ohne
   * Shell-Kontext), rechnet die Bühne defensiv lokal weiter — siehe DisciplineStageArena.
   */
  canonicalRatingByPlayerId?: Map<string, PlayerRatingContractRow> | null;
};

// Diagnose-Fehlergrenze: zeigt die ECHTE Fehlermeldung + Stack direkt im Tab an,
// statt dass die generische Shell-Karte den eigentlichen Fehler verschluckt.
class DisciplineStageErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      const err = this.state.error;
      return (
        <div style={{ maxWidth: 900, margin: "0 auto", padding: 20, color: "inherit" }}>
          <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 4 }}>Arena — Fehler (Diagnose)</div>
          <div style={{ fontSize: 13, color: "var(--nl-mut)", marginBottom: 10 }}>
            Bitte diese Meldung abfotografieren/kopieren — damit lässt sich die Ursache genau beheben.
          </div>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              fontSize: 12,
              lineHeight: 1.5,
              background: "color-mix(in srgb, var(--nl-risk) 12%, transparent)",
              border: "1px solid var(--nl-risk)",
              borderRadius: 8,
              padding: 12,
              maxHeight: 420,
              overflow: "auto",
            }}
          >
            {String(err?.message ?? err)}
            {"\n\n"}
            {err?.stack ?? ""}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function FoundationDisciplineStageHost(props: FoundationDisciplineStageHostProps) {
  return (
    <DisciplineStageErrorBoundary>
      <DisciplineStageArena {...props} />
    </DisciplineStageErrorBoundary>
  );
}
