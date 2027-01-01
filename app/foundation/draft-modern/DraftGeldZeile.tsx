"use client";

/**
 * GELD-ZEILE IM STARTDRAFT (Chris 24.12.: „tue mich schwer zu picken wenn ich dann denke shit ich lande über dem apron … ich will ja nicht
 * direkt -30 mio GuV haben“). Immer sichtbar: Gehalt gegen tragbar, empfohlen und 1. Apron-Linie, dazu das geschätzte Saison-Ergebnis ohne und
 * mit dem gewählten Spieler. Nur Anzeige; die Zahlen kommen aus `lib/finance/liga-geld.ts` (über `/api/draft`).
 */
import LigaGeldKnopf from "@/app/foundation/liga-geld/LigaGeldDialog";
import type { GameState } from "@/lib/data/olyDataTypes";
import { saisonErgebnisGeschaetzt, wunschAus, type GeldLage } from "@/lib/finance/liga-geld";

import "./draft-geld-zeile.css";

const f1 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const vz = (v: number) => `${v > 0 ? "+" : ""}${f1(v)}`;
const ton = (v: number) => (v < 0 ? "minus" : "plus");

export type DraftGeldKandidat = { name: string; gehalt: number; spanne: { von: number; bis: number } | null };

export default function DraftGeldZeile({ lage, kandidat, gameState, teamId }: { lage: GeldLage; kandidat: DraftGeldKandidat | null; gameState: GameState; teamId: string }) {
  const s = lage.linienSpanne;
  // Verschleiertes Gehalt: beide Enden der Spanne rechnen, nie den wahren Wert.
  const mit = kandidat ? (kandidat.spanne ? [kandidat.spanne.von, kandidat.spanne.bis] : [kandidat.gehalt]).map((g) => lage.gehalt + g) : null;
  const ohne = saisonErgebnisGeschaetzt(lage, lage.gehalt);
  const ergebnisMit = mit?.map((g) => saisonErgebnisGeschaetzt(lage, g)) ?? null;
  const luft = lage.empfohlen - lage.gehalt;
  // Mit gemeinsamer Kasse ist `hoechstens` nie bindend und wird nicht gezeigt (Chris 24.12.): empfohlen ist der Wunsch des Vorstands, darüber Warnung.
  const wunsch = lage.weicheGrenze ? wunschAus(lage) : null;
  const gehaltTon = lage.gehalt > lage.line1 || lage.gehalt > lage.einnahmen || (wunsch?.ueber ?? 0) > 0 ? "minus" : luft < 0 ? "gold" : "plus";
  return (
    <div className="dgz" data-testid="draft-geld-zeile">
      <div title={wunsch ? wunsch.warnung ?? "Summe der Jahresgehälter deines Kaders. Der Wunsch des Vorstands richtet sich danach, was sich trägt, und nach dem geschätzten 1st Apron. Eine harte Grenze ist er in Saison 1 nicht." : "Summe der Jahresgehälter deines Kaders. Empfohlen ist der kleinste Wert aus dem, was sich trägt, dem geschätzten 1st Apron und dem, was der Vorstand höchstens freigibt."}>
        <span>Dein Gehalt im Schnitt</span>
        <b className={gehaltTon} data-testid="draft-geld-gehalt">{f1(lage.gehalt)} C</b>
        <small data-testid="draft-geld-wunsch-stand">{wunsch ? (wunsch.ueber > 0 ? `⚠ ${f1(wunsch.ueber)} über dem Wunsch` : `noch ${f1(wunsch.frei)} bis zum Wunsch`) : luft >= 0 ? `noch ${f1(luft)} bis empfohlen` : `${f1(-luft)} über empfohlen`}</small>
      </div>
      <div title={`Feste Einnahmen (TV-Geld und Sponsor) ${f1(lage.festeEinnahmen)} C plus eigene Einnahmen wie Tickets und Marketing ${f1(lage.nebenEinnahmen)} C.`}>
        <span>Trägt sich</span>
        <b>{f1(lage.einnahmen)} C</b>
        <small>{wunsch ? `Wunsch des Vorstands: höchstens ${f1(wunsch.wunsch)}` : `empfohlen ${f1(lage.empfohlen)} · höchstens ${f1(lage.hoechstens)}`}</small>
      </div>
      <div title="Die Linien stehen erst nach dem Draft fest. Geschätzt aus den bisherigen Picks und den Restkassen aller Klubs deiner Liga; die Spanne wird mit jedem Pick enger.">
        <span>1st Apron{s ? " geschätzt" : ""}</span>
        <b data-testid="draft-geld-apron">{s ? `${s.line1Von}–${s.line1Bis}` : f1(lage.line1)} C</b>
        <small>2nd Apron {s ? `${s.line2Von}–${s.line2Bis}` : f1(lage.line2)}</small>
      </div>
      <div
        className="breit"
        title={`Feste und vorsichtige Einnahmen mit Preisgeld für einen mittleren Platz, minus Gehälter, Apron-Abgabe, Gebäude-Unterhalt und Zinsen (${f1(lage.kosten)} C). Ohne Sponsor-Ziel, Farbpartner, Medaillen und Ablösen.`}
      >
        <span>Saison-Ergebnis geschätzt</span>
        <b className={ton(ohne)} data-testid="draft-geld-ergebnis">{vz(ohne)} C</b>
        <small data-testid="draft-geld-ergebnis-mit">
          {kandidat && ergebnisMit ? (
            <>
              mit {kandidat.name}: <em className={ton(Math.min(...ergebnisMit))}>{ergebnisMit.length > 1 ? `${vz(Math.min(...ergebnisMit))} bis ${vz(Math.max(...ergebnisMit))}` : vz(ergebnisMit[0]!)} C</em>
            </>
          ) : (
            "ohne Ablösen und Prämien"
          )}
        </small>
      </div>
      <LigaGeldKnopf gameState={gameState} teamId={teamId} />
    </div>
  );
}
