"use client";

import { useMemo, useState } from "react";

import {
  baueFarbPunkte,
  baueSpielerHistorie,
  baueTeamHistorieJeLiga,
  type LigaNr,
  type SpielerHistorieZeile,
  type TeamHistorieZeile,
} from "@/lib/awards/awards-historie";
import type { AllTimeTableModel } from "@/lib/foundation/all-time-table";
import { countTeamSeasonInjuries } from "@/lib/foundation/team-history-health-metrics";
import { baueTeamVerlauf } from "@/lib/foundation/historie-modern";
import { StufenZaehler } from "@/components/foundation/awards/AwardEmblem";

import HistorieBlatt from "./HistorieBlatt";
import HistorieStapel from "./HistorieStapel";
import { useHistorieDaten, type HistorieHostBasis } from "./HistorieArchiv";
import { HistorieBandKpis, HistorieSeite, Seg, ThZeile, Wappen, fmtC, fmtVz, fmtZahl } from "./historie-bits";
import "./historie-awards.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

export type HistorieTeamHistorieProps = HistorieHostBasis & { model: AllTimeTableModel | null };

type Sicht = "teams" | "spieler";
type Spann = "5" | "alle";
type TeamKey = "team" | "saisons" | "platz1" | "platz2" | "platz3" | "top5" | "top10" | "punkteGesamt" | "schnitt" | "marktwert" | "kasse" | "vermoegen" | "verletzungen";
type SpielerKey = "name" | "ppGesamt" | "schnitt" | "ppJeEinsatz" | "einsaetze" | "tagesbester" | "teambester" | "awards" | "ovr" | "marktwert";

const FARB_TEILE = [
  { key: "pow", name: "Power", farbe: "#e8695c" },
  { key: "spe", name: "Speed", farbe: "#5fcf8f" },
  { key: "men", name: "Mental", farbe: "#6aa9ff" },
  { key: "soc", name: "Social", farbe: "#f0c35a" },
] as const;

/**
 * TEAM- UND SPIELER-HISTORIE (29.11., Mockup awards-historie-24-11.html Ansichten `teams` und `spieler`; Konzept Abschnitte 5 und 6).
 * Ersetzt die Ewige Tabelle vom 18.11. Teams: eine Tabelle JE LIGA (nur was ein Team in dieser Liga gespielt hat), Standard-Sortierung Ø Punkte.
 * Spieler: eine Tabelle ohne Liga-Trennung, Standard-Sortierung Ø PP je Saison. Alle Zahlen kommen aus `lib/awards/awards-historie.ts`
 * (gezeigt = gebucht); die Kennzahlen stehen im Band der Shell, kein zweiter Seitentitel.
 */
