"use client";

import { formatPunkte } from "@/lib/standings/punkte-format";
import { Fragment, useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";

import "./arena-overlay-blaetter.css";
import { KampfRolleZelle } from "./ArenaHudKampf";

import { getClassColorToken } from "@/app/foundation/classVisuals";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { gruppenWertText } from "@/lib/foundation/ergebnis-anzeige";
import { de1, spanneText, vorzeichen1 } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { kampfRolleSortWert } from "@/lib/foundation/battle-arena/arena-hud-kampf";
import type { ArenaHudKontext } from "@/lib/foundation/battle-arena/arena-hud-kontext";
import type { LiveDuell, LiveGruppe, LiveSpieltag, LiveZeile } from "@/lib/foundation/battle-arena/arena-overlay-live";
import { ergebnisMitTabellenDifferenz } from "@/lib/foundation/battle-arena/ergebnis-tabellen-differenz-huelle";
import { ppAusBahnPodWert, resolveBahnPodSpielerPpReferenz } from "@/lib/resolve/bahn-pod-resolve";
import { takeshiKursAnkerVariante } from "@/lib/resolve/takeshi-kurs";
import { WERTUNGS_MODUS_MARKE, type WertungsModus } from "@/lib/resolve/wertungs-modus";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { SpielerLink } from "@/components/foundation/broadcast";
import "@/app/foundation/battle-arena/arena-links.css";

/**
 * ARENA-OVERLAYS (07.12., docs/design/arena-overlays-live-07-12.md): die vier Blaetter des Arena-HUD (Spieltag, Tabelle, Leistung,
 * Verlauf) mit echtem Live-Inhalt in allen 20 Disziplinen und allen Formaten. Eigene Datei, damit das HUD selbst
 * (ArenaHudErlebnis.tsx) nur die Aufrufe traegt. Reine Anzeige.
 *
 *  - SPIELTAG: alle Spiele dieses Spieltags in dieser Disziplin, Vierergruppen als Gruppe (vier Teams, Live-Platz 1 bis 4), die
 *    anderen Spiele proportional zur eigenen Spieluhr (arena-overlay-live.ts), am Ende exakt das gebuchte Ergebnis. Hauptzahl in
 *    der Einheit des Wertungsmodus (Team-Score: Summe, Solo: Duellbilanz), die Tabellen-Differenz klein daneben.
 *  - TABELLE: Live-Tabelle der Liga mit Pfeilen gegen die Tabelle vor dem Spieltag; Gleichstand wie die Saisontabelle.
 *  - LEISTUNG: alle Spieler beider Teams bzw. aller Teams der Gruppe: Impact/PP, Abweichung, dazu die Wertungstabelle der Disziplin
 *    aus dem Motor (Lesesonde `__arena.hudErlebnisTabelle`, dieselbe Quelle wie die Wertungstabelle und die HUD-Karten).
 *  - VERLAUF: das Protokoll des Motors.
 */

// ---------- kleine Bausteine ----------
const KLASSE_HEX: Record<string, string> = { red: "#ff8b86", green: "#a8e7aa", blue: "#a9ccff", yellow: "#ffd987" };
const GRUPPEN_FARBE = ["#F2A03D", "#45B0C9", "#b48cff", "#7fd08a"];

function klasseFarbe(player: Player | undefined): string | undefined {
  const t = getClassColorToken(player?.className ?? null);
  return t ? KLASSE_HEX[t] : undefined;
}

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
      onClick={() => setS(s.spalte === k ? { spalte: k, richtung: (s.richtung * -1) as 1 | -1 } : { spalte: k, richtung: k === "name" || k === "team" || k === "platz" || k === "rang" || k === "rolle" ? 1 : -1 })}
    >
      {kopf}
      {s.spalte === k ? (s.richtung < 0 ? " ▼" : " ▲") : ""}
    </span>
  ));
}

/** Zellentext des Motors als Sortierwert: Zahl (auch „1:23,4“, „12 %“, „3/5“), sonst Text. */
export function sortWertAusText(t: string | null | undefined): number | string {
  if (t == null || t === "—" || t === "") return Number.NEGATIVE_INFINITY;
  const zeit = /^(\d+):(\d{1,2}(?:[.,]\d+)?)/.exec(t);
  if (zeit) return -(Number(zeit[1]) * 60 + Number(zeit[2]!.replace(",", ".")));
  const bruch = /^(\d+)\/(\d+)/.exec(t);
  if (bruch) return Number(bruch[1]);
  const rang = /^Rang (\d+)/.exec(t);
  if (rang) return -Number(rang[1]);
  const n = Number(t.replace(/[^\d,.\-−+]/g, "").replace("−", "-").replace(",", "."));
  return Number.isFinite(n) && /\d/.test(t) ? n : t;
}

