/* eslint-disable no-console */
/**
 * LERNMASS HANDEL (Chris 22.12.): Claude als Lehrer für Verträge, Käufe, Angebote und das Ausland. Gleicher Spielstand, gleiche Lage: Claude entscheidet, daneben steht,
 * was unser Code in derselben Lage tut. Die API ist nur Lehrer, im Spiel läuft nichts davon mit. An die API gehen nur Spieldaten.
 *
 * Fälle je Liga-Team:
 *   V  Verträge : alle auslaufenden Verträge -> verlängern (Laufzeit, Höchstgehalt), verkaufen, auslaufen lassen. Code: `bewerteVertraegeFuerKi`.
 *   K  Kaufen   : Spieler anderer Teams, aus dem Ausland und aus dem freien Pool -> Eröffnung und Höchstpreis. Code: Kaufnutzen und Zahlungsbereitschaft (`kbZahlungsbereitschaft`).
 *   A  Angebote : Angebote anderer Teams und von Auslandsklubs auf eigene Spieler -> annehmen, gegenfordern, ablehnen. Code: `verhandlungsUrteil` bzw. `kiAntwortAufAngebot`.
 * Fall je Auslandsklub:
 *   F  Bieten   : auf wen aus unserer Liga, wie viel. Code: `pruefeKaufMitSicht` und `auslandsPreisFuerSpieler`.
 *
 * Aufruf (immer auf einer KOPIE des Spielstands; das Skript kopiert selbst und schreibt nichts in die Quelle):
 *   OLY_LIGA_FORMAT=40 OLY_CLAUDE_KEY=... npx tsx scripts/lernmass-handel-claude.ts <stand.sqlite> --aus <ordner> [--save <id>]
 *     [--teams C-S,D-P | --teams-anzahl 4] [--klubs-anzahl 4] [--deckel-usd 1] [--trocken]
 *   OLY_LIGA_FORMAT=40 npx tsx scripts/lernmass-handel-claude.ts --bericht <ordner>/ergebnis.json
 *
 * KOSTEN: fester Gesamtdeckel `DECKEL_GESAMT_USD` über ALLE Läufe (Kassenbuch `--kassenbuch`, Vorgabe im Projektordner), dazu `--deckel-usd` je Lauf.
 * Vor jedem Aufruf wird der schlimmste Fall zurückgelegt; passt er nicht mehr unter beide Deckel, wird nicht gefragt. Gezählt wird aus `usage` der API-Antwort;
 * geht eine Antwort verloren, zählt der schlimmste Fall.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** Chris 22.12.: höchstens 10 $ für alles zusammen (Probe und großer Durchgang). Nicht erhöhen ohne sein Ja. */
const DECKEL_GESAMT_USD = 10;
const MODELL = process.env.OLY_HANDEL_CLAUDE_MODELL || "claude-opus-5-6";
/** $ je Token (Eingabe, Ausgabe); unbekannte Modelle werden wie das teuerste hier gerechnet. */
const PREISE: Record<string, [number, number]> = { "claude-opus-5-6": [4e-6, 20e-6], "claude-sonnet-5-6": [2e-6, 10e-6], "claude-haiku-5-5": [0.5e-6, 2.5e-6] };
const [PREIS_EIN, PREIS_AUS] = PREISE[MODELL] ?? [8e-6, 40e-6];
const MAX_AUSGABE = 6000;

const argv = process.argv.slice(2);
const opt = (n: string) => {
  const i = argv.indexOf(`--${n}`);
  return i >= 0 ? (argv[i + 1] ?? "") : null;
};
const hat = (n: string) => argv.includes(`--${n}`);
const quelle = argv[0] && !argv[0].startsWith("--") ? argv[0] : null;

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
type Json = Record<string, any>;

// ---------------------------------------------------------------------------------------------------------------------------------
// Kassenbuch und API
// ---------------------------------------------------------------------------------------------------------------------------------

const KASSENBUCH = opt("kassenbuch") ?? "/mnt/project-files/claude-lehrer/kassenbuch.json";
const DECKEL_LAUF = Math.min(DECKEL_GESAMT_USD, Number(opt("deckel-usd") ?? "1"));
const lauf = { usd: 0, ein: 0, aus: 0, aufrufe: 0, fehler: 0, ausgelassen: 0, offen: 0 };

function buchStand(): { usd: number; eintraege: Json[] } {
  if (!fs.existsSync(KASSENBUCH)) return { usd: 0, eintraege: [] };
  // Ein unlesbares Kassenbuch ist ein Abbruch, kein Neuanfang: sonst wäre der Gesamtdeckel weg.
  return JSON.parse(fs.readFileSync(KASSENBUCH, "utf8"));
}

function buche(usd: number, art: string) {
  const b = buchStand();
  b.usd = Math.round((b.usd + usd) * 1e6) / 1e6;
  b.eintraege.push({ zeit: new Date().toISOString(), modell: MODELL, art, usd: Math.round(usd * 1e4) / 1e4 });
  fs.mkdirSync(path.dirname(KASSENBUCH), { recursive: true });
  fs.writeFileSync(KASSENBUCH, JSON.stringify(b, null, 1));
}

