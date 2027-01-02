"use client";

/**
 * POSTSEASON WOCHE 1: AUFSTIEGSSPIELE (Skizze 4 aus saisonwochen-26-12). Der häufigste Fall ist Zuschauen: dann stehen beide Duelle
 * nebeneinander, oben das eigene Schicksal. Spielen oder ansehen geht über dieselbe Route und Arena wie das Playoff sonst.
 */
import { useEffect, useMemo, useState } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import WochenSeite from "@/app/foundation/saison-woche/WochenSeite";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { PlayoffSpiel } from "@/app/foundation/season-v2/PlayoffArena";
import "@/app/foundation/season-v2/saisonstand-modern.css";
import { Gesicht, Logo, sendePostseason } from "@/app/foundation/saison-woche/postseason/postseason-teile";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import type { LineupDraftEntry } from "@/lib/data/olyDataTypes";
import {
  disziplinName,
  playoffDuellKarten,
  saisonSchicksal,
  spielerKopf,
  teamKopf,
  type DuellKarte,
} from "@/lib/foundation/saison-woche/postseason-modell";
import type { WochenAufgabe } from "@/lib/foundation/saison-woche/wochen-modell";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import type { PlayoffRundenAufstellung } from "@/lib/season/playoff-arena";
import { TeamLink } from "@/components/foundation/broadcast";

const RUNDEN_SEITE = ["d1", "d2", "d1"] as const;
const SPIEL_TITEL = ["Spiel 1", "Spiel 2", "Entscheidung"] as const;

