"use client";

import { Fragment, useMemo, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import {
  baueHistorieSaisons,
  baueTeamVerlauf,
  rekordmeister,
  type HistorieLiga,
  type HistorieSaison,
  type HistorieTeamSaison,
} from "@/lib/foundation/historie-modern";
import { LEAGUE_SIZE } from "@/lib/season/league-split";
import { aufAbGrenzen } from "@/lib/season/auf-abstieg";
import { leseSaisonHistorie } from "@/lib/persistence/foundation-season-history-projection";
import { saisonNummer } from "@/lib/foundation/transfer-window-zuordnung";
import { getCanonicalSeasonLabel } from "@/lib/season/season-label";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";

import HistorieBlatt from "./HistorieBlatt";
import HistorieZeitleiste, { baueZeitleistenGlieder, type HistorieLiveSaison } from "./HistorieZeitleiste";
import { Cv, HistorieBandKpis, HistorieSeite, Seg, ThZeile, Wappen, ZeilenMarke, fmtC, fmtVz, fmtZahl, positionText } from "./historie-bits";
import { saisonAnzeige } from "@/lib/season/season-label";
import { startplatzLigaAktivFuer } from "@/lib/resolve/startplatz-liga";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { WOCHEN_PHASE_NAME } from "@/lib/foundation/saison-woche/wochen-modell";
import { TeamLink } from "@/components/foundation/broadcast";

export type HistorieHostBasis = {
  gameState: GameState;
  ownTeamId: string | null;
  onOpenTeam: (teamId: string) => void;
  /** Wechselt den Reiter der Historie (und waehlt optional eine Saison/ein Fenster). */
  onWechsel: (reiter: "archiv" | "transfers" | "ewig" | "rekorde", seasonId?: string, teamId?: string) => void;
  onOpenSaisonstand: () => void;
};

/** Dieselbe Quelle wie die Kopfzeile (`kalenderFuer`): in Wochen ohne Spiel die Phase statt des Spieltags. */
function pausenWoche(gameState: GameState): HistorieLiveSaison["pause"] {
  const woche = kalenderFuer(gameState)?.aktuell;
  return woche && woche.art !== "spieltag" ? { phase: WOCHEN_PHASE_NAME[woche.art], woche: woche.imBlock } : null;
}

export function useHistorieDaten(gameState: GameState) {
  const historie = useMemo(() => leseSaisonHistorie(gameState), [gameState]);
  const startplatzInEigenerLiga = startplatzLigaAktivFuer(gameState);
  const saisons = useMemo(() => baueHistorieSaisons(historie, 6, { startplatzInEigenerLiga }), [historie, startplatzInEigenerLiga]);
  const live: HistorieLiveSaison = useMemo(
    () => ({
      seasonId: gameState.season.id,
      nummer: saisonNummer(gameState.season.id) ?? saisons.length + 1,
      label: getCanonicalSeasonLabel({ seasonId: gameState.season.id, seasonName: gameState.season.name }),
      spieltag: gameState.season.currentMatchday ?? null,
      spieltage: gameState.season.matchdayIds?.length ?? gameState.season.totalMatchdays ?? null,
      pause: pausenWoche(gameState),
    }),
    [gameState, saisons.length],
  );
  return { saisons, live };
}

type Sicht = "sport" | "geld";

/** Startplatz; nach einem Ligawechsel mit der Liga davor („L2 1."). */
function startText(zeile: HistorieTeamSaison): string {
  if (zeile.startplatz == null) return "—";
  return zeile.startLiga != null && zeile.startLiga !== zeile.liga ? `L${zeile.startLiga} ${zeile.startplatz}.` : `${zeile.startplatz}.`;
}

function LigaKarte({
  saison,
  liga,
  sicht,
  onSicht,
  ownTeamId,
  onTeam,
}: {
  saison: HistorieSaison;
  liga: HistorieLiga;
  sicht: Sicht;
  onSicht: (sicht: Sicht) => void;
  ownTeamId: string | null;
  onTeam: (teamId: string) => void;
}) {
  const geld = sicht === "geld";
  // Alle Spalten sortierbar (Designregel 21.11.): Rang aufsteigend (1 ist der beste), Kosten (Gehalt) günstig zuerst.
  const { sortiert: zeilenSortiert, kopf: sk } = useTabellenSortierung(
    liga.zeilen,
    {
      rang: { wert: (z) => z.rank, standard: "auf" },
      team: { wert: (z) => z.teamName, standard: "auf" },
      kasse: { wert: (z) => z.cash },
      gehalt: { wert: (z) => z.salary, standard: "auf" },
      mw: { wert: (z) => z.marketValue },
      guv: { wert: (z) => z.guv },
      transfers: { wert: (z) => (z.seasonNummer === 1 ? null : z.transferNet) },
      punkte: { wert: (z) => z.points },
      pow: { wert: (z) => z.pow },
      spe: { wert: (z) => z.spe },
      men: { wert: (z) => z.men },
      soc: { wert: (z) => z.soc },
      start: { wert: (z) => (z.startplatz == null ? null : ((z.startLiga ?? z.liga ?? 1) - 1) * z.ligaGroesse + z.startplatz), standard: "auf" },
      diff: { wert: (z) => z.rankDiff },
    },
    null,
  );
  const mk = (key: Parameters<typeof sk>[0]) => {
    const k = sk(key);
    return { onKlick: k.onKlick, aktiv: k.aktiv, auf: k.richtung === "auf" };
  };
  const cols = geld
    ? "2rem minmax(0,1fr) 4.7rem 4.7rem 5.1rem 4.7rem 5.4rem"
    : "2rem minmax(0,1fr) 4.2rem 2.8rem 2.8rem 2.8rem 2.8rem 3.1rem 3rem";
  const ligaNr = liga.liga;
  const kopf = geld
    ? [
        { text: "#", ...mk("rang") },
        { text: "Team", links: true, ...mk("team") },
        { text: "Kasse", ...mk("kasse") },
        { text: "Gehalt", ...mk("gehalt") },
        { text: "Marktwert", ...mk("mw") },
        { text: "GuV", ...mk("guv") },
        { text: "Transfers", ...mk("transfers") },
      ]
    : [
        { text: "#", ...mk("rang") },
        { text: "Team", links: true, ...mk("team") },
        { text: "Punkte", ...mk("punkte") },
        { text: <span className="ap">POW</span>, ...mk("pow") },
        { text: <span className="as">SPE</span>, ...mk("spe") },
        { text: <span className="am">MEN</span>, ...mk("men") },
        { text: <span className="ao">SOC</span>, ...mk("soc") },
        { text: "Start", ...mk("start") },
        { text: "±", ...mk("diff") },
      ];
  return (
    <section className="pan" key={`liga-${ligaNr}`} data-testid={`historie-liga-${ligaNr ?? 0}`}>
      <div className="pk">
        <h2>{ligaNr != null ? `Liga ${ligaNr}` : "Tabelle"}</h2>
        <small>Endtabelle {saisonAnzeige(saison.label)}</small>
        <span className="sp" />
        <Seg
          ariaLabel="Sport oder Geld"
          wert={sicht}
          onWahl={onSicht}
          optionen={[
            { id: "sport", label: "Sport" },
            { id: "geld", label: "Geld" },
          ]}
        />
      </div>
      <div className="tl arch">
        <ThZeile raster={cols} spalten={kopf} />
        {zeilenSortiert.map((zeile) => {
          const zone = zeile.meister ? " zm" : zeile.abstieg ? " zd" : zeile.aufstieg ? " zu" : "";
          return (
            <div
              key={zeile.teamId}
              className={`tz${zone}${zeile.teamId === ownTeamId ? " ich" : ""}`}
              style={{ gridTemplateColumns: cols }}
              onClick={() => onTeam(zeile.teamId)}
              role="row"
              data-testid={`historie-zeile-${zeile.teamId}`}
            >
              <span className="rg">{zeile.rank ?? "—"}</span>
              <span className="nm">
                <TeamLink id={zeile.teamId} className="hi-bl"><Wappen teamId={zeile.teamId} name={zeile.teamName} /></TeamLink>
                <span><TeamLink id={zeile.teamId} als="span">{zeile.teamName}</TeamLink></span>
                <ZeilenMarke zeile={zeile} />
              </span>
              {geld ? (
                <>
                  <span>{fmtC(zeile.cash)}</span>
                  <span className="lz">{fmtC(zeile.salary)}</span>
                  <span>{fmtC(zeile.marketValue)}</span>
                  <span>
                    <Cv wert={zeile.guv} einheit={false} />
                  </span>
                  <span>
                    {zeile.seasonNummer === 1 ? (
                      <span className="null" title="Kaderaufbau aus dem Startbudget, kein Transfer">
                        —
                      </span>
                    ) : (
                      <Cv wert={zeile.transferNet} einheit={false} />
                    )}
                  </span>
                </>
              ) : (
                <>
                  <b className="gr">{fmtZahl(zeile.points)}</b>
                  <span className="aw">{fmtZahl(zeile.pow, 0)}</span>
                  <span className="aw">{fmtZahl(zeile.spe, 0)}</span>
                  <span className="aw">{fmtZahl(zeile.men, 0)}</span>
                  <span className="aw">{fmtZahl(zeile.soc, 0)}</span>
                  <span className="lz">{startText(zeile)}</span>
                  <span className={zeile.rankDiff == null || zeile.rankDiff === 0 ? "null" : zeile.rankDiff > 0 ? "plus" : "minus"}>
                    {zeile.rankDiff == null || zeile.rankDiff === 0 ? "–" : zeile.rankDiff > 0 ? `▲${zeile.rankDiff}` : `▼${-zeile.rankDiff}`}
                  </span>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="fuss">
        {ligaNr === 1 ? (
          <>
            <span>
              <i className="z" style={{ background: "var(--gold)" }} />
              Meister
            </span>
            <span>
              <i className="z" style={{ background: "var(--warn)" }} />
              Platz {aufAbGrenzen(liga.zeilen[0]?.ligaGroesse ?? LEAGUE_SIZE, saison.mitPlayoff).abstiegVon} bis {liga.zeilen[0]?.ligaGroesse ?? LEAGUE_SIZE} steigen ab{saison.mitPlayoff ? ", dazu die Playoff-Verlierer" : ""}
            </span>
          </>
        ) : ligaNr === 2 ? (
          <span>
            <i className="z" style={{ background: "var(--gut)" }} />
            Platz 1 bis {aufAbGrenzen(liga.zeilen[0]?.ligaGroesse ?? LEAGUE_SIZE, saison.mitPlayoff).aufstiegBis} steigen auf{saison.mitPlayoff ? ", dazu die Playoff-Sieger" : ""}
          </span>
        ) : null}
        <span className="sp" />
        <span>
          {geld
            ? saison.nummer === 1
              ? "Saison 1: Kaderaufbau aus dem Startbudget, Transferbilanz bleibt —"
              : "Stand zum Saisonende · Transfers = Fenster vor der Saison"
            : saison.nummer === 1
              ? "Start = Rang nach Startbudget vor Spieltag 1"
              : "Start = Endplatz der Vorsaison · L1/L2 nach Ligawechsel"}
        </span>
      </div>
    </section>
  );
}

function Meisterkarte({ zeile, titel, gold, onTeam }: { zeile: HistorieTeamSaison | null; titel: string; gold?: boolean; onTeam: (id: string) => void }) {
  if (!zeile) return <div className="mei" style={{ opacity: 0.5 }}><span><small>{titel}</small><b>—</b></span></div>;
  return (
    <button type="button" className={`mei${gold ? " go" : ""}`} onClick={() => onTeam(zeile.teamId)}>
      <TeamLink id={zeile.teamId} className="hi-bl" als="span"><Wappen teamId={zeile.teamId} name={zeile.teamName} klein={false} /></TeamLink>
      <span>
        <small>{titel}</small>
        <b><TeamLink id={zeile.teamId} als="span">{zeile.teamName}</TeamLink></b>
        <em>{fmtZahl(zeile.points)} Punkte</em>
      </span>
    </button>
  );
}

export default function HistorieArchiv({ gameState, ownTeamId, onOpenTeam, onWechsel, onOpenSaisonstand }: HistorieHostBasis) {
  const { saisons, live } = useHistorieDaten(gameState);
  const glieder = useMemo(() => baueZeitleistenGlieder(saisons, live), [saisons, live]);
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const [sicht, setSicht] = useState<Sicht>("sport");
  const [blattTeam, setBlattTeam] = useState<string | null>(null);

  const saison = saisons.find((eintrag) => eintrag.seasonId === gewaehlt) ?? saisons[saisons.length - 1] ?? null;
  const verlauf = useMemo(() => (blattTeam ? baueTeamVerlauf(saisons, blattTeam) : null), [saisons, blattTeam]);

  const rekord = useMemo(() => rekordmeister(saisons), [saisons]);
  const eigenerVerlauf = useMemo(() => (ownTeamId ? baueTeamVerlauf(saisons, ownTeamId) : null), [saisons, ownTeamId]);
  const bandKpis = (
    <HistorieBandKpis
      items={[
        { label: "Abgeschlossen", wert: saisons.length, klein: saisons.length === 1 ? "Saison" : "Saisons" },
        { label: "Rekordmeister", wert: rekord ? rekord.teamCode : "—", klein: rekord && rekord.titel > 1 ? `${rekord.titel}×` : undefined },
        { label: "Dein bester Platz", wert: eigenerVerlauf ? positionText(eigenerVerlauf.besterPosition) : "—" },
        { label: "Gewählt", wert: saison ? saisonAnzeige(saison.label) : "—" },
      ]}
    />
  );

  if (!saison) {
    return (
      <HistorieSeite className="h-archiv" testId="historie-archiv">
        {bandKpis}
        <HistorieZeitleiste
          modus="archiv"
          glieder={glieder}
          eigenesTeamId={ownTeamId}
          auswahl=""
          onWahl={() => {}}
          onWechsel={(reiter, seasonId) => onWechsel(reiter, seasonId)}
          onOpenSaisonstand={onOpenSaisonstand}
        />
        <section className="pan voll">
          <div className="pb">
            <div className="leer">
              <b>Noch keine abgeschlossene Saison</b>
              Das Archiv füllt sich mit dem Ende von Saison 1: Endtabellen beider Ligen, Meister, Auf- und Absteiger. Bis dahin
              steht der Zwischenstand im Saisonstand.
              <br />
              <br />
              <button type="button" className="kn" onClick={onOpenSaisonstand}>
                Zum Saisonstand ›
              </button>
            </div>
          </div>
        </section>
      </HistorieSeite>
    );
  }

  const eigen = saison.ligen.flatMap((liga) => liga.zeilen).find((zeile) => zeile.teamId === ownTeamId) ?? null;
  const diff = eigen?.rankDiff ?? null;
  const klettererListe = [...saison.kletterer, ...saison.absturz];

  return (
    <HistorieSeite className="h-archiv" testId="historie-archiv">
      {bandKpis}
      <HistorieZeitleiste
        modus="archiv"
        glieder={glieder}
        eigenesTeamId={ownTeamId}
        auswahl={saison.seasonId}
        onWahl={setGewaehlt}
        onWechsel={(reiter, seasonId) => onWechsel(reiter, seasonId)}
        onOpenSaisonstand={onOpenSaisonstand}
      />
      {saison.ligen.map((liga) => (
        <Fragment key={liga.liga ?? 0}>
          <LigaKarte saison={saison} liga={liga} sicht={sicht} onSicht={setSicht} ownTeamId={ownTeamId} onTeam={setBlattTeam} />
        </Fragment>
      ))}
      <div className="spalte">
        <section className="pan fix">
          <div className="pk">
            <h2>{saisonAnzeige(saison.label)} in Kürze</h2>
          </div>
          <div className="pb">
            <div className="kopfpaar">
              <Meisterkarte zeile={saison.meister} titel="Meister" gold onTeam={setBlattTeam} />
              <Meisterkarte zeile={saison.meisterLiga2} titel="Meister Liga 2" onTeam={setBlattTeam} />
            </div>
            <div className="wechsel">
              <div>
                <small className="plus">▲ Aufsteiger</small>
                <div className="wr">
                  {saison.aufsteiger.map((zeile) => (
                    <button key={zeile.teamId} type="button" onClick={() => setBlattTeam(zeile.teamId)} title={zeile.teamName}>
                      <Wappen teamId={zeile.teamId} name={zeile.teamName} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <small className="minus">▼ Absteiger</small>
                <div className="wr">
                  {saison.absteiger.map((zeile) => (
                    <button key={zeile.teamId} type="button" onClick={() => setBlattTeam(zeile.teamId)} title={zeile.teamName}>
                      <Wappen teamId={zeile.teamId} name={zeile.teamName} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="pan">
          <div className="pk">
            <h2>Kletterer &amp; Absturz</h2>
            <small>Startplatz gegen Endplatz</small>
          </div>
          <div className="pb sc" style={{ paddingTop: ".2rem", paddingBottom: ".2rem" }}>
            {klettererListe.length === 0 ? <p className="txt">Keine Platzverschiebungen in dieser Saison.</p> : null}
            {klettererListe.map((zeile, index) => (
              <button
                key={zeile.teamId}
                type="button"
                className="kz"
                style={index === saison.kletterer.length && index > 0 ? { borderTop: "1px solid var(--linie-2)" } : undefined}
                onClick={() => setBlattTeam(zeile.teamId)}
              >
                <TeamLink id={zeile.teamId} className="hi-bl" als="span"><Wappen teamId={zeile.teamId} name={zeile.teamName} /></TeamLink>
                <span className="n"><TeamLink id={zeile.teamId} als="span">{zeile.teamName}</TeamLink></span>
                <small>
                  {zeile.liga != null ? `L${zeile.liga} · ` : ""}
                  {startText(zeile)} → {zeile.rank ?? "—"}.
                </small>
                <b className={(zeile.rankDiff ?? 0) > 0 ? "plus" : "minus"}>{fmtVz(zeile.rankDiff, 0)}</b>
              </button>
            ))}
          </div>
        </section>
        {eigen ? (
          <section className="pan fix">
            <div className="pk">
              <h2>Dein Saison-Zeugnis</h2>
              <span className="sp" />
              <button type="button" className="link" onClick={() => setBlattTeam(eigen.teamId)}>
                Verlauf öffnen ›
              </button>
            </div>
            <div className="pb">
              <div className="zeug">
                <TeamLink id={eigen.teamId} className="hi-bl"><Wappen teamId={eigen.teamId} name={eigen.teamName} klein={false} /></TeamLink>
                <div>
                  <h3>
                    Platz {eigen.rank ?? "—"}
                    {eigen.liga != null ? ` in Liga ${eigen.liga}` : ""}
                  </h3>
                  <p className="txt" style={{ margin: 0 }}>
                    {eigen.startplatz != null ? (
                      <>
                        Start als Nummer <b>{eigen.startplatz}</b>
                        {eigen.startLiga != null && eigen.startLiga !== eigen.liga ? ` in Liga ${eigen.startLiga}` : ""}, Ende auf Platz <b>{eigen.rank ?? "—"}</b>
                        {diff ? ` — ${Math.abs(diff)} ${Math.abs(diff) === 1 ? "Platz" : "Plätze"} ${diff > 0 ? "gutgemacht" : "verloren"}` : " — Platz gehalten"}.{" "}
                      </>
                    ) : (
                      <>
                        Ende auf Platz <b>{eigen.rank ?? "—"}</b>.{" "}
                      </>
                    )}
                    Kasse <b>{fmtC(eigen.cash)} C</b> · Transferbilanz{" "}
                    <b>{eigen.seasonNummer === 1 || eigen.transferNet == null ? "—" : `${fmtVz(eigen.transferNet)} C`}</b>.
                    {eigen.aufstieg ? <b className="plus"> Aufstieg in Liga 1.</b> : null}
                    {eigen.abstieg ? <b className="minus"> Abstieg in Liga 2.</b> : null}
                  </p>
                </div>
              </div>
            </div>
          </section>
        ) : null}
      </div>
      <HistorieBlatt
        verlauf={verlauf}
        ewigRang={null}
        onSchliessen={() => setBlattTeam(null)}
        onTeamprofil={onOpenTeam}
        onAlleTransfers={(teamId) => onWechsel("transfers", undefined, teamId)}
      />
    </HistorieSeite>
  );
}

