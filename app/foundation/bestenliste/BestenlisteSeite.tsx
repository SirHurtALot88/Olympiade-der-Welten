"use client";

/**
 * BESTENLISTE (22.12.): EINE Seite mit den Reitern Spieler, Teams, Awards, Rekorde und dem Umschalter Saison / Ewig.
 * Vorlage: public/mockups/bestenlisten-22-12/ und docs/design/bestenlisten-22-12.md (PR 3062). Reine Leseseite.
 * Gerechnet wird in `lib/foundation/bestenlisten/`, Punktwerte in `lib/foundation/medaillen-punkte.ts`.
 */
import { useMemo, useState } from "react";

import type { LeagueLeadersClientProps } from "@/app/foundation/league-leaders-v2/LeagueLeadersClient";
import LeadersModern, { type LeadersSpieltage } from "@/app/foundation/league-leaders-v2/LeadersModern";
import SaisonSpieler from "@/app/foundation/bestenliste/SaisonSpieler";
import SaisonTeams from "@/app/foundation/bestenliste/SaisonTeams";
import SpielerEwig from "@/app/foundation/bestenliste/SpielerEwig";
import TeamsEwig from "@/app/foundation/bestenliste/TeamsEwig";
import type { TeamKurz } from "@/app/foundation/bestenliste/teile";
import { WeltUmschalter } from "@/app/foundation/welt-ansicht/WeltTeile";
import WeltBestenliste from "@/app/foundation/welt-ansicht/WeltBestenliste";
import WeltTabelle from "@/app/foundation/welt-ansicht/WeltTabelle";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import { baueSaisonSpieler, baueSaisonTeams } from "@/lib/foundation/bestenlisten/saison-modell";
import { baueSpielerBestenliste } from "@/lib/foundation/bestenlisten/spieler-modell";
import { baueTeamBestenliste } from "@/lib/foundation/bestenlisten/team-modell";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { useWeltWahl } from "@/lib/foundation/welt-wahl";
import { weltKontinente } from "@/lib/schatten/schatten-anzeige";
import { getLeagueOf } from "@/lib/season/league-split";

import "./bestenliste.css";

export type BestenlisteSeiteProps = LeagueLeadersClientProps & {
  ownTeamId: string | null;
  /** Springt in die Historie, Reiter „Rekorde & Legenden“. */
  onOpenRekorde?: () => void;
  spieltage?: LeadersSpieltage | null;
};

type Reiter = "spieler" | "teams";

