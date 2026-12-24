"use client";

/**
 * BUDGET-GESPRAECH, Schritt „Verhandeln“ unter der Regel BUDGET_HEBEL (13.12.): vier Hebel-Spalten mit je vier bis fuenf Stufen und eine
 * schmale Leiste „Extras“ (Sonderantrag, Vertrauen einsetzen). Vorlage: public/mockups/budget-gespraech-hebel-07-12.html (PR #2024), Konzept
 * docs/design/budget-gespraech-hebel-07-12.md, Anpassungen docs/design/budget-gespraech-hebel-bau-13-12.md.
 * Reine Anzeige und Eingabe: alle Zahlen kommen aus `baueHebelSpalten` (dieselbe Rechnung wie die Buchung), nichts wird hier gerechnet.
 */

import { useMemo } from "react";

import { baueHebelSpalten, type HebelZeile } from "@/lib/finance/budget-hebel-zeilen";
import { DRAFT_RUECKLAGE_GRUND, ruecklageImStartdraftFest } from "@/lib/finance/draft-ruecklage";
import { vorstandZielZusageAktivFuer } from "@/lib/resolve/vorstand-ziel-zusage";
import type { BudgetUrteil, BudgetWahl } from "@/lib/finance/vorstand-budget-gespraech";
import type { GameState } from "@/lib/data/olyDataTypes";
import { zahl } from "./office-format";

type Props = {
  gameState: GameState;
  teamId: string;
  wahl: BudgetWahl;
  urteil: BudgetUrteil;
  setWahl: (f: (w: BudgetWahl) => BudgetWahl) => void;
  zielRang: number | null;
  saisonNr: number;
  /** Laufender Startdraft mit gemeinsamer Kasse: die Stufe aendert dort den Transfertopf nicht. */
  imDraft?: boolean;
};

const f1 = (v: number) => zahl(v, 1);

function Marken({ z }: { z: HebelZeile }) {
  if (z.zusage <= 0 && z.bitte <= 0) return <span className="pkt n">0</span>;
  return (
    <>
      {z.zusage > 0 ? <span className="pkt g" title="Zusage: bringt Gewicht">+{f1(z.zusage).replace(",0", "")}</span> : null}
      {z.bitte > 0 ? <span className="pkt p" title="Bitte: kostet Preis">−{f1(z.bitte).replace(",0", "")}</span> : null}
    </>
  );
}

function Zeile({ z, onWahl, einheitC }: { z: HebelZeile; onWahl: () => void; einheitC: boolean }) {
  const gesperrt = z.gesperrt != null;
  return (
    <button
      type="button"
      className={`opt${z.vorschlag ? " vor" : ""}`}
      aria-pressed={z.gewaehlt}
      disabled={gesperrt}
      onClick={onWahl}
      data-stufe={z.schluessel}
    >
      <span className="punkt" />
      <span className="kopf">
        <strong>{z.name}</strong>
        <b className="t">{gesperrt && z.gross === 0 ? "–" : z.grossEinheit === "%" ? `${z.gross} %` : einheitC ? `${f1(z.gross)} C` : `${z.gross}`}</b>
      </span>
      <span className="eff"><Marken z={z} /></span>
      <span className="txt">{z.text}</span>
      <span className="folge">{gesperrt ? <span className="schloss">{z.gesperrt}</span> : z.folge}</span>
    </button>
  );
}

