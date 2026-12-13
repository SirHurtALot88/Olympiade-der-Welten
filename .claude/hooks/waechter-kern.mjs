// Regel-Wächter (Chris, 08.12.): reine Entscheidungslogik, ohne Dateizugriff und ohne LLM.
// Wird vom PreToolUse-Hook (agent-waechter.mjs), den übrigen Hooks (pm-hook.mjs) und
// scripts/pm-status.mjs benutzt. Alles hier ist deterministisch und mit festem `jetzt` testbar.
//
// Register-Ereignisse (register.jsonl, eine JSON-Zeile je Ereignis):
//   start      { typ, id, t, session_id, modell, beschreibung, bereich, grund, hintergrund }
//   zuordnung  { typ, id, t, agent_id }                      (Start-ID <-> Agent-ID aus PostToolUse/SubagentStop)
//   ende       { typ, id, t, session_id, agent_id, tokens, geschaetzt, quelle }
//   nachtrag   { typ, id, t, tokens: { gesamt }, manuell }    (Tokens von Hand)
//   verworfen  { typ, id, t, grund }                          (Start gilt als nie gewesen, z. B. Testdaten; überlebt den Sync)
// Verstöße (verstoesse.jsonl):
//   verstoss   { typ, id, t, art, text, schluessel, session_id }
//   erledigt   { typ, id, t, was }

export const MAX_AGENTEN = 5;
export const TOT_NACH_MS = 3 * 60 * 60 * 1000; // Einträge ohne Ende, älter als 3 h, gelten als tot
export const LANG_MIN = 120; // Agent länger als 120 min ohne Ende -> Verstoß
export const WARN_STUFEN = [0.15, 0.2];
export const BIBEL_PFAD = "docs/design/spiel-bibel.md";

const KONZEPT_WORTE = [
  "konzept",
  "mockup",
  "disziplin-design",
  "disziplin design",
  "disziplindesign",
  "design-entwurf",
  "designentwurf",
];

// ---------- Hilfen ----------

export function leseJsonl(text) {
  const out = [];
  for (const zeile of String(text || "").split("\n")) {
    const z = zeile.trim();
    if (!z) continue;
    try {
      const o = JSON.parse(z);
      if (o && typeof o === "object") out.push(o);
    } catch {
      /* kaputte Zeile überspringen */
    }
  }
  return out;
}

export function modellName(modell) {
  const m = String(modell || "").trim().toLowerCase();
  if (!m) return "unbekannt";
  if (m.includes("opus")) return "opus";
  if (m.includes("fable")) return "fable";
  if (m.includes("sonnet")) return "sonnet";
  if (m.includes("haiku")) return "haiku";
  return m;
}

export function modellGrund(prompt) {
  const m = /^[ \t]*Modell-Grund:[ \t]*(\S.*)$/im.exec(String(prompt || ""));
  return m ? m[1].trim() : "";
}

// Nur der Wert bis zum ersten Satzende (Punkt + Leerraum bzw. Zeilenende), nicht der Rest der Zeile.
export function kuerzeBereich(text) {
  return String(text || "").split(/\.(?:\s|$)/)[0].trim();
}

export function bereichAus(beschreibung, prompt) {
  const m = /^[ \t]*Bereich:[ \t]*(\S.*)$/im.exec(String(prompt || ""));
  if (m) {
    const wert = kuerzeBereich(m[1]);
    if (wert) return wert;
  }
  const erstes = String(beschreibung || "").trim().split(/[\s:,]+/)[0];
  return erstes || "ohne";
}

function istBugfix(beschreibung) {
  return /bugfix|fix:/i.test(String(beschreibung || ""));
}

export function klingtNachKonzept(beschreibung, prompt) {
  const text = `${beschreibung || ""}\n${prompt || ""}`.toLowerCase();
  return KONZEPT_WORTE.some((w) => text.includes(w));
}

