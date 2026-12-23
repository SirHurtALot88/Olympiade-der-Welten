"use client";

import { useMemo } from "react";

import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { grobBereich } from "@/lib/foundation/spielerprofil-modell";
import type { Spanne } from "@/lib/scouting/scout-spanne";
import { SpanneKaestchen } from "../stufen-anzeige";
import { stufe7GrenzenAusFeld } from "@/lib/foundation/stufen-farbe";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { nebelKorb } from "@/lib/foundation/nebel-korb";

/**
 * Vergleichsfeld der Startseite (Farbkonzept): immer die eigene Liga (Chris, 23.12.; der Umschalter „Absolut“ ist raus).
 * Attribute bleiben „Fest 0 bis 100“, Punkte und Ränge sind Liga-Werte.
 */
export type ProfilSkala = "liga";

export type StartFelder = {
  skala: ProfilSkala;
  /** Name im Schild und im Hover (zum Beispiel „Liga 1“). */
  feldName: string;
  ovr: readonly number[] | undefined;
  /** Feld der Stärke (Mittel der Attribute): die besten sechs je Kader der Liga. */
  staerke: readonly number[] | undefined;
  disziplin: (disziplinId: string) => readonly number[] | undefined;
};

export function useStartFelder(modell: SpielerprofilModell): StartFelder {
  return useMemo<StartFelder>(
    () => ({ skala: "liga", feldName: modell.liga?.name ?? "Liga", ovr: modell.liga?.ovr, staerke: modell.staerkeFelder.liga, disziplin: (id) => modell.liga?.disziplinen.get(id) }),
    [modell.liga, modell.staerkeFelder],
  );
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
