"use client";

import { useMemo, useState } from "react";

import {
  baueSpielerHistorie,
  baueTeamHistorieJeLiga,
  type LigaNr,
  type SpielerHistorieZeile,
  type TeamHistorieZeile,
} from "@/lib/awards/awards-historie";
import type { AllTimeTableModel } from "@/lib/foundation/all-time-table";
import { baueTeamVerlauf } from "@/lib/foundation/historie-modern";
import { toLeagueSpanningPosition } from "@/lib/season/league-history";
import { StufenZaehler } from "@/components/foundation/awards/AwardEmblem";

import HistorieBlatt from "./HistorieBlatt";
import HistorieLinien from "./HistorieLinien";
import { useHistorieDaten, type HistorieHostBasis } from "./HistorieArchiv";
import { HistorieBandKpis, HistorieSeite, Seg, ThZeile, Wappen, fmtC, fmtVz, fmtZahl } from "./historie-bits";
import "./historie-awards.css";

export type HistorieTeamHistorieProps = HistorieHostBasis & { model: AllTimeTableModel | null };

type Sicht = "teams" | "spieler";
type Spann = "5" | "alle";
type Metrik = "platz" | "pkt" | "mw" | "kasse" | "verm";
type TeamKey = "team" | "saisons" | "platz1" | "platz2" | "platz3" | "top5" | "top10" | "punkteGesamt" | "schnitt" | "marktwert" | "kasse" | "vermoegen";
type SpielerKey = "name" | "ppGesamt" | "schnitt" | "ppJeEinsatz" | "einsaetze" | "tagesbester" | "teambester" | "awards" | "ovr" | "marktwert";

