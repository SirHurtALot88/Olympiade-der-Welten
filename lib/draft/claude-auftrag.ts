/**
 * AUFTRAG AN CLAUDE: was ein KI-Team Claude über sich und die Kandidaten sagt (Draft heute, später Kaufen und Verkaufen ab dem Saisonübergang).
 *
 * GRUNDREGEL (Chris 18.12.): Claude bekommt alles, was ein menschlicher Manager dieses Teams zum gleichen Zeitpunkt weiß, und NIE mehr.
 *  - Disziplinwerte so, wie das Team sie sieht (KI-Nebel, `lib/ai/ki-nebel.ts`): Bereiche (10er unbekannt, 5er beobachtet) statt exakter
 *    Werte, exakt nur für eigene und voll gescoutete Spieler. Kein OVR, kein Potenzial, kein exakter Code-Nutzen (nur die Reihenfolge).
 *  - Eigenschaften (Traits) nur bei voll gescouteten Spielern (Stufe 5), auch nicht über die Themen-Tags (ohne Traits berechnet).
 *  - Marktwert und Gehalt exakt (öffentlich), eigener Kader exakt.
 *  - Dazu das Team selbst: Story und Vorlieben, Rollentext (`claude-draft-rollen.ts`), Finanzlage, Vorstand-Freigabe und -Ziele, Ambition.
 * Story-Etiketten („passt zur Vorliebe“) sind nur schwache Hinweise aus den Vorlieben-Listen, Stärke und Bedarf kommen zuerst.
 *
 * Reine Funktionen, kein Netz. Der Aufruf selbst steht in `claude-draft.ts`.
 */
import { preisWertFuer } from "@/lib/marktwert/marktwert-spielstand";
import fs from "node:fs";
import path from "node:path";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { baueKiSichtKontext, kiNebelBreite, kiWissensStufe, type KiSichtKontext } from "@/lib/ai/ki-nebel";
import { derivePlayerThemeTags, derivePlayerThemeTagsCached, getTeamThemeCompositionTarget } from "@/lib/ai/team-theme-composition-service";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { buildTeamObjectiveOverview } from "@/lib/board/team-season-objectives-service";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { rollenText } from "@/lib/draft/claude-draft-rollen";
import { gesinnungPasst, gesinnungsCode, TEAM_STORY } from "@/lib/ai/organic-squad/draft-story";
import type { LigaDraftKiBewertung } from "@/lib/draft/liga-draft-ki";

// ---------------------------------------------------------------------------------------------------------------
// Optik (data/generated/spieler-optik.json; einmal je Prozess geladen und knapp zusammengefasst)
// ---------------------------------------------------------------------------------------------------------------

let optikKarte: Map<string, string> | null | undefined;

export function leereOptikZwischenspeicher(): void {
  optikKarte = undefined;
}

function kompakteOptik(o: Record<string, unknown>): string {
  const str = (x: unknown): string => (typeof x === "string" ? x.trim() : "");
  const liste = (v: unknown): string => (Array.isArray(v) ? v.filter((x) => typeof x === "string").join("/") : "");
  const teile: string[] = [];
  if (str(o.wesenFrei)) teile.push(str(o.wesenFrei));
  const r = o.ruestung as Record<string, unknown> | undefined;
  if (r && typeof r === "object" && (str(r.art) || str(r.gewicht))) teile.push(`Rüstung ${[str(r.gewicht), str(r.art)].filter(Boolean).join(" ")}`);
  const w = Array.isArray(o.waffen) ? (o.waffen as Array<Record<string, unknown>>).map((x) => str(x?.art)).filter(Boolean) : [];
  teile.push(w.length ? `Waffen ${w.join("/")}` : "unbewaffnet");
  if (str(o.mimik)) teile.push(`Mimik ${str(o.mimik)}`);
  if (liste(o.wirkung)) teile.push(`wirkt ${liste(o.wirkung)}`);
  if (str(o.wiedererkennung)) teile.push(str(o.wiedererkennung));
  return teile.join("; ");
}

