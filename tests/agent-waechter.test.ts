import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, existsSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error reines ES-Modul ohne Typen
import * as kern from "../.claude/hooks/waechter-kern.mjs";
// @ts-expect-error reines ES-Modul ohne Typen
import * as io from "../.claude/hooks/pm-io.mjs";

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
      ...laufende(5, "s1", 7 * 3600_000).map((a) => ({ ...a, id: `alt-${a.id}` })),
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

describe("Regel-Wächter: Konzept-Prüfung nur auf Beschreibung und Abschnitt Aufgabe", () => {
  const start = (description: string, prompt: string, model = "sonnet") =>
    kern.entscheideAgentStart(eingabe({ description, prompt, model }), [], JETZT).entscheidung;
  const steckbrief = "## Steckbrief\nDieses Konzept und das Mockup stehen in der Bibel. Mockup-Abgleich ist Pflicht.\n";

  it("eingebettete Steckbriefe und Regelvorlagen vor der Aufgabe lösen nichts aus", () => {
    expect(start("Technik Wächter", `Bereich: X\n${steckbrief}\n## Aufgabe\n\nRepariere den Hook.\n`)).toBe("allow");
  });

  it("Wörter wie Mockup-Abgleich oder Konzeptwörter in der Aufgabe sind kein Konzept-Auftrag", () => {
    expect(start("Technik Wächter", "## Aufgabe: Prüfung auf Konzeptwörter zu grob, auch bei „Mockup-Abgleich“ und Regelvorlagen.")).toBe("allow");
  });

  it("echtes Konzept in der Aufgabe oder der Beschreibung blockiert weiter, Bibel-Verweis erlaubt", () => {
    expect(start("Bau", "## Aufgabe\n\nSchreibe ein Konzept für die Bahn.")).toBe("deny");
    expect(start("Mockup Bahn", "## Aufgabe\n\nBau es.")).toBe("deny");
    expect(start("Bau", "Lies zuerst docs/design/spiel-bibel.md\n## Aufgabe\n\nSchreibe ein Konzept.")).toBe("allow");
  });

  it("aufgabenText endet an der nächsten Überschrift; ohne Abschnitt nur der Anfang", () => {
    expect(kern.aufgabenText("a\n## Aufgabe\nX\n## Regeln\nKonzept")).not.toContain("Konzept");
    expect(kern.aufgabenText("x".repeat(2000) + " Konzept").length).toBe(600);
  });
});

describe("Regel-Wächter: Sitzungen und verwaiste Einträge", () => {
  const reg = [
    ...laufende(2, "s1"),
    ...laufende(3, "s2").map((a) => ({ ...a, id: `b-${a.id}` })),
    ...laufende(1, "s1", 7 * 3600_000).map((a) => ({ ...a, id: "alt1" })),
  ];

  it("Zählung, Bericht und Verwaiste getrennt je Sitzung", () => {
    expect(kern.aktiveStarts(reg, "s1", JETZT).length).toBe(2);
    expect(kern.aktiveStarts(reg, "s2", JETZT).length).toBe(3);
    expect(kern.aktiveStarts(reg, "", JETZT).length).toBe(5);
    const b = kern.bericht(reg, [], {}, JETZT, "s1");
    expect(b.aktiv.length).toBe(2);
    expect(b.verwaist.map((a: { id: string }) => a.id)).toEqual(["alt1"]);
    expect(b.andereSitzungenAktiv).toBe(1);
    expect(kern.bericht(reg, [], {}, JETZT, "").aktiv.length).toBe(5);
  });

  it("Sitzung, die nicht mehr läuft, macht ihre Einträge verwaist, ohne sie zu löschen", () => {
    const tot = new Set(["s2"]);
    expect(kern.aktiveStarts(reg, "s2", JETZT, tot).length).toBe(0);
    expect(kern.verwaisteStarts(reg, "s2", JETZT, tot).length).toBe(3);
    expect(kern.agentenListe(reg).length).toBe(6);
  });

  it("agent-zu-lang nur für die eigene, lebende Sitzung und nie für Verwaiste", () => {
    const lang = [...laufende(1, "s1", 130 * 60_000), ...laufende(1, "s2", 130 * 60_000).map((a) => ({ ...a, id: "x2" }))];
    expect(kern.autoVerstoesse(lang, [], JETZT, "s1").map((v: { session_id: string }) => v.session_id)).toEqual(["s1"]);
    expect(kern.autoVerstoesse(lang, [], JETZT, "s1", new Set(["s1"]))).toEqual([]);
    expect(kern.autoVerstoesse(laufende(1, "s1", 7 * 3600_000), [], JETZT, "s1")).toEqual([]);
  });

  it("Verstoß-Kontext zeigt nur Verstöße der eigenen Sitzung (und sitzungsübergreifende)", () => {
    const v = (id: string, session_id: string) => ({ typ: "verstoss", id, art: "t", text: `T-${id}`, session_id });
    const text = kern.kontextFuerVerstoesse([v("1", "s1"), v("2", "s2"), v("3", "alle")], 10, "s1");
    expect(text).toContain("T-1");
    expect(text).toContain("T-3");
    expect(text).not.toContain("T-2");
  });

  it("Start-Eintrag trägt Sitzung und Transkriptpfad", () => {
    const e = kern.entscheideAgentStart({ session_id: "s9", transcript_path: "/x/s9.jsonl", tool_input: { description: "Bau", prompt: "x", model: "sonnet" } }, [], JETZT);
    expect(e.eintrag).toMatchObject({ session_id: "s9", transcript_pfad: "/x/s9.jsonl" });
  });
});

