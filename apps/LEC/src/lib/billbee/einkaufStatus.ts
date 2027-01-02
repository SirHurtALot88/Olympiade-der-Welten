/** Status eines erkannten Einkaufs (Purchase.status). Eigene Datei ohne Importe, damit Abfragen überall darauf zugreifen können. */
export const BESTAETIGT = "bestaetigt";
export const UNBESTAETIGT = "unbestaetigt";
/** Für Summen, FIFO-EK und Steuer-Lose: unbestätigte Zugänge zählen nicht mit (Chris 02.01.2027: nachgekauft ist nur, was als Wareneingang gilt). */
export const NUR_BESTAETIGT = { status: { not: UNBESTAETIGT } } as const;