/** Das Aussehen ist auf dem Porträt für jeden zu sehen (öffentlich); die Beschreibung steht zu Spieler-ids in einer Datei. */
export function ladeOptik(pfad: string = path.join(process.cwd(), "data", "generated", "spieler-optik.json")): Map<string, string> | null {
  if (optikKarte !== undefined) return optikKarte;
  try {
    if (!fs.existsSync(pfad)) {
      optikKarte = null;
      return null;
    }
    const roh = JSON.parse(fs.readFileSync(pfad, "utf8")) as unknown;
    const karte = new Map<string, string>();
    const eintraege: Array<[string, unknown]> = Array.isArray(roh)
      ? (roh as Array<Record<string, unknown>>).map((e) => [String(e.playerId ?? e.id ?? ""), e] as [string, unknown])
      : Object.entries(((roh as Record<string, unknown>).spieler ?? (roh as Record<string, unknown>).players ?? roh) as Record<string, unknown>);
    for (const [id, v] of eintraege) {
      if (!id) continue;
      const text = typeof v === "string" ? v : v && typeof v === "object" ? kompakteOptik(v as Record<string, unknown>) : "";
      if (text.trim()) karte.set(id, text);
    }
    optikKarte = karte.size > 0 ? karte : null;
    return optikKarte;
  } catch {
    optikKarte = null;
    return null;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Grundauftrag
// ---------------------------------------------------------------------------------------------------------------

export const CLAUDE_WISSENSREGEL = [
  "WAS DU WEISST: nur, was ein menschlicher Manager dieses Teams jetzt auch wüsste. Disziplinwerte stehen als Bereiche (z. B. 60–69), wenn dein Team den Spieler nicht voll gescoutet hat; nur wo eine einzelne Zahl steht, ist sie exakt. Eigenschaften (Traits) sind nur bei voll gescouteten Spielern angegeben, sonst „unbekannt“. Gesamtwertung (OVR), Potenzial und der Code-Nutzen sind dir nicht bekannt (die Liste ist nur der Reihenfolge nach sortiert). Rate nicht, und behaupte in deiner Begründung keine genauen Werte oder Eigenschaften, die nicht angegeben sind.",
  "Hinweise zur Story („passt zur Vorliebe“, „Themen-Tag passt“, „auf der Meiden-Liste“) sind nur schwache Hinweise aus Listen, keine Pflicht und kein Beweis für Qualität; Stärke und Bedarf deines Kaders kommen zuerst. Die Rolle des Teams (falls angegeben) ist die eigentliche Story.",
].join("\n");

export const CLAUDE_DRAFT_SYSTEM = [
  "Du bist der General Manager eines Teams in der „Olympiade der Welten“, einer Fantasy-Sportliga mit bis zu 20 Teams je Liga und 20 Disziplinen. Im Draft pickt jedes Team reihum einen Spieler aus dem freien Pool.",
  "Dir liegt die Favoritenliste vor, die die Spiel-Logik für dein Team berechnet hat (sortiert, #1 = beste Wahl nach der Logik; Kasse, Kaderbedarf und Preis sind darin schon berücksichtigt).",
  "Wähle aus dieser Liste deine DREI besten Spieler in der Reihenfolge deiner Präferenz (Platz 1 = den willst du am liebsten). Einige können weggepickt sein, bevor du an die Reihe kommst, deshalb brauche ich drei.",
  "Die STÄRKE des Kaders ist genauso wichtig wie die Passung zur Story: das Team soll die Liga gewinnen können. Nimm einen Spieler weit hinten in der Liste nur, wenn er klar besser zur Rolle des Teams passt UND kaum schwächer ist; sonst bleib bei den Spielern vorn. Wäge ab: (1) Stärke und Nutzen für den Kader, auch in Disziplinen, die dir noch fehlen, (2) Rolle und Story des Teams, (3) Finanzlage, Ambition und Vorstandsziele (Preis und Gehalt gegen Kasse und Freigabe), (4) Optik, falls angegeben. Ein „Meiden“-Hinweis oder ein Harter No-Go ist ein starkes Gegenargument.",
  CLAUDE_WISSENSREGEL,
  "Antworte AUSSCHLIESSLICH mit einem JSON-Objekt, ohne Text davor oder danach: {\"rangliste\":[\"<playerId>\",\"<playerId>\",\"<playerId>\"],\"begruendung\":\"<höchstens zwei kurze deutsche Sätze>\"}. Alle playerIds stammen aus der Liste, keine doppelt.",
].join("\n");

// ---------------------------------------------------------------------------------------------------------------
// Team: Story, Rolle, Finanzen, Ziele
// ---------------------------------------------------------------------------------------------------------------

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
const lc = (s: unknown) => String(s ?? "").trim().toLowerCase();
const liste = (a: unknown): string[] => (Array.isArray(a) ? a.map((x) => String(x)).filter(Boolean) : []);

export type Geschichte = {
  teamId: string;
  text: string;
  bevorzugt: { rassen: string[]; klassen: string[]; eigenschaften: string[]; unterklassen: string[]; gesinnung: string[] };
  gemieden: { rassen: string[]; klassen: string[]; eigenschaften: string[]; hardNoGos: string[]; unterklassen: string[]; gesinnung: string[] };
  /** Harter Ausschluss aus der Story-Tabelle (Death Peaches, Project Suicide): solche Spieler kommen nicht in die Favoritenliste. */
  ausgeschlossen: { rassen: string[]; klassen: string[]; eigenschaften: string[]; unterklassen: string[]; gesinnung: string[] };
};

/** Gesinnungs-Muster der Story-Tabelle in Klartext fuer den Auftrag (`c-b` -> `chaotisch-boese`, `*-g` -> `jede Ordnung, gut`). */
function gesinnungKlartext(muster: string): string {
  const [o, m] = muster.toLowerCase().split("-");
  const ordnung = o === "r" ? "rechtschaffen" : o === "c" ? "chaotisch" : o === "n" ? "neutral" : "jede Ordnung";
  const moral = m === "g" ? "gut" : m === "b" ? "boese" : m === "n" ? "neutral" : "jede Moral";
  return `${ordnung}, ${moral} (${muster.toUpperCase()})`;
}

export function teamGeschichte(gs: GameState, teamId: string): Geschichte {
  const team = gs.teams.find((t) => t.teamId === teamId)!;
  const p = getTeamStrategyProfile(gs, teamId) as Record<string, unknown> | null | undefined;
  const identitaet = gs.teamIdentities.find((i) => i.teamId === teamId);
  const gm = getTeamGeneralManager(gs, teamId);
  const ziel = getTeamThemeCompositionTarget(team);
  // Teams mit eigenen Gewichten in der Story-Tabelle (Death Peaches, Project Suicide) zeigen Claude auch die Listen des Code-Drafts
  // (Unterklassen, Eigenschaften, Rassen, Gesinnung): eine Wahrheit fuer Code und Claude. Andere Teams bleiben beim Strategieprofil.
  const story = TEAM_STORY[teamId]?.gewichte != null ? TEAM_STORY[teamId] : undefined;
  const bevorzugt = {
    rassen: [...liste(p?.preferredRaces), ...liste(story?.gernRassen)],
    klassen: [...liste(p?.preferredClasses), ...liste(story?.gernKlassen)],
    eigenschaften: [...liste(p?.preferredTraits), ...liste(story?.gernEigen)],
    unterklassen: liste(story?.gernUnter),
    gesinnung: liste(story?.gernGesinnung),
  };
  const gemieden = {
    rassen: [...liste(p?.avoidedRaces), ...liste(p?.dislikedRaces), ...liste(story?.meidenRassen)],
    klassen: [...liste(p?.avoidedClasses), ...liste(p?.dislikedClasses), ...liste(story?.meidenKlassen)],
    eigenschaften: [...liste(p?.dislikedTraits), ...liste(story?.meidenEigen)],
    hardNoGos: [...liste(p?.hardNoGos), ...liste(p?.lockedNoGos)],
    unterklassen: liste(story?.meidenUnter),
    gesinnung: liste(story?.meidenGesinnung),
  };
  const ausgeschlossen = {
    rassen: liste(story?.ausschluss?.rassen),
    klassen: liste(story?.ausschluss?.klassen),
    eigenschaften: liste(story?.ausschluss?.eigen),
    unterklassen: liste(story?.ausschluss?.unter),
    gesinnung: liste(story?.ausschluss?.gesinnung),
  };
  // Die Story-Tabelle gewinnt: was sie ausschliesst oder meidet, steht nicht zugleich als Vorliebe da (z. B. Publikumsliebling beim GM von Project Suicide).
  if (story) {
    const gesperrt = new Set(
      [...gemieden.rassen, ...gemieden.klassen, ...gemieden.eigenschaften, ...gemieden.unterklassen, ...ausgeschlossen.rassen, ...ausgeschlossen.klassen, ...ausgeschlossen.eigenschaften, ...ausgeschlossen.unterklassen].map(lc),
    );
    const ohneGesperrte = (l: string[]) => l.filter((x) => !gesperrt.has(lc(x)));
    bevorzugt.rassen = ohneGesperrte(bevorzugt.rassen);
    bevorzugt.klassen = ohneGesperrte(bevorzugt.klassen);
    bevorzugt.eigenschaften = ohneGesperrte(bevorzugt.eigenschaften);
    bevorzugt.unterklassen = ohneGesperrte(bevorzugt.unterklassen);
  }
  const z: string[] = [`Team: ${team.name}`];
  if (p?.strategySummary) z.push(`Story: ${String(p.strategySummary)}`);
  if (p?.fantasyTheme || p?.loreTheme) z.push(`Thema: ${[p?.fantasyTheme, p?.loreTheme].filter(Boolean).join(" / ")}`);
  if (p?.buyStyle) z.push(`Kaufstil: ${String(p.buyStyle)}`);
  if (p?.rosterStyle) z.push(`Kaderstil: ${String(p.rosterStyle)}`);
  const neigung = (name: string, v: unknown) => (v ? `${name} ${String(v)}` : "");
  const neigungen = [neigung("Stars", p?.prefersStars), neigung("Tiefe", p?.prefersDepth), neigung("Allrounder", p?.prefersAllrounders), neigung("Spezialisten", p?.prefersSpecialists), neigung("Ausgabelust", p?.spendAggression), neigung("Sparsamkeit", p?.saveDiscipline)].filter(Boolean);
  if (neigungen.length) z.push(`Neigungen: ${neigungen.join(", ")}`);
  if (gm) z.push(`GM-Typ: ${(gm.profile as { archetype?: string } | undefined)?.archetype ?? "?"}`);
  if (identitaet) z.push(`Teamwerte: POW ${identitaet.pow}, SPE ${identitaet.spe}, MEN ${identitaet.men}, SOC ${identitaet.soc}; Ambition ${identitaet.ambition}; Wunschkader ${identitaet.playerMin}-${identitaet.playerOpt}`);
  const zeile = (titel: string, v: string[]) => (v.length ? `${titel}: ${[...new Set(v)].join(", ")}` : "");
  for (const l of [
    zeile("Vorliebe-Liste (Rassen)", bevorzugt.rassen),
    zeile("Vorliebe-Liste (Klassen)", bevorzugt.klassen),
    zeile("Vorliebe-Liste (Unterklassen)", bevorzugt.unterklassen),
    zeile("Vorliebe-Liste (Eigenschaften)", bevorzugt.eigenschaften),
    zeile("Vorliebe-Liste (Gesinnung)", bevorzugt.gesinnung.map(gesinnungKlartext)),
    zeile("Meiden-Liste (Rassen)", gemieden.rassen),
    zeile("Meiden-Liste (Klassen)", gemieden.klassen),
    zeile("Meiden-Liste (Unterklassen)", gemieden.unterklassen),
    zeile("Meiden-Liste (Eigenschaften)", gemieden.eigenschaften),
    zeile("Meiden-Liste (Gesinnung)", gemieden.gesinnung.map(gesinnungKlartext)),
    zeile("Harte No-Gos", gemieden.hardNoGos),
    zeile("AUSGESCHLOSSEN (Unterklassen, nie wählen)", ausgeschlossen.unterklassen),
    zeile("AUSGESCHLOSSEN (Eigenschaften, nie wählen)", ausgeschlossen.eigenschaften),
    zeile("AUSGESCHLOSSEN (Rassen, nie wählen)", ausgeschlossen.rassen),
    zeile("AUSGESCHLOSSEN (Klassen, nie wählen)", ausgeschlossen.klassen),
    zeile("AUSGESCHLOSSEN (Gesinnung, nie wählen)", ausgeschlossen.gesinnung.map(gesinnungKlartext)),
  ])
    if (l) z.push(l);
  if (ziel) {
    z.push(
      `Team-Fit-Matrix (Themen-Ziel, ${ziel.strictness}): Zielanteil ${Math.round(ziel.targetShare * 100)} %, Mindestanteil ${Math.round(ziel.minimumShare * 100)} %; ` +
        `Primär-Tags ${ziel.primaryThemeTags.join("/") || "-"}; Sekundär ${ziel.secondaryThemeTags.join("/") || "-"}; Weich ${ziel.softPreferredTags.join("/") || "-"}; Meiden ${ziel.avoidTags.join("/") || "-"}`,
    );
  }
  return { teamId, text: z.join("\n"), bevorzugt, gemieden, ausgeschlossen };
}

/** Finanzlage, Vorstand-Freigabe, Vorstandsziele und Kaderziel: das, was ein menschlicher Manager auf seinen eigenen Seiten sieht. */
export function teamLage(gs: GameState, teamId: string, plan: { optTarget: number; ruecklage: number }): string {
  const team = gs.teams.find((t) => t.teamId === teamId);
  const zeilen: string[] = [];
  zeilen.push(`Kasse ${r1(team?.cash ?? 0)} C; Rücklage laut Plan ${r1(plan.ruecklage)} C; Wunschkader ${plan.optTarget}.`);
  try {
    const rahmen = kaufRahmen(gs, teamId);
    const s = rahmen.stand;
    zeilen.push(
      rahmen.gedeckelt
        ? `Vorstand: Freigabe für Ablösen ${r1(s.nochFrei)} C frei von ${r1(s.freigegebenGesamt)} C (ausgegeben ${r1(s.ausgegeben)} C)${s.vertrauen != null ? `, Vertrauen ${r1(s.vertrauen)}` : ""}. ${s.grund}`
        : `Vorstand: noch keine harte Sperre (Saison 1), das Geld ist die Kasse abzüglich Rücklage${s.vertrauen != null ? `; Vertrauen ${r1(s.vertrauen)}` : ""}.`,
    );
  } catch {
    /* ohne Vorstandsangaben weiter */
  }
  try {
    const uebersicht = buildTeamObjectiveOverview(gs);
    const ziele = uebersicht.objectives.filter((o) => o.teamId === teamId).slice(0, 6);
    const vertrauen = uebersicht.boardConfidence[teamId]?.value;
    if (ziele.length > 0 || vertrauen != null) {
      zeilen.push(
        `Vorstandsziele${vertrauen != null ? ` (Vertrauen ${r1(vertrauen)})` : ""}: ` +
          (ziele.length > 0 ? ziele.map((o) => `${o.label}${o.targetValue != null ? ` (Ziel ${String(o.targetValue)})` : ""}`).join("; ") : "keine"),
      );
    }
  } catch {
    /* ohne Ziele weiter */
  }
  return zeilen.join("\n");
}

// ---------------------------------------------------------------------------------------------------------------
// Spieler: Sicht des Teams
// ---------------------------------------------------------------------------------------------------------------

/** Was dieses Team über einen Spieler weiß. `exakt` = eigener oder voll gescoutet (Stufe 5), nur dann Traits und exakte Werte. */
export function wissensStufe(kontext: KiSichtKontext | null, playerId: string): number {
  return kontext ? kiWissensStufe(kontext, playerId) : 5;
}

/** Wert als Bereich der Stufe (10er unbekannt, 5er beobachtet), bei Stufe 5 die exakte Zahl. */
export function wertAlsBereich(wert: number, stufe: number): string {
  const breite = kiNebelBreite(stufe);
  if (breite <= 1) return String(Math.round(wert));
  const von = Math.floor(wert / breite) * breite;
  return `${von}–${Math.min(100, von + breite - 1)}`;
}

function staerkenAusSicht(gs: GameState, sicht: Record<string, number>, stufe: number, n = 5): string {
  const namen = new Map((gs.disciplines ?? []).map((d) => [d.id, d.name]));
  return Object.entries(sicht)
    .filter(([, w]) => typeof w === "number")
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([id, w]) => `${namen.get(id) ?? id} ${wertAlsBereich(w, stufe)}`)
    .join(", ");
}

/** Eigener Spieler (exakt bekannt): wahre Werte. */
function staerkenEigen(gs: GameState, spieler: Player, n: number): string {
  const namen = new Map((gs.disciplines ?? []).map((d) => [d.id, d.name]));
  return Object.entries(spieler.disciplineRatings ?? {})
    .filter(([, w]) => typeof w === "number")
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([id, w]) => `${namen.get(id) ?? id} ${Math.round(w)}`)
    .join(", ");
}

