"use client";

import { abstiegsKlauselSatz } from "@/lib/contracts/abstiegs-klausel";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import { kaderraengeWennErGeht } from "@/lib/market/abgang-kaderraenge";
import { baueGeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { besteEignungMitPp } from "@/lib/market/verhandlung-eignung";
import { kaderGrenzenFuer } from "@/lib/resolve/kader-regel";

import SpielerTisch from "@/app/foundation/spieler-tisch/SpielerTisch";
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import VerhandlungsTisch, { gebeFrei } from "./VerhandlungsTisch";
import "./transfermarkt-modern.css";

/**
 * EIN VERHANDLUNGSFENSTER UEBERALL (Chris 28.11.: „bitte darauf achten dass ÜBERALL dann auch die gleichen vertragsverlängerung +
 * vertragsangebot fenster genutzt werden -> das verlängern ist noch alt“).
 *
 * Jeder Einstieg, der eine Verlaengerung oeffnet (Kader- und Teams-Ansicht, Spieler-Drawer, Spielerseite, Saisonfinale „Verträge“,
 * Nachhol-Karte), ruft `openContractRenewalNegotiation`; die Shell legt dieses Fenster auf Body-Ebene. Es ist DERSELBE Verhandlungstisch
 * wie im Transfermarkt (Kauf und Reiter „Verträge“) — kein zweiter Dialog. Der alte Verlaengerungsdialog ist entfernt.
 *
 * Mehrspieler: `teamId` ist das Team des Einstiegs (aktives Team bzw. steuerbares Team des Menschen), Schreibwege laufen ueber
 * `/api/contracts/renewal` hinter `authorizeServerRoomWrite`.
 */
export type VerlaengerungsSubjekt = { teamId: string; playerId: string; playerName: string };

export default function VerlaengerungsTischHost(props: {
  subjekt: VerlaengerungsSubjekt;
  gameState: GameState;
  saveId: string;
  source: "sqlite" | "prisma";
  controlMode: string | null;
  roomContext: FoundationRoomContext | null | undefined;
  onSchliessen: () => void;
  onAbgeschlossen: (art: "verlaengert" | "freigegeben", vertrag?: { laufzeit: number | null; gehalt: number | null } | null) => Promise<void> | void;
}) {
  const { subjekt, gameState } = props;
  const player = gameState.players.find((p) => p.id === subjekt.playerId) ?? null;
  const eintrag = gameState.rosters.find((r) => r.teamId === subjekt.teamId && r.playerId === subjekt.playerId) ?? null;
  const team = gameState.teams.find((t) => t.teamId === subjekt.teamId) ?? null;
  const kader = gameState.rosters.filter((r) => r.teamId === subjekt.teamId);
  const teamGehalt = kader.reduce((summe, r) => summe + Math.max(0, r.salary ?? 0), 0);
  const besteDisziplin =
    Object.entries(player?.disciplineRatings ?? {}).sort((a, b) => Number(b[1] ?? 0) - Number(a[1] ?? 0))[0]?.[0] ?? "hockey";
  const disziplinNamen = Object.fromEntries((gameState.disciplines ?? []).map((d) => [d.id, d.name] as const));
  const bildUrl = player ? getPlayerPortraitBrowserUrl(player.id, player.portraitUrl ?? null, player.portraitPath ?? null) ?? null : null;
  // AM TISCH MIT DEM SPIELER (Schritt 6b): gilt der Teil, ersetzt das Gespraech ueber mehrere Runden das Fenster, an jedem Einstieg.
  if (spielerTischAktiv(gameState)) {
    return (
      <SpielerTisch
        saveId={props.saveId}
        teamId={subjekt.teamId}
        teamName={team?.name ?? team?.shortCode ?? ""}
        playerId={subjekt.playerId}
        name={player?.name ?? subjekt.playerName}
        klasse={player?.className ?? ""}
        rasse={player?.race ?? ""}
        bildUrl={bildUrl}
        logoUrl={team ? getTeamLogoBrowserUrl(team.teamId, team.logoPath) ?? null : null}
        controlMode={props.controlMode}
        roomContext={props.roomContext}
        klauselSatz={(gehalt) => abstiegsKlauselSatz(gameState, { teamId: subjekt.teamId, eintrag: null, gehalt, verlaengerung: true })}
        onSchliessen={props.onSchliessen}
        onAbgeschlossen={(vertrag) => props.onAbgeschlossen("verlaengert", vertrag)}
        onGehenLassen={async () => {
          const ok = await gebeFrei({ saveId: props.saveId, teamId: subjekt.teamId, playerId: subjekt.playerId, source: props.source, controlMode: props.controlMode, roomContext: props.roomContext });
          if (ok) await props.onAbgeschlossen("freigegeben");
          return ok;
        }}
      />
    );
  }
  return (
    <div className="tmk tmk-tisch-host" data-testid="verlaengerungs-tisch-host">
      <VerhandlungsTisch
        modus="verl"
        saveId={props.saveId}
        seasonId={gameState.season.id}
        teamId={subjekt.teamId}
        teamName={team?.name ?? team?.shortCode ?? ""}
        source={props.source}
        controlMode={props.controlMode}
        roomContext={props.roomContext}
        playerId={subjekt.playerId}
        name={player?.name ?? subjekt.playerName}
        geschlecht={player?.gender}
        klasse={player?.className ?? ""}
        rasse={player?.race ?? ""}
        bildUrl={bildUrl}
        kulisseUrl={einsatzlisteKulisseBild(besteDisziplin)}
        disziplinName={disziplinNamen[besteDisziplin] ?? besteDisziplin}
        eignungText={null}
        wirkungen={[]}
        raengeWennErGeht={kaderraengeWennErGeht(gameState, subjekt.teamId, subjekt.playerId, { mitVerletzten: true })}
        erwartetePp={besteEignungMitPp(player?.disciplineRatings, disziplinNamen)}
        disziplinNamen={disziplinNamen}
        cash={team?.cash ?? null}
        teamGehalt={teamGehalt}
        kader={kader.length}
        kaderMin={kaderGrenzenFuer(gameState).pflichtkader}
        aktuellesGehalt={eintrag?.salary ?? null}
        gesperrtGrund={null}
        geld={baueGeldFreigabe(gameState, subjekt.teamId)}
        onSchliessen={props.onSchliessen}
        onAbgeschlossen={async ({ vertrag }) => {
          await props.onAbgeschlossen("verlaengert", vertrag ?? null);
        }}
        onFreigegeben={async () => {
          await props.onAbgeschlossen("freigegeben");
        }}
      />
    </div>
  );
}
