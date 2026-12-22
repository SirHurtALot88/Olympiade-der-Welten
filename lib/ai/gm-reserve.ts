/**
 * RUECKLAGE JE GM-TYP (22.12., Chris: „Klar, es gibt vielleicht auch sowas wie Cache Creators [...] es sollte aggressive Teams geben“).
 * EINE Stelle dafuer, wie viel Kasse ein KI-Klub je GM-Charakter zurueckbehaelt; unsere Klubs und die Auslandsklubs lesen dieselben Zahlen.
 * Reine Funktionen, kein Spielstand, keine Prozentgrenze: der GM-Charakter entscheidet, der Finanzwert verschiebt.
 * Zielbild nach dem Draft (Koordinator 22.12.): mutige GMs 10 bis 20 C, normale 20 bis 35 C, Sparer mit hohem Finanzwert 40 bis 60 C.
 */
import type { TeamGeneralManagerArchetype } from "@/lib/data/olyDataTypes";

const FAKTOR: Readonly<Record<TeamGeneralManagerArchetype, number>> = {
  star_chaser: 0.55,
  risk_gambler: 0.6,
  rivalry_hawk: 0.75,
  depth_spammer: 0.8,
  facility_architect: 0.9,
  systems_tinkerer: 1,
  talent_builder: 1,
  elite_curator: 1.1,
  culture_keeper: 1.3,
  bargain_hunter: 1.5,
};

/** 1 = normale Ruecklage; Sparer deutlich darueber, Mutige darunter. Ohne GM: 1. */
export function gmReserveFaktor(archetype: TeamGeneralManagerArchetype | null | undefined): number {
  return (archetype ? FAKTOR[archetype] : undefined) ?? 1;
}

/** Normale Ruecklage in C bei Finanzwert 1 und Aufschlag je Stufe bis 10. */
export const GM_RESERVE_BASIS_C = 14;
export const GM_RESERVE_JE_FINANZWERT_C = 2.8;

/** Ruecklage in C aus Finanzwert (1 bis 10, Altwerte 0 bis 100 werden durch 10 geteilt) und GM-Charakter. */
export function gmReserveC(archetype: TeamGeneralManagerArchetype | null | undefined, finances: number | null | undefined): number {
  const roh = typeof finances === "number" && Number.isFinite(finances) ? finances : 5;
  const finanzwert = Math.min(10, Math.max(1, roh > 10 ? roh / 10 : roh));
  return Math.round((GM_RESERVE_BASIS_C + GM_RESERVE_JE_FINANZWERT_C * (finanzwert - 1)) * gmReserveFaktor(archetype) * 10) / 10;
}