describe("Regel-Wächter: Ende über Kennungen und Transkript", () => {
  const assistant = (content: unknown[]) => JSON.stringify({ type: "assistant", message: { content } });
  const nutzer = (content: unknown[]) => JSON.stringify({ type: "user", message: { content } });

  it("Agent-ID aus dem Dateinamen des Agenten-Transkripts", () => {
    expect(kern.agentIdAusPfad("/r/p/s1/subagents/agent-abbaf4906085a8d87.jsonl")).toBe("abbaf4906085a8d87");
    expect(kern.agentIdAusPfad("")).toBe("");
  });

  it("Transkript-Zustand: Hand-back, Abschlusstext, Werkzeugaufruf, lange Ruhe", () => {
    const jetzt = 10_000_000;
    const handback = [assistant([{ type: "tool_use", name: "SubagentHandback", input: {} }]), nutzer([{ type: "tool_result" }])].join("\n");
    expect(kern.transkriptZustand(handback, jetzt - 60_000, jetzt)).toBe("fertig");
    expect(kern.transkriptZustand(handback, jetzt - 5_000, jetzt)).toBe("laeuft");
    const text = assistant([{ type: "text", text: "Fertig." }]);
    expect(kern.transkriptZustand(text, jetzt - 120_000, jetzt)).toBe("fertig");
    expect(kern.transkriptZustand(text, jetzt - 10_000, jetzt)).toBe("laeuft");
    const werkzeug = assistant([{ type: "tool_use", name: "Bash", input: {} }]);
    expect(kern.transkriptZustand(werkzeug, jetzt - 120_000, jetzt)).toBe("laeuft");
    expect(kern.transkriptZustand(werkzeug, jetzt - 2 * 3600_000, jetzt)).toBe("still");
  });

  it("zuordnung merkt die Ausgabedatei, Kandidaten leiten das Agenten-Transkript ab", () => {
    const reg = [
      { ...laufende(1)[0], transcript_pfad: "/r/p/s1.jsonl" },
      { typ: "zuordnung", id: "a0", t: JETZT, agent_id: "ag1", ausgabe: "/t/ag1.output" },
    ];
    const a = kern.agentenListe(reg)[0];
    expect(kern.transkriptKandidaten(a)).toEqual(["/t/ag1.output", "/r/p/s1/subagents/agent-ag1.jsonl"]);
  });

  it("Abgleich schließt Agenten über ihr Transkript ab, laufende bleiben offen", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "oly-abgleich-"));
    process.env.OLY_PM_DIR = dir;
    try {
      const sitz = path.join(dir, "s1.jsonl");
      mkdirSync(path.join(dir, "s1", "subagents"), { recursive: true });
      const fertig = path.join(dir, "s1", "subagents", "agent-fertig1.jsonl");
      const laeuft = path.join(dir, "s1", "subagents", "agent-laeuft1.jsonl");
      writeFileSync(fertig, [assistant([{ type: "text", text: "ok" }])].join("\n") + "\n");
      writeFileSync(laeuft, assistant([{ type: "tool_use", name: "Bash", input: {} }]) + "\n");
      const alt = new Date(Date.now() - 10 * 60_000);
      utimesSync(fertig, alt, alt);
      utimesSync(laeuft, alt, alt);
      const jetzt = Date.now();
      const start = (id: string) => ({ typ: "start", id, t: jetzt - 5 * 60_000, session_id: "s1", modell: "sonnet", beschreibung: id, bereich: "x", grund: "", transcript_pfad: sitz });
      const register = [start("f"), start("l"), { typ: "zuordnung", id: "f", agent_id: "fertig1" }, { typ: "zuordnung", id: "l", agent_id: "laeuft1" }];
      for (const z of register) io.haengeAn("register.jsonl", z);
      expect(io.abgleichOffene(io.leseRegister(), jetzt)).toBe(1);
      const liste = kern.agentenListe(io.leseRegister());
      expect(liste.find((a: { id: string }) => a.id === "f")).toMatchObject({ hatEnde: true, endeQuelle: "Abgleich" });
      expect(liste.find((a: { id: string }) => a.id === "l").hatEnde).toBe(false);
      expect(io.abgleichOffene(io.leseRegister(), jetzt)).toBe(0);
    } finally {
      delete process.env.OLY_PM_DIR;
    }
  });

  it("Sitzung ohne Schreibaktivität gilt als nicht mehr laufend, unbekannte Datei als nicht prüfbar", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "oly-sitzung-"));
    const f = path.join(dir, "s.jsonl");
    writeFileSync(f, "{}\n");
    expect(io.sitzungLebt(f, Date.now())).toBe(true);
    expect(io.sitzungLebt(f, Date.now() + 2 * 3600_000)).toBe(false);
    expect(io.sitzungLebt(path.join(dir, "fehlt.jsonl"), Date.now())).toBeNull();
  });
});

