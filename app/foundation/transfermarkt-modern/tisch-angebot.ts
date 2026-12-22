/**
 * „MEIN ANGEBOT“ AM VERHANDLUNGSTISCH (22.12.). Solange der Regler unberuehrt ist, ist es seine Forderung zur gewaehlten Laufzeit und
 * Vertragsform (`angeboten` = was der Server ohne eigenes Angebot einsetzt). Vorher wurde die Forderung der ERSTEN Vorschau (anderer
 * Vertrag) festgehalten und beim Abschluss gebucht (Doom: Forderung 12,8, gebucht 18,8).
 */
export function angebotAmTisch(input: { manuell: boolean; gehalt: number | null; angeboten: number | null; forderung: number | null }): number | null {
  if (input.manuell && input.gehalt != null) return input.gehalt;
  return input.angeboten ?? input.forderung;
}