export function vergleiche(a: number | string, b: number | string): number {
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
              {eigeneGruppe ? (eigeneGruppe.reihe.length > 4 ? "Große Staffel" : "Vierergruppe") : massMarke} · {done ? "beendet" : p > 0 ? "läuft" : "vor dem Start"}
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
              {eigeneZeile.plus ? `, +${formatPunkte(eigeneZeile.plus)} Pkt` : ""}).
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
          ["plus", "heute", true],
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
        <span className="r t">{formatPunkte(x.punkte)}</span>
        <span className={`r t ${x.plus >= 2 ? "plus" : x.plus === 1 ? "acht" : "null"}`} title={x.status === "laeuft" || x.status === "dieses" ? "Zwischenstand: Punkte, wenn es jetzt endete" : undefined}>
          {!bereitsGewertet && x.plus === 0 && (x.status === "offen" || x.status == null) ? "offen" : `${x.plus > 0 ? "+" : ""}${formatPunkte(x.plus)}${!bereitsGewertet && (x.status === "laeuft" || x.status === "dieses") ? "…" : ""}`}
        </span>
        <span className="r"><b className="t gross">{formatPunkte(x.jetzt)}</b></span>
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

// ================================================================== LEISTUNG ==================================================================

/** Ein Spieler im Leistungsblatt (aus dem HUD-Modell). */
export type LeistungSpieler = {
  key: string;
  n: string;
  seite: 0 | 1;
  playerId: string | null;
  portrait: string | null;
  impact: number;
  erwartung: number;
  erwartungSpanne: [number, number] | null;
  delta: number;
  nebel: { von: number; bis: number; mitte: number; exakt: boolean } | null;
  zustand: string;
  zustandText: string | null;
  gebucht: boolean;
};

export type MotorTabelle = {
  namen: string;
  /** `immer`: die Spalte steht auch dann da, wenn noch keine Zeile einen Wert hat (Support im Profil Kampf: Zellen „–“). */
  spalten: Array<{ id: string; kopf: string; titel: string | null; immer?: boolean }>;
  zeilen: Array<{ n: string; seite: number; raus: boolean; zellen: Array<string | null>; wert?: number }>;
  /** Erklaerung unter der Tabelle (Profil Kampf: was „Support“ heisst). */
  fuss?: string;
};

/**
 * DETAILS JE SPIELER (O11, 13.12.): Lesesonde `__arena.hudDetails` des Motors. Mutatoren des Spieltags, je Duell-Spieler die
 * Aufschluesselung der Eignung (Summe = die Zahl, mit der die Einheit antritt) und beim Basketball die Skillkarte.
 */
export type MotorDetails = {
  disc: string;
  mutatoren: Array<{ name: string; neg: boolean }>;
  spieler: Array<{
    n: string;
    seite: number;
    eig: number;
    teile: Array<{ k: string; v: number; t: string; i?: boolean }>;
    mut: string[];
    skills: {
      fit: string;
      text: string;
      rolle: string;
      skills: Array<{ k: string; label: string; wert: number; band: number; herkunft: string }>;
    } | null;
  }>;
};

type Fenster = { __arena?: { hudErlebnisTabelle?: () => MotorTabelle | null; hudDetails?: () => MotorDetails | null } };

/** Lesesonde der Details, alle 1000 ms, solange das Blatt offen ist (die Zahlen sind nach dem Bau fest). */
export function useMotorDetails(): MotorDetails | null {
  const [d, setD] = useState<MotorDetails | null>(null);
  useEffect(() => {
    let sig = "";
    const lies = () => {
      const f = (window as unknown as Fenster).__arena?.hudDetails;
      let neu: MotorDetails | null = null;
      try {
        neu = f ? f() : null;
      } catch {
        neu = null;
      }
      const t = JSON.stringify(neu);
      if (t !== sig) {
        sig = t;
        setD(neu);
      }
    };
    lies();
    const uhr = window.setInterval(lies, 1000);
    return () => window.clearInterval(uhr);
  }, []);
  return d;
}