describe("Regel-Wächter: Hook-Lauf und pm-status mit Sitzungen", () => {
  const hook = path.resolve(__dirname, "../.claude/hooks/pm-hook.mjs");
  const waechter = path.resolve(__dirname, "../.claude/hooks/agent-waechter.mjs");
  const status = path.resolve(__dirname, "../scripts/pm-status.mjs");
  const lauf = (skript: string, args: string[], dir: string, payload?: object, env: Record<string, string> = {}) =>
    spawnSync(process.execPath, [skript, ...args], { input: payload ? JSON.stringify(payload) : "", env: { ...process.env, OLY_PM_DIR: dir, ...env }, encoding: "utf8" });

  it("SubagentStop ohne agent_id: Kennung kommt aus dem Transkript-Dateinamen; mit offener Hintergrundarbeit nur stop-offen", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "oly-pm-"));
    lauf(waechter, [], dir, { session_id: "s", tool_use_id: "t1", tool_input: { description: "Bau", prompt: "x", model: "sonnet", run_in_background: true } });
    lauf(hook, ["ende"], dir, { hook_event_name: "PostToolUse", session_id: "s", tool_use_id: "t1", tool_response: { isAsync: true, status: "async_launched", agentId: "eigen9", outputFile: "/t/eigen9.output" } });
    const tx = path.join(dir, "agent-eigen9.jsonl");
    writeFileSync(tx, JSON.stringify({ type: "assistant", message: { id: "m", usage: { input_tokens: 1, output_tokens: 1 } } }) + "\n");
    const stop = { hook_event_name: "SubagentStop", session_id: "s", agent_transcript_path: tx };
    lauf(hook, ["ende"], dir, { ...stop, background_tasks: [{ id: "b" }] });
    const reg = () => readFileSync(path.join(dir, "register.jsonl"), "utf8").split("\n").filter(Boolean).map((z) => JSON.parse(z));
    expect(reg().filter((e: { typ: string }) => e.typ === "ende")).toEqual([]);
    expect(reg().find((e: { typ: string }) => e.typ === "stop-offen")).toMatchObject({ agent_id: "eigen9", offen: 1 });
    expect(reg().find((e: { typ: string }) => e.typ === "zuordnung").ausgabe).toBe("/t/eigen9.output");
    lauf(hook, ["ende"], dir, { ...stop, background_tasks: [] });
    expect(reg().find((e: { typ: string }) => e.typ === "ende")).toMatchObject({ agent_id: "eigen9", quelle: "SubagentStop" });
  });

  it("pm-status: Standard eigene Sitzung, --alle alle, --verwerfen-alt schließt Verwaiste ab statt zu löschen", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "oly-pm-"));
    const jetzt = Date.now();
    const start = (id: string, session_id: string, alter: number) =>
      JSON.stringify({ typ: "start", id, t: jetzt - alter, session_id, modell: "sonnet", beschreibung: `Beschr-${id}`, bereich: "x", grund: "" });
    writeFileSync(path.join(dir, "register.jsonl"), [start("eigen", "meine", 60_000), start("fremd", "andere", 60_000), start("uralt", "meine", 8 * 3600_000)].join("\n") + "\n");
    const eigen = lauf(status, [], dir, undefined, { CLAUDE_CODE_SESSION_ID: "meine" }).stdout;
    expect(eigen).toContain("Aktive Agenten: 1/5");
    expect(eigen).toContain("Beschr-eigen");
    expect(eigen).not.toContain("Beschr-fremd");
    expect(eigen).toContain("Verwaist");
    expect(eigen).toContain("Beschr-uralt");
    const alle = lauf(status, ["--alle"], dir, undefined, { CLAUDE_CODE_SESSION_ID: "meine" }).stdout;
    expect(alle).toContain("Aktive Agenten: 2/5");
    expect(alle).toContain("Beschr-fremd");
    lauf(status, ["--verwerfen-alt"], dir, undefined, { CLAUDE_CODE_SESSION_ID: "meine" });
    const nachher = lauf(status, [], dir, undefined, { CLAUDE_CODE_SESSION_ID: "meine" }).stdout;
    expect(nachher).not.toContain("Verwaist");
    expect(readFileSync(path.join(dir, "register.jsonl"), "utf8")).toContain('"id":"uralt","t"');
    expect(readFileSync(path.join(dir, "register.jsonl"), "utf8")).toContain('"quelle":"verwaist"');
  });
});
