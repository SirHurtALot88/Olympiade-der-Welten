/**
 * M5 · Scouting-Feinschliff (Audit „markt", Befunde S1–S3; S4 Kontraste laufen über F1).
 *
 * S1 — Der Scouting Report zeigte zuerst ein bildschirmfüllendes Vorher/Nachher-Balkendiagramm
 *      (acht Balken, `nl-scout-impact-mirror`) und erst darunter, wessen Report das überhaupt ist.
 *      `ScoutingReportPanel` trägt dieselben `report.axisImpact`-Werte bereits als kompakte
 *      Chip-Zeile — die Balken-Spiegelung war eine zweite Darstellung derselben Zahlen (keine
 *      zusätzliche Information) und ist ersatzlos raus; der Spielerkopf steht jetzt zuerst.
 * S2 — CA/PO-Decke/Intel/Fee in der Shortlist-Tabelle und der "low"-Potenzial-Badge im Report
 *      waren unerklärte/unübersetzte Kürzel. Jetzt Glossar-Tooltips an den Spaltenköpfen und eine
 *      deutsche Potenzial-Einstufung ("Niedrig" statt "low").
 * S3 — Der eigene "Empfehlungen"-Reiter (eine "Kaufbereit"-Karte + zwei Zeilen Text) ist in die
 *      Übersicht gefaltet — Nav-Item raus (innen UND im Shell-Subnav), Inhalt zieht in den
 *      overview-Block um; ein alter `?tab=recommended`-Deep-Link fällt weiterhin auf denselben
 *      Inhalt zurück statt auf eine leere Seite.
 *
 * String-Assertions auf den Quelltext, wie `tests/transferhistorie-velo-look.test.ts`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const quelle = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

// Scouting im neuen Stil (29.11.): EINE Komponente (Übersicht + Report) statt ScoutingCenterV2NewLook / ScoutingReportPanel / ScoutingShortlistBoard.
// Die Absichten (S1 Spielerkopf zuerst, S2 Glossar-Tooltips und deutsche Potenzial-Einstufung, S3 Empfehlungen in der Übersicht) bleiben als Zusicherung.
const SCOUTING = quelle("app/foundation/scouting-modern/ScoutingModern.tsx");
const SHELL = quelle("app/foundation/FoundationShellRouterBody.tsx");

describe("S1 — Spielerkopf zuerst, keine doppelte Impact-Darstellung mehr", () => {
  it("das bildschirmfüllende Vorher/Nachher-Balkendiagramm ist komplett raus", () => {
    expect(SCOUTING).not.toContain("nl-scout-impact-mirror");
    expect(SCOUTING).not.toContain("nl-scout-impact-charts");
    expect(SCOUTING).not.toContain("NlBarChart");
  });

  it("der Spielerkopf steht im Bericht vor der Top-6-Wirkung", () => {
    const berichtStart = SCOUTING.indexOf('data-testid="scouting-report-panel"');
    const kopfIdx = SCOUTING.indexOf("kopfProfil(", berichtStart);
    const impactIdx = SCOUTING.indexOf('data-testid="scouting-report-top6-impact"');
    expect(berichtStart).toBeGreaterThan(-1);
    expect(kopfIdx).toBeGreaterThan(berichtStart);
    expect(impactIdx).toBeGreaterThan(kopfIdx);
  });
});

describe("S2 — Glossar-Tooltips auf CA/PO-Decke/Intel/Fee, 'low' übersetzt", () => {
  it("die Spaltenköpfe CA/PO-Decke/Intel/Marktwert tragen einen Tooltip", () => {
    for (const key of ["intel", "ca", "po", "fee"]) {
      expect(SCOUTING).toMatch(new RegExp(`${key}:\\s*"`));
    }
    expect(SCOUTING).toContain("title={KOPF_TIPP[k]}");
  });

  it("die Potenzial-Einstufung im Report ist übersetzt (kein rohes 'low')", () => {
    expect(SCOUTING).toContain("POTENTIAL_BAND_LABEL[r.potentialBand]");
    expect(SCOUTING).toContain('elite: "Elite"');
    expect(SCOUTING).toContain('low: "Niedrig"');
  });
});

describe("S3 — Empfehlungen in die Übersicht gefaltet", () => {
  it("kein eigenes 'Empfehlungen'-Nav-Item mehr (weder innen noch im Shell-Subnav)", () => {
    expect(SCOUTING).not.toContain('{ id: "recommended", label: "Empfehlungen"');
    expect(SHELL).not.toContain('{ id: "recommended", label: "Empfehlungen" }');
  });

  it("ein alter '?tab=recommended'-Deep-Link fällt auf denselben Übersicht-Inhalt zurück statt auf eine leere Seite", () => {
    expect(SCOUTING).toContain('activeTab === "reports" ? "report" : "uebersicht"');
    // Die Seiten-Reiter (Übersicht | Scouting Report) sitzen nur noch im Regieband der Shell (Seiten-Wächter: keine zwei Reiter-Ebenen);
    // der Rückfall von „recommended" auf die Übersicht steht in `ansicht`.
    expect(SCOUTING).not.toContain('className="scm-reiter"');
  });
});
