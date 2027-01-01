"use client";

/**
 * KACHEL „WIRTSCHAFTSFAKTOR“ (Chris, 24.12.: „der sollte doch oben stehen in den kacheln damit man weiß was abgeht weil der so wichtig ist“).
 * Groß der Faktor dieser Saison, darunter die nächste Saison (Vorhersage als Spanne, wie auf der TV-Gelder-Seite). Maus darüber: wie stark
 * er auf welche Einnahme wirkt und die Prognose. Nur Anzeige; die Wirkung kommt aus `einnahmenFaktorFuer`, derselben Funktion wie die Buchung.
 */
import type { SeitenKachel } from "@/app/foundation/shell/FoundationSeitenKennzahlen";
import { KennzahlHover } from "@/components/foundation/broadcast/Kennzahl";
import type { GameState } from "@/lib/data/olyDataTypes";
import { einnahmenFaktorAktiv, einnahmenFaktorFuer } from "@/lib/resolve/sponsor-regel";
import { faktorVorhersage, spanneText } from "@/lib/season/season-economy-factors";

const BEREICHE = [
  ["sponsor", "TV-Gelder und Sponsoren"],
  ["arena", "Tickets"],
  ["marketing", "Marketing"],
] as const;

const komma2 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const prozent = (f: number) => {
  const p = Math.round((f - 1) * 100);
  return p > 0 ? `+${p} %` : p < 0 ? `\u2212${-p} %` : "±0 %";
};
const ton = (f: number) => (f > 1.004 ? "bc-delta bc-plus" : f < 0.996 ? "bc-delta bc-minus" : undefined);

/** `null`, wenn der Faktor in diesem Spielstand nicht auf alle Einnahmen wirkt (alte Stände). */
export function faktorKachel(gameState: GameState): SeitenKachel | null {
  if (!einnahmenFaktorAktiv(gameState)) return null;
  const fenster = [...(gameState.seasonState.seasonEconomyFactors ?? [])].sort((a, b) => a.horizonIndex - b.horizonIndex);
  const jetzt = einnahmenFaktorFuer(gameState);
  const basis = fenster[0]?.factor;
  const verhaeltnis = basis && basis > 0 ? jetzt / basis : 1;
  // Kommende Saisons: Vorhersage mit Spanne (Welt-Börse), sonst der feststehende Wert.
  const kommend = fenster.slice(1).map((e) => ({ abstand: e.horizonIndex, faktor: e.factor * verhaeltnis, v: faktorVorhersage(fenster, e) }));
  const naechste = kommend[0];
  const vorhergesagt = naechste?.v != null;
  // Wirkung der nächsten Saison über dieselbe Funktion: ein Stand, dessen Fenster mit ihr beginnt.
  const dann = !vorhergesagt && fenster[1] ? ({ ...gameState, seasonState: { ...gameState.seasonState, seasonEconomyFactors: fenster.slice(1) } } as GameState) : null;
  const hover = (
    <KennzahlHover titel="Wirtschaftsfaktor" zusatz="1,00 ist normal" fuss="Er gilt für beide Ligen gleich. Medaillen und Gehälter ändert er nicht.">
      <div className="fin-gf-hk" style={{ gridTemplateColumns: dann ? "auto auto auto" : "auto auto" }}>
        <span>Wirkt auf</span>
        <strong>diese Saison</strong>
        {dann ? <strong>nächste</strong> : null}
        {BEREICHE.map(([bereich, name]) => {
          const a = einnahmenFaktorFuer(gameState, bereich);
          const b = dann ? einnahmenFaktorFuer(dann, bereich) : null;
          return [
            <span key={bereich}>{name}</span>,
            <strong key={`${bereich}-a`} className={`bc-t ${ton(a) ?? ""}`}>{prozent(a)}</strong>,
            b != null ? <strong key={`${bereich}-b`} className={`bc-t ${ton(b) ?? ""}`}>{prozent(b)}</strong> : null,
          ];
        })}
      </div>
      {kommend.length > (vorhergesagt ? 0 : 1) ? (
        <div className="bc-hk__kopf" style={{ marginTop: 6, display: "grid", gap: 2 }}>
          {kommend.slice(vorhergesagt ? 0 : 1).map((k) => (
            <span key={k.abstand}>
              In {k.abstand === 1 ? "1 Saison" : `${k.abstand} Saisons`}: {k.v ? `${k.v.wort}, ${spanneText(k.v, verhaeltnis)}` : `×${komma2(k.faktor)}`}
            </span>
          ))}
        </div>
      ) : null}
    </KennzahlHover>
  );
  return {
    id: "faktor",
    label: "Wirtschaftsfaktor",
    gross: <span className={ton(jetzt)}>×{komma2(jetzt)}</span>,
    klein: naechste ? `nächste Saison ${naechste.v ? spanneText(naechste.v, verhaeltnis) : `×${komma2(naechste.faktor)}`}` : "auf alle Einnahmen",
    titel: "So viel Geld bringt die Wirtschaft diese Saison (1,00 ist normal).",
    hover,
    testId: "fin-kachel-faktor",
  };
}
