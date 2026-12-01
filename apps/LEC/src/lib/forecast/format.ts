const n0 = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });
const n1 = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
export const eur0 = (n: number): string => `${n0.format(Math.round(n))} €`;
export const num1 = (n: number): string => n1.format(n);
export const pct1 = (n: number): string => `${n1.format(n)} %`;
/** Vorzeichen vor der formatierten Zahl: "+" bei positiv, "−" bei negativ. */
export const signed = (n: number, f: (x: number) => string): string => `${n > 0 ? "+" : n < 0 ? "−" : ""}${f(Math.abs(n))}`;
