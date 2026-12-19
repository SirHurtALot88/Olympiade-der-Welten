import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AUTO_ENTPRELLUNG_MS,
  fehlerSchluessel,
  istHarmlosFehler,
  kuerzeStack,
  neueAutoBremse,
  pruefeAutoBremse,
  schwaerzeGeheimnisse,
} from "@/lib/bug-report/auto-meldung-filter";
import { nurFuerTests } from "@/lib/bug-report/auto-meldung-client";

vi.mock("@/lib/persistence/persistence-service", () => ({
  createPersistenceService: () => ({ getActiveSave: () => null, getSaveById: () => null }),
}));
vi.mock("@/lib/bug-report/bug-report-git", () => ({
  BUG_REPORT_BRANCH: "bug-reports",
  commitAndPushBugReport: () => ({ committed: false, pushed: false, commitSha: null, unpushed: 0, error: "test" }),
}));
vi.mock("@/lib/bug-report/bug-report-reporter", () => ({
  resolveReporter: async () => ({ username: "franky", displayName: "Franky", ownerId: "o1", source: "session" }),
}));

describe("Filter", () => {
  it("ignoriert bekannte harmlose Faelle", () => {
    expect(istHarmlosFehler("ResizeObserver loop completed with undelivered notifications.")).toBe(true);
    expect(istHarmlosFehler("AbortError: The user aborted a request.")).toBe(true);
    expect(istHarmlosFehler("NEXT_REDIRECT")).toBe(true);
    expect(istHarmlosFehler("Loading chunk 123 failed.")).toBe(true);
    expect(istHarmlosFehler("")).toBe(true);
    expect(istHarmlosFehler("x", "Error\n at chrome-extension://abc/inject.js:1:1")).toBe(true);
  });
  it("laesst echte Fehler durch", () => {
    expect(istHarmlosFehler("Cannot read properties of undefined (reading 'teams')")).toBe(false);
  });
  it("schwaerzt Passwoerter, Token und Cookies", () => {
    const text = schwaerzeGeheimnisse("POST /login password=hunter2 token: abc123 Bearer xyz.123 cookie: oly_session=aaa; b=c");
    expect(text).not.toContain("hunter2");
    expect(text).not.toContain("abc123");
    expect(text).not.toContain("xyz.123");
    expect(text).not.toContain("oly_session=aaa");
  });
  it("kuerzt den Stack", () => {
    const stack = Array.from({ length: 40 }, (_, i) => `at f${i} (x.js:${i}:1)`).join("\n");
    expect(kuerzeStack(stack)!.split("\n").length).toBe(12);
  });
});

describe("Fehlerwert beschreiben", () => {
  it("liest Ereignistyp und Ziel-Element aus einem rohen Event statt nur '{\"isTrusted\":true}'", () => {
    // GEMELDET (`idibf1`): genau dieser Fall ("error" auf einem <img>-Element) ergab bisher nur
    // `{\"isTrusted\":true}` -- JSON.stringify eines echten Events liefert dasselbe, weil `type`
    // und `target` auf dem Prototyp sitzen. Das Duck-Typing hier kommt ohne jsdom aus.
    const rohesEvent = { isTrusted: true, type: "error", target: { tagName: "IMG", src: "https://x/bild.png" } };
    expect(nurFuerTests.beschreibeFehlerwert(rohesEvent)).toBe(
      'Browser-Event "error" auf <img src="https://x/bild.png"> wurde ohne Error-Objekt abgelehnt/geworfen.',
    );
  });
  it("liest href statt src bei einem <link> (`zp76u4`, Meldung ohne jede Ressourcen-Angabe)", () => {
    // GEMELDET (`zp76u4`, „Spieltag · Taktik"): die Meldung lautete nur `Browser-Event "error" auf
    // <link> ...` -- ein <link> traegt seine Ressource ueber `href`, nicht `src`, und die erste
    // Fassung kannte nur `src`/`currentSrc`.
    const rohesEvent = { isTrusted: true, type: "error", target: { tagName: "LINK", href: "https://x/schrift.css" } };
    expect(nurFuerTests.beschreibeFehlerwert(rohesEvent)).toBe(
      'Browser-Event "error" auf <link href="https://x/schrift.css"> wurde ohne Error-Objekt abgelehnt/geworfen.',
    );
  });
  it("bevorzugt src vor href, wenn beides vorhanden ist", () => {
    const rohesEvent = {
      isTrusted: true,
      type: "error",
      target: { tagName: "IMG", src: "https://x/bild.png", href: "https://x/irrelevant" },
    };
    expect(nurFuerTests.beschreibeFehlerwert(rohesEvent)).toBe(
      'Browser-Event "error" auf <img src="https://x/bild.png"> wurde ohne Error-Objekt abgelehnt/geworfen.',
    );
  });
  it("faellt bei einem Event ohne erkennbares Ziel auf den Typ allein zurueck", () => {
    expect(nurFuerTests.beschreibeFehlerwert({ isTrusted: true, type: "error" })).toBe(
      'Browser-Event "error" wurde ohne Error-Objekt abgelehnt/geworfen.',
    );
  });
  it("laesst echte Fehlerobjekte und beliebige Werte unveraendert durch JSON.stringify laufen", () => {
    expect(nurFuerTests.beschreibeFehlerwert({ isTrusted: true, message: "echter Fehlertext" })).toBe(
      '{"isTrusted":true,"message":"echter Fehlertext"}',
    );
    expect(nurFuerTests.beschreibeFehlerwert({ code: 42 })).toBe('{"code":42}');
  });
});

