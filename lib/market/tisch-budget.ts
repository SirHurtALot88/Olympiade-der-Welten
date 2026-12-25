/**
 * VERHANDLUNGSTISCH: BUDGET STATT KASSE (Chris, 24.12.: „im verhandlungsfenster mit dem spieler steht wie viel cash man hat und was
 * abgezogen wird nicht das budget“). Nur Anzeige: „vorher“ und „fehlt“ kommen aus der Kaufprüfung (`GeldFreigabe.pruefe`), die auch
 * sperrt, damit Anzeige und Sperre nie auseinanderlaufen. Im Startdraft gilt die gemeinsame Kasse aus `draft-kassen-anzeige.ts`.
 */
import { draftKasseMehr } from "@/lib/finance/draft-kassen-anzeige";
import type { GeldDaten, KaufPruefung } from "@/lib/market/transfermarkt-geld-freigabe";

export type TopfVorherNachher = {
  vorher: number;
  /** Danach frei, nie unter 0. */
  nachher: number;
  /** So viel fehlt laut Kaufprüfung (Abschluss gesperrt), sonst 0. */
  fehlt: number;
  /** Erlaubt, aber über dem Topf (Kaderpflicht, Vertragslose, eigene Verlängerung), sonst 0. */
  darueber: number;
};

export type TischBudget = {
  /** `null` bei der Verlängerung: es fließt keine Ablöse. */
  abloese: TopfVorherNachher | null;
  /** `null`, wenn kein Gehaltsdeckel gilt (Saison 1). */
  gehalt: TopfVorherNachher | null;
  /** Im Startdraft: das Gehalt, das über den Gehaltstopf hinaus aus derselben Kasse wie die Ablöse kommt. */
  gehaltAusKasse: number;
  /** Im Startdraft zählt statt des Gehaltstopfs der Wunsch des Vorstands (dieselbe Zahl wie in der Spalte daneben), sonst `null`. */
  gehaltsWunsch?: number | null;
};

const r2 = (v: number) => Math.round(v * 100) / 100;

function topf(vorher: number, abzug: number, gesperrt: number): TopfVorherNachher {
  const rest = r2(vorher - abzug);
  const fehlt = gesperrt > 0.004 ? r2(gesperrt) : 0;
  return { vorher: r2(vorher), nachher: Math.max(0, rest), fehlt, darueber: fehlt === 0 && rest < -0.004 ? r2(-rest) : 0 };
}

/**
 * Im Startdraft rechnet der Server den Wunsch (`mein.geld`) auf dem vollen Spielstand; der Browser kennt nur den Nebel-Stand und käme auf
 * eine leicht andere Zahl. Der Tisch nimmt darum die Werte, die auch die Spalte daneben zeigt.
 */
export function mitWunschDerSpalte<T extends { daten: GeldDaten } | null>(geld: T, wunsch: number | null, gehaltBisher: number): T {
  if (!geld?.daten.draft || wunsch == null) return geld;
  return { ...geld, daten: { ...geld.daten, draft: { ...geld.daten.draft, wunsch, gehaltBisher } } };
}

export function tischBudget(
  daten: GeldDaten,
  pruefung: KaufPruefung | null,
  eingabe: { fee: number | null; handgeld: number; salary: number | null; verlaengerung: boolean },
): TischBudget {
  const fee = Math.max(0, eingabe.fee ?? 0);
  const salary = eingabe.salary ?? 0;

  if (eingabe.verlaengerung) {
    if (!daten.gedeckelt) return { abloese: null, gehalt: null, gehaltAusKasse: 0 };
    // `salary` ist hier der Unterschied zum alten Gehalt; er darf negativ sein und baut dann zuerst den Überhang ab.
    const stand = daten.gehaltsgeld.frei - daten.gehaltsgeld.ueber;
    const rest = r2(stand - salary);
    const fehlt = pruefung && !pruefung.passt && pruefung.art === "gehalt" ? pruefung.fehltGehalt : 0;
    return {
      abloese: null,
      gehalt: { vorher: r2(daten.gehalt.frei), nachher: Math.max(0, rest), fehlt: r2(fehlt), darueber: fehlt === 0 && rest < -0.004 ? r2(-rest) : 0 },
      gehaltAusKasse: 0,
    };
  }

  if (daten.draft) {
    // Startdraft: Ablöse und das Gehalt über dem Sockel zahlen aus EINER Kasse; der Gehaltstopf ist nur der Vorstandsbetrag.
    const mehr = draftKasseMehr(daten.draft.kasse, daten.draft.gehaltBisher, salary);
    const abzug = fee + eingabe.handgeld + mehr;
    // Die Sperre hält zusätzlich Fixkosten zurück; ihr Fehlbetrag gewinnt, sonst stünde hier „0,0 frei“ neben „es fehlen 0,4“.
    const gesperrt = pruefung && !pruefung.passt ? Math.max(abzug - daten.draft.kasse.frei, pruefung.fehltTransfer) : 0;
    const wunsch = daten.draft.wunsch ?? null;
    const gehalt =
      wunsch != null ? topf(wunsch - daten.draft.gehaltBisher, salary, 0) : { ...topf(daten.draft.gehaltFrei, salary, 0), darueber: 0 };
    return { abloese: topf(daten.draft.kasse.frei, abzug, gesperrt), gehalt, gehaltAusKasse: mehr, gehaltsWunsch: wunsch };
  }

  const abloeseVorher = pruefung ? pruefung.transferNach + fee : daten.transfer.frei;
  const gehaltVorher = pruefung ? pruefung.gehaltNach + salary : daten.gehalt.frei;
  return {
    abloese: topf(abloeseVorher, fee + eingabe.handgeld, pruefung?.fehltTransfer ?? 0),
    gehalt: daten.gedeckelt && Number.isFinite(gehaltVorher) ? topf(gehaltVorher, salary, pruefung?.fehltGehalt ?? 0) : null,
    gehaltAusKasse: 0,
  };
}