export default function BestenlisteSeite(props: BestenlisteSeiteProps) {
  const { gameState, onOpenPlayer, onOpenRekorde } = props;
  const [reiter, setReiter] = useSeitenStand<Reiter>("bestenliste:reiter", "spieler");
  const [preisgeld, setPreisgeld] = useSeitenStand("bestenliste:preisgeld", false);
  const [zeit, setZeit] = useSeitenStand<"saison" | "ewig">("bestenliste:zeit", "saison");

  // Welt-Auswahl (nur Anzeige): dieselbe Wahl wie im Saisonstand und im Spielplan; in einer Auslandswelt Bestenliste und Tabelle dort.
  const [weltWahl, setzeWeltWahl] = useWeltWahl();
  const kontinente = useMemo(() => (gameState ? weltKontinente(gameState) : []), [gameState]);
  const fremd = kontinente.find((k) => k.id === weltWahl.welt) ?? null;

  const ownTeamId = props.ownTeamId ?? null;

  const teams = useMemo(() => {
    const m = new Map<string, TeamKurz>();
    for (const t of gameState?.teams ?? []) {
      const logo = getTeamLogoModel(t, { variant: "thumb" });
      m.set(t.teamId, { teamId: t.teamId, name: t.name, kuerzel: t.shortCode, logoSrc: logo.src, initials: logo.initials });
    }
    return m;
  }, [gameState?.teams]);

  // Die großen Modelle nur neu rechnen, wenn sich der Spielstand ändert, nicht beim Umschalten oder Sortieren.
  const spielerModell = useMemo(() => (gameState ? baueSpielerBestenliste(gameState) : null), [gameState]);
  const teamModell = useMemo(() => (gameState ? baueTeamBestenliste(gameState) : null), [gameState]);
  const saisonSpieler = useMemo(() => (gameState && spielerModell ? baueSaisonSpieler(gameState, spielerModell) : null), [gameState, spielerModell]);
  const saisonTeams = useMemo(() => (gameState && teamModell ? baueSaisonTeams(gameState, teamModell) : null), [gameState, teamModell]);
  const ligaVon = useMemo(
    () => (teamId: string | null) => {
      const tier = teamId && gameState ? getLeagueOf(gameState, teamId) : null;
      return tier === "liga1" ? (1 as const) : tier === "liga2" ? (2 as const) : null;
    },
    [gameState],
  );

  if (!gameState || !spielerModell || !teamModell || !saisonSpieler || !saisonTeams) {
    return <section className="bc bl"><div className="bl-leer">Die Bestenliste lädt …</div></section>;
  }

  const { saisons } = spielerModell;
  const zweiLigen = teamModell.zweiLigen;
  const eigenes = ownTeamId ? teams.get(ownTeamId) : undefined;

  // Die Preisgeld-Vorschau der Medaillen gibt es nur hier; bis der Reiter Awards steht, führt ein Link dorthin.
  if (preisgeld) return <LeadersModern {...props} spieltage={props.spieltage ?? null} startSicht="medaillen" onZurueck={() => setPreisgeld(false)} />;

  return (
    <section className="bc bl" data-testid="bestenliste">
      <header className="bl-kopf">
        <nav className="bl-reiter">
          <button type="button" className={reiter === "spieler" ? "an" : ""} onClick={() => setReiter("spieler")}>Spieler</button>
          <button type="button" className={reiter === "teams" ? "an" : ""} onClick={() => setReiter("teams")}>Teams</button>
          <button type="button" disabled data-testid="bl-reiter-awards">Awards</button>
          <button type="button" onClick={onOpenRekorde} disabled={!onOpenRekorde}>Rekorde</button>
        </nav>
        <div className="bl-zeit">
          <button type="button" className={zeit === "saison" ? "an" : ""} onClick={() => setZeit("saison")}>Saison {saisons.aktuelleNr}</button>
          <button type="button" className={zeit === "ewig" ? "an" : ""} onClick={() => setZeit("ewig")}>Ewig</button>
        </div>
        <div className="bl-rest">
          {zeit === "saison" && !fremd ? (
            <button type="button" className="bl-link" data-testid="bl-preisgeld" onClick={() => setPreisgeld(true)}>Medaillen-Preisgeld (Vorschau)</button>
          ) : null}
          {zeit === "saison" && kontinente.length > 0 ? <WeltUmschalter kontinente={kontinente} wahl={weltWahl} setze={setzeWeltWahl} /> : null}
          {zeit === "saison" && fremd ? <span className="bl-emblem">{fremd.name}</span> : eigenes ? <span className="bl-emblem">{eigenes.name}</span> : null}
        </div>
      </header>
      <div className="bl-seite">
        {saisons.archivFehlt ? (
          <div className="bl-leer">Die früheren Saisons werden geladen …</div>
        ) : zeit === "saison" && fremd ? (
          <div className="bl-welt">
            <WeltBestenliste gameState={gameState} kontinent={fremd} stufe={weltWahl.stufe} titel="Beste Spieler" onSpieler={onOpenPlayer} />
            <WeltTabelle gameState={gameState} kontinent={fremd} stufe={weltWahl.stufe ?? 1} saisonText={`Saison ${saisons.aktuelleNr}`} />
          </div>
        ) : reiter === "spieler" ? (
          zeit === "ewig" ? (
            <SpielerEwig modell={spielerModell} teams={teams} ownTeamId={ownTeamId} onSpieler={onOpenPlayer} />
          ) : (
            <SaisonSpieler modell={spielerModell} saison={saisonSpieler} teams={teams} ligaVon={ligaVon} zweiLigen={zweiLigen} ownTeamId={ownTeamId} onSpieler={onOpenPlayer} />
          )
        ) : zeit === "ewig" ? (
          <TeamsEwig modell={teamModell} disziplinen={spielerModell.disziplinen} ownTeamId={ownTeamId} />
        ) : (
          <SaisonTeams zeilen={saisonTeams} disziplinen={spielerModell.disziplinen} zweiLigen={zweiLigen} ownTeamId={ownTeamId} saisonNr={saisons.aktuelleNr} gespielt={saisons.gespielt} spieltageGesamt={saisons.spieltageJeSaison} />
        )}
      </div>
    </section>
  );
}