/** Themen-Tags ohne Traits, solange die Traits dem Team nicht bekannt sind (sonst verriete ein Tag eine verdeckte Eigenschaft). */
function sichtbareTags(spieler: Player, traitsBekannt: boolean): Set<string> {
  if (traitsBekannt) return new Set(derivePlayerThemeTagsCached(spieler).playerThemeTags);
  return new Set(derivePlayerThemeTags({ ...spieler, traitsPositive: [], traitsNegative: [] }).playerThemeTags);
}

/** Steht der Spieler auf der Ausschluss-Liste des Teams? Eigenschaften zählen nur, wenn sie dem Team bekannt sind (Nebel). */
export function istAusgeschlossen(g: Geschichte, spieler: Player, traitsBekannt: boolean): boolean {
  const a = g.ausgeschlossen;
  const inListe = (l: string[], w: string) => l.some((x) => lc(x) === w);
  const traits = traitsBekannt ? [...(spieler.traitsPositive ?? []), ...(spieler.traitsNegative ?? [])].map(lc) : [];
  return (
    inListe(a.rassen, lc(spieler.race)) ||
    inListe(a.klassen, lc(spieler.className)) ||
    (spieler.subclasses ?? []).some((u) => inListe(a.unterklassen, lc(u))) ||
    traits.some((t) => inListe(a.eigenschaften, t)) ||
    gesinnungPasst(gesinnungsCode(spieler.alignment), new Set(a.gesinnung.map(lc)))
  );
}