/** Mutator-Chips des Spieltags (Mutator = Form, keine Punkte); leuchtet ein Chip, tragen Spieler beider Seiten den Trait. */
export function LeistungMutatorChips({ details }: { details: MotorDetails | null }) {
  if (!details || details.mutatoren.length === 0) return null;
  return (
    <span className="ohe-mut" data-testid="arena-leistung-mutatoren" title="Mutatoren dieses Spieltags: wer den Wesenszug trägt, tritt in dieser Disziplin mit besserer Form an (kein Score, keine PP).">
      <small>Mutatoren</small>
      {details.mutatoren.map((m) => {
        const treffer = details.spieler.filter((x) => x.mut.some((t) => t.toLowerCase() === m.name.toLowerCase())).length;
        return (
          <span key={m.name} className={`ohe-mc ${m.neg ? "neg" : "pos"}${treffer ? " hit" : ""}`}>
            +{traitAnzeige(m.name)}
            {treffer ? <b className="t">{treffer}</b> : null}
          </span>
        );
      })}
    </span>
  );
}

/** Aufklappzeile eines Spielers: Aufschluesselung der Eignung, Mutator-Treffer und (Basketball) die Skillkarte. */
function SpielerDetail({ d: roh, spalte }: { d: MotorDetails["spieler"][number]; spalte: number }) {
  // Die Spalte „Eign.“ nennt die rohe Eignung der Disziplin. Die Engine startet mit der Kader-Eignung, die die App nach Form, Moral und
  // Verletzung in die Simulation gibt; der Unterschied steht als eigene Zeile, damit die erste Zeile der Spalte entspricht und die Summe
  // weiter genau die Zahl ist, mit der die Einheit antritt.
  const d = (() => {
    const kader = roh.teile[0];
    if (!kader || Math.abs(kader.v - spalte) < 0.05) return roh;
    return {
      ...roh,
      teile: [
        { k: "Basis-Eignung", v: spalte, t: "Rohe Eignung der Disziplin, dieselbe Zahl wie in der Spalte Eign." },
        { k: "Form, Moral, Verletzung", v: kader.v - spalte, t: "Wie die App Form, Moral und Verletzung auf die Eignung legt, bevor die Simulation startet (Eignung im Kader " + de1(kader.v) + ")." },
        ...roh.teile.slice(1),
      ],
    };
  })();
  return (
    <div className="ohe-det" data-testid="arena-leistung-detail">
      <div className="ohe-det-a">
        <h5>Aufschlüsselung der Eignung</h5>
        {d.teile.filter((t) => !t.i).map((t, i) => (
          <div key={t.k} className={`r${i === 0 ? " basis" : t.v > 0.04 ? " plus" : t.v < -0.04 ? " minus" : ""}`} title={t.t}>
            <span>{t.k}</span>
            <b className="t">{i === 0 ? de1(t.v) : vorzeichen1(t.v)}</b>
          </div>
        ))}
        <div className="r summe">
          <span>Eignung</span>
          <b className="t">{de1(d.eig)}</b>
        </div>
        {d.teile.filter((t) => t.i).map((t) => (
          <div key={t.k} className="r info" title={t.t}>
            <span>{t.k} (auf die Attribute)</span>
            <b className="t">{vorzeichen1(t.v)}</b>
          </div>
        ))}
        {d.mut.length ? (
          <p className="mut">
            Mutator-Treffer: {d.mut.map((m) => `+${traitAnzeige(m)}`).join(", ")}
          </p>
        ) : null}
      </div>
      {d.skills ? (
        <div className="ohe-det-s">
          <h5>Skillkarte</h5>
          <p>
            <b>Bester Fit: {d.skills.fit}.</b> {d.skills.text}
          </p>
          <p className="leise">{d.skills.rolle}</p>
          {d.skills.skills.map((sk) => (
            <div key={sk.k} className="sz" title={`${sk.label} ${sk.wert} aus: ${sk.herkunft}`}>
              <span>{sk.label}</span>
              <i>
                <u style={{ width: `${sk.wert}%`, background: `hsl(${Math.round(((sk.band - 1) / 7) * 200)},62%,52%)` }} />
              </i>
              <b className="t">{sk.wert}</b>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Die Wertungstabelle des Motors (Lesesonde), alle 500 ms neu, solange das Blatt offen ist. */
export function useMotorTabelle(): MotorTabelle | null {
  const [t, setT] = useState<MotorTabelle | null>(null);
  useEffect(() => {
    let sig = "";
    const lies = () => {
      const f = (window as unknown as Fenster).__arena?.hudErlebnisTabelle;
      let neu: MotorTabelle | null = null;
      try {
        neu = f ? f() : null;
      } catch {
        neu = null;
      }
      const s = JSON.stringify(neu);
      if (s !== sig) {
        sig = s;
        setT(neu);
      }
    };
    lies();
    const uhr = window.setInterval(lies, 500);
    return () => window.clearInterval(uhr);
  }, []);
  return t;
}

/** Spalten, die das Blatt schon selbst fuehrt (Eignung, Impact) oder die nichts sagen, bleiben weg; hoechstens acht Kennzahlen. */
const OHNE_SPALTEN = new Set(["eig", "imp", "res"]);
export function kennzahlSpalten(t: MotorTabelle | null): Array<{ id: string; kopf: string; titel: string | null; i: number }> {
  if (!t) return [];
  return t.spalten
    .map((s, i) => ({ ...s, i }))
    .filter((s) => !OHNE_SPALTEN.has(s.id))
    .filter((s) => s.immer || t.zeilen.some((z) => z.zellen[s.i] != null && z.zellen[s.i] !== "—"))
    .slice(0, 8);
}

export function BlattLeistungLive(props: {
  disc: string;
  chassis: string;
  istPod: boolean;
  podArt: string | null;
  podTeams: Array<{ seite: number; name: string; platz: number | null; anzeige: string; pct?: number; farbe?: string }> | null;
  podPaarungen: Array<{ titel: string; text: string }> | null;
  spieler: LeistungSpieler[];
  fertig: boolean;
  done: boolean;
  teamName: (t: 0 | 1) => string;
  /** Team-Kuerzel je Seite (Spalte „Team“). */
  teamKurz: (t: 0 | 1) => string;
  gameState: GameState;
  playersById: Map<string, Player>;
  teamsById: Map<string, GameState["teams"][number]>;
  kontext: ArenaHudKontext | null;
  playerCount: number | null;
  gebuchtZeigen: boolean;
  ownTeamId: string | null;
  /** Profil Kampf: Rolle je Spieler (Schluessel `seite|name`, Wert = Kennung oder `null` = Rolle offen); `null`/fehlt = keine Spalte „Rolle“. */
  kampfRollen?: Map<string, string | null> | null;
}) {
  const tabelle = useMotorTabelle();
  const details = useMotorDetails();
  if (props.istPod) return <LeistungGruppe {...props} tabelle={tabelle} details={details} />;
  return <LeistungDuell {...props} tabelle={tabelle} details={details} />;
}

function LeistungDuell({
  spieler,
  tabelle,
  details,
  fertig,
  teamName,
  teamKurz,
  playersById,
  chassis,
  kampfRollen,
}: {
  spieler: LeistungSpieler[];
  tabelle: MotorTabelle | null;
  details: MotorDetails | null;
  fertig: boolean;
  teamName: (t: 0 | 1) => string;
  teamKurz: (t: 0 | 1) => string;
  playersById: Map<string, Player>;
  chassis: string;
  kampfRollen?: Map<string, string | null> | null;
}) {
  const [s, setS] = useState<Sortierung>({ spalte: "imp", richtung: -1 });
  const [offen, setOffen] = useState<string | null>(null);
  const kz = useMemo(() => kennzahlSpalten(tabelle), [tabelle]);
  const motorZeile = (seite: number, n: string) => tabelle?.zeilen.find((z) => z.seite === seite && z.n === n) ?? null;
  // Ohne Spielerkarten (Battlefield-Duell): nur die Wertungstabelle des Motors.
  const zeilen = spieler.length
    ? spieler.map((x) => ({ key: x.key, n: x.n, seite: x.seite as number, x, m: motorZeile(x.seite, x.n) }))
    : (tabelle?.zeilen ?? []).filter((z) => z.seite === 0 || z.seite === 1).map((z) => ({ key: `${z.seite}|${z.n}`, n: z.n, seite: z.seite, x: null as LeistungSpieler | null, m: z }));
  if (!zeilen.length) return <div className="leer">In diesem Spiel gibt es (noch) keine Spielerwerte.</div>;
  const rangNachImpact = [...zeilen].filter((z) => z.x).sort((a, b) => b.x!.impact - a.x!.impact);
  const wert = (z: (typeof zeilen)[number], k: string): number | string => {
    if (k === "rang") return z.x ? rangNachImpact.indexOf(z) : 99;
    if (k === "name") return z.n;
    if (k === "team") return z.seite;
    if (k === "rolle") return kampfRolleSortWert(kampfRollen?.get(z.key));
    if (k === "eig") return z.x?.nebel ? z.x.nebel.mitte : -1;
    if (k === "erw") return z.x?.erwartung ?? -1;
    if (k === "imp") return z.x?.impact ?? -1;
    if (k === "dif") return z.x?.delta ?? -1;
    const sp = kz.find((c) => c.id === k);
    return sp ? sortWertAusText(z.m?.zellen[sp.i]) : 0;
  };
  const sortiert = [...zeilen].sort((a, b) => vergleiche(wert(a, s.spalte), wert(b, s.spalte)) * s.richtung || a.n.localeCompare(b.n, "de"));
  const mitImpact = spieler.length > 0;
  const kopf: Array<[string, string, boolean]> = [
    ["rang", "#", true],
    ["name", tabelle?.namen ?? "Spieler", false],
    ["team", "Team", false],
    ...(kampfRollen ? ([["rolle", "Rolle", false]] as Array<[string, string, boolean]>) : []),
    ...(mitImpact
      ? ([
          ["eig", "Eign.", true],
          ["erw", "Erwart.", true],
          ["imp", fertig ? "PP" : "Impact", true],
          ["dif", fertig ? "± Erwartung" : "± Kurs", false],
        ] as Array<[string, string, boolean]>)
      : []),
    ...kz.map((c) => [c.id, c.kopf, true] as [string, string, boolean]),
  ];
  const breiten = [
    "calc(1.8*var(--r))",
    "minmax(calc(9*var(--r)),1.6fr)",
    "calc(3.4*var(--r))",
    ...(kampfRollen ? ["calc(6.6*var(--r))"] : []),
    ...(mitImpact ? ["calc(3.8*var(--r))", "calc(4.4*var(--r))", "calc(4.4*var(--r))", "calc(7*var(--r))"] : []),
    ...kz.map(() => "minmax(calc(3.4*var(--r)),1fr)"),
  ];
  const sp = breiten.join(" ");
  const summe = (t: 0 | 1) => {
    const l = spieler.filter((x) => x.seite === t);
    return { imp: l.reduce((a, x) => a + x.impact, 0), erw: l.reduce((a, x) => a + x.erwartung, 0) };
  };
  return (
    <div className="ohe-lei" data-testid="arena-overlay-leistung" data-art="duell">
      <div className="ohe-lei-k">
        {([0, 1] as const).map((t) => {
          const su = summe(t);
          return (
            <span key={t} className={`ohe-chip ${t ? "g" : "h"}`}>
              <b>{teamName(t)}</b>
              {mitImpact ? (
                <>
                  {fertig ? "PP gebucht" : "Impact"} <b className="t">{de1(su.imp)}</b> · erwartet {de1(su.erw)} · <b className={`t ${su.imp >= su.erw ? "plus" : "minus"}`}>{vorzeichen1(su.imp - su.erw)}</b>
                </>
              ) : null}
            </span>
          );
        })}
        <LeistungMutatorChips details={details} />
        <span className="x" />
        <small>{chassis === "bahn" ? "Kennzahlen: Zeiten und Plätze" : chassis === "buehne" ? "Kennzahlen: Treffer, Punkte, Noten" : chassis === "feldspiel" ? "Kennzahlen: Tore, Assists, Würfe" : "Kennzahlen: Schaden, K.o."} · aus der Wertungstabelle des Spiels</small>
      </div>
      <div className="ohe-lei-t">
        <div className="z k" style={{ ["--sp" as string]: sp }}>{sortKopf(kopf, s, setS)}</div>
        {sortiert.map((z) => {
          const x = z.x;
          const player = x?.playerId ? playersById.get(x.playerId) : undefined;
          const grob = !!(x?.nebel && !x.nebel.exakt);
          const b = x ? Math.min(50, (Math.abs(x.delta) / 2.2) * 50) : 0;
          // Unter Scouting-Nebel (Eignung nur als Spanne) bleibt die Zeile zu: die Aufschlüsselung würde den wahren Wert verraten.
          const spalteEig = x?.nebel?.exakt ? x.nebel.mitte : null;
          const detail = spalteEig != null ? (details?.spieler.find((dd) => dd.seite === z.seite && dd.n === z.n) ?? null) : null;
          return (
            <Fragment key={z.key}>
            <div
              className={`z ${x && (x.zustand === "fire" || x.zustand === "kalt") ? x.zustand : ""} ${z.m?.raus ? "ohe-raus" : ""}${detail ? " ohe-klick" : ""}${offen === z.key ? " ohe-offen" : ""}`}
              style={{ ["--sp" as string]: sp }}
              {...(detail
                ? {
                    role: "button",
                    tabIndex: 0,
                    "aria-expanded": offen === z.key,
                    "data-testid": "arena-leistung-zeile",
                    title: "Klick: Aufschlüsselung der Eignung" + (detail.skills ? " und Skillkarte" : ""),
                    onClick: () => setOffen((o) => (o === z.key ? null : z.key)),
                    onKeyDown: (e: ReactKeyboardEvent) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setOffen((o) => (o === z.key ? null : z.key));
                      }
                    },
                  }
                : {})}
            >
              <span className="r t">{x ? rangNachImpact.indexOf(z) + 1 : "–"}</span>
              <span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {x?.portrait ? (
                  <SpielerLink id={x.playerId} als="span" className="ba-bildlink">
                    <img className="por" src={x.portrait} alt="" loading="lazy" />
                  </SpielerLink>
                ) : null}
                <b style={{ color: klasseFarbe(player) }} title={player?.className ?? undefined}><SpielerLink id={x?.playerId} als="span" className="ba-link">{z.n}</SpielerLink></b>
                {x?.zustandText ? <span className={x.zustand === "fire" ? "live feuer" : x.zustand === "kalt" ? "live kaltm" : `zu ${x.zustand}`}>{x.zustandText}</span> : null}
              </span>
              <span style={{ color: z.seite ? "var(--gast)" : "var(--heim)" }}>{teamKurz((z.seite ? 1 : 0) as 0 | 1)}</span>
              {kampfRollen ? <KampfRolleZelle roh={kampfRollen.get(z.key)} /> : null}
              {mitImpact && x ? (
                <>
                  <span className="r t">{x.nebel ? (grob ? `${x.nebel.von}–${x.nebel.bis}` : de1(x.nebel.mitte)) : "–"}</span>
                  <span className="r t">{grob && x.erwartungSpanne ? spanneText(x.erwartungSpanne) : de1(x.erwartung)}</span>
                  <span className="r"><b className="t gross">{de1(x.impact)}</b></span>
                  <span className="dvz">
                    <span className="dvb">
                      <i style={{ [x.delta >= 0 ? "left" : "right"]: "50%", width: `${b.toFixed(1)}%`, background: x.delta >= 0 ? "var(--gut)" : "var(--warn)" }} />
                    </span>
                    <b className={`t ${x.delta >= 0 ? "plus" : "minus"}`}>{grob ? "≈" : ""}{vorzeichen1(x.delta)}</b>
                  </span>
                </>
              ) : null}
              {kz.map((c) => (
                <span key={c.id} className={`r t ${z.m?.zellen[c.i] == null ? "leer" : ""}`} title={c.titel ?? undefined}>{z.m?.zellen[c.i] ?? "—"}</span>
              ))}
            </div>
            {detail && offen === z.key ? <SpielerDetail d={detail} spalte={spalteEig ?? detail.teile[0]!.v} /> : null}
            </Fragment>
          );
        })}
      </div>
      {tabelle?.fuss ? <p className="ohe-lei-fuss" data-testid="arena-leistung-fuss">{tabelle.fuss}</p> : null}
    </div>
  );
}

function LeistungGruppe({
  disc,
  podArt,
  podTeams,
  podPaarungen,
  tabelle,
  details,
  done,
  gameState,
  playersById,
  teamsById,
  kontext,
  playerCount,
  gebuchtZeigen,
  ownTeamId,
}: {
  ownTeamId: string | null;
  disc: string;
  podArt: string | null;
  podTeams: Array<{ seite: number; name: string; platz: number | null; anzeige: string; pct?: number; farbe?: string }> | null;
  podPaarungen: Array<{ titel: string; text: string }> | null;
  tabelle: MotorTabelle | null;
  details: MotorDetails | null;
  done: boolean;
  gameState: GameState;
  playersById: Map<string, Player>;
  teamsById: Map<string, GameState["teams"][number]>;
  kontext: ArenaHudKontext | null;
  playerCount: number | null;
  gebuchtZeigen: boolean;
}) {
  const [s, setS] = useState<Sortierung>({ spalte: "pp", richtung: -1 });
  // Seite des Motors -> Team (ueber den Vereinsnamen) -> Spieler (ueber den Namen im Kader dieses Teams).
  const teamJeSeite = useMemo(() => {
    const m = new Map<number, { teamId: string | null; name: string; kurz: string; farbe: string | undefined; platz: number | null; anzeige: string; pct?: number }>();
    for (const t of podTeams ?? []) {
      const team = [...teamsById.values()].find((x) => x.name === t.name) ?? null;
      m.set(t.seite, { teamId: team?.teamId ?? null, name: t.name, kurz: team?.shortCode ?? t.name.slice(0, 3).toUpperCase(), farbe: t.farbe ?? GRUPPEN_FARBE[t.seite], platz: t.platz, anzeige: t.anzeige, pct: t.pct });
    }
    return m;
  }, [podTeams, teamsById]);
  const spielerJeTeam = useMemo(() => {
    const m = new Map<string, Map<string, string>>();
    const ids = new Set([...teamJeSeite.values()].map((t) => t.teamId).filter(Boolean) as string[]);
    for (const r of gameState.rosters) {
      if (!ids.has(r.teamId)) continue;
      const p = playersById.get(r.playerId);
      if (!p) continue;
      const k = m.get(r.teamId) ?? new Map<string, string>();
      k.set(p.name, p.id);
      m.set(r.teamId, k);
    }
    return m;
  }, [gameState.rosters, playersById, teamJeSeite]);
  const istBahnPod = podArt === "bahn";
  const referenz = useMemo(() => {
    if (!istBahnPod) return null;
    const v = takeshiKursAnkerVariante(gameState, disc) as "kursAlt" | "kursLang" | null | undefined;
    return resolveBahnPodSpielerPpReferenz(disc, playerCount, v ?? undefined);
  }, [istBahnPod, gameState, disc, playerCount]);
  const kz = useMemo(() => kennzahlSpalten(tabelle), [tabelle]);
  const reihe = [...(podTeams ?? [])].sort((a, b) => (a.platz ?? 9) - (b.platz ?? 9));
  // Nur Zeilen, deren Name im Kader eines Gruppenteams steht (der Kampf-Motor haelt ausserhalb seines Pods andere Einheiten).
  const zeilen = (tabelle?.zeilen ?? [])
    .map((z) => {
      const team = teamJeSeite.get(z.seite) ?? null;
      const playerId = team?.teamId ? spielerJeTeam.get(team.teamId)?.get(z.n) ?? null : null;
      const gebucht = done && gebuchtZeigen && playerId ? kontext?.gebuchtePp[playerId] : undefined;
      const pp = typeof gebucht === "number" ? gebucht : istBahnPod && typeof z.wert === "number" && referenz ? ppAusBahnPodWert(z.wert, referenz) : null;
      return { z, team, playerId, pp, gebucht: typeof gebucht === "number" };
    })
    .filter((x) => x.team && x.playerId);
  const mittel = (() => {
    const l = zeilen.filter((x) => x.pp != null);
    return l.length ? l.reduce((a, x) => a + x.pp!, 0) / l.length : null;
  })();
  const rangNachPp = [...zeilen].filter((x) => x.pp != null).sort((a, b) => b.pp! - a.pp!);
  const wert = (x: (typeof zeilen)[number], k: string): number | string => {
    if (k === "rang" || k === "pp") return k === "rang" ? (x.pp != null ? rangNachPp.indexOf(x) : 99) : x.pp ?? -99;
    if (k === "dif") return x.pp != null && mittel != null ? x.pp - mittel : -99;
    if (k === "name") return x.z.n;
    if (k === "team") return x.team?.platz ?? 9;
    const sp = kz.find((c) => c.id === k);
    return sp ? sortWertAusText(x.z.zellen[sp.i]) : 0;
  };
  const mitPp = zeilen.some((x) => x.pp != null);
  // Ohne PP (Testspiel, noch nicht gebucht) ordnet die Liste nach der Leistung des Motors statt nach Namen.
  const leist = !mitPp && s.spalte === "pp" ? kz.find((c) => /^leist/i.test(c.kopf)) : undefined;
  const spalte = leist ? leist.id : s.spalte;
  const sortiert = [...zeilen].sort((a, b) => vergleiche(wert(a, spalte), wert(b, spalte)) * s.richtung || a.z.n.localeCompare(b.z.n, "de"));
  const kopf: Array<[string, string, boolean]> = [
    ["rang", "#", true],
    ["name", tabelle?.namen ?? "Spieler", false],
    ["team", "Team", false],
    ...(mitPp ? ([["pp", zeilen.every((x) => x.gebucht) && zeilen.length ? "PP" : "PP live", true], ["dif", "± Feldmittel", true]] as Array<[string, string, boolean]>) : []),
    ...kz.map((c) => [c.id, c.kopf, true] as [string, string, boolean]),
  ];
  const sp = ["calc(1.8*var(--r))", "minmax(calc(9*var(--r)),1.6fr)", "calc(3.4*var(--r))", ...(mitPp ? ["calc(5.6*var(--r))", "calc(7.4*var(--r))"] : []), ...kz.map(() => "minmax(calc(3.4*var(--r)),1fr)")].join(" ");
  return (
    <div className="ohe-lei" data-testid="arena-overlay-leistung" data-art="gruppe">
      <div className="ohe-lei-k">
        {reihe.map((t) => (
          <span key={t.seite} className="ohe-chip" style={{ ["--chip" as string]: t.farbe ?? GRUPPEN_FARBE[t.seite] } as CSSProperties}>
            <b className="t">{t.platz != null ? `${t.platz}.` : "–"}</b>
            <b>{t.name}</b>
            <span className="t">{t.anzeige}</span>
            {typeof t.pct === "number" ? <u className="ohe-pb"><s style={{ width: `${t.pct}%` }} /></u> : null}
          </span>
        ))}
        <LeistungMutatorChips details={details} />
        <span className="x" />
        <small>{reihe.length > 4 ? `Alle ${reihe.length} Teams` : "Vierergruppe · Platz 1 bis 4"} · {mitPp ? "PP live = Hochrechnung der Buchung, ± zum Mittel aller Läufer" : "Kennzahlen aus der Wertungstabelle des Spiels"}</small>
      </div>
      {zeilen.length ? (
        <div className="ohe-lei-t">
          <div className="z k" style={{ ["--sp" as string]: sp }}>{sortKopf(kopf, s, setS)}</div>
          {sortiert.map((x) => {
            const player = x.playerId ? playersById.get(x.playerId) : undefined;
            const d = x.pp != null && mittel != null ? x.pp - mittel : null;
            return (
              <div key={`${x.z.seite}|${x.z.n}`} className={`z ${x.team?.teamId && x.team.teamId === ownTeamId ? "ich" : ""} ${x.z.raus ? "ohe-raus" : ""}`} style={{ ["--sp" as string]: sp }}>
                <span className="r t">{x.pp != null ? rangNachPp.indexOf(x) + 1 : "–"}</span>
                <span><b style={{ color: klasseFarbe(player) }} title={player?.className ?? undefined}><SpielerLink id={x.playerId} als="span" className="ba-link">{x.z.n}</SpielerLink></b></span>
                <span style={{ color: x.team?.farbe }} title={x.team?.name}>{x.team?.kurz}</span>
                {mitPp ? (
                  <>
                    <span className="r"><b className="t gross">{x.pp != null ? de1(x.pp) : "–"}</b></span>
                    <span className={`r t ${d == null ? "null" : d >= 0 ? "plus" : "minus"}`}>{d != null ? vorzeichen1(d) : "–"}</span>
                  </>
                ) : null}
                {kz.map((c) => (
                  <span key={c.id} className="r t" title={c.titel ?? undefined}>{x.z.zellen[c.i] ?? "—"}</span>
                ))}
              </div>
            );
          })}
        </div>
      ) : !podPaarungen?.length ? (
        <div className="leer">Die Spielerwerte dieser Gruppe stehen, sobald das Spiel läuft.</div>
      ) : null}
      {disc === "takeshis-castle" && mitPp && zeilen.length && (spalte === "pp" || spalte === "rang") ? (
        <small data-testid="arena-overlay-gereiht">Gereiht nach PP, nicht nach der Zeit: PP gibt es für die Burgpunkte.</small>
      ) : null}
      {podPaarungen?.length ? (
        <div className="ohe-paar" data-testid="arena-hud-paarungen">
          {podPaarungen.map((p, i) => (
            <div key={i} className="satz"><b>{p.titel}</b><br />{p.text}</div>
          ))}
        </div>
      ) : null}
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
