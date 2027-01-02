/**
 * NAMEN IN GESCHICHTEN (Chris, 02.01.: „muss unterstrichen sein, damit man die anklicken kann“, mit Kuerzel dahinter). EINE Stelle
 * fuer Zeitung und Spielerprofil: Spieler- und Klubnamen im Fliesstext finden, laengster Name zuerst, nur ganze Namen (ein
 * Genitiv-s darf folgen). Namen, die auch gewoehnliche Woerter sind, werden nicht verlinkt, ausser es ist die Person selbst.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import { managerZiele } from "@/lib/namen/manager";
import { weltKlub } from "@/lib/schatten/schatten-anzeige";
import type { NamenInfo, Text } from "@/lib/zeitung/typen";

export const ALLTAG = new Set(
  "War Golden Lasse Sage Joy Pan Ink Fox Fog Gas Ash Keg Zen Maw Kat Stone Black Savage Greed Pride Splitter Chef Angel Blaze Hollow Watcher Sentinel Blacksmith Smoke Lightning Shadow Kraken Leviathan".split(" "),
);

type Eintrag = { art: "spieler" | "klub" | "manager"; id: string; name: string; klubId?: string; info?: NamenInfo };
type Verzeichnis = { stand: GameState["seasonState"]; nachName: Map<string, Eintrag>; muster: RegExp | null; klubVon: Map<string, string> };

const maskiert = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cache = new WeakMap<GameState["players"], Verzeichnis>();

function verzeichnis(gs: GameState): Verzeichnis {
  const schon = cache.get(gs.players);
  if (schon && schon.stand === gs.seasonState) return schon;
  const klubVon = new Map<string, string>();
  for (const t of gs.schattenWelt?.teams ?? []) for (const s of t.spieler) klubVon.set(s.p, t.id);
  for (const r of gs.rosters) klubVon.set(r.playerId, r.teamId);
  const nachName = new Map<string, Eintrag>();
  for (const t of gs.teams) nachName.set(t.name, { art: "klub", id: t.teamId, name: t.name });
  for (const t of gs.schattenWelt?.teams ?? []) {
    const name = weltKlub(t.id)?.name;
    if (name) nachName.set(name, { art: "klub", id: t.id, name });
  }
  // Bei gleichem Namen gewinnt, wer einem Klub angehoert.
  for (const p of [...gs.players].sort((a, b) => Number(klubVon.has(b.id)) - Number(klubVon.has(a.id)))) {
    const name = p.name.trim();
    if (name.length >= 3 && !nachName.has(name)) nachName.set(name, { art: "spieler", id: p.id, name });
  }
  for (const m of managerZiele(gs)) if (!nachName.has(m.name)) nachName.set(m.name, m);
  const namen = [...nachName.keys()].sort((a, b) => b.length - a.length).map(maskiert);
  const muster = namen.length ? new RegExp(`(?<![\\p{L}\\p{N}-])(${namen.join("|")})(?=s?(?![\\p{L}\\p{N}-]))`, "gu") : null;
  const v = { stand: gs.seasonState, nachName, muster, klubVon };
  cache.set(gs.players, v);
  return v;
}

export function namenInfo(gs: GameState, art: "spieler" | "klub", id: string): NamenInfo {
  const v = verzeichnis(gs);
  const klubName = (klubId: string) => gs.teams.find((t) => t.teamId === klubId)?.name ?? weltKlub(klubId)?.name ?? null;
  if (art === "klub") return { klasse: null, verein: null, bild: null, initialen: (klubName(id) ?? id).slice(0, 2).toUpperCase() };
  const p = gs.players.find((x) => x.id === id);
  const m = p ? getPlayerPortraitMediaModel(p) : null;
  const klubId = v.klubVon.get(id);
  return { klasse: p?.className ?? null, verein: klubId ? klubName(klubId) : null, bild: m ? (m.previewSrc ?? m.src) : null, initialen: m?.initials ?? "?" };
}

export function klubKuerzelVon(gs: GameState, spielerId: string): string | undefined {
  const klubId = verzeichnis(gs).klubVon.get(spielerId);
  if (!klubId) return undefined;
  return gs.teams.find((t) => t.teamId === klubId)?.shortCode ?? weltKlub(klubId)?.kuerzel;
}

/** `selbstId`: um wen es im Text geht (wird verlinkt, auch bei Alltagsnamen, aber ohne Kuerzel). */
export function erkenneNamen(text: string, gs: GameState, selbstId?: string): Text {
  const v = verzeichnis(gs);
  if (!v.muster) return [text];
  const aus: Text = [];
  const mitKuerzel = new Set<string>();
  let ab = 0;
  for (const m of text.matchAll(v.muster)) {
    const e = v.nachName.get(m[1]!)!;
    if (ALLTAG.has(e.name) && e.id !== selbstId) continue;
    if (m.index! > ab) aus.push(text.slice(ab, m.index));
    const kuerzel = e.art === "spieler" && e.id !== selbstId && !mitKuerzel.has(e.id) ? klubKuerzelVon(gs, e.id) : undefined;
    mitKuerzel.add(e.id);
    // Genitiv: das „s“ bleibt am Namen, sonst stuende das Kuerzel dazwischen („Merlin FFOs Lehrstuhl“).
    const ende = m.index! + m[1]!.length + (text[m.index! + m[1]!.length] === "s" ? 1 : 0);
    aus.push({ ...e, name: text.slice(m.index!, ende), ...(kuerzel ? { kuerzel } : {}), info: e.art === "manager" ? e.info : namenInfo(gs, e.art, e.id) });
    ab = ende;
  }
  if (ab < text.length) aus.push(text.slice(ab));
  return aus;
}
