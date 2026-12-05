const n0 = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });
const n1 = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
export const eur0 = (n: number): string => `${n0.format(Math.round(n))} €`;
export const num1 = (n: number): string => n1.format(n);
export const pct1 = (n: number): string => `${n1.format(n)} %`;
/** Vorzeichen vor der formatierten Zahl: "+" bei positiv, "−" bei negativ. */
export const signed = (n: number, f: (x: number) => string): string => `${n > 0 ? "+" : n < 0 ? "−" : ""}${f(Math.abs(n))}`;

/** Datenstand eines EÜR-Jahres aus den Monaten: „Jan–Okt echt, Nov vorläufig“, nie ein fester Text. */
export function euerStand(euer: { jahr: number; monat: number; status: string }[], jahr: number): string {
  const rows = euer.filter((e) => e.jahr === jahr).sort((a, b) => a.monat - b.monat);
  if (!rows.length) return "noch keine Monate";
  const parts: string[] = [];
  for (const st of ["ist", "vorlaeufig", "abgeleitet"]) {
    const ms = rows.filter((e) => e.status === st).map((e) => e.monat);
    if (!ms.length) continue;
    const label = st === "ist" ? "echt" : st === "vorlaeufig" ? "vorläufig" : "abgeleitet";
    const runs: string[] = [];
    for (let i = 0; i < ms.length; ) {
      let j = i;
      while (j + 1 < ms.length && ms[j + 1] === ms[j] + 1) j++;
      runs.push(j > i ? `${MONTHS[ms[i]]}–${MONTHS[ms[j]]}` : MONTHS[ms[i]]);
      i = j + 1;
    }
    parts.push(`${runs.join(", ")} ${label}`);
  }
  return parts.join(", ");
}