describe("Schluessel", () => {
  it("bleibt bei anderen Zahlen, Ids und Zeilen gleich", () => {
    const a = fehlerSchluessel("Spieler p_12345678 fehlt (3)", "Error\n at foo (/_next/static/chunks/abc12345def.js:10:5)");
    const b = fehlerSchluessel("Spieler p_99999999 fehlt (7)", "Error\n at foo (/_next/static/chunks/fff00011aab.js:77:9)");
    expect(a).toBe(b);
  });
  it("unterscheidet verschiedene Fehler", () => {
    expect(fehlerSchluessel("a", "at x (f.js:1:1)")).not.toBe(fehlerSchluessel("b", "at x (f.js:1:1)"));
  });
});

describe("Entprellung und Kappe", () => {
  const t0 = Date.UTC(2026, 11, 5, 10, 0, 0);
  it("hoechstens einmal je Stunde je Schluessel", () => {
    const b = neueAutoBremse();
    expect(pruefeAutoBremse(b, "k", t0).erlaubt).toBe(true);
    expect(pruefeAutoBremse(b, "k", t0 + 1000)).toEqual({ erlaubt: false, grund: "entprellt" });
    expect(pruefeAutoBremse(b, "k", t0 + AUTO_ENTPRELLUNG_MS - 1).erlaubt).toBe(false);
    expect(pruefeAutoBremse(b, "k", t0 + AUTO_ENTPRELLUNG_MS).erlaubt).toBe(true);
  });
  it("Tageskappe 50, naechster Tag frei, Entprelltes zaehlt nicht", () => {
    const b = neueAutoBremse();
    for (let i = 0; i < 50; i++) expect(pruefeAutoBremse(b, `k${i}`, t0).erlaubt).toBe(true);
    expect(pruefeAutoBremse(b, "k0", t0 + 10)).toEqual({ erlaubt: false, grund: "entprellt" });
    expect(pruefeAutoBremse(b, "neu", t0 + 10)).toEqual({ erlaubt: false, grund: "tageskappe" });
    expect(pruefeAutoBremse(b, "neu", t0 + 24 * 3600 * 1000).erlaubt).toBe(true);
  });
});

describe("Schreibweg", () => {
  let dir = "";
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "auto-meldung-"));
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    vi.resetModules();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("schreibt eine Meldung mit Quelle und Sitzung, entprellt die zweite und ist bei aus still", async () => {
    const { meldeAutoFehler } = await import("@/lib/bug-report/auto-meldung");
    const eingabe = {
      quelle: "auto-browser" as const,
      art: "error",
      message: "Kaputt password=geheim",
      stack: "Error: x\n at foo (a.js:1:1)",
      url: "https://x/foundation?saveId=s1&token=abc",
    };
    const erste = await meldeAutoFehler(eingabe, { aktiv: true });
    expect(erste.gemeldet).toBe(true);
    expect(await meldeAutoFehler(eingabe, { aktiv: true })).toEqual({ gemeldet: false, grund: "entprellt" });
    expect(await meldeAutoFehler({ ...eingabe, message: "anderes" }, { aktiv: false })).toEqual({
      gemeldet: false,
      grund: "aus",
    });
    const dateien = fs.readdirSync(path.join(dir, "data", "bug-reports")).filter((n) => n.endsWith(".json"));
    expect(dateien).toHaveLength(1);
    const record = JSON.parse(fs.readFileSync(path.join(dir, "data", "bug-reports", dateien[0]!), "utf8"));
    expect(record.quelle).toBe("auto-browser");
    expect(record.reporter.username).toBe("franky");
    expect(JSON.stringify(record)).not.toContain("geheim");
    expect(JSON.stringify(record)).not.toContain("token=abc");
  });
});