export function storyUrteil(gs: GameState, g: Geschichte, spieler: Player, traitsBekannt: boolean): { primaer: boolean; bevorzugt: boolean; verstoss: boolean } {
  const team = gs.teams.find((t) => t.teamId === g.teamId)!;
  const ziel = getTeamThemeCompositionTarget(team);
  const tags = sichtbareTags(spieler, traitsBekannt);
  const treffer = (l: string[]) => l.filter((t) => tags.has(t)).length;
  const primaer = ziel ? treffer(ziel.primaryThemeTags) > 0 : false;
  const rasse = lc(spieler.race);
  const klasse = lc(spieler.className);
  const traits = traitsBekannt ? [...(spieler.traitsPositive ?? []), ...(spieler.traitsNegative ?? [])].map(lc) : [];
  const unter = (spieler.subclasses ?? []).map(lc);
  const gesinnung = gesinnungsCode(spieler.alignment);
  const inListe = (l: string[], w: string) => l.some((x) => lc(x) === w);
  const bevorzugt = inListe(g.bevorzugt.rassen, rasse) || inListe(g.bevorzugt.klassen, klasse) || unter.some((u) => inListe(g.bevorzugt.unterklassen, u)) || traits.some((t) => inListe(g.bevorzugt.eigenschaften, t)) || primaer;
  const verstoss =
    inListe(g.gemieden.rassen, rasse) ||
    inListe(g.gemieden.klassen, klasse) ||
    istAusgeschlossen(g, spieler, traitsBekannt) ||
    unter.some((u) => inListe(g.gemieden.unterklassen, u)) ||
    gesinnungPasst(gesinnung, new Set(g.gemieden.gesinnung.map(lc))) ||
    traits.some((t) => inListe(g.gemieden.eigenschaften, t)) ||
    inListe(g.gemieden.hardNoGos, rasse) ||
    inListe(g.gemieden.hardNoGos, klasse) ||
    (ziel ? treffer(ziel.avoidTags) > 0 && !primaer : false);
  return { primaer, bevorzugt, verstoss };
}

