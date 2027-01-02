"use client";

/**
 * TEAMSEITE EINES AUSLANDSKLUBS (2.1.27): dieselbe Seite wie für unsere fremden Teams (`TeamUeberblick`), mit den Modellen aus
 * `lib/foundation/team-ausland-modell.ts`. Nur lesen: kein Teamwechsel, nichts wird gespeichert.
 */
import { useMemo } from "react";

import TeamUeberblick, { type TeamProfilReiterId } from "@/app/foundation/team-ueberblick/TeamUeberblick";
import { getPlayerPortraitMediaModel, getTeamLogoModel } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueAuslandKader, baueAuslandTeamSeite, baueAuslandTransfers } from "@/lib/foundation/team-ausland-modell";
import { saisonNr } from "@/lib/foundation/transfer-chronik";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { auslandKlubName, istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";

export default function AuslandTeamProfil({
  gameState,
  klubId,
  meinTeamId,
  viewerOwnerId,
  onClose,
  onOpenPlayer,
  onOpenTeam,
}: {
  gameState: GameState;
  klubId: string;
  meinTeamId: string | null;
  viewerOwnerId: string | null;
  onClose: () => void;
  onOpenPlayer: (playerId: string, activePlayerId: string) => void;
  onOpenTeam?: (teamId: string) => void;
}) {
  const seite = useMemo(() => baueAuslandTeamSeite({ gameState, klubId, meinTeamId, viewerOwnerId }), [gameState, klubId, meinTeamId, viewerOwnerId]);
  const [reiter, setReiter] = useSeitenStand<TeamProfilReiterId>("teamprofil:reiter", "ueberblick");
  const kd = useMemo(() => (seite && reiter === "kader" ? baueAuslandKader(seite, viewerOwnerId) : null), [seite, reiter, viewerOwnerId]);
  const transfers = useMemo(() => (seite && reiter === "finanzen" ? baueAuslandTransfers(seite) : null), [seite, reiter]);
  const team = seite?.sicht.teams.find((t) => t.teamId === klubId) ?? null;

  if (!seite || !team) {
    return (
      <div className="bc tsm" data-testid="team-profil-leer">
        <p className="tsv-satz">Das Team-Profil konnte nicht geladen werden.</p>
      </div>
    );
  }

  return (
    <TeamUeberblick
      modell={seite.modell}
      ausland={{ kontinentName: seite.kontinent.name, ergebnisse: seite.ergebnisse, fruehereSaisons: seite.fruehereSaisons, transfers }}
      reiter={reiter}
      onReiter={setReiter}
      verlauf={null}
      kd={kd}
      fin={null}
      saisonNr={saisonNr(gameState.season?.id)}
      team={team}
      heute={null}
      onClose={onClose}
      onOpenPlayer={onOpenPlayer}
      onOpenTeam={onOpenTeam}
      portraitVon={(playerId) => {
        const spieler = gameState.players.find((p) => p.id === playerId);
        if (!spieler) return null;
        const m = getPlayerPortraitMediaModel(spieler);
        return { src: m.thumbSrc ?? m.src, initials: m.initials };
      }}
      logoVon={(teamId) => {
        if (istAuslandKlubId(teamId)) return { src: auslandLogoUrl(teamId), initials: auslandKlubName(teamId)?.slice(0, 2).toUpperCase() ?? "" };
        const t = gameState.teams.find((x) => x.teamId === teamId);
        const l = t ? getTeamLogoModel(t, { variant: "thumb" }) : null;
        return { src: l?.src ?? null, initials: l?.initials ?? "" };
      }}
    />
  );
}
