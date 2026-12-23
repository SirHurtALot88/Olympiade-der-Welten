import type { ContractShape } from "@/lib/data/olyDataTypes";

/** Der Vertrag, wie er gerade im Fenster eingestellt ist. `gehalt` = gebuchtes Jahresgehalt (mit Werbeklausel). */
export type VertragsEntwurf = {
  gehalt: number;
  laufzeit: number;
  form: ContractShape;
  /** `wunsch` = seine Forderung vor dem Gespräch, `gebot` = deine Regler, `einig` = vereinbart, `standard` = ohne Gespräch. */
  quelle: "wunsch" | "gebot" | "einig" | "standard";
};

/** Was der Angebotskasten dem Fenster für „Das kostet dein Team“ meldet. */
export type VertragsKontext = {
  entwurf: VertragsEntwurf | null;
  /** So viel Gehalt gibt der Vorstand heute noch frei; `null` ohne Deckel oder solange unbekannt. */
  gehaltFrei: number | null;
  /** Unter dem Pflichtkader sperrt der Vorstand nie. */
  unterPflichtkader: boolean;
  /** Geld dieser Saison: Ablöse plus Handgeld, die freie Kasse (ohne die eigene Reservierung) und das freie Transferbudget; `null` solange unbekannt. */
  geld?: { summe: number; kasse: number; transferFrei: number | null } | null;
  /** So viel Bonus an den abgebenden Klub kommt höchstens dazu (Einmalbonus plus Spieltagsbonus), nur wenn er spielt. */
  bonusMax?: number;
};
