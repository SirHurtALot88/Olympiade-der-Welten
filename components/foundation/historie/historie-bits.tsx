"use client";

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { deltaKlasse } from "@/components/foundation/broadcast/Delta";
import { BcIcon, BcReiter, BcReiterKachel, BcReiterZeile, type BcIconName } from "@/components/foundation/broadcast";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { HISTORIE_REITER } from "@/lib/foundation/suche-ziele";
import { tastenReiter } from "@/lib/foundation/tastatur-fenster";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueHistorieSaisons, rekordmeister, type HistorieTeamSaison } from "@/lib/foundation/historie-modern";
import { baueTransferChronik } from "@/lib/foundation/transfer-chronik";
import { startplatzLigaAktivFuer } from "@/lib/resolve/startplatz-liga";
import { alleErinnerungsfotos } from "@/lib/feier/feier-ansicht";
import { leseSaisonHistorie } from "@/lib/persistence/foundation-season-history-projection";

import "./historie-modern.css";

/** Zahl mit Komma, `null` → „—". */
export function fmtZahl(wert: number | null | undefined, stellen = 1): string {
  if (wert == null || !Number.isFinite(wert)) return "—";
  return wert.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
}

/** Geld in C ohne Einheit. */
export function fmtC(wert: number | null | undefined, stellen = 1): string {
  return fmtZahl(wert, stellen);
}

/** Vorzeichen-Zahl: „+2,0", „−0,7"; Null als „0,0". */
export function fmtVz(wert: number | null | undefined, stellen = 1): string {
  if (wert == null || !Number.isFinite(wert)) return "—";
  const text = Math.abs(wert).toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
  return `${wert > 0 ? "+" : wert < 0 ? "−" : ""}${text}`;
}

/** Vorzeichen-Geld mit Farbe (grün/rot), Einheit C. */
export function Cv({ wert, einheit = true }: { wert: number | null | undefined; einheit?: boolean }) {
  if (wert == null || !Number.isFinite(wert)) return <span className="null" style={{ color: "var(--stumm)" }}>—</span>;
  return (
    <span className={deltaKlasse(wert, 0.05)}>
      {fmtVz(wert)}
      {einheit ? " C" : ""}
    </span>
  );
}

export function Wappen({ teamId, name, klein = true }: { teamId: string; name: string; klein?: boolean }) {
  return (
    <OptimizedMediaImage
      src={getTeamLogoBrowserUrl(teamId, null)}
      alt={`${name} Wappen`}
      className={klein ? "lg k" : "lg"}
      loading="lazy"
      fallbackLabel={name.slice(0, 2).toUpperCase()}
    />
  );
}

