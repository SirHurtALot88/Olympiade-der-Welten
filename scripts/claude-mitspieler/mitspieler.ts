/**
 * CLAUDE ALS MITSPIELER IM MESSLAUF (22.12., Auftrag Chris): Claude entscheidet fuer ausgewaehlte Klubs Transfers, Verhandlungen und Vertraege,
 * dazu sparsam Training und Kredit. Alles laeuft ueber die normalen Buchungswege. Nur der Messlauf (`messe-saisonlauf-echt.ts --claude`) laedt diese Datei.
 *
 * - Liga-Teams (3 je Liga) werden zu „von Hand gefuehrten“ Teams mit KI-Hilfe fuer alles ausser Transfers: die Regel kauft, verkauft und verlaengert fuer sie nicht,
 *   Angebote auf ihre Spieler warten auf eine Antwort (wie bei einem Menschen).
 * - Auslandsklubs (2 je Liga) bekommen Vorgaben ueber `lib/ai/berater-haken.ts`; ohne Vorgabe entscheidet die Regel.
 * - Faellt eine Antwort aus (Deckel, Fehler), entscheidet die Regel; das steht im Protokoll.
 * - Protokoll (`protokoll.jsonl`): Lage, Claudes Entscheidung mit Grund, was die Regel getan haette, Ergebnis. Auffaelligkeiten in `fehlerliste.md`.
 */
import fs from "node:fs";
import path from "node:path";

import { beraterHaken, setzeBeraterHaken } from "@/lib/ai/berater-haken";
import { buildOrganicDraftFrame } from "@/lib/ai/organic-squad/draft-adapter";
import { buildStepTeamState, createOrganicPlanStepState } from "@/lib/ai/organic-squad/draft-builder";
import { buyUtility, stopUtility } from "@/lib/ai/organic-squad/utility";
import { kbZahlungsbereitschaft } from "@/lib/ai/kaeufer-gebot-kern";
import { baueKiSichtKontext, kiSichtAufSpieler } from "@/lib/ai/ki-nebel";
import { neuerKvCache } from "@/lib/ai/kaeufer-verfuegbarkeit";
import { applyContractRenewalAction, bewerteVertraegeFuerKi, previewContractRenewalAction } from "@/lib/contracts/contract-renewal-service";
import { offeneVertragsentscheidungen } from "@/lib/contracts/vertragsentscheidung";
import * as auftrag from "@/lib/draft/claude-auftrag";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { buildLoanOffers, originateLoan } from "@/lib/finance/loan-service";
import { antworteAlsVerkaeufer, antworteAufGegenforderung, antwortDerVerkaeuferKi, fuehreAngeboteAus, legeAngebotAn } from "@/lib/market/angebot-vorgang";
import { verkaeuferPreis } from "@/lib/market/angebot-preis";
import { sichtFuerSpieler } from "@/lib/market/ausland-direktkauf";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import { executeLocalTransfermarktBuy, executeLocalTransfermarktSell } from "@/lib/market/transfermarkt-local-service";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { legeVorvertragAn, vorvertragWunsch } from "@/lib/market/vorvertrag";
import { vorvertragAnsprechbar, vorvertragFensterOffen } from "@/lib/market/vorvertrag-lesen";
import type { PersistenceService } from "@/lib/persistence/types";
import { vorvertragAktivFuer } from "@/lib/resolve/vorvertrag";
import { kaderGrenzenFuer } from "@/lib/resolve/kader-regel";
import { getSoldPlayerSeasonBan } from "@/lib/market/transfer-sold-cooldown";
import { auslandMarktAktivFuer } from "@/lib/resolve/ausland-markt";
import { schattenBremseFuer } from "@/lib/resolve/schatten-bremse";
import { vkWegAktivFuer } from "@/lib/resolve/vk-weg";
import { angebotsGehaltJeLand, auslandsPlanEinnahmen, beantworteAuslandsAngebot, kiAntwortAufAngebot, vollziehAngenommene } from "@/lib/schatten/auslands-angebote";
import { bereiteKaeufer, pruefeKaufMitSicht } from "@/lib/schatten/auslands-kern";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";
import { auslandsPreisFuerSpieler } from "@/lib/schatten/auslands-preis";
import { einnahmenVon, gehaltZiel } from "@/lib/schatten/schatten-kern";
import { mitLohnKlassen } from "@/lib/schatten/schatten-lohn";
import { AUSLAND_KASSE_ANTEIL_MAX, HANDEL_PREIS_FAKTOR, RUECKLAGE_ANTEIL } from "@/lib/schatten/schatten-parameter";
import { SCHATTEN_STAMM, unserBestes6Von } from "@/lib/schatten/schatten-spielstand";
import { getLeagueOf } from "@/lib/season/league-split";
import { applyTeamTrainingSettings, previewTeamTrainingSettings } from "@/lib/training/training-settings-service";

import { frageClaude, gesamtVerbrauch, neueKasse, type AufrufOptionen, type Json } from "./aufruf";

export type Moment = "start" | "mitte" | "ende" | "angebote" | "vor-mitte";

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Wer der Spieler ist (Identitaet des Klubs): Rasse und Gesinnung sieht jeder, Eigenschaften nur, wer den Spieler voll kennt. */
function wesen(s: any, eigenschaftenBekannt: boolean): string {
  if (!s) return "Rasse ?";
  const eig = eigenschaftenBekannt
    ? [...(s.traitsPositive ?? []).slice(0, 3).map((t: string) => `+${t}`), ...(s.traitsNegative ?? []).slice(0, 3).map((t: string) => `−${t}`)].join(" ") || "keine auffälligen"
    : "unbekannt (nicht voll gescoutet)";
  return `${s.race}, ${s.alignment} | Eigenschaften: ${eig}`;
}

const praemissen = (mindestKader: number) => [
  "Die „Olympiade der Welten“ ist ein Management-Spiel: eine Fantasy-Sportliga (2 Ligen zu 20 Teams, 20 Disziplinen, 20 Spieltage je Saison) und vier Auslands-Kontinente mit je 40 Klubs in je 2 Ligen.",
  "WOHIN DAS SPIEL WILL (Vorgaben des Spielmachers):",
  "1. Den Kader besser zu machen ist der Kern. Nicht ängstlich sein, aber auch kein Harakiri.",
  `2. Jeder Klub braucht mindestens ${mindestKader} Spieler. Rund 3 bis 4 Transfers je Klub und Saison, meist direkt von Klub zu Klub.`,
  "3. Auslaufende Verträge früh ansprechen. Verlängern darf nicht an einer Rücklage scheitern; ein Kredit (ganze Millionen, bis Saisonende) ist erlaubt.",
  "4. Geld bleibt im Kreislauf und das System muss 20 Saisons gut laufen: kein Klub ruiniert sich, keiner hortet.",
  "5. Reiche Klubs bieten auch über Wert. Auslandsklubs sind dafür da, unseren Teams Spieler abzuwerben. Gebäude sind Luxus.",
  "6. Jedes Team spielt nach seiner Identität; Stärke und Bedarf zuerst, die Geschichte gleich danach.",
  "Preise in C (MW = Marktwert), Gehälter je Saison. Transfers gibt es nur in zwei Fenstern (Saisonmitte, Saisonwechsel).",
  "WOZU DU MITSPIELST (Chris 22.12.): Dein Klub muss nicht besser dastehen als andere. Entscheide vernünftig und gut, aber vor allem sollen die Mechaniken sauber werden, mehr Interaktion zwischen Klubs entstehen und Wirtschaft und Welt stimmig sein.",
  "Antworte knapp, Begründungen höchstens ein kurzer Satz.",
  "Bei JEDER Entscheidung: „gefehlt“ = in wenigen Worten, was dir dafür gefehlt hat oder unlogisch war (Information, Aktion, Antwort, Preis, Sperre); sonst leer. Nicht erfinden.",
  "„auffaellig“: was darüber hinaus auffällt. bereich = mechanik (du wolltest etwas Sinnvolles und das Spiel lässt es nicht zu, rechnet komisch oder reagiert unlogisch), interaktion (ein Gespräch endet zu früh, eine Antwort oder ein Grund fehlt, es passiert zu wenig zwischen Klubs), wirtschaft (Preise, Gehälter, Kassen, Kadergrößen wirken nicht stimmig) oder fehler (widersprüchliche Zahlen, falsche Budgets). „regel“ = dein Vorschlag für eine feste Regel. Sonst leer.",
].join("\n");
const systemTeam = (mindestKader: number) => `${praemissen(mindestKader)}\nDu bist der Manager eines Liga-Teams und entscheidest selbst. Rate nicht: nimm nur Kennungen aus den Listen.`;
const systemKlub = (mindestKader: number) => `${praemissen(mindestKader)}\nDu bist der Manager eines Auslandsklubs. Du willst deinen Kader verstärken. Gib nur Geld aus, das du hast, und halte dein Gehalt dauerhaft unter deinen Einnahmen. Nimm nur Kennungen aus den Listen.`;

