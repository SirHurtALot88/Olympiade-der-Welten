import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error reines ES-Modul ohne Typen
import * as kern from "../.claude/hooks/waechter-kern.mjs";

// Regel-Wächter (Chris, 08.12.): Entscheidungslogik als reine Funktion, ohne Dateizugriff.
const JETZT = Date.UTC(2026, 11, 12, 10, 0, 0);

function eingabe(tool_input: Record<string, unknown>, session_id = "s1") {
  return { session_id, tool_name: "Agent", tool_input };
}
function laufende(n: number, session_id = "s1", alterMs = 60_000) {
  return Array.from({ length: n }, (_, i) => ({
    typ: "start", id: `a${i}`, t: JETZT - alterMs, session_id, modell: "sonnet", beschreibung: `Agent ${i}`, bereich: "x", grund: "",
  }));
}

describe("Regel-Wächter: Agent-Start", () => {
  it("5. Agent erlaubt, 6. blockiert", () => {
    const e5 = kern.entscheideAgentStart(eingabe({ description: "Bau Seite", prompt: "x", model: "sonnet" }), laufende(4), JETZT);
    expect(e5.entscheidung).toBe("allow");
    expect(e5.eintrag.typ).toBe("start");
    const e6 = kern.entscheideAgentStart(eingabe({ description: "Bau Seite", prompt: "x", model: "sonnet" }), laufende(5), JETZT);
    expect(e6.entscheidung).toBe("deny");
    expect(e6.grund).toContain("höchstens 5");
  });

  it("beendete, fremde und tote Einträge zählen nicht", () => {
    const reg = [
      ...laufende(3),
      ...laufende(5, "andere-sitzung").map((a) => ({ ...a, id: `fremd-${a.id}` })),
      ...laufende(5, "s1", 4 * 3600_000).map((a) => ({ ...a, id: `alt-${a.id}` })),
      { typ: "ende", id: "a0", t: JETZT - 1000 },
    ];
    expect(kern.aktiveStarts(reg, "s1", JETZT).length).toBe(2);
    expect(kern.entscheideAgentStart(eingabe({ description: "Bau", prompt: "x", model: "sonnet" }), reg, JETZT).entscheidung).toBe("allow");
  });

  it("Opus ohne Modell-Grund blockiert, mit Grund erlaubt", () => {
    const ohne = kern.entscheideAgentStart(eingabe({ description: "Review", prompt: "Prüfe die Wertung", model: "opus" }), [], JETZT);
    expect(ohne.entscheidung).toBe("deny");
    expect(ohne.grund).toContain("Modell-Grund");
    const mit = kern.entscheideAgentStart(
      eingabe({ description: "Review", prompt: "Modell-Grund: unabhängiges Review einer Wertungsänderung\nPrüfe", model: "opus" }), [], JETZT);
    expect(mit.entscheidung).toBe("allow");
    expect(mit.eintrag.grund).toContain("unabhängiges Review");
  });

  it("Fable-Konzept ohne Bibel-Verweis blockiert, mit Verweis erlaubt", () => {
    const ohne = kern.entscheideAgentStart(
      eingabe({ description: "Mockup Bahn", prompt: "Modell-Grund: Konzept\nEntwirf ein Mockup", model: "fable" }), [], JETZT);
    expect(ohne.entscheidung).toBe("deny");
    expect(ohne.grund).toContain("spiel-bibel.md");
    const mit = kern.entscheideAgentStart(
      eingabe({ description: "Mockup Bahn", prompt: "Modell-Grund: Konzept\nLies zuerst docs/design/spiel-bibel.md. Entwirf ein Mockup", model: "fable" }), [], JETZT);
    expect(mit.entscheidung).toBe("allow");
  });

  it("Konzept-Wortliste greift auch bei Sonnet; Bugfix-Beschreibung ist ausgenommen", () => {
    expect(kern.entscheideAgentStart(eingabe({ description: "Disziplin-Design Hürden", prompt: "x", model: "sonnet" }), [], JETZT).entscheidung).toBe("deny");
    expect(kern.entscheideAgentStart(eingabe({ description: "Bugfix Kapitän-Anzeige", prompt: "Das Konzept steht schon", model: "sonnet" }), [], JETZT).entscheidung).toBe("allow");
    expect(kern.entscheideAgentStart(eingabe({ description: "Fix: Mockup-Abweichung", prompt: "x", model: "sonnet" }), [], JETZT).entscheidung).toBe("allow");
  });

  it("ohne model: nichts blockiert, nur Hinweis", () => {
    const e = kern.entscheideAgentStart(eingabe({ description: "Bau Seite", prompt: "x" }), [], JETZT);
    expect(e.entscheidung).toBe("allow");
    expect(e.hinweis).toContain("Sonnet empfohlen");
    expect(JSON.stringify(kern.ausgabeFuerEntscheidung(e))).toContain("additionalContext");
  });

  it("Bereich: Bereich-Zeile im Prompt, sonst erstes Wort der Beschreibung", () => {
    expect(kern.bereichAus("Hürden bauen", "x")).toBe("Hürden");
    expect(kern.bereichAus("Hürden bauen", "a\nBereich: Arena-Hud\nb")).toBe("Arena-Hud");
    expect(kern.bereichAus("x", "Bereich: Kapitän. Projekt „Olympiade der Welten“, Repo /home/x.")).toBe("Kapitän");
    expect(kern.bereichAus("x", "Bereich: Wächter.")).toBe("Wächter");
    expect(kern.bereichAus("x", "Bereich: Assets Kommentatoren")).toBe("Assets Kommentatoren");
  });

  it("kaputtes JSON -> erlauben (fail-open) mit Warnung", () => {
    const e = kern.entscheideRoh("{kaputt", laufende(9), JETZT);
    expect(e.entscheidung).toBe("allow");
    expect(e.warnung).toContain("fail-open");
    expect(kern.ausgabeFuerEntscheidung(e).systemMessage).toContain("fail-open");
  });

  it("deny-Ausgabe hat das PreToolUse-Format", () => {
    const e = kern.entscheideAgentStart(eingabe({ description: "x", prompt: "x", model: "opus" }), [], JETZT);
    const out = kern.ausgabeFuerEntscheidung(e);
    expect(out.hookSpecificOutput.permissionDecision).toBe("deny");
    expect(out.hookSpecificOutput.hookEventName).toBe("PreToolUse");
  });
});