/** Umschalter mit einer aktiven Option. */
export function Seg<T extends string>({
  optionen,
  wert,
  onWahl,
  ariaLabel,
}: {
  optionen: ReadonlyArray<{ id: T; label: ReactNode }>;
  wert: T;
  onWahl: (id: T) => void;
  ariaLabel: string;
}) {
  return (
    <div className="seg" role="group" aria-label={ariaLabel}>
      {optionen.map((option) => (
        <button
          key={option.id}
          type="button"
          className={wert === option.id ? "an" : undefined}
          aria-pressed={wert === option.id}
          onClick={() => onWahl(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Tabellenkopf; Eintraege mit `onKlick` sind sortierbar. */
export function ThZeile({
  spalten,
  raster,
}: {
  spalten: ReadonlyArray<{ text: ReactNode; links?: boolean; onKlick?: () => void; aktiv?: boolean; /** Aufsteigend sortiert (Pfeil nach oben). */ auf?: boolean }>;
  raster: string;
}) {
  return (
    <div className="th" style={{ gridTemplateColumns: raster }} role="row">
      {spalten.map((spalte, index) => (
        <span key={index} className={spalte.links ? "li" : undefined} role="columnheader">
          {spalte.onKlick ? (
            <button
              type="button"
              className={spalte.aktiv ? "an" : undefined}
              onClick={spalte.onKlick}
              title="Klick sortiert, nochmal klicken dreht die Richtung"
            >
              {spalte.text}
              {spalte.aktiv ? (spalte.auf ? " ▴" : " ▾") : ""}
            </button>
          ) : (
            spalte.text
          )}
        </span>
      ))}
    </div>
  );
}

export function LigaMarke({ liga }: { liga: number | null }) {
  if (liga == null) return null;
  return <span className={`tg ${liga === 1 ? "l1" : "l2"}`}>Liga {liga}</span>;
}

/** Marken einer Team-Saison: Meister / Meister Liga 2 / Aufstieg / Abstieg. */
export function ZeilenMarke({ zeile, mitText = true }: { zeile: HistorieTeamSaison; mitText?: boolean }) {
  // Der Text steht in `.tgtx`: in schmalen Tabellenzeilen (historie-modern.css) bleibt nur das Zeichen, der Teamname behält Platz.
  const tx = (text: string, kurz: string) => (mitText ? <span className="tgtx">{text}</span> : kurz);
  if (zeile.meister) return <span className="tg voll2">{mitText ? <><span className="tgtx">Meister</span><span className="tgkurz">★</span></> : "★"}</span>;
  if (zeile.meisterLiga2) return <span className="tg g">▲ {tx("Meister Liga 2", "M2")}</span>;
  if (zeile.aufstieg) return <span className="tg g">▲ {tx("Aufstieg", "auf")}</span>;
  if (zeile.abstieg) return <span className="tg w">▼ {tx("Abstieg", "ab")}</span>;
  return null;
}

export const leerStil: CSSProperties = { color: "var(--stumm)" };

/** Platz über beide Ligen als Text: 17 → „L2 · 1.", sonst „11.". */
export function positionText(position: number | null): string {
  if (position == null) return "—";
  return position > 16 ? `L2 · ${position - 16}.` : `L1 · ${position}.`;
}

/** Gesamtstaerke fuer Teams ohne Daten: nichts erfinden, Strich zeigen. */
export function Strich() {
  return <span style={leerStil}>—</span>;
}

export type BandKpi = { label: string; wert: ReactNode; klein?: ReactNode; ton?: "plus" | "minus" };

/** Platz hinter den Reitern, in den die Historie-Seiten ihre Kennzahlen setzen. */
const KOPF_SLOT_ID = "historie-reiter-slot";

const REITER_SYMBOL: Record<string, BcIconName> = { archiv: "liste", transfers: "fluss", ewig: "team", rekorde: "krone", fotos: "karte" };

/** Die eine Zahl je Reiter (Chris, 02.01.), aus denselben Rechenstellen wie die Seiten. Ohne Wert bleibt der Reiter ohne Zahl. */
function reiterZahlen(gameState: GameState | null | undefined, teamId: string | null | undefined, darfVerwalten: boolean): Record<string, { wert: ReactNode; wertNote: string } | undefined> {
  if (!gameState) return {};
  const saisons = baueHistorieSaisons(leseSaisonHistorie(gameState), 6, { startplatzInEigenerLiga: startplatzLigaAktivFuer(gameState) });
  const rekord = rekordmeister(saisons);
  const fotos = alleErinnerungsfotos(gameState).length;
  const laufend = teamId ? baueTransferChronik(gameState, teamId, darfVerwalten).find((x) => x.laufend) : null;
  return {
    archiv: saisons.length ? { wert: saisons.length, wertNote: saisons.length === 1 ? "Saison" : "Saisons" } : undefined,
    transfers: laufend ? { wert: laufend.zugaenge + laufend.abgaenge, wertNote: "diese Saison" } : undefined,
    ewig: rekord ? { wert: rekord.teamCode, wertNote: `${rekord.titel}× Meister` } : undefined,
    fotos: fotos ? { wert: fotos, wertNote: fotos === 1 ? "Foto" : "Fotos" } : undefined,
  };
}

/** Kopf der Historie (Chris, 02.01.): Wappen und Reiter in EINER Zeile, die Kennzahlen der Seite dahinter. */
export function HistorieKopf({
  aktiv,
  onReiter,
  wappen,
  teamName,
  gameState,
  teamId,
  darfVerwalten = false,
}: {
  aktiv: string;
  gameState?: GameState | null;
  teamId?: string | null;
  darfVerwalten?: boolean;
  onReiter: (reiter: (typeof HISTORIE_REITER)[number]) => void;
  wappen?: string | null;
  teamName?: string;
}) {
  const zahlen = useMemo(() => reiterZahlen(gameState, teamId, darfVerwalten), [gameState, teamId, darfVerwalten]);
  return (
    <div className="bc hi-kopf" data-testid="historie-reiter" {...tastenReiter()}>
      <BcReiterZeile wappen={wappen} wappenAlt={teamName}>
        {HISTORIE_REITER.map((r) => (
          <BcReiter key={r.id} testId={`historie-reiter-${r.id}`} aktiv={aktiv === r.id} onClick={() => onReiter(r)} titel={r.label} wert={zahlen[r.id]?.wert} wertNote={zahlen[r.id]?.wertNote} symbol={<BcIcon name={REITER_SYMBOL[r.id] ?? "liste"} />} />
        ))}
        <div id={KOPF_SLOT_ID} className="hi-kopf__slot" />
      </BcReiterZeile>
    </div>
  );
}

/** Kennzahlen der Seite als Kacheln in der Reiter-Zeile (ohne Kopf, z. B. in Tests, wird nichts gerendert). */
export function HistorieBandKpis({ items }: { items: readonly BandKpi[] }) {
  const [ziel, setZiel] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setZiel(document.getElementById(KOPF_SLOT_ID)), []);
  if (!ziel) return null;
  return createPortal(
    <div className="hi-kopf__kacheln" data-testid="historie-bandkpis">
      {items.map((item) => (
        <BcReiterKachel key={item.label} titel={item.label} wert={item.ton === "minus" ? <span className="is-minus">{item.wert}</span> : item.wert} wertNote={item.klein} />
      ))}
    </div>,
    ziel,
  );
}

const ENTWURF_BREITE_REM = 116;
const ENTWURF_HOEHE_REM = 67.5;

/**
 * Seitenwurzel der Historie: fuellt die Flaeche, die die Shell uebrig laesst, und skaliert die Wurzelgroesse mit
 * (Entwurfsmass 120 x 67,5 rem = 1920 x 1080 bei 16 px, abzueglich 4 rem Schiene) wie die Startseite
 * (useVolleFlaeche in HomeModern). Nichts scrollt auf Seitenebene; Listen scrollen in ihrer Karte.
 */
export function HistorieSeite({ className, testId, children }: { className: string; testId: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const messe = () => {
      if (window.matchMedia("(max-width: 760px)").matches) {
        el.style.removeProperty("--hi-u");
        el.style.removeProperty("--hi-h");
        return;
      }
      const breite = el.parentElement?.clientWidth ?? window.innerWidth;
      const oben = el.getBoundingClientRect().top;
      const hoehe = Math.max(480, window.innerHeight - oben - 4);
      const u = Math.min(34, Math.max(12.5, Math.min(breite / ENTWURF_BREITE_REM, hoehe / ENTWURF_HOEHE_REM)));
      el.style.setProperty("--hi-u", `${u.toFixed(2)}px`);
      el.style.setProperty("--hi-h", `${Math.floor(hoehe)}px`);
      const ueber = document.documentElement.scrollHeight - window.innerHeight;
      if (ueber > 0) el.style.setProperty("--hi-h", `${Math.max(480, Math.floor(hoehe - ueber))}px`);
    };
    messe();
    const beobachter = new ResizeObserver(messe);
    if (el.parentElement) beobachter.observe(el.parentElement);
    // Waechst der Kopf erst nachtraeglich (Daten kommen spaet), aendert sich nur die Seite als Ganzes: auch dann neu messen.
    beobachter.observe(document.body);
    window.addEventListener("resize", messe);
    return () => {
      beobachter.disconnect();
      window.removeEventListener("resize", messe);
    };
  }, []);
  return (
    <div ref={ref} className={`hist ${className}`} data-testid={testId}>
      {children}
    </div>
  );
}
