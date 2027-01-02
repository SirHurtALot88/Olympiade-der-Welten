/** Gemeinsamer Ausschnitt von `PlayerDemandRecord` und den Forderungen im Spielerprofil (dort ist `type` ein String). */
export type ForderungsQuelle = {
  demandId: string;
  type: string;
  label: string;
  detail: string;
  targetValue?: number | string | null;
  status: "open" | "fulfilled" | "at_risk" | "failed";
  priority?: "low" | "medium" | "high";
  moraleReward: number;
  moralePenalty: number;
};

/**
 * FORDERUNGEN SICHTBAR (13.12., Backlog O21): reine Anzeige-Ableitung aus den vorhandenen Spielerforderungen
 * (`lib/morale/player-demands-service.ts`). Es entsteht KEINE neue Spielregel: Forderungen werden weiter jedes Mal aus dem Spielstand
 * abgeleitet, erfuellt wird sie durch die vorhandenen Wege (Trainingsmodus setzen, Kapitaen ernennen, aufstellen, Gebaeude ausbauen).
 *
 * Was Annehmen und Ablehnen heute schon bedeuten:
 * - Trainingswunsch (`training_mode`): Annehmen = Modus setzen (Schreibweg `/api/training`, derselbe wie im Postfach); Ablehnen = die
 *   Postfach-Meldung auf „erledigt“ stellen, der Wunsch bleibt beim Spieler bestehen, die Moral leidet weiter.
 * - Kapitaen (`captaincy`): Annehmen = Kapitaen ernennen (vorhandener Weg der Team-Seite); ein Ablehnen gibt es in der Logik nicht.
 * - Einsaetze, Startplatz, Gebaeude: werden durch Aufstellung bzw. Bau erfuellt; weder Annehmen noch Ablehnen ist modelliert.
 */
export type ForderungsAnzeige = {
  demand: ForderungsQuelle;
  /** Kurzer Text fuer die Marke. */
  kurz: string;
  /** Annehmen ist per Knopf moeglich (vorhandener Schreibweg). */
  annehmbar: boolean;
  annehmenLabel: string | null;
  /** Ablehnen ist per Knopf moeglich (nur der Trainingswunsch kennt es). */
  ablehnbar: boolean;
  /** Wo die Forderung sonst erfuellt wird (wenn kein Knopf). */
  wegHinweis: string | null;
};

const MODUS_LABEL: Record<string, string> = { leicht: "leicht", mittel: "mittel", hart: "hart" };

/**
 * Offen heisst: es gibt noch etwas zu tun. Der Trainingswunsch bleibt auch als „failed“ (ignoriert) offen, solange der Modus nicht passt:
 * er laesst sich weiter erfuellen (das Postfach bietet ihn weiter an). Alle anderen „failed“ sind vorbei (Saisonziel verfehlt).
 */
export function istOffeneForderung(demand: Pick<ForderungsQuelle, "status" | "type">): boolean {
  return demand.status === "open" || demand.status === "at_risk" || (demand.status === "failed" && demand.type === "training_mode");
}

/** Knapp: hinter dem Soll oder schon ignoriert. Eine Forderung, die einfach noch offen ist, drängt nicht. */
export function istKnappeForderung(a: { demand: Pick<ForderungsQuelle, "status"> }): boolean {
  return a.demand.status === "at_risk" || a.demand.status === "failed";
}

export function forderungsAnzeige(demand: ForderungsQuelle): ForderungsAnzeige {
  switch (demand.type) {
    case "training_mode": {
      const modus = typeof demand.targetValue === "string" ? demand.targetValue : null;
      return {
        demand,
        kurz: demand.label,
        annehmbar: modus != null && modus in MODUS_LABEL,
        annehmenLabel: modus ? `Auf ${MODUS_LABEL[modus] ?? modus} stellen` : null,
        ablehnbar: true,
        wegHinweis: null,
      };
    }
    case "captaincy":
      return {
        demand,
        kurz: "will Kapitän sein",
        annehmbar: true,
        annehmenLabel: "Zum Kapitän ernennen",
        ablehnbar: false,
        wegHinweis: null,
      };
    case "appearances":
      return { demand, kurz: demand.label, annehmbar: false, annehmenLabel: null, ablehnbar: false, wegHinweis: "Erfüllt sich über die Einsatzliste." };
    case "discipline_start":
      return { demand, kurz: demand.label, annehmbar: false, annehmenLabel: null, ablehnbar: false, wegHinweis: "Erfüllt sich über die Einsatzliste." };
    case "facility":
      return { demand, kurz: demand.label, annehmbar: false, annehmenLabel: null, ablehnbar: false, wegHinweis: "Erfüllt sich über den Gebäude-Ausbau." };
    default:
      return { demand, kurz: demand.label, annehmbar: false, annehmenLabel: null, ablehnbar: false, wegHinweis: null };
  }
}

export function offeneForderungenVon(demands: readonly ForderungsQuelle[] | undefined | null): ForderungsAnzeige[] {
  return (demands ?? []).filter(istOffeneForderung).map(forderungsAnzeige);
}

/** Zeile fuer die Marke: Text mit Moral-Wirkung in Klartext (Zahl bleibt die der Logik). */
export function forderungsTitel(a: ForderungsAnzeige): string {
  const { demand } = a;
  const folge = `Erfüllen ${demand.moraleReward >= 0 ? "+" : ""}${demand.moraleReward} Moral · Ignorieren ${demand.moralePenalty}`;
  return `${demand.label}: ${demand.detail} (${folge})`;
}