describe("Regel-Wächter: Verstöße, Tokens, Messlauf", () => {
  it("Messlauf nur in der Konzeptphase", () => {
    expect(kern.pruefeBashBefehl("node scripts/miss-alle-disziplinen.mjs 3", { phase: "konzept" }, JETZT, "s1")?.art).toBe("messlauf-in-konzeptphase");
    expect(kern.pruefeBashBefehl("node scripts/miss-alle-disziplinen.mjs 3", { phase: "balancing" }, JETZT, "s1")).toBeNull();
    expect(kern.pruefeBashBefehl("ls", { phase: "konzept" }, JETZT, "s1")).toBeNull();
  });

  it("Verstoß je Schlüssel nur einmal, Abhaken entfernt ihn aus den offenen", () => {
    const v1 = kern.neuerVerstoss([], { art: "t", text: "x", schluessel: "k" }, JETZT);
    expect(kern.neuerVerstoss([v1], { art: "t", text: "x", schluessel: "k" }, JETZT)).toBeNull();
    expect(kern.kontextFuerVerstoesse([v1])).toContain(v1.id);
    expect(kern.offeneVerstoesse([v1, { typ: "erledigt", id: v1.id }])).toEqual([]);
    expect(kern.kontextFuerVerstoesse([v1, { typ: "erledigt", id: v1.id }])).toBe("");
  });

  it("Agent über 120 min ohne Ende erzeugt Verstoß", () => {
    const reg = laufende(1, "s1", 130 * 60_000);
    expect(kern.autoVerstoesse(reg, [], JETZT)[0].art).toBe("agent-zu-lang");
  });

  it("Tageswarnung 15 % und 20 %", () => {
    expect(kern.warnstufe(14, 100)).toBe(0);
    expect(kern.warnstufe(15, 100)).toBe(0.15);
    expect(kern.warnstufe(25, 100)).toBe(0.2);
    expect(kern.warnstufe(99, 0)).toBe(0);
  });

  it("Tokens aus Transcript summiert, doppelte Nachrichten zählen einmal", () => {
    const z = (id: string) => JSON.stringify({ type: "assistant", message: { id, usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: 20 } } });
    const t = kern.summiereTokens([z("m1"), z("m1"), z("m2"), "kaputt"].join("\n"));
    expect(t).toMatchObject({ input: 20, output: 10, cache_read: 200, cache_creation: 40, gesamt: 70 });
    expect(kern.summiereTokens("")).toBeNull();
  });

  it("Ende nur über Agent-ID oder tool_use_id, kein Fallback auf den ältesten offenen Start", () => {
    const reg = [{ ...laufende(1)[0], id: "neu", t: JETZT - 1000 }, { ...laufende(1)[0], id: "alt", t: JETZT - 5000 }];
    expect(kern.ordneEndeZu(reg, { agentId: "", toolUseId: "" }).start).toBeNull();
    expect(kern.ordneEndeZu(reg, { agentId: "fremd", toolUseId: "" }).start).toBeNull();
    const exakt = kern.ordneEndeZu([...reg, { typ: "zuordnung", id: "neu", agent_id: "ag9" }], { agentId: "ag9", toolUseId: "" });
    expect(exakt.start.id).toBe("neu");
    expect(kern.ordneEndeZu(reg, { agentId: "", toolUseId: "alt" }).start.id).toBe("alt");
  });

  it("fremde agent_id beendet nichts, eigene schon; Altlast-Enden mit falscher agent_id werden ignoriert", () => {
    const reg = [
      ...laufende(2),
      { typ: "zuordnung", id: "a0", agent_id: "eigen0" },
      { typ: "zuordnung", id: "a1", agent_id: "eigen1" },
      { typ: "ende", id: "a0", t: JETZT, agent_id: "fremd", quelle: "SubagentStop", tokens: null, geschaetzt: true },
      { typ: "ende", id: "a1", t: JETZT, agent_id: "", quelle: "SubagentStop", tokens: null, geschaetzt: true },
    ];
    expect(kern.aktiveStarts(reg, "s1", JETZT).map((a: { id: string }) => a.id)).toEqual(["a0", "a1"]);
    const ok = [...reg, { typ: "ende", id: "a0", t: JETZT, agent_id: "eigen0", quelle: "SubagentStop", tokens: null, geschaetzt: true }];
    expect(kern.aktiveStarts(ok, "s1", JETZT).map((a: { id: string }) => a.id)).toEqual(["a1"]);
  });

  it("alte Register-Starts mit langem Bereich werden beim Falten gekürzt", () => {
    const reg = [{ ...laufende(1)[0], bereich: "Kapitän. Projekt „Olympiade“, Repo /x." }];
    expect(kern.agentenListe(reg)[0].bereich).toBe("Kapitän");
  });

  it("nicht-leeres background_tasks bedeutet: kein Ende", () => {
    expect(kern.hatLaufendeHintergrundarbeit({ background_tasks: [{ id: "x" }] })).toBe(true);
    expect(kern.hatLaufendeHintergrundarbeit({ background_tasks: [] })).toBe(false);
    expect(kern.hatLaufendeHintergrundarbeit({})).toBe(false);
  });

  it("verworfene Starts (Testdaten) zählen nirgends", () => {
    const reg = [...laufende(2), { typ: "verworfen", id: "a0", t: JETZT, grund: "Test" }];
    expect(kern.agentenListe(reg).map((a: { id: string }) => a.id)).toEqual(["a1"]);
  });

  it("Merge von Register-Zeilen: Duplikate raus, nach Zeit sortiert, kaputte Zeilen weg", () => {
    const a = '{"t":2,"x":1}\n{"t":1,"x":0}\n';
    const b = '{"t":2,"x":1}\nkaputt\n{"t":3,"x":2}\n';
    expect(kern.mergeJsonlText(a, b).trim().split("\n").map((z: string) => JSON.parse(z).t)).toEqual([1, 2, 3]);
  });

  it("Bibel-Kern: Abschnitt Kern, sonst leer", () => {
    expect(kern.bibelKern("# Bibel\n## Kern\nA\nB\n## Rest\nC")).toBe("## Kern\nA\nB");
    expect(kern.bibelKern("# Bibel\n## Rest")).toBe("");
  });
});

