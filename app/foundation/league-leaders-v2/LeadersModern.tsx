"use client";

/**
 * LEADERS im Broadcast-Stil (22.11.). Vorlage: public/mockups/leaders-modern-22-11.html, Konzept docs/design/leaders-modern-22-11.md.
 * Neu gebaut: drei Sichten (Spieler, Teams, Medaillen) mit Saison-/Spieltagsfilter und Liga-Schalter; links die sortierbare
 * Bestenliste, rechts zwanzig Disziplin-Karten (bzw. die zwei Disziplinen des Spieltags). Gerechnet wird in
 * `lib/foundation/leaders-modern.ts` aus Punkte-Ledger und Spieltags-Übersichten: gezeigt = gebucht, nichts neu skaliert.
 * Reine Leseseite. Die Mehrsaison-Inhalte (Rekorde, Legenden, All-Time, Erfolge) liegen unverändert in
 * `LeagueLeadersNewLook` und sind über „Rekorde & Legenden“ im Kopf erreichbar.
 */
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { BILANZ_KOPF } from "@/lib/standings/standings-bilanz";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";

import type { LeagueLeadersClientProps } from "@/app/foundation/league-leaders-v2/LeagueLeadersClient";
import { getClassIconSrc } from "@/app/foundation/classVisuals";
import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { BcHero, BcIcon, BcReiter, BcSeg } from "@/components/foundation/broadcast";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import {
  baueLeadersModell,
  baueMedaillen,
  baueSpieltagsMvps,
  baueSpielerZeilen,
  baueTeamZeilen,
  LEADERS_ACHSEN,
  LEADERS_ACHSEN_LABEL,
  ligaFilter,
  vergibRaenge,
  wertungText,
  type LeadersAchse,
  type LeadersLiga,
  type LeadersModell,
  type LeadersSpieler,
  type LeadersTeam,
  type SpielerZeile,
  type TeamZeile,
} from "@/lib/foundation/leaders-modern";
import { ppTagesankerFuer } from "@/lib/resolve/pp-tagesanker";
import { useWeltWahl } from "@/lib/foundation/welt-wahl";
import { weltGewertetBis, weltKontinente } from "@/lib/schatten/schatten-anzeige";
import { WeltUmschalter, kontinentEmblem } from "@/app/foundation/welt-ansicht/WeltTeile";
import WeltBestenliste from "@/app/foundation/welt-ansicht/WeltBestenliste";
import WeltTabelle from "@/app/foundation/welt-ansicht/WeltTabelle";

import "./leaders-modern.css";
import { verletztHinweis } from "@/lib/verletzung/verletzungs-anzeige";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

export type LeadersSpieltage = {
  verfuegbar: boolean;
  matchdayOptions: ReadonlyArray<{ id: string; index: number; gespielt: boolean }>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getUebersicht: (matchdayId: string) => any;
};

export type LeadersModernProps = LeagueLeadersClientProps & {
  ownTeamId: string | null;
  spieltage: LeadersSpieltage | null;
  /** Springt in die Historie, Reiter „Rekorde & Legenden“. */
  onOpenRekorde?: () => void;
  /** Von der neuen Bestenliste aus: direkt die Medaillen mit Preisgeld-Vorschau, mit Weg zurück. */
  startSicht?: "medaillen";
  onZurueck?: () => void;
};

const FARBE: Record<LeadersAchse, string> = { pow: "var(--ld-pow)", spe: "var(--ld-spe)", men: "var(--ld-men)", soc: "var(--ld-soc)" };
const z1 = (w: number) => (Math.round(w * 10) / 10).toFixed(1).replace(".", ",");

