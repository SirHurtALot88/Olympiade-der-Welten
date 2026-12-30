/**
 * VERTRÄGE DES SAISONSTANDS (18.11., Neubau 22.12. nach Mockup PR 3073): dieselben Zusagen wie bei der klassischen Ansicht, nur am
 * Quelltext der neuen Seite abgesichert (kein jsdom in dieser Suite). Die klassische Ansicht bleibt unverändert und behält ihre
 * eigenen Tests (`saisonstand-*`, `season-standings-*`).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");
const teil = (name: string) => lies(`app/foundation/season-v2/saisonstand/${name}.tsx`);
const SEITE = lies("app/foundation/season-v2/SeasonStandingsModern.tsx");
const TABELLE = teil("Tabelle");
const RECHTS = teil("Rechts");
const SPIELTIP = teil("SpielTip");
// Die Paarungsliste teilt sich der Saisonstand seit dem 30.12. mit der Startseite.
const PAARE = teil("PaarListe");
const ALLES = [SEITE, TABELLE, RECHTS, PAARE, SPIELTIP, teil("Kacheln"), teil("gemeinsam")].join("\n");
const MODELL = lies("lib/season/saisonstand-liga-modell.ts");
const CSS = lies("app/foundation/season-v2/saisonstand-neu.css");
const CLIENT = lies("app/foundation/season-v2/SeasonStandingsV2Client.tsx");
const LOOK = lies("lib/season/saisonstand-look.ts");

describe("Saisonstand modern: Verträge", () => {
  it("Punkte und Rang kommen aus der Zeile (Punkte enthalten Mutator, Rang ist liga-lokal) — nichts wird neu summiert", () => {
    expect(SEITE).toContain("mitLigaRang(standingsRowsRoh)");
    expect(MODELL).toContain("punkte: z.points");
    expect(MODELL).toMatch(/const platz = z\.rank \?\? index \+ 1/);
    expect(ALLES).not.toMatch(/disciplineValues\)\.reduce|\.reduce\([^)]*\.points/);
  });
  it("Cash im Minus ist rot, im Plus ohne Auszeichnung", () => {
    expect(TABELLE).toContain('vorzeichen && wert != null && wert < 0 ? "runter" : undefined');
    expect(TABELLE).toContain("geld(t.zeile.kasse?.wert ?? null, true)");
  });
  it("fremde Kasse und GuV bleiben im Nebel (nur Spanne)", () => {
    expect(TABELLE).toContain("t.zeile.kasse && !t.zeile.kasse.exakt");
    expect(TABELLE).toContain('data-testid="ssm-guv-spanne"');
  });
  it("alle Geldspalten der klassischen Tabelle stehen im Spaltensatz Verein", () => {
    for (const key of ['"kader"', '"mw"', '"cash"', '"sponsor"', '"salary"', '"gebaeude"', '"transfer"', '"guv"']) {
      expect(TABELLE).toContain(`zahlSpalte(${key}`);
    }
    for (const feld of ["marketValueTotal", "salaryTotal", "sponsorTotal", "buildingCost", "transferNet", "guv"]) expect(TABELLE).toContain(`t.zeile.${feld}`);
  });
  it("Sport-Spalten sind verdrahtet: Bilanz, Verhältnis, Bereiche POW/SPE/MEN/SOC", () => {
    expect(SEITE).toContain("bilanz: teamBilanzByTeamId ?? undefined");
    expect(TABELLE).toContain("extra.bilanz?.get(t.id)");
    expect(TABELLE).toContain("t.zeile.verhaeltnis");
    expect(TABELLE).toContain("...BEREICHE.map");
    expect(MODELL).toMatch(/BEREICHE[^\n]*=[^\n]*"pow", "spe", "men", "soc"/);
  });
  it("Verhältnis-Spalte erscheint nur, wenn Zeilen eines tragen (Manager-Save bleibt ohne)", () => {
    expect(TABELLE).toContain("hat((t) => t.zeile.verhaeltnis) ?");
  });
  it("Zonen: Meister, Aufstieg, Abstieg, Relegation haben eine Farbe; Medaillenringe gibt es nicht", () => {
    for (const z of ["meister", "auf", "ab", "rel", "relauf"]) expect(CSS).toContain(`.ssn-z-${z}`);
    expect(ALLES).not.toMatch(/NlMedalBadge|medal/i);
  });
  it("vor Spieltag 1 steht der Hinweis auf die Startplätze statt Strichen", () => {
    expect(SEITE).toContain("Startplätze aus dem Endstand der Vorsaison");
  });
  it("eigenes Team, Mitspieler-Teams und Rivalen sind markiert, ohne fest verdrahtete Namen", () => {
    expect(TABELLE).toContain("z.isSelected");
    expect(TABELLE).toContain("ctx.manager(team.id)");
    expect(TABELLE).toContain("ctx.rivalen.has(team.id)");
    expect(SEITE).toContain('s?.controlMode === "manual"');
  });
  it("Saisonende: Meister, Aufstieg, Abstieg als Marken", () => {
    expect(SEITE).toContain("isSeasonEnded");
    expect(SEITE).toContain("ZONEN_MARKE_ENDE");
    expect(TABELLE).toContain("extra.endMarke(team)");
  });
  it("jede Ansicht ist gebaut: Tabelle, Matrix, Verlauf, Sprung zur Bestenliste (Spieltage stehen im Spielplan)", () => {
    for (const a of ['"tabelle"', '"matrix"', '"verlauf"']) expect(SEITE).toContain(a);
    expect(SEITE).toContain('data-testid="ssn-bestenliste"');
    expect(SEITE).toContain("onOpenBestenliste");
    expect(SEITE).not.toContain('"spieltage"');
  });
  it("Spieltage laden lazy: die Duell-Matrix wird nur bei neuem Bundle gerechnet, nicht je Klick", () => {
    expect(SEITE.match(/getUebersicht\(/g)?.length).toBe(1);
    // Die Duell-Matrix (Chris 18.11.: Duellpunkte statt PPs) summiert alle gespielten Spieltage —
    // einmal je neuem Spieltage-Bundle, nicht je Render oder Ansichtswechsel.
    expect(SEITE).toMatch(/duellPunkteJeDisziplin\(gespielte\.map\(\(o\) => spieltage\.getUebersicht\(o\.id\)\)\);\n  \}, \[spieltage, isArchived\]\)/);
    // Ein Klick auf eine Zeile ändert nur die Markierung: die Zellen hängen nicht am gewählten Team.
    expect(TABELLE).toContain("[zeilen, spalten, standard, aktiv.k]");
  });
  it("Klassisch bleibt erreichbar, modern ist Standard", () => {
    expect(CLIENT).toContain('look === "klassisch"');
    expect(CLIENT).toContain("<SeasonStandingsNewLook {...props} />");
    expect(LOOK).toContain('"modern" as SaisonstandLook');
    expect(LOOK).toContain('get("saisonstand")');
  });
  it("kein Mockup-Erfundenes: keine Papierform-Prozente, keine Rekorde, keine Siegchance als Zahl", () => {
    const ohneKommentare = ALLES.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(ohneKommentare).not.toMatch(/Papierform|Rekord/);
    expect(SPIELTIP).toContain("Eine Siegchance rechnet das Spiel nicht aus.");
  });
  it("Saisonlänge kommt aus der Spieltags-Liste, nicht aus dem Ledger (sonst Endstand mitten in der Saison)", () => {
    expect(SEITE).toContain("const gesamtSpieltage = Math.max(spieltagListe.length, verlauf ? verlauf.spieltage.length : 0);");
  });
  it("Form, Platzverlauf, nächster Gegner, Abstand und Ränge sind verdrahtet", () => {
    expect(TABELLE).toContain('data-testid="ssm-form"');
    expect(TABELLE).toContain("formTon(f.punkte)");
    expect(TABELLE).toContain('data-testid="ssm-spark"');
    for (const k of ['k: "trend"', 'k: "naechst"', 'k: "abst"']) expect(TABELLE).toContain(k);
    expect(TABELLE).toContain("<RangKaestchen rang={t.kaderRang}");
  });
  it("Stärkevergleich nur als Rang der Kaderstärke (Nebel), ehrlich benannt", () => {
    expect(MODELL).toContain("disziplinRang");
    expect(RECHTS).toContain("<PaarListe");
    expect(PAARE).toContain("a.disziplinRang[d.id]");
    expect(PAARE).toContain("Kaderstärke");
    expect(SPIELTIP).toContain("Verglichen wird der Rang der Kaderstärke");
    expect(SPIELTIP).not.toContain("teamStrengthValueByTeamId");
    expect(RECHTS).not.toContain("teamStrengthValueByTeamId");
    expect(PAARE).not.toContain("teamStrengthValueByTeamId");
  });
});