describe("Regel-Wächter: Hook-Lauf schreibt nur ins Temp-Verzeichnis", () => {
  const hook = path.resolve(__dirname, "../.claude/hooks/pm-hook.mjs");
  const echt = path.resolve(__dirname, "../.claude/pm/register.jsonl");
  const lauf = (dir: string, payload: object) =>
    spawnSync(process.execPath, [hook, "ende"], { input: JSON.stringify(payload), env: { ...process.env, OLY_PM_DIR: dir }, encoding: "utf8" });

  it("SubagentStop: fremde ID und background_tasks beenden nichts, passende ID beendet", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "oly-pm-"));
    const vorher = existsSync(echt) ? readFileSync(echt, "utf8") : "";
    const post = { hook_event_name: "PostToolUse", session_id: "s", tool_use_id: "t1", tool_response: { isAsync: true, status: "async_launched", agentId: "eigen" } };
    spawnSync(process.execPath, [path.resolve(__dirname, "../.claude/hooks/agent-waechter.mjs")], {
      input: JSON.stringify({ session_id: "s", tool_use_id: "t1", tool_input: { description: "Bau", prompt: "Bereich: X. Rest", model: "sonnet", run_in_background: true } }),
      env: { ...process.env, OLY_PM_DIR: dir }, encoding: "utf8",
    });
    lauf(dir, post);
    const tx = path.join(dir, "transcript.jsonl");
    require("node:fs").writeFileSync(tx, JSON.stringify({ type: "assistant", message: { id: "m", usage: { input_tokens: 1, output_tokens: 2, cache_creation_input_tokens: 3, cache_read_input_tokens: 4 } } }) + "\n");
    const stop = { hook_event_name: "SubagentStop", session_id: "s", agent_transcript_path: tx, background_tasks: [] };
    lauf(dir, { ...stop, agent_id: "fremd" });
    lauf(dir, { ...stop, agent_id: "eigen", background_tasks: [{ id: "b" }] });
    const reg = () => readFileSync(path.join(dir, "register.jsonl"), "utf8").split("\n").filter(Boolean).map((z) => JSON.parse(z));
    expect(reg().filter((e: { typ: string }) => e.typ === "ende")).toEqual([]);
    expect(reg().find((e: { typ: string }) => e.typ === "start").bereich).toBe("X");
    lauf(dir, { ...stop, agent_id: "eigen" });
    const ende = reg().find((e: { typ: string }) => e.typ === "ende");
    expect(ende.tokens).toMatchObject({ input: 1, output: 2, cache_creation: 3, cache_read: 4, gesamt: 6 });
    expect(existsSync(echt) ? readFileSync(echt, "utf8") : "").toBe(vorher);
  });

  it("ohne OLY_PM_DIR schreibt ein Test-Lauf trotzdem nicht ins echte Verzeichnis", () => {
    const vorher = existsSync(echt) ? readFileSync(echt, "utf8") : "";
    const env = { ...process.env, VITEST: "true" };
    delete (env as Record<string, string | undefined>).OLY_PM_DIR;
    spawnSync(process.execPath, [path.resolve(__dirname, "../.claude/hooks/agent-waechter.mjs")], {
      input: JSON.stringify({ session_id: "s", tool_use_id: "t9", tool_input: { description: "Bau", prompt: "x", model: "sonnet" } }), env, encoding: "utf8",
    });
    expect(existsSync(echt) ? readFileSync(echt, "utf8") : "").toBe(vorher);
  });
});