/**
 * CODE-PASSUNG eines Teams (0 bis 1) VOR der Frage an Claude: der Anteil der Spieler, die zur Team-Story passen (Vorliebe oder Themen-Treffer,
 * kein Verstoss), unter den bisherigen Draft-Picks des Teams UND den Favoriten, die der Code jetzt vorn hat. Naeherung fuer „passt das Team mit
 * der Code-KI zu seiner Story?“ (gemessen wird die Passung des fertigen Kaders erst nach dem Draft). Nur fuer die Einstellung „schwach“.
 */
export function codePassung(gs: GameState, g: Geschichte, spielerIds: readonly string[]): number | null {
  const spielerById = new Map(gs.players.map((p) => [p.id, p]));
  let passt = 0;
  let gezaehlt = 0;
  for (const id of new Set(spielerIds)) {
    const spieler = spielerById.get(id);
    if (!spieler) continue;
    // Die Passung ist eine interne Rechnung des Codes (kein Text an Claude): sie darf die wahren Eigenschaften benutzen.
    const u = storyUrteil(gs, g, spieler, true);
    gezaehlt += 1;
    if (u.bevorzugt && !u.verstoss) passt += 1;
  }
  return gezaehlt === 0 ? null : passt / gezaehlt;
}

function kandidatZeile(
  gs: GameState,
  g: Geschichte,
  kontext: KiSichtKontext | null,
  optik: Map<string, string> | null,
  rang: number,
  k: LigaDraftKiBewertung["top"][number],
  spielerById: Map<string, Player>,
): string {
  const s = spielerById.get(k.playerId)!;
  const stufe = wissensStufe(kontext, s.id);
  const traitsBekannt = stufe >= 5;
  const ziel = getTeamThemeCompositionTarget(gs.teams.find((t) => t.teamId === g.teamId)!);
  const tags = sichtbareTags(s, traitsBekannt);
  const gezaehlt = (l: string[] | undefined) => (l ?? []).filter((t) => tags.has(t));
  const fit = ziel
    ? `Themen-Tags: passend [${gezaehlt(ziel.primaryThemeTags).join(",") || "-"}] eher passend [${gezaehlt(ziel.secondaryThemeTags).join(",") || "-"}] meiden [${gezaehlt(ziel.avoidTags).join(",") || "-"}]`
    : "Themen-Tags: kein Themen-Ziel";
  const grundArt = k.grund.art;
  const grundText =
    grundArt === "star"
      ? "Star"
      : grundArt === "bedarf"
        ? `Bedarf (${gs.disciplines.find((d) => d.id === (k.grund as { disziplinId: string }).disziplinId)?.name ?? (k.grund as { disziplinId: string }).disziplinId})`
        : grundArt === "preis_leistung"
          ? "Preis-Leistung"
          : "Kadertiefe";
  const eig = traitsBekannt
    ? [...(s.traitsPositive ?? []).slice(0, 3).map((t) => `+${t}`), ...(s.traitsNegative ?? []).slice(0, 3).map((t) => `−${t}`)].join(" ") || "keine auffälligen"
    : "unbekannt (nicht voll gescoutet)";
  const u = storyUrteil(gs, g, s, traitsBekannt);
  const hinweis = [u.primaer ? "Themen-Tag passt" : "", u.bevorzugt && !u.primaer ? "passt zur Vorliebe-Liste" : "", u.verstoss ? "auf der Meiden-Liste" : ""].filter(Boolean).join(", ");
  const sub = (s.subclasses ?? []).slice(0, 3).join("/");
  const o = optik?.get(s.id);
  return (
    `#${rang} [${s.id}] ${s.name} | ${s.className}${sub ? ` (${sub})` : ""} | ${s.race} | ${s.gender} | ${s.alignment} | MW ${r1(k.marketValue)} | Gehalt ${r2(k.salary)}` +
    ` | Stärken (${stufe >= 5 ? "exakt" : "Bereiche"}): ${staerkenAusSicht(gs, k.sicht, stufe, 5)} | Eigenschaften: ${eig} | ${fit}` +
    `${hinweis ? ` | Hinweis: ${hinweis}` : ""} | Einordnung der Logik: ${grundText}${o ? ` | Optik: ${o.slice(0, 300)}` : ""}`
  );
}

