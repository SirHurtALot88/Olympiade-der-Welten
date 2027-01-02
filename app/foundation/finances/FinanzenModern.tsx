"use client";

/**
 * FINANZEN im Broadcast-Stil (18.11., Finanzkonzept V2). Vorlage: public/mockups/finanzen-modern-18-11.html.
 * Neu gebaut, nicht in die alte Seite eingehaengt (Chris: „genau so einbauen, nicht integrieren“): eigener Kopf mit
 * einer Kachelreihe fuer alle Ansichten (Chris, 24.12.; keine zweite Reiterzeile), Hauptpanel und Kontext-Panel
 * (Lage, Quelle, Liga). Alle Zahlen kommen aus `buildFinanzSeiteModell` (Kontoauszug, Vorstand-Freigabe, GuV-Posten) —
 * die Seite rechnet nichts ein zweites Mal. Einheit C; Gehaelter gross je Saison, klein je Spieltag.
 */

import { tiefAbHeute } from "@/lib/finance/saison-kredit-tief";
import { spieltagNummer, spieltagText } from "@/lib/season/spieltag-kennung";
import HausregelSchalter from "@/app/foundation/gespraech/HausregelSchalter";
import { KONTOAUSZUG_ART_TEXT as ART_TEXT } from "@/lib/finance/kontoauszug-art-text";
import { SeitenInfo } from "@/components/foundation/info-fenster/SeitenInfo";
import { Fragment, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import FoundationSeitenKennzahlen, { type SeitenKachel } from "@/app/foundation/shell/FoundationSeitenKennzahlen";
import { BcHero, BcReiter, BcIcon, BcSeg } from "@/components/foundation/broadcast";
import { Delta } from "@/components/foundation/broadcast/Delta";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { apronKonjunkturKurzhinweis } from "@/lib/finance/apron-konjunktur-hinweis";
import { apronKostetBringtText } from "@/lib/finance/apron-kostet-bringt";
import {
  APRON_CAP_SHARE_OF_RANK_PAYOUT,
  APRON_RATE_ZONE_1,
  APRON_RATE_ZONE_2,
} from "@/lib/season/apron-service";
import { ledgerText } from "@/lib/finance/kontoauszug-texte";
import { transferFreiAufteilung } from "@/lib/finance/transfer-frei";
import { ZINSEN, zinsProzent } from "@/lib/finance/zinsen";
import { buildOperatingGuvHoverText } from "@/lib/finance/guv-breakdown";
import { bisherKartenBloecke, guvKartenBloecke } from "@/lib/finance/posten-karte";
import { buildFinanzSeiteModell, startAufteilung, type FinanzSeiteModell, type VerlaufPunkt } from "@/lib/finance/finanzseite-modell";
import { kontoauszugReihenfolge, kontoauszugStation, type KontoauszugZeile } from "@/lib/finance/kontoauszug";
import { buildGeldflussModell } from "@/lib/finance/geldfluss-modell";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { holeArenaStand } from "@/lib/arena/arena-stand";
import { gehaltAufschluesselung, transferAufschluesselung } from "@/lib/finance/budget-aufschluesselung";
import { ALLES_PUFFER_ANTEIL, pflichtKaderFuer, stufeFuerVertrauen, vereinbarterGehaltsTopf, vorstandBereichText, vorstandStufenBereiche, vorstandStufenFuer, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { gehaltsgeldAusStand } from "@/lib/finance/gehaltsgeld";
import { gehaltsWunschFuer, wunschSatz, type GehaltsWunsch } from "@/lib/finance/liga-geld";
import { gehaltAusKasseTeile, gehaltUndAbloeseWahlweise } from "@/lib/finance/gehalt-aus-kasse";
import { erloesFolgtFreigabe, verkaufserloeseFreiAnteil } from "@/lib/market/transferfenster-gemeinsam";
import { vorstandFordertAlleAufEineKarte } from "@/lib/finance/vorstand-budget-aktionen";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import type { FinanceLeagueTableRow, FinancesViewModel } from "@/lib/foundation/finances/finances-types";
import type { SalaryFactorOutlook } from "@/lib/foundation/finances/salary-factor-outlook";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { sponsorCashStand } from "@/lib/sponsors/sponsor-cash-stand";
import { tvGeldNotiz } from "@/lib/sponsors/tv-geld";
import { sponsorWappenPfadFuer } from "@/lib/sponsor/sponsor-wappen";
import { SponsorWappen } from "@/components/foundation/sponsor/SponsorWappen";

import ArenaAnsicht from "./ArenaAnsicht";
import { hoereAufSeitenReiter } from "@/lib/foundation/seiten-reiter-anfrage";
import { OffeneBoni } from "./OffeneBoni";
import { GeldflussGrafik } from "./GeldflussGrafik";
import { PostenKarte } from "./PostenKarte";
import { vorstandKachel } from "./VorstandKachel";
import { faktorKachel } from "./FaktorKachel";
import type { ArenaAktionFn } from "@/lib/arena/arena-aktion-typen";

import FinanzenKredite, { FinanzenKreditKopfRechts, type KreditAbloeseFn, type KreditAufnahmeFn } from "./FinanzenKredite";
import { getTeamOutstandingDebt } from "@/lib/finance/loan-service";

import "./finanzen-modern.css";

export type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

export type FinanzenModernProps = {
  gameState: GameState;
  teamId: string | null;
  finanzen: FinancesViewModel;
  leagueTable: FinanceLeagueTableRow[];
  salaryFactorOutlook: SalaryFactorOutlook;
  onOpenTeam?: (teamId: string) => void;
  /** Schreibweg (laeuft serverseitig durch den Raum-Schreibschutz). Fehlt er oder darf der Manager nicht, ist die Seite nur lesbar. */
  onVorstandAktion?: VorstandAktionFn;
  /** Arena (22.11.): Ausbau von Hand und Dauerkarten (Server-Schreibweg `/api/arena`). */
  onArenaAktion?: ArenaAktionFn;
  /** Springt ins Office (Reiter Gespräch): dort laufen Rücklage anzapfen und „Alles auf eine Karte“ jetzt. */
  onOpenOffice?: () => void;
  kannVerwalten?: boolean;
  /** Schreibweg Kredit aufnehmen und ablösen (Reiter Kredite); beide laufen serverseitig durch den Raum-Schreibschutz. */
  onKreditAufnehmen?: KreditAufnahmeFn;
  saveId?: string;
  onKreditAbloesen?: KreditAbloeseFn;
  /** Reiter, mit dem die Seite aufgeht (Tests und Sprunglinks); sonst die Übersicht. */
  startAnsicht?: FinanzenAnsicht;
  startKontext?: FinanzenKontextReiter;
};

export type FinanzenAnsicht = "uebersicht" | "geldfluss" | "kontoauszug" | "budgets" | "sponsor" | "guv" | "apron" | "arena" | "kredite";
type Ansicht = FinanzenAnsicht;
export type FinanzenKontextReiter = "lage" | "quelle" | "liga";
type KontextReiter = FinanzenKontextReiter;

const MINUS = "−";

function zahl(v: number, stellen = 1): string {
  const n = Number.isFinite(v) ? v : 0;
  const t = Math.abs(n).toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
  return n < 0 && Number(t.replace(",", ".").replace(/[^\d.]/g, "")) !== 0 ? `${MINUS}${t}` : t;
}

/** Abstand zur 1. Apron-Linie in Worten: „2,3 darunter“ bzw. „1,5 darüber“. */
function apronAbstandText(abstand: number): string {
  if (Math.abs(abstand) < 0.05) return "auf der Linie";
  return `${zahl(Math.abs(abstand), 1)} ${abstand < 0 ? "darunter" : "darüber"}`;
}
const C = (v: number, stellen = 1) => `${zahl(v, stellen)} C`;
function Cv(v: number, stellen = 1): string {
  const t = zahl(Math.abs(v), stellen);
  if (Math.abs(v) < 0.05) return `±0 C`;
  return `${v > 0 ? "+" : MINUS}${t} C`;
}
// Zwei Klassen (`bc-delta` + Ton), damit Seitenregeln die Farbe nicht schlucken (Delta-Baustein).
const vz = (v: number) => (v > 0.004 ? "bc-delta bc-plus" : v < -0.004 ? "bc-delta bc-minus" : "bc-delta bc-null");
const klemme = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const PHASEN_TEXT: Record<string, string> = {
  hoch: "hoch",
  standard: "Standard",
  niedrig: "niedrig",
  knapp: "knapp",
  sparauflage: "Sparauflage",
};

function Zeile({ l, w, ton, sum }: { l: ReactNode; w: ReactNode; ton?: string; sum?: boolean }) {
  return (
    <div className={`fin-zl${sum ? " is-sum" : ""}`}>
      <span>{l}</span>
      <strong className={`bc-t${ton ? ` bc-delta ${ton}` : ""}`}>{w}</strong>
    </div>
  );
}

/** Gehaltsbudget im Startdraft: der Wunsch des Vorstands, was davon belegt ist, und die Rechnung dahin. */
function GehaltsWunschKarte({ wunsch: w, herleitung: h, spieltage }: { wunsch: GehaltsWunsch; herleitung: VorstandBudgetStand["herleitung"]; spieltage: number }) {
  return (
    <div className="fin-in" data-testid="fin-gehalt-wunsch">
      <div className="fin-zl">
        <span className={`fin-riesig bc-t ${w.ueber > 0 ? "bc-delta bc-minus" : ""}`}>
          {zahl(w.ueber > 0 ? w.ueber : w.frei)}
          <small>
            C je Saison {w.ueber > 0 ? "über dem Wunsch" : "frei bis zum Wunsch"} · Wunsch {zahl(w.wunsch)} · {zahl(w.wunsch / spieltage)} je Spieltag
          </small>
        </span>
      </div>
      <Topf teile={[[Math.min(w.gehalt, w.wunsch), "geh"], [w.ueber, "rot"], [w.frei, "frei"]]} gesamt={Math.max(w.wunsch, w.gehalt)} marke={w.ueber > 0 ? w.wunsch : null} />
      <div className="fin-legz">
        <span>
          <i className="geh" />
          laufend {zahl(w.gehalt)} je Saison
        </span>
        <span>
          <i className="frei" />
          frei
        </span>
      </div>
      <div className="fin-herl">
        {h.tvErwartung != null ? <Zeile l={<>Erwartete TV-Gelder<small>Rechenwert nur im Draft</small></>} w={C(h.tvErwartung)} /> : null}
        <Zeile l={<>Sponsor, sicher eingeplant<small>ohne Sonderziele</small></>} w={C(h.sponsorErwartung - (h.tvErwartung ?? 0))} />
        <Zeile l={<>= feste Einnahmen<small>TV-Gelder und Sponsor</small></>} w={C(h.sponsorErwartung)} />
        <Zeile l={<>Wunsch des Vorstands<small>{w.grund}</small></>} w={C(w.wunsch)} sum />
      </div>
      <div className="fin-txt">{wunschSatz(w, C)}</div>
      {w.warnung ? <div className="fin-txt is-acht" role="alert" data-testid="fin-gehalt-warnung">{w.warnung}</div> : null}
    </div>
  );
}

function Topf({ teile, gesamt, marke }: { teile: Array<[number, string]>; gesamt: number; marke?: number | null }) {
  const g = Math.max(gesamt, 0.01);
  return (
    <div className="fin-topf" role="img" aria-label="Aufteilung des Topfes">
      {teile.map(([w, k], i) =>
        w > 0.004 ? <i key={i} className={k} style={{ width: `${klemme((w / g) * 100, 0, 100)}%` }} /> : null,
      )}
      {marke != null ? <u style={{ left: `${klemme((marke / g) * 100, 0, 100)}%` }} /> : null}
    </div>
  );
}

/* ================================================================ Kassenverlauf (Uebersicht) */

function Kassenverlauf({
  verlauf,
  gew,
  onWahl,
  jetzt,
}: {
  verlauf: VerlaufPunkt[];
  gew: number;
  onWahl: (i: number) => void;
  jetzt: number;
}) {
  const n = verlauf.length;
  const werte = verlauf.map((p) => p.kasse);
  const hi = Math.max(...werte, 1);
  const lo = Math.min(...werte, 0);
  const spanne = Math.max(hi - lo, 1);
  const obenRand = hi + spanne * 0.12;
  const untenRand = lo - spanne * 0.06;
  const y = (v: number) => ((obenRand - v) / (obenRand - untenRand)) * 100;
  const x = (i: number) => ((i + 0.5) / n) * 100;
  const gebucht = verlauf.map((p, i) => ({ p, i })).filter(({ p }) => p.gebucht || p.art === "start");
  const prog = verlauf.map((p, i) => ({ p, i })).filter(({ p }) => !p.gebucht && p.art !== "start");
  const linie = (liste: Array<{ p: VerlaufPunkt; i: number }>) => liste.map(({ p, i }) => `${x(i)},${y(p.kasse)}`).join(" ");
  const letzteGebucht = gebucht[gebucht.length - 1];
  const progLinie = letzteGebucht ? [letzteGebucht, ...prog] : prog;
  const nullY = y(0);
  const achse = [hi, (hi + lo) / 2, lo].map((v) => Math.round(v * 10) / 10);
  return (
    <>
      <div className="fin-ch" data-testid="fin-kassenverlauf">
        {achse.map((v, i) => (
          <span key={i} className="fin-ax bc-t" style={{ top: `${y(v)}%` }}>
            {zahl(v, 0)}
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {lo < 0 ? <rect x="0" y={nullY} width="100" height={100 - nullY} fill="rgba(255,96,88,.10)" /> : null}
          <line x1="0" x2="100" y1={nullY} y2={nullY} stroke="rgba(244,230,196,.3)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {gebucht.length > 1 ? (
            <>
              <polygon points={`${x(gebucht[0]!.i)},100 ${linie(gebucht)} ${x(letzteGebucht!.i)},100`} fill="rgba(242,160,61,.12)" />
              <polyline points={linie(gebucht)} fill="none" stroke="#F2A03D" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </>
          ) : null}
          {progLinie.length > 1 ? (
            <polyline points={linie(progLinie)} fill="none" stroke="#f4e6c4" strokeWidth="2" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />
          ) : null}
        </svg>
        {verlauf.map((p, i) => (
          <button
            key={p.id}
            type="button"
            className={`fin-spalte${i === jetzt ? " is-jetzt" : ""}${gew === i ? " is-gew" : ""}`}
            style={{ left: `${(i / n) * 100}%`, width: `${100 / n}%`, ["--tip-y" as string]: `${y(p.kasse)}%` }}
            aria-label={`${p.art === "ende" ? "Saisonende" : p.art === "start" ? "Start" : `Spieltag ${p.label}`}: Kasse ${C(p.kasse, 1)}`}
            data-bc-tip={`${p.art === "ende" ? "Saisonende" : p.art === "start" ? "Start" : `Spieltag ${p.label}`} · ${C(p.kasse, 1)}${p.gebucht ? "" : " (Prognose)"}`}
            onClick={() => onWahl(i)}
          />
        ))}
        {verlauf.map((p, i) => {
          const zeige = p.art !== "spieltag" || i === jetzt || (p.bewegung !== 0 && p.gebucht);
          return (
            <span key={`pt-${p.id}`}>
              <span className={`fin-pt${p.gebucht || p.art === "start" ? "" : " is-prog"}`} style={{ left: `${x(i)}%`, top: `${y(p.kasse)}%` }} />
              {zeige ? (
                <span
                  className={`fin-wt bc-t${p.gebucht || p.art === "start" ? "" : " is-prog"}${p.kasse < 0 ? " is-rot" : ""}`}
                  style={{ left: `${x(i)}%`, top: `${y(p.kasse)}%` }}
                >
                  {zahl(p.kasse, 1)}
                </span>
              ) : null}
            </span>
          );
        })}
      </div>
      <div className="fin-xl bc-t" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {verlauf.map((p, i) => (
          <span key={p.id} className={i === jetzt ? "is-jetzt" : undefined}>
            {p.art === "start" ? "Start" : p.art === "ende" ? "Ende" : p.label}
          </span>
        ))}
      </div>
    </>
  );
}

/** Hover des Startbalkens: Netto-Startkasse aufgeteilt in Budget, Käufe und Verkäufe des Startfensters. */
function startTip(zeilen: KontoauszugZeile[]): string {
  const a = startAufteilung(zeilen);
  const teile = [`Budget ${Cv(a.budget)}`, `Käufe ${Cv(a.kaeufe)}`, `Verkäufe ${Cv(a.verkaeufe)}`];
  if (Math.abs(a.rest) > 0.004) teile.push(`Sonst ${Cv(a.rest)}`);
  return ` · ${teile.join(" · ")}`;
}

function BewegungsBalken({ verlauf, gew, onWahl }: { verlauf: VerlaufPunkt[]; gew: number; onWahl: (i: number) => void }) {
  const n = verlauf.length;
  // Unten stehen nur die Buchungen (Plus und Minus je Station), nie der Startwert (Chris, 21.12.): der steht oben im Kassenverlauf und in der Kennzahl „Kasse jetzt“.
  const hoehe = (p: VerlaufPunkt) => (p.art === "start" ? 0 : (p.balken ?? p.bewegung));
  const maxBetrag = Math.max(1, ...verlauf.map((p) => Math.abs(hoehe(p))));
  return (
    <>
      <div className="fin-bal" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} data-testid="fin-bewegung">
        {verlauf.map((p, i) => {
          const w = hoehe(p);
          const h = (Math.abs(w) / maxBetrag) * 100;
          return (
            <button
              key={p.id}
              type="button"
              className={`${p.gebucht ? "" : "is-prog "}${gew === i ? "is-gew" : ""}`}
              onClick={() => onWahl(i)}
              data-bc-tip={`${p.art === "ende" ? (p.gebucht ? "Saisonabrechnung" : "Saisonabschluss (Prognose), ohne die Spieltage davor") : p.art === "start" ? "Start" : `Spieltag ${p.label}`}: ${Cv(p.art === "start" ? p.bewegung : w)}${p.gebucht ? "" : " (Prognose)"}${p.art === "start" ? ` (Startkasse, kein Balken: die Buchungen stehen ab Spieltag 1)${startTip(p.zeilen)}` : ""}`}
              aria-label={`${p.label}: ${Cv(w)}`}
            >
              {Math.abs(w) > 0.004 ? <i className={w < 0 ? "is-minus" : ""} style={{ height: `${Math.max(4, h)}%` }} /> : null}
            </button>
          );
        })}
      </div>
      <div className="fin-bn bc-t" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {verlauf.map((p) => (
          <span key={p.id} className={vz(hoehe(p))}>
            {Math.abs(hoehe(p)) < 0.005 ? "" : zahl(hoehe(p), 1)}
          </span>
        ))}
      </div>
    </>
  );
}

/** Zweite Kopfzeile (Chris 21.12.): die Kassenzahlen der Saison auf allen Reitern. Die Kasse selbst steht oben in Zeile 1 als Cash. */
function finanzKacheln(m: FinanzSeiteModell, gameState: GameState): SeitenKachel[] {
  const delta = (wert: number) => <Delta wert={wert} nk={1} suffix="C" schwelle={0.05} />;
  // Höchstens fünf Kacheln: mit Wirtschaftsfaktor stehen Einnahmen und Ausgaben in einer.
  const faktor = faktorKachel(gameState);
  const bisher = bisherKartenBloecke(m.kontoauszug.zeilen);
  const kredit = m.kontoauszug.jeArt.kredit_aufnahme ?? 0;
  const kreditFuss = kredit > 0 ? <>Kredit aufgenommen (keine Einnahme)<strong className="bc-t">{Cv(kredit)}</strong></> : undefined;
  const kacheln: SeitenKachel[] = [
    {
      id: "einnahmen",
      label: "Einnahmen bisher",
      gross: delta(m.einnahmenBisher),
      klein: "diese Saison",
      titel: "Alle Zuflüsse dieser Saison laut Kontoauszug, ohne Kredite.",
      hover: <PostenKarte titel="Einnahmen und Ausgaben bisher" bloecke={bisher} fuss={kreditFuss} />,
      testId: "fin-kachel-einnahmen",
    },
    {
      id: "ausgaben",
      label: "Ausgaben bisher",
      gross: delta(m.ausgabenBisher),
      klein: "diese Saison",
      titel: "Alle Abflüsse dieser Saison laut Kontoauszug.",
      hover: <PostenKarte titel="Ausgaben bisher" bloecke={bisher.slice(1)} />,
      testId: "fin-kachel-ausgaben",
    },
    {
      id: "guv",
      label: "GuV Prognose",
      gross: m.guvPrognose == null ? "–" : delta(m.guvPrognose),
      klein: "ganze Saison",
      titel: "Die GuV der ganzen Saison, hochgerechnet.",
      hover: m.finanzen?.guvPosten ? (
        <PostenKarte
          titel="GuV-Prognose"
          bloecke={guvKartenBloecke(m.finanzen.guvPosten)}
          fuss={<>{(m.guvPrognose ?? 0) >= 0 ? "Bleibt übrig" : "Fehlt"}<strong className={`bc-t ${(m.guvPrognose ?? 0) >= 0 ? "is-ein" : "is-aus"}`}>{Cv(m.guvPrognose ?? 0)}</strong></>}
        />
      ) : undefined,
      testId: "fin-kachel-guv",
    },
    {
      id: "saisonende",
      label: "Saisonende",
      gross: C(m.prognoseEnde, 1),
      klein: m.saisonendeGebucht ? "abgerechnet" : "Prognose Kasse",
      titel: "Die Kasse nach dem Saisonende.",
      tipp: m.saisonendeGebucht
        ? "Die Saison ist abgerechnet, das ist die Kasse nach dem Saisonende."
        : `Kasse jetzt ${Cv(m.kasse)} plus erwartete Buchungen bis Saisonende ${Cv(m.prognoseEnde - m.kasse)}: ${(m.verlauf[m.verlauf.length - 1]?.prognosePosten ?? []).map((p) => `${p.label} ${Cv(p.betrag, 1)}`).join(" · ") || "keine Posten"}.`,
      testId: "fin-kachel-saisonende",
    },
    vorstandKachel(m.stand, gameState, m.teamId),
  ];
  if (!faktor) return kacheln;
  const [einnahmen, , ...rest] = kacheln as [SeitenKachel, SeitenKachel, ...SeitenKachel[]];
  return [
    // Eine Kachel für beides: ihre Karte zeigt Einnahmen und Ausgaben.
    { ...einnahmen, klein: `Ausgaben ${Cv(m.ausgabenBisher, 1)}` },
    faktor,
    ...rest,
  ];
}

function Uebersicht({ m, gew, setGew, sponsorOhneRang }: { m: FinanzSeiteModell; gew: number; setGew: (i: number) => void; sponsorOhneRang: boolean }) {
  const jetzt = Math.min(m.verlauf.length - 2, Math.max(0, m.spieltag));
  return (
    <>
      {m.vormerk.reserviert > 0 ? (
        <div
          className="fin-hinweis"
          data-testid="fin-frei-vormerk"
          data-bc-tip={`Kasse ${C(m.kasse)} minus ${C(m.vormerk.reserviert)} für zugesagte und geplante Käufe. Gebucht wird erst im Transferfenster, der Betrag zählt aber schon gegen das Budget.`}
        >
          <b>Frei nach Zusagen</b>
          <span className="bc-t">{C(m.vormerk.frei ?? 0, 1)}</span>
        </div>
      ) : null}
      {m.finanzen?.kaderaufbau ? (
        <div className="fin-hinweis" data-testid="fin-kaderaufbau" data-bc-tip="Saison 1: der Kader wird aus dem Startbudget aufgebaut. Das ist keine Transferbilanz — die beginnt mit dem Transferfenster vor Saison 2.">
          <b>Kaderaufbau aus dem Startbudget</b>
          <span>
            Startkader {Cv(-m.finanzen.kaderaufbau.buyTotal)} ({m.finanzen.kaderaufbau.buyCount} Spieler) · Kaderaufbau {Cv(m.finanzen.kaderaufbau.net)}
            {m.finanzen.kaderaufbau.sellCount > 0 ? ` (inkl. ${m.finanzen.kaderaufbau.sellCount} Verkauf/Verkäufe vor Spieltag 1)` : ""} · Transferbilanz — (erst ab Saison 2)
          </span>
        </div>
      ) : null}
      <Kassenverlauf verlauf={m.verlauf} gew={gew} onWahl={setGew} jetzt={jetzt} />
      <div className="fin-leg" style={{ paddingTop: 0 }}>
        <span>
          <i style={{ "--pc": "#F2A03D" } as CSSProperties} />
          Kasse gebucht
        </span>
        <span>
          <i style={{ "--pc": "#f4e6c4" } as CSSProperties} />
          Prognose
        </span>
        <span>Ein- und Ausgaben je Station: Gold = Zufluss, Rot = Abfluss · „Ende“ = nur, was nach den Spieltagen noch dazukommt</span>
      </div>
      <BewegungsBalken verlauf={m.verlauf} gew={gew} onWahl={setGew} />
      <div className="fin-leg" style={{ paddingTop: 6 }}>
        <span
          data-bc-tip={
            m.jeSpieltag && sponsorOhneRang
              ? "Gehalt, Sponsor-Sockel, TV-Gelder und Gebäude werden je Spieltag gebucht (1/N). Sonderziele, Farb-Partner, Apron, Vorstandsziele und Kredit kommen am Saisonende."
              : m.jeSpieltag
              ? "Gehalt, Sponsor-Basis und Gebäude werden je Spieltag gebucht (1/N), dazu ein Rang-Abschlag von 80 % der Rangprämie beim aktuellen Platz; der Schlussausgleich folgt am Saisonende. Sonderziel-Sponsor, Apron, Vorstandsziele und Kredit kommen am Saisonende."
              : "Diese Saison bucht das Spiel Sponsor, Gehalt, Gebäude und Kredit am Saisonende; Spieltags-Buchungen gibt es nur für Transfers."
          }
        >
          So wird gebucht
        </span>
      </div>
    </>
  );
}

/* ================================================================ Kontoauszug */

/** Art-Name einer Buchung; die Spieltags-Sponsorzeile traegt unter dem Ligageld auch die TV-Gelder (siehe Zeilentext). */
const artName = (z: Pick<KontoauszugZeile, "art" | "text">): string =>
  z.art === "sponsor_basis_spieltag" && z.text.includes("TV-Gelder")
    ? "Sponsor + TV"
    : z.art === "tickets_spieltag" && z.text.startsWith("Rundung")
      ? "Rundung"
      : (ART_TEXT[z.art] ?? z.art);

/** Hover auf den Zinszeilen (Stempel `zinsen`): die Regel in einem Satz. */
function zinsHinweis(art: KontoauszugZeile["art"], s: FinanzSeiteModell["zinsSaetze"]): string | undefined {
  if (!s) return undefined;
  if (art === "strafzins_spieltag") return `Strafzins (Dispo): ${zinsProzent(s.dispo)} je Saison, doppelter Leitzins, auf das Minus, mit dem du in den Spieltag gehst. Ein Kredit ist billiger.`;
  if (art === "guthabenzins_spieltag") return `Guthabenzins: ${zinsProzent(s.guthaben)} je Saison auf die Kasse über ${ZINSEN.freibetrag} C (Leitzins ${zinsProzent(s.leitzins)}).`;
  return undefined;
}

/** Sortierbarer Spaltenkopf der Finanz-Tabellen: Klick sortiert, zweiter Klick dreht (Designregel 21.11.). */
function FinKopf({
  text,
  kopf,
  re,
  titel,
}: {
  text: string;
  kopf: { aktiv: boolean; pfeil: string; ariaSort: "ascending" | "descending" | "none"; onKlick: () => void };
  re?: boolean;
  titel?: string;
}) {
  return (
    <button
      type="button"
      className={`fin-sk${re ? " fin-re" : ""}${kopf.aktiv ? " is-an" : ""}`}
      onClick={kopf.onKlick}
      aria-sort={kopf.ariaSort}
      data-bc-tip={titel ?? "Klick sortiert, nochmal klicken dreht die Richtung"}
    >
      {text}
      {kopf.pfeil}
    </button>
  );
}

function Kontoauszug({ m, gew, onZeile }: { m: FinanzSeiteModell; gew: string | null; onZeile: (id: string) => void }) {
  // Die Zeilen-ID hängt an der Ausgangsposition, damit die Auswahl beim Umsortieren stehen bleibt.
  const tagVon = (id: string) => spieltagNummer(id);
  const roh = useMemo(() => {
    const rang = kontoauszugReihenfolge(m.kontoauszug.zeilen, tagVon);
    return m.kontoauszug.zeilen.map((z, i) => ({ z, id: `${z.zeit ?? "x"}-${i}`, rang: rang[i]! }));
  }, [m.kontoauszug.zeilen]);
  const { sortiert: zeilen, kopf } = useTabellenSortierung(
    roh,
    {
      wann: { wert: (r) => r.rang },
      art: { wert: (r) => artName(r.z), standard: "auf" },
      posten: { wert: (r) => r.z.text, standard: "auf" },
      betrag: { wert: (r) => r.z.betrag },
    },
    // Neuester Spieltag oben, Draft und Kaufphase ganz unten (Chris, 2.1.).
    { key: "wann", richtung: "ab" },
  );
  const prog = m.verlauf[m.verlauf.length - 1]!;
  const cols = "minmax(86px,0.7fr) minmax(110px,0.9fr) minmax(0,2.2fr) minmax(90px,0.7fr)";
  return (
    <div className="fin-tl" data-testid="fin-kontoauszug">
      {!m.saisonendeGebucht && prog.prognosePosten && prog.prognosePosten.length > 0 ? (
        <div className="fin-hinweis">
          <b>Noch zu buchen bis Saisonende {Cv(prog.bewegung)}</b>
          <span>
            {prog.prognosePosten.map((p) => `${p.label} ${Cv(p.betrag, 1)}`).join(" · ")}
          </span>
        </div>
      ) : null}
      <OffeneBoni zeilen={m.offeneBoni} />
      <div className="fin-hausregel">
        <HausregelSchalter />
      </div>
      <div className="fin-th" style={{ "--cols": cols } as CSSProperties}>
        <FinKopf text="Wann" kopf={kopf("wann")} titel="Reihenfolge der Buchungen; Klick sortiert, nochmal klicken dreht die Richtung" />
        <FinKopf text="Art" kopf={kopf("art")} />
        <FinKopf text="Posten" kopf={kopf("posten")} />
        <FinKopf text="Betrag" kopf={kopf("betrag")} re />
      </div>
      {zeilen.length === 0 ? (
        <div className="fin-leer">
          <b>Noch keine Buchung in dieser Saison.</b> Der Kontoauszug zeigt jede Zeile aus den vorhandenen Buchungsquellen: Transfers, Sponsor,
          Apron und Vorstandsziele. Die Kasse ändert sich erst mit der ersten Buchung.
        </div>
      ) : (
        zeilen.map(({ z, id }) => {
          return (
            <button
              key={id}
              type="button"
              className={`fin-tz${gew === id ? " is-gew" : ""}`}
              style={{ "--cols": cols } as CSSProperties}
              onClick={() => onZeile(id)}
              data-bc-tip={zinsHinweis(z.art, m.zinsSaetze)}
            >
              <span className="fin-qu">
                {z.phase === "saisonende" ? "Saisonende" : kontoauszugStation(z, tagVon) > 0 ? spieltagText(z.matchdayId!, "Spieltag") : z.art === "kaderaufbau" ? "Draft" : "Kaufphase"}
              </span>
              <span className="fin-qu">{artName(z)}</span>
              <span className="fin-nm">{z.text}</span>
              <span className="fin-bt bc-t"><Delta wert={z.betrag} suffix="C" schwelle={0.05} /></span>
            </button>
          );
        })
      )}
      {m.vorsaisonEnde.length > 0 ? (
        <>
          <div className="fin-hinweis" data-testid="fin-kontoauszug-vorsaison">
            <b>Ende der Saison {m.saisonNummer - 1} (schon in der Startkasse)</b>
          </div>
          {m.vorsaisonEnde.map((z, i) => (
            <div key={`vor-${i}`} className="fin-tz" style={{ "--cols": cols } as CSSProperties}>
              <span className="fin-qu">Saisonende</span>
              <span className="fin-qu">{artName(z)}</span>
              <span className="fin-nm">{z.text}</span>
              <span className="fin-bt bc-t"><Delta wert={z.betrag} suffix="C" schwelle={0.05} /></span>
            </div>
          ))}
        </>
      ) : null}
    </div>
  );
}

/* ================================================================ Budgets */

function BudgetsAnsicht({
  m,
  gameState,
  onAktion,
  onOpenOffice,
  kannSchreiben,
}: {
  m: FinanzSeiteModell;
  gameState: GameState;
  onAktion?: VorstandAktionFn;
  onOpenOffice?: () => void;
  kannSchreiben: boolean;
}) {
  const s = m.stand;
  const fenster = evaluateGamePhaseAction(gameState, "credit_borrow").allowed;
  const nGes = m.spieltageGesamt;
  const [draft, setDraft] = useState<number | null>(null);
  const [meldung, setMeldung] = useState<{ ton: "gut" | "acht"; text: string; art?: string } | null>(null);
  const [bitte, setBitte] = useState(false);
  const fordert = vorstandFordertAlleAufEineKarte(gameState, m.teamId);
  const alle = s.alleAufEineKarte.aktiv;
  const pzt = Math.round(s.wirksamerAnteil * 100);
  const q0 = Math.round(s.anteil * 100);
  const h = s.herleitung;
  const tUeber = s.investition.frei < 0.005 && s.investition.ausgegeben > s.investition.gesamt + 0.005;
  // GEHALTSGELD (W1, 22.12.): dieselbe Funktion wie Kopfzeile und Markt. Frei = Kaufsperre; das Budget steht ohne den Zuschlag fuer Kaderplaetze.
  const gg = gehaltsgeldAusStand(s, pflichtKaderFuer(gameState));
  // AUFSCHLUESSELUNG (22.12.): jede Zeile, die in die Summe eingeht, steht auch da (Gehalts-Reserve, Begrenzungen).
  const tr = transferAufschluesselung(s);
  const ga = gehaltAufschluesselung(s, gg.budget);
  const quoteText = zahl(s.gehalt.quote * 100, Math.abs(s.gehalt.quote * 100 - Math.round(s.gehalt.quote * 100)) < 0.05 ? 0 : 1);
  const gUeber = gg.frei <= 0.004 && gg.ueber > 0;
  // Startdraft mit gemeinsamer Kasse (Chris 24.12.): statt der nie bindenden Obergrenze steht der Wunsch des Vorstands.
  const wunsch = gehaltsWunschFuer(gameState, m.teamId);
  const ver = s.umschichten.verhaeltnis;
  // VORSTAND_REGLER (Chris 21.12.): der Schieber allein bucht nichts, erst „Budget angleichen“; Gehalt -> Transfer geht jederzeit.
  const knopf = ver > 1;
  const umWert = draft ?? s.umschichten.aktuell;
  const umWertKlemm = klemme(umWert, s.umschichten.moeglichVon, s.umschichten.moeglichBis);
  const rmax = Math.max(0.5, Math.floor(s.umschichten.moeglichBis * 2) / 2);
  const rmin = Math.min(-0.5, Math.ceil(s.umschichten.moeglichVon * 2) / 2);
  const kannUm = s.gedeckelt && kannSchreiben && Boolean(onAktion) && s.umschichten.moeglichBis - s.umschichten.moeglichVon > 0.01;
  const schreib = async (input: Parameters<VorstandAktionFn>[0]) => {
    if (!onAktion) return;
    setBitte(true);
    try {
      const r = await onAktion(input);
      setMeldung({ ton: r.ok ? "gut" : "acht", text: r.meldung, art: input.aktion });
    } finally {
      setBitte(false);
      setDraft(null);
    }
  };
  // Dieselbe Leiter wie die Buchung und das Budget-Gespräch (Stempel `notReserve`: 100 % ab 5,0), keine zweite Tabelle.
  const stufenText: Array<[number, string]> = vorstandStufenBereiche(vorstandStufenFuer(gameState)).map((b) => [b.anteil, vorstandBereichText(b)]);
  const vereinbart = vereinbarterGehaltsTopf(gameState, m.teamId, s.gehalt.gesamt);
  // Die wirksame Freigabe kann über ein Vorstandsgespräch von der Vertrauens-Stufe abweichen (Prüfrun 30.12.: 3,9 Vertrauen, „ab 5“ markiert).
  const vertrauenAnteil = s.vertrauen == null ? s.anteil : stufeFuerVertrauen(s.vertrauen, vorstandStufenFuer(gameState)).anteil;
  const stufeVerschoben = s.gedeckelt && Math.abs(vertrauenAnteil - s.anteil) > 0.001;
  const tGes = Math.max(s.investition.gesamt, s.investition.ausgegeben, 0.01);
  const gGes = Math.max(h.tragbaresGehalt, s.gehalt.ausgegeben + gg.frei, gg.budget, 0.01);
  const lo = s.lockerung;
  // Frei ist von Verkaufserloesen `erloesFrei` (die wirksame Freigabe, Stempel `erloesNachFreigabe`). In der Summe zaehlen sie mit dem Anteil VOR der Lockerung
  // (deren Mehr steht in einer eigenen Zeile). Die Lockerung greift, wenn der einbehaltene Teil den Puffer erreicht: (1 - Anteil) x Erloese >= Puffer.
  const erloesVorLockerung = verkaufserloeseFreiAnteil(s.anteil, gameState);
  const erloesPz = Math.round(erloesVorLockerung * 100);
  const loSchwelle = lo.schwelle > 0 && erloesVorLockerung < 1 ? lo.puffer / (1 - erloesVorLockerung) : lo.schwelle;
  const loFehlt = Math.max(0, loSchwelle - lo.verkaufserloese);
  const verkaufText = s.erloesFrei >= 1 ? "Erlös zu 100 % frei (gemeinsames Fenster), Gehalt voll zurück" : `Erlös × ${erloesPz} % ins Transferbudget, Gehalt voll zurück`;
  return (
    <div className="fin-gr is-budgets" style={{ gridTemplateRows: "auto minmax(0, 1fr) auto" }} data-testid="fin-budgets">
      <div className="fin-sd is-farbe" style={{ "--pc": "var(--bc-gut)" } as CSSProperties}>
        <div className="fin-kopf">
          Transfer- und Investitionsbudget<small>Ablösen · Gebäude</small>
        </div>
        <div className="fin-in">
          <div className="fin-zl">
            <span className="fin-riesig bc-t">
              {zahl(transferFreiAufteilung(s.investition).abloese)}
              <small>
                C {transferFreiAufteilung(s.investition).nurBau > 0 ? "frei für Ablösen" : "frei"} von {zahl(s.investition.gesamt)}
                {transferFreiAufteilung(s.investition).nurBau > 0 ? <span data-testid="fin-nur-bau"> · +{zahl(transferFreiAufteilung(s.investition).nurBau)} nur für Bauten</span> : null}
              </small>
            </span>
          </div>
          <Topf teile={[[s.investition.ausgegeben, "aus"], [s.investition.frei, "frei"], [s.investition.gesperrt, "gesp"]]} gesamt={tGes} />
          <div className="fin-legz">
            <span>
              <i className="aus" />
              ausgegeben {zahl(s.investition.ausgegeben)}
              {s.gebaeudeAusgegeben > 0.004 ? ` (Gebäude ${zahl(s.gebaeudeAusgegeben)})` : ""}
            </span>
            <span>
              <i className="frei" />
              frei
            </span>
            <span>
              <i className="gesp" />
              nicht freigegeben {zahl(s.investition.gesperrt)}
            </span>
          </div>
          <div className="fin-herl">
            <Zeile l="Kasse zu Fensterbeginn" w={C(h.anfangskasse, 1)} />
            {s.gedeckelt && !alle ? (
              <>
                <Zeile
                  l={
                    <>
                      − Rücklage-Ziel
                      <small>
                        Finanzwert {zahl(h.finanzwert, 1)} → {zahl(h.ruecklageQuote * 100, 1)} % vom Budget
                      </small>
                    </>
                  }
                  w={`${MINUS}${zahl(h.ruecklageZiel)} C`}
                />
                <Zeile
                  l={
                    <>
                      − Gehaltspuffer<small>7 Spieltage Gehalt, soweit die Rücklage sie nicht deckt</small>
                    </>
                  }
                  w={`${h.gehaltspuffer > 0.004 ? MINUS : ""}${zahl(h.gehaltspuffer)} C`}
                />
                {tr.gehaltsReserve > 0 ? (
                  <Zeile
                    l={<span data-testid="fin-gehaltsreserve">− Reserve für Gehalt über 100 %<small>vom Polster zurückgelegt, fehlt für Ablösen</small></span>}
                    w={`${MINUS}${zahl(tr.gehaltsReserve)} C`}
                  />
                ) : null}
                {tr.nullBoden > 0 ? <Zeile l={<>+ Ausgleich<small>„verfügbar“ geht nicht unter null</small></>} w={`+${zahl(tr.nullBoden)} C`} /> : null}
                <Zeile l="= verfügbar" w={C(h.verfuegbar)} sum />
                {h.angezapft > 0.004 ? <Zeile l="+ Rücklage angezapft" w={<Delta wert={h.angezapft} nk={1} suffix="C" schwelle={0.05} />} /> : null}
                <Zeile l={`× Freigabe ${q0} %${tr.freigabeBegrenzt ? ` (${Math.round(ALLES_PUFFER_ANTEIL * 100)} % der Kasse bleiben liegen)` : ""}`} w={C(tr.freigabeWert)} />
                <Zeile l={`+ Verkaufserlöse ${zahl(h.verkaufserloese)} C × ${erloesPz} %`} w={<Delta wert={erloesVorLockerung * h.verkaufserloese} nk={1} suffix="C" schwelle={0.05} />} />
                {lo.aktiv ? <Zeile l={`+ Lockerung auf ${pzt} %`} w={<Delta wert={lo.mehrFrei} nk={1} suffix="C" schwelle={0.05} />} /> : null}
              </>
            ) : alle ? (
              <>
                <Zeile l={`+ Verkaufserlöse ${zahl(h.verkaufserloese)} C`} w={<Delta wert={h.verkaufserloese} nk={1} suffix="C" schwelle={0.05} />} />
                {h.anfangskasse < -0.05 ? <Zeile l={<>+ Ausgleich<small>eine Kasse im Minus zählt als null</small></>} w={`+${zahl(-h.anfangskasse)} C`} /> : null}
                <Zeile l={`− Puffer ${Math.round(ALLES_PUFFER_ANTEIL * 100)} %`} w={`${MINUS}${zahl(ALLES_PUFFER_ANTEIL * (Math.max(0, h.anfangskasse) + (erloesFolgtFreigabe(gameState) ? 0 : h.verkaufserloese)))} C`} />
              </>
            ) : (
              <Zeile l="Saison 1: alles freigegeben" w={C(s.investition.gesamt)} />
            )}
            {Math.abs(s.umschichten.aktuell) > 0.004 ? (
              <Zeile
                l={s.umschichten.aktuell > 0 ? "− ins Gehalt umgeschichtet" : "+ aus dem Gehalt umgeschichtet"}
                w={<Delta wert={-s.umschichten.aktuell * s.umschichten.verhaeltnis} nk={1} suffix="C" schwelle={0.05} />}
              />
            ) : null}
            {s.kaderpflicht.zuschlagAbloese > 0.004 ? (
              <Zeile
                l={<span data-testid="fin-kaderpflicht">+ Kaderplätze<small>zusätzlich frei für fehlende Spieler</small></span>}
                w={<Delta wert={s.kaderpflicht.zuschlagAbloese} nk={1} suffix="C" schwelle={0.05} />}
              />
            ) : null}
            <Zeile l="= Transferbudget" w={C(s.investition.gesamt)} sum />
            {/* Die große Zahl oben ist „frei“: ohne diese zwei Zeilen endet die Rechnung nicht bei ihr (Spieltest 22.12.). */}
            {s.investition.ausgegeben > 0.004 ? (
              <>
                <Zeile l="− schon ausgegeben" w={`${MINUS}${zahl(s.investition.ausgegeben)} C`} />
                {s.investition.gesamt - s.investition.ausgegeben - s.investition.frei > 0.05 ? (
                  <Zeile l="− gebunden" w={`${MINUS}${zahl(s.investition.gesamt - s.investition.ausgegeben - s.investition.frei)} C`} />
                ) : null}
                <Zeile l="= noch frei" w={C(s.investition.frei)} sum />
              </>
            ) : null}
            {(s.gehalt.ausKasse?.abzug ?? 0) > 0.05 ? (
              <Zeile l={<span data-testid="fin-ablose-ins-gehalt">Schon für neue Gehälter genutzt<small>aus derselben Kasse, darum weniger frei</small></span>} w={`${MINUS}${zahl(s.gehalt.ausKasse!.abzug)} C`} />
            ) : null}
          </div>
        </div>
      </div>

      <div className={`fin-sd is-farbe${gUeber ? " is-wir" : ""}`} style={{ "--pc": "var(--bc-p1)" } as CSSProperties}>
        <div className="fin-kopf">
          Gehaltsbudget<small>alle laufenden Verträge</small>
        </div>
        {wunsch ? <GehaltsWunschKarte wunsch={wunsch} herleitung={h} spieltage={nGes} /> : (
          <div className="fin-in">
            <div className="fin-zl">
              <span className={`fin-riesig bc-t ${gUeber ? "bc-delta bc-minus" : ""}`}>
                {gUeber ? MINUS : ""}
                {zahl(gUeber ? gg.ueber : gg.frei)}
                <small>
                  {gg.nurKasse
                    ? <>C je Saison frei, aus der Kasse · Budget {zahl(gg.nurKasse.regelBudget)} · laufend {zahl(gg.nurKasse.laufend)}</>
                    : <>C je Saison {gUeber ? "über dem Budget" : "frei"} · Budget {zahl(gg.budget)} · {zahl(gg.budget / nGes)} je Spieltag</>}
                </small>
              </span>
            </div>
            <Topf
              teile={[
                [Math.min(s.gehalt.ausgegeben, gg.budget), "geh"],
                [gg.ueber, "rot"],
                [gg.frei, "frei"],
                [Math.max(0, h.tragbaresGehalt - Math.max(gg.budget, s.gehalt.ausgegeben + gg.frei)), "gesp"],
              ]}
              gesamt={gGes}
              marke={gg.ueber > 0 ? gg.budget : null}
            />
            <div className="fin-legz">
              <span>
                <i className="geh" />
                laufend {zahl(s.gehalt.ausgegeben)} je Saison
              </span>
              <span>
                <i className="frei" />
                frei
              </span>
              <span>
                <i className="gesp" />
                nicht freigegeben
              </span>
            </div>
            <div className="fin-herl">
              {h.tvErwartung != null ? (
                <>
                  <Zeile l={<>Erwartete TV-Gelder<small>Planwert der Liga</small></>} w={C(h.tvErwartung)} />
                  <Zeile l={<>Sponsor, sicher eingeplant<small>ohne Sonderziele, daher weniger als im Sponsor-Reiter</small></>} w={C(h.sponsorErwartung - h.tvErwartung)} />
                </>
              ) : h.festeEinnahmen == null ? (
                <Zeile l={<>Sponsor, sicher eingeplant<small>ohne Sonderziele, daher weniger als im Sponsor-Reiter</small></>} w={C(h.sponsorErwartung)} />
              ) : null}
              {h.eigeneEinnahmen != null ? (
                <Zeile l={<>Eigene Einnahmen, erwartet<small>Tickets, Marketing, Partner, Boni, Prämien</small></>} w={C(h.eigeneEinnahmen)} />
              ) : null}
              {h.festeEinnahmen != null ? (
                <Zeile
                  l={<>{h.eigeneEinnahmen != null ? "= erwartete Einnahmen" : h.tvErwartung != null ? "= feste Einnahmen" : "Feste Einnahmen"}<small>{h.draftGeldFaktor ? `× ${zahl(h.draftGeldFaktor, 1)} Startgeld im Draft` : h.eigeneEinnahmen != null ? "alle Einnahmen der Saison" : "TV-Gelder und Sponsor"}</small></>}
                  w={C(h.festeEinnahmen)}
                />
              ) : null}
              {/* Die Zeilen müssen aufgehen: das tragbare Gehalt ist ein Höchstwert, keine Summe aus Einnahmen und Soll-Kader. */}
              <Zeile
                l={<span data-testid="fin-gehalt-aufschlag">+ Aufschlag für den Soll-Kader<small>er kostet {zahl(h.zielgehalt)} C{h.festeEinnahmen != null ? ", höchstens 10 % mehr" : ""}</small></span>}
                w={<Delta wert={h.tragbaresGehalt - (h.festeEinnahmen ?? h.sponsorErwartung)} nk={1} suffix="C" schwelle={0.05} />}
              />
              <Zeile l="= tragbares Gehalt" w={C(h.tragbaresGehalt)} sum />
              {ga.aufFesteEinnahmen ? (
                <Zeile
                  l={<span data-testid="fin-gehalt-freigabe">{ga.mindestensTragbar ? `Freigabe ${quoteText} %, mindestens tragbar` : `${quoteText} % der ${h.eigeneEinnahmen != null ? "erwarteten" : "festen"} Einnahmen`}<small>nicht vom tragbaren Gehalt</small></span>}
                  w={C(h.gehaltsbudgetVorUmschichten)}
                />
              ) : (
                <Zeile l={<span data-bc-tip="Die Gehaltsfreigabe wird eigens gerechnet und kann knapp von der Freigabe in der Kopfzeile abweichen.">{`× Gehaltsfreigabe ${quoteText} %`}</span>} w={C(h.gehaltsbudgetVorUmschichten)} />
              )}
              {Math.abs(s.umschichten.aktuell) > 0.004 ? (
                <Zeile
                  l={s.umschichten.aktuell > 0 ? "+ aus dem Transfer umgeschichtet" : "− in den Transfer umgeschichtet"}
                  w={<Delta wert={s.umschichten.aktuell} nk={1} suffix="C" schwelle={0.05} />}
                />
              ) : null}
              {h.gehaltSonder > 0.004 ? (
                <Zeile l="+ Sonderbudget aus dem Gespräch" w={<Delta wert={h.gehaltSonder} nk={1} suffix="C" schwelle={0.05} />} />
              ) : null}
              {s.hebel && Math.abs(s.hebel.gehaltAufschlag) > 0.004 ? (
                <Zeile
                  l={s.hebel.gehaltAufschlag > 0 ? "+ Gehaltsrahmen (Zusage)" : "− Gehaltsrahmen (Zusage)"}
                  w={<Delta wert={s.hebel.gehaltAufschlag} nk={1} suffix="C" schwelle={0.05} />}
                />
              ) : null}
              {ga.rest < 0 ? (
                <Zeile l={<span data-testid="fin-gehalt-grenze">− Obergrenze des Vorstands<small>mehr als {zahl(gg.budget - gg.ausKasse)} C gibt er nicht</small></span>} w={`${MINUS}${zahl(-ga.rest)} C`} />
              ) : null}
              {ga.rest > 0 ? <Zeile l={s.gehalt.draftBoden ? <>+ Erstes Jahr nach dem Draft<small>mindestens deine Draft-Gehälter und der Spielraum der Kasse</small></> : <>+ Laufende Verträge<small>das Budget liegt nie darunter</small></>} w={`+${zahl(ga.rest)} C`} /> : null}
              {gg.nurKasse ? <Zeile l={<>= Gehaltsbudget<small>{zahl(gg.nurKasse.regelBudget / nGes)} C je Spieltag</small></>} w={C(gg.nurKasse.regelBudget)} sum /> : null}
              {s.gehalt.ausKasse && gg.ausKasse > 0.004 ? (() => {
                const ak = s.gehalt.ausKasse;
                const teile = gehaltAusKasseTeile(gg.ausKasse, gg.gebunden, gg.budget - gg.ausKasse);
                const herkunft = `Kasse ${C(ak.kasse, 1)} minus Rücklage ${C(ak.ruecklage, 1)} minus schon verplant ${C(ak.verplant, 1)} = ${C(ak.uebrig, 1)} übrig. Bis zur Hälfte davon darf diese Saison zusätzlich in Gehalt gehen.${gehaltUndAbloeseWahlweise(ak) ? " Wahlweise mit den Ablösen: erst was du für neue Verträge nutzt, fehlt dort." : ""}${ak.apronTeil > 0.05 ? ` Darin ${C(ak.apronTeil, 1)} Apron-Abgabe, die auf das Mehrgehalt fällt.` : ""}`;
                return (
                  <>
                    {teile.gebunden > 0.004 ? <Zeile l={<span data-testid="fin-gehalt-schon-gebunden" title={herkunft}>+ Über dem Budget, schon gebunden<small>die Kasse trägt die laufenden Gehälter</small></span>} w={`+${zahl(teile.gebunden)} C`} /> : null}
                    {teile.frei > 0.004 ? <Zeile l={<span data-testid="fin-gehalt-aus-kasse" title={herkunft}>+ Frei aus der Kasse{gehaltUndAbloeseWahlweise(ak) ? ", wahlweise" : ""}<small>½ von {zahl(ak.zuschlagBasis)} C {ak.zuschlagBasis > ak.uebrig + 0.05 ? "vor deinen Käufen" : "übrig"}</small></span>} w={`+${zahl(teile.frei)} C`} /> : null}
                  </>
                );
              })() : null}
              {gg.nurKasse ? null : <Zeile l={<>= Gehaltsbudget<small>{zahl(gg.budget / nGes)} C je Spieltag</small></>} w={C(gg.budget)} sum />}
              {gg.kaderZuschlag > 0.004 ? (
                <Zeile l={<>Kaderplätze<small>zusätzlich, nur für neue Spieler</small></>} w={<Delta wert={gg.kaderZuschlag} nk={1} suffix="C" schwelle={0.05} />} />
              ) : null}
            </div>
            {gg.kurz ? (
              <div className={`fin-txt${gUeber ? " is-acht" : ""}`} data-testid="fin-gehalt-erklaerung" title={gg.erklaerung ?? undefined}>{gg.kurz}</div>
            ) : null}
            {h.ohneEinnahmen ? (
              <div className="fin-txt" data-testid="fin-gehalt-vorlaeufig">Vorläufig ohne Sponsor. Nach der Sponsorwahl rechnet der Vorstand mit den festen Einnahmen neu.</div>
            ) : vereinbart != null ? (
              <div className="fin-txt" data-testid="fin-gehalt-vereinbart">Im Budget-Gespräch standen {C(vereinbart)}. Sponsorwahl, Kader und Draft-Ende rechnen den Topf neu.</div>
            ) : null}
          </div>
        )}
      </div>

      <div className={`fin-sd${s.anteil < 0.6 ? " is-wir" : ""}`}>
        <div className="fin-kopf">
          Vorstand<small>festgelegt zu Beginn des Transferfensters</small>
        </div>
        <div className="fin-in">
          <div className="fin-zl">
            <span className="fin-riesig bc-t">
              {s.vertrauen == null ? "–" : zahl(s.vertrauen, 1)}
              <small>von 10 Vertrauen</small>
            </span>
            <span
              style={{ textAlign: "right" }}
              data-bc-tip={stufeVerschoben ? `Dein Vertrauen allein ergäbe ${Math.round(vertrauenAnteil * 100)} %. Im Gespräch mit dem Vorstand wurde die Freigabe für diese Saison auf ${Math.round(s.anteil * 100)} % ${s.anteil > vertrauenAnteil ? "angehoben" : "gesenkt"}.` : undefined}
              data-testid="fin-vorstand-stufe"
            >
              Stufe {PHASEN_TEXT[s.stufe]}
              {stufeVerschoben ? (s.anteil > vertrauenAnteil ? " · angehoben" : " · gesenkt") : ""}
            </span>
          </div>
          <div className="fin-leiter">
            {stufenText.map(([q, t]) => (
              <div key={q} className={`${s.anteil === q ? "is-du" : ""}${lo.aktiv && lo.nachAnteil === q ? " is-ziel" : ""}`}>
                <span>{t}</span>
                <b style={{ width: `${q * 100}%` }} />
                <strong className="bc-t">{Math.round(q * 100)} %</strong>
              </div>
            ))}
          </div>
          <div className="fin-txt">
            {!s.gedeckelt ? (
              <>Saison 1: der Vorstand gibt beide Budgets voll frei. Sein Urteil kommt nach der ersten Saison.</>
            ) : s.anteil >= 1 && !alle ? (
              <>Der Vorstand gibt beide Budgets voll frei. </>
            ) : (
              <>
                Der Vorstand nimmt nichts weg: <b>{C(s.investition.gesperrt)}</b> bleiben auf dem Konto, sind aber nicht ausgebbar.
                {s.stufe === "sparauflage" && !alle ? " Sparauflage: keine Gebäude, kein freiwilliger Kredit." : ""}{" "}
              </>
            )}
          </div>
        </div>
        <div className="fin-fuss">Nächste Festlegung: Transferfenster Saison {m.saisonNummer + 1}</div>
      </div>

      <div className={`fin-sd${s.gedeckelt ? "" : " is-aus"}`}>
        <div className="fin-kopf">
          Umschichten<small>{ver === 1 ? "1 C Transfer ↔ 1 C Jahresgehalt" : `${ver} C Transfer ↔ 1 C Gehalt je Saison`}</small>
        </div>
        <div className="fin-in">
          <div className="fin-zl is-knoepfe">
            <span>
              <b data-testid={knopf ? "fin-umschicht-wirkung" : undefined}>
                {knopf && Math.abs(umWert - s.umschichten.aktuell) >= 0.005
                  ? `Transfer ${umWert - s.umschichten.aktuell > 0 ? MINUS : "+"}${zahl(Math.abs(umWert - s.umschichten.aktuell) * ver)} C, Gehalt ${umWert - s.umschichten.aktuell > 0 ? "+" : MINUS}${zahl(Math.abs(umWert - s.umschichten.aktuell))} C je Saison`
                  : Math.abs(umWert) < 0.005
                    ? "Nichts umgeschichtet"
                    : umWert > 0
                      ? `${zahl(umWert * ver)} C Transfer → ${zahl(umWert)} C Gehalt je Saison`
                      : `${zahl(-umWert)} C Gehalt je Saison → ${zahl(-umWert * ver)} C Transfer`}
              </b>
            </span>
            <span className="fin-knoepfe">
              {Math.abs(s.umschichten.aktuell) > 0.004 ? (
                <button type="button" className="fin-btn is-klein" disabled={bitte || !kannUm} onClick={() => schreib({ aktion: "umschichten", betrag: 0 })}>
                  Zurücknehmen
                </button>
              ) : null}
              {knopf ? (
                <button
                  type="button"
                  className="fin-btn is-klein"
                  data-testid="fin-umschicht-angleichen"
                  disabled={bitte || !kannUm || Math.abs(umWertKlemm - s.umschichten.aktuell) < 0.005}
                  onClick={() => schreib({ aktion: "umschichten", betrag: umWertKlemm })}
                >
                  Budget angleichen
                </button>
              ) : null}
            </span>
          </div>
          <div>
            <input
              type="range"
              className="fin-regler"
              min={rmin}
              max={rmax}
              step={0.5}
              value={umWert}
              disabled={!kannUm || bitte}
              aria-label="Umschichten zwischen Transfer- und Gehaltsbudget"
              onChange={(e) => setDraft(Number(e.target.value))}
              onPointerUp={() => !knopf && draft != null && schreib({ aktion: "umschichten", betrag: klemme(draft, s.umschichten.moeglichVon, s.umschichten.moeglichBis) })}
              onKeyUp={() => !knopf && draft != null && schreib({ aktion: "umschichten", betrag: klemme(draft, s.umschichten.moeglichVon, s.umschichten.moeglichBis) })}
            />
            <div className="fin-skl">
              <span>← mehr Transfer</span>
              <span>0</span>
              <span>mehr Gehalt →</span>
            </div>
          </div>
          {knopf && meldung?.art === "umschichten" ? <div className={`fin-meldung${meldung.ton === "gut" ? " is-gut" : ""}`} data-testid="fin-umschicht-meldung">{meldung.text}</div> : null}
          <Zeile
            l={<>Grenze des Vorstands<small>{knopf ? `Transfer-Verschiebung bis ${Math.round(s.umschichten.grenzeAnteil * 100)} % des Gehaltsbudgets` : `Gehaltsbudget ± ${Math.round(s.umschichten.grenzeAnteil * 100)} %`}</small></>}
            w={knopf ? `± ${zahl(s.umschichten.grenze)} C Transfer = ± ${zahl(s.umschichten.grenze / ver)} C Gehalt` : `± ${zahl(s.umschichten.grenze)} C`}
          />
          <Zeile
            l="Jetzt möglich"
            w={`${s.umschichten.moeglichVon < -0.004 && (fenster || knopf) ? `${MINUS}${zahl(-s.umschichten.moeglichVon)}` : "0"} bis +${zahl(s.umschichten.moeglichBis)} C Gehalt${knopf ? " je Saison" : ""}`}
          />
          <div className="fin-txt">
            {!s.gedeckelt
              ? "Umschichten gibt es ab Saison 2. "
              : !fenster && !knopf
                ? "In der Saison geht nur Transfer → Gehalt (für Verlängerungen). "
                : ""}
            Gilt für diese Saison; im nächsten Fenster rechnet der Vorstand neu.
          </div>
        </div>
      </div>

      {verkaufserloeseFreiAnteil(s.anteil, gameState) >= 1 ? null : s.anteil >= 1 || alle || !s.gedeckelt ? (
        <div className="fin-sd is-aus">
          <div className="fin-kopf">
            Lockerung nach Verkäufen<small>nur unter 100 %</small>
          </div>
          <div className="fin-in">
            <div className="fin-txt">{lo.gesperrtGrund ?? "Verkaufserlöse sind zu 100 % ausgebbar."}</div>
          </div>
        </div>
      ) : (
        <div className={`fin-sd${lo.aktiv ? " is-farbe" : ""}`} style={{ "--pc": "var(--bc-gut)" } as CSSProperties}>
          <div className="fin-kopf">
            Lockerung nach Verkäufen<small>eine Stufe je Fenster · nur Transfer</small>
          </div>
          <div className="fin-in">
            <div className="fin-zl">
              <span>
                <b>
                  {lo.aktiv
                    ? `Der Vorstand lockert auf ${Math.round(lo.nachAnteil * 100)} %.`
                    : lo.gesperrtGrund ?? `Verkaufe noch ${C(loFehlt)}, dann gibt der Vorstand ${Math.round(lo.nachAnteil * 100)} % frei.`}
                </b>
              </span>
            </div>
            <div className="fin-wb" style={{ "--pc": lo.aktiv ? "var(--bc-gut)" : "var(--bc-acht)" } as CSSProperties}>
              <i style={{ width: `${klemme(loSchwelle > 0 ? (lo.verkaufserloese / loSchwelle) * 100 : 0, 0, 100)}%` }} />
            </div>
            <Zeile
              l={<>Verkaufserlöse in diesem Fenster<small>{100 - erloesPz} % davon bleiben als Puffer liegen</small></>}
              w={`${C(lo.verkaufserloese)} von ${zahl(loSchwelle)}`}
            />
            <Zeile l={<>Puffer, den der Vorstand sehen will<small>{Math.round((lo.puffer / Math.max(0.01, h.tragbaresGehalt)) * 100)} % des tragbaren Gehalts</small></>} w={C(lo.puffer)} />
            <Zeile
              l={<>{lo.aktiv ? "Mehr frei durch die Lockerung" : "Mehr frei, sobald die Schwelle erreicht ist"}<small>nie mehr als verkauft</small></>}
              w={<Delta wert={lo.mehrFrei} nk={1} suffix="C" schwelle={0.05} />}
            />
            <Zeile l="Boden: die Kasse bleibt über" w={C(lo.boden)} />
          </div>
        </div>
      )}

      <div className="fin-sd is-farbe" style={{ "--pc": "var(--bc-gold)", ...(verkaufserloeseFreiAnteil(s.anteil, gameState) >= 1 ? { gridColumn: "span 2" } : {}) } as CSSProperties}>
        <div className="fin-kopf">
          Sonderwege<small>jetzt im Gespräch mit dem Vorstand</small>
        </div>
        <div className="fin-in">
          <div className="fin-rek">
            <span>
              <b>Rücklage</b>
              <small>
                {s.ruecklageAnzapfen.bereitsAngezapft > 0.004
                  ? `${zahl(s.ruecklageAnzapfen.bereitsAngezapft)} C angezapft · Vertrauen −${zahl(s.ruecklageAnzapfen.vertrauenskosten)} bisher`
                  : "Bis zur Hälfte des Rücklage-Ziels lässt sich im Gespräch mit dem Vorstand freigeben."}
              </small>
            </span>
          </div>
          <div className="fin-rek">
            <span>
              <b>Alles auf eine Karte</b>
              <small>
                {alle
                  ? `Aktiv (${s.alleAufEineKarte.zustand?.quelle === "ki" ? "KI" : s.alleAufEineKarte.zustand?.quelle === "vorstand" ? "Vorstand" : "Antrag"}): Ziel Platz ${s.alleAufEineKarte.zustand?.zielRang} oder besser.`
                  : fordert
                    ? "Der Vorstand fordert die Wette von deinem Team: Ziel Top-Platz."
                    : "Beantragen geht im Gespräch mit dem Vorstand."}
              </small>
            </span>
            {alle ? (
              <span className="fin-marke is-gold">AKTIV</span>
            ) : fordert ? (
              <button
                type="button"
                className="fin-btn is-klein is-ja"
                disabled={!s.gedeckelt || !fenster || !kannSchreiben || bitte}
                onClick={() => schreib({ aktion: "vorstand_fordert_annehmen" })}
              >
                Annehmen
              </button>
            ) : null}
          </div>
          <div className="fin-rek">
            <span>
              <b>Mit dem Vorstand sprechen</b>
              <small>Freigabe anheben, Sonderbudget, Rücklage, „Alles auf eine Karte“, Ziel tauschen: zwei Gespräche je Saison im Office.</small>
            </span>
            <button type="button" className="fin-btn is-klein" onClick={onOpenOffice} disabled={!onOpenOffice} data-testid="fin-zum-gespraech">
              Zum Gespräch
            </button>
          </div>
          {s.zustand.letzterAntragAbgelehnt && !alle ? <div className="fin-meldung">{s.zustand.letzterAntragAbgelehnt.grund}</div> : null}
          {meldung && !(knopf && meldung.art === "umschichten") ? <div className={`fin-meldung${meldung.ton === "gut" ? " is-gut" : ""}`}>{meldung.text}</div> : null}
        </div>
      </div>

      <div className="fin-strip">
        <div data-bc-tip="Ablöse aus dem Transferbudget, Gehalt aus dem Gehaltsbudget">
          <span>
            <b>Spieler kaufen</b>
            <small>Ablöse aus dem Transferbudget, Gehalt aus dem Gehaltsbudget</small>
          </span>
          <span className="fin-marke is-gut">BEIDE</span>
        </div>
        <div data-bc-tip="Gehaltserhöhung nur aus dem Gehaltsbudget">
          <span>
            <b>Vertrag verlängern</b>
            <small>Gehaltserhöhung nur aus dem Gehaltsbudget</small>
          </span>
          <span className="fin-marke" style={{ "--pc": "var(--bc-p1)" } as CSSProperties}>
            GEHALT
          </span>
        </div>
        <div data-bc-tip="nur Transferbudget">
          <span>
            <b>Gebäude bauen</b>
            <small>nur Transferbudget</small>
          </span>
          <span className="fin-marke is-gut">TRANSFER</span>
        </div>
        <div data-bc-tip={verkaufText}>
          <span>
            <b>Spieler verkaufen</b>
            <small>{verkaufText}</small>
          </span>
          <span className="fin-marke is-gold">ZURÜCK</span>
        </div>
        <div data-bc-tip="bleibt immer auffüllbar">
          <span>
            <b>Pflichtkader ({pflichtKaderFuer(gameState)} Spieler)</b>
            <small>bleibt immer auffüllbar</small>
          </span>
          <span className="fin-marke is-leer">AUSNAHME</span>
        </div>
      </div>
    </div>
  );
}

/* ================================================================ Sponsor, GuV */

/** Einzelne Sponsor-Buchungen ausserhalb der Spieltage (Kontoauszug): Zahlungen, Saisonabrechnung, Ereignisse. Die Spieltage kommen aufgeteilt aus `sponsorCashStand`. */
const SPONSOR_ARTEN = new Set(["sponsor", "rang_schlussausgleich", "sponsor_ereignis"]);

/**
 * SPONSOR in den Finanzen, nur die Cash-Sicht (Chris, 21.12.): wann der Sponsor was auszahlt, was schon gebucht ist und welche erfüllten
 * Ziele wie viel Cash bringen. Die Vertragsdetails (Philosophie, Ziele, Bonus-Topf) stehen auf der Seite „Sponsoren“.
 * Alle Zahlen aus `sponsorCashStand` (dieselbe Rechnung wie Sponsorenseite, Kontext und Kopfkachel); die TV-Gelder sind ein eigener Posten.
 */
function SponsorAnsicht({ m, gameState }: { m: FinanzSeiteModell; gameState: GameState }) {
  const vertrag = getTeamSponsorContract(gameState, m.teamId);
  if (!vertrag) {
    return (
      <div className="fin-leer">
        <b>Kein Sponsor-Vertrag.</b> Ohne Vertrag fließt keine Sponsor-Einnahme. Den Vertrag wählst du in der Ansicht „Sponsoren“.
      </div>
    );
  }
  const stand = sponsorCashStand(gameState, m.teamId);
  const tv = stand.tv;
  const wappen = sponsorWappenPfadFuer(vertrag);
  const zielHinweis = vertrag.sponsorTopf?.sterne ? "Ziele bringen Geld, ein verfehltes kostet nichts." : "Erfüllte Ziele bringen Geld, verfehlte kosten es.";
  const einzeln = m.kontoauszug.zeilen.filter((z) => SPONSOR_ARTEN.has(z.art) || (z.art === "gehalt_und_sponsor_saisonende" && z.betrag > 0));
  const gebuchtZeilen = [
    ...stand.buchungen.map((b) => ({ key: `st-${b.spieltag}`, titel: `Sponsor-${stand.festName}`, wann: `Spieltag ${b.spieltag}`, betrag: b.sponsor })),
    ...einzeln.map((z, i) => ({ key: `${z.art}-${i}`, titel: ART_TEXT[z.art] ?? z.text, wann: z.phase === "saisonende" ? "Saisonende" : "Saison", betrag: z.betrag })),
  ];
  return (
    <div className="fin-gr" style={{ gridTemplateRows: "auto minmax(0,1fr)" }} data-testid="fin-sponsor">
      <div className="fin-rech is-gross is-voll" style={{ "--n": 4, margin: 0 } as CSSProperties}>
        <div className={wappen ? "fin-sponsor-kopf" : undefined}>
          {wappen ? <SponsorWappen pfad={wappen} kante={48} /> : null}
          <span>
            <small>Hauptsponsor</small>
            <strong className="bc-t" style={{ fontSize: "clamp(18px,1.2vw,30px)" }}>{vertrag.name}</strong>
          </span>
        </div>
        <div className="is-su" data-bc-tip={tv ? "Alles Sponsor-Geld dieser Saison, Stand heute. Die TV-Gelder gehören nicht dazu, sie stehen unten als eigener Posten." : "Alles Sponsor-Geld dieser Saison, Stand heute."}>
          <small>Erwartet diese Saison</small>
          <strong className="bc-t" data-testid="fin-sponsor-erwartet">{C(stand.erwartet)}</strong>
        </div>
        <div data-bc-tip="Sponsor-Geld, das schon auf dem Konto ist.">
          <small>Schon gebucht</small>
          <strong className="bc-t"><Delta wert={stand.gebucht} nk={1} suffix="C" schwelle={0.05} /></strong>
        </div>
        <div data-bc-tip="Erwartete Summe minus schon gebucht: kommt bis Saisonende noch aufs Konto.">
          <small>Noch offen</small>
          <strong className="bc-t"><Delta wert={stand.offen} nk={1} suffix="C" schwelle={0.05} /></strong>
        </div>
      </div>
      <div className="fin-sd is-voll">
        <div className="fin-kopf" title={`Nur Cash, Stand heute. ${zielHinweis}`}>
          Wann zahlt der Sponsor was<small>Stand heute</small>
        </div>
        <div className="fin-in">
          {stand.posten.map((p) => (
            <div className="fin-rek" key={p.key} data-testid="fin-sponsor-zeile">
              <span>
                <b>{p.label}</b>
                <small>{p.wann === "je Spieltag" ? "je Spieltag (1/N)" : p.key === "farbe" ? "am Saisonende, nach Farbpunkten" : "am Saisonende"}</small>
              </span>
              <strong className="bc-t"><Delta wert={p.betrag} nk={1} suffix="C" schwelle={0.05} /></strong>
            </div>
          ))}
          {tv ? (
            <>
              <div className="fin-gk" style={{ marginTop: 8 }}>
                <span>Nicht vom Sponsor</span>
                <em>eigener Posten</em>
              </div>
              <div className="fin-rek" data-testid="fin-sponsor-tv-geld" data-bc-tip={tvGeldNotiz({ ...tv, gebucht: true })}>
                <span>
                  <b>TV-Gelder der Liga</b>
                  <small>
                    je Spieltag · gebucht {zahl(tv.aufKonto, 1)} C, offen {zahl(tv.offen, 1)} C
                  </small>
                  {tv.korrektur && (tv.korrektur.gebucht || tv.korrektur.spieltage > 0) ? (
                    <small data-testid="fin-tv-korrektur">
                      {tv.korrektur.gebucht ? "Korrektur am letzten Spieltag (gebucht)" : "Korrektur am letzten Spieltag, Stand heute"}{" "}
                      <Delta wert={tv.korrektur.betrag} nk={1} suffix="C" schwelle={0.05} />
                    </small>
                  ) : null}
                </span>
                <strong className="bc-t"><Delta wert={tv.gesamt} nk={1} suffix="C" schwelle={0.05} /></strong>
              </div>
            </>
          ) : null}
          {gebuchtZeilen.length > 0 ? (
            <>
              <div className="fin-gk" style={{ marginTop: 8 }}>
                <span>Vom Sponsor gebucht</span>
                <em>{gebuchtZeilen.length} {gebuchtZeilen.length === 1 ? "Buchung" : "Buchungen"}{gebuchtZeilen.length > 6 ? ", die letzten sechs" : ""}</em>
              </div>
              {gebuchtZeilen.slice(-6).map((z) => (
                <div className="fin-rek" key={z.key}>
                  <span>
                    <b>{z.titel}</b>
                    <small>{z.wann}</small>
                  </span>
                  <strong className="bc-t"><Delta wert={z.betrag} nk={1} suffix="C" schwelle={0.05} /></strong>
                </div>
              ))}
            </>
          ) : null}
          <div className="fin-txt" title="Die Ziele, die Philosophie und den Bonus-Topf der Farb-Partner siehst du auf der Seite Sponsoren.">
            Mehr dazu: <b>Sponsoren</b>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Gehaltsfaktor (Saison-Oekonomie) ---------------------------------------
// Ton nach Nutzen fuer den Spieler, nicht nach Vorzeichen: ein STEIGENDER Faktor skaliert die Einnahmenseite der Liga
// (Sponsor-Topf ~ Liga-Gehaltssumme x Faktor, Preis-/Meilensteinleitern), nicht die Gehaelter. Steigt -> gut, faellt -> Risiko.
function salaryFactorDirectionTone(direction: SalaryFactorOutlook["direction"]): "good" | "risk" | "neutral" {
  if (direction === "up") return "good";
  if (direction === "down") return "risk";
  return "neutral";
}

/** Untertitel: ehrlich nur dann eine Richtung, wenn die naechste Saison vorliegt. */
function buildSalaryFactorSub(outlook: SalaryFactorOutlook): string | undefined {
  if (outlook.nextFactor == null || outlook.direction == null) return undefined;
  if (outlook.nextSpanne) return `nächste Saison voraussichtlich ${outlook.nextSpanne}`;
  const arrow = outlook.direction === "up" ? "▲" : outlook.direction === "down" ? "▼" : "±";
  const word = outlook.direction === "up" ? "steigt" : outlook.direction === "down" ? "fällt" : "stabil";
  return `${arrow} ${word} → ×${zahl(outlook.nextFactor, 2)} nächste Saison`;
}

const SALARY_FACTOR_TOOLTIP =
  "Wirtschaftsfaktor der laufenden Saison (derselbe Wert wie im Saison-Einstieg): " +
  "skaliert die Einnahmenseite — der Sponsor-Topf der Liga entspricht ungefähr Liga-Gehaltssumme × Faktor, " +
  "Meilenstein-/Preisleitern skalieren mit. Über 1,0 fließt mehr Geld in die Liga als Gehälter kosten (gute " +
  "Zeiten), unter 1,0 weniger (sparen!). Für die nächste Saison gibt es eine Vorhersage mit Spanne.";

function FaktorChip({ label, value, tone, sub, title }: { label: string; value: string; tone: "good" | "risk" | "neutral"; sub?: string; title: string }) {
  return (
    <div className="fin-hinweis fin-faktor" data-bc-tip={title} data-testid="fin-gehaltsfaktor" data-ton={tone}>
      <b>{label}</b>
      <span className={tone === "good" ? "bc-delta bc-plus" : tone === "risk" ? "bc-delta bc-minus" : undefined}>
        {value}
        {sub ? ` · ${sub}` : ""}
      </span>
    </div>
  );
}

function GuvAnsicht({ m, salaryFactorOutlook }: { m: FinanzSeiteModell; salaryFactorOutlook: SalaryFactorOutlook }) {
  const f = m.finanzen;
  const rohPosten = useMemo(() => f?.guvPosten ?? [], [f]);
  const { sortiert: posten, kopf: guvKopf } = useTabellenSortierung(
    rohPosten,
    {
      posten: { wert: (p) => p.label, standard: "auf" },
      zusatz: { wert: (p) => p.note ?? null, standard: "auf" },
      betrag: { wert: (p) => p.amount },
    },
    null,
  );
  if (!f) return <div className="fin-leer"><b>Finanzen werden geladen.</b></div>;
  const cols = "minmax(0,2fr) minmax(0,3fr) minmax(90px,0.8fr)";
  const apron = f.apron;
  return (
    <div className="fin-tl" data-testid="fin-guv">
      <div className="fin-th" style={{ "--cols": cols } as CSSProperties}>
        <FinKopf text="Posten" kopf={guvKopf("posten")} />
        <FinKopf text="Zusatz" kopf={guvKopf("zusatz")} />
        <FinKopf text="Betrag" kopf={guvKopf("betrag")} re />
      </div>
      {posten.map((p) => (
        <div
          key={p.key}
          className="fin-tz"
          style={{ "--cols": cols } as CSSProperties}
        >
          <span className="fin-nm">
            {p.label}
            {p.counted ? "" : " (nicht in der GuV)"}
          </span>
          <span className="fin-qu">{p.note ?? ""}</span>
          <span className="fin-bt bc-t"><Delta wert={p.amount} suffix="C" schwelle={0.05} /></span>
        </div>
      ))}
      <div
        className="fin-tz is-su"
        style={{ "--cols": cols } as CSSProperties}
        data-bc-tip={buildOperatingGuvHoverText({ totalIncome: f.totalIncome, totalExpenses: f.totalExpenses, transferNet: f.transfer?.net ?? null })}
      >
        <span className="fin-nm">GuV der ganzen Saison</span>
        <span className="fin-qu">
          Einnahmen {C(f.totalIncome)} − Ausgaben {C(f.totalExpenses)}
          {m.jeSpieltag && Math.abs(m.jeSpieltagGebucht) > 0.04 ? ` · davon schon gebucht ${Cv(m.jeSpieltagGebucht)}, Rest ${Cv(f.guv - m.jeSpieltagGebucht)}` : ""}
        </span>
        <span className="fin-bt bc-t"><Delta wert={f.guv} suffix="C" schwelle={0.05} /></span>
      </div>
      {apron ? (
        <div className="fin-hinweis" style={{ marginTop: 8 }}>
          <b>Apron</b>
          <span>
            Gehaltsbasis {C(apron.salaryBasis)} · 1st Apron {C(apron.line1)} · 2nd Apron {C(apron.line2)} ·{" "}
            {apron.nettoDelta === 0 ? "keine Abgabe" : `${Cv(apron.nettoDelta)} erwartet`}.{" "}
            {apronKonjunkturKurzhinweis({ konjunkturhebel: apron.konjunkturhebel, salaryFactor: apron.salaryFactor })}
          </span>
        </div>
      ) : null}
      {f.loanCommitments.rows.length > 0 ? (
        <div className="fin-hinweis" aria-label="Kredit-Verpflichtungen">
          <b>Kredite</b>
          <span>
            Rate {C(f.loanCommitments.installmentTotal)} (davon Zins {C(f.loanCommitments.interestTotal)}, Tilgung {C(f.loanCommitments.principalTotal)}) · offen{" "}
            {C(f.loanCommitments.outstandingTotal)}
          </span>
        </div>
      ) : null}
      {salaryFactorOutlook.currentFactor != null ? (
        <FaktorChip
          label="Wirtschaftsfaktor"
          value={`×${zahl(salaryFactorOutlook.currentFactor, 2)}`}
          tone={salaryFactorDirectionTone(salaryFactorOutlook.direction)}
          sub={buildSalaryFactorSub(salaryFactorOutlook)}
          title={SALARY_FACTOR_TOOLTIP}
        />
      ) : null}
    </div>
  );
}

function ApronAnsicht({ m, eigene, onOpenTeam }: { m: FinanzSeiteModell; eigene: string; onOpenTeam?: (id: string) => void }) {
  const a = m.finanzen?.apron ?? null;
  const alleLiga = useMemo(() => a?.league ?? [], [a]);
  // Liga-Filter (Farbkonzept §3): Standard „meine Liga“; Linien und Topf gelten je Liga.
  const eigeneLiga = alleLiga.find((r) => r.teamId === eigene)?.liga ?? null;
  const hatLiga = alleLiga.some((r) => r.liga != null);
  const [ligaWahl, setLigaWahl] = useState<"eigene" | "beide">("eigene");
  const rohLiga = useMemo(
    () => (hatLiga && eigeneLiga && ligaWahl === "eigene" ? alleLiga.filter((r) => r.liga === eigeneLiga) : alleLiga),
    [alleLiga, hatLiga, eigeneLiga, ligaWahl],
  );
  // Gehaltsbasis: weniger ist besser (günstig = Rang 1), deshalb zuerst aufsteigend.
  const { sortiert: ligaZeilen, kopf: apronKopf } = useTabellenSortierung(
    rohLiga,
    {
      team: { wert: (r) => r.teamName, standard: "auf" },
      basis: { wert: (r) => r.salaryBasis, standard: "auf" },
      abstand: { wert: (r) => r.distanceLine1, standard: "auf" },
      zahlt: { wert: (r) => r.abgabe },
      erhaelt: { wert: (r) => r.ausgleich },
      netto: { wert: (r) => r.nettoDelta },
    },
    null,
  );
  if (!a) {
    return (
      <div className="fin-leer">
        <b>Der Apron ist für dieses Team nicht berechenbar.</b> Es fehlt ein Kader oder die Liga-Gehälter.
      </div>
    );
  }
  const zoneText = a.zone === "unter_linie_1" ? "unter beiden Linien" : a.zone === "zwischen_den_linien" ? "zwischen den Linien" : "über dem 2nd Apron";
  const cols = "minmax(0,2fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1fr)";
  return (
    <div className="fin-tl" data-testid="fin-apron">
      <div className="fin-rech is-gross" style={{ "--n": 5 } as CSSProperties}>
        <div data-bc-tip="Der Median ist das mittlere Gehalt der Liga. Beide Linien hängen an ihm: wandert der Median, wandern die Linien mit.">
          <small>Median-Gehalt der Liga</small>
          <strong className="bc-t">{C(a.medianSalary)}</strong>
        </div>
        <div data-bc-tip={`1st Apron. Wer mit der Gehaltsbasis darüber liegt, zahlt ${Math.round(APRON_RATE_ZONE_1 * 100)} % des Überschusses (bis zum 2nd Apron). Wer darunter liegt, bekommt einen gleichen Teil des Topfes.`}>
          <small>1st Apron · Median × {zahl(a.medianSalary > 0 ? a.line1 / a.medianSalary : 0, 2)}</small>
          <strong className="bc-t">{C(a.line1)}</strong>
        </div>
        <div data-bc-tip={`2nd Apron. Der Teil der Gehaltsbasis über dieser Linie kostet ${Math.round(APRON_RATE_ZONE_2 * 100)} % statt ${Math.round(APRON_RATE_ZONE_1 * 100)} %.`}>
          <small>2nd Apron · Median × {zahl(a.medianSalary > 0 ? a.line2 / a.medianSalary : 0, 2)}</small>
          <strong className="bc-t">{C(a.line2)}</strong>
        </div>
        <div className="is-su" data-bc-tip="Die Gehaltsbasis ist die verhandelte Jahressumme deines Kaders, über die Laufzeit geglättet. Nur sie läuft gegen die Linien, nicht die Gehaltsspalte der Tabellen.">
          <small>Deine Gehaltsbasis</small>
          <strong className="bc-t">{C(a.salaryBasis)}</strong>
        </div>
        <div data-bc-tip="Erwartetes Ergebnis am Saisonende: Ausgleich minus Abgabe, bei deinem heutigen Rang. Gebucht wird am Saisonende.">
          <small>{a.gebucht ? "Apron gebucht" : "Apron erwartet"}</small>
          <strong className="bc-t"><Delta wert={a.nettoDelta} suffix="C" schwelle={0.05} /></strong>
        </div>
      </div>
      <div className="fin-hinweis" style={{ marginTop: 10 }} data-testid="fin-apron-kostet-bringt">
        <b>Du liegst {zoneText}.</b>
        <span>
          {apronKostetBringtText({
            zone: a.zone,
            abgabe: a.abgabe,
            ausgleich: a.ausgleich,
            gedeckelt: a.gedeckelt,
            gebucht: a.gebucht,
            distanceLine1: a.distanceLine1,
            distanceLine2: a.distanceLine2,
            line1: a.line1,
            line2: a.line2,
            topf: a.topf,
            zahlerCount: a.zahlerCount,
            empfaengerCount: a.empfaengerCount,
            konjunkturhebel: a.konjunkturhebel,
            capAnteil: APRON_CAP_SHARE_OF_RANK_PAYOUT,
            satzZone1: APRON_RATE_ZONE_1,
            satzZone2: APRON_RATE_ZONE_2,
          })}{" "}
          {apronKonjunkturKurzhinweis({ konjunkturhebel: a.konjunkturhebel, salaryFactor: a.salaryFactor })}
          {a.frozenLines ? "" : " Die Linien sind noch nicht eingefroren: sie wandern, solange das Kauffenster offen ist."}
        </span>
      </div>
      {hatLiga && eigeneLiga ? (
        <div style={{ padding: "8px 10px 0" }}>
          <BcSeg
            ariaLabel="Liga wählen"
            wert={ligaWahl}
            onWahl={setLigaWahl}
            optionen={[
              { id: "eigene", label: eigeneLiga === "liga2" ? "Liga 2" : "Liga 1", titel: "Nur die Teams deiner Liga: eigene Linien, eigener Topf" },
              { id: "beide", label: "Beide Ligen", titel: "Alle Teams; Linien und Topf gelten je Liga, Abstand und Netto je Team gegen die Linie der eigenen Liga" },
            ]}
          />
        </div>
      ) : null}
      <div className="fin-th" style={{ "--cols": cols } as CSSProperties}>
        <FinKopf text="Team" kopf={apronKopf("team")} />
        <FinKopf text="Gehaltsbasis" kopf={apronKopf("basis")} re titel="Weniger Gehalt ist besser: der erste Klick sortiert aufsteigend" />
        <FinKopf text="Abstand 1st Apron" kopf={apronKopf("abstand")} re titel="Kleiner Abstand ist besser: der erste Klick sortiert aufsteigend" />
        <FinKopf text="Zahlt" kopf={apronKopf("zahlt")} re titel="Abgabe an den Topf, höchste zuerst" />
        <FinKopf text="Erhält" kopf={apronKopf("erhaelt")} re titel="Anteil am Topf (nur Teams unter dem 1st Apron), höchster zuerst" />
        <FinKopf text="Netto" kopf={apronKopf("netto")} re />
      </div>
      {ligaZeilen.map((r) => {
        const inhalt = (
          <>
            <span className="fin-nm">
              {r.teamName}
              {r.teamId === eigene ? " · Dein Team" : ""}
              {hatLiga && ligaWahl === "beide" && r.liga ? <small style={{ marginLeft: 6, opacity: 0.7 }}>{r.liga === "liga1" ? "L1" : "L2"}</small> : null}
              {r.rolle === "zahler" ? <span className="fin-marke is-warn" style={{ marginLeft: 8 }}>ZAHLT</span> : null}
              {r.rolle === "empfaenger" ? <span className="fin-marke is-gut" style={{ marginLeft: 8 }}>ERHÄLT</span> : null}
            </span>
            <span className="fin-bt bc-t">{zahl(r.salaryBasis, 1)}</span>
            {/* Ein Abstand ist keine Veränderung und bleibt ohne Farbe (Farbkonzept Abschnitt 4); Zahlt/Erhält und Netto sagen die Richtung.
                Darum steht er in Worten statt mit Vorzeichen („2,3 darunter“), sonst liest er sich wie ein ungefärbtes Plus/Minus. */}
            <span className="fin-bt bc-t">{apronAbstandText(r.distanceLine1)}</span>
            <span className="fin-bt bc-t">{r.abgabe > 0 ? zahl(r.abgabe, 1) : "—"}</span>
            <span className="fin-bt bc-t">{r.ausgleich > 0 ? zahl(r.ausgleich, 1) : "—"}</span>
            <span className="fin-bt bc-t"><Delta wert={r.nettoDelta} nk={1} suffix="C" schwelle={0.05} /></span>
          </>
        );
        const klasse = `fin-tz${r.teamId === eigene ? " is-gew" : ""}`;
        const style = { "--cols": cols } as CSSProperties;
        return onOpenTeam ? (
          <button key={r.teamId} type="button" className={klasse} style={style} onClick={() => onOpenTeam(r.teamId)}>
            {inhalt}
          </button>
        ) : (
          <div key={r.teamId} className={klasse} style={style}>
            {inhalt}
          </div>
        );
      })}
    </div>
  );
}

/* ================================================================ Kontext */

function KontextLage({ m, gameState }: { m: FinanzSeiteModell; gameState: GameState }) {
  const sponsorStand = sponsorCashStand(gameState, m.teamId);
  const ende = m.verlauf[m.verlauf.length - 1]!;
  const farbe = m.lage.ton === "gut" ? "var(--bc-gut)" : m.lage.ton === "acht" ? "var(--bc-acht)" : "var(--bc-warn)";
  const posten = ende.prognosePosten ?? [];
  return (
    <div className="fin-kontext-kb" data-testid="fin-lage">
      <div className="fin-geg" style={{ "--pc": farbe } as CSSProperties}>
        <span className="fin-gic">
          <BcIcon name={m.lage.ton === "gut" ? "check" : "info"} />
        </span>
        <div>
          <b>{m.lage.titel}</b>
          <span>{m.lage.text}</span>
        </div>
      </div>
      {/* Das Saisonende steht oben in der zweiten Kopfzeile. */}
      <div className="fin-rech" style={{ "--n": 1 } as CSSProperties}>
        <div>
          <small>Gehaltsraten</small>
          <strong className="bc-t">{m.gehaltSaison > 0 ? zahl(m.gehaltsraten) : "–"}</strong>
        </div>
      </div>
      <div className="fin-ab2">
        <div className="fin-gk">
          <span>Gehälter</span>
          <em>je Saison, klein je Spieltag</em>
        </div>
        <div className="fin-rek">
          <span>
            <b>{C(m.gehaltSaison)} je Saison</b>
            <small>
              {C(m.gehaltJeSpieltag, 2)} je Spieltag · {m.spieltageGesamt} Spieltage
            </small>
          </span>
        </div>
        {m.vormerk.gehaltZugang > 0 || m.vormerk.gehaltAbgang > 0 ? (
          <div className="fin-rek" data-testid="fin-gehalt-vormerk" data-bc-tip="Gehälter, wenn alle Zusagen und Pläne gelaufen sind: Zugänge dazu (geschätzt, die Forderung heute), Abgänge weg.">
            <span>
              <b>{C(m.gehaltSaisonNachVormerk)} nach den Zusagen</b>
              <small>
                {m.vormerk.gehaltZugang > 0 ? `+${zahl(m.vormerk.gehaltZugang)} Zugänge` : ""}
                {m.vormerk.gehaltZugang > 0 && m.vormerk.gehaltAbgang > 0 ? " · " : ""}
                {m.vormerk.gehaltAbgang > 0 ? `${MINUS}${zahl(m.vormerk.gehaltAbgang)} Abgänge` : ""}
              </small>
            </span>
          </div>
        ) : null}
      </div>
      <div className="fin-ab2">
        <div className="fin-gk">
          <span>{m.saisonendeGebucht ? "Saisonende gebucht" : "Saisonende"}</span>
          <em>{m.saisonendeGebucht ? "gebucht" : "Erwartung"}</em>
        </div>
        {posten.length === 0 ? (
          <div className="fin-txt">{m.saisonendeGebucht ? "Die Saisonabrechnung ist im Kontoauszug." : "Noch keine erwarteten Posten."}</div>
        ) : (
          posten.map((p) => (
            <div className="fin-rek" key={p.key}>
              <span>
                <b>{p.label}</b>
                {p.key === "sponsor" && sponsorStand.hatVertrag ? (
                  <small data-testid="fin-saisonende-sponsor-erklaerung">
                    {sponsorStand.posten.map((t) => `${t.label} ${zahl(t.betrag, 1)}`).join(" · ")} · Stand heute
                  </small>
                ) : null}
                {p.key === "tvgeld" && sponsorStand.tv ? (
                  <small data-testid="fin-saisonende-tv-erklaerung">
                    {/* Vor der Sponsorwahl kennt `sponsorStand` die Aufteilung nicht (0 + 0); der Betrag kommt dann aus der Spieltagsbuchung. */}
                    {sponsorStand.tv.gesamt > 0.004
                      ? `Sockel ${zahl(sponsorStand.tv.sockel, 1)} + ${sponsorStand.tv.modus === "neu" ? "Preisgeld" : "Leistung"} ${zahl(sponsorStand.tv.preisgeld, 1)}`
                      : "je Spieltag gezahlt"}
                    {sponsorStand.tv.korrektur && (sponsorStand.tv.korrektur.gebucht || sponsorStand.tv.korrektur.spieltage > 0)
                      ? ` · Korrektur ${sponsorStand.tv.korrektur.gebucht ? "gebucht" : "Stand heute"} ${sponsorStand.tv.korrektur.betrag > 0 ? "+" : sponsorStand.tv.korrektur.betrag < 0 ? "−" : "±"}${zahl(Math.abs(sponsorStand.tv.korrektur.betrag), 1)} C`
                      : ""}
                  </small>
                ) : null}
              </span>
              <strong className="bc-t"><Delta wert={p.betrag} suffix="C" schwelle={0.05} /></strong>
            </div>
          ))
        )}
        <div className="fin-rek">
          <span>
            <b>Saldo, Rest der Saison</b>
            <small>Kasse danach {C(ende.kasse, 1)} · ohne den schon je Spieltag gebuchten Teil der GuV</small>
          </span>
          <strong className="bc-t"><Delta wert={ende.bewegung} suffix="C" schwelle={0.05} /></strong>
        </div>
        {/* BALKEN „ENDE“ (23.12.): er zeigt nur, was nach den Spieltagsbalken noch dazukommt; hier stehen beide Teile des Saldos. */}
        {!m.saisonendeGebucht && ende.balken != null && Math.abs(ende.bewegung - ende.balken) > 0.05 ? (
          <>
            <div className="fin-rek" data-testid="fin-saldo-spieltage">
              <span>
                <small>davon an den offenen Spieltagen</small>
              </span>
              <strong className="bc-t"><Delta wert={Math.round((ende.bewegung - ende.balken) * 100) / 100} suffix="C" schwelle={0.05} /></strong>
            </div>
            <div className="fin-rek" data-testid="fin-saldo-ende">
              <span>
                <small>davon am Saisonende (Balken „Ende“)</small>
              </span>
              <strong className="bc-t"><Delta wert={ende.balken} suffix="C" schwelle={0.05} /></strong>
            </div>
          </>
        ) : null}
      </div>
      <div className="fin-ab2">
        <div className="fin-gk">
          <span>Prognose Saisonende</span>
          <em>± {zahl(m.prognoseSpanne, 1)} C je offenem Spieltag</em>
        </div>
        <div className="fin-rek">
          <span>
            <b>
              {C(m.prognoseEnde - m.prognoseSpanne, 1)} bis {C(m.prognoseEnde + m.prognoseSpanne, 1)}
            </b>
            <small>Tiefster Stand ab heute {C(tiefAbHeute(m), 1)}</small>
          </span>
          <strong className="bc-t">{C(m.prognoseEnde, 1)}</strong>
        </div>
      </div>
      {m.vormerk.kaeufe.length + m.vormerk.verkaeufe.length > 0 ? (
        <div className="fin-ab2" data-testid="fin-vormerk">
          <div className="fin-gk">
            <span>Zugesagt</span>
            <em>{(m.vormerk.kaeufe[0]?.fensterText ?? m.vormerk.verkaeufe[0]?.fensterText ?? "im nächsten Fenster")}, gebucht erst dann</em>
          </div>
          {m.vormerk.kaeufe.map((k) => (
            <div className="fin-rek" key={`k-${k.playerId}`} data-bc-tip={k.wartet ? `Einig, Bestätigung offen: im Postfach „Akzeptieren“ oder „Abbrechen“. Das Geld ist bis dahin reserviert.` : k.zugesagt ? `Zugesagt: kommt ${k.fensterText} zu den vereinbarten Konditionen. Ablöse und Handgeld sind reserviert.` : `Kauf geplant, wird ${k.fensterText} zum Preis von dann ausgeführt${k.vonKi ? " (vom KI-Manager vorgemerkt)" : ""}. Reserviert ist der Preis von heute.`}>
              <span>
                <b>Kauf: {k.name}</b>
              </span>
              <strong className="bc-t">{k.reserviert > 0 ? <Delta wert={-k.reserviert} suffix="C" schwelle={0.05} /> : "–"}</strong>
            </div>
          ))}
          {m.vormerk.verkaeufe.map((v) => (
            <div
              className="fin-rek"
              key={`v-${v.activePlayerId}`}
              data-bc-tip={v.lage === "zugesagt" ? `Angebot angenommen, läuft ${v.fensterText}.` : v.vermittler ? `Der Vermittler sucht ${v.fensterText} ein Team. Kein garantierter Verkauf, darum steht nur die Spanne und nichts in der Prognose.` : v.aufloesung ? `Auflösung zugesagt, der Vertrag endet ${v.fensterText}. Kein Erlös, der Betrag ist die Abfindung nach heutigem Stand.` : `Verkauf vorgemerkt, wird ${v.fensterText} zum dann gültigen Wert ausgeführt. Der Betrag ist die Schätzung von heute, netto nach Restgehalt.`}
            >
              <span>
                <b>{v.lage === "sucht" ? "Vermittler sucht" : v.lage === "angebot" ? "Angebot" : v.aufloesung ? "Auflösung" : "Verkauf"}: {v.name}</b>
              </span>
              <strong className="bc-t">
                {v.erloesSchaetzung != null ? <Delta wert={v.erloesSchaetzung} suffix="C" schwelle={0.05} /> : v.vermittler ? `${zahl(v.vermittler.preisMin)}–${zahl(v.vermittler.preisMax)}` : "–"}
              </strong>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function KontextQuelle({ m, gew }: { m: FinanzSeiteModell; gew: number }) {
  const p = m.verlauf[gew] ?? m.verlauf[0]!;
  const titel = p.art === "start" ? "Start der Saison" : p.art === "ende" ? "Saisonende" : `Spieltag ${p.label}`;
  return (
    <div className="fin-kontext-kb" data-testid="fin-quelle">
      <div className="fin-geg" style={{ "--pc": "var(--bc-heim)" } as CSSProperties}>
        <span className="fin-gic">
          <BcIcon name="liste" />
        </span>
        <div>
          <b>{titel}</b>
          <span>
            {p.gebucht ? "gebucht" : "Prognose"} · Kasse danach {C(p.kasse, 1)}
          </span>
        </div>
      </div>
      <div className="fin-rech" style={{ "--n": 3 } as CSSProperties}>
        <div className="is-su">
          <small>Bewegung</small>
          <strong className="bc-t"><Delta wert={p.bewegung} nk={1} suffix="C" schwelle={0.05} /></strong>
        </div>
        <div>
          <small>Zeilen</small>
          <strong className="bc-t">{p.zeilen.length || (p.prognosePosten?.length ?? 0)}</strong>
        </div>
        <div>
          <small>Status</small>
          <strong>{p.gebucht ? "Gebucht" : "Erwartet"}</strong>
        </div>
      </div>
      <div className="fin-ab2">
        <div className="fin-gk">
          <span>Zeilen dieser Station</span>
        </div>
        {p.zeilen.length === 0 && !(p.prognosePosten?.length ?? 0) ? (
          <div className="fin-txt">
            {m.jeSpieltag && !p.gebucht && p.art === "spieltag"
              ? `Erwartete Buchung dieses Spieltags: ${Cv(p.bewegung)} (Gehalt, Sponsor-Basis, Gebäude, Rang-Abschlag).`
              : "Keine Buchung. Die Kasse bleibt, wie sie ist."}
          </div>
        ) : null}
        {p.zeilen.map((z, i) => (
          <div className="fin-rek" key={i}>
            <span>
              <b>{z.text}</b>
              <small>{artName(z)} · aus {ledgerText(z.quelle)}</small>
            </span>
            <strong className="bc-t"><Delta wert={z.betrag} suffix="C" schwelle={0.05} /></strong>
          </div>
        ))}
        {(p.prognosePosten ?? []).map((z) => (
          <div className="fin-rek" key={z.key}>
            <span>
              <b>{z.label}</b>
              <small>{z.key === "sponsor" ? "Sponsor, Stand heute (ohne TV-Gelder)" : "Erwartung aus der GuV"}</small>
            </span>
            <strong className="bc-t"><Delta wert={z.betrag} suffix="C" schwelle={0.05} /></strong>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Kasse für die Stufe: exakter Wert oder die Untergrenze der Spanne (Nebel-Regel des Farbkonzepts). */
function kasseUntergrenze(k: NonNullable<FinanceLeagueTableRow["kasse"]>): number | null {
  return k.exakt ? k.wert : k.spanne ? k.spanne.von : null;
}

/** GuV eines Klubs; beim Drüberfahren die Posten, bei fremden Klubs nur die öffentlichen (Scouting-Nebel). */
function GuvZelle({ zeile }: { zeile: FinanceLeagueTableRow }) {
  const zahlFeld = <span className={`fin-bt bc-t ${vz(zeile.guv)}`}>{zahl(zeile.guv, 1)}</span>;
  if (!zeile.guvPosten?.length && zeile.guvPostenVoll !== false) return zahlFeld;
  return (
    <HoverKarte<HTMLSpanElement>
      ausrichtung="mitte"
      inhalt={
        <>
          <div className="bc-hk__kopf"><b>{zeile.teamName}</b><span>GuV p.a. {Cv(zeile.guv, 1)}</span></div>
          <div className="fin-gf-hk">
            {(zeile.guvPosten ?? []).map((p) => (
              <Fragment key={p.key}>
                <span>{p.label}</span>
                <strong className={`bc-t ${vz(p.betrag)}`}>{Cv(p.betrag, 1)}</strong>
              </Fragment>
            ))}
          </div>
          {zeile.guvPostenVoll === false ? <p className="fin-gf-hk-notiz">
              Alles andere = Gehälter{zeile.guvGehaltSpanne ? ` (${zeile.guvGehaltSpanne} C)` : ""}, Sponsor, Marketing, Tickets und Unterhalt zusammen. Einzeln kennst du das bei fremden Klubs nicht.
            </p> : null}
        </>
      }
    >
      {(h) => (
        <span {...h} className={`fin-bt bc-t ${vz(zeile.guv)}`} data-testid={`fin-liga-guv-${zeile.teamId}`}>
          {zahl(zeile.guv, 1)}
        </span>
      )}
    </HoverKarte>
  );
}

function KontextLiga({ rows, eigene, onOpenTeam }: { rows: FinanceLeagueTableRow[]; eigene: string; onOpenTeam?: (id: string) => void }) {
  // Liga-Filter (Chris 24.12.: „hier fehlt mir das für L1 auch noch zu sehen“): Liga 1, Liga 2 oder beide direkt wählbar, Start ist die eigene. Ohne Liga-Zuordnung gibt es keinen Filter.
  const eigeneLiga = rows.find((r) => r.teamId === eigene)?.liga ?? null;
  const hatLiga = rows.some((r) => r.liga != null);
  const [wahl, setLigaWahl] = useState<"liga1" | "liga2" | "beide" | null>(null);
  const ligaWahl = wahl ?? eigeneLiga ?? "beide";
  const sichtbar = useMemo(
    () => (hatLiga && ligaWahl !== "beide" ? rows.filter((r) => r.liga === ligaWahl) : rows),
    [rows, hatLiga, ligaWahl],
  );
  const ligaText = (l: FinanceLeagueTableRow["liga"]) => (l === "liga1" ? "L1" : l === "liga2" ? "L2" : "");
  const { sortiert, kopf } = useTabellenSortierung(
    sichtbar,
    {
      team: { wert: (r) => r.teamName, standard: "auf" },
      kasse: { wert: (r) => r.kasse?.sortWert ?? Number.NEGATIVE_INFINITY },
      guv: { wert: (r) => r.guv },
    },
    { key: "kasse", richtung: "ab" },
  );
  const cols = "minmax(0,2.2fr) minmax(54px,0.7fr) minmax(54px,0.6fr)";
  // Farbkonzept: Kasse nach der Liga-Skala (höher ist besser); fremde Spannen zählen mit der Untergrenze (Nebel, nie der wahre Wert).
  const kassenFeld = sichtbar.map((r) => (r.kasse ? kasseUntergrenze(r.kasse) : null)).filter((x): x is number => x != null);
  return (
    <div className="fin-tl" data-testid="fin-liga">
      {hatLiga ? (
        <div style={{ padding: "0 10px 8px", display: "flex", alignItems: "center", gap: 6 }} role="group" aria-label="Liga wählen">
          {(
            [
              ["liga1", "Liga 1"],
              ["liga2", "Liga 2"],
              ["beide", "Beide"],
            ] as const
          ).map(([id, text]) => (
            <button key={id} type="button" className="fin-chip" aria-pressed={ligaWahl === id} data-testid={`fin-liga-${id}`} onClick={() => setLigaWahl(id)}>
              {text}
            </button>
          ))}
        </div>
      ) : null}
      <div className="fin-th" style={{ "--cols": cols, padding: "0 10px" } as CSSProperties}>
        <FinKopf text="Team" kopf={kopf("team")} />
        <FinKopf text="Kasse" kopf={kopf("kasse")} re />
        <FinKopf text="GuV p.a." kopf={kopf("guv")} re titel="GuV pro Jahr: Gewinn und Verlust einer Saison (Einnahmen minus Ausgaben)" />
      </div>
      {sortiert.map((r) => {
        const inhalt = (
          <>
            <span className="fin-nm">
              {r.teamName}
              {r.teamId === eigene ? " · Dein Team" : ""}
              {hatLiga && ligaWahl === "beide" && r.liga ? <small style={{ marginLeft: 6, opacity: 0.7 }}>{ligaText(r.liga)}</small> : null}
            </span>
            <span className="fin-bt bc-t" title={r.kasse && !r.kasse.exakt ? "Fremde Kasse nur als Spanne" : undefined}>
              {r.kasse ? (
                <WertKaestchen
                  wert={kasseUntergrenze(r.kasse)}
                  skala="liga"
                  feld={kassenFeld}
                  feldName={ligaWahl === "beide" ? "beiden Ligen" : ligaWahl === "liga2" ? "Liga 2" : "Liga 1"}
                  nebel={!r.kasse.exakt}
                  text={r.kasse.exakt ? zahl(r.kasse.wert as number, 1) : r.kasse.spanneText}
                  tip={r.kasse.exakt ? undefined : "Fremde Kasse nur als Spanne, die Stufe zählt die Untergrenze"}
                />
              ) : "—"}
            </span>
            <GuvZelle zeile={r} />
          </>
        );
        const style = { "--cols": cols, padding: "0 10px" } as CSSProperties;
        const klasse = `fin-tz${r.teamId === eigene ? " is-gew" : ""}`;
        return onOpenTeam ? (
          <button key={r.teamId} type="button" className={klasse} style={style} onClick={() => onOpenTeam(r.teamId)}>
            {inhalt}
          </button>
        ) : (
          <div key={r.teamId} className={klasse} style={style}>
            {inhalt}
          </div>
        );
      })}
    </div>
  );
}

/* ================================================================ Seite */

export default function FinanzenModern({
  gameState,
  teamId,
  finanzen,
  leagueTable,
  salaryFactorOutlook,
  onOpenTeam,
  onVorstandAktion,
  onArenaAktion,
  onOpenOffice,
  kannVerwalten = false,
  onKreditAufnehmen,
  saveId,
  onKreditAbloesen,
  startAnsicht = "uebersicht",
  startKontext = "lage",
}: FinanzenModernProps) {
  const [ansicht, setAnsicht] = useSeitenStand<Ansicht>("finanzen:ansicht", startAnsicht);
  useEffect(() => hoereAufSeitenReiter("finanzen", setAnsicht), [setAnsicht]);
  const [kontext, setKontext] = useState<KontextReiter>(startKontext);
  const [gewStation, setGewStation] = useState<number | null>(null);
  const [gewZeile, setGewZeile] = useState<string | null>(null);

  const m = useMemo(() => (teamId ? buildFinanzSeiteModell(gameState, teamId, finanzen) : null), [gameState, teamId, finanzen]);
  // Kennzahl des Reiters Kredite: Schulden und Zahl der laufenden Kredite (billig, die ganze Kredite-Seite baut erst der Reiter selbst).
  const kreditKopf = useMemo(() => {
    if (!teamId) return { schulden: 0, anzahl: 0 };
    const laufend = (gameState.seasonState.loans ?? []).filter((l) => l.borrowerTeamId === teamId && l.status === "active");
    return { schulden: getTeamOutstandingDebt(gameState, teamId), anzahl: laufend.length };
  }, [gameState, teamId]);

  if (!teamId || !m) {
    return (
      <div className="bc fin" data-testid="finanzen-modern">
        <div className="fin-leer">
          <b>Kein Team gewählt.</b> Die Finanzen zeigen immer das eigene Team.
        </div>
      </div>
    );
  }

  const stationJetzt = Math.min(m.verlauf.length - 2, Math.max(0, m.spieltag));
  const gew = gewStation != null && gewStation < m.verlauf.length ? gewStation : stationJetzt;
  const wahlStation = (i: number) => {
    setGewStation(i);
    setKontext("quelle");
  };
  const s: VorstandBudgetStand = m.stand;
  const sponsorStand = sponsorCashStand(gameState, teamId);
  const wappen = getStaticTeamLogoUrl(teamId) ?? gameState.teams.find((t) => t.teamId === teamId)?.logoPath ?? null;
  const ende = m.verlauf[m.verlauf.length - 1]!;
  // Kennzahlen der Kachelreihe: dieselben Quellen wie die jeweilige Ansicht (gezeigt = gebucht).
  const geldfluss = buildGeldflussModell(m);
  const apron = m.finanzen?.apron ?? null;
  const fanbasis = arenaAktiv(gameState) ? holeArenaStand(gameState, teamId).fanbasis : null;
  const titel: Record<Ansicht, [string, string]> = {
    uebersicht: ["Kassenverlauf", "Klick auf eine Station öffnet ihre Buchungen"],
    geldfluss: ["Geldfluss der Saison", "Woher das Geld kommt, wohin es geht und wie groß die Lücke ist. Maus auf ein Feld zeigt die genauen Zahlen"],
    kontoauszug: ["Kontoauszug", "Jede Zeile aus den vorhandenen Buchungsquellen, nichts doppelt gerechnet"],
    budgets: ["Zwei Budgets des Vorstands", "Das Geld bleibt auf dem Konto. Begrenzt ist, was du ausgeben darfst."],
    sponsor: ["Sponsor", "Der Vertrag trägt das Gehaltsbudget"],
    guv: ["Gewinn und Verlust", "Alle Posten der Saison, gezeigt = gebucht"],
    apron: ["Apron", "Wer wegen hoher Gehälter zahlt und wer ausgeschüttet bekommt"],
    arena: ["Arena & Fans", "Tickets, Dauerkarten, Ausbau von Hand und Medaillen"],
    kredite: ["Kredite", "Was du schuldest, was ein neuer Kredit kostet, wie die Liga dasteht"],
  };
  const spieltagText = (m.spieltag <= 0 ? "vor Spieltag 1" : `nach Spieltag ${m.spieltag} von ${m.spieltageGesamt}${m.spieltagLaeuft != null ? ` · Tag ${m.spieltagLaeuft} läuft` : ""}`).toUpperCase();

  return (
    <div className="bc fin" data-testid="finanzen-modern">
      <SeitenInfo seite="finanzen" />
      <FoundationSeitenKennzahlen testId="finanzen-kennzahlen" kacheln={finanzKacheln(m, gameState)} />
      <BcHero
        className="fin-hero-kacheln"
        wappen={wappen}
        wappenAlt={m.teamName}
        dachzeile={
          <>
            Saison {m.saisonNummer} · {spieltagText}
          </>
        }
        untertitel={
          <>
            {m.teamName} · <span style={{ color: m.lage.ton === "gut" ? "var(--bc-gut)" : m.lage.ton === "acht" ? "var(--bc-acht)" : "var(--bc-warn)" }}>{m.lage.titel}</span>
          </>
        }
        mitte={
          // EINE Kachelreihe für alle Ansichten (Chris, 24.12.): keine zweite Reiterzeile mehr im Blatt darunter.
          <>
            <BcReiter
              aktiv={ansicht === "uebersicht"}
              onClick={() => setAnsicht("uebersicht")}
              eyebrow={m.spieltag <= 0 ? "Vor Spieltag 1" : `Nach Spieltag ${m.spieltag}`}
              titel="Kasse"
              testId="fin-tab-uebersicht"
              symbol={<BcIcon name="karte" />}
              wert={zahl(m.kasse, 1)}
              wertNote="C heute"
            />
            <BcReiter
              aktiv={ansicht === "geldfluss"}
              onClick={() => setAnsicht("geldfluss")}
              eyebrow="Ganze Saison"
              titel="Geldfluss"
              testId="fin-tab-geldfluss"
              symbol={<BcIcon name="fluss" />}
              wert={geldfluss ? zahl(geldfluss.summeEin, 1) : "–"}
              wertNote="C Einnahmen"
            />
            <BcReiter
              aktiv={ansicht === "kontoauszug"}
              onClick={() => setAnsicht("kontoauszug")}
              eyebrow="Diese Saison"
              titel="Kontoauszug"
              testId="fin-tab-kontoauszug"
              symbol={<BcIcon name="liste" />}
              wert={m.kontoauszug.zeilen.length}
              wertNote={m.kontoauszug.zeilen.length === 1 ? "Buchung" : "Buchungen"}
            />
            <BcReiter
              aktiv={ansicht === "budgets"}
              onClick={() => setAnsicht("budgets")}
              eyebrow="Vorstand"
              titel="Budgets"
              testId="fin-tab-budgets"
              symbol={<BcIcon name="krone" />}
              wert={zahl(transferFreiAufteilung(s.investition).abloese, 1)}
              wertNote="C frei"
            />
            <BcReiter
              aktiv={ansicht === "sponsor"}
              onClick={() => setAnsicht("sponsor")}
              eyebrow="Erwartet"
              titel="Sponsor"
              testId="fin-tab-sponsor"
              symbol={<BcIcon name="team" />}
              wert={sponsorStand.hatVertrag ? zahl(sponsorStand.erwartet, 1) : "–"}
              wertNote="C je Saison"
              titelAttr={sponsorStand.tv ? "Alles Sponsor-Geld dieser Saison, Stand heute. Ohne TV-Gelder, die sind ein eigener Posten." : "Alles Sponsor-Geld dieser Saison, Stand heute."}
            />
            <BcReiter
              aktiv={ansicht === "kredite"}
              onClick={() => setAnsicht("kredite")}
              eyebrow={`${kreditKopf.anzahl} ${kreditKopf.anzahl === 1 ? "Kredit" : "Kredite"}`}
              titel="Kredite"
              testId="fin-reiter-kredite"
              symbol={<BcIcon name="bank" />}
              wert={zahl(kreditKopf.schulden, 1)}
              wertNote="C Schulden"
            />
            <BcReiter
              aktiv={ansicht === "guv"}
              onClick={() => setAnsicht("guv")}
              eyebrow="Prognose"
              titel="GuV"
              testId="fin-tab-guv"
              symbol={<BcIcon name="balken" />}
              wert={m.guvPrognose == null ? "–" : <Delta wert={m.guvPrognose} nk={1} schwelle={0.05} />}
              wertNote="C Saison"
            />
            <BcReiter
              aktiv={ansicht === "apron"}
              onClick={() => setAnsicht("apron")}
              eyebrow={apron?.gebucht ? "Gebucht" : "Erwartet"}
              titel="Apron"
              testId="fin-tab-apron"
              symbol={<BcIcon name="waage" />}
              wert={apron ? <Delta wert={apron.nettoDelta} nk={1} schwelle={0.05} /> : "–"}
              wertNote="C netto"
              titelAttr={titel.apron[1]}
            />
            <BcReiter
              aktiv={ansicht === "arena"}
              onClick={() => setAnsicht("arena")}
              eyebrow="Heimspiele"
              titel="Arena & Fans"
              testId="fin-tab-arena"
              symbol={<BcIcon name="stadion" />}
              wert={fanbasis == null ? "–" : Math.round(fanbasis).toLocaleString("de-DE")}
              wertNote="Fans"
            />
          </>
        }
        rechts={
          ansicht === "kredite" ? (
            <FinanzenKreditKopfRechts gameState={gameState} teamId={teamId} />
          ) : (
            <div className="fin-frist">
              <em>{m.saisonendeGebucht ? "Saisonabrechnung gebucht" : "Noch zu buchen bis Saisonende"}</em>
              <strong className="bc-t"><Delta wert={ende.bewegung} suffix="C" schwelle={0.05} /></strong>
            </div>
          )
        }
      />
      {ansicht === "kredite" ? (
        <FinanzenKredite saveId={saveId} gameState={gameState} teamId={teamId} m={m} kannVerwalten={kannVerwalten} onAufnehmen={onKreditAufnehmen} onAbloesen={onKreditAbloesen} />
      ) : (
      <div className="fin-work">
        <section className="fin-pan" aria-label="Finanzen">
          <div className="fin-pk">
            <h2>{titel[ansicht][0]}</h2>
            <span className="fin-hin">{titel[ansicht][1]}</span>
            <span className="fin-sp" />
            {ansicht === "budgets" ? (
              <span className="fin-seg" aria-label="Phase">
                <button type="button" aria-pressed={evaluateGamePhaseAction(gameState, "credit_borrow").allowed} disabled>
                  Fenster
                </button>
                <button type="button" aria-pressed={!evaluateGamePhaseAction(gameState, "credit_borrow").allowed} disabled>
                  Saison
                </button>
              </span>
            ) : null}
          </div>
          <div className="fin-kb">
            {ansicht === "uebersicht" ? <Uebersicht m={m} gew={gew} setGew={wahlStation} sponsorOhneRang={sponsorStand.ohneRang} /> : null}
            {ansicht === "geldfluss" ? <GeldflussGrafik m={m} /> : null}
            {ansicht === "kontoauszug" ? <Kontoauszug m={m} gew={gewZeile} onZeile={setGewZeile} /> : null}
            {ansicht === "budgets" ? (
              <BudgetsAnsicht m={m} gameState={gameState} onAktion={onVorstandAktion} onOpenOffice={onOpenOffice} kannSchreiben={kannVerwalten} />
            ) : null}
            {ansicht === "sponsor" ? <SponsorAnsicht m={m} gameState={gameState} /> : null}
            {ansicht === "guv" ? <GuvAnsicht m={m} salaryFactorOutlook={salaryFactorOutlook} /> : null}
            {ansicht === "arena" ? <ArenaAnsicht gameState={gameState} teamId={teamId} onAktion={onArenaAktion} kannSchreiben={kannVerwalten} /> : null}
            {ansicht === "apron" ? <ApronAnsicht m={m} eigene={teamId} onOpenTeam={onOpenTeam} /> : null}
          </div>
          <div className="fin-kf">
            <span>
              <i style={{ background: "var(--bc-heim)" }} />
              Kasse gebucht
            </span>
            <span>
              <i style={{ background: "var(--bc-creme)" }} />
              Prognose
            </span>
            <span className="fin-sp" />
            <span>Einheit C · Gehälter je Saison, klein je Spieltag</span>
          </div>
        </section>
        <aside className="fin-pan" aria-label="Kontext">
          {/* Keine zweite Reiterzeile (Chris, 17./18.12.): der Kontext wechselt über einen Umschalter im Kopf des Blatts. */}
          <div className="fin-pk" data-testid="fin-kontext-kopf">
            <h2>Kontext</h2>
            <span className="fin-sp" />
            <BcSeg
              ariaLabel="Kontext wählen"
              wert={kontext}
              onWahl={(id: KontextReiter) => setKontext(id)}
              optionen={[
                { id: "lage" as KontextReiter, label: "Lage", titel: "Wie steht die Kasse, was kommt bis Saisonende" },
                { id: "quelle" as KontextReiter, label: "Quelle", titel: "Die Buchungen der gewählten Station im Kassenverlauf" },
                { id: "liga" as KontextReiter, label: "Liga", titel: "Kasse und GuV aller Teams im Vergleich" },
              ]}
            />
          </div>
          <div className="fin-kb">
            {kontext === "lage" ? <KontextLage m={m} gameState={gameState} /> : null}
            {kontext === "quelle" ? <KontextQuelle m={m} gew={gew} /> : null}
            {kontext === "liga" ? <KontextLiga rows={leagueTable} eigene={teamId} onOpenTeam={onOpenTeam} /> : null}
          </div>
        </aside>
      </div>
      )}
    </div>
  );
}

