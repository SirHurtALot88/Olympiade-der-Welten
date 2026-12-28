/**
 * Prüft das Klubgespräch (KM5) auf einer KOPIE eines Spielstands, nie auf dem echten:
 *   OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/zeige-klubgespraech.ts
 * Stempelt die Regeln nur im Speicher, schreibt nichts zurück. Acht Gespräche mit verschiedenen Managern, zwei gebrochene Zusagen.
 */
import type { GameState, GespraechPosten } from "@/lib/data/olyDataTypes";
import { managerCharakterFuer } from "@/lib/ai/manager-charakter";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { istKiTeam, klubStufe, klubWert, erinnerungenAn } from "@/lib/klub/klub-beziehung";
import { gespraechAnsicht, kandidaten, schlageVor, type Vorschlag } from "@/lib/klub/klub-gespraech";
import { geldText, klubHandelVon, postenText, wortbruchWarnung } from "@/lib/klub/klub-handel-lesen";
import { legeAngebotAn, verwalteAngebote } from "@/lib/market/angebot-vorgang";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

function stempeln(gs: GameState): GameState {
  const marke = { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  return { ...gs, seasonState: { ...gs.seasonState, klubGedaechtnis: marke, klubGespraech: marke } as GameState["seasonState"] };
}

const cash = (gs: GameState, id: string) => Math.round((gs.teams.find((t) => t.teamId === id)?.cash ?? 0) * 10) / 10;
const text = (gs: GameState, p: GespraechPosten[]) => p.map((x) => postenText(gs, x).titel).join(" + ");

const save = createPersistenceService().getActiveSave();
if (!save) throw new Error("kein Spielstand");
let gs = stempeln(save.gameState);
const ich = gs.teams.find((t) => !istKiTeam(gs, t.teamId))!.teamId;
// Damit auch Gespräche mit Geld prüfbar sind, bekommt mein Klub (nur im Speicher) 25 C.
gs = { ...gs, teams: gs.teams.map((t) => (t.teamId === ich ? { ...t, cash: 25 } : t)) };
console.log(`Stand: ${gs.season.id}, Spieltag ${gs.season.currentMatchday}, ich = ${ich}, Kasse ${geldText(cash(gs, ich))}`);

const ki = gs.teams.filter((t) => istKiTeam(gs, t.teamId)).map((t) => t.teamId);
// Acht Manager: verschiedene Charaktere und Beziehungen.
const gewaehlt: string[] = [];
const gesehen = new Set<string>();
for (const id of [...ki].sort((a, b) => klubWert(gs, b, ich) - klubWert(gs, a, ich))) {
  const key = `${managerCharakterFuer(gs, id)}:${klubStufe(klubWert(gs, id, ich))}`;
  if (!gesehen.has(key)) {
    gesehen.add(key);
    gewaehlt.push(id);
  }
}
for (const id of ki) if (gewaehlt.length < 8 && !gewaehlt.includes(id)) gewaehlt.push(id);

/** Je Gespräch eine andere Idee: was ich gebe, was ich will. Erste Zeile, die es wirklich gibt. */
const IDEEN: Array<[GespraechPosten["art"][], GespraechPosten["art"][]]> = [
  [["geld"], ["nicht_abwerben"]],
  [["gefallen"], ["nicht_abwerben"]],
  [["geld"], ["bericht", "vorkaufsrecht"]],
  [["bericht", "vorkaufsrecht"], ["vorkaufsrecht"]],
  [["vorkaufsrecht"], ["nicht_abwerben"]],
  [["geld"], ["gefallen"]],
  [["einloesen", "geld"], ["nicht_abwerben", "bericht"]],
  [["gefallen"], ["bericht", "vorkaufsrecht"]],
];

function zeile(seite: "gebe" | "bekomme", gegen: string, arten: GespraechPosten["art"][], geld: number): GespraechPosten[] | null {
  const k = kandidaten(gs, ich, gegen)[seite];
  for (const art of arten) {
    if (art === "geld") return [{ art: "geld", betrag: geld }];
    const karte = k.find((x) => x.posten.art === art);
    if (karte) return [karte.posten];
  }
  return null;
}

let nr = 0;
for (const gegen of gewaehlt.slice(0, 8)) {
  const [gibt, will] = IDEEN[nr++];
  const manager = getTeamGeneralManager(gs, gegen)?.profile.name;
  console.log(`\n#${nr} ${gegen} · ${manager} · ${managerCharakterFuer(gs, gegen)} · ${klubStufe(klubWert(gs, gegen, ich))}`);
  let betrag = 1;
  let v: Vorschlag | null = null;
  for (let versuch = 0; versuch < 3; versuch++) {
    const gebe = zeile("gebe", gegen, gibt, betrag) ?? zeile("gebe", gegen, ["gefallen", "geld"], betrag);
    const bekomme = zeile("bekomme", gegen, will, betrag) ?? zeile("bekomme", gegen, ["nicht_abwerben", "bericht"], betrag);
    if (!gebe || !bekomme) break;
    v = { gebe, bekomme };
    const r = schlageVor(gs, ich, gegen, v);
    if (!r.ok) {
      console.log(`  Vorschlag ${text(gs, gebe)} -> ${text(gs, bekomme)}: nicht möglich, ${r.grund}`);
      break;
    }
    console.log(`  Ich gebe: ${text(gs, gebe)} | Ich will: ${text(gs, bekomme)}`);
    console.log(`  Antwort: ${r.antwort?.stufe} „${r.antwort?.satz}“${r.antwort?.fehlt ? ` (${r.antwort.fehlt})` : ""} · Geduld ${gespraechAnsicht(r.gameState, ich, gegen)?.punkte}`);
    gs = r.gameState;
    if (r.antwort?.stufe === "einverstanden") {
      const vorher = [cash(gs, ich), cash(gs, gegen)];
      const h = schlageVor(gs, ich, gegen, v, true);
      if (h.ok) {
        gs = h.gameState;
        console.log(`  Handschlag. Kasse ${ich} ${geldText(vorher[0])} -> ${geldText(cash(gs, ich))}, ${gegen} ${geldText(vorher[1])} -> ${geldText(cash(gs, gegen))}`);
      }
      break;
    }
    if (!gebe.some((p) => p.art === "geld")) break;
    betrag += 3;
  }
}

const h = klubHandelVon(gs);
console.log(`\nLaufende Zusagen: ${h.abmachungen.map((a) => `${a.art} ${a.geberTeamId}>${a.nehmerTeamId}`).join(", ") || "keine"}`);
console.log(`Gefallen: ${h.gefallen.map((g) => `${g.schuldnerTeamId} schuldet ${g.glaeubigerTeamId} (${g.groesse})`).join(", ") || "keine"}`);

// Bruch 1: ich biete trotz „Nicht abwerben“. Bruch 2: ein KI-Klub tut es (Gebot hier direkt eingesetzt, sonst bietet die KI dagegen nicht).
const pakt = h.abmachungen.filter((a) => a.art === "nicht_abwerben" && a.status === "laeuft");
if (pakt.length === 0) console.log("Kein Nicht-abwerben zustande gekommen, Bruch nicht prüfbar.");
for (const [i, a] of pakt.slice(0, 2).entries()) {
  const gegen = a.geberTeamId === ich ? a.nehmerTeamId : a.geberTeamId;
  const taeter = i === 0 ? ich : gegen;
  const opfer = i === 0 ? gegen : ich;
  const ziel = gs.rosters.find((r) => r.teamId === opfer)!;
  console.log(`\nBruch ${i + 1}: ${taeter} bietet für einen Spieler von ${opfer}.`);
  if (i === 0) console.log(`  Warnung vorher: ${wortbruchWarnung(gs, ich, gegen, ziel.playerId, "kauf")}`);
  const vorher = klubWert(gs, gegen, ich);
  const leg = legeAngebotAn(gs, { kaeuferTeamId: taeter, playerId: ziel.playerId, betrag: 5, anbieterart: i === 0 ? "mensch" : "ki" });
  if (leg.ok) gs = leg.gameState;
  else {
    console.log(`  Spiel lehnt ab: ${leg.grund} (für den Bruch wird das Gebot direkt eingesetzt)`);
    gs = { ...gs, seasonState: { ...gs.seasonState, angebote: [...(gs.seasonState.angebote ?? []), { id: `test-bruch-${i}`, seasonId: gs.season.id, playerId: ziel.playerId, kaeuferTeamId: taeter, verkaeuferTeamId: opfer, betrag: 5, status: "offen" } as never] } };
  }
  gs = verwalteAngebote(gs, { abschluss: false, kiAntworten: false });
  const bruch = klubHandelVon(gs).wortbruch.at(-1);
  console.log(`  Akte: ${bruch?.satz ?? "KEIN BRUCH GEBUCHT"}`);
  const schuld = klubHandelVon(gs).gefallen.at(-1);
  console.log(`  Gefallen: ${schuld ? `${schuld.schuldnerTeamId} schuldet ${schuld.glaeubigerTeamId} (${schuld.groesse})` : "keiner"}`);
  console.log(`  Stimmung ${gegen} zu ${ich}: ${vorher.toFixed(1)} -> ${klubWert(gs, gegen, ich).toFixed(1)}; Manager merkt: ${erinnerungenAn(gs, gegen, ich).map((e) => e.tat).join(", ") || "nichts"}`);
}
gs = verwalteAngebote(gs, { abschluss: true, kiAntworten: false });
console.log(`\nAnrufe an ${ich}: ${klubHandelVon(gs).anrufe.map((a) => `${a.vonTeamId}: „${a.satz}“ (gibt ${text(gs, a.bekomme)}, will ${text(gs, a.gebe)})`).join("; ") || "keine"}`);
