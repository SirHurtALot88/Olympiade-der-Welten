"use client";

import { useEffect, useState, type ReactNode } from "react";

import "./arena-overlay-blaetter.css";

import type { GameState } from "@/lib/data/olyDataTypes";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { gruppenWertText } from "@/lib/foundation/ergebnis-anzeige";
import { de1 } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import type { ArenaHudKontext } from "@/lib/foundation/battle-arena/arena-hud-kontext";
import type { LiveDuell, LiveGruppe, LiveSpieltag, LiveZeile } from "@/lib/foundation/battle-arena/arena-overlay-live";
import { ergebnisMitTabellenDifferenz } from "@/lib/foundation/battle-arena/ergebnis-tabellen-differenz-huelle";
import { WERTUNGS_MODUS_MARKE, type WertungsModus } from "@/lib/resolve/wertungs-modus";

/**
 * ARENA-OVERLAYS (07.12., docs/design/arena-overlays-live-07-12.md): die vier Blaetter des Arena-HUD (Spieltag, Tabelle, Leistung,
 * Verlauf) mit echtem Live-Inhalt in allen 20 Disziplinen und allen Formaten. Eigene Datei, damit das HUD selbst
 * (ArenaHudErlebnis.tsx) nur die Aufrufe traegt. Reine Anzeige.
 *
 *  - SPIELTAG: alle Spiele dieses Spieltags in dieser Disziplin, Vierergruppen als Gruppe (vier Teams, Live-Platz 1 bis 4), die
 *    anderen Spiele proportional zur eigenen Spieluhr (arena-overlay-live.ts), am Ende exakt das gebuchte Ergebnis. Hauptzahl in
 *    der Einheit des Wertungsmodus (Team-Score: Summe, Solo: Duellbilanz), die Tabellen-Differenz klein daneben.
 *  - TABELLE: Live-Tabelle der Liga mit Pfeilen gegen die Tabelle vor dem Spieltag; Gleichstand wie die Saisontabelle.
 *  - LEISTUNG: bleibt vorerst im HUD selbst (Ausbau je Disziplin folgt, Branch claude/arena-overlays-leistung-wip-07-12).
 *  - VERLAUF: das Protokoll des Motors.
 */

// ---------- kleine Bausteine ----------
function Wappen({ teamId, kurz }: { teamId: string; kurz: string }) {
  const url = getStaticTeamLogoUrl(teamId);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img className="wap" src={url} alt="" /> : <span className="wap leerw">{kurz.slice(0, 3)}</span>;
}

function zahl(v: number): string {
  return Number.isInteger(v) ? String(v) : de1(v);
}

function modusWort(m: WertungsModus | null | undefined): string | null {
  return m ? (m === "solo" ? "Duelle" : WERTUNGS_MODUS_MARKE.team) : null;
}

type Sortierung = { spalte: string; richtung: 1 | -1 };
function sortKopf(spalten: Array<[string, string, boolean]>, s: Sortierung, setS: (x: Sortierung) => void) {
  return spalten.map(([k, kopf, rechts]) => (
    <span
      key={k}
      className={`${rechts ? "r " : ""}${s.spalte === k ? "so" : ""}`}
      data-so={k}
      onClick={() => setS(s.spalte === k ? { spalte: k, richtung: (s.richtung * -1) as 1 | -1 } : { spalte: k, richtung: k === "name" || k === "team" || k === "platz" || k === "rang" ? 1 : -1 })}
    >
      {kopf}
      {s.spalte === k ? (s.richtung < 0 ? " ▼" : " ▲") : ""}
    </span>
  ));
}

function vergleiche(a: number | string, b: number | string): number {
  if (typeof a === "number" && typeof b === "number") return a === b ? 0 : a < b ? -1 : 1;
  return String(a).localeCompare(String(b), "de");
}

// ================================================================== SPIELTAG ==================================================================

