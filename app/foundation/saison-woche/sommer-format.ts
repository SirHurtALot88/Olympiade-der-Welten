/** Beträge der Sommergeld-Flächen: eine Nachkommastelle, deutsch. */
const zahl = (wert: number) => Math.abs(wert).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const c = (wert: number, einheit = true) => `${wert <= -0.05 ? "−" : ""}${zahl(wert)}${einheit ? " C" : ""}`;
export const vz = (wert: number) => `${wert < 0 ? "−" : "+"} ${zahl(wert)} C`;
