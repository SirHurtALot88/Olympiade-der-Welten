"use client";

/**
 * BESTENLISTE (22.12.): EINE Seite mit den Reitern Spieler, Teams, Entwicklung (26.12.), Awards, Rekorde und dem Umschalter Saison / Ewig.
 * Vorlage: public/mockups/bestenlisten-22-12/ und docs/design/bestenlisten-22-12.md (PR 3062). Reine Leseseite.
 * Gerechnet wird in `lib/foundation/bestenlisten/`, Punktwerte in `lib/foundation/medaillen-punkte.ts`.
 */
import { useMemo } from "react";

import type { LeagueLeadersClientProps } from "@/app/foundation/league-leaders-v2/LeagueLeadersClient";
import Awards, { type AwardsAnsicht } from "@/app/foundation/bestenliste/Awards";
import Entwicklung from "@/app/foundation/bestenliste/Entwicklung";
import Rekorde from "@/app/foundation/bestenliste/Rekorde";
import SaisonSpieler from "@/app/foundation/bestenliste/SaisonSpieler";
import SaisonTeams from "@/app/foundation/bestenliste/SaisonTeams";
import SpielerEwig from "@/app/foundation/bestenliste/SpielerEwig";
import TeamsEwig from "@/app/foundation/bestenliste/TeamsEwig";
import type { TeamKurz } from "@/app/foundation/bestenliste/teile";
import { WeltUmschalter } from "@/app/foundation/welt-ansicht/WeltTeile";
import WeltBestenliste from "@/app/foundation/welt-ansicht/WeltBestenliste";
import WeltTabelle from "@/app/foundation/welt-ansicht/WeltTabelle";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import { ppEffizienzRechner } from "@/lib/foundation/bestenlisten/effizienz";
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
  /** Die Historie öffnet dieselbe Seite direkt auf den ewigen Rekorden und merkt sich ihre Wahl getrennt. */
  einstieg?: "historie";
  /** Teamseite öffnen (auch Auslandsklubs). */
  onOpenTeam?: (teamId: string) => void;
};

type Reiter = "spieler" | "teams" | "entwicklung" | "awards" | "rekorde";