export function tagVon(t) {
  const d = new Date(t);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---------- Agenten aus dem Register falten ----------

export function agentenListe(register) {
  const nachId = new Map();
  const reihenfolge = [];
  for (const e of register) {
    if (e.typ === "start" && e.id) {
      if (!nachId.has(e.id)) reihenfolge.push(e.id);
      nachId.set(e.id, { ...e, bereich: kuerzeBereich(e.bereich) || e.bereich, ende: null, agent_id: null, tokens: null, geschaetzt: false, hatEnde: false });
    }
  }
  for (const e of register) {
    if (e.typ === "verworfen") nachId.delete(e.id);
  }
  // Zuordnung (Start-ID <-> Agent-ID) zuerst einlesen, damit die Prüfung der Enden unten nicht von der Zeilenfolge abhängt.
  const zugeordnet = new Map();
  for (const e of register) if (e.typ === "zuordnung" && e.agent_id && !zugeordnet.has(e.id)) zugeordnet.set(e.id, e.agent_id);
  for (const e of register) {
    const a = nachId.get(e.id);
    if (!a) continue;
    if (e.typ === "zuordnung") a.agent_id = e.agent_id || a.agent_id;
    else if (e.typ === "ende" && !a.hatEnde) {
      // Ein SubagentStop zählt nur, wenn seine agent_id über die Zuordnung zu genau diesem Start gehört.
      if (e.quelle === "SubagentStop" && (!e.agent_id || zugeordnet.get(e.id) !== e.agent_id)) continue;
      a.hatEnde = true;
      a.ende = e.t;
      a.agent_id = e.agent_id || a.agent_id;
      a.geschaetzt = !!e.geschaetzt;
      if (e.tokens) a.tokens = e.tokens;
    } else if (e.typ === "nachtrag" && e.tokens) {
      a.tokens = e.tokens;
      a.manuell = true;
    }
  }
  return reihenfolge.filter((id) => nachId.has(id)).map((id) => nachId.get(id));
}

export function aktiveStarts(register, sessionId, jetzt) {
  return agentenListe(register).filter(
    (a) => !a.hatEnde && (!sessionId || a.session_id === sessionId) && jetzt - a.t < TOT_NACH_MS,
  );
}

// ---------- Entscheidung beim Agent-Start ----------

export function entscheideAgentStart(input, register, jetzt) {
  const ti = (input && input.tool_input) || {};
  const sessionId = (input && input.session_id) || "unbekannt";
  const beschreibung = String(ti.description || "");
  const prompt = String(ti.prompt || "");
  const modell = modellName(ti.model);
  const grund = modellGrund(prompt);
  const aktiv = aktiveStarts(register, sessionId, jetzt);

  const gruende = [];
  if (aktiv.length >= MAX_AGENTEN) {
    const liste = aktiv.map((a) => `${a.beschreibung || a.id} (${a.modell})`).join("; ");
    gruende.push(
      `Regel (Chris, 08.12.): höchstens ${MAX_AGENTEN} Agenten gleichzeitig. In dieser Sitzung laufen schon ${aktiv.length}: ${liste}. ` +
        `Erst fertige Agenten beenden/stoppen oder abwarten, dann neu starten.`,
    );
  }
  if ((modell === "opus" || modell === "fable") && !grund) {
    gruende.push(
      `Regel (Chris, 08.12.): Umsetzung macht immer Sonnet. Opus nur für unabhängige Reviews, Wertungsänderungen und heikle Arena-Engine-Eingriffe, ` +
        `Fable nur für Konzepte und Mockups. Für ${modell} im Prompt eine Zeile "Modell-Grund: <warum>" ergänzen, sonst model: "sonnet" setzen.`,
    );
  }
  const konzeptig = modell === "fable" || klingtNachKonzept(beschreibung, prompt);
  if (konzeptig && !istBugfix(beschreibung) && !prompt.includes("spiel-bibel.md")) {
    gruende.push(
      `Vision-Wächter: Konzept-, Mockup- oder Disziplin-Design-Aufträge müssen auf ${BIBEL_PFAD} verweisen (Prompt: "Lies zuerst ${BIBEL_PFAD}"). ` +
        `Ausnahme: Beschreibung mit "Bugfix" oder "Fix:".`,
    );
  }

  if (gruende.length) {
    return { entscheidung: "deny", grund: gruende.join(" | "), hinweis: "", eintrag: null };
  }

  const eintrag = {
    typ: "start",
    id: (input && input.tool_use_id) || `a-${jetzt.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    t: jetzt,
    session_id: sessionId,
    modell,
    beschreibung,
    bereich: bereichAus(beschreibung, prompt),
    grund,
    hintergrund: !!ti.run_in_background,
  };
  const hinweis =
    modell === "unbekannt" ? "Regel-Wächter: kein model angegeben. Sonnet empfohlen, bitte model: sonnet setzen (Umsetzung = Sonnet)." : "";
  return { entscheidung: "allow", grund: "", hinweis, eintrag };
}

// Rohe stdin-Zeichenkette -> Entscheidung; jeder Fehler wird zu "erlauben" plus Warnung (fail-open).
export function entscheideRoh(raw, register, jetzt) {
  try {
    const input = JSON.parse(raw);
    if (!input || typeof input !== "object") throw new Error("Eingabe ist kein Objekt");
    return { warnung: "", ...entscheideAgentStart(input, register, jetzt) };
  } catch (e) {
    return {
      entscheidung: "allow",
      grund: "",
      hinweis: "",
      eintrag: null,
      warnung: `Regel-Wächter fail-open: ${e && e.message ? e.message : e}`,
    };
  }
}

export function ausgabeFuerEntscheidung(e) {
  if (e.entscheidung === "deny") {
    return {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: e.grund,
      },
    };
  }
  const out = {};
  if (e.warnung) out.systemMessage = `[regel-waechter] ${e.warnung}`;
  if (e.hinweis) out.hookSpecificOutput = { hookEventName: "PreToolUse", additionalContext: e.hinweis };
  return Object.keys(out).length ? out : null;
}

// ---------- Messlauf in der Konzeptphase ----------

const MESS_MUSTER = ["miss-alle-disziplinen", "messe-arena-einfluss", "miss-spieldauer", "pruefe-rangtreue"];

export function pruefeBashBefehl(befehl, config, jetzt, sessionId) {
  if (!config || config.phase !== "konzept") return null;
  const b = String(befehl || "");
  const treffer = MESS_MUSTER.find((m) => b.includes(m));
  if (!treffer) return null;
  return {
    typ: "verstoss",
    art: "messlauf-in-konzeptphase",
    text: `Messlauf in der Konzeptphase: ${treffer} (Befehl: ${b.slice(0, 120)}). Regel 08.12./09.12.: Konzepte zuerst, Balancing einmal am Ende.`,
    schluessel: `messlauf-${tagVon(jetzt)}-${treffer}`,
    t: jetzt,
    session_id: sessionId || "unbekannt",
  };
}

// ---------- Verstöße ----------

export function offeneVerstoesse(verstoesse) {
  const erledigt = new Set(verstoesse.filter((v) => v.typ === "erledigt").map((v) => v.id));
  return verstoesse.filter((v) => v.typ === "verstoss" && !erledigt.has(v.id));
}

export function neuerVerstoss(verstoesse, v, jetzt) {
  // Einmal je Schlüssel (Tageswarnung je Stufe und Tag, lange Agenten je Agent usw.).
  if (v.schluessel && verstoesse.some((x) => x.typ === "verstoss" && x.schluessel === v.schluessel)) return null;
  return { id: `v-${jetzt.toString(36)}-${Math.random().toString(36).slice(2, 5)}`, ...v, typ: "verstoss", t: v.t ?? jetzt };
}

export function kontextFuerVerstoesse(verstoesse, maxZeilen = 10) {
  const offen = offeneVerstoesse(verstoesse);
  if (!offen.length) return "";
  const zeilen = ["[regel-waechter] Offene Verstöße (PM greift ein, dann abhaken: node scripts/pm-status.mjs --erledigt <id> \"was getan\"):"];
  for (const v of offen.slice(0, maxZeilen - 2)) zeilen.push(`- ${v.id} [${v.art}] ${v.text}`);
  if (offen.length > maxZeilen - 2) zeilen.push(`- ... und ${offen.length - (maxZeilen - 2)} weitere (pm-status zeigt alle)`);
  return zeilen.join("\n");
}

// Automatische Verstöße aus dem Register: Agent > 120 min ohne Ende, Opus ohne Grund.
export function autoVerstoesse(register, verstoesse, jetzt) {
  const neu = [];
  for (const a of agentenListe(register)) {
    if (!a.hatEnde && jetzt - a.t > LANG_MIN * 60 * 1000 && jetzt - a.t < TOT_NACH_MS * 8) {
      const v = neuerVerstoss(verstoesse.concat(neu), {
        art: "agent-zu-lang",
        text: `Agent "${a.beschreibung || a.id}" (${a.modell}) läuft seit ${Math.round((jetzt - a.t) / 60000)} min ohne Ende (Grenze ${LANG_MIN} min). Stoppen oder prüfen.`,
        schluessel: `lang-${a.id}`,
        session_id: a.session_id,
      }, jetzt);
      if (v) neu.push(v);
    }
    if ((a.modell === "opus" || a.modell === "fable") && !a.grund) {
      const v = neuerVerstoss(verstoesse.concat(neu), {
        art: "opus-ohne-grund",
        text: `${a.modell}-Agent "${a.beschreibung || a.id}" ohne "Modell-Grund" gestartet.`,
        schluessel: `ohne-grund-${a.id}`,
        session_id: a.session_id,
      }, jetzt);
      if (v) neu.push(v);
    }
  }
  return neu;
}

// ---------- Tokens ----------

export function leereTokens() {
  return { input: 0, output: 0, cache_read: 0, cache_creation: 0, gesamt: 0 };
}

// Summe der usage-Felder aller Assistant-Nachrichten im Transcript (JSONL). Doppelte Nachrichten-IDs zählen einmal.
// gesamt = input + output + cache_creation (kontingentrelevant); cache_read steht getrennt.
export function summiereTokens(transcriptText) {
  const sum = leereTokens();
  const gesehen = new Set();
  let treffer = 0;
  for (const z of leseJsonl(transcriptText)) {
    const msg = z.message || z;
    const u = msg && msg.usage;
    if (!u || (z.type && z.type !== "assistant")) continue;
    const key = msg.id || z.uuid;
    if (key) {
      if (gesehen.has(key)) continue;
      gesehen.add(key);
    }
    treffer++;
    sum.input += u.input_tokens || 0;
    sum.output += u.output_tokens || 0;
    sum.cache_read += u.cache_read_input_tokens || 0;
    sum.cache_creation += u.cache_creation_input_tokens || 0;
  }
  sum.gesamt = sum.input + sum.output + sum.cache_creation;
  return treffer ? sum : null;
}

export function tokensAusToolResponse(tr) {
  if (!tr || typeof tr !== "object") return null;
  const u = tr.usage;
  if (u && typeof u === "object") {
    const t = leereTokens();
    t.input = u.input_tokens || 0;
    t.output = u.output_tokens || 0;
    t.cache_read = u.cache_read_input_tokens || 0;
    t.cache_creation = u.cache_creation_input_tokens || 0;
    t.gesamt = t.input + t.output + t.cache_creation;
    if (t.gesamt > 0) return t;
  }
  if (typeof tr.totalTokens === "number") return { ...leereTokens(), gesamt: tr.totalTokens };
  return null;
}

// Ende dem Start zuordnen: nur über die Agent-ID (Zuordnung) oder die tool_use_id. Kein Fallback auf "ältesten offenen Start":
// fremde Agenten (z. B. Unter-Agenten) lösen sonst fälschlich Enden unserer Starts aus. Unbekannt -> { start: null }.
export function ordneEndeZu(register, { agentId, toolUseId }) {
  const liste = agentenListe(register);
  let treffer = null;
  if (agentId) treffer = liste.find((a) => a.agent_id === agentId) || null;
  if (!treffer && toolUseId) treffer = liste.find((a) => a.id === toolUseId) || null;
  return { start: treffer, geschaetzt: false };
}

// SubagentStop kommt auch, wenn der Agent nur auf eigene Hintergrundarbeit wartet: dann ist er nicht fertig.
export function hatLaufendeHintergrundarbeit(input) {
  const b = input && input.background_tasks;
  if (Array.isArray(b)) return b.length > 0;
  if (b && typeof b === "object") return Object.keys(b).length > 0;
  return false;
}

// ---------- Auswertung ----------

export function tokensHeute(register, jetzt) {
  const heute = tagVon(jetzt);
  return agentenListe(register)
    .filter((a) => a.tokens && tagVon(a.ende || a.t) === heute)
    .reduce((s, a) => s + (a.tokens.gesamt || 0), 0);
}

export function warnstufe(tokens, kontingent) {
  if (!kontingent || kontingent <= 0) return 0;
  const anteil = tokens / kontingent;
  let stufe = 0;
  for (const s of WARN_STUFEN) if (anteil >= s) stufe = s;
  return stufe;
}

export function tageswarnungsVerstoss(register, verstoesse, config, jetzt) {
  const stufe = warnstufe(tokensHeute(register, jetzt), config && config.tageskontingent_tokens);
  if (!stufe) return null;
  const pct = Math.round(stufe * 100);
  const anteil = Math.round((tokensHeute(register, jetzt) / config.tageskontingent_tokens) * 100);
  return neuerVerstoss(verstoesse, {
    art: "tageskontingent",
    text: `Tagesverbrauch bei ${anteil} % des Kontingents (Warnstufe ${pct} %). Weniger Agenten, kürzere Messläufe.`,
    schluessel: `tageswarnung-${pct}-${tagVon(jetzt)}`,
    session_id: "alle",
  }, jetzt);
}

export function bericht(register, verstoesse, config, jetzt, sessionId) {
  const alle = agentenListe(register);
  const aktiv = alle.filter((a) => !a.hatEnde && jetzt - a.t < TOT_NACH_MS && (!sessionId || a.session_id === sessionId));
  const heute = tagVon(jetzt);
  const wocheAb = jetzt - 7 * 24 * 3600 * 1000;
  const hoechstTag = {};
  const summe = (liste) => liste.reduce((s, a) => s + ((a.tokens && a.tokens.gesamt) || 0), 0);
  const heuteListe = alle.filter((a) => tagVon(a.t) === heute);
  const wocheListe = alle.filter((a) => a.t >= wocheAb);
  const jeBereich = (liste) => {
    const m = {};
    for (const a of liste) m[a.bereich || "ohne"] = (m[a.bereich || "ohne"] || 0) + ((a.tokens && a.tokens.gesamt) || 0);
    return m;
  };
  void hoechstTag;
  const kontingent = (config && config.tageskontingent_tokens) || 0;
  const th = summe(heuteListe);
  return {
    aktiv,
    heuteListe,
    wocheListe,
    opusFableHeute: heuteListe.filter((a) => a.modell === "opus" || a.modell === "fable"),
    tokensHeute: th,
    tokensWoche: summe(wocheListe),
    bereichHeute: jeBereich(heuteListe),
    bereichWoche: jeBereich(wocheListe),
    kontingent,
    anteilHeute: kontingent ? th / kontingent : null,
    stufe: warnstufe(th, kontingent),
    offen: offeneVerstoesse(verstoesse),
  };
}

// ---------- Zusammenführen (Sync mit Branch pm-waechter) ----------

export function mergeJsonlText(a, b) {
  const gesehen = new Set();
  const zeilen = [];
  for (const text of [a, b]) {
    for (const z of String(text || "").split("\n")) {
      const t = z.trim();
      if (!t || gesehen.has(t)) continue;
      try {
        JSON.parse(t);
      } catch {
        continue;
      }
      gesehen.add(t);
      zeilen.push(t);
    }
  }
  zeilen.sort((x, y) => (JSON.parse(x).t || 0) - (JSON.parse(y).t || 0));
  return zeilen.length ? zeilen.join("\n") + "\n" : "";
}

// Abschnitt "Kern" aus der Spielbibel (## ...Kern... bis zur nächsten ##-Überschrift).
export function bibelKern(text) {
  const zeilen = String(text || "").split("\n");
  const start = zeilen.findIndex((z) => /^##\s+.*\bKern\b/i.test(z));
  if (start < 0) return "";
  let ende = zeilen.length;
  for (let i = start + 1; i < zeilen.length; i++) {
    if (/^##\s/.test(zeilen[i])) {
      ende = i;
      break;
    }
  }
  return zeilen.slice(start, ende).join("\n").trim();
}
