/**
 * Was ein Klick auf „Verhandeln“ aus der Server-Vorschau macht. Der Verhandlungstisch und das Angebot neben der Draft-Liste
 * (24.12.) lesen dasselbe, damit dort nie anders gezählt wird als am Tisch. Das Verdikt selbst rechnet der Server.
 */
export type VerhandlungsVerdikt = "accept" | "counter_money" | "counter_conditions" | "reject_lowball" | "reject_not_about_money" | "reject_affront";

export type VerhandlungsSchritt = "zusage" | "gegen_gehalt" | "gegen_vertrag" | "absage" | "absage_laufzeit";

/** `zuKurz`: die Laufzeit-Forderung lehnt ab, dann rettet kein Betrag das Angebot. */
export function verhandlungsSchritt(verdikt: string | null | undefined, zuKurz: boolean): VerhandlungsSchritt {
  if (zuKurz) return "absage_laufzeit";
  if (verdikt === "reject_lowball" || verdikt === "reject_not_about_money" || verdikt === "reject_affront") return "absage";
  if (verdikt === "counter_money") return "gegen_gehalt";
  if (verdikt === "counter_conditions") return "gegen_vertrag";
  return "zusage";
}

/** Signal, das bei einer Absage ins Verhandlungsgedächtnis geschrieben wird. */
export function absageSignal(verdikt: string | null | undefined): string {
  if (verdikt === "reject_affront") return "negotiation_rejected_affront";
  if (verdikt === "reject_not_about_money") return "negotiation_rejected_not_about_money";
  return "negotiation_rejected_bad_experience";
}