export default function BudgetHebelSpalten({ gameState, teamId, wahl, urteil, setWahl, zielRang, saisonNr, imDraft }: Props) {
  const alles = wahl.ambition === "alles";
  const spalten = useMemo(
    () => baueHebelSpalten(gameState, teamId, wahl, urteil.quoteBasis, alles),
    // Die Zeilen rechnen mit der ganzen Wahl: jede Stufe zeigt, was sie bei den uebrigen gesetzten Hebeln bewirkt.
    [gameState, teamId, wahl, urteil.quoteBasis, alles],
  );
  const ruecklageFest = ruecklageImStartdraftFest(gameState);
  const unter = {
    ambition: vorstandZielZusageAktivFuer(gameState)
      ? "Höheres Ziel: bringt Gewicht, Geld nur, wenn er mehr freigeben kann. Über 100 % ist ein Vorgriff auf die Rücklage."
      : "Freigabe gegen Zielrang. Über 100 % ist ein Vorgriff auf die Rücklage, nie ein Kredit.",
    ruecklage: ruecklageFest
      ? DRAFT_RUECKLAGE_GRUND
      : imDraft
      ? "Im Startdraft bleibt die Rücklage ganz stehen. Deine Stufe gilt ab dem Ende des Drafts."
      : `Weich: bestimmt, wie viel der Transfertopf zurückhält. Saison ${saisonNr <= 2 ? "1 und 2: Regel ist die halbe" : "3 und später: volle Regel"}.`,
    gehalt: "Gehaltstopf je Saison. Eine freiwillige Zusage, kein Deckel: ohne sie gilt der Rahmen des Vorstands.",
    invest: "Teil des Transfertopfs fest für Arena und Gebäude: weniger für Ablösen.",
  };
  return (
    <>
      <div className="raster hebel4" data-testid="budget-hebel-spalten">
        <div className="karte">
          <h3>1 · Ambition</h3>
          <div className="unter">{unter.ambition}</div>
          <div className="wahl">
            {spalten.ambition.map((z) => (
              <Zeile key={z.schluessel} z={z} einheitC={false} onWahl={() => setWahl((w) => ({ ...w, ambitionSchritt: Number(z.schluessel) as never, ambition: Number(z.schluessel) > 0 ? "hoch" : Number(z.schluessel) < 0 ? "tief" : "ziel", zusagen: w.zusagen.filter((a) => a === "vertrauen") }))} />
            ))}
          </div>
        </div>
        <div className={`karte${alles ? " aus" : ruecklageFest ? " fest" : ""}`} data-testid="budget-ruecklage">
          <h3>2 · Rücklage</h3>
          <div className="unter">{unter.ruecklage}</div>
          <div className="wahl">
            {spalten.ruecklage.map((z) => (
              <Zeile key={z.schluessel} z={z} einheitC onWahl={() => setWahl((w) => ({ ...w, ruecklage: z.schluessel as BudgetWahl["ruecklage"] }))} />
            ))}
          </div>
        </div>
        <div className="karte">
          <h3>3 · Gehaltsrahmen</h3>
          <div className="unter">{unter.gehalt}</div>
          <div className="wahl">
            {spalten.gehaltsrahmen.map((z) => (
              <Zeile
                key={z.schluessel}
                z={z}
                einheitC
                onWahl={() => setWahl((w) => ({ ...w, gehaltsrahmen: z.schluessel as BudgetWahl["gehaltsrahmen"], zusagen: w.zusagen.filter((a) => a !== "deckel") }))}
              />
            ))}
          </div>
        </div>
        <div className="karte">
          <h3>4 · Investitionen</h3>
          <div className="unter">{unter.invest}</div>
          <div className="wahl">
            {spalten.investition.map((z) => (
              <Zeile key={z.schluessel} z={z} einheitC onWahl={() => setWahl((w) => ({ ...w, investition: Number(z.schluessel) as BudgetWahl["investition"] }))} />
            ))}
          </div>
        </div>
      </div>
      <div className="extras">
        <div className="titel"><b>Extras</b><span className="gk">Sonderantrag</span></div>
        <button
          type="button"
          className="schalt rot"
          aria-pressed={alles}
          onClick={() => setWahl((w) => ({ ...w, ambition: w.ambition === "alles" ? "ziel" : "alles", ambitionSchritt: 0, ruecklage: "normal", zusagen: w.zusagen.filter((a) => a === "vertrauen") }))}
        >
          <span className="kipp" />
          <span><strong>Alles auf eine Karte</strong><span className="txt">Kasse bis auf 5 % frei, Ziel 2 Plätze besser{zielRang != null ? ` (Rang ${Math.max(1, zielRang - 2)})` : ""}, +0,75 / −1,00 · ersetzt Hebel 1 und 2</span></span>
          <span className="pkt p">−20</span>
        </button>
        <button
          type="button"
          className="schalt"
          aria-pressed={wahl.zusagen.includes("vertrauen")}
          onClick={() => setWahl((w) => ({ ...w, zusagen: w.zusagen.includes("vertrauen") ? w.zusagen.filter((a) => a !== "vertrauen") : [...w.zusagen, "vertrauen"] }))}
        >
          <span className="kipp" />
          <span><strong>Vertrauen einsetzen</strong><span className="txt">−0,25 Vertrauen, sofort</span></span>
          <span className="pkt g">+3</span>
        </button>
      </div>
    </>
  );
}
