"use client";

export type StapelTeil = { wert: number; farbe: string; name: string };
export type StapelSpalte = { label: string; teile: StapelTeil[]; hinweis?: string; marke?: string | null };

/**
 * Gestapelte Balken je Saison (Mockup awards-historie-24-11.html: „Vermoegen“ und „Punkte nach Farbe“). Reines SVG, keine Bibliothek.
 * Die Summe steht ueber dem Balken; eine Saison ohne Wert ist eine Luecke, keine Null.
 */
export default function HistorieStapel({ spalten, hoehe = 150, einheit = "" }: { spalten: readonly StapelSpalte[]; hoehe?: number; einheit?: string }) {
  const summen = spalten.map((s) => s.teile.reduce((a, t) => a + Math.max(0, t.wert), 0));
  const max = Math.max(1, ...summen);
  const B = 480;
  const kopf = 18;
  const fuss = 18;
  const h = hoehe - kopf - fuss;
  const breit = B / Math.max(1, spalten.length);
  const balken = Math.min(34, breit * 0.62);
  return (
    <svg className="hia-stapel" viewBox={`0 0 ${B} ${hoehe}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Balken je Saison" data-testid="historie-stapel">
      {spalten.map((s, i) => {
        const x = i * breit + (breit - balken) / 2;
        let y = kopf + h;
        const summe = summen[i]!;
        return (
          <g key={`${s.label}-${i}`}>
            <title>{[s.label, ...s.teile.map((t) => `${t.name}: ${t.wert.toLocaleString("de-DE", { maximumFractionDigits: 1 })}${einheit}`), s.hinweis ?? ""].filter(Boolean).join("\n")}</title>
            {s.teile.map((t) => {
              const teilH = (Math.max(0, t.wert) / max) * h;
              y -= teilH;
              return <rect key={t.name} x={x} y={y} width={balken} height={Math.max(0, teilH)} fill={t.farbe} rx={1.5} />;
            })}
            {summe > 0 ? (
              <text x={x + balken / 2} y={kopf + h - (summe / max) * h - 4} textAnchor="middle" className="hia-st-w">
                {Math.round(summe)}
              </text>
            ) : (
              <text x={x + balken / 2} y={kopf + h - 4} textAnchor="middle" className="hia-st-n">
                –
              </text>
            )}
            <text x={x + balken / 2} y={hoehe - 4} textAnchor="middle" className="hia-st-l">
              {s.label}
              {s.marke ? <tspan className="hia-st-m"> {s.marke}</tspan> : null}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