async function frageClaude(art: string, system: string, user: string, schema: Json): Promise<{ ok: true; json: Json } | { ok: false; meldung: string }> {
  const key = process.env.OLY_CLAUDE_KEY || process.env.ANTHROPIC_API_KEY;
  if (!key) return { ok: false, meldung: "kein Schlüssel (OLY_CLAUDE_KEY)" };
  // Schlimmster Fall: etwa 2,5 Zeichen je Token in der Eingabe, volle Ausgabe.
  const reserve = ((system.length + user.length) / 2.5) * PREIS_EIN + MAX_AUSGABE * PREIS_AUS;
  for (let versuch = 0; versuch < 3; versuch += 1) {
    if (lauf.usd + lauf.offen + reserve > DECKEL_LAUF || buchStand().usd + lauf.offen + reserve > DECKEL_GESAMT_USD) {
      lauf.ausgelassen += 1;
      return { ok: false, meldung: "Kostendeckel: nicht gefragt" };
    }
    lauf.offen += reserve;
    let status = 0;
    try {
      const antwort = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-beta": "server-side-fallback-2026-07-01" },
        body: JSON.stringify({
          model: MODELL,
          max_tokens: MAX_AUSGABE,
          fallbacks: "default",
          output_config: { effort: "low", format: { type: "json_schema", schema } },
          system,
          messages: [{ role: "user", content: user }],
        }),
        signal: AbortSignal.timeout(240_000),
      });
      status = antwort.status;
      const roh = await antwort.text();
      lauf.offen -= reserve;
      if (!antwort.ok) {
        // Abgelehnte Aufrufe kosten nichts.
        if (status === 429 || status >= 500) {
          await new Promise((r) => setTimeout(r, 3000 * (versuch + 1)));
          continue;
        }
        lauf.fehler += 1;
        return { ok: false, meldung: `HTTP ${status} ${roh.slice(0, 300)}` };
      }
      const j = JSON.parse(roh);
      const ein = (j.usage?.input_tokens ?? 0) + (j.usage?.cache_creation_input_tokens ?? 0) * 1.25 + (j.usage?.cache_read_input_tokens ?? 0) * 0.1;
      const aus = j.usage?.output_tokens ?? 0;
      const usd = ein * PREIS_EIN + aus * PREIS_AUS;
      lauf.aufrufe += 1;
      lauf.ein += ein;
      lauf.aus += aus;
      lauf.usd += usd;
      buche(usd, art);
      if (j.stop_reason !== "end_turn") {
        lauf.fehler += 1;
        return { ok: false, meldung: `stop_reason ${j.stop_reason}` };
      }
      const text = (j.content ?? []).filter((b: Json) => b.type === "text").map((b: Json) => b.text).join("");
      return { ok: true, json: JSON.parse(text) };
    } catch (fehler) {
      // Antwort verloren oder unlesbar: war die Anfrage draußen, zählt der schlimmste Fall.
      if (status === 0) {
        lauf.offen -= reserve;
        lauf.usd += reserve;
        buche(reserve, `${art} (ohne Antwort, geschätzt)`);
      }
      lauf.fehler += 1;
      return { ok: false, meldung: fehler instanceof Error ? fehler.message : String(fehler) };
    }
  }
  lauf.fehler += 1;
  return { ok: false, meldung: "drei Versuche erfolglos" };
}