export default function AufstiegsWoche(kontext: WochenSeitenProps) {
  const { gameState, teamId, saveId } = kontext;
  const duelle = useMemo(() => playoffDuellKarten(gameState, teamId), [gameState, teamId]);
  const eigenes = duelle.find((d) => d.eigen) ?? null;
  const schicksal = useMemo(() => saisonSchicksal(gameState, teamId), [gameState, teamId]);
  const [aufstellung, setAufstellung] = useState<PlayoffRundenAufstellung | null>(null);
  const [schau, setSchau] = useState<{ duellNr: number; spielIndex: number } | null>(null);
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const offenesEigenes = eigenes && eigenes.siegerTeamId == null ? eigenes : null;

  useEffect(() => {
    if (!offenesEigenes) return setAufstellung(null);
    let weg = false;
    void fetch(`/api/season/playoff?saveId=${encodeURIComponent(saveId)}&teamId=${encodeURIComponent(teamId)}`)
      .then((r) => r.json())
      .then((d: { aufstellung?: PlayoffRundenAufstellung | null }) => !weg && setAufstellung(d.aufstellung ?? null))
      .catch(() => !weg && setAufstellung(null));
    return () => {
      weg = true;
    };
    // Neu holen, sobald ein Spiel gespielt wurde oder die Einsatzliste gespeichert hat.
  }, [saveId, teamId, offenesEigenes?.naechstesSpiel, gameState.seasonState.lineupDrafts]); // eslint-disable-line react-hooks/exhaustive-deps

  async function playoff(marke: string, body: Record<string, unknown>): Promise<boolean> {
    if (laeuft) return false;
    setLaeuft(marke);
    setFehler(null);
    const antwort = await sendePostseason(kontext, "/api/season/playoff", body);
    await kontext.laden();
    setLaeuft(null);
    if (antwort.ok) return true;
    const fehlt = antwort.daten.error === "playoff_aufstellung_fehlt" ? teamKopf(gameState, String(antwort.daten.teamId)).name : null;
    setFehler(fehlt ? `${fehlt} hat noch nicht aufgestellt.` : "Das Spiel konnte nicht gerechnet werden. Bitte noch einmal versuchen.");
    return false;
  }

  /** Nächstes Spiel des Duells rechnen und in der Arena zeigen. */
  async function inDieArena(duell: DuellKarte) {
    if (duell.naechstesSpiel == null) return;
    const spielIndex = duell.naechstesSpiel;
    const ok = await playoff(`spiel-${duell.duellNr}`, { duellNr: duell.duellNr, spielIndex, vorschlag: true });
    if (ok) setSchau({ duellNr: duell.duellNr, spielIndex });
  }

  async function aufstellungAendern(duell: DuellKarte) {
    if (aufstellung?.istVorschlag) {
      const ok = await playoff("aufstellen", { duellNr: duell.duellNr, nurAufstellen: true, vorschlag: true });
      if (!ok) return;
    }
    kontext.oeffne.ansicht("lineup");
  }

  const wartetAuf = offenesEigenes?.andereMenschen.length ? offenesEigenes.andereMenschen.map((id) => teamKopf(gameState, id).name) : [];
  const offene = duelle.filter((d) => d.siegerTeamId == null);
  const aufgaben: WochenAufgabe[] = offenesEigenes
    ? [{ id: "duell", titel: "Dein Duell", kurz: "Dein Duell", hinweis: `${SPIEL_TITEL[offenesEigenes.naechstesSpiel ?? 0]} steht an`, stand: wartetAuf.length ? "frei" : "offen", oeffnen: () => void inDieArena(offenesEigenes) }]
    : eigenes
      ? [{ id: "duell", titel: "Dein Duell", hinweis: "Entschieden", stand: "erledigt" }]
      : offene.length
        ? [{ id: "zusehen", titel: "Aufstiegsspiele", hinweis: "Zusehen, wenn du magst", stand: "frei" }]
        : [{ id: "ruhe", titel: "Aufstiegsspiele", hinweis: duelle.length ? "Alles ist entschieden" : "Diese Saison gibt es keine", stand: "erledigt" }];

  const nichtsTun = {
    bild: assistentinPortrait(gameState),
    satz: offenesEigenes
      ? "Dann spielt meine Aufstellung, auch wenn du nicht zuschaust."
      : offene.length
        ? "Dann rechne ich die Duelle zu Ende, und am großen Abend steht alles fest."
        : "Dann geht es einfach weiter zum großen Abend.",
  };

  const andere = eigenes ? duelle.filter((d) => !d.eigen) : [];
  const schauDuell = schau ? gameState.seasonState.playoffSerie?.duelle.find((d) => d.nr === schau.duellNr) : null;

  return (
    <WochenSeite
      kontext={kontext}
      aufgaben={aufgaben}
      fertigHinweis="Danach kommt der große Abend"
      nichtsTun={nichtsTun}
      spaltenRaster="minmax(0, 1fr)"
      spalte={
        andere.length ? (
          <div className="dpo-andere">
            <b>{andere.length === 1 ? "Das andere Duell" : "Die anderen Duelle"}</b>
            {andere.map((duell) => (
              <AnderesDuell key={duell.duellNr} duell={duell} laeuft={laeuft} onAnsehen={() => void inDieArena(duell)} onErgebnis={() => void playoff("rest", { rest: true })} onWieder={(spielIndex) => setSchau({ duellNr: duell.duellNr, spielIndex })} />
            ))}
          </div>
        ) : null
      }
    >
      <div className={`dpo dpo-w1${offenesEigenes || eigenes ? " hat-eigenes" : " zuschauen"}`}>
        {eigenes ? (
          <DuellTafel
            duell={eigenes}
            gross
            teamId={teamId}
            aufstellung={aufstellung}
            gameStateName={(id) => spielerKopf(gameState, id)}
            fehler={fehler}
            laeuft={laeuft}
            wartetAuf={wartetAuf}
            onArena={() => void inDieArena(eigenes)}
            onAendern={() => void aufstellungAendern(eigenes)}
            onErgebnis={() => void playoff("bisEnde", { duellNr: eigenes.duellNr, bisEnde: true, vorschlag: true })}
            onWieder={(spielIndex) => setSchau({ duellNr: eigenes.duellNr, spielIndex })}
          />
        ) : (
          <>
            <section className={`dpo-schicksal is-${schicksal.art}`}>
              <Logo url={teamKopf(gameState, teamId).logoUrl} teamId={teamId} />
              <div>
                <h2>{schicksal.titel}</h2>
                <p>{schicksal.satz}</p>
              </div>
            </section>
            {duelle.length ? (
              <div className="dpo-zwei">
                {duelle.map((duell) => (
                  <DuellTafel
                    key={duell.duellNr}
                    duell={duell}
                    teamId={teamId}
                    aufstellung={null}
                    gameStateName={(id) => spielerKopf(gameState, id)}
                    fehler={fehler}
                    laeuft={laeuft}
                    wartetAuf={duell.andereMenschen.map((id) => teamKopf(gameState, id).name)}
                    onArena={() => void inDieArena(duell)}
                    onErgebnis={() => void playoff("rest", { rest: true })}
                    onWieder={(spielIndex) => setSchau({ duellNr: duell.duellNr, spielIndex })}
                  />
                ))}
              </div>
            ) : (
              <section className="dpo-leer">
                <p>In dieser Saison entscheidet allein die Tabelle. Es gibt keine Aufstiegsspiele.</p>
              </section>
            )}
          </>
        )}
      </div>

      {schau && schauDuell?.spiele[schau.spielIndex] ? (
        <PlayoffSpiel
          gameState={gameState}
          saveId={saveId}
          eigenesTeamId={teamId}
          duell={schauDuell}
          spielIndex={schau.spielIndex}
          teamVon={(id) => {
            const t = teamKopf(gameState, id);
            return { teamName: t.name, teamCode: t.code, logoUrl: t.logoUrl };
          }}
          disziplinName={(id) => disziplinName(gameState, id)}
          onZurueck={() => setSchau(null)}
          onFertig={() => setSchau(null)}
        />
      ) : null}
    </WochenSeite>
  );
}