export default function BestenlisteSeite(props: BestenlisteSeiteProps) {
  const { gameState, onOpenPlayer } = props;
  const historie = props.einstieg === "historie";
  const schluessel = historie ? "bestenliste:historie" : "bestenliste";
  const [reiterWahl, setReiter] = useSeitenStand<Reiter>(`${schluessel}:reiter`, "spieler");
  // In der Historie sind die Rekorde die Seite selbst (nie Reiter in Reitern); die anderen Listen stehen in der Bestenliste.
  const reiter: Reiter = historie ? "rekorde" : reiterWahl;
  const [ansicht, setAnsicht] = useSeitenStand<AwardsAnsicht>(`${schluessel}:awards`, "awards");
  const [zeitWahl, setZeit] = useSeitenStand<"saison" | "ewig" | null>(`${schluessel}:zeit`, historie ? "ewig" : null);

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
  const effizienz = useMemo(() => (gameState ? ppEffizienzRechner(gameState, ownTeamId) : null), [gameState, ownTeamId]);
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
  // Ohne eigene Wahl: vor dem ersten Spieltag einer spaeteren Saison gibt es nur "Ewig" zu sehen, sonst stuende die Seite leer da.
  const zeit = zeitWahl ?? (saisons.gespielt === 0 && saisons.aktuelleNr > 1 ? "ewig" : "saison");
  const eigenes = ownTeamId ? teams.get(ownTeamId) : undefined;

  // Auslandswelten gibt es nur für die Listen der laufenden Saison; Awards und Rekorde sind die unserer Ligen.
  const weltReiter = zeit === "saison" && (reiter === "spieler" || reiter === "teams");
  const inWelt = weltReiter ? fremd : null;

  const klasse = (id: Reiter) => (reiter === id ? "an" : "");

  return (
    <section className="bc bl" data-testid="bestenliste">
      <header className="bl-kopf">
        {historie ? null : (
          <nav className="bl-reiter" data-testid="bl-reiter">
            <button type="button" className={klasse("spieler")} data-testid="bl-reiter-spieler" onClick={() => setReiter("spieler")}>Spieler</button>
            <button type="button" className={klasse("teams")} data-testid="bl-reiter-teams" onClick={() => setReiter("teams")}>Teams</button>
            <button type="button" className={klasse("entwicklung")} data-testid="bl-reiter-entwicklung" onClick={() => setReiter("entwicklung")}>Entwicklung</button>
            <button type="button" className={klasse("awards")} data-testid="bl-reiter-awards" onClick={() => setReiter("awards")}>Awards</button>
            <button type="button" className={klasse("rekorde")} data-testid="bl-reiter-rekorde" onClick={() => setReiter("rekorde")}>Rekorde</button>
          </nav>
        )}
        {reiter === "awards" ? (
          // Awards wählt die Saison über die Kacheln; hier stattdessen Auszeichnungen oder Medaillen mit Preisgeld.
          <div className="bl-zeit" data-testid="bl-awards-ansicht">
            <button type="button" className={ansicht === "awards" ? "an" : ""} onClick={() => setAnsicht("awards")}>Auszeichnungen</button>
            <button type="button" className={ansicht === "medaillen" ? "an" : ""} data-testid="bl-preisgeld" onClick={() => setAnsicht("medaillen")}>Medaillen-Preisgeld</button>
          </div>
        ) : reiter === "entwicklung" ? null : (
          <div className="bl-zeit" data-testid="bl-zeit">
            <button type="button" className={zeit === "saison" ? "an" : ""} onClick={() => setZeit("saison")}>Saison {saisons.aktuelleNr}</button>
            <button type="button" className={zeit === "ewig" ? "an" : ""} onClick={() => setZeit("ewig")}>Ewig</button>
          </div>
        )}
        <div className="bl-rest">
          {weltReiter && kontinente.length > 0 ? <WeltUmschalter kontinente={kontinente} wahl={weltWahl} setze={setzeWeltWahl} /> : null}
          {inWelt ? <span className="bl-emblem">{inWelt.name}</span> : eigenes ? <span className="bl-emblem">{eigenes.name}</span> : null}
        </div>
      </header>
      <div className="bl-seite">
        {reiter === "entwicklung" ? (
          // Nur die laufende Saison, braucht das Archiv nicht.
          <Entwicklung gameState={gameState} teams={teams} zweiLigen={zweiLigen} ownTeamId={ownTeamId} saisonNr={saisons.aktuelleNr} gespielt={saisons.gespielt} spieltageGesamt={saisons.spieltageJeSaison} onSpieler={onOpenPlayer} />
        ) : saisons.archivFehlt ? (
          <div className="bl-leer">Die früheren Saisons werden geladen …</div>
        ) : inWelt ? (
          <div className="bl-welt">
            <WeltBestenliste gameState={gameState} kontinent={inWelt} stufe={weltWahl.stufe} titel="Beste Spieler" onSpieler={onOpenPlayer} onOpenTeam={props.onOpenTeam} />
            <WeltTabelle gameState={gameState} kontinent={inWelt} stufe={weltWahl.stufe ?? 1} saisonText={`Saison ${saisons.aktuelleNr}`} onOpenTeam={props.onOpenTeam} />
          </div>
        ) : reiter === "awards" ? (
          <Awards gameState={gameState} modell={spielerModell} teamModell={teamModell} teams={teams} ownTeamId={ownTeamId} ansicht={ansicht} onSpieler={onOpenPlayer} />
        ) : reiter === "rekorde" ? (
          <Rekorde gameState={gameState} spielerModell={spielerModell} teamModell={teamModell} teams={teams} ownTeamId={ownTeamId} zeit={zeit} categories={props.categories} onSpieler={onOpenPlayer} />
        ) : reiter === "spieler" ? (
          zeit === "ewig" ? (
            <SpielerEwig modell={spielerModell} teams={teams} ownTeamId={ownTeamId} onSpieler={onOpenPlayer} />
          ) : (
            <SaisonSpieler modell={spielerModell} saison={saisonSpieler} teams={teams} ligaVon={ligaVon} zweiLigen={zweiLigen} ownTeamId={ownTeamId} effizienz={effizienz!} onSpieler={onOpenPlayer} />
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
