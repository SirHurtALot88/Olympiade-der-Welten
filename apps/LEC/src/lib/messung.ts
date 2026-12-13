/**
 * Zeitmessung einer Seite (Chris 12.12.2026: „das erste Laden dauert sehr lange“): misst die Ladeteile und schreibt eine kleine Zeile unten auf die
 * Seite, damit man ohne Server-Log sieht, welcher Teil bremst. Teile, die parallel laufen, überlappen sich; die Gesamtzeit ist die echte Wartezeit.
 */
export interface Messung {
  mess<T>(name: string, p: Promise<T>): Promise<T>;
  zeiten: [string, number][];
  gesamtMs(): number;
  /** „Seite berechnet in 1,2 s (Teil 0,4 s · …)“; Teile unter 0,05 s fallen weg. */
  text(): string;
}

const s1 = (ms: number) => (ms / 1000).toFixed(1).replace(".", ",");

export function neueMessung(seite: string): Messung {
  const t0 = Date.now();
  const zeiten: [string, number][] = [];
  return {
    zeiten,
    async mess<T>(name: string, p: Promise<T>): Promise<T> {
      const s = Date.now();
      try {
        return await p;
      } finally {
        zeiten.push([name, Date.now() - s]);
      }
    },
    gesamtMs: () => Date.now() - t0,
    text() {
      const g = Date.now() - t0;
      if (g > 1500) console.log(`[${seite}] ${g} ms (${zeiten.map(([n, ms]) => `${n} ${ms}`).join(", ")})`);
      const teile = [...zeiten].sort((a, b) => b[1] - a[1]).filter(([, ms]) => ms >= 50);
      return `Seite berechnet in ${s1(g)} s${teile.length ? ` (${teile.map(([n, ms]) => `${n} ${s1(ms)} s`).join(" · ")})` : ""}`;
    },
  };
}