export default function HistorieTeamHistorie({ gameState, ownTeamId, model, onOpenTeam, onWechsel }: HistorieTeamHistorieProps) {
  const { saisons } = useHistorieDaten(gameState);
  const [sicht, setSicht] = useState<Sicht>("teams");
  const [liga, setLiga] = useState<LigaNr>(1);
  const [spann, setSpann] = useState<Spann>("5");
  const [blattTeam, setBlattTeam] = useState<string | null>(null);
  const [wahlTeam, setWahlTeam] = useState<string | null>(null);
  const [tSort, setTSort] = useState<{ key: TeamKey; ab: boolean }>({ key: "schnitt", ab: false });
  const [sSort, setSSort] = useState<{ key: SpielerKey; ab: boolean }>({ key: "schnitt", ab: false });
  const [nurMein, setNurMein] = useState(false);
  const [suche, setSuche] = useState("");

  const rows = useMemo(() => model?.rows ?? [], [model]);
  const farbPunkte = useMemo(() => baueFarbPunkte(gameState), [gameState]);
  const l1 = useMemo(() => baueTeamHistorieJeLiga(rows, 1, farbPunkte), [rows, farbPunkte]);
  const l2 = useMemo(() => baueTeamHistorieJeLiga(rows, 2, farbPunkte), [rows, farbPunkte]);
  const teamZeilen = liga === 1 ? l1 : l2;
  const spielerAlle = useMemo(() => baueSpielerHistorie(gameState), [gameState]);
  const verlauf = useMemo(() => (blattTeam ? baueTeamVerlauf(saisons, blattTeam) : null), [saisons, blattTeam]);
  const anzahl = model?.archivedSeasonCount ?? 0;

  // Verletzungen eines Teams in den Saisons dieser Liga (gleiche Zählung wie der Saisonstand: `countTeamSeasonInjuries`).
  const verletzungen = useMemo(() => {
    const je = new Map<string, number>();
    for (const z of teamZeilen) je.set(z.teamId, z.saisons.reduce((summe, s) => summe + countTeamSeasonInjuries(gameState, z.teamId, s.seasonId), 0));
    return je;
  }, [teamZeilen, gameState]);

  const teamSortiert = useMemo(() => {
    const w = (z: TeamHistorieZeile): number | string | null =>
      tSort.key === "team" ? z.teamName : tSort.key === "saisons" ? z.saisons.length : tSort.key === "verletzungen" ? (verletzungen.get(z.teamId) ?? null) : (z[tSort.key] as number | null);
    const kopie = [...teamZeilen].sort((a, b) => {
      const x = w(a);
      const y = w(b);
      if (x == null) return 1;
      if (y == null) return -1;
      const c = typeof x === "string" ? x.localeCompare(String(y), "de") : (x as number) - (y as number);
      return tSort.key === "team" ? (tSort.ab ? -c : c) : tSort.ab ? c : -c;
    });
    return kopie;
  }, [teamZeilen, tSort, verletzungen]);

  const imKader = useMemo(() => new Set(gameState.rosters.filter((r) => r.teamId === ownTeamId).map((r) => r.playerId)), [gameState.rosters, ownTeamId]);
  const spielerSortiert = useMemo(() => {
    const gefiltert = spielerAlle.filter((z) => (!nurMein || imKader.has(z.playerId)) && (suche.trim() === "" || z.name.toLowerCase().includes(suche.trim().toLowerCase())));
    const w = (z: SpielerHistorieZeile): number | string | null =>
      sSort.key === "name" ? z.name : sSort.key === "awards" ? z.awards.gold * 100 + z.awards.silber * 10 + z.awards.bronze : (z[sSort.key] as number | null);
    return gefiltert.sort((a, b) => {
      const x = w(a);
      const y = w(b);
      if (x == null) return 1;
      if (y == null) return -1;
      const c = typeof x === "string" ? x.localeCompare(String(y), "de") : (x as number) - (y as number);
      return sSort.key === "name" ? (sSort.ab ? -c : c) : sSort.ab ? c : -c;
    });
  }, [spielerAlle, sSort, nurMein, suche, imKader]);

  const meisteTitel = [...teamZeilen].sort((a, b) => b.platz1 - a.platz1)[0] ?? null;
  const reichstes = [...teamZeilen].sort((a, b) => (b.vermoegen ?? -Infinity) - (a.vermoegen ?? -Infinity))[0] ?? null;
  const meisteTage = [...spielerAlle].sort((a, b) => b.tagesbester - a.tagesbester)[0] ?? null;

  const kpis =
    sicht === "teams" ? (
      <HistorieBandKpis
        items={[
          { label: `Ø Punkte Liga ${liga}`, wert: teamSortiert[0]?.teamCode ?? "—", klein: teamSortiert[0]?.schnitt != null ? `${fmtZahl(teamSortiert[0].schnitt)} P` : undefined },
          { label: "Meiste Titel", wert: meisteTitel && meisteTitel.platz1 > 0 ? meisteTitel.teamCode : "—", klein: meisteTitel && meisteTitel.platz1 > 0 ? `${meisteTitel.platz1}×` : undefined },
          { label: "Höchstes Vermögen", wert: reichstes?.vermoegen != null ? reichstes.teamCode : "—", klein: "Kasse + Kader" },
          { label: "Saisons im Archiv", wert: anzahl, klein: "abgeschlossen" },
        ]}
      />
    ) : (
      <HistorieBandKpis
        items={[
          { label: "Ø PP je Saison", wert: spielerAlle[0]?.name ?? "—", klein: spielerAlle[0]?.schnitt != null ? `${fmtZahl(spielerAlle[0].schnitt)} PP` : undefined },
          { label: "Meiste Tagessiege", wert: meisteTage && meisteTage.tagesbester > 0 ? meisteTage.name : "—", klein: meisteTage && meisteTage.tagesbester > 0 ? `${meisteTage.tagesbester}×` : undefined },
          { label: "Spieler im Archiv", wert: spielerAlle.length },
          { label: "Saisons im Archiv", wert: anzahl },
        ]}
      />
    );

  const kopfWahl = (
    <Seg
      ariaLabel="Sicht"
      wert={sicht}
      onWahl={setSicht}
      optionen={[
        { id: "teams", label: "Teams" },
        { id: "spieler", label: "Spieler" },
      ]}
    />
  );

  if (!model || !model.hasArchive) {
    return (
      <HistorieSeite className="h-ewig" testId="historie-ewig">
        <section className="pan">
          <div className="pk"><h2>Team-Historie</h2></div>
          <div className="pb"><div className="leer"><b>Archiv wird geladen …</b>Die Historie liest alle abgeschlossenen Saisons.</div></div>
        </section>
      </HistorieSeite>
    );
  }
  if (!model.hasHistory) {
    return (
      <HistorieSeite className="h-ewig" testId="historie-ewig">
        {kpis}
        <section className="pan">
          <div className="pk"><h2>Historie</h2><span className="sp" />{kopfWahl}</div>
          <div className="pb">
            <div className="leer" data-testid="historie-leer">
              <b>Noch keine abgeschlossene Saison archiviert</b>
              Die Team- und die Spieler-Historie zählen ab dem Ende von Saison 1, getrennt nach Liga. Bis dahin steht alles im Saisonstand.
            </div>
          </div>
        </section>
      </HistorieSeite>
    );
  }

  const zeigeLetzte = spann === "5" && anzahl > 5;
  const sichtbar = <T,>(liste: readonly T[]): T[] => (zeigeLetzte ? liste.slice(-5) : [...liste]);
  const spalteSaison = zeigeLetzte ? "minmax(6rem,1.4fr)" : "minmax(6rem,2.2fr)";
  const kopfTeam = (key: TeamKey) => ({ onKlick: () => setTSort((s) => (s.key === key ? { key, ab: !s.ab } : { key, ab: key === "verletzungen" })), aktiv: tSort.key === key, auf: key === "team" ? !tSort.ab : tSort.ab });
  const kopfSpieler = (key: SpielerKey) => ({ onKlick: () => setSSort((s) => (s.key === key ? { key, ab: !s.ab } : { key, ab: false })), aktiv: sSort.key === key, auf: key === "name" ? !sSort.ab : sSort.ab });

  /* ---------------- rechts: Vermögen, Punkte nach Farbe, Weg durch die Ligen (Team: gewaehlt, sonst eigenes, sonst Erster der Tabelle) */
  const fokusId = wahlTeam ?? (ownTeamId && rows.some((r) => r.teamId === ownTeamId) ? ownTeamId : (teamSortiert[0]?.teamId ?? rows[0]?.teamId ?? null));
  const fokusRow = rows.find((r) => r.teamId === fokusId) ?? null;
  const saisonKurz = (seasonId: string) => `S${seasonId.replace(/\D+/g, "") || "?"}`;
  const vermoegenSpalten = (fokusRow?.seasons ?? []).map((sz) => ({
    label: saisonKurz(sz.seasonId),
    marke: sz.leagueTier === "liga2" ? "L2" : null,
    teile: sz.marketValue != null || sz.cash != null ? [{ name: "Kader", wert: sz.marketValue ?? 0, farbe: "#f0a63a" }, { name: "Kasse", wert: Math.max(0, sz.cash ?? 0), farbe: "#e9cf7a" }] : [],
  }));
  const farbSpalten = (fokusRow?.seasons ?? []).map((sz) => {
    const f = farbPunkte.get(`${sz.seasonId}|${fokusRow!.teamId}`);
    return { label: saisonKurz(sz.seasonId), marke: sz.leagueTier === "liga2" ? "L2" : null, teile: f ? FARB_TEILE.map((t) => ({ name: t.name, wert: f[t.key], farbe: t.farbe })) : [] };
  });
  const wegChips = fokusRow?.seasons ?? [];

  const teamCols = `2.2rem minmax(7rem,1.3fr) 2.6rem 2.3rem 2.3rem 2.3rem 2.7rem 2.7rem ${spalteSaison} 4.2rem 4.4rem 3rem 4.4rem 4.2rem 4.6rem`;
  const spielerCols = `2.2rem minmax(9rem,1.3fr) minmax(8rem,1fr) 4.4rem 4rem 4.2rem 3.6rem 3rem 3rem 6.4rem 4.4rem 4.4rem`;

  return (
    <HistorieSeite className="h-ewig" testId="historie-ewig">
      {kpis}
      <section className="pan">
        <div className="pk">
          <h2>{sicht === "teams" ? "Team-Historie" : "Spieler-Historie"}</h2>
          <small>{sicht === "teams" ? `nur Saisons in Liga ${liga}` : "ohne Liga-Trennung"}</small>
          <span className="sp" />
          {kopfWahl}
        </div>
        <div className="tb2">
          {sicht === "teams" ? (
            <Seg ariaLabel="Liga" wert={String(liga) as "1" | "2"} onWahl={(w) => setLiga(Number(w) as LigaNr)} optionen={[{ id: "1", label: `Liga 1 · ${l1.length}` }, { id: "2", label: `Liga 2 · ${l2.length}` }]} />
          ) : (
            <>
              <Seg ariaLabel="Umfang" wert={nurMein ? "mein" : "alle"} onWahl={(w) => setNurMein(w === "mein")} optionen={[{ id: "alle", label: `Alle ${spielerAlle.length}` }, { id: "mein", label: "Mein Kader" }]} />
              <input className="hia-suche" type="search" value={suche} onChange={(e) => setSuche(e.target.value)} placeholder="Spieler suchen" aria-label="Spieler suchen" data-testid="spieler-historie-suche" />
            </>
          )}
          {anzahl > 5 ? <Seg ariaLabel="Spanne" wert={spann} onWahl={setSpann} optionen={[{ id: "5", label: "Letzte 5" }, { id: "alle", label: "Alle" }]} /> : null}
          <span className="sp" />
          <span className="gk">{sicht === "teams" ? "Klick auf ein Team öffnet den Verlauf · Ø Punkte je abgeschlossener Saison" : "Ø PP je abgeschlossener Saison"}</span>
        </div>
        {sicht === "teams" ? (
          <div className="tl sc" data-testid="team-historie-tabelle" data-liga={liga}>
            <ThZeile
              raster={teamCols}
              spalten={[
                { text: "#" },
                { text: "Team", links: true, ...kopfTeam("team") },
                { text: "Saisons", ...kopfTeam("saisons") },
                { text: "1.", ...kopfTeam("platz1") },
                { text: "2.", ...kopfTeam("platz2") },
                { text: "3.", ...kopfTeam("platz3") },
                { text: "Top 5", ...kopfTeam("top5") },
                { text: "Top 10", ...kopfTeam("top10") },
                { text: "Punkte je Saison", links: true },
                { text: "All-Time", ...kopfTeam("punkteGesamt") },
                { text: "Ø Punkte", ...kopfTeam("schnitt") },
                { text: "Verl.", ...kopfTeam("verletzungen") },
                { text: "Marktwert", ...kopfTeam("marktwert") },
                { text: "Kasse", ...kopfTeam("kasse") },
                { text: "Vermögen", ...kopfTeam("vermoegen") },
              ]}
            />
            {teamSortiert.length === 0 ? <div className="leer" style={{ padding: "2rem" }}><b>Noch keine Saison in Liga {liga}</b>Hier stehen nur Teams, die in dieser Liga eine abgeschlossene Saison gespielt haben.</div> : null}
            {teamSortiert.map((z, i) => (
              <div key={z.teamId} className={`tz${z.teamId === ownTeamId ? " ich" : ""}${i === 0 && tSort.key === "schnitt" && !tSort.ab ? " zm" : ""}${z.teamId === wahlTeam ? " gew" : ""}`} style={{ gridTemplateColumns: teamCols }} onClick={() => (setWahlTeam(z.teamId), setBlattTeam(z.teamId))} role="row" data-testid={`historie-team-${z.teamId}`}>
                <span className="rg">{i + 1}</span>
                <span className="nm"><TeamLink id={z.teamId} className="hi-bl"><Wappen teamId={z.teamId} name={z.teamName} /></TeamLink><span><TeamLink id={z.teamId} als="span">{z.teamName}</TeamLink></span></span>
                <span className="lz">{z.saisons.length}</span>
                <span className="hia-n g">{z.platz1 || "–"}</span>
                <span className="hia-n s">{z.platz2 || "–"}</span>
                <span className="hia-n b">{z.platz3 || "–"}</span>
                <span className="hia-n">{z.top5 || "–"}</span>
                <span className="hia-n">{z.top10 || "–"}</span>
                <span className="hia-sz">
                  {z.andereLiga.length > 0 ? <i className="x" title={`In der anderen Liga gespielt: ${z.andereLiga.join(", ")}`}>{liga === 1 ? "L2" : "L1"}×{z.andereLiga.length}</i> : null}
                  {sichtbar(z.saisons).map((s) => (
                    <i key={s.seasonId} title={`${s.saison} · Platz ${s.rang ?? "—"} · ${s.punkte != null ? fmtZahl(s.punkte) : "—"} Punkte${s.farben ? ` · Power ${fmtZahl(s.farben.pow, 0)} · Speed ${fmtZahl(s.farben.spe, 0)} · Mental ${fmtZahl(s.farben.men, 0)} · Social ${fmtZahl(s.farben.soc, 0)}` : ""}`}>
                      <b>{s.punkte != null ? fmtZahl(s.punkte, 0) : "–"}</b>
                      <small>{s.rang != null ? `${s.rang}.` : ""}</small>
                    </i>
                  ))}
                </span>
                <span><b className="gr">{fmtZahl(z.punkteGesamt)}</b></span>
                <span title={z.schnitt != null ? `${fmtZahl(z.punkteGesamt)} Punkte aus ${z.saisons.length} abgeschlossenen Saisons in Liga ${liga}` : ""}><b className="gr hia-gold">{z.schnitt != null ? fmtZahl(z.schnitt) : "—"}</b></span>
                <span className="hia-n" data-testid="historie-team-verletzungen" title={`${z.teamName}: ${verletzungen.get(z.teamId) ?? 0} Verletzungen in ${z.saisons.length} Saison${z.saisons.length === 1 ? "" : "s"} in Liga ${liga}`}>{verletzungen.get(z.teamId) ?? "–"}</span>
                <span>{z.marktwert != null ? fmtC(z.marktwert) : "—"}{z.marktwertAenderung != null ? <small className={z.marktwertAenderung >= 0 ? "plus" : "minus"}>{fmtVz(z.marktwertAenderung)}</small> : null}</span>
                <span className={z.kasse != null && z.kasse < 0 ? "bc-delta bc-minus" : undefined}>{z.kasse != null ? fmtC(z.kasse) : "—"}</span>
                <span><b className="gr">{z.vermoegen != null ? fmtC(z.vermoegen) : "—"}</b></span>
              </div>
            ))}
          </div>
        ) : (
          <div className="tl sc" data-testid="spieler-historie-tabelle">
            <ThZeile
              raster={spielerCols}
              spalten={[
                { text: "#" },
                { text: "Spieler", links: true, ...kopfSpieler("name") },
                { text: "PP je Saison", links: true },
                { text: "All-Time PP", ...kopfSpieler("ppGesamt") },
                { text: "Ø PP", ...kopfSpieler("schnitt") },
                { text: "PP je Einsatz", ...kopfSpieler("ppJeEinsatz") },
                { text: "Einsätze", ...kopfSpieler("einsaetze") },
                { text: "Tag", ...kopfSpieler("tagesbester") },
                { text: "Team", ...kopfSpieler("teambester") },
                { text: "Awards G·S·B", ...kopfSpieler("awards") },
                { text: "OVR", ...kopfSpieler("ovr") },
                { text: "Marktwert", ...kopfSpieler("marktwert") },
              ]}
            />
            {spielerSortiert.length === 0 ? <div className="leer" style={{ padding: "2rem" }}><b>Keine Spieler</b>In dieser Auswahl steht niemand im Archiv.</div> : null}
            {spielerSortiert.map((z, i) => (
              <div key={z.playerId} className={`tz${imKader.has(z.playerId) ? " ich" : ""}`} style={{ gridTemplateColumns: spielerCols }} role="row" data-testid={`spieler-historie-${z.playerId}`}>
                <span className="rg">{i + 1}</span>
                <span className="nm"><span><SpielerLink id={z.playerId} als="span">{z.name}</SpielerLink></span>{z.teamName ? <small><TeamLink id={z.teamId} als="span">{z.teamName}</TeamLink></small> : null}</span>
                <span className="hia-sz">
                  {sichtbar(z.saisons).map((s) => (
                    <i key={s.seasonId} title={`${s.saison} · ${s.einsaetze ?? "—"} Einsätze`}>
                      <b>{s.pp != null ? fmtZahl(s.pp, 1) : "–"}</b>
                      <small>{s.einsaetze ?? ""}</small>
                    </i>
                  ))}
                </span>
                <span><b className="gr">{fmtZahl(z.ppGesamt)}</b></span>
                <span><b className="gr hia-gold">{z.schnitt != null ? fmtZahl(z.schnitt) : "—"}</b></span>
                <span>{z.ppJeEinsatz != null ? fmtZahl(z.ppJeEinsatz, 2) : "—"}</span>
                <span className="lz">{z.einsaetze}</span>
                <span className="hia-n">{z.tagesbester || "–"}</span>
                <span className="hia-n">{z.teambester || "–"}</span>
                <span><StufenZaehler gold={z.awards.gold} silber={z.awards.silber} bronze={z.awards.bronze} klein /></span>
                <span>{z.ovr != null ? fmtZahl(z.ovr, 0) : "—"}{z.ovrAenderung != null ? <small className={z.ovrAenderung >= 0 ? "plus" : "minus"}>{fmtVz(z.ovrAenderung)}</small> : null}</span>
                <span>{z.marktwert != null ? fmtC(z.marktwert) : "—"}</span>
              </div>
            ))}
          </div>
        )}
        <div className="fuss">
          {sicht === "teams" ? (
            <>
              <span>Vermögen = Kasse + Kaderwert (Gebäude stehen nicht im Archiv)</span>
              <span className="sp" />
              <span>1. · 2. · 3. · Top 5 · Top 10 zählen nur Saisons dieser Liga; Liga 2 hat eigene Plätze</span>
            </>
          ) : (
            <>
              <span>Tag = Spieltage als Tagesbester beider Ligen, Team = Spieltage als Bester des eigenen Teams</span>
              <span className="sp" />
              <span>Awards zählen ab der ersten Vergabe am Saisonende</span>
            </>
          )}
        </div>
      </section>
      <div className="spalte">
        {sicht === "teams" ? (
          <>
            <section className="pan" data-testid="historie-vermoegen">
              <div className="pk">
                <h2>Vermögen</h2>
                <small>{fokusRow ? fokusRow.teamName : "—"}</small>
                <span className="sp" />
                <span className="hia-leg"><i style={{ background: "#f0a63a" }} />Kader<i style={{ background: "#e9cf7a" }} />Kasse</span>
              </div>
              <div className="pb"><div className="graf"><HistorieStapel spalten={vermoegenSpalten} einheit=" C" /></div></div>
              <div className="fuss"><span>Kaderwert + Kasse zum Saisonende. Gebäude stehen nicht im Archiv und fehlen hier.</span></div>
            </section>
            <section className="pan" data-testid="historie-farbpunkte">
              <div className="pk">
                <h2>Punkte nach Farbe</h2>
                <small>{fokusRow ? fokusRow.teamName : "—"}</small>
                <span className="sp" />
                <span className="hia-leg">{FARB_TEILE.map((t) => (<span key={t.key}><i style={{ background: t.farbe }} />{t.name}</span>))}</span>
              </div>
              <div className="pb"><div className="graf"><HistorieStapel spalten={farbSpalten} /></div></div>
            </section>
            <section className="pan fix" data-testid="historie-weg">
              <div className="pk"><h2>Weg durch die Ligen</h2><small>Platz je Saison</small></div>
              <div className="pb hia-weg">
                {wegChips.length === 0 ? <span className="gk">noch keine abgeschlossene Saison</span> : null}
                {wegChips.map((sz) => (
                  <span key={sz.seasonId} className={sz.leagueTier === "liga2" ? "l2" : "l1"} title={`${saisonKurz(sz.seasonId)} · ${sz.leagueTier === "liga2" ? "Liga 2" : "Liga 1"}`}>
                    <b>{sz.rank != null ? `${sz.rank}.` : "–"}</b>
                    <small>{saisonKurz(sz.seasonId)} · L{sz.leagueTier === "liga2" ? 2 : 1}</small>
                  </span>
                ))}
              </div>
            </section>
          </>
        ) : (
          <section className="pan">
            <div className="pk"><h2>Hinweis</h2><small>wie gezählt wird</small></div>
            <div className="pb">
              <div className="leer" style={{ margin: 0, textAlign: "left" }}>
                <b>Alles öffentlich</b>
                Punkte, PP und Awards sind offizielle Liga-Statistik und liegen nicht im Scouting-Nebel. Die Spieler-Historie zählt über beide Ligen. Das Profil eines Spielers zeigt im Reiter Awards seine Auszeichnungen.
              </div>
            </div>
          </section>
        )}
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
