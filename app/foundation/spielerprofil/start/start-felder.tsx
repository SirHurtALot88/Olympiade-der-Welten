"use client";

import { useMemo } from "react";

import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { getCachedPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { grobBereich } from "@/lib/foundation/spielerprofil-modell";
import type { Spanne } from "@/lib/scouting/scout-spanne";
import { SpanneKaestchen } from "../stufen-anzeige";
import { baueAbsolutFelder } from "@/lib/foundation/spielerprofil-start-modell";
import { stufe7GrenzenAusFeld } from "@/lib/foundation/stufen-farbe";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { nebelKorb } from "@/lib/foundation/nebel-korb";

/**
 * Skala der Startseite (Farbkonzept, Mockup 19.12.): „Absolut“ (alle Spieler im Spiel, Standard) oder die eigene Liga.
 * Attribute bleiben immer „Fest 0 bis 100“, Punkte und Ränge sind immer Liga-Werte. Der Schalter sitzt im Regieband.
 */
export type ProfilSkala = "absolut" | "liga";

export type StartFelder = {
  skala: ProfilSkala;
  /** Name im Schild und im Hover (zum Beispiel „Liga 1“ oder „Absolut“). */
  feldName: string;
  ovr: readonly number[] | undefined;
  /** Feld der Stärke (Mittel der Attribute am Feld aller Spieler): alle Spieler im Spiel bzw. die besten sechs je Kader der Liga. */
  staerke: readonly number[] | undefined;
  disziplin: (disziplinId: string) => readonly number[] | undefined;
};

/** Vergleichsfelder für die gewählte Skala. Das Feld „Absolut“ wird nur gerechnet, solange diese Skala gewählt ist. */
export function useStartFelder(modell: SpielerprofilModell, skala: ProfilSkala): StartFelder {
  const gameState = modell.gameState;
  const ids = useMemo(() => (modell.liga ? [...modell.liga.disziplinen.keys()] : []), [modell.liga]);
  const absolut = useMemo(() => {
    if (skala !== "absolut" || !gameState) return null;
    const karte = getCachedPlayerRatingContractMap(gameState);
    return baueAbsolutFelder(gameState, ids, (id) => karte.get(id)?.ovrNormalized);
  }, [skala, gameState, ids]);
  return useMemo<StartFelder>(() => {
    if (skala === "absolut") {
      return { skala, feldName: "Absolut", ovr: absolut?.ovr, staerke: modell.staerkeFelder.absolut, disziplin: (id) => absolut?.disziplinen.get(id) };
    }
    return { skala, feldName: modell.liga?.name ?? "Liga", ovr: modell.liga?.ovr, staerke: modell.staerkeFelder.liga, disziplin: (id) => modell.liga?.disziplinen.get(id) };
  }, [skala, absolut, modell.liga, modell.staerkeFelder]);
}

/**
 * Wert als Kästchen auf der gewählten Skala. Im Nebel (ungescoutet) steht die Untergrenze des Bereichs im gestrichelten Kästchen,
 * nie der wahre Wert (Farbkonzept Abschnitt 7).
 */
export function FeldKaestchen({
  wert,
  feld,
  felder,
  modell,
  spanne,
  stellen = 0,
  gross = false,
  className,
  tip,
}: {
  wert: number | null | undefined;
  feld: readonly number[] | undefined;
  felder: StartFelder;
  modell: Pick<SpielerprofilModell, "nebel" | "nebelBreite">;
  /** Scouting-Spanne dieses Werts; dann steht sie statt der Zahl. */
  spanne?: Spanne | null;
  stellen?: number;
  gross?: boolean;
  className?: string;
  tip?: string;
}) {
  if (spanne) return <SpanneKaestchen spanne={spanne} skala={felder.skala} feld={feld} feldName={felder.feldName} gross={gross} className={className} tip={tip} />;
  if (modell.nebel) {
    const breite = modell.nebelBreite;
    const unten = wert != null && Number.isFinite(wert) && breite > 0 ? nebelKorb(wert, breite).von : null;
    return (
      <WertKaestchen
        wert={unten}
        skala={felder.skala}
        grenzen={feld ? stufe7GrenzenAusFeld(feld) : null}
        feldName={felder.feldName}
        nebel
        gross={gross}
        className={className}
        tip={tip}
        text={grobBereich(wert, breite) ?? "?"}
      />
    );
  }
  const text = wert != null && Number.isFinite(wert) ? wert.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen }) : "—";
  return <WertKaestchen wert={wert} skala={felder.skala} feld={feld} feldName={felder.feldName} gross={gross} className={className} tip={tip} text={text} />;
}