const FARBEN = ["#f0c35a", "#45B0C9", "#c9a7ff", "#62d394", "#ff8f6b", "#9aa7ba"];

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
  const [metrik, setMetrik] = useState<Metrik>("verm");
  const [blattTeam, setBlattTeam] = useState<string | null>(null);
  const [wahlTeam, setWahlTeam] = useState<string | null>(null);
  const [tSort, setTSort] = useState<{ key: TeamKey; ab: boolean }>({ key: "schnitt", ab: false });
  const [sSort, setSSort] = useState<{ key: SpielerKey; ab: boolean }>({ key: "schnitt", ab: false });
  const [nurMein, setNurMein] = useState(false);
  const [suche, setSuche] = useState("");

  const rows = model?.rows ?? [];
  const l1 = useMemo(() => baueTeamHistorieJeLiga(rows, 1), [rows]);
  const l2 = useMemo(() => baueTeamHistorieJeLiga(rows, 2), [rows]);
  const teamZeilen = liga === 1 ? l1 : l2;
  const spielerAlle = useMemo(() => baueSpielerHistorie(gameState), [gameState]);
  const verlauf = useMemo(() => (blattTeam ? baueTeamVerlauf(saisons, blattTeam) : null), [saisons, blattTeam]);
  const anzahl = model?.archivedSeasonCount ?? 0;
  const labelsAlle = useMemo(() => (rows[0]?.seasons ?? []).map((s) => `S${s.seasonId.replace(/\D+/g, "") || "?"}`), [rows]);

  const teamSortiert = useMemo(() => {
    const w = (z: TeamHistorieZeile): number | string | null => (tSort.key === "team" ? z.teamName : tSort.key === "saisons" ? z.saisons.length : (z[tSort.key] as number | null));
    const kopie = [...teamZeilen].sort((a, b) => {
      const x = w(a);
      const y = w(b);
      if (x == null) return 1;
      if (y == null) return -1;
      const c = typeof x === "string" ? x.localeCompare(String(y), "de") : (x as number) - (y as number);
      return tSort.key === "team" ? (tSort.ab ? -c : c) : tSort.ab ? c : -c;
    });
    return kopie;
  }, [teamZeilen, tSort]);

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
  const spalteSaison = zeigeLetzte ? "minmax(14rem,1.5fr)" : "minmax(14rem,2.4fr)";
  const kopfTeam = (key: TeamKey) => ({ onKlick: () => setTSort((s) => (s.key === key ? { key, ab: !s.ab } : { key, ab: false })), aktiv: tSort.key === key, auf: key === "team" ? !tSort.ab : tSort.ab });
  const kopfSpieler = (key: SpielerKey) => ({ onKlick: () => setSSort((s) => (s.key === key ? { key, ab: !s.ab } : { key, ab: false })), aktiv: sSort.key === key, auf: key === "name" ? !sSort.ab : sSort.ab });

  /* ---------------- rechts: Vermögen und Auf/Ab */
  const kopf = teamSortiert.slice(0, 4).map((z) => z.teamId);
  if (ownTeamId && teamZeilen.some((z) => z.teamId === ownTeamId)) {
    const idx = kopf.indexOf(ownTeamId);
    if (idx >= 0) kopf.splice(idx, 1);
    kopf.unshift(ownTeamId);
  }
  if (wahlTeam && !kopf.includes(wahlTeam)) kopf.unshift(wahlTeam);
  const werte = (teamId: string): Array<number | null> => {
    const row = rows.find((r) => r.teamId === teamId);
    return (row?.seasons ?? []).map((s) =>
      metrik === "platz" ? toLeagueSpanningPosition(s.rank, s.leagueTier ?? null) : metrik === "pkt" ? s.points : metrik === "mw" ? s.marketValue : metrik === "kasse" ? s.cash : s.marketValue != null && s.cash != null ? s.marketValue + s.cash : null,
    );
  };
  const serien = kopf.slice(0, 5).map((id, i) => ({ id, farbe: FARBEN[i % FARBEN.length]!, dick: i === 0, werte: werte(id), name: rows.find((r) => r.teamId === id)?.teamName ?? id }));

  const teamCols = `2.2rem minmax(10rem,1.3fr) 3rem 2.6rem 2.6rem 2.6rem 3rem 3rem ${spalteSaison} 4.6rem 4.8rem 4.8rem 4.6rem 5rem`;
  const spielerCols = `2.4rem minmax(10rem,1.5fr) ${spalteSaison} 4.8rem 4.8rem 4.8rem 4rem 4rem 4rem 7.4rem 5.4rem 4.8rem`;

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
                { text: "Marktwert", ...kopfTeam("marktwert") },
                { text: "Kasse", ...kopfTeam("kasse") },
                { text: "Vermögen", ...kopfTeam("vermoegen") },
              ]}
            />
            {teamSortiert.length === 0 ? <div className="leer" style={{ padding: "2rem" }}><b>Noch keine Saison in Liga {liga}</b>Hier stehen nur Teams, die in dieser Liga eine abgeschlossene Saison gespielt haben.</div> : null}
            {teamSortiert.map((z, i) => (
              <div key={z.teamId} className={`tz${z.teamId === ownTeamId ? " ich" : ""}${i === 0 && tSort.key === "schnitt" && !tSort.ab ? " zm" : ""}${z.teamId === wahlTeam ? " gew" : ""}`} style={{ gridTemplateColumns: teamCols }} onClick={() => (setWahlTeam(z.teamId), setBlattTeam(z.teamId))} role="row" data-testid={`historie-team-${z.teamId}`}>
                <span className="rg">{i + 1}</span>
                <span className="nm"><Wappen teamId={z.teamId} name={z.teamName} /><span>{z.teamName}</span></span>
                <span className="lz">{z.saisons.length}</span>
                <span className="hia-n g">{z.platz1 || "–"}</span>
                <span className="hia-n s">{z.platz2 || "–"}</span>
                <span className="hia-n b">{z.platz3 || "–"}</span>
                <span className="hia-n">{z.top5 || "–"}</span>
                <span className="hia-n">{z.top10 || "–"}</span>
                <span className="hia-sz">
                  {z.andereLiga.length > 0 ? <i className="x" title={`In der anderen Liga gespielt: ${z.andereLiga.join(", ")}`}>{liga === 1 ? "L2" : "L1"}×{z.andereLiga.length}</i> : null}
                  {sichtbar(z.saisons).map((s) => (
                    <i key={s.seasonId} title={`${s.saison} · Platz ${s.rang ?? "—"} · ${s.punkte != null ? fmtZahl(s.punkte) : "—"} Punkte`}>
                      <b>{s.punkte != null ? fmtZahl(s.punkte, 0) : "–"}</b>
                      <small>{s.rang != null ? `${s.rang}.` : ""}</small>
                    </i>
                  ))}
                </span>
                <span><b className="gr">{fmtZahl(z.punkteGesamt)}</b></span>
                <span title={z.schnitt != null ? `${fmtZahl(z.punkteGesamt)} Punkte aus ${z.saisons.length} abgeschlossenen Saisons in Liga ${liga}` : ""}><b className="gr hia-gold">{z.schnitt != null ? fmtZahl(z.schnitt) : "—"}</b></span>
                <span>{z.marktwert != null ? fmtC(z.marktwert) : "—"}{z.marktwertAenderung != null ? <small className={z.marktwertAenderung >= 0 ? "plus" : "minus"}>{fmtVz(z.marktwertAenderung)}</small> : null}</span>
                <span>{z.kasse != null ? fmtC(z.kasse) : "—"}</span>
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
                <span className="nm"><span>{z.name}</span>{z.teamName ? <small>{z.teamName}</small> : null}</span>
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
        <section className="pan">
          <div className="pk">
            <h2>{sicht === "teams" ? "Vermögen und Verlauf" : "Hinweis"}</h2>
            <small>{sicht === "teams" ? "dein Team gegen die Spitze" : "wie gezählt wird"}</small>
          </div>
          {sicht === "teams" ? (
            <>
              <div className="tb2">
                <Seg ariaLabel="Kennzahl" wert={metrik} onWahl={setMetrik} optionen={[{ id: "verm", label: "Vermögen" }, { id: "platz", label: "Platz" }, { id: "pkt", label: "Punkte" }, { id: "mw", label: "Marktwert" }, { id: "kasse", label: "Kasse" }]} />
              </div>
              <div className="pb">
                <div className="graf"><HistorieLinien serien={serien} platz={metrik === "platz"} saisonLabels={labelsAlle} /></div>
                <div className="leg">
                  {serien.map((serie) => (
                    <span key={serie.id} onClick={() => setBlattTeam(serie.id)}><i style={{ background: serie.farbe }} />{serie.name}</span>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="pb">
              <div className="leer" style={{ margin: 0, textAlign: "left" }}>
                <b>Alles öffentlich</b>
                Punkte, PP und Awards sind offizielle Liga-Statistik und liegen nicht im Scouting-Nebel. Die Spieler-Historie zählt über beide Ligen. Ein Klick auf einen Spieler im Kader führt ins Profil, Reiter Achievements.
              </div>
            </div>
          )}
        </section>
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