async function parallel<T>(aufgaben: Array<() => Promise<T>>, breite = 3): Promise<T[]> {
  const ergebnis: T[] = new Array(aufgaben.length);
  let naechste = 0;
  await Promise.all(
    Array.from({ length: Math.min(breite, aufgaben.length) }, async () => {
      while (naechste < aufgaben.length) {
        const i = naechste++;
        ergebnis[i] = await aufgaben[i]!();
      }
    }),
  );
  return ergebnis;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Auftragstexte und Antwortformen
// ---------------------------------------------------------------------------------------------------------------------------------

const PRAEMISSEN = [
  "Die „Olympiade der Welten“ ist ein Management-Spiel: eine Fantasy-Sportliga (2 Ligen zu 20 Teams, 20 Disziplinen, 20 Spieltage je Saison) und vier Auslands-Kontinente mit je 40 Klubs.",
  "WOHIN DAS SPIEL WILL (Vorgaben des Spielmachers):",
  "1. Die Kader besser zu machen ist der Kern. Klubs handeln, sie warten nicht ab. Keine Zaghaftigkeit, aber auch kein Harakiri.",
  "2. Auslandsklubs sind dafür da, unseren Teams Spieler abzuwerben: sie bieten offensiv.",
  "3. Die Wirtschaft ist in sich geschlossen (kein Geld aus dem Nichts) und muss mindestens 20 Saisons gut laufen: kein Klub darf sich ruinieren, keiner soll Geld horten.",
  "4. Jedes Team spielt nach seiner Identität und Geschichte; Stärke und Bedarf kommen zuerst, die Story gleich danach.",
  "Preise sind in C (Spielwährung, MW = Marktwert). Gehälter gelten je Saison. Transfers gibt es nur in zwei Fenstern (Saisonmitte, Saisonwechsel).",
  "Antworte knapp. Im Feld „lehren“ nennst du höchstens zwei allgemeine Regeln, die du hier angewandt hast und die eine Spiel-KI ohne dich befolgen könnte (mit Zahlen, wo möglich, z. B. „Ersatzbank-Spieler ab 1,1×MW abgeben“).",
].join("\n");

const SYSTEM_TEAM = `${PRAEMISSEN}\nDu bist der Manager eines Liga-Teams. Du weißt nur, was ein menschlicher Manager dieses Teams wüsste: der eigene Kader steht exakt da, bei fremden Spielern stehen Disziplinwerte als Bereiche, solange sie nicht gescoutet sind. Rate nicht.`;
const SYSTEM_KLUB = `${PRAEMISSEN}\nDu bist der Manager eines Auslandsklubs. Du willst deinen Kader verstärken und holst dafür Spieler aus der Liga der Olympiade. Gib nur Geld aus, das du hast, und halte dein Gehalt dauerhaft unter deinen Einnahmen.`;

const obj = (properties: Json) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const liste = (items: Json) => ({ type: "array", items });
const text = { type: "string" };
const zahl = { type: "number" };
const lehren = liste(text);

const SCHEMA_V = obj({
  vertraege: liste(obj({ playerId: text, entscheidung: { type: "string", enum: ["verlaengern", "verkaufen", "auslaufen"] }, laufzeit: { type: "integer" }, gehaltMax: zahl, warum: text })),
  lehren,
});
const SCHEMA_K = obj({ gebote: liste(obj({ playerId: text, eroeffnung: zahl, hoechstpreis: zahl, warum: text })), lehren });
const SCHEMA_A = obj({ antworten: liste(obj({ nr: { type: "integer" }, antwort: { type: "string", enum: ["annehmen", "gegenfordern", "ablehnen"] }, gegenBetrag: zahl })), warum: text, lehren });
const SCHEMA_F = obj({ gebote: liste(obj({ playerId: text, betrag: zahl, hoechstpreis: zahl, warum: text })), lehren });

// ---------------------------------------------------------------------------------------------------------------------------------
// Lauf
// ---------------------------------------------------------------------------------------------------------------------------------

async function main() {
  const berichtPfad = opt("bericht");
  if (berichtPfad) return schreibeBericht(JSON.parse(fs.readFileSync(berichtPfad, "utf8")), path.dirname(berichtPfad));
  const ordner = opt("aus");
  if (!quelle || !ordner) {
    console.error("Aufruf: siehe Kopf der Datei");
    process.exit(1);
  }
  const kopie = path.join(os.tmpdir(), `lmh-${process.pid}.sqlite`);
  fs.copyFileSync(quelle, kopie);
  for (const x of ["-wal", "-shm"]) if (fs.existsSync(quelle + x)) fs.copyFileSync(quelle + x, kopie + x);
  process.env.OLY_APP_SQLITE_PATH = kopie;
  process.env.OLY_AUTO_EXPORT_SAVES = "0";
  process.env.OLY_AUTO_EXPORT_PUSH = "0";

  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const persistence = createPersistenceService();
  const saveId = opt("save") ?? persistence.listSaves().at(-1)!.saveId;
  const save = persistence.getSaveById(saveId)!;
  const gs = save.gameState as any;

  const auftrag = await import("@/lib/draft/claude-auftrag");
  const { buildOrganicDraftFrame } = await import("@/lib/ai/organic-squad/draft-adapter");
  const { buildStepTeamState, createOrganicPlanStepState } = await import("@/lib/ai/organic-squad/draft-builder");
  const { buyUtility, stopUtility } = await import("@/lib/ai/organic-squad/utility");
  const { kbZahlungsbereitschaft } = await import("@/lib/ai/kaeufer-gebot-kern");
  const { baueKiSichtKontext, kiSichtAufSpieler } = await import("@/lib/ai/ki-nebel");
  const { verkaeuferPreis } = await import("@/lib/market/angebot-preis");
  const { verhandlungsKontext, verhandlungsUrteil } = await import("@/lib/market/angebot-verhandlung");
  const { neuerKvCache } = await import("@/lib/ai/kaeufer-verfuegbarkeit");
  const { bewerteVertraegeFuerKi } = await import("@/lib/contracts/contract-renewal-service");
  const { festeEinnahmenFuer } = await import("@/lib/finance/gehalt-nach-einnahmen");
  const { marktwertFuer } = await import("@/lib/marktwert/marktwert-spielstand");
  const { auslandsPlanEinnahmen, kiAntwortAufAngebot } = await import("@/lib/schatten/auslands-angebote");
  const { bereiteKaeufer, pruefeKaufMitSicht } = await import("@/lib/schatten/auslands-kern");
  const { auslandsPreisFuerSpieler, lueckenNutzen } = await import("@/lib/schatten/auslands-preis");
  const { einnahmenVon, kaderMaxVon } = await import("@/lib/schatten/schatten-kern");
  const { SCHATTEN_STAMM, unserBestes6Von } = await import("@/lib/schatten/schatten-spielstand");
  const { schattenProfil } = await import("@/lib/schatten/schatten-profil");
  const { mitLohnKlassen } = await import("@/lib/schatten/schatten-lohn");
  const { schattenBremseFuer } = await import("@/lib/resolve/schatten-bremse");
  const { vkWegAktivFuer } = await import("@/lib/resolve/vk-weg");

  const kvCache = neuerKvCache(gs);
  const spielerById = new Map<string, any>(gs.players.map((p: any) => [p.id, p]));
  const teamName = new Map<string, string>(gs.teams.map((t: any) => [t.teamId, t.name]));
  const disziplinName = new Map<string, string>((gs.disciplines ?? []).map((d: any) => [d.id, d.name]));
  const eintragJeSpieler = new Map<string, any>(gs.rosters.map((r: any) => [r.playerId, r]));
  const mwVon = (id: string): number => marktwertFuer(gs, spielerById.get(id)) ?? 0;
  const welt = gs.schattenWelt;
  const stammVon = new Map<string, any>(SCHATTEN_STAMM.map((s: any) => [s.id, s]));
  const klubJeSpieler = new Map<string, any>();
  for (const k of welt?.teams ?? []) for (const v of k.spieler) klubJeSpieler.set(v.p, { klub: k, gehalt: v.g, ende: v.e });
  const bezug = welt ? unserBestes6Von(gs) : 0;
  const bremse = schattenBremseFuer(gs);
  const lage = `Stand: Saison ${String(gs.season.id).replace(/\D/g, "")}, Spieltag ${gs.season.currentMatchday} von 20.`;

  const staerken = (werte: Record<string, number>, stufe: number, n: number) =>
    Object.entries(werte ?? {})
      .filter(([, w]) => typeof w === "number")
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([id, w]) => `${disziplinName.get(id) ?? id} ${auftrag.wertAlsBereich(w, stufe)}`)
      .join(", ");
  const kurz = (s: any) => `${s.className}, ${s.race}`;
  const kaderVon = (teamId: string): any[] => gs.rosters.filter((r: any) => r.teamId === teamId).map((r: any) => spielerById.get(r.playerId)).filter(Boolean);
  const gehaltSumme = (teamId: string): number => gs.rosters.filter((r: any) => r.teamId === teamId).reduce((a: number, r: any) => a + (r.salary ?? 0), 0);

  // ---- Auswahl --------------------------------------------------------------------------------------------------------------
  const kiTeams = gs.teams.filter((t: any) => !t.humanControlled);
  const nachKasse = [...kiTeams].sort((a: any, b: any) => b.cash - a.cash || (a.teamId < b.teamId ? -1 : 1));
  const spreizung = (arr: any[], n: number) => (n >= arr.length ? arr : Array.from({ length: n }, (_, i) => arr[Math.round((i * (arr.length - 1)) / Math.max(1, n - 1))]));
  const teamIds: string[] = opt("teams")?.split(",").filter(Boolean) ?? (() => {
    const n = Number(opt("teams-anzahl") ?? "4");
    const story = ["D-P", "C-S", "S-S", "H-T", "P-S"].filter((id) => kiTeams.some((t: any) => t.teamId === id)).slice(0, Math.floor(n / 2));
    const rest = spreizung(nachKasse.filter((t: any) => !story.includes(t.teamId)), n - story.length).map((t: any) => t.teamId);
    return [...story, ...rest];
  })();
  const klubAnzahl = Number(opt("klubs-anzahl") ?? "4");
  const klubs: any[] = [];
  if (welt) {
    // Reihum je Kontinent, darin abwechselnd reich, mittel, arm.
    const jeK = ["AUR", "SOL", "BRU", "VES"].map((k) => {
      const alle = welt.teams.filter((t: any) => t.k === k).sort((a: any, b: any) => b.kasse - a.kasse || (a.id < b.id ? -1 : 1));
      return spreizung(alle, Math.ceil(klubAnzahl / 4) + 1);
    });
    for (let i = 0; klubs.length < klubAnzahl && i < 50; i += 1) for (const gruppe of jeK) if (gruppe[i] && klubs.length < klubAnzahl) klubs.push(gruppe[i]);
  }

  const jobs: Array<{ art: string; wer: string; system: string; user: string; schema: Json; code: Json }> = [];

  for (const teamId of teamIds) {
    const team = gs.teams.find((t: any) => t.teamId === teamId);
    if (!team) continue;
    const g = auftrag.teamGeschichte(gs, teamId);
    const kontext = baueKiSichtKontext(gs, teamId);
    const kader = kaderVon(teamId);
    const eigene = new Set(kader.map((s) => s.id));
    const frame = buildOrganicDraftFrame({ gameState: gs, team, identity: gs.teamIdentities.find((i: any) => i.teamId === teamId), startingSquad: kader, candidates: gs.players.filter((p: any) => !eigene.has(p.id)), draftSeed: null });
    const teamBlock = auftrag.baueTeamBlock(gs, teamId, { optTarget: frame.optTarget, ruecklage: frame.ruecklage }, g);
    const geld = `Geld: Kasse ${r1(team.cash)} C | Gehälter jetzt ${r1(gehaltSumme(teamId))} C je Saison | feste Einnahmen etwa ${r1(festeEinnahmenFuer(gs, teamId))} C je Saison (dazu unsichere Einnahmen aus Zuschauern, Marketing, Medaillen).`;
    const kaderZeilen = [...kader]
      .sort((a, b) => mwVon(b.id) - mwVon(a.id))
      .map((s) => {
        const e = eintragJeSpieler.get(s.id);
        return `[${s.id}] ${s.name} | ${kurz(s)} | MW ${r1(mwVon(s.id))} | Gehalt ${r2(e?.salary ?? 0)} | Vertrag noch ${e?.contractLength ?? "?"} Saison(en) | ${staerken(s.disciplineRatings, 5, 4)}`;
      });
    const kopf = `${lage}\n${teamBlock}\n${geld}\n\nDein Kader (${kader.length} Spieler):\n${kaderZeilen.join("\n")}`;

    // ---- V: Verträge ----
    const auslaufend = gs.rosters.filter((r: any) => r.teamId === teamId && r.contractLength <= 1);
    if (auslaufend.length) {
      const zeilen = bewerteVertraegeFuerKi(save, auslaufend);
      const code = zeilen.map((z) => ({ playerId: z.playerId, aktion: z.recommendedAction, kann: z.canRenewEffective, laufzeit: z.recommendedLength, gehalt: z.renewalSalaryPreview, grund: z.renewalBlockReason, mw: r1(mwVon(z.playerId)), alt: r2(z.currentSalary) }));
      jobs.push({
        art: "V",
        wer: teamId,
        system: SYSTEM_TEAM,
        schema: SCHEMA_V,
        code: { vertraege: code },
        user: `${kopf}\n\nAUFGABE VERTRÄGE: Diese Verträge laufen mit der Saison aus. Läuft einer aus, geht der Spieler und bringt kein Geld. Entscheide für JEDEN: „verlaengern“ (Laufzeit 1 bis 5 Saisons, „gehaltMax“ = höchstes Gehalt je Saison, das du zahlst), „verkaufen“ (im nächsten Fenster, „gehaltMax“ 0, „laufzeit“ 0) oder „auslaufen“ (beides 0).\n${zeilen
          .map((z) => `[${z.playerId}] ${z.playerName} | jetzt ${r2(z.currentSalary)} | verlangt ${z.renewalSalaryPreview == null ? "unbekannt" : r2(z.renewalSalaryPreview)} je Saison | Stimmung ${z.morale?.visibleMood ?? "?"}${z.morale?.contractLengthLimit ? `, will höchstens ${z.morale.contractLengthLimit} Saisons` : ""}`)
          .join("\n")}`,
      });
    }

    // ---- K: Kaufen ----
    const planInput = frame.planInput;
    const zustand = buildStepTeamState(planInput, createOrganicPlanStepState(planInput));
    const stopp = stopUtility(zustand);
    const frei = Math.max(0, planInput.economy.cash - (planInput.economy.cashBuffer ?? 0));
    // Reihenfolge = Kaufnutzen ohne Preis (nur 5 % MW), wie Merkliste und Gebote. Nur was die Kasse grundsätzlich hergibt (bis 1,5 × Kasse, damit Ratenkäufe und Stars sichtbar bleiben).
    const bewertet = planInput.candidates
      .filter((k: any) => !eigene.has(k.playerId) && k.marketValue > 0 && k.marketValue <= Math.max(10, team.cash * 1.5))
      .map((k: any) => ({ k, nutzen: buyUtility({ ...k, preisAbloese: 0.05 * k.marketValue }, zustand) - stopp }))
      .sort((a: any, b: any) => b.nutzen - a.nutzen || (a.k.playerId < b.k.playerId ? -1 : 1));
    const anderer = (id: string) => eintragJeSpieler.get(id)?.teamId ?? null;
    const gewaehlt = [
      ...bewertet.filter((x: any) => anderer(x.k.playerId) != null).slice(0, 8),
      ...bewertet.filter((x: any) => klubJeSpieler.has(x.k.playerId)).slice(0, 4),
      ...bewertet.filter((x: any) => anderer(x.k.playerId) == null && !klubJeSpieler.has(x.k.playerId)).slice(0, 4),
    ];
    const kaufCode: Json[] = [];
    const kaufZeilen = gewaehlt.map((x: any) => {
      const id = x.k.playerId as string;
      const s = spielerById.get(id);
      const mw = mwVon(id);
      const sicht = kontext ? kiSichtAufSpieler(kontext, s, null) : { disciplineRatings: s.disciplineRatings, stufe: 5 };
      let herkunft = "frei";
      let angabe = `frei, kostet genau ${r1(mw)}`;
      let preis: number | null = mw;
      const besitzer = anderer(id);
      if (besitzer) {
        herkunft = "liga";
        const vp = verkaeuferPreis(gs, besitzer, id, saveId, kvCache) as any;
        preis = vp.ok ? vp.richtpreis : null;
        angabe = `bei ${teamName.get(besitzer)}, ${vp.ok ? `verlangt etwa ${r1(vp.richtpreis)}` : "gilt dort als unverkäuflich"}, Vertrag noch ${eintragJeSpieler.get(id)?.contractLength} Saison(en)`;
      } else if (klubJeSpieler.has(id)) {
        herkunft = "ausland";
        const a = klubJeSpieler.get(id);
        preis = null;
        angabe = `bei ${stammVon.get(a.klub.id)?.name ?? a.klub.id} (Ausland), Preis Verhandlungssache`;
      }
      const zb = preis == null ? null : kbZahlungsbereitschaft((p: number) => buyUtility({ ...x.k, preisAbloese: p }, zustand), stopp, preis, Math.min(2.5 * mw, frei));
      kaufCode.push({ playerId: id, herkunft, mw: r1(mw), preis: preis == null ? null : r1(preis), zb: zb == null ? null : r1(zb), nutzen: r2(x.nutzen) });
      return `[${id}] ${s.name} | ${kurz(s)} | MW ${r1(mw)} | ${angabe} | Gehalt etwa ${r2(x.k.salary ?? s.salaryDemand ?? 0)} | ${staerken(sicht.disciplineRatings, sicht.stufe, 4)}`;
    });
    jobs.push({
      art: "K",
      wer: teamId,
      system: SYSTEM_TEAM,
      schema: SCHEMA_K,
      code: { kandidaten: kaufCode, kasseFrei: r1(frei), kader: kader.length, opt: frame.optTarget },
      user: `${kopf}\n\nAUFGABE KAUFEN: Wen holst du im nächsten Fenster? Nenne 0 bis 4 Spieler aus der Liste in deiner Reihenfolge, je mit „eroeffnung“ (dein erstes Gebot in C) und „hoechstpreis“ (ab da steigst du aus). Du darfst auch Spieler bieten, die als unverkäuflich gelten. Denk an Kasse, Gehalt und daran, wen der Neue verdrängt.\n${kaufZeilen.join("\n")}`,
    });

    // ---- A: Angebote auf eigene Spieler ----
    const nachMw = [...kader].sort((a, b) => mwVon(b.id) - mwVon(a.id));
    const auswahl = nachMw.length >= 8 ? [0, 1, 0.3, 0.4, 0.55, 0.7, -2, -1].map((i) => (i >= 1 || i === 0 ? nachMw[i]! : i < 0 ? nachMw[nachMw.length + i]! : nachMw[Math.floor(nachMw.length * i)]!)) : nachMw;
    const niveaus = [0.9, 1.1, 1.35, 1.7];
    const bieter = kiTeams.filter((t: any) => t.teamId !== teamId);
    const angebote: Json[] = [];
    let nr = 0;
    for (let runde = 0; runde < 2; runde += 1) {
      auswahl.forEach((s, i) => {
        const faktor = niveaus[(i + runde * 2) % niveaus.length]!;
        const betrag = r1(mwVon(s.id) * faktor);
        const kaeufer = bieter[(i * 7 + runde * 13 + 3) % bieter.length];
        const vp = verkaeuferPreis(gs, teamId, s.id, saveId, kvCache) as any;
        let antwort = "ablehnen";
        let gegen: number | null = null;
        if (vp.ok) {
          const kontextV = verhandlungsKontext({ neu: true, richtpreis: vp.richtpreis, kasse: team.cash, jahresgehalt: gehaltSumme(teamId), verkaeuferTeamId: teamId, kaeuferTeamId: kaeufer.teamId, playerId: s.id, seasonId: gs.season.id, druck: Boolean(vp.sicht && (vp.sicht.zuHaben || vp.sicht.abgabedruck > 0)) });
          const u = verhandlungsUrteil(gs, { betrag, richtpreis: vp.richtpreis, lage: kontextV.lage, geduld: 100, kontext: kontextV });
          antwort = u.art === "annehmen" ? "annehmen" : u.art === "scheitert" ? "ablehnen" : "gegenfordern";
          gegen = "gegen" in u ? u.gegen.betrag : null;
        }
        angebote.push({ nr: ++nr, art: "liga", playerId: s.id, von: kaeufer.name, faktor, betrag, code: antwort, codeGegen: gegen, codeGrund: vp.ok ? null : vp.grund });
      });
    }
    if (welt) {
      const echte = (gs.seasonState.auslandsAngebotListe ?? []).filter((a: any) => a.teamId === teamId && a.seasonId === gs.season.id);
      const reich = welt.teams.filter((t: any) => t.k === "AUR").sort((a: any, b: any) => b.kasse - a.kasse)[0];
      const probe = nachMw.slice(0, 3).filter((s) => !echte.some((a: any) => a.playerId === s.id));
      for (const a of [...echte, ...probe.map((s) => ({ playerId: s.id, kaeuferName: stammVon.get(reich.id)?.name, teamId, mw: mwVon(s.id), betrag: r1(auslandsPreisFuerSpieler(mwVon(s.id), "AUR", 0.5, vkWegAktivFuer(gs))), preisRegel: "neu", restgehalt: 0 }))]) {
        const eintrag = eintragJeSpieler.get(a.playerId);
        if (!eintrag) continue;
        angebote.push({ nr: ++nr, art: "ausland", playerId: a.playerId, von: `${a.kaeuferName} (Ausland)`, faktor: r2(a.betrag / mwVon(a.playerId)), betrag: r1(a.betrag), code: kiAntwortAufAngebot(gs, a, eintrag), codeGegen: null, codeGrund: null });
      }
    }
    jobs.push({
      art: "A",
      wer: teamId,
      system: SYSTEM_TEAM,
      schema: SCHEMA_A,
      code: { angebote },
      user: `${kopf}\n\nAUFGABE ANGEBOTE: Diese Angebote liegen auf deinen Spielern (Ablöse sofort in C; der Käufer übernimmt Vertrag und Gehalt). Jedes Angebot gilt für sich. Antworte je Nummer mit „annehmen“, „gegenfordern“ (dann „gegenBetrag“ = dein Preis) oder „ablehnen“; sonst „gegenBetrag“ 0.\n${angebote
        .map((a) => `${a.nr}. ${a.von} bietet ${a.betrag} für [${a.playerId}] ${spielerById.get(a.playerId)?.name} (MW ${r1(mwVon(a.playerId))})`)
        .join("\n")}`,
    });
  }

  // ---- F: Auslandsklubs bieten ----
  if (welt) {
    mitLohnKlassen(gs, () => {
      const liga = gs.rosters.map((r: any) => ({ r, mw: mwVon(r.playerId) })).sort((a: any, b: any) => b.mw - a.mw || (a.r.playerId < b.r.playerId ? -1 : 1));
      for (const klub of klubs) {
        const stamm = stammVon.get(klub.id);
        const profil = schattenProfil(stamm) as any;
        const sicht = bereiteKaeufer({ team: klub, stamm, mwVon: (id: string) => mwVon(id), unserBestes6: bezug, bremse, einnahmenPlan: auslandsPlanEinnahmen(gs).get(klub.id) });
        const pruefe = (e: any) => {
          const grundPreis = r2(auslandsPreisFuerSpieler(e.mw, klub.k, 0, vkWegAktivFuer(gs)));
          const grund = pruefeKaufMitSicht(sicht, e.mw, grundPreis);
          if (!grund.ok) return { darf: false, grund: grund.grund, preis: grundPreis };
          const rest = sicht.aufsteigend.filter((v: any) => v.p !== grund.ersetzt).map((v: any) => v.mw);
          const voll = r2(auslandsPreisFuerSpieler(e.mw, klub.k, lueckenNutzen(rest, e.mw), vkWegAktivFuer(gs)));
          return { darf: true, grund: null, preis: voll > grundPreis && pruefeKaufMitSicht(sicht, e.mw, voll).ok ? voll : grundPreis };
        };
        const geprueft = liga.map((e: any) => ({ ...e, ...pruefe(e) }));
        const erlaubt = geprueft.filter((e: any) => e.darf);
        // Gezeigt: die 6 besten der Liga, die 6 besten erlaubten und bis zu 6 quer durchs Mittelfeld. Was der Code darf, sieht Claude nicht.
        const zeigen = new Map<string, any>();
        for (const e of geprueft.slice(0, 6)) zeigen.set(e.r.playerId, e);
        for (const e of erlaubt.slice(0, 6)) zeigen.set(e.r.playerId, e);
        for (const platz of [10, 25, 45, 75, 120, 180]) {
          const e = geprueft[platz];
          if (e && e.mw <= klub.kasse * 0.8) zeigen.set(e.r.playerId, e);
        }
        const gehalt = klub.spieler.reduce((a: number, v: any) => a + v.g, 0);
        const kaderZeilen = [...klub.spieler]
          .sort((a: any, b: any) => mwVon(b.p) - mwVon(a.p))
          .map((v: any) => {
            const s = spielerById.get(v.p);
            return `${s?.name} | ${s ? kurz(s) : ""} | MW ${r1(mwVon(v.p))} | Gehalt ${r2(v.g)} | ${staerken(s?.disciplineRatings, 5, 3)}`;
          });
        jobs.push({
          art: "F",
          wer: klub.id,
          system: SYSTEM_KLUB,
          schema: SCHEMA_F,
          code: {
            name: stamm.name,
            kasse: r1(klub.kasse),
            erlaubtInDerLiga: erlaubt.length,
            ligaSpieler: liga.length,
            kandidaten: [...zeigen.values()].map((e: any) => ({ playerId: e.r.playerId, mw: r1(e.mw), darf: e.darf, grund: e.grund, preis: e.preis })),
          },
          user: `${lage}\nDein Klub: ${stamm.name} (${stamm.kontinent}, Liga ${stamm.ligaStufe}, Ruf ${stamm.ruf} von 100). ${profil.wille ?? ""} Gern: ${JSON.stringify(profil.gern ?? [])}. Ungern: ${JSON.stringify(profil.meiden ?? [])}.\nGeld: Kasse ${r1(klub.kasse)} C | Einnahmen etwa ${r1(einnahmenVon(stamm, 1))} C je Saison | Gehälter ${r1(gehalt)} C je Saison | Kader ${klub.spieler.length} von höchstens ${kaderMaxVon(klub.k, bremse)}.\n\nDein Kader:\n${kaderZeilen.join("\n")}\n\nAUFGABE: Auf welche Spieler aus der Olympiade-Liga bietest du? 0 bis 3, je mit „betrag“ (dein erstes Angebot, Ablöse in C) und „hoechstpreis“. Ihr neues Gehalt bei dir ist mindestens so hoch wie ihr jetziges.\n${[...zeigen.values()]
            .map((e: any) => {
              const s = spielerById.get(e.r.playerId);
              return `[${e.r.playerId}] ${s.name} | ${kurz(s)} | MW ${r1(e.mw)} | Gehalt jetzt ${r2(e.r.salary)} | Vertrag noch ${e.r.contractLength} | bei ${teamName.get(e.r.teamId)} | ${staerken(s.disciplineRatings, 4, 3)}`;
            })
            .join("\n")}`,
        });
      }
    });
  }

  // Ohne API, über ALLE Klubs: auf wie viele Ligaspieler darf jeder nach heutigem Code überhaupt bieten, und woran scheitert der Rest?
  let weltSperre: Json | null = null;
  if (welt) {
    weltSperre = mitLohnKlassen(gs, () => {
      const liga = gs.rosters.map((r: any) => mwVon(r.playerId)).filter((mw: number) => mw > 0);
      const gruende: Record<string, number> = {};
      const jeKlub = welt.teams.map((klub: any) => {
        const sicht = bereiteKaeufer({ team: klub, stamm: stammVon.get(klub.id), mwVon, unserBestes6: bezug, bremse, einnahmenPlan: auslandsPlanEinnahmen(gs).get(klub.id) });
        let n = 0;
        for (const mw of liga) {
          const p = pruefeKaufMitSicht(sicht, mw, r2(auslandsPreisFuerSpieler(mw, klub.k, 0, vkWegAktivFuer(gs))));
          if (p.ok) n += 1;
          else gruende[p.grund] = (gruende[p.grund] ?? 0) + 1;
        }
        return { id: klub.id, k: klub.k, kasse: r1(klub.kasse), erlaubt: n };
      });
      const sortiert = jeKlub.map((x: any) => x.erlaubt).sort((a: number, b: number) => a - b);
      const reichste = [...jeKlub].sort((a: any, b: any) => b.kasse - a.kasse).slice(0, 20);
      return { klubs: jeKlub.length, ligaSpieler: liga.length, ohneEinenSpieler: jeKlub.filter((x: any) => x.erlaubt === 0).length, median: sortiert[Math.floor(sortiert.length / 2)], reichste20Ohne: reichste.filter((x: any) => x.erlaubt === 0).length, gruende };
    }) as Json;
  }

  const namen: Json = {};
  for (const s of gs.players) namen[s.id] = s.name;
  fs.mkdirSync(ordner, { recursive: true });
  const ergebnis: Json = { quelle: path.basename(quelle), saveId, weltSperre, stand: lage, modell: MODELL, erstellt: new Date().toISOString(), teams: teamIds, klubs: klubs.map((k) => k.id) };
  const zeichen = jobs.reduce((a, j) => a + j.system.length + j.user.length, 0);
  if (weltSperre) console.log("Ausland ohne API:", JSON.stringify(weltSperre));
  console.log(`${jobs.length} Fragen (${teamIds.join(",")} | ${klubs.map((k) => k.id).join(",")}), Eingabe etwa ${Math.round(zeichen / 3000)}k Token, Kassenbuch ${buchStand().usd.toFixed(2)} $ von ${DECKEL_GESAMT_USD} $, Deckel dieses Laufs ${DECKEL_LAUF} $.`);
  if (hat("trocken")) {
    fs.writeFileSync(path.join(ordner, "auftraege.json"), JSON.stringify(jobs, null, 1));
    console.log(`Trockenlauf: Aufträge in ${ordner}/auftraege.json`);
    return;
  }

  const fertig: Json[] = [];
  const speichern = () => {
    const benutzt = new Set<string>(JSON.stringify(fertig).match(/player-[a-z0-9-]+/g) ?? []);
    Object.assign(ergebnis, { fragen: fertig, namen: Object.fromEntries([...benutzt].map((id) => [id, namen[id] ?? id])), kosten: { ...lauf, offen: 0, gesamtKassenbuch: buchStand().usd } });
    fs.writeFileSync(path.join(ordner, "ergebnis.json"), JSON.stringify(ergebnis, null, 1));
  };
  // Gemischt nach Art, damit ein früh erreichter Deckel nicht einen ganzen Fall auslässt.
  const rang = new Map<string, number>();
  const reihenfolge = jobs.map((j) => {
    const n = rang.get(j.art) ?? 0;
    rang.set(j.art, n + 1);
    return { j, n };
  });
  reihenfolge.sort((a, b) => a.n - b.n);
  await parallel(
    reihenfolge.map(({ j }) => async () => {
      const a = await frageClaude(`${path.basename(quelle)} ${j.art} ${j.wer}`, j.system, j.user, j.schema);
      fertig.push({ art: j.art, wer: j.wer, code: j.code, ...(a.ok ? { claude: a.json } : { fehler: a.meldung }) });
      speichern();
      console.log(`${j.art} ${j.wer}: ${a.ok ? "ok" : a.meldung} | Lauf ${lauf.usd.toFixed(2)} $`);
    }),
  );
  speichern();
  console.log(`Fertig: ${lauf.usd.toFixed(2)} $ in diesem Lauf, ${lauf.aufrufe} Antworten, ${lauf.fehler} Fehler, ${lauf.ausgelassen} wegen Deckel nicht gefragt. Kassenbuch gesamt ${buchStand().usd.toFixed(2)} $.`);
  schreibeBericht(ergebnis, ordner);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Bericht: Claude gegen Code
// ---------------------------------------------------------------------------------------------------------------------------------

function schreibeBericht(d: Json, ordner: string) {
  const name = (id: string) => d.namen?.[id] ?? id;
  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)} %` : "-");
  const med = (a: number[]) => (a.length ? r2([...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!) : "-");
  const zaehl = (m: Record<string, number>, k: string) => (m[k] = (m[k] ?? 0) + 1);
  const fragen: Json[] = d.fragen.filter((f: Json) => !f.fehler);
  const z: string[] = [`# Claude gegen Code: ${d.quelle}`, "", `${d.stand} Modell ${d.modell}. ${fragen.length} Antworten, ${d.fragen.length - fragen.length} ohne. Kosten ${d.kosten.usd.toFixed(2)} $ (alle Läufe zusammen ${d.kosten.gesamtKassenbuch.toFixed(2)} $).`];
  const einzel: string[] = [];

  // V
  const v: Record<string, number> = {};
  let vn = 0;
  let vGleich = 0;
  const lzCode: number[] = [];
  const lzClaude: number[] = [];
  const gehaltFaktor: number[] = [];
  for (const f of fragen.filter((x) => x.art === "V")) {
    einzel.push(`\n### Verträge ${f.wer}`);
    for (const e of f.claude.vertraege as Json[]) {
      const c = (f.code.vertraege as Json[]).find((x) => x.playerId === e.playerId);
      if (!c) continue;
      const codeArt = c.aktion === "renew" && c.kann ? "verlaengern" : c.aktion === "sell_or_replace" ? "verkaufen" : "auslaufen";
      vn += 1;
      zaehl(v, `${codeArt} → ${e.entscheidung}`);
      if (codeArt === e.entscheidung) vGleich += 1;
      if (codeArt === "verlaengern") lzCode.push(c.laufzeit);
      if (e.entscheidung === "verlaengern") {
        lzClaude.push(e.laufzeit);
        if (c.gehalt > 0) gehaltFaktor.push(e.gehaltMax / c.gehalt);
      }
      einzel.push(`- ${name(e.playerId)} (MW ${c.mw}, verlangt ${c.gehalt == null ? "?" : r2(c.gehalt)}): Code ${codeArt}${codeArt === "verlaengern" ? ` ${c.laufzeit} J.` : c.grund && c.grund !== "none" ? ` (${c.grund})` : ""} | Claude ${e.entscheidung}${e.entscheidung === "verlaengern" ? ` ${e.laufzeit} J. bis ${e.gehaltMax}` : ""}. ${e.warum}`);
    }
  }
  z.push("", "## Verträge (auslaufend)", "", `${vn} Verträge, gleiche Entscheidung ${pct(vGleich, vn)}. Code → Claude: ${Object.entries(v).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${n}`).join("; ")}. Laufzeit Median Code ${med(lzCode)}, Claude ${med(lzClaude)}. Claudes Höchstgehalt ÷ Forderung Median ${med(gehaltFaktor)}.`);

  // K
  const her: Record<string, number> = {};
  const hp: number[] = [];
  const zb: number[] = [];
  let kn = 0;
  let kCodeAuch = 0;
  let kMitPreis = 0;
  let teamsClaude = 0;
  let teamsCode = 0;
  const k = fragen.filter((x) => x.art === "K");
  for (const f of k) {
    einzel.push(`\n### Kaufen ${f.wer} (Kader ${f.code.kader}, Wunsch ${f.code.opt}, Kasse frei ${f.code.kasseFrei})`);
    const codeKauft = (f.code.kandidaten as Json[]).filter((c) => c.zb != null);
    if (codeKauft.length) teamsCode += 1;
    if (f.claude.gebote.length) teamsClaude += 1;
    einzel.push(`- Code würde zahlen für: ${codeKauft.map((c) => `${name(c.playerId)} bis ${c.zb}`).join(", ") || "niemanden"}`);
    for (const g of f.claude.gebote as Json[]) {
      const c = (f.code.kandidaten as Json[]).find((x) => x.playerId === g.playerId);
      if (!c) continue;
      kn += 1;
      zaehl(her, c.herkunft);
      if (c.mw > 0 && c.herkunft === "liga") hp.push(g.hoechstpreis / c.mw);
      if (c.preis != null) {
        kMitPreis += 1;
        if (c.zb != null) kCodeAuch += 1;
      }
      einzel.push(`- Claude: ${name(g.playerId)} (${c.herkunft}, MW ${c.mw}${c.preis != null ? `, verlangt ${c.preis}` : ""}) ${g.eroeffnung} bis ${g.hoechstpreis}; Code ${c.zb == null ? "kauft nicht" : `bis ${c.zb}`}. ${g.warum}`);
    }
    // Nur Liga-Spieler: freie Spieler kosten ohnehin genau den MW, dort sagt die Zahlungsbereitschaft nichts.
    for (const c of codeKauft) if (c.mw > 0 && c.herkunft === "liga") zb.push(c.zb / c.mw);
  }
  z.push("", "## Kaufen", "", `${k.length} Teams: Claude will in ${teamsClaude} kaufen (${kn} Spieler: ${Object.entries(her).map(([a, n]) => `${a} ${n}`).join(", ")}), der Code hat in ${teamsCode} mindestens einen Kandidaten, für den er zahlen würde. Von Claudes Zielen mit bekanntem Preis (${kMitPreis}) würde der Code ${kCodeAuch} kaufen. Höchstpreis ÷ MW bei Spielern anderer Liga-Teams (Median): Claude ${med(hp)}, Code ${med(zb)}. Käufe bei Auslandsklubs werden nicht gegen den Code gerechnet.`);

  // A
  const a: Record<string, number> = {};
  const jeNiveau: Record<string, { n: number; code: number; claude: number }> = {};
  let an = 0;
  let aGleich = 0;
  const auslandA: Record<string, number> = {};
  const gegenF: number[] = [];
  let hart = 0;
  let hartVerkauft = 0;
  for (const f of fragen.filter((x) => x.art === "A")) {
    einzel.push(`\n### Angebote ${f.wer}`);
    for (const e of f.claude.antworten as Json[]) {
      const c = (f.code.angebote as Json[]).find((x) => x.nr === e.nr);
      if (!c) continue;
      einzel.push(`- ${name(c.playerId)} ${c.betrag} (${c.faktor}×MW, ${c.art}): Code ${c.code}${c.codeGegen ? ` ${c.codeGegen}` : c.codeGrund ? ` (${c.codeGrund})` : ""} | Claude ${e.antwort}${e.antwort === "gegenfordern" ? ` ${e.gegenBetrag}` : ""}`);
      if (c.art === "ausland") {
        zaehl(auslandA, `${c.code} → ${e.antwort}`);
        continue;
      }
      an += 1;
      zaehl(a, `${c.code} → ${e.antwort}`);
      if (c.code === e.antwort) aGleich += 1;
      const n = (jeNiveau[c.faktor] ??= { n: 0, code: 0, claude: 0 });
      n.n += 1;
      if (c.code === "annehmen") n.code += 1;
      if (e.antwort === "annehmen") n.claude += 1;
      if (c.codeGrund) {
        hart += 1;
        if (e.antwort !== "ablehnen") hartVerkauft += 1;
      }
      if (e.antwort === "gegenfordern" && c.faktor > 0) gegenF.push((e.gegenBetrag / c.betrag) * c.faktor);
    }
    einzel.push(`  Claude: ${f.claude.warum}`);
  }
  z.push("", "## Angebote anderer Teams", "", `${an} Angebote, gleiche Antwort ${pct(aGleich, an)}. Code → Claude: ${Object.entries(a).sort((x, y) => y[1] - x[1]).map(([x, n]) => `${x}: ${n}`).join("; ")}.`, "", "| Angebot ÷ MW | Zahl | Code nimmt an | Claude nimmt an |", "|---|---|---|---|", ...Object.entries(jeNiveau).sort().map(([f, n]) => `| ${f} | ${n.n} | ${pct(n.code, n.n)} | ${pct(n.claude, n.n)} |`), "", `Vom Code als „nicht zu haben“ abgewiesen: ${hart}, davon würde Claude verhandeln oder annehmen: ${hartVerkauft}. Claudes Gegenforderung Median ${med(gegenF)}×MW.`);
  z.push("", "## Angebote aus dem Ausland an unsere Teams", "", Object.entries(auslandA).map(([x, n]) => `${x}: ${n}`).join("; ") || "keine");

  // F
  const sperr: Record<string, number> = {};
  const fc: number[] = [];
  const fk: number[] = [];
  let fn = 0;
  let fDarf = 0;
  const erlaubt: number[] = [];
  for (const f of fragen.filter((x) => x.art === "F")) {
    einzel.push(`\n### Auslandsklub ${f.code.name} (${f.wer}, Kasse ${f.code.kasse}; der Code erlaubt ${f.code.erlaubtInDerLiga} von ${f.code.ligaSpieler} Ligaspielern)`);
    erlaubt.push(f.code.erlaubtInDerLiga);
    for (const g of f.claude.gebote as Json[]) {
      const c = (f.code.kandidaten as Json[]).find((x) => x.playerId === g.playerId);
      if (!c) continue;
      fn += 1;
      if (c.darf) {
        fDarf += 1;
        fk.push(c.preis / c.mw);
      } else zaehl(sperr, c.grund);
      fc.push(g.betrag / c.mw);
      einzel.push(`- ${name(g.playerId)} (MW ${c.mw}): Claude ${g.betrag} bis ${g.hoechstpreis} | Code ${c.darf ? `darf, böte ${c.preis}` : `gesperrt (${c.grund})`}. ${g.warum}`);
    }
  }
  z.push("", "## Auslandsklubs bieten", "", `${fragen.filter((x) => x.art === "F").length} Klubs, ${fn} Gebote von Claude. Davon dürfte der Code ${fDarf} (${pct(fDarf, fn)}); gesperrt: ${Object.entries(sperr).map(([x, n]) => `${x} ${n}`).join(", ") || "-"}. Erstgebot ÷ MW Median: Claude ${med(fc)}, Code ${med(fk)}. Ligaspieler, auf die ein Klub laut Code überhaupt bieten darf (Median): ${med(erlaubt)}.`);

  const w = d.weltSperre;
  if (w) z.push("", "### Wer im Ausland überhaupt bieten darf (nur Code, alle Klubs)", "", `${w.ohneEinenSpieler} von ${w.klubs} Klubs dürfen auf keinen der ${w.ligaSpieler} Ligaspieler bieten (bei den 20 reichsten: ${w.reichste20Ohne}). Median erlaubter Spieler je Klub: ${w.median}. Sperrgründe: ${Object.entries(w.gruende as Record<string, number>).sort((a, b) => b[1] - a[1]).map(([x, n]) => `${x} ${pct(n, w.klubs * w.ligaSpieler)}`).join(", ")}.`);

  z.push("", "## Claudes Regeln in eigenen Worten", "");
  for (const art of ["V", "K", "A", "F"]) for (const f of fragen.filter((x) => x.art === art)) for (const l of f.claude.lehren as string[]) z.push(`- ${art} ${f.wer}: ${l}`);
  z.push("", "## Einzelfälle", ...einzel, "");
  fs.writeFileSync(path.join(ordner, "bericht.md"), z.join("\n"));
  console.log(`Bericht: ${ordner}/bericht.md`);
}

main().catch((fehler) => {
  console.error(fehler);
  process.exit(1);
});