function DuellTafel({
  duell,
  gross,
  teamId,
  aufstellung,
  gameStateName,
  fehler,
  laeuft,
  wartetAuf,
  onArena,
  onAendern,
  onErgebnis,
  onWieder,
}: {
  duell: DuellKarte;
  gross?: boolean;
  teamId: string;
  aufstellung: PlayoffRundenAufstellung | null;
  gameStateName: (playerId: string) => { name: string; portraitUrl: string | null };
  fehler: string | null;
  laeuft: string | null;
  wartetAuf: string[];
  onArena: () => void;
  onAendern?: () => void;
  onErgebnis: () => void;
  onWieder: (spielIndex: number) => void;
}) {
  const sieger = duell.siegerTeamId === duell.liga1.teamId ? duell.liga1 : duell.siegerTeamId === duell.liga2.teamId ? duell.liga2 : null;
  const ich = duell.liga1.teamId === teamId ? duell.liga1 : duell.liga2.teamId === teamId ? duell.liga2 : null;
  const runde = duell.naechstesSpiel != null ? (duell.naechstesSpiel < 2 ? 1 : 2) : null;
  const startIds = (index: number): LineupDraftEntry[] => {
    if (!aufstellung?.entwurf || runde == null || aufstellung.runde !== (index < 2 ? 1 : 2)) return [];
    return aufstellung.entwurf.entries.filter((e) => e.disciplineSide === RUNDEN_SEITE[index]);
  };

  const gegner = ich ? (ich.teamId === duell.liga1.teamId ? duell.liga2 : duell.liga1) : null;
  const ichOben = ich != null && ich.teamId === duell.liga1.teamId;
  // Das Arena-Bild hinter dem Duell: die Kulisse des nächsten (bzw. letzten) Spiels.
  const bildSpiel = duell.spiele[duell.naechstesSpiel ?? Math.max(0, duell.spiele.filter((s) => s.ergebnis).length - 1)];
  const arena = (bildSpiel && einsatzlisteKulisseBild(bildSpiel.disziplinId)) ?? "/sprites/stadion/stadion-grund.png";

  return (
    <section className={`dwo-t dpo-duell${gross ? " is-gross" : ""}`} data-testid={`postseason-duell-${duell.duellNr}`}>
      <OptimizedMediaImage className="dpo-duell__arena" src={arena} alt="" fallbackLabel="" loading="eager" />
      <div className="dpo-vs">
        <span>
          <Logo url={duell.liga1.logoUrl} teamId={duell.liga1.teamId} />
          <b><TeamLink id={duell.liga1.teamId} als="span">{duell.liga1.name}</TeamLink></b>
          <small>
            {duell.liga1.rang}. in Liga 1
          </small>
        </span>
        <span className="dpo-stand">
          {sieger ? (
            <>
              <em>{duell.siege1} : {duell.siege2}</em>
              <strong>{duell.siege1 === duell.siege2 ? `Gleichstand: ${sieger.name} bleibt in Liga 1` : `${sieger.name} spielt in Liga 1`}</strong>
            </>
          ) : (
            <>
              <small>Wer zwei Spiele gewinnt,</small>
              <strong>spielt in Liga 1</strong>
              {duell.siege1 + duell.siege2 > 0 ? <em>{duell.siege1} : {duell.siege2}</em> : null}
            </>
          )}
        </span>
        <span>
          <Logo url={duell.liga2.logoUrl} teamId={duell.liga2.teamId} />
          <b><TeamLink id={duell.liga2.teamId} als="span">{duell.liga2.name}</TeamLink></b>
          <small>
            {duell.liga2.rang}. in Liga 2
          </small>
        </span>
      </div>

      <ol className="dpo-spiele">
        {duell.spiele.map((spiel) => {
          const erg = spiel.ergebnis;
          const nichtNoetig = !erg && sieger != null;
          const siegerKurz = erg?.siegerTeamId === duell.liga1.teamId ? duell.liga1.code : erg?.siegerTeamId === duell.liga2.teamId ? duell.liga2.code : null;
          const starter = gross && !erg ? startIds(spiel.index) : [];
          return (
            <li key={spiel.index} className={erg ? "is-gespielt" : spiel.index === duell.naechstesSpiel ? "is-jetzt" : spiel.index === 2 ? "is-vielleicht" : ""}>
              <div className="dpo-spiele__kopf">
                <DisziplinIkon disciplineId={spiel.disziplinId} label={spiel.name} size="2.6em" rand="0" />
                <span>
                  <small>{SPIEL_TITEL[spiel.index]}</small>
                  <b>{spiel.name}</b>
                </span>
                {erg ? (
                  <em>
                    {erg.liga1} : {erg.liga2}
                  </em>
                ) : null}
              </div>
              <div className="dpo-spiele__unten">
                {erg ? (
                  <>
                    <span>{siegerKurz ? `Sieg für ${siegerKurz}` : "Unentschieden"}</span>
                    <button type="button" className="dwo-kn" onClick={() => onWieder(spiel.index)}>
                      Ansehen
                    </button>
                  </>
                ) : starter.length ? (
                  <div className="dpo-starter">
                    {starter.map((e) => {
                      const s = gameStateName(e.playerId);
                      return <Gesicht key={e.playerId} url={s.portraitUrl} name={s.name} playerId={e.playerId} />;
                    })}
                  </div>
                ) : (
                  <span>{nichtNoetig ? "Nicht mehr nötig" : spiel.index === 2 ? "Nur wenn es 1:1 steht" : gross ? "Aufstellung kommt, wenn es so weit ist" : "Noch offen"}</span>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {duell.siegerTeamId == null ? (
        <div className="dpo-tun">
          {gross && onAendern ? (
            <>
              <button type="button" className="dwo-kn" onClick={onAendern} disabled={laeuft != null}>
                Aufstellung ändern
              </button>
              {aufstellung?.entwurf ? <small>{aufstellung.istVorschlag ? "Aufstellung: Vorschlag deiner Assistentin" : "Es spielt deine Aufstellung"}</small> : null}
            </>
          ) : null}
          <button type="button" className="dwo-kn dpo-tun__rechts" onClick={onErgebnis} disabled={laeuft != null || (!gross && wartetAuf.length > 0)}>
            {laeuft === "bisEnde" || laeuft === "rest" ? "Rechnet …" : "Nur das Ergebnis"}
          </button>
          <button type="button" className="dwo-haupt" onClick={onArena} disabled={laeuft != null || wartetAuf.length > 0} data-testid="postseason-arena">
            {laeuft === `spiel-${duell.duellNr}` ? "Spiel wird gerechnet …" : gross ? "In die Arena" : "Zusehen"}
          </button>
        </div>
      ) : null}
      {wartetAuf.length && duell.siegerTeamId == null ? <p className="dpo-hinweis">{wartetAuf.join(" und ")} stellt noch auf.</p> : null}
      {fehler && gross ? <p className="dwo-fehler" role="alert">{fehler}</p> : null}

      {gross && ich && gegner ? (
        <div className="dpo-folgen">
          <div className={sieger?.teamId === teamId ? "is-da" : sieger ? "is-weg" : ""}>
            <b>Ihr gewinnt</b>
            <span>{ichOben ? `Ihr bleibt in Liga 1. ${gegner.name} versucht es nächste Saison wieder.` : `Ihr steigt auf und spielt nächste Saison in Liga 1, mit mehr Geld.`}</span>
          </div>
          <div className={sieger && sieger.teamId !== teamId ? "is-da" : sieger ? "is-weg" : ""}>
            <b>Ihr verliert</b>
            <span>{ichOben ? `${gegner.name} nimmt euren Platz. Nächste Saison spielt ihr in Liga 2, mit weniger Geld.` : `Ihr bleibt in Liga 2 und versucht es nächste Saison wieder.`}</span>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function AnderesDuell({
  duell,
  laeuft,
  onAnsehen,
  onErgebnis,
  onWieder,
}: {
  duell: DuellKarte;
  laeuft: string | null;
  onAnsehen: () => void;
  onErgebnis: () => void;
  onWieder: (spielIndex: number) => void;
}) {
  const sieger = duell.siegerTeamId === duell.liga1.teamId ? duell.liga1 : duell.siegerTeamId === duell.liga2.teamId ? duell.liga2 : null;
  const gespielt = duell.spiele.filter((s) => s.ergebnis);
  return (
    <div className="dpo-mini">
      <div>
        <span className="dpo-mini__seite">
          <Logo url={duell.liga1.logoUrl} teamId={duell.liga1.teamId} />
          <b><TeamLink id={duell.liga1.teamId} als="span">{duell.liga1.name}</TeamLink></b>
          <small>{duell.liga1.rang}. in Liga 1</small>
        </span>
        <em>{duell.siege1 + duell.siege2 > 0 ? `${duell.siege1} : ${duell.siege2}` : "gegen"}</em>
        <span className="dpo-mini__seite">
          <Logo url={duell.liga2.logoUrl} teamId={duell.liga2.teamId} />
          <b><TeamLink id={duell.liga2.teamId} als="span">{duell.liga2.name}</TeamLink></b>
          <small>{duell.liga2.rang}. in Liga 2</small>
        </span>
      </div>
      <small>{sieger ? `${sieger.name} spielt nächste Saison in Liga 1.` : duell.andereMenschen.length ? "Wird von deinem Mitspieler gespielt." : "Noch offen."}</small>
      <div>
        {!sieger && !duell.andereMenschen.length ? (
          <>
            <button type="button" className="dwo-kn" onClick={onAnsehen} disabled={laeuft != null}>
              {laeuft === `spiel-${duell.duellNr}` ? "Rechnet …" : "Ansehen"}
            </button>
            <button type="button" className="dwo-kn" onClick={onErgebnis} disabled={laeuft != null}>
              {laeuft === "rest" ? "Rechnet …" : "Nur das Ergebnis"}
            </button>
          </>
        ) : gespielt.length ? (
          <button type="button" className="dwo-kn" onClick={() => onWieder(gespielt[gespielt.length - 1]!.index)}>
            Letztes Spiel ansehen
          </button>
        ) : null}
      </div>
    </div>
  );
}