export function BlattSpieltagLive({
  kontext,
  spieltag,
  teamsById,
  disc,
  discName,
  massMarke,
  modus,
  eigenesErgebnis,
  e1,
  done,
  p,
  eigeneZeile,
  liveTabelle,
  heimTeamId,
  gastTeamId,
}: {
  kontext: ArenaHudKontext | null;
  spieltag: LiveSpieltag | null;
  teamsById: Map<string, GameState["teams"][number]>;
  disc: string;
  discName: string;
  massMarke: string;
  modus: WertungsModus | null;
  /** Eigenes Spiel: Seitenstand [heim, gast] des Motors in der Einheit des Modus. */
  eigenesErgebnis: [number, number] | null;
  e1: [number, number] | null;
  done: boolean;
  p: number;
  eigeneZeile: LiveZeile | null;
  liveTabelle: LiveZeile[];
  heimTeamId: string;
  gastTeamId: string;
}) {
  if (!kontext || !spieltag) return <div className="leer">Für dieses Spiel liegt keine Spieltagsübersicht vor.</div>;
  const name = (id: string) => teamsById.get(id)?.name ?? id;
  const kurz = (id: string) => teamsById.get(id)?.shortCode ?? "";
  const eigenePaarung = kontext.paarungen.find((pa) => pa.eigenes) ?? null;
  const heimSicht = !eigenePaarung || eigenePaarung.heimTeamId === heimTeamId;
  const eigeneGruppe = spieltag.gruppen?.find((g) => g.eigenes) ?? null;
  const eigenerPlatz = eigeneGruppe?.reihe.find((t) => t.teamId === heimTeamId)?.platz ?? null;
  const ohneZwischenstand = eigeneGruppe ? eigenerPlatz == null : !eigenesErgebnis || (!done && eigenesErgebnis[0] === 0 && eigenesErgebnis[1] === 0);
  const gegnerZeile = !eigeneGruppe ? liveTabelle.find((z) => z.teamId === (eigeneZeile?.teamId === heimTeamId ? gastTeamId : heimTeamId)) : null;
  const davor = kontext.davor;
  const davorAnzeige = davor
    ? (() => {
        const seiten = davor.seiten ? (heimSicht ? davor.seiten : ([davor.seiten[1], davor.seiten[0]] as [number, number])) : null;
        const erg = davor.ergebnis ? (heimSicht ? davor.ergebnis : ([davor.ergebnis[1], davor.ergebnis[0]] as [number, number])) : null;
        const v = typeof davor.verhaeltnis === "number" ? (heimSicht ? davor.verhaeltnis : -davor.verhaeltnis) : null;
        const t = ergebnisMitTabellenDifferenz({ disciplineId: davor.disciplineId ?? "", seiten, verhaeltnis: v, wertungsModus: davor.wertungsModus ?? null });
        return { haupt: t.roh.nativ ?? (erg ? `${erg[0]} : ${erg[1]}` : "– : –"), klein: t.text ? `Tabelle ${t.text}` : null, titel: t.titel, modus: modusWort(davor.wertungsModus) };
      })()
    : null;
  return (
    <div className="ohe-sp" data-testid="arena-overlay-spieltag">
      <div className="ohe-sp-l">
        <h4>
          {kontext.ligaName ?? "Liga"} · Spieltag {kontext.matchdayNummer ?? ""} <small>{discName} · {massMarke}</small>
        </h4>
        {spieltag.gruppen ? (
          <div className="ohe-gruppen" data-testid="arena-overlay-gruppen">
            {spieltag.gruppen.map((g, i) => (
              <GruppenKarte key={g.podId} g={g} nr={i + 1} name={name} kurz={kurz} eigenesTeam={heimTeamId} />
            ))}
          </div>
        ) : (
          <div className="ohe-duelle">
            {spieltag.duelle.map((d) => (
              <DuellZeile key={`${d.heimTeamId}-${d.gastTeamId}`} d={d} name={name} kurz={kurz} disc={disc} eigenesErgebnis={eigenesErgebnis} e1={e1} heimTeamId={heimTeamId} modus={modus} />
            ))}
          </div>
        )}
      </div>
      <div className="ohe-sp-r">
        <h4>
          Dein Spieltag <small>{kontext.disziplinAnzahl} Disziplinen</small>
        </h4>
        {davor && davorAnzeige ? (
          <div className="z ohe-tag" title={davorAnzeige.titel}>
            <span>
              <b>{davor.name}</b>
              <br />
              <small className="leise">Disziplin 1 · beendet{davorAnzeige.modus ? ` · ${davorAnzeige.modus}` : ""}</small>
            </span>
            <span className="r">
              <b className="t gross">{davorAnzeige.haupt}</b>
              {davorAnzeige.klein ? <small className="ohe-klein">{davorAnzeige.klein}</small> : null}
            </span>
          </div>
        ) : null}
        <div className="z ich ohe-tag">
          <span>
            <b>{discName}</b>
            <br />
            <small className="leise">
              {eigeneGruppe ? "Vierergruppe" : massMarke} · {done ? "beendet" : p > 0 ? "läuft" : "vor dem Start"}
            </small>
          </span>
          <span className="r">
            {eigeneGruppe ? (
              <b className="t gross">{eigenerPlatz != null ? `${eigenerPlatz}. von ${eigeneGruppe.reihe.length}` : "–"}</b>
            ) : (
              <>
                <b className="t gross">{eigenesErgebnis ? `${zahl(eigenesErgebnis[0])} : ${zahl(eigenesErgebnis[1])}` : "– : –"}</b>
                {e1 ? <small className="ohe-klein">Tabelle {e1[0]} : {e1[1]}</small> : null}
              </>
            )}
          </span>
        </div>
        {kontext.danachName ? (
          <div className="z ohe-tag">
            <span>
              <b>{kontext.danachName}</b>
              <br />
              <small className="leise">danach · Start nach dieser Disziplin</small>
            </span>
            <span className="r">
              <b className="t gross">– : –</b>
            </span>
          </div>
        ) : null}
        <h4 style={{ marginTop: "1em" }}>Was auf dem Spiel steht</h4>
        <div className="satz" data-testid="arena-overlay-auf-dem-spiel">
          {kontext.bereitsGewertet ? (
            <>Diese Disziplin ist schon gewertet; die Tabelle zeigt den gebuchten Stand.</>
          ) : ohneZwischenstand || !eigeneZeile ? (
            <>
              Noch kein Zwischenstand im eigenen Spiel{eigeneGruppe ? " (die Gruppe ist noch nicht gestartet)" : " (vor der ersten Wertung)"}: die Live-Tabelle rechnet es erst ab
              dann mit.{eigeneZeile ? <> Stand jetzt: <b>{eigeneZeile.platz}. Platz</b> (vor dem Spieltag {eigeneZeile.rang}.).</> : null}
            </>
          ) : (
            <>
              Mit dem Stand jetzt: <b>{eigeneZeile.platz}. Platz</b> in der Live-Tabelle (vorher {eigeneZeile.rang}.
              {eigeneZeile.plus ? `, +${eigeneZeile.plus} Pkt` : ""}).
              {eigeneGruppe && eigenerPlatz != null ? ` In der Gruppe Platz ${eigenerPlatz}.` : ""}
              {gegnerZeile ? ` ${name(gegnerZeile.teamId)} steht dann auf Platz ${gegnerZeile.platz}.` : ""}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function statusText(status: LiveDuell["status"], anteil: number): ReactNode {
  if (status === "dieses") return <span className="live">dieses Spiel</span>;
  if (status === "fertig") return <span className="null">beendet</span>;
  if (status === "laeuft") return <span className="acht">läuft · {Math.round(anteil * 100)} %</span>;
  return <span className="null">offen</span>;
}

function DuellZeile({
  d,
  name,
  kurz,
  disc,
  eigenesErgebnis,
  e1,
  heimTeamId,
  modus,
}: {
  d: LiveDuell;
  name: (id: string) => string;
  kurz: (id: string) => string;
  disc: string;
  eigenesErgebnis: [number, number] | null;
  e1: [number, number] | null;
  heimTeamId: string;
  modus: WertungsModus | null;
}) {
  const pa = d.paarung;
  let haupt = "– : –";
  let klein: string | null = null;
  let titel: string | undefined;
  if (d.eigenes) {
    const z = eigenesErgebnis ? (pa.heimTeamId === heimTeamId ? eigenesErgebnis : ([eigenesErgebnis[1], eigenesErgebnis[0]] as [number, number])) : null;
    const s = d.status === "fertig" && pa.seiten ? pa.seiten : z;
    if (s) haupt = `${zahl(s[0])} : ${zahl(s[1])}`;
    const e = e1 ? (pa.heimTeamId === heimTeamId ? e1 : [e1[1], e1[0]]) : null;
    if (e) klein = `Tabelle ${e[0]} : ${e[1]}`;
  } else if (d.stand) {
    haupt = `${zahl(d.stand[0])} : ${zahl(d.stand[1])}`;
    if (d.status === "fertig") {
      const t = ergebnisMitTabellenDifferenz({ disciplineId: disc, seiten: pa.seiten ?? null, verhaeltnis: pa.verhaeltnis ?? null, wertungsModus: pa.wertungsModus ?? modus });
      klein = t.text ? `Tabelle ${t.text}` : pa.ergebnis && pa.seiten ? `Tabelle ${pa.ergebnis[0]} : ${pa.ergebnis[1]}` : null;
      titel = t.titel;
    } else klein = "Zwischenstand";
  }
  const vorn = d.stand ? (d.stand[0] > d.stand[1] ? 0 : d.stand[1] > d.stand[0] ? 1 : null) : null;
  return (
    <div className={`z ohe-du ${d.eigenes ? "ich" : ""}`} title={titel} data-status={d.status}>
      <span><Wappen teamId={pa.heimTeamId} kurz={kurz(pa.heimTeamId)} /></span>
      <span className={vorn === 0 ? "ohe-vorn" : ""}><b>{name(pa.heimTeamId)}</b></span>
      <span className="c">
        <b className="t gross">{haupt}</b>
        {klein ? <small className="ohe-klein">{klein}</small> : null}
      </span>
      <span className={`r ${vorn === 1 ? "ohe-vorn" : ""}`}><b>{name(pa.gastTeamId)}</b></span>
      <span><Wappen teamId={pa.gastTeamId} kurz={kurz(pa.gastTeamId)} /></span>
      <span className="r">{statusText(d.status, d.anteil)}</span>
      <i className="ohe-bar" style={{ width: `${Math.round(d.anteil * 100)}%` }} />
    </div>
  );
}

function GruppenKarte({ g, nr, name, kurz, eigenesTeam }: { g: LiveGruppe; nr: number; name: (id: string) => string; kurz: (id: string) => string; eigenesTeam: string }) {
  return (
    <div className={`ohe-gk ${g.eigenes ? "ich" : ""}`} data-status={g.status}>
      <div className="ohe-gk-k">
        <b>Gruppe {nr}</b>
        <span className="x" />
        {statusText(g.status, g.anteil)}
      </div>
      {g.reihe.map((t) => (
        <div key={t.teamId} className={`z ohe-gz ${t.teamId === eigenesTeam ? "ich" : ""}`}>
          <span className="r t"><b>{t.platz != null ? `${t.platz}.` : "–"}</b></span>
          <span><Wappen teamId={t.teamId} kurz={kurz(t.teamId)} /><b>{name(t.teamId)}</b></span>
          <span className="r t leise">{t.anzeige ?? ""}</span>
          <span className={`r t ${t.punkte === 2 ? "plus" : t.punkte === 1 ? "acht" : "null"}`}>{t.punkte != null ? `+${t.punkte}` : "·"}</span>
        </div>
      ))}
      {g.status !== "fertig" ? <i className="ohe-bar" style={{ width: `${Math.round(g.anteil * 100)}%` }} /> : null}
    </div>
  );
}

// ================================================================== TABELLE ==================================================================

export function BlattTabelleLive({ liveTabelle, ownTeamId, ligaName, bereitsGewertet }: { liveTabelle: LiveZeile[]; ownTeamId: string | null; ligaName: string | null; bereitsGewertet: boolean }) {
  const [s, setS] = useState<Sortierung>({ spalte: "platz", richtung: 1 });
  if (!liveTabelle.length) return <div className="leer">Keine Tabelle für diese Liga.</div>;
  const wert = (z: LiveZeile, k: string): number | string =>
    k === "platz" ? z.platz : k === "dif" ? z.rang - z.platz : k === "team" ? z.name : k === "vorher" ? z.punkte : k === "plus" ? z.plus : z.jetzt;
  const sortiert = [...liveTabelle].sort((a, b) => vergleiche(wert(a, s.spalte), wert(b, s.spalte)) * s.richtung || a.platz - b.platz);
  const h = Math.ceil(sortiert.length / 2);
  const sp = "2em 2.6em minmax(0,1fr) 4.2em 3.6em 4.4em";
  const kopf = (
    <div className="z k" style={{ ["--sp" as string]: sp }}>
      {sortKopf(
        [
          ["platz", "Pl.", true],
          ["dif", "live", false],
          ["team", "Team", false],
          ["vorher", "vorher", true],
          ["plus", "jetzt", true],
          ["jetzt", "Punkte", true],
        ],
        s,
        setS,
      )}
    </div>
  );
  const zeile = (x: LiveZeile) => {
    const dif = x.rang - x.platz;
    return (
      <div key={x.teamId} className={`z ${x.teamId === ownTeamId ? "ich" : ""}`} style={{ ["--sp" as string]: sp }} data-status={x.status ?? ""}>
        <span className="r"><b className="t">{x.platz}.</b></span>
        <span className={`t ${dif > 0 ? "plus" : dif < 0 ? "minus" : "null"}`}>{dif > 0 ? `▲${dif}` : dif < 0 ? `▼${-dif}` : "–"}</span>
        <span><Wappen teamId={x.teamId} kurz={x.kurz} />{x.name}</span>
        <span className="r t">{x.punkte}</span>
        <span className={`r t ${x.status === "offen" || x.status == null ? "null" : x.plus === 2 ? "plus" : x.plus === 1 ? "acht" : "null"}`} title={x.status === "laeuft" || x.status === "dieses" ? "Zwischenstand: Punkte, wenn es jetzt endete" : undefined}>
          {bereitsGewertet ? "" : x.status === "offen" || x.status == null ? "offen" : `+${x.plus}${x.status === "laeuft" || x.status === "dieses" ? "…" : ""}`}
        </span>
        <span className="r"><b className="t gross">{x.jetzt}</b></span>
      </div>
    );
  };
  return (
    <div data-testid="arena-overlay-tabelle">
      <h4>
        Live-Tabelle {ligaName ?? ""}{" "}
        <small>{bereitsGewertet ? "diese Disziplin ist schon gewertet" : "Stand, wenn alle Spiele so endeten wie jetzt · „…“ = Zwischenstand · offen = noch kein Stand"}</small>
      </h4>
      <div className="zwei">
        <div>
          {kopf}
          {sortiert.slice(0, h).map(zeile)}
        </div>
        <div>
          {kopf}
          {sortiert.slice(h).map(zeile)}
        </div>
      </div>
    </div>
  );
}

// ================================================================== VERLAUF ==================================================================

export function BlattVerlaufLive({ wurzel }: { wurzel: HTMLElement }) {
  const [zeilen, setZeilen] = useState<string[]>([]);
  useEffect(() => {
    const lies = () => {
      const quelle = wurzel.querySelector("#protokoll") ?? wurzel.querySelector("#feed") ?? wurzel.querySelector("#mdffaTicker");
      const z = quelle ? Array.from(quelle.children).map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim()).filter(Boolean) : [];
      setZeilen(z.slice(-200).reverse());
    };
    lies();
    const uhr = window.setInterval(lies, 1000);
    return () => window.clearInterval(uhr);
  }, [wurzel]);
  if (!zeilen.length) return <div className="leer">Noch nichts passiert.</div>;
  return (
    <div className="verlauf" data-testid="arena-overlay-verlauf">
      {zeilen.map((z, i) => (
        <div key={i} className="vz">
          {z}
        </div>
      ))}
    </div>
  );
}

/** Text des Gruppenwerts (Zielzeit bzw. Punkte) wie Spieltagswertung und Saisonstand. */
export function gruppenWertAnzeige(disc: string): (teamWert: number | null) => string | null {
  return (w) => gruppenWertText(disc, w);
}
