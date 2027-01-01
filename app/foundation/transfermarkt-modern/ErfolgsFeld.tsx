"use client";

/** ERFOLGSGEHALT am Tisch: je Bonus ein Dropdown (ab welchem Platz) und ein Schieberegler (C). Alle Zahlen aus der Vorschau. */
import { betragC } from "@/app/foundation/transfermarkt-modern/tm-format";
import { ERFOLGS_BONI_MAX, ERFOLGS_NAMEN, type ErfolgsAnsicht, type ErfolgsBonus, type ErfolgsZiel } from "@/lib/contracts/erfolgsgehalt";

export function ErfolgsFeld({ erfolg, boni, gesperrt, onBoni }: { erfolg: ErfolgsAnsicht; boni: ErfolgsBonus[]; gesperrt?: boolean; onBoni: (boni: ErfolgsBonus[]) => void }) {
  const chance = (ziel: ErfolgsZiel) => erfolg.ziele.find((z) => z.ziel === ziel)?.chance ?? 0;
  const frei = erfolg.ziele.filter((z) => !boni.some((b) => b.ziel === z.ziel));
  const max = Math.max(0.5, Math.round(erfolg.gehalt * 10) / 10);
  const setze = (i: number, teil: Partial<ErfolgsBonus>) => onBoni(boni.map((b, j) => (j === i ? { ...b, ...teil } : b)));
  return (
    <div className="vpf-erfolg" data-testid="vertrags-erfolg">
      {boni.map((b, i) => (
        <div key={b.ziel} className="vpf-bonus">
          <span>ab</span>
          <select value={b.ziel} disabled={gesperrt} onChange={(e) => setze(i, { ziel: e.target.value as ErfolgsZiel })} aria-label="Bonus ab welchem Platz">
            {erfolg.ziele.filter((z) => z.ziel === b.ziel || !boni.some((x) => x.ziel === z.ziel)).map((z) => (
              <option key={z.ziel} value={z.ziel}>{ERFOLGS_NAMEN[z.ziel]}</option>
            ))}
          </select>
          <input type="range" min={0.1} max={max} step={0.1} value={Math.min(max, b.betrag)} disabled={gesperrt} aria-label="Höhe des Bonus" onChange={(e) => setze(i, { betrag: Number(e.target.value) })} />
          <b className="t">+{betragC(b.betrag)}</b>
          <small>Chance {Math.round(chance(b.ziel) * 100)} %</small>
          <button type="button" aria-label="Bonus entfernen" disabled={gesperrt} onClick={() => onBoni(boni.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      <div className="vpf-bonus">
        {boni.length < ERFOLGS_BONI_MAX && frei.length > 0 ? (
          <button type="button" disabled={gesperrt} onClick={() => onBoni([...boni, { ziel: frei.at(-1)!.ziel, betrag: Math.max(0.1, Math.round(erfolg.gehalt) / 10) }])} data-testid="vertrags-erfolg-neu">
            + Erfolgsbonus
          </button>
        ) : null}
        {boni.length > 0 ? <small className="vpf-rabatt">Festgehalt dafür rund {betragC(erfolg.rabatt)} niedriger.</small> : null}
      </div>
    </div>
  );
}