const obj = (properties: Json) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const liste = (items: Json) => ({ type: "array", items });
const text = { type: "string" };
const zahl = { type: "number" };
const ganz = { type: "integer" };
const wahl = (...werte: string[]) => ({ type: "string", enum: werte });
const auffaellig = liste(obj({ bereich: wahl("mechanik", "interaktion", "wirtschaft", "fehler"), was: text, details: text, regel: text }));

export const SCHEMA_ANGEBOTE = obj({ angebote: liste(obj({ id: text, antwort: wahl("annehmen", "gegenfordern", "ablehnen"), gegenBetrag: zahl, warum: text, gefehlt: text })), auffaellig });
export const SCHEMA_TEAM = obj({
  angebote: SCHEMA_ANGEBOTE.properties!.angebote,
  vertraege: liste(obj({ playerId: text, entscheidung: wahl("verlaengern", "auslaufen"), laufzeit: ganz, gehaltMax: zahl, warum: text, gefehlt: text })),
  verkaufen: liste(obj({ playerId: text, warum: text, gefehlt: text })),
  kaeufe: liste(obj({ playerId: text, angebot: zahl, hoechstpreis: zahl, warum: text, gefehlt: text })),
  vorvertraege: liste(obj({ playerId: text, gehalt: zahl, laufzeit: ganz, warum: text, gefehlt: text })),
  training: obj({ intensitaet: wahl("beibehalten", "light", "normal", "hard"), fokus: wahl("POW", "SPE", "MEN", "SOC", "BALANCED", "RECOVERY") }),
  kredit: obj({ betrag: ganz, laufzeit: ganz }),
  auffaellig,
});
export const SCHEMA_KLUB = obj({
  bieten: liste(obj({ playerId: text, betrag: zahl, warum: text, gefehlt: text })),
  kaufen: liste(obj({ playerId: text, hoechstpreis: zahl, warum: text, gefehlt: text })),
  verlaengern: liste(obj({ playerId: text, ja: { type: "boolean" }, warum: text, gefehlt: text })),
  verkaufAb: liste(obj({ playerId: text, preis: zahl, warum: text, gefehlt: text })),
  auffaellig,
});

export type MitspielerKonfig = {
  persistence: PersistenceService;
  saveId: string;
  ordner: string;
  attrappe: boolean;
  deckelUsd: number;
  kassenbuch?: string;
  /** Liga-Teams je Liga und Auslandsklubs je Liga. */
  jeLiga?: number;
  jeAuslandsliga?: number;
};

export type Mitspieler = ReturnType<typeof erstelleMitspieler>;

/** Mindestkader laut Kader-Regel des Spielstands. */
const mindestKader = (gs: any) => kaderGrenzenFuer(gs).pflichtkader;

