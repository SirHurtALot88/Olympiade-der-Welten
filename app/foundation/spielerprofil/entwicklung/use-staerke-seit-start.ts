"use client";

import { useMemo } from "react";

import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { baueStaerkePotenzial, staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import type { PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import type { EntwicklungsModell } from "./entwicklung-modell";

/** Zuwachs der Stärke (Skala der Welt, wie im Profilkopf) seit Saisonstart; `null` bei Fremden oder ohne Startwerte. */
export function useStaerkeSeitStart(data: PlayerDetailDrawerData, modell: SpielerprofilModell, ew: EntwicklungsModell): number | null {
  return useMemo(() => {
    if (!ew.eigen || !modell.gameState || modell.nebel) return null;
    const werte = (feld: "start" | "jetzt") => Object.fromEntries(ew.attribute.map((a) => [a.key, a[feld]])) as Partial<Record<PlayerGeneratorAttributeName, number | null>>;
    const skala = staerkeSkalaFuer(modell.gameState);
    const start = baueStaerkePotenzial(werte("start"), data.attributeCeilingPreview, skala, null).staerke;
    const jetzt = baueStaerkePotenzial(werte("jetzt"), data.attributeCeilingPreview, skala, null).staerke;
    return start != null && jetzt != null ? jetzt - start : null;
  }, [data, modell, ew]);
}
