"use client";

/**
 * SPIELTAGSWERTUNG (Chris 22.12., Mockup spieltagswertung-22-12): EINE Seite nach der zweiten Disziplin. Mein Spieltag im Band, die
 * Tabelle (oder Begegnungen) mit gespielten Formkarten, der Spieltag der Liga in Sätzen, meine zwei Spiele kurz erklärt, der nächste
 * Gegner und genau ein Weiter-Knopf oben. Reine Anzeige: Zahlen aus den Zeilen der Wertung (`baueWertungsZeilen`) und dem Spielstand.
 */

import { formatPunkte } from "@/lib/standings/punkte-format";
import { gebuchteSiegPunkte } from "@/lib/foundation/siegpunkte-je-einsatz";
import { useEffect, useMemo, useRef, useState } from "react";

import "./spieltagswertung-kurz.css";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { messeNavigationsKante, messeRechtsFrei } from "@/app/foundation/battle-arena/ArenaVollflaecheBuehne";
import {
  baueWertungsZeilen,
  wertungsMarke,
  type WertungsEingabe,
  type WertungsSeitenWerte,
  type WertungsZeile,
} from "@/app/foundation/discipline-stage/spieltagswertung-zeilen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueWarum, type WarumSeite } from "@/lib/foundation/battle-arena/arena-warum";
import { gruppenVergleich } from "@/lib/foundation/battle-arena/arena-warum-vergleich";
import { baueWarumDaten, kartenVonTeam, zerlegungJeTeam } from "@/lib/foundation/battle-arena/arena-warum-daten";
import {
  aufUndAbsteiger,
  bewegung,
  fazit,
  kartenSatzKurz,
  kommaZahl,
  punkteWort,
  saetzeFuer,
  schlagzeile,
  wichtigeErgebnisse,
  type KurzDisziplin,
  type KurzPaar,
  type KurzSeite,
  type KurzTeam,
  type KurzZonen,
} from "@/lib/foundation/discipline-stage/spieltag-kurz";
import { mutatorAufloesung, mutatorTrefferSumme } from "@/lib/foundation/discipline-stage/mutator-aufloesung";
import { dreiPunkteFuer, siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import { tagespunkteMaxJeSpieltag } from "@/lib/season/saisonstand-modern-logik";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import type { LegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";
import { PLAYOFF_MIN_LIGA, playoffPlaetze } from "@/lib/season/aufstieg-playoff";
import { RELEGATION_COUNT } from "@/lib/season/league-split";
import { formatiereBilanz, summiereSaisonBilanz } from "@/lib/standings/standings-bilanz";
import { TeamLink } from "@/components/foundation/broadcast";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

export type SpieltagswertungKurzProps = {
  eingabe: WertungsEingabe;
  gameState: GameState;
  preview: LegacyMatchdayResolvePreview | null;
  matchdayId: string;
  /** Der eine Knopf oben; `null`, wenn es hier nicht weitergeht (Zuschauen, Wiederholung). */
  weiter: { onWeiter: () => void; gesperrt: boolean; laeuft: boolean; label?: string | null } | null;
  /** Zurück zum Ergebnisbild einer der beiden Disziplinen. */
  onErgebnis: (disciplineId: string) => void;
  onSchliessen: () => void;
  /** Team-Karte (Drawer) zu einem Team der Tabelle. */
  onTeam?: (teamId: string) => void;
  /** Liegt die Team-Karte darueber, gehoeren Leertaste und Esc ihr -- die Seite schaltet dann nicht weiter. */
  tastaturGesperrt?: boolean;
};

type Liga = "liga1" | "liga2" | null;
type Spalte = "rang" | "bew" | "name" | "d1" | "d2" | "heute" | "pkt" | "bil";

type Team = KurzTeam & {
  zeile: WertungsZeile;
  liga: Liga;
  logoUrl: string | null;
  istEigen: boolean;
  mensch: string | null;
  karten: [ReturnType<typeof kartenVonTeam>, ReturnType<typeof kartenVonTeam>];
  bil: string | null;
};

const BEREICH: Record<string, string> = {
  power: "var(--bereich-pow-hell)",
  speed: "var(--bereich-spe-hell)",
  mental: "var(--bereich-men-hell)",
  social: "var(--bereich-soc-hell)",
};
const FARBNAME: Record<string, string> = { red: "Rot", green: "Grün", blue: "Blau", yellow: "Gelb" };
const ligaName = (l: Liga) => (l === "liga2" ? "Liga 2" : l === "liga1" ? "Liga 1" : "Liga");
const vz = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${kommaZahl(Math.abs(n))}`;
const AUSGANG = { s: ["S", "plus", "Sieg"], u: ["U", "null", "Remis"], n: ["N", "minus", "Niederlage"] } as const;

/** Unterschied als Anteil der größeren Zahl (bzw. längeren Zeit). */
function abstandAnteil(werte: readonly [number, number] | null | undefined): number | null {
  if (!werte) return null;
  const groesste = Math.max(Math.abs(werte[0]), Math.abs(werte[1]));
  return groesste > 0 ? Math.abs(werte[0] - werte[1]) / groesste : null;
}

function kurzSeite(s: WertungsSeitenWerte): KurzSeite {
  const marke = s.ergebnis?.art === "duell" ? wertungsMarke(s.ergebnis) : null;
  const ausgang = marke ? (marke.ton === "s" ? "s" : marke.ton === "n" ? "n" : "u") : null;
  if (s.anzeige && s.ergebnis?.art === "duell") {
    const diff = s.anzeige.diff && s.anzeige.diff !== "±0" ? s.anzeige.diff.replace(/^[+\-−]/, "") : null;
    return {
      eigen: s.anzeige.eigen,
      gegen: s.anzeige.gegner,
      ausgang,
      platz: null,
      abstand: diff ? abstandAnteil(s.anzeige.art === "punkte" ? [s.ergebnis.eigen, s.ergebnis.gegner] : s.ergebnis.zahl?.werte) : null,
      abstandText: diff ? (s.anzeige.einheit === "Punkte" ? `${diff} ${diff === "1" ? "Punkt" : "Punkte"}` : diff) : null,
    };
  }
  return { eigen: s.gruppe?.wertText ?? null, gegen: null, ausgang, platz: s.gruppe?.platz ?? null, abstand: null, abstandText: null };
}

function Wappen({ team }: { team: { teamId: string; logoUrl: string | null; name: string } }) {
  return (
    <TeamLink id={team.teamId} als="span" className="sw-bildlink">
      <OptimizedMediaImage src={team.logoUrl} alt={team.name} className="sw-wappen" />
    </TeamLink>
  );
}

function Zeichen({ src }: { src: string | null }) {
  return src ? <OptimizedMediaImage src={src} alt="" className="sw-zeichen" /> : null;
}

function Bewegt({ t }: { t: Pick<KurzTeam, "rang" | "vor"> }) {
  const d = bewegung(t);
  if (d == null) return null;
  return d > 0 ? (
    <i className="sw-plus" title={`vorher Platz ${t.vor}`}>▲ {d}</i>
  ) : d < 0 ? (
    <i className="sw-minus" title={`vorher Platz ${t.vor}`}>▼ {-d}</i>
  ) : (
    <i className="sw-null" title="Platz gehalten">–</i>
  );
}

function Pips({ karten }: { karten: Team["karten"][number] }) {
  return (
    <span className="sw-kps">
      {karten.length ? (
        karten.map((k, i) => (
          <i key={i} className={`sw-kp sw-${k.farbe} ${k.wert > 0 ? "sw-plus-k" : ""}`} title={`${k.wert > 0 ? "Pluskarte" : "Minuskarte"} ${FARBNAME[k.farbe] ?? ""} von ${k.spieler}`}>
            {vz(k.wert)}
          </i>
        ))
      ) : (
        <i className="sw-kp sw-leer">–</i>
      )}
    </span>
  );
}

/** Ergebnis „53,2 : 32“ mit fettem Sieger; bei Vierergruppen der Platz. */
function Stand({ s }: { s: KurzSeite }) {
  if (s.platz != null) return <>Platz {s.platz}</>;
  if (s.eigen == null || s.gegen == null) return <>–</>;
  return (
    <>
      {s.ausgang === "s" ? <b>{s.eigen}</b> : s.eigen} : {s.ausgang === "n" ? <b>{s.gegen}</b> : s.gegen}
    </>
  );
}

// Punkte von heute als Anteil am Möglichen: alle / ab 80 / 60 / 40 / 20 % / mehr als nichts / nichts.
const HEUTE_GRENZEN = [100, 80, 60, 40, 20, 0.001] as const;

function Heute({ n, max }: { n: number; max: number }) {
  return (
    <span className="sw-heute" title={`${punkteWort(n)} von ${max} möglichen`}>
      <WertKaestchen wert={max > 0 ? (100 * n) / max : 0} skala="fest" grenzen={HEUTE_GRENZEN} text={kommaZahl(n)} ohneHover />
    </span>
  );
}

export default function SpieltagswertungKurz({ eingabe, gameState, preview, matchdayId, weiter, onErgebnis, onSchliessen, onTeam, tastaturGesperrt = false }: SpieltagswertungKurzProps) {
  const zustand = gameState.seasonState;
  const zeilen = useMemo(() => baueWertungsZeilen(eingabe), [eingabe]);
  const ich = eingabe.ownTeamId;

  const bilanz = useMemo(() => summiereSaisonBilanz(gameState, gameState.season.id), [gameState]);
  const teams = useMemo(() => {
    const map = new Map<string, Team>();
    for (const z of zeilen) {
      const b = bilanz?.get(z.teamId);
      map.set(z.teamId, {
        zeile: z,
        teamId: z.teamId,
        name: z.name,
        logoUrl: z.logoUrl,
        istEigen: z.istEigen,
        mensch: z.mensch,
        liga: z.liga,
        rang: z.nachRang,
        vor: z.vorRang,
        punkte: z.nachPunkte,
        vorPunkte: z.vorPunkte,
        heute: z.gesamt,
        d: [kurzSeite(z.d1), kurzSeite(z.d2)],
        karten: [kartenVonTeam(gameState, z.teamId, matchdayId, "d1"), kartenVonTeam(gameState, z.teamId, matchdayId, "d2")],
        bil: b ? formatiereBilanz(b) : null,
      });
    }
    return map;
  }, [zeilen, bilanz, gameState, matchdayId]);

  // Die Seite liegt wie die Arena-Vollfläche neben der Navigation; dieselbe Messung wie dort.
  const wurzelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const messen = () => {
      const el = wurzelRef.current;
      if (!el) return;
      const kante = messeNavigationsKante();
      if (kante != null) el.style.setProperty("--arena-links", `${kante > 0 ? kante + 8 : 0}px`);
      el.style.setProperty("--sw-rechts-frei", `${messeRechtsFrei()}px`);
    };
    messen();
    window.addEventListener("resize", messen);
    const leiste = document.querySelector(".foundation-sidebar");
    const beobachter = typeof ResizeObserver === "function" && leiste ? new ResizeObserver(messen) : null;
    if (leiste) beobachter?.observe(leiste);
    // Generalprobe 23.12.: Nach der Arena-Vollfläche ist die Schiene noch weggefahren (linker Rand 0) und kommt per `transform`
    // zurück; das meldet kein ResizeObserver, die Menüleiste lag dann über dem linken Rand der Wertung.
    leiste?.addEventListener("transitionend", messen);
    const rahmen = document.querySelector(".foundation-shell-layout");
    const nachfahren: number[] = [];
    const klassen = new MutationObserver(() => {
      messen();
      nachfahren.push(window.setTimeout(messen, 450));
    });
    if (rahmen) klassen.observe(rahmen, { attributes: true, attributeFilter: ["class"] });
    if (leiste) klassen.observe(leiste, { attributes: true, attributeFilter: ["data-rail"] });
    nachfahren.push(window.setTimeout(messen, 450));
    return () => {
      window.removeEventListener("resize", messen);
      leiste?.removeEventListener("transitionend", messen);
      klassen.disconnect();
      nachfahren.forEach((t) => window.clearTimeout(t));
      beobachter?.disconnect();
    };
  }, []);

  // ---- Spielplan: Paarungen dieses und des nächsten Spieltags
  const spieltage = zustand.disciplineSchedule ?? [];
  const nr = spieltage.findIndex((s) => s.matchdayId === matchdayId) + 1;
  const heute = spieltage[nr - 1] ?? null;
  const naechster = nr > 0 ? (spieltage[nr] ?? null) : null;
  const paarungen = useMemo(() => (zustand.schedule ?? []).filter((f) => f.matchdayId === matchdayId), [zustand.schedule, matchdayId]);
  const paare = useMemo(
    () =>
      paarungen.flatMap((f): Array<KurzPaar & { heim: Team; gast: Team }> => {
        const heim = teams.get(f.homeTeamId);
        const gast = teams.get(f.awayTeamId);
        return heim && gast ? [{ heim, gast }] : [];
      }),
    [paarungen, teams],
  );
  const gegnerVon = useMemo(() => {
    const m = new Map<string, Team>();
    for (const p of paare) {
      m.set(p.heim.teamId, p.gast);
      m.set(p.gast.teamId, p.heim);
    }
    return m;
  }, [paare]);

  const disziplinInfo = (seite: "d1" | "d2") => {
    const panel = seite === "d1" ? eingabe.d1 : eingabe.d2;
    const plan = seite === "d1" ? heute?.discipline1 : heute?.discipline2;
    const id = panel?.disciplineId ?? plan?.disciplineId ?? "";
    const katalog = gameState.disciplines.find((d) => d.id === id);
    const slots = plan?.disciplineId === id ? (plan.playerCount ?? 0) : (katalog?.playerCount ?? 0);
    return {
      id,
      name: panel?.displayName ?? katalog?.name ?? id,
      slots,
      siegPunkte: siegPunkteFuer(gameState, matchdayId, slots),
      farbe: BEREICH[katalog?.category ?? ""] ?? "var(--sw-creme)",
      icon: getDisciplineIconSrc(id, panel?.displayName ?? katalog?.name ?? id),
    };
  };
  const d1 = disziplinInfo("d1");
  const d2 = disziplinInfo("d2");
  const disziplinen: [KurzDisziplin, KurzDisziplin] = [d1, d2];
  // Höchste Tagespunkte wie Saisonstand und Spielplan (Generalprobe 23.12.: „+5,5 von 4“): die große Staffel zählt mit ihrer Leiter, nicht mit 2.
  const spieltagIndex = gameState.season?.matchdayIds?.indexOf(matchdayId) ?? -1;
  const max = (spieltagIndex >= 0 ? tagespunkteMaxJeSpieltag(gameState)[spieltagIndex] : undefined) ?? d1.siegPunkte + d2.siegPunkte;

  const mein = ich ? (teams.get(ich) ?? null) : null;
  const gegner = ich ? (gegnerVon.get(ich) ?? null) : null;
  const mitLigen = [...teams.values()].some((t) => t.liga === "liga2");
  const [ligaWahl, setLigaWahl] = useSeitenStand<Liga>("wertungKurz:liga", null);
  const liga: Liga = mitLigen ? (ligaWahl ?? mein?.liga ?? "liga1") : null;
  const [ansicht, setAnsicht] = useSeitenStand<"tabelle" | "spiele">("wertungKurz:ansicht", "tabelle");
  const [sort, setSort] = useState<{ spalte: Spalte; dir: 1 | -1 }>({ spalte: "rang", dir: 1 });
  const [wahl, setWahl] = useState<string | null>(null);

  const teamsVon = (l: Liga) => [...teams.values()].filter((t) => !mitLigen || t.liga === l);
  const ligaTeams = teamsVon(liga);
  const offen = eingabe.rangOffen ?? null;

  const zonenVon = (l: Liga, groesse: number): KurzZonen => {
    if (!mitLigen) return { abstiegVon: null, aufstiegBis: null, playoff: null };
    if (aufstiegPlayoffFuer(gameState, matchdayId) === "neu" && groesse >= PLAYOFF_MIN_LIGA) {
      const p = playoffPlaetze(groesse);
      return l === "liga2"
        ? { abstiegVon: null, aufstiegBis: p.liga2AufstiegBis, playoff: [p.liga2PlayoffVon, p.liga2PlayoffBis] }
        : { abstiegVon: p.liga1AbstiegVon, aufstiegBis: null, playoff: [p.liga1PlayoffVon, p.liga1PlayoffBis] };
    }
    return l === "liga2" ? { abstiegVon: null, aufstiegBis: RELEGATION_COUNT, playoff: null } : { abstiegVon: groesse - RELEGATION_COUNT + 1, aufstiegBis: null, playoff: null };
  };

  // ---- Punkte je Spieltag (Saison bisher)
  const tageVon = (teamId: string): number[] => {
    const gebucht = new Set((zustand.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id && r.status === "preview_applied").map((r) => r.id));
    const je = new Map<string, number>();
    for (const r of zustand.disciplineResults ?? []) {
      if (r.teamId !== teamId || !gebucht.has(r.matchdayResultId) || typeof r.teamPoints !== "number") continue;
      je.set(r.matchdayResultId, (je.get(r.matchdayResultId) ?? 0) + r.teamPoints);
    }
    return spieltage.flatMap((s) => {
      const id = [...je.keys()].find((k) => k.endsWith(`__${s.matchdayId}`));
      return id ? [je.get(id)!] : [];
    });
  };

  // ---- der eine Weiter-Knopf
  const naechstePaarung = naechster && ich ? (zustand.schedule ?? []).find((f) => f.matchdayId === naechster.matchdayId && (f.homeTeamId === ich || f.awayTeamId === ich)) : null;
  const heim = naechstePaarung?.homeTeamId === ich;
  const naechsterGegner = naechstePaarung ? (teams.get(heim ? naechstePaarung.awayTeamId : naechstePaarung.homeTeamId) ?? null) : null;
  const weiterText = naechster ? `Weiter: Spieltag ${nr + 1}` : "Weiter";
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      // Liegt die Arena als Vollfläche darüber, gehört die Tastatur ihr.
      if (tastaturGesperrt || document.querySelector("[data-oly-arena-voll]")) return;
      if (e.key === "Escape") {
        onSchliessen();
        return;
      }
      if (e.code !== "Space" || e.repeat) return;
      const ziel = e.target as HTMLElement | null;
      if (ziel && /^(INPUT|TEXTAREA|SELECT)$/.test(ziel.tagName)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (weiter && !weiter.gesperrt && !weiter.laeuft) weiter.onWeiter();
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [weiter, onSchliessen, tastaturGesperrt]);

  // ---- meine zwei Spiele, kurz erklärt (derselbe Satz wie im Reiter „Warum“)
  // Vierergruppe bzw. Große Staffel: dasselbe Vergleichsteam wie die Arena (Gruppensieger bzw. der Zweite), nicht der Spieltagsgegner.
  const vergleichVon = (i: 0 | 1) => {
    if (!mein) return null;
    const gruppe = (i === 0 ? mein.zeile.d1 : mein.zeile.d2).gruppe;
    if (!gruppe) {
      const a = mein.d[i].ausgang;
      return gegner ? { team: gegner, inGruppe: false, platz: null, ausgang: a === "s" ? ("links" as const) : a === "n" ? ("rechts" as const) : a === "u" ? ("remis" as const) : null } : null;
    }
    const reihe = gruppe.teamIds.map((teamId) => ({ teamId, platz: (i === 0 ? teams.get(teamId)?.zeile.d1 : teams.get(teamId)?.zeile.d2)?.gruppe?.platz ?? null }));
    const v = gruppenVergleich(reihe, mein.teamId);
    const team = v ? teams.get(v.rechtsId) : null;
    return v && team ? { team, inGruppe: true, platz: v.platz, ausgang: v.ausgang } : null;
  };
  const warumSatz = (i: 0 | 1): string | null => {
    const v = vergleichVon(i);
    if (!mein || !v) return null;
    const d = i === 0 ? d1 : d2;
    const daten = baueWarumDaten({ gameState, preview, matchdayId, disciplineId: d.id, teamIds: [mein.teamId, v.team.teamId], ownTeamId: mein.teamId });
    const seite = (t: Team): WarumSeite | null => {
      const x = daten[t.teamId];
      return x ? { teamId: t.teamId, name: t.name, kurz: t.zeile.code, daten: x, spieler: x.spieler } : null;
    };
    const links = seite(mein);
    const rechts = seite(v.team);
    if (!links || !rechts) return null;
    return baueWarum({ links, rechts, ich: "links", ausgang: v.ausgang, platz: v.platz, disziplin: d.name })?.satz ?? null;
  };

  const eigeneLiga = mein ? teamsVon(mein.liga) : ligaTeams;
  const punkte = (t: Team) => (t.punkte == null ? "–" : kommaZahl(t.punkte));

  // ------------------------------------------------------------ Kopf und Band ------------------------------------------------------------
  const kopf = (
    <header className="sw-kopf">
      <div className="sw-tag">
        <b>Spieltag {nr > 0 ? nr : ""}</b>
        <small>von {spieltage.length}</small>
      </div>
      <div className="sw-schritte">
        {[d1, d2].map((d, i) => (
          <button key={d.id} type="button" className="sw-schritt sw-fertig" title="Ergebnis des eigenen Spiels noch einmal ansehen" data-testid={`spieltagswertung-schritt-${i + 1}`} onClick={() => onErgebnis(d.id)}>
            <i>✓</i>
            <div>
              <b>Disziplin {i + 1}</b>
              <small>{d.name}</small>
            </div>
          </button>
        ))}
        <div className="sw-schritt sw-aktiv">
          <i>3</i>
          <div>
            <b>Spieltagswertung</b>
            <small>Tabelle und Ausblick</small>
          </div>
        </div>
      </div>
      {mein ? (
        <div className="sw-steuert">
          <small>DU STEUERST</small>
          <b><TeamLink id={mein.teamId} als="span">{mein.name}</TeamLink></b>
        </div>
      ) : null}
      <span className="sw-frei" />
      {weiter ? (
        <button type="button" className="sw-weiter" data-testid="arena-finish-matchday" disabled={weiter.gesperrt || weiter.laeuft} title={weiter.gesperrt ? "Der Host steuert die gemeinsame Anzeige" : undefined} onClick={weiter.onWeiter}>
          <div>
            <b>{weiter.laeuft ? "schaltet weiter …" : weiter.label ?? weiterText}</b>
            <small>{naechsterGegner ? `${heim ? "Heim" : "Auswärts"} gegen ${naechsterGegner.name}` : naechster ? "Nächster Spieltag" : "Zum Saisonstand"}</small>
          </div>
          <kbd>Leertaste</kbd>
          <span className="sw-pf">→</span>
        </button>
      ) : (
        <button type="button" className="sw-seg-zu" onClick={onSchliessen}>
          Schließen
        </button>
      )}
    </header>
  );

  const spielBlock = (i: 0 | 1) => {
    const d = i === 0 ? d1 : d2;
    const s = mein!.d[i];
    const a = s.ausgang ? AUSGANG[s.ausgang] : null;
    const p = i === 0 ? mein!.zeile.d1.punkte : mein!.zeile.d2.punkte;
    return (
      <div className="sw-sp" style={{ ["--kf" as string]: d.farbe }}>
        <div className="sw-dn">
          <Zeichen src={d.icon} />
          Disziplin {i + 1} · {d.name}
          <span>
            {d.slots} gegen {d.slots}
          </span>
          {d.siegPunkte >= 3 ? <i className="sw-marke sw-drei" title="Disziplin mit 5 oder 6 Spielern">Sieg zählt 3</i> : null}
        </div>
        <div className="sw-erg">
          {s.platz != null ? (
            <b className="sw-vorn">Platz {s.platz}</b>
          ) : (
            <>
              <b className={s.ausgang !== "n" ? "sw-vorn" : ""}>{s.eigen ?? "–"}</b>
              <em>:</em>
              <b className={s.ausgang !== "s" ? "sw-vorn" : ""}>{s.gegen ?? "–"}</b>
            </>
          )}
        </div>
        <div className="sw-urt">
          {a ? <b className={a[1] === "plus" ? "sw-sieg" : a[1] === "minus" ? "sw-nied" : "sw-remis"}>{a[2]}</b> : null}
          <small>{p == null ? "–" : `${p > 0 ? "+" : ""}${punkteWort(p)}`}</small>
        </div>
      </div>
    );
  };

  const tage = mein ? tageVon(mein.teamId) : [];
  const band = mein ? (
    <section className="sw-glas sw-band">
      <div className="sw-oben">
        <div className="sw-tm">
          <Wappen team={mein} />
          <div>
            <h2><TeamLink id={mein.teamId} als="span">{mein.name}</TeamLink></h2>
            <p>
              <i className="sw-marke sw-du">Dein Team</i>
              {mein.liga ? <i className="sw-marke sw-liga">{ligaName(mein.liga)}</i> : null}
            </p>
          </div>
          {gegner ? (
            <div className="sw-geg">
              <small>Spieltag {nr} gegen</small>
              <span>
                <Wappen team={gegner} />
                <b><TeamLink id={gegner.teamId} als="span">{gegner.name}</TeamLink></b>
              </span>
              <small>{gegner.rang != null ? `Platz ${gegner.rang}${gegner.liga ? ` in ${ligaName(gegner.liga)}` : ""}` : ""}</small>
            </div>
          ) : null}
        </div>
        {spielBlock(0)}
        {spielBlock(1)}
        <div className="sw-summe">
          <div>
            <small>Punkte heute</small>
            <b className="sw-t">+{kommaZahl(mein.heute)}</b>
            <span>von {max} möglichen</span>
          </div>
          <div>
            <small>Tabelle {ligaName(mein.liga)}</small>
            {offen || mein.rang == null ? (
              <>
                <b className="sw-offen" data-testid="spieltagswertung-rang-offen">{offen === "offen" ? "noch offen" : "wird gerechnet"}</b>
                <span>{mein.vor != null ? `vorher Platz ${mein.vor}` : ""}</span>
              </>
            ) : (
              <>
                <b className="sw-t">
                  {mein.rang}. <Bewegt t={mein} />
                </b>
                <span>
                  {punkte(mein)} Punkte
                  {mein.vor == null ? "" : mein.vor === mein.rang ? " · Platz gehalten" : ` · vorher Platz ${mein.vor}`}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="sw-unten">
        <div className="sw-fazit">
          <h2>{fazit(mein, [d1.name, d2.name])}</h2>
          <span>
            Zusammen <b>+{punkteWort(mein.heute)}</b> für <TeamLink id={mein.teamId} als="span">{mein.name}</TeamLink> gebucht
          </span>
        </div>
        <div className="sw-verlauf">
          {tage.length ? <small>Saison bisher</small> : null}
          {tage.slice(-6).map((p, i, a) => (
            <div key={i} className={i === a.length - 1 ? "sw-heute" : ""}>
              <small>SPIELTAG {tage.length - a.length + i + 1}</small>
              <b>{punkteWort(p)}</b>
            </div>
          ))}
          {mein.bil ? (
            <span className="sw-bil" title="Siege mit 3 Punkten, Siege mit 2 Punkten, Unentschieden, Niederlagen">
              Bilanz <b className="sw-t">{mein.bil}</b> {dreiPunkteFuer(gameState, matchdayId) === "neu" ? "(3P-2P-U-N)" : ""}
            </span>
          ) : null}
        </div>
        <div className="sw-tagrang">
          <small>Tageswertung {ligaName(mein.liga)}</small>
          <b>Platz {mein.zeile.ligaRang ?? "–"}</b> <span>von {eigeneLiga.length} nach Punkten heute</span>
        </div>
      </div>
    </section>
  ) : null;

  // ------------------------------------------------------------ Tafel A: Tabelle oder Begegnungen ------------------------------------------------------------
  const sortWert: Record<Spalte, (t: Team) => number | string> = {
    rang: (t) => t.rang ?? t.vor ?? 999,
    bew: (t) => -(bewegung(t) ?? -999),
    name: (t) => t.name,
    d1: (t) => -(t.zeile.d1.punkte ?? -1),
    d2: (t) => -(t.zeile.d2.punkte ?? -1),
    heute: (t) => -t.heute,
    pkt: (t) => -(t.punkte ?? t.vorPunkte ?? 0),
    bil: (t) => -(t.bil ? t.bil.split("-").reduce((s, v, i) => s + Number(v) * [1000, 100, 1, 0][i]!, 0) : 0),
  };
  const sortiert = [...ligaTeams].sort((a, b) => {
    const x = sortWert[sort.spalte](a);
    const y = sortWert[sort.spalte](b);
    return ((typeof x === "string" ? x.localeCompare(y as string, "de") : x - (y as number)) || (a.rang ?? a.vor ?? 999) - (b.rang ?? b.vor ?? 999)) * sort.dir;
  });
  const h = (spalte: Spalte, inhalt: React.ReactNode, klasse = "", titel?: string, farbe?: string) => (
    <button
      type="button"
      className={`${klasse} ${sort.spalte === spalte ? "sw-an" : ""}`}
      title={titel}
      style={farbe ? { ["--kf" as string]: farbe } : undefined}
      aria-pressed={sort.spalte === spalte}
      onClick={() => setSort((s) => (s.spalte === spalte ? { spalte, dir: s.dir === 1 ? -1 : 1 } : { spalte, dir: 1 }))}
    >
      {inhalt}
      {sort.spalte === spalte ? (sort.dir > 0 ? " ▾" : " ▴") : ""}
    </button>
  );
  const dKopf = (d: typeof d1) => (
    <>
      <Zeichen src={d.icon} />
      {d.name}
      {d.siegPunkte >= 3 ? <i className="sw-gruen-m">3 P</i> : null}
    </>
  );
  // Form, Karte und Kapitän im Hinweis sind die gebuchten Werte (nicht die Vorschau-Schätzung der Seiten-Summen).
  const zerlegung = [d1.id, d2.id].map((disciplineId) => zerlegungJeTeam({ gameState, preview, matchdayId, disciplineId }));
  const zellTitel = (t: Team, i: 0 | 1) => {
    const s = i === 0 ? t.zeile.d1 : t.zeile.d2;
    const karten = t.karten[i].length
      ? t.karten[i].map((k) => `${k.wert > 0 ? "Pluskarte" : "Minuskarte"} ${FARBNAME[k.farbe] ?? ""} ${vz(k.wert)} (von ${k.spieler})`).join(", ")
      : "keine Karte gespielt";
    const offiziell = s.anzeige?.skala ?? (s.gruppe?.skala != null ? kommaZahl(s.gruppe.skala) : null);
    const mutator = mutatorAufloesung(mutatorTrefferSumme(s.spieler.map((p) => p.mutatorHits)));
    const mutatorPp = s.spieler.reduce((summe, p) => summe + (p.mutatorPp ?? 0), 0);
    const buchung = zerlegung[i]!.get(t.teamId);
    const teile = buchung?.teile ?? null;
    // Fremde Werte nur gerundet, wie im Reiter „Warum“ bei Nebel.
    const wert = (n: number) => vz(t.teamId === eingabe.ownTeamId ? n : Math.round(n));
    return [
      `${t.name}: ${karten}`,
      teile ? `Formkarte ${wert(teile.karte)} im Team-Wert` : null,
      teile ? `Form ${wert(teile.form)}` : null,
      `Kapitän: ${buchung?.kapitaen ?? "nicht gesetzt"}`,
      offiziell ? `Offizielles Ergebnis ${offiziell.replace(/\s*:\s*/, ":")}` : null,
      mutator ? mutator.lang : mutatorPp ? `Mutator ${vz(mutatorPp)}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
  };
  const zonen = zonenVon(liga, ligaTeams.length);
  const zeigeZonen = sort.spalte === "rang" && sort.dir === 1 && !offen;
  const zone = (farbe: string, text: string) => (
    <div className="sw-zone" style={{ ["--zf" as string]: farbe }}>
      <span>{text}</span>
    </div>
  );
  const playoffText = zonen.playoff ? `Playoff-Plätze ${zonen.playoff[0]} bis ${zonen.playoff[1]}` : "";
  const tabelle = (
    <div className="sw-tab">
      <div className="sw-zl sw-tk">
        {h("rang", "#", "sw-mi")}
        {h("bew", "+/−", "", "Plätze gewonnen oder verloren an diesem Spieltag")}
        {h("name", "Team")}
        {h("d1", dKopf(d1), "sw-kf", undefined, d1.farbe)}
        {h("d2", dKopf(d2), "sw-kf", undefined, d2.farbe)}
        {h("heute", "Pkt heute", "sw-mi", "Punkte für die Tabelle an diesem Spieltag, beide Disziplinen zusammen")}
        {h("pkt", "Punkte", "sw-re")}
        {h("bil", "3P-2P-U-N", "sw-re")}
      </div>
      <div className="sw-rows">
        {sortiert.map((t) => {
          const g = gegnerVon.get(t.teamId);
          return (
            <div key={t.teamId} style={{ display: "contents" }}>
              {zeigeZonen && zonen.abstiegVon === t.rang ? zone("var(--warn)", `Abstiegsplätze ${zonen.abstiegVon} bis ${ligaTeams.length}`) : null}
              {/* Liga 1: die Marke steht vor der Zone (darunter liegt, was sie nennt). Liga 2: dahinter, wie bei den Aufstiegsplätzen. */}
              {zeigeZonen && zonen.abstiegVon != null && zonen.playoff?.[0] === t.rang ? zone("var(--gold)", playoffText) : null}
              <div
                className={`sw-row sw-zl ${t.istEigen ? "sw-ich" : ""} ${wahl === t.teamId ? "sw-wahl" : ""} ${wahl && gegnerVon.get(wahl)?.teamId === t.teamId ? "sw-gegner" : ""}`}
                title={g ? `Heute gegen ${g.name}` : undefined}
                data-testid={`spieltagswertung-zeile-${t.teamId}`}
                onClick={() => setWahl((w) => (w === t.teamId ? null : t.teamId))}
              >
                <span className="sw-rg">{t.rang ?? <i className="sw-offen-z">…</i>}</span>
                <span className="sw-bw">
                  <Bewegt t={t} />
                </span>
                <span
                  className="sw-team"
                  onClick={
                    onTeam
                      ? (e) => {
                          e.stopPropagation();
                          onTeam(t.teamId);
                        }
                      : undefined
                  }
                >
                  <Wappen team={t} />
                  <b><TeamLink id={t.teamId} als="span">{t.name}</TeamLink></b>
                  {t.istEigen ? <i className="sw-marke sw-du">Du</i> : t.mensch ? <i className="sw-marke sw-liga">{t.mensch}</i> : null}
                </span>
                {([0, 1] as const).map((i) => {
                  const s = t.d[i];
                  const a = s.ausgang ? AUSGANG[s.ausgang] : null;
                  return (
                    <span key={i} className="sw-dz" title={zellTitel(t, i)}>
                      <i className={`sw-sn ${a ? `sw-${a[1]}` : "sw-null"}`}>{a ? a[0] : "·"}</i>
                      <span className="sw-er">
                        <Stand s={s} />
                      </span>
                      <Pips karten={t.karten[i]} />
                    </span>
                  );
                })}
                <span className="sw-ht" title={`${d1.name} ${kommaZahl(t.zeile.d1.punkte ?? 0)} + ${d2.name} ${kommaZahl(t.zeile.d2.punkte ?? 0)}`}>
                  <Heute n={t.heute} max={max} />
                </span>
                <span className="sw-pkt">{punkte(t)}</span>
                <span className="sw-bl">{t.bil ?? "–"}</span>
              </div>
              {zeigeZonen && zonen.aufstiegBis === t.rang ? zone("var(--gut)", `Aufstiegsplätze 1 bis ${zonen.aufstiegBis}`) : null}
              {zeigeZonen && zonen.aufstiegBis != null && zonen.playoff?.[1] === t.rang ? zone("var(--gold)", playoffText) : null}
            </div>
          );
        })}
      </div>
    </div>
  );

  const ligaPaare = paare.filter((p) => !mitLigen || p.heim.liga === liga);
  const eigenesZuerst = [...ligaPaare].sort(
    (a, b) =>
      Number(b.heim.istEigen || b.gast.istEigen) - Number(a.heim.istEigen || a.gast.istEigen) ||
      Math.min(a.heim.rang ?? 999, a.gast.rang ?? 999) - Math.min(b.heim.rang ?? 999, b.gast.rang ?? 999),
  );
  const bgTeam = (t: Team, li: boolean) => (
    <span className={`sw-bgt ${li ? "sw-li" : ""}`}>
      <Wappen team={t} />
      <span>
        <b><TeamLink id={t.teamId} als="span">{t.name}</TeamLink></b>
        <small>
          {t.rang != null ? `Platz ${t.rang} ` : ""}
          {bewegung(t) ? <Bewegt t={t} /> : null} · {punkte(t)} Punkte
        </small>
      </span>
    </span>
  );
  const begegnungen = (
    <div className="sw-tab">
      <div className="sw-bg sw-tk">
        <span>Heim</span>
        <span style={{ color: d1.farbe }}>
          <Zeichen src={d1.icon} />
          {d1.name}
        </span>
        <span style={{ color: d2.farbe }}>
          <Zeichen src={d2.icon} />
          {d2.name}
        </span>
        <span>Punkte heute</span>
        <span>Gast</span>
      </div>
      <div className="sw-rows">
        {eigenesZuerst.map(({ heim: a, gast: b }) => (
          <div
            key={a.teamId}
            className={`sw-row sw-bg ${a.istEigen || b.istEigen ? "sw-ich" : ""} ${wahl === a.teamId || wahl === b.teamId ? "sw-wahl" : ""}`}
            data-testid="spieltagswertung-begegnung"
            onClick={() => setWahl((w) => (w === a.teamId ? null : a.teamId))}
          >
            {bgTeam(a, true)}
            {([0, 1] as const).map((i) => (
              <span key={i} className="sw-bge" title={`${zellTitel(a, i)}\n${zellTitel(b, i)}`}>
                <Stand s={a.d[i]} />
                <small className="sw-bk">
                  <Pips karten={a.karten[i]} />:<Pips karten={b.karten[i]} />
                </small>
              </span>
            ))}
            <span className="sw-bgp">
              {kommaZahl(a.heute)}
              <i>:</i>
              {kommaZahl(b.heute)}
            </span>
            {bgTeam(b, false)}
          </div>
        ))}
        {eigenesZuerst.length === 0 ? <div className="sw-fuss">Für diesen Spieltag gibt es keine Paarungen im Spielplan.</div> : null}
      </div>
    </div>
  );

  const gewaehlt = wahl ? (teams.get(wahl) ?? null) : null;
  const gewaehltGegner = wahl ? (gegnerVon.get(wahl) ?? null) : null;
  const fuss =
    gewaehlt && gewaehltGegner ? (
      <div className="sw-fuss">
        <b><TeamLink id={gewaehlt.teamId} als="span">{gewaehlt.name}</TeamLink></b> gegen <b><TeamLink id={gewaehltGegner.teamId} als="span">{gewaehltGegner.name}</TeamLink></b>
        {([0, 1] as const).map((i) => (
          <span key={i}>
            <em>·</em>
            {(i === 0 ? d1 : d2).name} <Stand s={gewaehlt.d[i]} />, Karten <Pips karten={gewaehlt.karten[i]} /> : <Pips karten={gewaehltGegner.karten[i]} />
          </span>
        ))}
        <em>·</em>Punkte heute {kommaZahl(gewaehlt.heute)} : {kommaZahl(gewaehltGegner.heute)}
      </div>
    ) : (
      <div className="sw-fuss">
        {ansicht === "tabelle" ? (
          <>
            <i className="sw-sn sw-plus">S</i> Sieg <i className="sw-sn sw-null">U</i> Remis <i className="sw-sn sw-minus">N</i> Niederlage
            <em>·</em>
          </>
        ) : (
          <>
            Die fette Zahl hat gewonnen<em>·</em>
          </>
        )}
        Formkarten in Kartenfarbe: <i className="sw-kp sw-blue sw-plus-k">+2</i> Pluskarte, <i className="sw-kp sw-red">−2</i> Minuskarte, – keine
        {d1.siegPunkte > 2 || d2.siegPunkte > 2 ? (
          <>
            <em>·</em>
            <span style={{ color: "var(--drei-punkte)", fontWeight: 700 }}>3 P</span> Sieg zählt 3 Punkte
          </>
        ) : null}
        {ansicht === "tabelle" ? (
          <>
            <em>·</em>Pkt heute: <Heute n={max} max={max} /> alle geholt bis <Heute n={0} max={max} />
          </>
        ) : null}
      </div>
    );

  const tafelA = (
    <section className="sw-pan">
      <div className="sw-pk">
        <h2>
          {ansicht === "tabelle" ? "Tabelle" : "Begegnungen"} {mitLigen ? ligaName(liga) : ""}
        </h2>
        <small>{offen ? "Die Plätze werden gerechnet, sobald beide Disziplinen gebucht sind" : `nach Spieltag ${nr} von ${spieltage.length} · beide Disziplinen gewertet`}</small>
        <span className="sw-frei" />
        <div className="sw-seg" role="group" aria-label="Ansicht wählen">
          <button type="button" className={ansicht === "tabelle" ? "sw-an" : ""} aria-pressed={ansicht === "tabelle"} onClick={() => setAnsicht("tabelle")}>
            Tabelle
          </button>
          <button type="button" className={ansicht === "spiele" ? "sw-an" : ""} aria-pressed={ansicht === "spiele"} data-testid="spieltagswertung-ansicht-begegnungen" onClick={() => setAnsicht("spiele")}>
            Begegnungen
          </button>
        </div>
        {mitLigen ? (
          <div className="sw-seg" role="group" aria-label="Liga wählen">
            {(["liga1", "liga2"] as const).map((l) => (
              <button key={l} type="button" className={liga === l ? "sw-an" : ""} aria-pressed={liga === l} onClick={() => setLigaWahl(l)}>
                {ligaName(l)}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {ansicht === "tabelle" ? tabelle : begegnungen}
      {fuss}
    </section>
  );

  // ------------------------------------------------------------ Tafel B: der Spieltag in der Liga ------------------------------------------------------------
  const { auf, ab } = aufUndAbsteiger(ligaTeams);
  const wichtig = wichtigeErgebnisse(
    ligaPaare.filter((p) => !p.heim.istEigen && !p.gast.istEigen),
    disziplinen,
  );
  const voll = ligaTeams.filter((t) => t.heute >= max && max > 0).sort((a, b) => (a.rang ?? 999) - (b.rang ?? 999));
  const leer = ligaTeams.filter((t) => t.heute === 0).sort((a, b) => (a.rang ?? 999) - (b.rang ?? 999));
  const bz = (t: KurzTeam) => (
    <button type="button" key={t.teamId} className="sw-bwz" onClick={() => setWahl(t.teamId)}>
      <Wappen team={teams.get(t.teamId)!} />
      <b><TeamLink id={t.teamId} als="span">{t.name}</TeamLink></b>
      <span>→ {t.rang}.</span>
      <Bewegt t={t} />
    </button>
  );
  const platzText = (t: KurzTeam) =>
    t.rang == null ? null : t.vor == null || t.vor === t.rang ? (
      `Platz ${t.rang}${t.vor === t.rang ? " gehalten" : ""}`
    ) : (
      <>
        Platz {t.vor} → {t.rang} <Bewegt t={t} />
      </>
    );
  const miniListe = (liste: Team[]) =>
    liste.length === 0 ? (
      "niemand"
    ) : (
      <>
        {liste.slice(0, 7).map((t) => (
          <span key={t.teamId} title={t.name}>
            <Wappen team={t} />
          </span>
        ))}
        {liste.length > 7 ? `+${liste.length - 7}` : null}
      </>
    );
  const tafelB = (
    <section className="sw-pan">
      <div className="sw-pk">
        <h2>Der Spieltag{mitLigen ? ` in ${ligaName(liga)}` : ""}</h2>
        <span className="sw-frei" />
        {mein && (!mitLigen || liga === mein.liga) ? <small>ohne dein eigenes Spiel</small> : null}
      </div>
      <div className="sw-inh">
        <div className="sw-schlag" data-testid="spieltagswertung-schlagzeile">
          <p className="sw-kl">An der Spitze</p>
          <p className="sw-txt">{offen ? "Die Tabelle wird gerechnet." : schlagzeile(ligaTeams, max)}</p>
        </div>
        <div className="sw-zwei">
          <div>
            <p className="sw-kl">Aufsteiger des Spieltags</p>
            {offen ? <span className="sw-offen-z">wird gerechnet</span> : auf.length ? auf.map(bz) : <span className="sw-offen-z">niemand</span>}
          </div>
          <div>
            <p className="sw-kl">Absteiger des Spieltags</p>
            {offen ? <span className="sw-offen-z">wird gerechnet</span> : ab.length ? ab.map(bz) : <span className="sw-offen-z">niemand</span>}
          </div>
        </div>
        <div className="sw-erl">
          {wichtig.length ? <p className="sw-kl">Wichtige Ergebnisse · Punkte heute</p> : null}
          <div className="sw-liste">
            {wichtig.map(({ heim: a, gast: b, art, satz }) => (
              <button type="button" key={a.teamId} className={`sw-ek ${wahl === a.teamId || wahl === b.teamId ? "sw-wahl" : ""}`} onClick={() => setWahl(a.teamId)}>
                <span className="sw-art">
                  {art}
                  <span title={satz}>{satz}</span>
                </span>
                <span className="sw-paar">
                  <span className="sw-tn sw-re">
                    <Wappen team={teams.get(a.teamId)!} />
                    <b><TeamLink id={a.teamId} als="span">{a.name}</TeamLink></b>
                  </span>
                  <span className="sw-pz">
                    {kommaZahl(a.heute)}
                    <i>:</i>
                    {kommaZahl(b.heute)}
                  </span>
                  <span className="sw-tn">
                    <Wappen team={teams.get(b.teamId)!} />
                    <b><TeamLink id={b.teamId} als="span">{b.name}</TeamLink></b>
                  </span>
                </span>
                <span className="sw-de">
                  <span className="sw-li">{platzText(a)}</span>
                  <span className="sw-mi">
                    {([0, 1] as const).map((i) => {
                      const icon = (i === 0 ? d1 : d2).icon;
                      return (
                        <span key={i}>
                          <Zeichen src={icon} />
                          <Stand s={a.d[i]} />
                        </span>
                      );
                    })}
                  </span>
                  <span className="sw-rt">{platzText(b)}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="sw-zaehl">
          <div>
            <b>Alle {max} Punkte:</b>
            {miniListe(voll)}
          </div>
          <div>
            <b>Ohne Punkt:</b>
            {miniListe(leer)}
          </div>
        </div>
      </div>
    </section>
  );

  // ------------------------------------------------------------ Tafel C: für mich ------------------------------------------------------------
  const saetze = mein ? saetzeFuer(mein, eigeneLiga, disziplinen, zonenVon(mein.liga, eigeneLiga.length)) : [];
  const fett = (s: string) => s.split("**").map((teil, i) => (i % 2 ? <b key={i}>{teil}</b> : teil));
  const gegnerTage = naechsterGegner ? tageVon(naechsterGegner.teamId) : [];
  const naechsteDisziplinen = naechster
    ? [naechster.discipline1, naechster.discipline2].flatMap((p) => {
        if (!p) return [];
        const katalog = gameState.disciplines.find((d) => d.id === p.disciplineId);
        const name = katalog?.name ?? p.disciplineId;
        return { id: p.disciplineId, name, slots: p.playerCount, siegPunkte: gebuchteSiegPunkte(gameState, naechster.matchdayId, p.disciplineId, p.playerCount), farbe: BEREICH[katalog?.category ?? ""] ?? "var(--creme)", icon: getDisciplineIconSrc(p.disciplineId, name) };
      })
    : [];
  const tafelC = (
    <section className="sw-pan">
      <div className="sw-pk">
        <h2>Für <TeamLink id={mein?.teamId} als="span">{mein?.name ?? "dein Team"}</TeamLink></h2>
        <span className="sw-frei" />
        {mein?.liga ? <small>{ligaName(mein.liga)}</small> : null}
      </div>
      <div className="sw-inh sw-mein">
        {mein ? (
          <>
            <div className="sw-block">
              <p className="sw-kl">Deine zwei Spiele, kurz erklärt</p>
              {([0, 1] as const).map((i) => {
                const d = i === 0 ? d1 : d2;
                const s = mein.d[i];
                const a = s.ausgang ? AUSGANG[s.ausgang] : null;
                const satz = warumSatz(i);
                const v = vergleichVon(i);
                return (
                  <button type="button" key={d.id} className="sw-ms" style={{ ["--kf" as string]: d.farbe }} data-testid={`spieltagswertung-mein-spiel-${i + 1}`} onClick={() => onErgebnis(d.id)}>
                    <span className="sw-k1">
                      <Zeichen src={d.icon} />
                      <b>{d.name}</b>
                      <span>
                        <Stand s={s} />
                      </span>
                      {a ? <i className={`sw-${a[1]}`}>{a[2]}</i> : null}
                    </span>
                    <span className="sw-tx">
                      {satz ? `${satz} ` : ""}
                      {v ? kartenSatzKurz(mein.karten[i], v.team.karten[i], v.inGruppe ? v.team.name : null) : ""}
                    </span>
                    <span className="sw-k2">
                      Du <Pips karten={mein.karten[i]} />
                      {v ? (
                        <span className="sw-tr">
                          <TeamLink id={v.team.teamId} als="span">{v.team.name}</TeamLink> <Pips karten={v.team.karten[i]} />
                        </span>
                      ) : null}
                    </span>
                    <span className="sw-mehr">Genauer ansehen →</span>
                  </button>
                );
              })}
            </div>
            <div className="sw-block">
              <p className="sw-kl">Was der Spieltag für dich heißt</p>
              <ul className="sw-saetze">
                {saetze.map((s, i) => (
                  <li key={i}>
                    <span>{fett(s)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : null}
      </div>
      {naechster ? (
        <div className="sw-next">
          <p className="sw-kl">
            Als Nächstes · Spieltag {nr + 1}
            {naechstePaarung ? ` · ${heim ? "Heimspiel" : "Auswärtsspiel"}` : ""}
          </p>
          {naechsterGegner ? (
            <div className="sw-gg">
              <Wappen team={naechsterGegner} />
              <div>
                <b><TeamLink id={naechsterGegner.teamId} als="span">{naechsterGegner.name}</TeamLink></b>
                <span>
                  {naechsterGegner.rang != null ? `Platz ${naechsterGegner.rang} · ` : ""}
                  {punkte(naechsterGegner)} Punkte{naechsterGegner.bil ? ` · Bilanz ${naechsterGegner.bil}` : ""}
                </span>
              </div>
              {gegnerTage.length ? (
                <div className="sw-lt">
                  <small>Punkte je Spieltag</small>
                  <span>
                    {gegnerTage.slice(-4).map((p, i, a) => (
                      <i key={i} className={i === a.length - 1 ? "sw-h" : ""}>
                        {kommaZahl(p)}
                      </i>
                    ))}
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}
          <div className="sw-dd">
            {naechsteDisziplinen.map((d) => (
              <div key={d.id} style={{ ["--kf" as string]: d.farbe }}>
                <b>
                  <Zeichen src={d.icon} />
                  {d.name}
                </b>
                <span>
                  {d.slots} gegen {d.slots} · {d.siegPunkte === 3 ? <i>Sieg zählt 3</i> : `Sieg zählt ${formatPunkte(d.siegPunkte)}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );

  return (
    <div ref={wurzelRef} className="oly-sw" data-testid="spieltagswertung" role="region" aria-label="Spieltagswertung">
      {kopf}
      {band ?? <span />}
      <main className="sw-haupt">
        {tafelA}
        {tafelB}
        {tafelC}
      </main>
    </div>
  );
}
