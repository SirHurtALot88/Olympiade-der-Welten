"use client";

/**
 * WERBESATZ DES TEAMS (22.12., Star-Kurve): eine Stufe fuers ganze Team. Jede Schaltflaeche zeigt, was die Stufe je Saison in die Kasse bringt und
 * was sie mit der Moral macht (dieselbe Funktion wie die Buchung). Geschrieben wird nur ueber den Server (`POST /api/marketing`).
 */
import { useMemo, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { MarketingAktionFn } from "@/lib/marketing/marketing-aktion-typen";
import { WERBESATZ_NAMEN, WERBE_STAR, MARKETING_KONFIG } from "@/lib/marketing/marketing-modell";
import { marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { WERBE_FORM } from "@/lib/marketing/werbe-form";
import { werbesatzFuer } from "@/lib/marketing/werbesatz";

const c1 = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C`;
const STUFEN = [-1, 0, 1] as const;
const moralSchnitt = (v: number) => {
  const text = Math.abs(v).toLocaleString("de-DE", { maximumFractionDigits: 1 });
  return text === "0" ? "±0" : `${v > 0 ? "+" : "−"}${text}`;
};

export default function WerbesatzWahl({ gameState, teamId, onAktion, kannSchreiben }: { gameState: GameState; teamId: string; onAktion?: MarketingAktionFn; kannSchreiben: boolean }) {
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const aktuell = werbesatzFuer(gameState, teamId);
  const zeilen = useMemo(
    () =>
      STUFEN.map((stufe) => {
        const gs: GameState = { ...gameState, seasonState: { ...gameState.seasonState, marketingSatz: { ...(gameState.seasonState.marketingSatz ?? {}), [teamId]: stufe } } };
        const u = marketingTeamUebersicht(gs, teamId);
        const moral = u.zeilen.length ? u.zeilen.reduce((s, z) => s + z.ergebnis.satzMoral, 0) / u.zeilen.length : WERBE_STAR.satzMoral[String(stufe) as "-1" | "0" | "1"];
        return { stufe, anteile: u.teamAnteile, moral };
      }),
    [gameState, teamId],
  );
  const kann = kannSchreiben && Boolean(onAktion) && !laeuft;
  const waehle = async (stufe: -1 | 0 | 1) => {
    if (!onAktion || stufe === aktuell) return;
    setLaeuft(true);
    const r = await onAktion({ aktion: "werbesatz", stufe });
    setMeldung(r.meldung);
    setLaeuft(false);
  };
  return (
    <section className="mk-satz" aria-label="Werbesatz des Teams" data-testid="mk-werbesatz">
      <h3 data-bc-tip="Ein Satz fürs ganze Team. Mehr für den Verein bringt Geld und drückt die Moral aller Spieler, mehr für die Spieler hebt sie (Moral im Schnitt deines Kaders). Gilt ab dem nächsten Spieltag.">Werbesatz</h3>
      <div className="mk-satz-wahl" role="radiogroup" aria-label="Werbesatz">
        {zeilen.map(({ stufe, anteile, moral }) => {
          const k = String(stufe) as "-1" | "0" | "1";
          return (
            <button key={stufe} type="button" role="radio" aria-checked={stufe === aktuell} className={stufe === aktuell ? "an" : ""} disabled={!kann} onClick={() => void waehle(stufe)} data-testid={`mk-satz-${stufe}`} data-bc-tip={`${MARKETING_KONFIG.teamAnteilBasis + stufe * MARKETING_KONFIG.klauselPunkte} % vom Werbegeld, bei allen gleich · Grenze ${Math.round(WERBE_STAR.klauselNetz[k] * 100)} % vom Gehalt, in Topform ${Math.round(Math.min(WERBE_STAR.klauselNetz[k] * (WERBE_FORM.unten + WERBE_FORM.mitte + WERBE_FORM.oben), WERBE_STAR.maxVomGehalt) * 100)} %`}>
              <b>
                {WERBESATZ_NAMEN[k]} {MARKETING_KONFIG.teamAnteilBasis + stufe * MARKETING_KONFIG.klauselPunkte} %
              </b>
              <span className="bc-t">{c1(anteile)} fürs Team</span>
              <span className="bc-t">Moral {moralSchnitt(moral)}</span>
            </button>
          );
        })}
      </div>
      {meldung ? <p className="mk-klein" role="status">{meldung}</p> : null}
    </section>
  );
}
