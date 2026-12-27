/** Eingabe und Ergebnis des Schreibwegs `POST /api/finance/vorstand` (Finanzseite und Office). Nur Typen. */
import type { BudgetWahl } from "@/lib/finance/vorstand-budget-gespraech";
import type { GespraechAntrag } from "@/lib/finance/vorstand-gespraech";
import type { TischWahl } from "@/lib/finance/verhandlungstisch-punkte";

export type VorstandAktionEingabe = {
  aktion:
    | "umschichten"
    | "vorstand_fordert_annehmen"
    | "gespraech_antrag"
    | "gespraech_annehmen"
    | "gespraech_zurueckziehen"
    | "praemien_setzen"
    | "budget_unterschreiben"
    | "tisch_unterschreiben"
    | "tisch_saison_unterschreiben"
    | "gespraech_lassen"
    | "sommer_antwort";
  antwort?: string;
  betrag?: number;
  antrag?: GespraechAntrag;
  wahl?: BudgetWahl;
  /** Verhandlungstisch: je Punkt nur die Stufe, gerechnet wird auf dem Server. */
  punkte?: TischWahl | Record<string, number>;
  siegStufe?: number;
  treueStufe?: number;
};

export type VorstandAktionAntwort = { ok: boolean; reason: string | null; meldung: string };

export type VorstandAktionFn = (input: VorstandAktionEingabe) => Promise<VorstandAktionAntwort>;