export function erstelleMitspieler(k: MitspielerKonfig) {
  const { persistence, saveId, ordner } = k;
  fs.mkdirSync(ordner, { recursive: true });
  const optionen: AufrufOptionen = {
    ordner,
    kassenbuch: k.kassenbuch ?? (k.attrappe ? path.join(ordner, "kassenbuch-attrappe.json") : "/mnt/project-files/claude-lehrer/kassenbuch.json"),
    deckelLauf: k.deckelUsd,
    attrappe: k.attrappe,
  };
  const kasse = neueKasse();
  const teamsDatei = path.join(ordner, "claude-teams.json");
  const vorgabenDatei = path.join(ordner, "vorgaben.json");
  const laden = () => persistence.getSaveById(saveId)!;
  const gsNow = () => laden().gameState as any;
  const speichern = (gameState: unknown) => persistence.saveSingleplayerState(saveId, gameState as never, { status: laden().status } as never);
  const stammVon = new Map<string, any>(SCHATTEN_STAMM.map((s: any) => [s.id, s]));

  const zeile = (datei: string, eintrag: Json) => fs.appendFileSync(path.join(ordner, datei), `${JSON.stringify(eintrag)}\n`);
  const stempel = (gs: any) => ({ saison: Number(String(gs.season.id).replace(/\D/g, "")), spieltag: gebuchteSpieltage(gs), saisonId: gs.season.id as string });
  const protokoll = (gs: any, eintrag: Json) => zeile("protokoll.jsonl", { ...stempel(gs), ...eintrag });
  /** Was aus den Zuegen dieses Klubs seit seiner letzten Frage wurde, damit Claude unlogische Reaktionen des Spiels sieht. */
  const rueckmeldung = (wer: string, name: (id: string) => string) => {
    const datei = path.join(ordner, "protokoll.jsonl");
    if (!fs.existsSync(datei)) return "";
    const eigene = fs.readFileSync(datei, "utf8").split("\n").filter(Boolean).map((z) => JSON.parse(z)).filter((e) => e.wer === wer);
    let ab = 0;
    eigene.forEach((e, i) => {
      if (e.art === "frage" || e.art === "klub") ab = i + 1;
    });
    const zeilen = eigene
      .slice(ab)
      .filter((e) => ["kauf", "vertrag", "verkauf", "vorvertrag", "kredit", "angebot", "gegenfordern", "freigabe", "ausland_welle", "ausland_verkauf"].includes(e.art))
      .slice(-12)
      .map((e) => {
        const zusatz = [e.gebot != null ? `dein Gebot ${e.gebot}` : null, e.gegen != null ? `Gegenforderung ${e.gegen}` : null, e.grund ? `Grund ${e.grund}` : null].filter(Boolean).join(", ");
        return `- ${e.art}${e.playerId ? ` ${name(e.playerId)}` : ""}: ${e.ergebnis}${zusatz ? ` (${zusatz})` : ""}`;
      });
    return zeilen.length ? `WAS AUS DEINEM LETZTEN ZUG WURDE:\n${zeilen.join("\n")}` : "";
  };
  const gemeldet = new Set<string>();
  const fehler = (gs: any, was: string, wer: string, details: string, quelle: "claude" | "skript") => {
    const s = stempel(gs);
    const schluessel = `${s.saisonId}|${was}|${wer}|${details}`;
    if (gemeldet.has(schluessel)) return;
    gemeldet.add(schluessel);
    zeile("fehler.jsonl", { ...s, was, wer, details, quelle });
  };

  // ---- Auswahl der Klubs ----------------------------------------------------------------------------------------------------
  type Auswahl = { teams: string[]; klubs: string[] };
  let auswahl: Auswahl | null = fs.existsSync(teamsDatei) ? JSON.parse(fs.readFileSync(teamsDatei, "utf8")) : null;
  const spreizung = <T,>(arr: T[], n: number): T[] => (n >= arr.length ? arr : Array.from({ length: n }, (_, i) => arr[Math.round((i * (arr.length - 1)) / Math.max(1, n - 1))]!));
  function waehle(): Auswahl {
    if (auswahl) return auswahl;
    const gs = gsNow();
    const teams: string[] = [];
    for (const liga of [...new Set(gs.teams.map((t: any) => getLeagueOf(gs, t.teamId)))].filter((l) => l != null).sort()) {
      const inLiga = gs.teams.filter((t: any) => getLeagueOf(gs, t.teamId) === liga && !t.humanControlled).sort((a: any, b: any) => b.cash - a.cash || (a.teamId < b.teamId ? -1 : 1));
      teams.push(...spreizung(inLiga, k.jeLiga ?? 3).map((t: any) => t.teamId));
    }
    const klubs: string[] = [];
    for (const kontinent of ["AUR", "SOL", "BRU", "VES"]) {
      const alle = (gs.schattenWelt?.teams ?? []).filter((t: any) => t.k === kontinent);
      for (const stufe of [...new Set(alle.map((t: any) => stammVon.get(t.id)?.ligaStufe))].sort()) {
        const inLiga = alle.filter((t: any) => stammVon.get(t.id)?.ligaStufe === stufe).sort((a: any, b: any) => b.kasse - a.kasse || (a.id < b.id ? -1 : 1));
        klubs.push(...spreizung(inLiga, k.jeAuslandsliga ?? 2).map((t: any) => t.id));
      }
    }
    auswahl = { teams, klubs };
    fs.writeFileSync(teamsDatei, JSON.stringify(auswahl, null, 1));
    return auswahl;
  }

  /** Liga-Teams auf „von Hand“ stellen: Transfers bei Claude, alles andere weiter bei der KI. */
  function uebernehmeTeams(transfersBeiRegel: string[] = []) {
    const gs = gsNow();
    const { teams } = waehle();
    const settings = { ...(gs.seasonState.teamControlSettings ?? {}) };
    for (const teamId of teams) {
      settings[teamId] = {
        ...(settings[teamId] ?? {}),
        controlMode: "manual",
        ownerId: "claude_messlauf",
        delegation: { stufe: "halbautomatik", bereiche: { draft: "ki", transfers: transfersBeiRegel.includes(teamId) ? "ki" : "selbst", vorstand: "ki" } },
      };
    }
    speichern({ ...gs, teams: gs.teams.map((t: any) => (teams.includes(t.teamId) ? { ...t, humanControlled: true } : t)), seasonState: { ...gs.seasonState, teamControlSettings: settings } });
  }

  // ---- Vorgaben der Auslandsklubs (Haken) -----------------------------------------------------------------------------------
  type Vorgabe = { bieten?: Array<{ playerId: string; betrag: number }>; kaufen?: Record<string, number>; verlaengern?: Record<string, boolean>; verkaufAb?: Record<string, number> };
  const vorgaben: Record<string, Vorgabe> = fs.existsSync(vorgabenDatei) ? JSON.parse(fs.readFileSync(vorgabenDatei, "utf8")) : {};
  const meldungen = new Set<string>();
  setzeBeraterHaken({
    auslandVerlaengert: (klubId, playerId) => vorgaben[klubId]?.verlaengern?.[playerId],
    auslandKauft: (klubId, playerId) => {
      const liste_ = vorgaben[klubId]?.kaufen;
      return liste_ === undefined ? undefined : (liste_[playerId] ?? null);
    },
    auslandBietet: (klubId) => vorgaben[klubId]?.bieten,
    auslandVerkauftAb: (klubId, playerId) => {
      const preis = vorgaben[klubId]?.verkaufAb?.[playerId];
      return preis === undefined ? undefined : preis > 0 ? preis : null;
    },
    melde: (e) => {
      const s = `${e.art}|${e.klubId}|${e.playerId}|${e.betrag}|${e.ergebnis}`;
      if (meldungen.has(s)) return;
      meldungen.add(s);
      zeile("protokoll.jsonl", { art: `ausland_${e.art}`, wer: e.klubId, playerId: e.playerId, betrag: e.betrag, ergebnis: e.ergebnis });
    },
  });

  // ---- Lage ----------------------------------------------------------------------------------------------------------------
  function werkzeug(gs: any) {
    const spieler = new Map<string, any>(gs.players.map((p: any) => [p.id, p]));
    const eintrag = new Map<string, any>(gs.rosters.map((r: any) => [r.playerId, r]));
    const klubVon = new Map<string, any>();
    for (const t of gs.schattenWelt?.teams ?? []) for (const v of t.spieler) klubVon.set(v.p, { klub: t, gehalt: v.g, ende: v.e });
    const mw = (id: string): number => marktwertFuer(gs, spieler.get(id)) ?? 0;
    const disziplin = new Map<string, string>((gs.disciplines ?? []).map((d: any) => [d.id, d.name]));
    const staerken = (werte: Record<string, number> | undefined, stufe: number, n: number) =>
      Object.entries(werte ?? {})
        .filter(([, w]) => typeof w === "number")
        .sort((a, b) => b[1] - a[1])
        .slice(0, n)
        .map(([id, w]) => `${disziplin.get(id) ?? id} ${auftrag.wertAlsBereich(w, stufe)}`)
        .join(", ");
    const name = (id: string) => spieler.get(id)?.name ?? id;
    const teamName = (id: string) => gs.teams.find((t: any) => t.teamId === id)?.name ?? stammVon.get(id)?.name ?? id;
    const kaderIds = (teamId: string): string[] => gs.rosters.filter((r: any) => r.teamId === teamId).map((r: any) => r.playerId);
    const gehaltSumme = (teamId: string): number => gs.rosters.filter((r: any) => r.teamId === teamId).reduce((a: number, r: any) => a + (r.salary ?? 0), 0);
    return { spieler, eintrag, klubVon, mw, staerken, name, teamName, kaderIds, gehaltSumme };
  }

  /** Offene Angebote auf Spieler dieses Teams, samt Antwort der Regel. */
  function offeneAngebote(gs: any, teamId: string) {
    const w = werkzeug(gs);
    const liga = (gs.seasonState.angebote ?? [])
      .filter((a: any) => a.seasonId === gs.season.id && a.verkaeuferTeamId === teamId && a.status === "offen")
      .map((a: any) => {
        const regel = antwortDerVerkaeuferKi(gs, a, saveId);
        return { id: a.id as string, art: "liga", playerId: a.playerId as string, von: w.teamName(a.kaeuferTeamId), betrag: a.betrag as number, regel: regel.status, regelBetrag: regel.gegenBetrag ?? null, regelGrund: regel.grund ?? null, record: a };
      });
    const ausland = (gs.seasonState.auslandsAngebotListe ?? [])
      .filter((a: any) => a.seasonId === gs.season.id && a.teamId === teamId && a.status === "offen")
      .map((a: any) => {
        const e = gs.rosters.find((r: any) => r.id === a.activePlayerId);
        return { id: a.id as string, art: "ausland", playerId: a.playerId as string, von: `${a.kaeuferName} (Ausland)`, betrag: a.betrag as number, regel: e ? kiAntwortAufAngebot(gs, a, e) : "ablehnen", regelBetrag: null, regelGrund: null, record: a };
      });
    return [...liga, ...ausland];
  }

  const angebotZeile = (w: ReturnType<typeof werkzeug>, a: ReturnType<typeof offeneAngebote>[number]) =>
    `[${a.id}] ${a.von} bietet ${r1(a.betrag)} für ${w.name(a.playerId)} (MW ${r1(w.mw(a.playerId))})${a.art === "ausland" ? " – nur annehmen oder ablehnen" : ""}`;

  function teamFrage(teamId: string, moment: Moment) {
    const save = laden();
    const gs = save.gameState as any;
    const w = werkzeug(gs);
    const team = gs.teams.find((t: any) => t.teamId === teamId);
    const kader = w.kaderIds(teamId).map((id) => w.spieler.get(id)).filter(Boolean);
    const eigene = new Set(kader.map((s: any) => s.id));
    const frame = buildOrganicDraftFrame({ gameState: gs, team, identity: gs.teamIdentities.find((i: any) => i.teamId === teamId), startingSquad: kader, candidates: gs.players.filter((p: any) => !eigene.has(p.id)), draftSeed: null });
    const teamBlock = auftrag.baueTeamBlock(gs, teamId, { optTarget: frame.optTarget, ruecklage: frame.ruecklage }, auftrag.teamGeschichte(gs, teamId));
    const kredite = (gs.seasonState.loans ?? []).filter((l: any) => l.borrowerTeamId === teamId && l.status === "active").reduce((a: number, l: any) => a + l.principalOutstanding, 0);
    const lage = `Stand: Saison ${stempel(gs).saison}, ${stempel(gs).spieltag} von 20 Spieltagen gespielt. Transferfenster ${isTransferBuyPhaseOpen(gs) ? "offen" : "zu"}.`;
    const geld = `Geld: Kasse ${r1(team.cash)} C | Kreditschulden ${r1(kredite)} C | Gehälter ${r1(w.gehaltSumme(teamId))} C je Saison | feste Einnahmen etwa ${r1(festeEinnahmenFuer(gs, teamId))} C je Saison (dazu unsichere aus Zuschauern, Marketing, Medaillen).`;
    const kaderZeilen = [...kader]
      .sort((a: any, b: any) => w.mw(b.id) - w.mw(a.id))
      .map((s: any) => {
        const e = w.eintrag.get(s.id);
        return `[${s.id}] ${s.name} | ${s.className} | ${wesen(s, true)} | MW ${r1(w.mw(s.id))} | Gehalt ${r2(e?.salary ?? 0)} | noch ${e?.contractLength ?? "?"} S. | ${w.staerken(s.disciplineRatings, 5, 3)}`;
      });
    const angebote = offeneAngebote(gs, teamId);
    const teile = [`${lage}\n${teamBlock}\n${geld}`, `Dein Kader (${kader.length} Spieler):\n${kaderZeilen.join("\n")}`];
    teile.push(angebote.length ? `ANGEBOTE auf deine Spieler (beantworte jedes):\n${angebote.map((a) => angebotZeile(w, a)).join("\n")}` : "Keine offenen Angebote auf deine Spieler.");

    const codeVertraege = new Map<string, Json>();
    if (moment === "mitte" || moment === "ende") {
      // Zur Saisonmitte nur, was jetzt schon verlaengert werden darf (Draftvertraege der Saison 1 z. B. nicht).
      const auslaufend = gs.rosters.filter(
        (r: any) => r.teamId === teamId && r.contractLength <= 1 && (moment === "ende" || (previewContractRenewalAction({ save, teamId, playerId: r.playerId, action: "renew", contractLength: 1 }) as any).ok),
      );
      if (auslaufend.length) {
        const zeilen = bewerteVertraegeFuerKi(save, auslaufend);
        for (const z of zeilen) codeVertraege.set(z.playerId, { regel: z.recommendedAction, laufzeit: z.recommendedLength, gehalt: z.renewalSalaryPreview, grund: z.renewalBlockReason });
        teile.push(`AUSLAUFENDE VERTRÄGE (Laufzeit 1 bis 5, gehaltMax = höchstes Gehalt je Saison; ohne Verlängerung geht der Spieler ohne Geld, du kannst ihn stattdessen verkaufen):\n${zeilen
          .map((z) => `[${z.playerId}] ${z.playerName} | jetzt ${r2(z.currentSalary)} | verlangt ${z.renewalSalaryPreview == null ? "unbekannt" : r2(z.renewalSalaryPreview)}`)
          .join("\n")}`);
      }
    }

    // Kandidaten nach Kaufnutzen ohne Preis (wie die Merkliste der Regel): andere Liga-Teams, Ausland, vereinslos.
    const planInput = frame.planInput;
    const zustand = buildStepTeamState(planInput, createOrganicPlanStepState(planInput));
    const stopp = stopUtility(zustand);
    const frei = Math.max(0, planInput.economy.cash - (planInput.economy.cashBuffer ?? 0));
    const kontext = baueKiSichtKontext(gs, teamId);
    const bewertet = planInput.candidates
      .filter((c: any) => !eigene.has(c.playerId) && c.marketValue > 0 && c.marketValue <= Math.max(10, team.cash * 1.5) && !getSoldPlayerSeasonBan({ gameState: gs, playerId: c.playerId, teamId }))
      .map((c: any) => ({ c, nutzen: buyUtility({ ...c, preisAbloese: 0.05 * c.marketValue }, zustand) - stopp }))
      .sort((a: any, b: any) => b.nutzen - a.nutzen || (a.c.playerId < b.c.playerId ? -1 : 1));
    const liga = (id: string) => w.eintrag.get(id)?.teamId ?? null;
    // Ligaspieler im letzten Vertragsjahr sind nicht gegen Abloese zu haben (nur Vorvertrag).
    const nurVorvertrag = (id: string) => liga(id) != null && w.eintrag.get(id)?.contractLength === 1 && vorvertragAktivFuer(gs);
    // Am Saisonende sperrt das Spiel Kaeufe (Phase Saisonabschluss); gekauft wird erst nach dem Saisonwechsel.
    const gewaehlt = moment === "ende" ? [] : [
      ...bewertet.filter((x: any) => liga(x.c.playerId) != null && !nurVorvertrag(x.c.playerId)).slice(0, 8),
      ...bewertet.filter((x: any) => w.klubVon.has(x.c.playerId)).slice(0, 4),
      ...bewertet.filter((x: any) => liga(x.c.playerId) == null && !w.klubVon.has(x.c.playerId)).slice(0, 5),
    ];
    const kvCache = neuerKvCache(gs);
    const codeKauf = new Map<string, Json>();
    const kaufZeilen = gewaehlt.map((x: any) => {
      const id = x.c.playerId as string;
      const s = w.spieler.get(id);
      const mw = w.mw(id);
      const sicht = kontext ? kiSichtAufSpieler(kontext, s, null) : { disciplineRatings: s.disciplineRatings, stufe: 5 };
      let angabe = `vereinslos, kostet ${r1(mw)}`;
      let preis: number | null = mw;
      const besitzer = liga(id);
      if (besitzer) {
        const vp = verkaeuferPreis(gs, besitzer, id, saveId, kvCache) as any;
        preis = vp.ok ? vp.richtpreis : null;
        angabe = `bei ${w.teamName(besitzer)}, ${vp.ok ? `verlangt etwa ${r1(vp.richtpreis)}` : "gilt als unverkäuflich"}`;
      } else if (w.klubVon.has(id)) {
        const klub = w.klubVon.get(id).klub;
        const vp = verkaeuferPreis(sichtFuerSpieler(gs, id), klub.id, id, saveId) as any;
        preis = vp.ok ? vp.richtpreis : null;
        angabe = `im Ausland bei ${w.teamName(klub.id)}, ${vp.ok ? `verlangt etwa ${r1(vp.richtpreis)}` : "Preis Verhandlungssache"}`;
      }
      const zb = preis == null ? null : kbZahlungsbereitschaft((p: number) => buyUtility({ ...x.c, preisAbloese: p }, zustand), stopp, preis, Math.min(2.5 * mw, frei));
      codeKauf.set(id, { mw: r1(mw), preis: preis == null ? null : r1(preis), regelZahltBis: zb == null ? null : r1(zb) });
      return `[${id}] ${s.name} | ${s.className} | ${wesen(s, sicht.stufe >= 5)} | MW ${r1(mw)} | ${angabe} | Gehalt etwa ${r2(x.c.salary ?? s.salaryDemand ?? 0)} | ${w.staerken(sicht.disciplineRatings, sicht.stufe, 3)}`;
    });
    const ablösefrei = vorvertragFensterOffen(gs)
      ? bewertet.filter((x: any) => liga(x.c.playerId) != null && vorvertragAnsprechbar(gs, w.eintrag.get(x.c.playerId))).slice(0, 5)
      : [];
    if (ablösefrei.length) {
      teile.push(`VERTRAG LÄUFT AUS bei anderen Klubs (unter „vorvertraege“: ablösefrei zur neuen Saison, du bietest Gehalt und Laufzeit):\n${ablösefrei
        .map((x: any) => {
          const id = x.c.playerId as string;
          const wunsch = vorvertragWunsch(gs, saveId, teamId, id);
          return `[${id}] ${w.name(id)} | ${w.spieler.get(id)?.className ?? ""} | ${wesen(w.spieler.get(id), auftrag.wissensStufe(kontext, id) >= 5)} | MW ${r1(w.mw(id))} | bei ${w.teamName(liga(id)!)} | wünscht ${wunsch?.gehalt ?? "?"} je Saison, ${wunsch?.laufzeit ?? "?"} S.`;
        })
        .join("\n")}`);
    }
    if (moment === "ende") teile.push("Jetzt sind keine Käufe möglich (erst nach dem Saisonwechsel); „kaeufe“ bleibt leer.");
    else teile.push(`MÖGLICHE ZUGÄNGE (0 bis 4, in deiner Reihenfolge; „angebot“ = erstes Gebot, „hoechstpreis“ = bis hierhin gehst du bei einer Gegenforderung mit; unter „verkaufen“ nennst du eigene Spieler, die du sofort abgibst):\n${kaufZeilen.join("\n")}`);
    teile.push(
      `${moment === "start" ? "Lege Trainingshärte und Schwerpunkt fest." : "Training nur ändern, wenn nötig (sonst „beibehalten“)."} Kredit: betrag in ganzen C, 0 = keiner; laufzeit 1 bis 5 Saisons. Leere Listen sind erlaubt.`,
    );
    const rueck = rueckmeldung(teamId, w.name);
    if (rueck) teile.splice(1, 0, rueck);
    return { gs, user: teile.join("\n\n"), angebote, codeVertraege, codeKauf, gewaehlt: gewaehlt.map((x: any) => x.c.playerId as string) };
  }

  // ---- Ausfuehren ----------------------------------------------------------------------------------------------------------
  function beantworte(teamId: string, angebote: ReturnType<typeof offeneAngebote>, antworten: any[], vonClaude: boolean) {
    for (const a of angebote) {
      const c = antworten.find((x) => x.id === a.id);
      const gs = gsNow();
      const art = c?.antwort ?? (a.regel === "angenommen" || a.regel === "annehmen" ? "annehmen" : a.regel === "gegenforderung" ? "gegenfordern" : "ablehnen");
      const betrag = c?.gegenBetrag ?? a.regelBetrag ?? 0;
      let ergebnis = "ok";
      if (a.art === "ausland") {
        const erg = beantworteAuslandsAngebot(gs, a.id, art === "annehmen" ? "annehmen" : "ablehnen", teamId);
        if (erg.ok) speichern(erg.gameState);
        else ergebnis = erg.reason ?? "fehlgeschlagen";
      } else {
        const erg = antworteAlsVerkaeufer(gs, teamId, a.id, art === "gegenfordern" ? { art: "gegenfordern", betrag } : { art });
        if (erg.ok) speichern(erg.gameState);
        else ergebnis = erg.grund;
      }
      protokoll(gs, { art: "angebot", wer: teamId, playerId: a.playerId, von: a.von, gebot: r1(a.betrag), claude: c ? { antwort: c.antwort, betrag: c.gegenBetrag, warum: c.warum } : null, regel: a.regel, regelBetrag: a.regelBetrag, regelGrund: a.regelGrund, entschiedenVon: c && vonClaude ? "claude" : "regel", ergebnis });
      if (ergebnis !== "ok") fehler(gs, `Antwort auf Angebot nicht buchbar: ${ergebnis}`, teamId, `${a.id} ${art} ${r1(betrag)}`, "skript");
    }
    fuehreAngeboteAus({ saveId, persistence });
    vollziehAngenommene({ saveId, persistence });
  }

  async function kaufe(teamId: string, wunsch: any, code: Json | undefined) {
    const gs = gsNow();
    const id = wunsch.playerId as string;
    const hoechst = Number(wunsch.hoechstpreis) || 0;
    const w = werkzeug(gs);
    const melde = (ergebnis: string, mehr: Json = {}) => protokoll(gs, { art: "kauf", wer: teamId, playerId: id, claude: wunsch, regel: code ?? null, ergebnis, ...mehr });
    if (!w.spieler.has(id)) return melde("unbekannter_spieler");
    if (!w.eintrag.has(id) && !w.klubVon.has(id)) {
      if (w.mw(id) > hoechst + 0.05) return melde("zu_teuer");
      const erg = executeLocalTransfermarktBuy({ saveId, seasonId: gs.season.id, teamId, playerId: id, transferGrund: "claude" }) as any;
      const gebucht = Boolean(erg.transferCreated);
      const gruende = (erg.blockingReasons ?? []).join(",");
      if (!gebucht && !gruende) fehler(gs, "Kauf abgelehnt ohne Grund", teamId, id, "skript");
      return melde(gebucht ? "gekauft" : gruende || "nicht_gebucht");
    }
    const gebot = Math.max(0.1, r1(Math.min(Number(wunsch.angebot) || hoechst, hoechst)));
    const angelegt = legeAngebotAn(gs, { kaeuferTeamId: teamId, playerId: id, betrag: gebot, anbieterart: "mensch" });
    if (!angelegt.ok) return melde(angelegt.grund);
    speichern(angelegt.gameState);
    fuehreAngeboteAus({ saveId, persistence });
    for (let runde = 0; runde < 3; runde += 1) {
      const stand = gsNow();
      const a = (stand.seasonState.angebote ?? []).find((x: any) => x.id === angelegt.angebot.id);
      if (!a || a.status !== "gegenforderung" || a.gegenBetrag == null) break;
      const erg = antworteAufGegenforderung(stand, teamId, a.id, a.gegenBetrag <= hoechst + 1e-9 ? "annehmen" : "ablehnen");
      if (!erg.ok) return melde(`gegenforderung_${erg.grund}`, { gegen: a.gegenBetrag });
      speichern(erg.gameState);
      fuehreAngeboteAus({ saveId, persistence });
    }
    const a = (gsNow().seasonState.angebote ?? []).find((x: any) => x.id === angelegt.angebot.id);
    if (a?.status === "abgelehnt" && !a.grund) fehler(gs, "Angebot abgelehnt ohne Grund", teamId, a.id, "skript");
    return melde(a?.status ?? "weg", { gebot, betrag: a?.betrag, gegen: a?.gegenBetrag, grund: a?.grund ?? null });
  }

  function vorvertrag(teamId: string, v: any) {
    const gs = gsNow();
    const erg = legeVorvertragAn(gs, { saveId, zielTeamId: teamId, playerId: v.playerId, gehalt: Number(v.gehalt), laufzeit: Number(v.laufzeit) });
    if (erg.ok) speichern(erg.gameState);
    protokoll(gs, { art: "vorvertrag", wer: teamId, playerId: v.playerId, claude: v, ergebnis: erg.ok ? "angeboten" : erg.grund });
  }

  function verlaengere(teamId: string, v: any, code: Json | undefined) {
    const save = laden();
    const gs = save.gameState as any;
    const melde = (ergebnis: string) => protokoll(gs, { art: "vertrag", wer: teamId, playerId: v.playerId, claude: v, regel: code ?? null, ergebnis });
    if (v.entscheidung !== "verlaengern") return melde("laesst_auslaufen");
    let laenge = Math.max(1, Math.min(5, Math.round(v.laufzeit || 1)));
    const pruefe = () => previewContractRenewalAction({ save, teamId, playerId: v.playerId, action: "renew", contractLength: laenge }) as any;
    let vorschau = pruefe();
    // Will der Spieler nur kuerzer unterschreiben, nimmt Claude die laengste Laufzeit, die er annimmt.
    while (!vorschau.ok && laenge > 1 && (vorschau.blockingReasons ?? []).includes("morale_contract_length_limited")) {
      laenge -= 1;
      vorschau = pruefe();
    }
    if (!vorschau.ok) return melde((vorschau.blockingReasons ?? []).join(",") || "vorschau_nicht_ok");
    const verlangt = vorschau.renewalSalaryPreview ?? vorschau.row?.renewalSalaryPreview ?? null;
    if (verlangt != null && v.gehaltMax > 0 && verlangt > v.gehaltMax * 1.001) return melde("gehalt_ueber_maximum");
    const erg = applyContractRenewalAction({ save, teamId, playerId: v.playerId, action: "renew", contractLength: laenge, confirmToken: vorschau.confirmToken, persistence, source: "manual_contract_renewal" }) as any;
    melde(erg.applied ? "verlaengert" : (erg.blockingReasons ?? []).join(",") || "nicht_gebucht");
  }

  function verkaufe(teamId: string, v: any) {
    const gs = gsNow();
    const e = gs.rosters.find((r: any) => r.teamId === teamId && r.playerId === v.playerId);
    const melde = (ergebnis: string) => protokoll(gs, { art: "verkauf", wer: teamId, playerId: v.playerId, claude: v, ergebnis });
    if (!e) return melde("nicht_im_kader");
    const erg = executeLocalTransfermarktSell({ saveId, seasonId: gs.season.id, teamId, activePlayerId: e.id, transferGrund: "claude" }) as any;
    const gruende = (erg.blockingReasons ?? []).join(",");
    const noch = gsNow().rosters.some((r: any) => r.teamId === teamId && r.playerId === v.playerId);
    if (noch && !gruende) fehler(gs, "Verkauf abgelehnt ohne Grund", teamId, v.playerId, "skript");
    melde(noch ? gruende || "nicht_gebucht" : "verkauft");
  }

  function training(teamId: string, t: any) {
    if (!t || t.intensitaet === "beibehalten") return;
    const save = laden();
    const vorschau = previewTeamTrainingSettings({ save, teamId, trainingFocus: t.fokus, trainingIntensity: t.intensitaet }) as any;
    const erg = vorschau.ok ? (applyTeamTrainingSettings(save, teamId, t.fokus, t.intensitaet, vorschau.confirmToken, "claude_messlauf", persistence) as any) : null;
    protokoll(save.gameState, { art: "training", wer: teamId, claude: t, ergebnis: erg?.applied ? "gesetzt" : (erg ?? vorschau).blockingReasons?.join(",") || "nicht_gesetzt" });
  }

  function kredit(teamId: string, c: any) {
    if (!c || !(c.betrag > 0)) return;
    const gs = gsNow();
    const betrag = Math.round(c.betrag);
    const laufzeit = Math.max(1, Math.min(5, Math.round(c.laufzeit || 1)));
    // Wie ein Mensch auf der Finanzseite: das guenstigste Angebot (Bank oder Klub), das den Betrag deckt.
    const angebot = buildLoanOffers(gs, teamId, betrag, laufzeit).find((a) => a.maxAmount >= betrag);
    const geber = angebot?.lenderTeamId ? { lenderType: "team" as const, lenderTeamId: angebot.lenderTeamId } : {};
    const erg = originateLoan(gs, { borrowerTeamId: teamId, principal: betrag, termSeasons: laufzeit, ...geber }, { execute: true });
    if (erg.ok) speichern(erg.gameState);
    protokoll(gs, { art: "kredit", wer: teamId, claude: c, ergebnis: erg.ok ? "aufgenommen" : erg.reason });
  }

  function meldeAuffaellig(wer: string, eintraege: any[] | undefined) {
    const gs = gsNow();
    for (const a of eintraege ?? []) zeile("hinweise.jsonl", { ...stempel(gs), wer, bereich: a.bereich, was: a.was, details: a.details, regel: a.regel });
  }

  /** Die „gefehlt“-Felder aller Entscheidungen einer Antwort. */
  function meldeGefehlt(wer: string, antwort: Json) {
    const gs = gsNow();
    for (const [art, eintraege] of Object.entries(antwort)) {
      if (art === "auffaellig" || !Array.isArray(eintraege)) continue;
      for (const e of eintraege) if (String(e?.gefehlt ?? "").trim()) zeile("gefehlt.jsonl", { ...stempel(gs), wer, art, text: String(e.gefehlt).trim() });
    }
  }

  // ---- Nachgemachte Antworten (Probelauf ohne API) ---------------------------------------------------------------------------
  function attrappeTeam(f: ReturnType<typeof teamFrage>, moment: Moment): Json {
    const w = werkzeug(f.gs);
    return {
      angebote: f.angebote.map((a) => ({ id: a.id, antwort: a.betrag >= 1.3 * w.mw(a.playerId) ? "annehmen" : a.art === "liga" ? "gegenfordern" : "ablehnen", gegenBetrag: r1(1.4 * w.mw(a.playerId)), warum: "Attrappe" })),
      vertraege: [...f.codeVertraege.keys()].map((id, i) => ({ playerId: id, entscheidung: i % 3 === 2 ? "auslaufen" : "verlaengern", laufzeit: 3, gehaltMax: 1000, warum: "Attrappe" })),
      verkaufen: [],
      vorvertraege: [],
      kaeufe: [f.gewaehlt[0], f.gewaehlt.at(-1)].filter(Boolean).map((id) => ({ playerId: id, angebot: r1(w.mw(id!)), hoechstpreis: r1(1.5 * w.mw(id!)), warum: "Attrappe" })),
      training: { intensitaet: moment === "start" ? "normal" : "beibehalten", fokus: "BALANCED" },
      kredit: { betrag: 0, laufzeit: 1 },
      auffaellig: [],
    };
  }

  // ---- Ein Zeitpunkt fuer alle Liga-Teams -----------------------------------------------------------------------------------
  async function ligaTeams(moment: Moment, nur?: string[]) {
    const ids = (nur ?? waehle().teams).filter((id) => gsNow().teams.some((t: any) => t.teamId === id));
    const ausgefallen: string[] = [];
    // Erst alle Fragen auf demselben Stand stellen (parallel), dann nacheinander ausfuehren.
    const fragen = ids.map((teamId) => ({ teamId, f: teamFrage(teamId, moment) }));
    const antworten = await inPaketen(fragen, 4, ({ teamId, f }) => {
      const nurAngebote = moment === "angebote";
      const s = stempel(f.gs);
      return frageClaude(optionen, kasse, {
        schluessel: `${saveId}_s${s.saison}_t${s.spieltag}_${moment}_${teamId}`,
        system: systemTeam(mindestKader(gsNow())),
        user: nurAngebote ? `${f.user.split("\n\nMÖGLICHE ZUGÄNGE")[0]}\n\nAntworte nur auf die Angebote.` : f.user,
        schema: nurAngebote ? SCHEMA_ANGEBOTE : SCHEMA_TEAM,
        attrappe: () => attrappeTeam(f, moment),
      });
    });
    for (const [i, { teamId, f }] of fragen.entries()) {
      const a = antworten[i]!;
      if (!a.ok) {
        ausgefallen.push(teamId);
        protokoll(f.gs, { art: "ausfall", wer: teamId, moment, ergebnis: a.meldung });
        beantworte(teamId, offeneAngebote(gsNow(), teamId), [], false);
        for (const [playerId, code] of f.codeVertraege) if (code.regel === "renew") verlaengere(teamId, { playerId, entscheidung: "verlaengern", laufzeit: code.laufzeit ?? 1, gehaltMax: 0 }, code);
        continue;
      }
      const j = a.json;
      protokoll(f.gs, { art: "frage", wer: teamId, moment, lage: f.user.split("\n\n")[0]!.split("\n").filter((z) => z.startsWith("Stand:") || z.startsWith("Geld:")).join(" "), ausPlatte: a.ausPlatte });
      beantworte(teamId, offeneAngebote(gsNow(), teamId), j.angebote ?? [], true);
      for (const v of j.vertraege ?? []) if (f.codeVertraege.has(v.playerId)) verlaengere(teamId, v, f.codeVertraege.get(v.playerId));
      for (const v of j.verkaufen ?? []) verkaufe(teamId, v);
      kredit(teamId, j.kredit);
      for (const wunsch of (j.kaeufe ?? []).slice(0, 4)) await kaufe(teamId, wunsch, f.codeKauf.get(wunsch.playerId));
      for (const v of (j.vorvertraege ?? []).slice(0, 3)) vorvertrag(teamId, v);
      training(teamId, j.training);
      meldeAuffaellig(teamId, j.auffaellig);
      meldeGefehlt(teamId, j);
    }
    return ausgefallen;
  }

  // ---- Auslandsklubs --------------------------------------------------------------------------------------------------------
  async function auslandsKlubs(moment: Moment) {
    const gs = gsNow();
    if (!gs.schattenWelt) return;
    const w = werkzeug(gs);
    const fragen = mitLohnKlassen(gs, () => {
      const bezug = unserBestes6Von(gs);
      const bremse = schattenBremseFuer(gs);
      const liga = gs.rosters.map((r: any) => ({ id: r.playerId as string, mw: w.mw(r.playerId), teamId: r.teamId as string })).sort((a: any, b: any) => b.mw - a.mw || (a.id < b.id ? -1 : 1));
      // Dieselbe Pruefung wie das Spiel: Kauf nach Rolle (Stempel `auslandMarkt`) und das Gehalt, das der Spieler verlangt.
      const markt = auslandMarktAktivFuer(gs);
      const gehaltVon = new Map<string, ReturnType<typeof angebotsGehaltJeLand>>();
      const spielerVon = new Map(gs.players.map((p: any) => [p.id, p] as const));
      for (const r of gs.rosters) {
        const spieler = spielerVon.get(r.playerId) as any;
        if (spieler) gehaltVon.set(r.playerId, angebotsGehaltJeLand(gs, spieler, r));
      }
      return waehle().klubs.flatMap((klubId) => {
        const klub = gs.schattenWelt.teams.find((t: any) => t.id === klubId);
        const stamm = stammVon.get(klubId);
        if (!klub || !stamm) return [];
        const sicht = bereiteKaeufer({ team: klub, stamm, mwVon: w.mw, unserBestes6: bezug, bremse, einnahmenPlan: auslandsPlanEinnahmen(gs).get(klub.id), markt });
        const geprueft = liga.map((e: any) => {
          const preis = r1(auslandsPreisFuerSpieler(e.mw, klub.k, 0, vkWegAktivFuer(gs)));
          const p = pruefeKaufMitSicht(sicht, e.mw, preis, gehaltVon.get(e.id)?.(klub.k), e.id);
          return { ...e, preis, darf: p.ok, grund: p.ok ? null : p.grund };
        });
        const zeigen = new Map<string, any>();
        for (const e of geprueft.filter((e: any) => e.darf).slice(0, 8)) zeigen.set(e.id, e);
        for (const e of geprueft.slice(0, 4)) zeigen.set(e.id, e);
        const gehalt = klub.spieler.reduce((a: number, v: any) => a + v.g, 0);
        const saison = stempel(gs).saison;
        const kaderZeilen = [...klub.spieler]
          .sort((a: any, b: any) => w.mw(b.p) - w.mw(a.p))
          .map((v: any) => `[${v.p}] ${w.name(v.p)} | ${w.spieler.get(v.p)?.className ?? ""} | ${wesen(w.spieler.get(v.p), true)} | MW ${r1(w.mw(v.p))} | Gehalt ${r2(v.g)} | ${v.e <= saison ? `Vertrag läuft aus, Verlängern kostet ${r2(gehaltZiel(w.mw(v.p), klub.k))} Gehalt je Saison` : `Vertrag bis Saison ${v.e}`} | ${w.staerken(w.spieler.get(v.p)?.disciplineRatings, 5, 2)}`);
        const gesperrt = geprueft.filter((e: any) => !e.darf).length;
        // Fremde Kader im Ausland: die besten bezahlbaren Spieler anderer Klubs (Handelsrunde am Saisonende).
        const fremde = gs.schattenWelt.teams
          .filter((t: any) => t.id !== klubId)
          .flatMap((t: any) => t.spieler.map((v: any) => ({ id: v.p as string, mw: w.mw(v.p), von: t.id as string })))
          .filter((e: any) => e.mw > 0 && e.mw <= klub.kasse)
          .sort((a: any, b: any) => b.mw - a.mw)
          .filter((e: any) => pruefeKaufMitSicht(sicht, e.mw, r1(HANDEL_PREIS_FAKTOR[klub.k as keyof typeof HANDEL_PREIS_FAKTOR] * e.mw)).ok)
          .slice(0, 8);
        // Kassenregel der Auslandsklubs (Ruecklage + Anteil des Freien), damit kein Gebot ins Leere geht.
        const frei = Math.max(0, klub.kasse - RUECKLAGE_ANTEIL * gehalt);
        const hoechstGebot = r1(AUSLAND_KASSE_ANTEIL_MAX * frei);
        const user = [
          `Stand: Saison ${saison}, ${stempel(gs).spieltag} von 20 Spieltagen gespielt. Du führst ${stamm.name} (${klub.k}, Liga ${stamm.ligaStufe}).`,
          `Geld: Kasse ${r1(klub.kasse)} C | Gehälter ${r1(gehalt)} C je Saison | Einnahmen etwa ${r1(einnahmenVon(stamm, 1))} C je Saison. Höchstbetrag je Ablöse laut Kassenregel etwa ${hoechstGebot} C.`,
          `Dein Kader (${klub.spieler.length}):\n${kaderZeilen.join("\n")}`,
          `SPIELER AUS UNSEREN LIGEN (${gesperrt} von ${geprueft.length} darfst du laut Spielregel nicht holen). Unter „bieten“ höchstens 2 Gebote, nur auf erlaubte:\n${[...zeigen.values()]
            .map((e) => `[${e.id}] ${w.name(e.id)} | ${wesen(w.spieler.get(e.id), true)} | MW ${r1(e.mw)} | bei ${w.teamName(e.teamId)} | üblicher Preis ${e.preis} | ${e.darf ? "erlaubt" : `gesperrt (${e.grund})`} | ${w.staerken(w.spieler.get(e.id)?.disciplineRatings, 5, 2)}`)
            .join("\n")}`,
          `SPIELER ANDERER AUSLANDSKLUBS (unter „kaufen“: wen du am Saisonende holen willst, mit Höchstpreis; höchstens 2):\n${fremde.map((e: any) => `[${e.id}] ${w.name(e.id)} | ${wesen(w.spieler.get(e.id), true)} | MW ${r1(e.mw)} | bei ${w.teamName(e.von)}`).join("\n") || "keine (nach Spielregel gerade nicht möglich)"}`,
          "Unter „verlaengern“ entscheidest du JEDEN auslaufenden Vertrag. Unter „verkaufAb“ nennst du deine Preise für eigene Spieler, falls jemand anfragt (preis 0 = unverkäuflich); nur für Spieler, bei denen dir das wichtig ist.",
          rueckmeldung(klubId, w.name),
        ]
          .filter(Boolean)
          .join("\n\n");
        return [{ klubId, user, erlaubt: [...zeigen.values()].filter((e) => e.darf), fremde, kader: klub.spieler, saison, gesperrt, alle: geprueft.length }];
      });
    });
    const antworten = await inPaketen(fragen, 4, (f: any) =>
      frageClaude(optionen, kasse, {
        schluessel: `${saveId}_s${f.saison}_t${stempel(gs).spieltag}_${moment}_${f.klubId}`,
        system: systemKlub(mindestKader(gsNow())),
        user: f.user,
        schema: SCHEMA_KLUB,
        attrappe: () => ({
          bieten: f.erlaubt.slice(0, 1).map((e: any) => ({ playerId: e.id, betrag: r1(e.preis * 1.1), warum: "Attrappe" })),
          kaufen: f.fremde.slice(0, 1).map((e: any) => ({ playerId: e.id, hoechstpreis: r1(e.mw * 1.4), warum: "Attrappe" })),
          verlaengern: f.kader.filter((v: any) => v.e <= f.saison).map((v: any, i: number) => ({ playerId: v.p, ja: i % 3 !== 2, warum: "Attrappe" })),
          verkaufAb: f.kader.slice(0, 2).map((v: any) => ({ playerId: v.p, preis: r1(1.3 * w.mw(v.p)), warum: "Attrappe" })),
          auffaellig: [],
        }),
      }),
    );
    for (const [i, f] of (fragen as any[]).entries()) {
      const a = antworten[i]!;
      if (!a.ok) {
        delete vorgaben[f.klubId];
        protokoll(gs, { art: "ausfall", wer: f.klubId, moment, ergebnis: a.meldung });
        continue;
      }
      const j = a.json;
      vorgaben[f.klubId] = {
        bieten: (j.bieten ?? []).map((b: any) => ({ playerId: b.playerId, betrag: b.betrag })),
        kaufen: Object.fromEntries((j.kaufen ?? []).map((b: any) => [b.playerId, b.hoechstpreis])),
        verlaengern: Object.fromEntries((j.verlaengern ?? []).map((b: any) => [b.playerId, Boolean(b.ja)])),
        verkaufAb: Object.fromEntries((j.verkaufAb ?? []).map((b: any) => [b.playerId, b.preis])),
      };
      protokoll(gs, { art: "klub", wer: f.klubId, moment, gesperrt: `${f.gesperrt}/${f.alle}`, erlaubtGezeigt: f.erlaubt.length, claude: j });
      meldeAuffaellig(f.klubId, j.auffaellig);
      meldeGefehlt(f.klubId, j);
    }
    fs.writeFileSync(vorgabenDatei, JSON.stringify(vorgaben, null, 1));
  }

  // ---- Pruefungen und Berichte ---------------------------------------------------------------------------------------------
  function pruefe() {
    const gs = gsNow();
    const claude = new Set(waehle().teams);
    for (const t of gs.teams) {
      const kader = gs.rosters.filter((r: any) => r.teamId === t.teamId).length;
      const wer = `${t.teamId} (${claude.has(t.teamId) ? "Claude" : "Regel"})`;
      if (t.cash < -0.05) fehler(gs, "Kasse unter 0", wer, `Liga ${getLeagueOf(gs, t.teamId)}`, "skript");
      if (kader < mindestKader(gs)) fehler(gs, `Kader unter ${mindestKader(gs)}`, wer, `${kader} Spieler`, "skript");
    }
    const klubs = new Set(waehle().klubs);
    for (const t of gs.schattenWelt?.teams ?? []) {
      if (t.kasse < -0.05) fehler(gs, "Auslandsklub Kasse unter 0", `${t.id} (${klubs.has(t.id) ? "Claude" : "Regel"})`, `${r1(t.kasse)}`, "skript");
      if (t.spieler.length < mindestKader(gs)) fehler(gs, `Auslandsklub Kader unter ${mindestKader(gs)}`, `${t.id} (${klubs.has(t.id) ? "Claude" : "Regel"})`, `${t.spieler.length} Spieler`, "skript");
    }
  }

  function berichte() {
    const gs = gsNow();
    const { teams, klubs } = waehle();
    const claude = new Set(teams);
    const w = werkzeug(gs);
    const top6 = (ids: string[]) => r1(ids.map((id) => w.mw(id)).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0));
    const zugaenge = (id: string) => (gs.transferHistory ?? []).filter((t: any) => t.toTeamId === id).length;
    const mittel = (xs: number[]) => r1(xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length));
    const zeilen = ["| Liga | Gruppe | Teams | Punkte | Top-6-MW | Kasse | Gehalt/fest % | Kader | Zugänge |", "|---|---|---|---|---|---|---|---|---|"];
    for (const liga of [...new Set(gs.teams.map((t: any) => getLeagueOf(gs, t.teamId)))].filter((l) => l != null).sort()) {
      for (const [gruppe, ist] of [["Claude", true], ["Regel", false]] as const) {
        const ts = gs.teams.filter((t: any) => getLeagueOf(gs, t.teamId) === liga && claude.has(t.teamId) === ist);
        zeilen.push(
          `| ${liga} | ${gruppe} | ${ts.length} | ${mittel(ts.map((t: any) => gs.seasonState.standings?.[t.teamId]?.points ?? 0))} | ${mittel(ts.map((t: any) => top6(w.kaderIds(t.teamId))))} | ${mittel(ts.map((t: any) => t.cash))} | ${mittel(ts.map((t: any) => (100 * w.gehaltSumme(t.teamId)) / Math.max(1, festeEinnahmenFuer(gs, t.teamId))))} | ${mittel(ts.map((t: any) => w.kaderIds(t.teamId).length))} | ${mittel(ts.map((t: any) => zugaenge(t.teamId)))} |`,
        );
      }
    }
    zeilen.push("", "| Ausland | Gruppe | Klubs | Kasse | Top-6-MW | Kader |", "|---|---|---|---|---|---|");
    for (const [gruppe, ist] of [["Claude", true], ["Regel", false]] as const) {
      const ks = (gs.schattenWelt?.teams ?? []).filter((t: any) => klubs.includes(t.id) === ist);
      zeilen.push(`| alle | ${gruppe} | ${ks.length} | ${mittel(ks.map((t: any) => t.kasse))} | ${mittel(ks.map((t: any) => top6(t.spieler.map((v: any) => v.p))))} | ${mittel(ks.map((t: any) => t.spieler.length))} |`);
    }
    const kopf = `# Claude-Teams gegen Regel-Teams (Saison ${stempel(gs).saison}, ${stempel(gs).spieltag} Spieltage)\n\nClaude-Teams: ${teams.join(", ")}\nClaude-Auslandsklubs: ${klubs.join(", ")}\nFragen ${kasse.aufrufe}, aus Platte ${kasse.ausPlatte}, ausgefallen ${kasse.ausgelassen + kasse.fehler}, Kosten dieses Laufs ${kasse.usd.toFixed(2)} $, Kassenbuch ${gesamtVerbrauch(optionen.kassenbuch).toFixed(2)} $${k.attrappe ? " (ATTRAPPE, ohne API)" : ""}\n\n`;
    fs.writeFileSync(path.join(ordner, "vergleich.md"), `${kopf}${zeilen.join("\n")}\n`);

    const datei = path.join(ordner, "fehler.jsonl");
    const roh = fs.existsSync(datei) ? fs.readFileSync(datei, "utf8").trim().split("\n").filter(Boolean).map((z) => JSON.parse(z)) : [];
    const gruppen = new Map<string, any[]>();
    for (const e of roh) {
      const s = `${e.quelle}|${e.was}`;
      gruppen.set(s, [...(gruppen.get(s) ?? []), e]);
    }
    const md = [...gruppen.values()]
      .sort((a, b) => b.length - a.length)
      .map((g) => `## ${g[0].was} (${g.length}×, gemeldet von ${g[0].quelle === "claude" ? "Claude, ungeprüft" : "Skript"})\n${g.slice(0, 5).map((e) => `- ${e.wer}, Saison ${e.saison}, Spieltag ${e.spieltag}: ${e.details}`).join("\n")}${g.length > 5 ? `\n- … und ${g.length - 5} weitere` : ""}`);
    fs.writeFileSync(path.join(ordner, "fehlerliste.md"), `# Fehlerliste${k.attrappe ? " (Attrappenlauf)" : ""}\n\n${md.join("\n\n") || "Nichts aufgefallen."}\n`);

    const lese = (name: string): Json[] => {
      const d = path.join(ordner, name);
      return fs.existsSync(d) ? fs.readFileSync(d, "utf8").trim().split("\n").filter(Boolean).map((z) => JSON.parse(z)) : [];
    };
    const hinweise = lese("hinweise.jsonl");
    const teile = (["mechanik", "interaktion", "wirtschaft", "fehler"] as const).map((bereich) => {
      const liste = hinweise.filter((h) => h.bereich === bereich);
      return `## ${bereich} (${liste.length}, ungeprüft)\n${liste.map((h) => `- ${h.was}: ${h.details}${h.regel ? ` Vorschlag: ${h.regel}` : ""} (${h.wer}, S${h.saison}/${h.spieltag})`).join("\n") || "nichts"}`;
    });
    const gefehlt = lese("gefehlt.jsonl");
    teile.push(
      `## Bei einer Entscheidung gefehlt (${gefehlt.length})\n${[...new Set(gefehlt.map((g) => g.art))]
        .map((art) => `### ${art}\n${gefehlt.filter((g) => g.art === art).map((g) => `- ${g.text} (${g.wer}, S${g.saison}/${g.spieltag})`).join("\n")}`)
        .join("\n") || "nichts"}`,
    );
    const ausgang = new Map<string, number>();
    for (const e of lese("protokoll.jsonl")) if (["angebot", "gegenfordern", "kauf", "vorvertrag", "vertrag", "verkauf", "ausland_welle", "ausland_verkauf", "ausland"].includes(e.art)) {
      const s = `${e.art} | ${String(e.ergebnis).split(":")[0]}`;
      ausgang.set(s, (ausgang.get(s) ?? 0) + 1);
    }
    teile.push(`## Wie die Gespräche der Claude-Teams ausgingen\n| Art | Ergebnis | Anzahl |\n|---|---|---|\n${[...ausgang].sort().map(([s, n]) => `| ${s} | ${n} |`).join("\n")}`);
    fs.writeFileSync(path.join(ordner, "befunde.md"), `# Befunde: Mechaniken, Interaktion, Wirtschaft${k.attrappe ? " (Attrappenlauf)" : ""}\n\n${teile.join("\n\n")}\n`);
  }

  // ---- Anschluss an den Messlauf ----------------------------------------------------------------------------------------------
  const erledigt = new Set<string>();
  const einmal = (s: string) => (erledigt.has(s) ? false : (erledigt.add(s), true));

  return {
    /** Saisonbeginn (nach dem Startdraft bzw. vor dem KI-Kauflauf). Gibt die ausgefallenen Teams zurueck. */
    async saisonstart() {
      uebernehmeTeams();
      await auslandsKlubs("start");
      const ausgefallen = await ligaTeams("start");
      // Regel als Ersatz: fuer ausgefallene Teams und fuer Teams, die nach Claude unter dem Mindestkader stehen, kauft sie in diesem Fenster selbst.
      const gs = gsNow();
      const zuKlein = waehle().teams.filter((id) => !ausgefallen.includes(id) && gs.rosters.filter((r: any) => r.teamId === id).length < mindestKader(gs));
      for (const id of zuKlein) protokoll(gs, { art: "notfall", wer: id, ergebnis: `unter ${mindestKader(gs)} nach Claude, die Regel fuellt auf` });
      if (ausgefallen.length || zuKlein.length) uebernehmeTeams([...ausgefallen, ...zuKlein]);
      pruefe();
    },
    /** Nach dem KI-Kauflauf: die Transfers wieder an Claude. */
    nachKauflauf() {
      uebernehmeTeams();
    },
    /** Nach jedem gebuchten Spieltag (nach dem Warten auf das Fenster zur Saisonmitte). */
    async nachSpieltag() {
      const gs = gsNow();
      const s = stempel(gs);
      const mitte = mittelSpieltagNummer(gs);
      pruefe();
      if (mitte != null && s.spieltag === mitte - 1 && einmal(`vor-mitte|${s.saisonId}`)) await auslandsKlubs("vor-mitte");
      if (mitte != null && s.spieltag === mitte && einmal(`mitte|${s.saisonId}`)) {
        await ligaTeams("mitte");
        pruefe();
        return;
      }
      const offen = waehle().teams.filter((id) => offeneAngebote(gsNow(), id).length > 0);
      if (offen.length) await ligaTeams("angebote", offen);
    },
    /** Nach dem Saisonabschluss, vor der Uebergangskette. */
    async saisonende() {
      await ligaTeams("ende");
      await auslandsKlubs("ende");
      pruefe();
    },
    /**
     * Nach dem Verlaengern, vor dem Saisonwechsel: ein Mensch muss jeden auslaufenden Vertrag verlaengern oder freigeben. Was Claude nicht
     * verlaengert hat (auslaufen lassen, Gehalt zu hoch, Spieler will nicht), wird hier freigegeben, sonst bleibt der Wechsel stehen.
     */
    vorSaisonwechsel() {
      const meine = new Set(waehle().teams);
      for (const o of offeneVertragsentscheidungen(gsNow()).filter((o) => meine.has(o.teamId))) {
        const save = laden();
        const eingabe = { save, teamId: o.teamId, playerId: o.playerId, action: "release" as const };
        const vorschau = previewContractRenewalAction(eingabe) as any;
        const erg = vorschau.ok ? (applyContractRenewalAction({ ...eingabe, confirmToken: vorschau.confirmToken, persistence, source: "manual_contract_renewal" }) as any) : vorschau;
        const gruende = (erg.blockingReasons ?? []).join(",");
        protokoll(save.gameState, { art: "freigabe", wer: o.teamId, playerId: o.playerId, ergebnis: erg.applied ? "freigegeben" : gruende || "nicht_gebucht" });
        if (!erg.applied) fehler(save.gameState, "Freigabe am Saisonende nicht möglich", o.teamId, `${o.playerId} ${gruende}`, "skript");
      }
    },
    pruefe,
    berichte,
    kasse,
    haken: beraterHaken,
  };
}

async function inPaketen<T, R>(eingaben: T[], breite: number, arbeit: (e: T) => Promise<R>): Promise<R[]> {
  const ergebnis: R[] = new Array(eingaben.length);
  let naechste = 0;
  await Promise.all(
    Array.from({ length: Math.min(breite, eingaben.length) }, async () => {
      while (naechste < eingaben.length) {
        const i = naechste++;
        ergebnis[i] = await arbeit(eingaben[i]!);
      }
    }),
  );
  return ergebnis;
}