function Dz({ id, name }: { id: string; name: string }) {
  const src = getDisciplineIconSrc(id, name);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="ld-dzi" src={src} alt="" /> : <span className="ld-dzi" />;
}
/** Teamwappen mit Kürzel-Ersatz (Chris 19.12.: "Logo fehlt"): nie eine leere Fläche, nie ein rohes <img>. */
function WappenBild({ team, mitTip = false }: { team: LeadersTeam | undefined; mitTip?: boolean }) {
  if (!team) return null;
  return (
    <OptimizedMediaImage src={team.logoThumb} alt="" className="" loading="eager" dataTip={mitTip ? team.name : undefined} fallback={<span className="ph" data-tip={mitTip ? team.name : undefined}>{team.initials}</span>} />
  );
}
function TeamZ({ team, kurz }: { team: LeadersTeam | undefined; kurz?: boolean }) {
  if (!team) return <span className="ld-team">–</span>;
  return (
    <span className="ld-team">
      <WappenBild team={team} />
      <b>{kurz ? team.kuerzel : team.name}</b>
    </span>
  );
}
function Klasse({ klasse, achse }: { klasse: string; achse: LeadersAchse | null }) {
  const src = getClassIconSrc(klasse);
  return (
    <span className="ld-kl" style={achse ? ({ "--kf": FARBE[achse] } as CSSProperties) : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" /> : null}
      <span>{klasse}</span>
    </span>
  );
}
function Por({ s }: { s: LeadersSpieler }) {
  // eslint-disable-next-line @next/next/no-img-element
  return s.portraitSrc ? <img className="po" src={s.portraitSrc} alt="" loading="lazy" /> : <span className="po">{s.initials}</span>;
}
type Sort = { k: string; d: 1 | -1 };
function Kopf({ k, so, onSo, cls, tip, kc, children }: { k: string; so: Sort; onSo: (k: string) => void; cls?: string; tip?: string; kc?: string; children: ReactNode }) {
  const an = so.k === k;
  return (
    <button type="button" className={`${cls ?? ""}${an ? " so" : ""}`} style={kc ? ({ "--kc": kc } as CSSProperties) : undefined} data-tip={tip} onClick={() => onSo(k)}>
      {children}
      <span className="pf">{an && so.d > 0 ? "▲" : "▼"}</span>
    </button>
  );
}
function sortiere<T>(liste: readonly T[], wert: (t: T) => string | number | null, d: 1 | -1, zweit: (t: T) => string): T[] {
  return [...liste].sort((a, b) => {
    const wa = wert(a);
    const wb = wert(b);
    if (wa == null && wb == null) return zweit(a).localeCompare(zweit(b), "de");
    if (wa == null) return 1;
    if (wb == null) return -1;
    const c = typeof wa === "string" && typeof wb === "string" ? wa.localeCompare(wb, "de") : (wa as number) - (wb as number);
    return c !== 0 ? c * d : zweit(a).localeCompare(zweit(b), "de");
  });
}
const naechster = (alt: Sort, k: string, textSpalte: boolean): Sort => (alt.k === k ? { k, d: (-alt.d as 1 | -1) } : { k, d: textSpalte ? 1 : -1 });
const MED = ["g", "s", "b"] as const;

export default function LeadersModern(props: LeadersModernProps) {
  const { gameState, ownTeamId: ownProp, spieltage, onOpenPlayer } = props;
  const [sicht, setSicht] = useSeitenStand<"spieler" | "teams" | "medaillen">("leaders:sicht", props.startSicht ?? "spieler");
  const [zeit, setZeit] = useState(0);
  const [liga, setLiga] = useState<LeadersLiga | null>(null);
  const [ber, setBer] = useState<LeadersAchse | null>(null);
  const [soS, setSoS] = useState<Sort>({ k: "pp", d: -1 });
  const [soT, setSoT] = useState<Sort>({ k: "pkt", d: -1 });
  const [soM, setSoM] = useState<Sort>({ k: "med", d: -1 });

  // Welt-Auswahl (20.12., nur Anzeige): dieselbe Wahl wie im Saisonstand und im Spielplan; in einer Auslandswelt zeigt die Seite PP-Bestenliste und Tabelle der gewaehlten Liga.
  const [weltWahl, setzeWeltWahl] = useWeltWahl();
  const kontinente = useMemo(() => (gameState ? weltKontinente(gameState) : []), [gameState]);
  const fremd = gameState ? (kontinente.find((k) => k.id === weltWahl.welt) ?? null) : null;

  const ownTeamId = useMemo(() => ownProp ?? gameState?.teams.find((t) => t.humanControlled)?.teamId ?? null, [ownProp, gameState]);

  const uebersichten = useMemo(() => {
    if (!spieltage?.verfuegbar) return [];
    return spieltage.matchdayOptions.filter((o) => o.gespielt).map((o) => ({ spieltag: o.index + 1, matchdayId: o.id, uebersicht: spieltage.getUebersicht(o.id) }));
  }, [spieltage]);

  const m: LeadersModell | null = useMemo(
    () => (gameState ? baueLeadersModell({ gameState, ownTeamId, uebersichten, tagesankerFuer: (id) => ppTagesankerFuer(gameState, id) }) : null),
    [gameState, ownTeamId, uebersichten],
  );

  const eigenesTeam = m?.teams.find((t) => t.teamId === ownTeamId) ?? null;
  const eigeneLiga = eigenesTeam?.liga ?? null;
  const aktiveLiga: LeadersLiga = liga ?? (eigeneLiga ? "eigene" : "alle");
  const inLiga = useMemo(() => ligaFilter(aktiveLiga, eigeneLiga), [aktiveLiga, eigeneLiga]);
  const ligaName = aktiveLiga === "alle" || eigeneLiga == null ? "beide Ligen" : `Liga ${aktiveLiga === "eigene" ? eigeneLiga : 3 - eigeneLiga}`;

  const teamVon = useMemo(() => new Map((m?.teams ?? []).map((t) => [t.teamId, t] as const)), [m]);
  const zeitName = zeit ? `Spieltag ${zeit}` : (gameState?.season.id ?? "").replace("season-", "Saison ");

  const alleSpieler = useMemo(() => (m ? baueSpielerZeilen(m, zeit) : []), [m, zeit]);
  const alleTeams = useMemo(() => (m ? baueTeamZeilen(m, zeit, alleSpieler) : []), [m, zeit, alleSpieler]);
  const medaillen = useMemo(() => (m ? baueMedaillen(m) : null), [m]);
  const spieltagsMvps = useMemo(() => (m ? baueSpieltagsMvps(m) : []), [m]);

  if (!m || !medaillen) return <div className="bc ld" data-testid="leaders-modern" />;

  const gespielt = medaillen.gespielt;
  // Kopfkacheln folgen dem Liga-Umschalter: Liga 2 gewählt heißt bester Spieler und Führender der Liga 2 (nicht der eigenen / beider Ligen).
  // „Beide Ligen": bester Spieler über alle, Teams bleiben je Liga getrennt (Punkte verschiedener Ligen sind nicht vergleichbar), dann die eigene.
  const kachelLiga: number | null = aktiveLiga === "andere" && eigeneLiga != null ? 3 - eigeneLiga : eigeneLiga;
  const ligaT = alleTeams.filter((z) => z.team.liga === kachelLiga);
  // Punktgleich entscheidet der Platz im Saisonstand, damit hier und dort dasselbe Team "führt".
  const fuehrer = [...ligaT].sort((a, b) => b.punkte - a.punkte || (a.team.tabellenRang ?? 999) - (b.team.tabellenRang ?? 999))[0] ?? null;
  const topSp = [...alleSpieler].filter((z) => inLiga(teamVon.get(z.spieler.teamId)?.liga ?? null)).sort((a, b) => b.pp - a.pp)[0] ?? null;
  const eigMed = ownTeamId ? medaillen.jeTeam.get(ownTeamId) : null;
  const kulisse = einsatzlisteKulisseBild("basketball");
  const hatDaten = m.gespielteSpieltage.length > 0;
  const medaillenAn = sicht === "medaillen";

  const ppWert = (z: SpielerZeile) => (ber ? z.pa[LEADERS_ACHSEN.indexOf(ber)]! : z.pp);

  /* ---------------- Kopf ---------------- */
  const hero = (
    <BcHero
      className="ld-hero"
      wappen={fremd ? kontinentEmblem(fremd) : (eigenesTeam?.logoSrc ?? null)}
      wappenAlt={eigenesTeam?.name ?? ""}
      dachzeile={
        <>
          Bestenliste · {zeitName} · {fremd ? fremd.name : ligaName}
        </>
      }
      titel={fremd ? fremd.name : (eigenesTeam?.name ?? "Bestenliste")}
      kulisseUrl={kulisse}
      untertitel={
        fremd ? (
          <>
            nach Spieltag <b>{gameState ? weltGewertetBis(gameState) : 0}</b> von {m.spieltageGesamt}
          </>
        ) : (
          <>
            nach Spieltag <b>{m.gebuchteSpieltage}</b> von {m.spieltageGesamt}
          </>
        )
      }
      mitte={
        fremd ? (
          <WeltUmschalter kontinente={kontinente} wahl={weltWahl} setze={setzeWeltWahl} />
        ) : (
        <>
          {kontinente.length > 0 ? <WeltUmschalter kontinente={kontinente} wahl={weltWahl} setze={setzeWeltWahl} /> : null}
          <BcReiter aktiv={sicht === "spieler"} onClick={() => setSicht("spieler")} eyebrow="PP-Bestenliste" titel="Spieler" symbol={<BcIcon name="team" />} wert={topSp ? z1(topSp.pp) : "–"} wertNote={topSp?.spieler.name ?? ""} />
          <BcReiter aktiv={sicht === "teams"} onClick={() => setSicht("teams")} eyebrow="Punkte · PP" titel="Teams" symbol={<BcIcon name="team" />} wert={fuehrer ? fuehrer.punkte : "–"} wertNote={fuehrer ? `${fuehrer.team.kuerzel} führt${kachelLiga ? ` Liga ${kachelLiga}` : ""}` : ""} />
          <BcReiter aktiv={sicht === "medaillen"} onClick={() => { setSicht("medaillen"); setZeit(0); }} eyebrow="Stand heute" titel="Medaillen" symbol={<BcIcon name="krone" />} wert={eigMed ? eigMed.gold + eigMed.silber + eigMed.bronze : "–"} wertNote={eigMed && eigenesTeam ? <>{eigMed.gold} Gold für <span title={eigenesTeam.name}>{eigenesTeam.kuerzel}</span></> : ""} />
          {eigeneLiga ? (
            <div className="ld-liga-wahl" data-testid="leaders-liga-wahl">
              <BcSeg
                ariaLabel="Liga"
                wert={aktiveLiga}
                onWahl={(l: typeof aktiveLiga) => setLiga(l)}
                optionen={[
                  { id: "eigene" as typeof aktiveLiga, label: `Liga ${eigeneLiga}` },
                  { id: "andere" as typeof aktiveLiga, label: `Liga ${3 - eigeneLiga}` },
                  { id: "alle" as typeof aktiveLiga, label: "Beide" },
                ]}
              />
            </div>
          ) : null}
        </>
        )
      }
      rechts={
        <div className="ld-zeit">
          {/* Ein Zeit-Schalter: Saison und Spieltag-Schritte in einem Feld (kein zweiter Umschalter neben der Liga). */}
          {fremd ? null : <div className={`ld-st${zeit ? " an" : ""}`} style={medaillenAn ? { opacity: 0.35 } : undefined} data-tip={medaillenAn ? "Medaillen gibt es nur für die ganze Saison" : "Ganze Saison oder ein einzelner Spieltag; mit den Pfeilen blätterst du durch die Spieltage"}>
            <button type="button" disabled={medaillenAn || m.gebuchteSpieltage < 1 || (zeit !== 0 && zeit <= 1)} aria-label="Spieltag zurück" onClick={() => setZeit(zeit ? Math.max(1, zeit - 1) : m.gebuchteSpieltage)}>
              <BcIcon name="links" />
            </button>
            <span className="t" data-testid="leaders-zeit-spieltag" onClick={() => !medaillenAn && m.gebuchteSpieltage > 0 && setZeit(zeit ? 0 : m.gebuchteSpieltage)}>
              {zeit ? `Spieltag ${zeit}` : "Ganze Saison"}
            </span>
            <button type="button" disabled={medaillenAn || !zeit} aria-label="Spieltag vor" onClick={() => setZeit(zeit >= m.gebuchteSpieltage ? 0 : zeit + 1)}>
              <BcIcon name="rechts" />
            </button>
          </div>}
          {props.onZurueck ? (
            <button type="button" className="ld-btn" data-testid="leaders-zur-bestenliste" onClick={props.onZurueck}>
              Zur Bestenliste
            </button>
          ) : null}
          <button type="button" className="ld-btn" data-testid="leaders-zu-historie" data-tip="Rekorde, Legenden, All-Time und Erfolge über mehrere Saisons (Historie)" onClick={() => props.onOpenRekorde?.()}>
            Rekorde &amp; Legenden <BcIcon name="rechts" />
          </button>
        </div>
      }
    />
  );

  /** Disziplin-Karten: nur gespielte Disziplinen bekommen eine Karte (mit mehr Platz, bis zu fünf Plätzen), die offenen stehen als eine Zeile darunter. */
  const kartenRaster = (eintraege: Array<{ id: string; hat: boolean; karte: (top: number) => ReactNode }>, maxTop = 5) => {
    const gespielteE = eintraege.filter((e) => e.hat);
    const offenE = eintraege.filter((e) => !e.hat);
    const zeilen = Math.max(1, Math.ceil(gespielteE.length / 4));
    const top = zeilen <= 3 ? maxTop : Math.min(3, maxTop);
    const offenNamen = offenE.map((e) => m.disziplinen.find((x) => x.id === e.id)?.name ?? e.id).join(" · ");
    return (
      <>
        {gespielteE.length ? (
          <div className="ld-dg ld-dg--zeilen" style={{ gridTemplateRows: `repeat(${zeilen}, minmax(0, 1fr))` }}>
            {gespielteE.map((e) => e.karte(top))}
          </div>
        ) : (
          <div className="ld-leer" data-testid="leaders-keine-disziplin">Noch keine Disziplin gespielt.</div>
        )}
        {offenE.length ? (
          <div className="ld-offen" data-testid="leaders-offene-disziplinen">
            <b>{offenE.length === 1 ? "1 Disziplin" : `${offenE.length} Disziplinen`} noch offen</b>
            <span>{offenNamen}</span>
          </div>
        ) : null}
      </>
    );
  };
  const kartenKopf = (id: string, rechts: ReactNode) => {
    const d = m.disziplinen.find((x) => x.id === id);
    return (
      <div className="kk">
        <Dz id={id} name={d?.name ?? id} />
        <b>{d?.name ?? id}</b>
        {bereichTag(id)}
        <small>{rechts}</small>
      </div>
    );
  };
  const kartenStil = (achse: LeadersAchse) => ({ "--kc": FARBE[achse] }) as CSSProperties;
  const bereichTag = (id: string) => {
    const a = m.disziplinen.find((x) => x.id === id)?.achse;
    return a ? <i className="ld-ab">{LEADERS_ACHSEN_LABEL[a]}</i> : null;
  };

  /* ---------------- Spieler ---------------- */
  const spielerLinks = () => {
    const pool = alleSpieler.filter((z) => inLiga(teamVon.get(z.spieler.teamId)?.liga ?? null));
    const rg = vergibRaenge(pool.map((z) => ({ id: z.spieler.id, wert: ppWert(z) })));
    const rgA = vergibRaenge(alleSpieler.map((z) => ({ id: z.spieler.id, wert: ppWert(z) })));
    const W: Record<string, (z: SpielerZeile) => string | number | null> = {
      name: (z) => z.spieler.name, kl: (z) => z.spieler.klasse, team: (z) => teamVon.get(z.spieler.teamId)?.kuerzel ?? "",
      pp: ppWert, e: (z) => z.einsaetze, ppe: (z) => (z.einsaetze ? z.pp / z.einsaetze : 0),
      a0: (z) => z.pa[0], a1: (z) => z.pa[1], a2: (z) => z.pa[2], a3: (z) => z.pa[3], mvp: (z) => z.mvp, t10: (z) => z.top10, best: (z) => z.best?.pp ?? 0,
    };
    const liste = sortiere(pool, W[soS.k] ?? ppWert, soS.d, (z) => z.spieler.name);
    const top = sortiere(pool, ppWert, -1, (z) => z.spieler.name);
    const max = top.length ? ppWert(top[0]!) : 1;
    const onSo = (k: string) => setSoS((a) => naechster(a, k, k === "name" || k === "kl" || k === "team"));
    return (
      <section className="ld-pan" aria-label="Bestenliste" data-testid="leaders-spieler">
        <div className="ld-pk">
          <h2>PP-Bestenliste</h2>
          <span className="ld-hin">{zeitName} · {ligaName}</span>
          <span className="ld-sp" />
          <div className="ld-seg" role="group" aria-label="Bereich">
            <button type="button" aria-pressed={!ber} onClick={() => { setBer(null); setSoS({ k: "pp", d: -1 }); }}>Alle PP</button>
            {LEADERS_ACHSEN.map((a) => (
              <button key={a} type="button" className="ld-bb" aria-pressed={ber === a} style={{ "--kc": FARBE[a] } as CSSProperties} onClick={() => { setBer(a); setSoS({ k: "pp", d: -1 }); }}>{LEADERS_ACHSEN_LABEL[a]}</button>
            ))}
          </div>
        </div>
        <div className="ld-pod">
          {top.slice(0, 3).map((z, k) => (
            <div key={z.spieler.id} className={`ld-pd1${k === 0 ? " g" : ""}`} style={z.spieler.klasseAchse ? ({ "--kf": FARBE[z.spieler.klasseAchse] } as CSSProperties) : undefined}>
              <span className="bild">
                {z.spieler.portraitSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="gr" src={z.spieler.portraitSrc} alt="" />
                ) : (
                  <span className="gr">{z.spieler.initials}</span>
                )}
                <span className={`ld-med ${MED[k]}`}>{k + 1}</span>
              </span>
              <span style={{ minWidth: 0 }}>
                <h3>{z.spieler.name}</h3>
                <span className="u"><Klasse klasse={z.spieler.klasse} achse={z.spieler.klasseAchse} /><TeamZ team={teamVon.get(z.spieler.teamId)} kurz /></span>
              </span>
              <span className="pp"><strong className="t">{z1(ppWert(z))}</strong><span>PP{ber ? ` ${LEADERS_ACHSEN_LABEL[ber]}` : ""} · {z.einsaetze} Eins.</span></span>
            </div>
          ))}
        </div>
        {spieltagsMvps.length ? (
          <div className="ld-mvps" data-testid="leaders-mvp-spieltag" aria-label="MVP je Spieltag">
            <span className="ld-mvpk" title="Der beste Einzelwert des Spieltags über beide Ligen, nicht der beste deines Teams.">Liga-MVP je Spieltag</span>
            {[...spieltagsMvps].reverse().map((x) => {
              const dn = m.disziplinen.find((d) => d.id === x.disziplinId)?.name ?? x.disziplinId;
              return (
                <button type="button" key={x.spieltag} className={`ld-mvp${zeit === x.spieltag ? " an" : ""}${x.spieler.teamId === ownTeamId ? " wir" : ""}`} data-tip={`Bester Einzelwert von Spieltag ${x.spieltag} über beide Ligen: ${z1(x.pp)} PP in ${dn}`} onClick={() => onOpenPlayer?.(x.spieler.id)}>
                  <i>{x.spieltag}</i>
                  <Dz id={x.disziplinId} name={dn} />
                  <b>{x.spieler.name}</b>
                  <small>{teamVon.get(x.spieler.teamId)?.kuerzel ?? "–"}</small>
                  <em className="t">{z1(x.pp)}</em>
                </button>
              );
            })}
          </div>
        ) : null}
        <div className="ld-tl ld-sl">
          <div className="ld-th">
            <Kopf k="pp" so={soS} onSo={onSo} cls="m tipll" tip={`Rang nach PP in ${ligaName}, klein unter allen Spielern`}>#</Kopf>
            <Kopf k="name" so={soS} onSo={onSo}>Spieler</Kopf>
            <Kopf k="kl" so={soS} onSo={onSo}>Klasse</Kopf>
            <Kopf k="team" so={soS} onSo={onSo}>Team</Kopf>
            <Kopf k="pp" so={soS} onSo={onSo}>PP{ber ? ` ${LEADERS_ACHSEN_LABEL[ber]}` : ""}</Kopf>
            <Kopf k="e" so={soS} onSo={onSo} cls="r" tip="Einsätze">Eins.</Kopf>
            <Kopf k="ppe" so={soS} onSo={onSo} cls="r" tip="PP je Einsatz. Skala: der Tagesbeste einer Disziplin liegt um 5.">Ø</Kopf>
            {LEADERS_ACHSEN.map((a, i) => (
              <Kopf key={a} k={`a${i}`} so={soS} onSo={onSo} cls="r ld-ah" kc={FARBE[a]}><span>{LEADERS_ACHSEN_LABEL[a]}</span></Kopf>
            ))}
            <Kopf k="mvp" so={soS} onSo={onSo} cls="r" tip="Spieler des Spieltags (MVP-Kandidat der Wertung)">MVP</Kopf>
            <Kopf k="t10" so={soS} onSo={onSo} cls="r tipl" tip="So oft unter den zehn Besten einer Disziplin">Top 10</Kopf>
            <Kopf k="best" so={soS} onSo={onSo} cls="r tipl" tip="Höchste Einzelwertung und ihre Disziplin">Bestwert</Kopf>
          </div>
          {liste.slice(0, 100).map((z) => {
            const v = ppWert(z);
            const s = z.spieler;
            return (
              <div key={s.id} className={`ld-tz${s.teamId === ownTeamId ? " wir" : ""}`} data-testid="leaders-spieler-zeile" onClick={() => onOpenPlayer?.(s.id)}>
                <span className="rg m t">{rg.get(s.id) ?? "–"}{aktiveLiga !== "alle" && rgA.get(s.id) != null ? <small data-tip={`Rang über beide Ligen: ${rgA.get(s.id)} von ${alleSpieler.length} Spielern`}>{rgA.get(s.id)}/{alleSpieler.length}</small> : null}</span>
                <span className="ld-sz"><Por s={s} /><b>{s.name}</b>{s.verletzt ? <span className="ld-marke" data-tip={verletztHinweis(gameState, s.id)}>verl.</span> : null}</span>
                <Klasse klasse={s.klasse} achse={s.klasseAchse} />
                <TeamZ team={teamVon.get(s.teamId)} kurz />
                <span className="ld-ppz"><b className="t">{z1(v)}</b><span className="ld-bk" style={{ height: ".55em" }}><i style={{ width: `${max ? (v / max) * 100 : 0}%`, ["--bf" as string]: ber ? FARBE[ber] : "var(--bc-gold)" }} /></span></span>
                <span className="r t leise">{z.einsaetze}</span>
                <span className="r t">{z.einsaetze ? z1(z.pp / z.einsaetze) : "–"}</span>
                {z.pa.map((p, i) => (
                  <span key={i} className={`r t ld-aw${p ? "" : " null"}`} style={{ "--kc": FARBE[LEADERS_ACHSEN[i]!], ...(ber === LEADERS_ACHSEN[i] ? { fontWeight: 700 } : {}) } as CSSProperties}>{p ? z1(p) : "–"}</span>
                ))}
                <span className={`r t${z.mvp ? " gold" : " null"}`}><b>{z.mvp || "–"}</b></span>
                <span className={`r t${z.top10 ? "" : " null"}`}>{z.top10 || "–"}</span>
                <span className="ld-best t">{z.best ? <><b>{z1(z.best.pp)}</b><Dz id={z.best.disziplinId} name={m.disziplinen.find((d) => d.id === z.best!.disziplinId)?.name ?? ""} /></> : "–"}</span>
              </div>
            );
          })}
          {liste.length === 0 ? <div className="ld-leer">Noch keine gewerteten Einsätze{zeit ? " an diesem Spieltag" : ""}.</div> : null}
        </div>
        <div className="ld-kf"><span><b>{pool.length} Spieler</b> mit Einsatz{liste.length > 100 ? " · die ersten 100" : ""}{aktiveLiga !== "alle" ? ` · kleine Zahl daneben: Rang über beide Ligen von ${alleSpieler.length}` : ""}</span><span className="ld-sp" /><span>PP-Skala C2: der Tagesbeste einer Disziplin liegt um 5 PP. PP sind öffentlich, kein Nebel.</span></div>
      </section>
    );
  };

  const spielerRechts = () => {
    const pool = alleSpieler.filter((z) => inLiga(teamVon.get(z.spieler.teamId)?.liga ?? null));
    if (zeit) {
      const ds = m.disziplinenJeSpieltag[zeit] ?? [];
      const klumpen: number[] = [];
      const karten = ds.map((id) => {
        const l = pool.filter((z) => (z.pd[id] ?? 0) > 0).sort((a, b) => (b.pd[id] ?? 0) - (a.pd[id] ?? 0) || a.spieler.name.localeCompare(b.spieler.name, "de"));
        klumpen.push(l.filter((z) => (z.pd[id] ?? 0) >= 4.99).length);
        const rg = vergibRaenge(l.map((z) => ({ id: z.spieler.id, wert: z.pd[id] ?? 0 })));
        const d = m.disziplinen.find((x) => x.id === id)!;
        return (
          <div key={id} className="ld-karte" style={kartenStil(d.achse)}>
            {kartenKopf(id, `${d.spielerJeTeam ?? "?"} je Team · ${l.length} gewertet`)}
            <div className="lz">
              {l.slice(0, 16).map((z) => (
                <div key={z.spieler.id} className={`z5${z.spieler.teamId === ownTeamId ? " wir" : ""}`}>
                  <span className="rg t">{rg.get(z.spieler.id)}</span>
                  <span className="ld-sz"><Por s={z.spieler} /><b>{z.spieler.name}</b></span>
                  <span className="ld-team"><WappenBild team={teamVon.get(z.spieler.teamId)} mitTip /></span>
                  <span className="ld-sk5"><i style={{ width: `${Math.min(100, ((z.pd[id] ?? 0) / 5) * 100)}%` }} /><u /></span>
                  <span className="r t"><b>{z1(z.pd[id] ?? 0)}</b></span>
                </div>
              ))}
            </div>
          </div>
        );
      });
      return (
        <section className="ld-pan" aria-label="Disziplinen">
          <div className="ld-pk"><h2>Tagesbeste</h2><span className="ld-hin">Spieltag {zeit} · {ligaName}</span><span className="ld-sp" /><span className="ld-hin">Skala 0 bis 5 PP</span></div>
          <div className="ld-tg">{karten}</div>
          <div className="ld-hinw">
            {m.tagesanker[zeit] ? (
              <><b>Tagesanker:</b> an diesem Spieltag gebucht. Der Anker setzt das Mittel der besten drei auf 5,5 (vor der Kappe), die weiche Kappe ab 4 drückt sie danach zusammen: der Tagesbeste liegt bei 4,8 bis 5,0 und nie über der 5.</>
            ) : (
              <><b>Skala C2:</b> der Strich rechts ist die 5.{klumpen.length ? ` Hier stehen ${klumpen.join(" und ")} Spieler genau auf 5,0.` : ""} <b>Ab der nächsten Saison</b> verteilt der Tagesanker neu (Mittel der besten drei vor der Kappe = 5,5, danach drückt die weiche Kappe ab 4 sie zusammen): der Tagesbeste liegt dann bei 4,8 bis 5,0 und steht allein vorn.</>
            )}
          </div>
        </section>
      );
    }
    return (
      <section className="ld-pan" aria-label="Disziplinen" data-testid="leaders-disziplin-beste">
        <div className="ld-pk"><h2>Disziplin-Beste</h2><span className="ld-hin">Saison · PP je Disziplin · {ligaName}</span><span className="ld-sp" /><span className="ld-hin">gespielt von 2</span></div>
        {kartenRaster(
          m.disziplinen.map((d) => {
            const l = pool.filter((z) => (z.pd[d.id] ?? 0) > 0).sort((a, b) => (b.pd[d.id] ?? 0) - (a.pd[d.id] ?? 0) || a.spieler.name.localeCompare(b.spieler.name, "de")).slice(0, 5);
            return {
              id: d.id,
              hat: l.length > 0,
              karte: (top: number) => (
                <div key={d.id} className={`ld-karte${l.slice(0, top).some((z) => z.spieler.teamId === ownTeamId) ? " mein" : ""}`} style={kartenStil(d.achse)}>
                  {kartenKopf(d.id, `${gespielt[d.id] ?? 0}/2`)}
                  <div className="kl3">
                    {l.slice(0, top).map((z, k) => (
                      <div key={z.spieler.id} className="ld-kz3">
                        <span className={`ld-med ${MED[k] ?? ""}`}>{k + 1}</span>
                        <span className={`nm${z.spieler.teamId === ownTeamId ? " wir" : ""}`}>
                          <WappenBild team={teamVon.get(z.spieler.teamId)} mitTip />
                          <b>{z.spieler.name}</b>
                        </span>
                        <span className="w t">{z1(z.pd[d.id] ?? 0)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ),
            };
          }),
        )}
      </section>
    );
  };

  /* ---------------- Teams ---------------- */
  const medZ = (id: string) => {
    const z = medaillen.jeTeam.get(id);
    return (
      <span className="ld-meds t">
        <span><span className="ld-med g" />{z?.gold ?? 0}</span>
        <span><span className="ld-med s" />{z?.silber ?? 0}</span>
        <span><span className="ld-med b" />{z?.bronze ?? 0}</span>
      </span>
    );
  };
  const teamsLinks = () => {
    const pool = alleTeams.filter((z) => inLiga(z.team.liga));
    const medW = (z: TeamZeile) => { const x = medaillen.jeTeam.get(z.team.teamId); return (x?.gold ?? 0) * 10000 + (x?.silber ?? 0) * 100 + (x?.bronze ?? 0); };
    const W: Record<string, (z: TeamZeile) => string | number | null> = {
      team: (z) => z.team.name, pkt: (z) => z.punkte, sun: (z) => z.s3 * 10000 + (z.s - z.s3) * 100 + z.u, erg: (z) => z.verhaeltnis, pp: (z) => z.pp, ppe: (z) => z.ppJeEinsatz,
      best: (z) => z.best?.pp ?? 0, med: medW, a0: (z) => z.pa[0], a1: (z) => z.pa[1], a2: (z) => z.pa[2], a3: (z) => z.pa[3],
    };
    const rk = soT.k === "team" ? "pkt" : soT.k;
    const rg = vergibRaenge(pool.map((z) => ({ id: z.team.teamId, wert: Number(W[rk]!(z)) })));
    const rgA = vergibRaenge(alleTeams.map((z) => ({ id: z.team.teamId, wert: Number(W[rk]!(z)) })));
    const liste = sortiere(pool, W[soT.k] ?? W.pkt!, soT.d, (z) => `${String(z.team.tabellenRang ?? 999).padStart(3, "0")} ${z.team.name}`);
    const maxPP = Math.max(1, ...pool.map((z) => z.pp));
    const onSo = (k: string) => setSoT((a) => naechster(a, k, k === "team"));
    return (
      <section className="ld-pan" aria-label="Bestenliste" data-testid="leaders-teams">
        <div className="ld-pk"><h2>Team-Bestenliste</h2><span className="ld-hin">{zeitName} · {ligaName}</span><span className="ld-sp" /><span className="ld-hin">Rang gilt für die sortierte Spalte</span></div>
        <div className="ld-tl ld-tt">
          <div className="ld-th">
            <span className="m">#</span>
            <Kopf k="team" so={soT} onSo={onSo}>Team</Kopf>
            <Kopf k="pkt" so={soT} onSo={onSo} cls="r" tip="Tabellenpunkte: Sieg 2 (3 in Disziplinen mit 5 oder 6 Slots), Remis 1 je Disziplin">Punkte</Kopf>
            <Kopf k="sun" so={soT} onSo={onSo} cls="m" tip="Siege mit 3 Punkten (Disziplin mit 5 oder 6 Slots) – Siege mit 2 Punkten – Unentschieden – Niederlagen">{BILANZ_KOPF}</Kopf>
            <Kopf k="erg" so={soT} onSo={onSo} cls="r" tip="Verhältnis: Summe der Ergebnis-Abstände aller Begegnungen (Skala E1)">Verh.</Kopf>
            <Kopf k="pp" so={soT} onSo={onSo} tip="Summe der Player Points aller eingesetzten Spieler">Team-PP</Kopf>
            <Kopf k="ppe" so={soT} onSo={onSo} cls="r" tip="PP je Einsatz">Ø</Kopf>
            <Kopf k="best" so={soT} onSo={onSo}>Bester Spieler</Kopf>
            <Kopf k="med" so={soT} onSo={onSo} cls="r" tip="Stand heute, vergeben am Saisonende">Medaillen</Kopf>
            {LEADERS_ACHSEN.map((a, i) => (
              <Kopf key={a} k={`a${i}`} so={soT} onSo={onSo} cls={`r ld-ah${i > 1 ? " tipl" : ""}`} kc={FARBE[a]} tip={`Tabellenpunkte in ${LEADERS_ACHSEN_LABEL[a]}`}><span>{LEADERS_ACHSEN_LABEL[a]}</span></Kopf>
            ))}
          </div>
          {liste.map((z) => (
            <div key={z.team.teamId} className={`ld-tz${z.team.teamId === ownTeamId ? " wir" : ""}`} data-testid="leaders-team-zeile">
              <span className="rg m t">{rg.get(z.team.teamId) ?? "–"}{aktiveLiga !== "alle" && rgA.get(z.team.teamId) != null ? <small data-tip={`Rang über beide Ligen: ${rgA.get(z.team.teamId)} von ${alleTeams.length} Teams`}>{rgA.get(z.team.teamId)}/{alleTeams.length}</small> : null}</span>
              <TeamZ team={z.team} />
              <span className="r z t"><b>{z.punkte}</b></span>
              <span className="m t ld-sun"><i className="plus drei">{z.s3}</i>-<i className="plus">{z.s - z.s3}</i>-<i className="leise">{z.u}</i>-<i className="minus">{z.n}</i></span>
              <span className={`r t ${z.verhaeltnis > 0 ? "plus" : z.verhaeltnis < 0 ? "minus" : "null"}`}>{z.verhaeltnis > 0 ? "+" : z.verhaeltnis < 0 ? "−" : ""}{Math.abs(z.verhaeltnis).toString().replace(".", ",")}</span>
              <span className="ld-ppz"><b className="t">{z1(z.pp)}</b><span className="ld-bk" style={{ height: ".55em" }}><i style={{ width: `${(z.pp / maxPP) * 100}%` }} /></span></span>
              <span className="r t">{z1(z.ppJeEinsatz)}</span>
              <span className="ld-sz">{z.best ? <><Por s={z.best.spieler} /><b>{z.best.spieler.name}</b><span className="t leise" style={{ marginLeft: "auto" }}>{z1(z.best.pp)}</span></> : "–"}</span>
              {medZ(z.team.teamId)}
              {z.pa.map((p, i) => <span key={i} className={`r t ld-aw${p ? "" : " null"}`} style={{ "--kc": FARBE[LEADERS_ACHSEN[i]!] } as CSSProperties}>{p}</span>)}
            </div>
          ))}
        </div>
        <div className="ld-kf"><span><b>Punkte</b> zählen für die Tabelle, <b>Team-PP</b> zeigen die Leistung der Spieler</span><span className="ld-sp" /><span>Medaillen: Stand heute{zeit ? " (ganze Saison)" : ""}</span></div>
      </section>
    );
  };
  const teamsRechts = () => {
    const pool = alleTeams.filter((z) => inLiga(z.team.liga));
    if (zeit) {
      const ds = m.disziplinenJeSpieltag[zeit] ?? [];
      return (
        <section className="ld-pan" aria-label="Disziplinen">
          <div className="ld-pk"><h2>Ergebnisse des Spieltags</h2><span className="ld-hin">Spieltag {zeit} · {ligaName}</span><span className="ld-sp" /><span className="ld-hin">Duell: 0 bis 10 je Seite · Pod: Abstand zum Mittel der Gegner</span></div>
          <div className="ld-tg">
            {ds.map((id) => {
              const d = m.disziplinen.find((x) => x.id === id)!;
              const l = m.einsaetze
                .filter((x) => x.spieltag === zeit && x.disziplinId === id && pool.some((p) => p.team.teamId === x.teamId))
                .sort((a, b) => b.wertung - a.wertung || b.punkte - a.punkte || (teamVon.get(a.teamId)?.name ?? "").localeCompare(teamVon.get(b.teamId)?.name ?? "", "de"));
              return (
                <div key={id} className="ld-karte" style={kartenStil(d.achse)}>
                  {kartenKopf(id, `${l.length} Teams`)}
                  <div className="lz">
                    {l.map((e, k) => (
                      <div key={e.teamId} className={`z5${e.teamId === ownTeamId ? " wir" : ""}`} style={{ gridTemplateColumns: "1.6em minmax(0,1fr) 3.6em minmax(0,.8fr) 2em" }}>
                        <span className="rg t">{k + 1}</span>
                        <TeamZ team={teamVon.get(e.teamId)} />
                        <span className="m t"><b className={e.punkte === 2 ? "plus" : e.punkte === 0 ? "minus" : ""}>{e.eigene != null && e.gegnerZahl != null ? `${e.eigene} : ${e.gegnerZahl}` : wertungText(m, id, e.verhaeltnis)}</b></span>
                        <span className="leise" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontSize: ".9em" }}>{e.gegner.length === 1 ? `gegen ${teamVon.get(e.gegner[0]!)?.kuerzel ?? ""}` : "Vierer-Pod"}</span>
                        <span className="r t"><b>{e.punkte}</b></span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      );
    }
    return (
      <section className="ld-pan" aria-label="Disziplinen" data-testid="leaders-disziplin-beste-teams">
        <div className="ld-pk"><h2>Disziplin-Beste Teams</h2><span className="ld-hin">Saison · Ergebnispunkte · {aktiveLiga === "alle" ? "je Liga getrennt gewertet, hier beide" : ligaName}</span><span className="ld-sp" /><span className="ld-hin">= Medaillenstand · Pods mit Vorzeichen</span></div>
        {kartenRaster(
          m.disziplinen.map((d) => {
            const gesamt = new Map<string, number>();
            const vh = new Map<string, number>();
            for (const x of m.einsaetze) if (x.disziplinId === d.id) { gesamt.set(x.teamId, (gesamt.get(x.teamId) ?? 0) + x.wertung); vh.set(x.teamId, (vh.get(x.teamId) ?? 0) + x.verhaeltnis); }
            const l = pool.filter((z) => gesamt.has(z.team.teamId)).sort((a, b) => gesamt.get(b.team.teamId)! - gesamt.get(a.team.teamId)! || vh.get(b.team.teamId)! - vh.get(a.team.teamId)! || a.team.name.localeCompare(b.team.name, "de")).slice(0, 5);
            return {
              id: d.id,
              hat: l.length > 0,
              karte: (top: number) => (
                <div key={d.id} className={`ld-karte${l.slice(0, top).some((z) => z.team.teamId === ownTeamId) ? " mein" : ""}`} style={kartenStil(d.achse)}>
                  {kartenKopf(d.id, `${gespielt[d.id] ?? 0}/2`)}
                  <div className="kl3">
                    {l.slice(0, top).map((z, k) => (
                      <div key={z.team.teamId} className="ld-kz3">
                        <span className={`ld-med ${MED[k] ?? ""}`}>{k + 1}</span>
                        <span className={`nm${z.team.teamId === ownTeamId ? " wir" : ""}`}><WappenBild team={z.team} /><b>{z.team.name}</b></span>
                        <span className="w t">{wertungText(m, d.id, gesamt.get(z.team.teamId)!)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ),
            };
          }),
        )}
      </section>
    );
  };

  /* ---------------- Medaillen ---------------- */
  const medaillenLinks = () => {
    const pool = m.teams.filter((t) => inLiga(t.liga)).map((t) => ({ t, z: medaillen.jeTeam.get(t.teamId)! }));
    const sum = (z: (typeof pool)[number]) => z.z.gold + z.z.silber + z.z.bronze;
    const W: Record<string, (z: (typeof pool)[number]) => string | number> = {
      team: (z) => z.t.name, med: (z) => z.z.gold * 10000 + z.z.silber * 100 + z.z.bronze, g: (z) => z.z.gold, s: (z) => z.z.silber, b: (z) => z.z.bronze, sum, c: (z) => z.z.praemie,
    };
    const rk = soM.k === "team" ? "med" : soM.k;
    const rg = vergibRaenge(pool.map((z) => ({ id: z.t.teamId, wert: Number(W[rk]!(z)) })));
    const rgA = vergibRaenge(m.teams.map((t) => { const z = { t, z: medaillen.jeTeam.get(t.teamId)! }; return { id: t.teamId, wert: Number(W[rk]!(z)) }; }));
    const liste = sortiere(pool, W[soM.k] ?? W.med!, soM.d, (z) => z.t.name);
    const offen = m.disziplinen.filter((d) => (gespielt[d.id] ?? 0) < 2).length;
    const onSo = (k: string) => setSoM((a) => naechster(a, k, k === "team"));
    return (
      <section className="ld-pan" aria-label="Medaillenspiegel" data-testid="leaders-medaillen">
        <div className="ld-pk"><h2>Medaillenspiegel</h2><span className="ld-bsp" data-tip="Vergeben wird am Saisonende. Bis dahin zeigt die Seite den Stand, als wäre heute Schluss.">Stand heute</span><span className="ld-hin">{ligaName} · nach Spieltag {m.gebuchteSpieltage}</span><span className="ld-sp" /><span className="ld-hin">{offen} von {m.disziplinen.length} Disziplinen noch offen</span></div>
        <div className="ld-tl ld-mt">
          <div className="ld-th">
            <Kopf k="med" so={soM} onSo={onSo} cls="m tipll" tip="Rang im Medaillenspiegel: erst Gold, dann Silber, dann Bronze">#</Kopf>
            <Kopf k="team" so={soM} onSo={onSo}>Team</Kopf>
            <Kopf k="g" so={soM} onSo={onSo} cls="m" tip="Gold"><span className="ld-med g" /></Kopf>
            <Kopf k="s" so={soM} onSo={onSo} cls="m" tip="Silber"><span className="ld-med s" /></Kopf>
            <Kopf k="b" so={soM} onSo={onSo} cls="m" tip="Bronze"><span className="ld-med b" /></Kopf>
            <Kopf k="sum" so={soM} onSo={onSo} cls="r">Summe</Kopf>
            <Kopf k="c" so={soM} onSo={onSo} cls="r" tip="Liga 1: 0,5 / 0,3 / 0,2 C. Liga 2: 0,3 / 0,2 / 0,1 C je Medaille.">Prämie</Kopf>
            <span>Disziplinen</span>
          </div>
          {liste.map((z) => (
            <div key={z.t.teamId} className={`ld-tz${z.t.teamId === ownTeamId ? " wir" : ""}`} data-testid="leaders-medaillen-zeile">
              <span className="rg m t">{rg.get(z.t.teamId) ?? "–"}{aktiveLiga !== "alle" && rgA.get(z.t.teamId) != null ? <small data-tip={`Rang über beide Ligen: ${rgA.get(z.t.teamId)} von ${m.teams.length} Teams`}>{rgA.get(z.t.teamId)}/{m.teams.length}</small> : null}</span>
              <TeamZ team={z.t} />
              <span className={`m mz t${z.z.gold ? " gold" : " null"}`}>{z.z.gold}</span>
              <span className={`m mz t${z.z.silber ? "" : " null"}`} style={z.z.silber ? { color: "var(--ld-silber)" } : undefined}>{z.z.silber}</span>
              <span className={`m mz t${z.z.bronze ? "" : " null"}`} style={z.z.bronze ? { color: "#cf8a55" } : undefined}>{z.z.bronze}</span>
              <span className="r z t">{sum(z)}</span>
              <span className={`r t${z.z.praemie ? " plus" : " null"}`}>{z.z.praemie ? `+${z1(z.z.praemie)} C` : "–"}</span>
              <span className="ld-dzl">
                {[...z.z.disziplinen].sort((a, b) => a.platz - b.platz).map((d) => (
                  <span key={d.disziplinId} data-tip={`${m.disziplinen.find((x) => x.id === d.disziplinId)?.name}: ${["Gold", "Silber", "Bronze"][d.platz]}`}>
                    <Dz id={d.disziplinId} name={m.disziplinen.find((x) => x.id === d.disziplinId)?.name ?? ""} />
                    <i style={{ background: ["var(--bc-gold)", "var(--ld-silber)", "#cf8a55"][d.platz] }} />
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
        <div className="ld-kf"><span>Wertung: Summe der <b>Ergebnispunkte</b> je Disziplin, jede Disziplin kommt zweimal dran</span><span className="ld-sp" /><span>Geld ist klein mit Absicht · Moral +6 / +4 / +2 für Ehrgeiz-Traits</span></div>
      </section>
    );
  };
  const medaillenRechts = () => {
    const l: 1 | 2 = aktiveLiga === "alle" || eigeneLiga == null ? (eigeneLiga ?? 1) : ((aktiveLiga === "eigene" ? eigeneLiga : 3 - eigeneLiga) as 1 | 2);
    return (
      <section className="ld-pan" aria-label="Podium je Disziplin" data-testid="leaders-podien">
        <div className="ld-pk"><h2>Podium je Disziplin</h2><span className="ld-hin">Liga {l}{aktiveLiga === "alle" ? " (Liga 2 über den Liga-Schalter)" : ""} · Ergebnispunkte</span><span className="ld-sp" /><span className="ld-hin">gespielt von 2</span></div>
        {kartenRaster(
          m.disziplinen.map((d) => {
            const s = medaillen.podien.get(`${l}:${d.id}`) ?? [];
            return {
              id: d.id,
              hat: s.length > 0,
              karte: () => (
                <div key={d.id} className={`ld-karte${s.some((e) => e.teamId === ownTeamId) ? " mein" : ""}`} style={kartenStil(d.achse)}>
                  {kartenKopf(d.id, (gespielt[d.id] ?? 0) >= 2 ? <span className="plus">fertig</span> : `${gespielt[d.id] ?? 0}/2`)}
                  <div className="kl3">
                    {s.map((e, k) => {
                      const t = teamVon.get(e.teamId);
                      return (
                        <div key={e.teamId} className="ld-kz3">
                          <span className={`ld-med ${MED[k] ?? ""}`}>{k + 1}</span>
                          <span className={`nm${e.teamId === ownTeamId ? " wir" : ""}`}><WappenBild team={t} /><b>{t?.name}</b></span>
                          <span className="w t">{wertungText(m, d.id, e.wert)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ),
            };
          }),
          3,
        )}
      </section>
    );
  };

  return (
    <div className="bc ld" data-testid="leaders-modern">
      {hero}
      {fremd && gameState ? (
        <div className="wlt-seite" data-testid="leaders-welt">
          <WeltBestenliste gameState={gameState} kontinent={fremd} stufe={weltWahl.stufe} titel="Beste Spieler" onSpieler={onOpenPlayer} />
          <WeltTabelle gameState={gameState} kontinent={fremd} stufe={weltWahl.stufe} saisonText={zeitName} />
        </div>
      ) : hatDaten ? (
        <div className="ld-work">
          {sicht === "spieler" ? spielerLinks() : sicht === "teams" ? teamsLinks() : medaillenLinks()}
          {sicht === "spieler" ? spielerRechts() : sicht === "teams" ? teamsRechts() : medaillenRechts()}
        </div>
      ) : (
        <div className="ld-leer" data-testid="leaders-leer">Noch kein gewerteter Spieltag in dieser Saison. Die Bestenlisten füllen sich nach dem ersten Spieltag.</div>
      )}
    </div>
  );
}