function kaderText(gs: GameState, teamId: string, spielerById: Map<string, Player>): string {
  const kader = gs.rosters.filter((r) => r.teamId === teamId).map((r) => spielerById.get(r.playerId)).filter((s): s is Player => !!s);
  if (kader.length === 0) return "Noch niemand im Kader.";
  return kader.map((s) => `${s.name} (${s.className}, ${s.race}, MW ${r1(preisWertFuer(gs, s))}; ${staerkenEigen(gs, s, 2)})`).join("; ");
}

/** Der Block „Team“ eines Auftrags (Draft, später Kauf und Verkauf): Story, Rolle, Lage. */
export function baueTeamBlock(gs: GameState, teamId: string, plan: { optTarget: number; ruecklage: number }, geschichte?: Geschichte): string {
  const g = geschichte ?? teamGeschichte(gs, teamId);
  const rolle = rollenText(teamId);
  return `${g.text}${rolle ? `\n\nRolle des Teams (Vorgabe des Spielleiters, gilt für deine Wahl): ${rolle}` : ""}\n\nLage:\n${teamLage(gs, teamId, plan)}`;
}

/** Favoritenliste ohne Ausgeschlossene (Death Peaches, Project Suicide); bleiben weniger als drei, bleibt die Liste unverändert (nie leer fragen). */
export function kandidatenOhneAusschluss(
  gs: GameState,
  g: Geschichte,
  kontext: KiSichtKontext | null,
  top: LigaDraftKiBewertung["top"],
  spielerById: Map<string, Player>,
): LigaDraftKiBewertung["top"] {
  const hatAusschluss = Object.values(g.ausgeschlossen).some((l) => l.length > 0);
  if (!hatAusschluss) return top;
  const rest = top.filter((k) => {
    const s = spielerById.get(k.playerId);
    return !s || !istAusgeschlossen(g, s, wissensStufe(kontext, s.id) >= 5);
  });
  return rest.length >= 3 ? rest : top;
}

export function baueDraftAuftrag(input: { gameState: GameState; teamId: string; bewertung: LigaDraftKiBewertung; pickNr: number; gesamtNr: number; geschichte?: Geschichte }): string {
  const { gameState: gs, teamId, bewertung } = input;
  const optik = ladeOptik();
  const g = input.geschichte ?? teamGeschichte(gs, teamId);
  const kontext = baueKiSichtKontext(gs, teamId);
  const spielerById = new Map(gs.players.map((p) => [p.id, p]));
  return (
    `${baueTeamBlock(gs, teamId, bewertung, g)}\n\nStand: Pick ${input.pickNr} dieses Teams (Gesamt-Pick ${input.gesamtNr}).\n` +
    `Bisheriger Kader: ${kaderText(gs, teamId, spielerById)}${optik ? "\n(Optik-Beschreibungen sind angegeben.)" : ""}\n\nFavoritenliste (Reihenfolge der Logik, #1 = beste):\n` +
    kandidatenOhneAusschluss(gs, g, kontext, bewertung.top, spielerById)
      .map((k, idx) => kandidatZeile(gs, g, kontext, optik, idx + 1, k, spielerById))
      .join("\n")
  );
}
