/**
 * KLUB-HANDEL LESEN (KM5, Doku `docs/regeln/klub-gespraech.md`): was zwischen den Klubs gilt. Leicht und ohne Node-Kram,
 * läuft auch im Browser (Klub-Akte, Verhandlungstisch) und in `angebot-vorgang.ts`.
 */
import { auslandKlubName } from "@/lib/market/ausland-direktkauf";
import type { GameState, GespraechPosten, KlubAbmachung, KlubHandel, KlubAnruf } from "@/lib/data/olyDataTypes";
import { managerCharakterFuer } from "@/lib/ai/manager-charakter";
import { kiMerklisteFuerTeam } from "@/lib/ai/ki-merkliste-lesen";
import { istKiTeam } from "@/lib/klub/klub-beziehung";
import { klubGespraechAktivFuer } from "@/lib/resolve/klub-gespraech";
import { klubPaketAktivFuer } from "@/lib/resolve/klub-paket";
import { kalenderFuer } from "@/lib/season/saison-kalender";

export const leererKlubHandel = (): KlubHandel => ({ abmachungen: [], gefallen: [], anrufe: [], gespraeche: {}, berichte: [], wortbruch: [], verlauf: [] });

export function klubHandelVon(gameState: GameState): KlubHandel {
  return gameState.seasonState.klubHandel ?? leererKlubHandel();
}

export function mitHandel(gameState: GameState, handel: KlubHandel): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, klubHandel: handel } };
}

export function saisonNr(gameState: GameState): number {
  return Number(/(\d+)$/.exec(gameState.season.id)?.[1] ?? 1) || 1;
}

/** Die „Woche“, in der ein Klub höchstens einmal ernsthaft redet: die Kalenderwoche, ohne Kalender der Spieltag. */
export function gespraechsWoche(gameState: GameState): string {
  return `${gameState.season.id}|${kalenderFuer(gameState)?.aktuell.nr ?? gameState.season.currentMatchday}`;
}

/** Wie oft angerufen wird und wie lange ein Anruf gilt. `@stellschraube` */
export const KLUB_ANRUF = { abstandWochen: 3, jeSaison: 6, giltWochen: 2 } as const;
export const wochenNr = (woche: string) => Number(woche.split("|")[1] ?? 0);

/**
 * Ein Anruf um Geld (Kredit, Stundung) gilt nur in seiner Saison und `giltWochen` lang: der zugesagte Satz soll nicht
 * liegen bleiben, bis sich Stimmung und Leitzins geändert haben.
 */
export function geldAnrufVerfallen(gameState: GameState, a: Pick<KlubAnruf, "seasonNr" | "woche" | "gebe" | "bekomme">): boolean {
  if (![...a.gebe, ...a.bekomme].some((p) => p.art === "kredit" || p.art === "stundung" || p.art === "leihe" || p.art === "freundschaftsspiel")) return false;
  return a.seasonNr !== saisonNr(gameState) || wochenNr(gespraechsWoche(gameState)) - wochenNr(a.woche) >= KLUB_ANRUF.giltWochen;
}

/** Der Verlauf bleibt kurz; was nur KI-Klubs angeht, verdrängt nie die Einträge der Menschen. */
export function kuerzeVerlauf(gameState: GameState, verlauf: KlubHandel["verlauf"]): KlubHandel["verlauf"] {
  const nurKi = (v: KlubHandel["verlauf"][number]) => istKiTeam(gameState, v.a) && istKiTeam(gameState, v.b);
  const behalten = new Set([...verlauf.filter((v) => !nurKi(v)).slice(-60), ...verlauf.filter(nurKi).slice(-20)]);
  return verlauf.filter((v) => behalten.has(v));
}

export function teamName(gameState: GameState, teamId: string): string {
  return gameState.teams.find((t) => t.teamId === teamId)?.name ?? auslandKlubName(teamId) ?? teamId;
}

export function spielerName(gameState: GameState, playerId: string | null | undefined): string {
  return gameState.players.find((p) => p.id === playerId)?.name ?? "den Spieler";
}

export function geldText(wert: number): string {
  return `${wert.toLocaleString("de-DE", { maximumFractionDigits: 1 })} C`;
}

/** Ein Gespräch fragt die Merkliste je Spieler; sie hat tausende Zeilen, also je Stand und Klub einmal sortiert. */
const STUFEN = new WeakMap<object, Map<string, Map<string, 0 | 1 | 2 | 3>>>();

/** Stufe auf der KI-Merkliste: 0 = nicht drauf, 1 beobachtet, 2 interessiert, 3 Wunschziel. */
export function interesseStufe(gameState: GameState, teamId: string, playerId: string): 0 | 1 | 2 | 3 {
  let jeTeam = STUFEN.get(gameState.seasonState);
  if (!jeTeam) STUFEN.set(gameState.seasonState, (jeTeam = new Map()));
  let karte = jeTeam.get(teamId);
  if (!karte) jeTeam.set(teamId, (karte = new Map(kiMerklisteFuerTeam(gameState, teamId).map((e) => [e.playerId, e.stufe]))));
  return karte.get(playerId) ?? 0;
}

export function laufendeAbmachungen(gameState: GameState, a: string, b?: string): KlubAbmachung[] {
  const saison = saisonNr(gameState);
  return klubHandelVon(gameState).abmachungen.filter(
    (x) => x.status === "laeuft" && x.bisSaison >= saison && (b === undefined ? x.geberTeamId === a || x.nehmerTeamId === a : (x.geberTeamId === a && x.nehmerTeamId === b) || (x.geberTeamId === b && x.nehmerTeamId === a)),
  );
}

/** Hat dieser Klub schon so viele laufende Zusagen dieser Art, wie er verträgt? „Nicht bieten“ zählt nur beim Gebundenen. */
export function zusagenVoll(gameState: GameState, teamId: string, art: "nicht_abwerben" | "nicht_bieten", max: number): boolean {
  return laufendeAbmachungen(gameState, teamId).filter((a) => a.art === art && (art === "nicht_abwerben" || a.geberTeamId === teamId)).length >= max;
}

/** Welche Zusagen bricht ein Gebot von `kaeufer` für `playerId` beim Klub `verkaeufer`? */
export function brichtMitGebot(gameState: GameState, kaeufer: string, verkaeufer: string, playerId: string): KlubAbmachung | null {
  if (!klubGespraechAktivFuer(gameState)) return null;
  for (const a of laufendeAbmachungen(gameState, kaeufer)) {
    if (a.art === "nicht_abwerben" && (a.geberTeamId === verkaeufer || a.nehmerTeamId === verkaeufer)) return a;
    if (a.art === "nicht_bieten" && a.geberTeamId === kaeufer && a.playerId === playerId) return a;
  }
  return null;
}

/** Ein Draufgänger oder Hitzkopf bricht sein Wort für ein Wunschziel, selten und je Fall fest. */
export function kiBrichtWort(gameState: GameState, teamId: string, playerId: string, abmachungId: string): boolean {
  const charakter = managerCharakterFuer(gameState, teamId);
  if ((charakter !== "draufgaenger" && charakter !== "hitzkopf") || interesseStufe(gameState, teamId, playerId) < 3) return false;
  let h = 2166136261;
  for (const zeichen of `${abmachungId}|${playerId}`) h = Math.imul(h ^ zeichen.charCodeAt(0), 16777619) >>> 0;
  return h % 4 === 0;
}

/** KI-Gebot, das eine Zusage verbietet (dann wird es gar nicht erst angelegt). */
export function kiGebotGesperrt(gameState: GameState, kaeufer: string, verkaeufer: string, playerId: string): boolean {
  const a = brichtMitGebot(gameState, kaeufer, verkaeufer, playerId);
  return Boolean(a) && !kiBrichtWort(gameState, kaeufer, playerId, a!.id);
}

/** VORKAUFSRECHT: die Verkäufer-KI lässt ein fremdes Gebot eine Woche liegen, bis der Berechtigte (ein Mensch) davon gehört hat. */
export function vorkaufHaelt(gameState: GameState, angebot: { id: string; playerId: string; kaeuferTeamId: string; verkaeuferTeamId: string }): boolean {
  if (!klubGespraechAktivFuer(gameState)) return false;
  const woche = gespraechsWoche(gameState);
  return laufendeAbmachungen(gameState, angebot.verkaeuferTeamId).some(
    (a) =>
      a.art === "vorkaufsrecht" && a.geberTeamId === angebot.verkaeuferTeamId && a.playerId === angebot.playerId && a.nehmerTeamId !== angebot.kaeuferTeamId && !a.vorher.includes(angebot.id) &&
      ((!istKiTeam(gameState, a.nehmerTeamId) && (a.gemeldet?.[angebot.id] ?? woche) === woche) ||
        // Ist der Berechtigte mitgegangen, wartet das fremde Gebot hinter seinem.
        (gameState.seasonState.angebote ?? []).some((o) => o.seasonId === gameState.season.id && o.kaeuferTeamId === a.nehmerTeamId && o.playerId === a.playerId && o.status !== "abgelehnt" && o.status !== "verfallen" && o.status !== "zurueckgenommen")),
  );
}

/** Der Satz, der vor dem Klick warnt: „Damit brichst du dein Wort bei …“. */
export function wortbruchWarnung(gameState: GameState, meinTeamId: string, gegenTeamId: string, playerId: string, richtung: "kauf" | "verkauf", angebotKaeufer?: string | null): string | null {
  if (!klubGespraechAktivFuer(gameState)) return null;
  if (richtung === "kauf") {
    const a = brichtMitGebot(gameState, meinTeamId, gegenTeamId, playerId);
    if (!a) return null;
    const partner = a.geberTeamId === meinTeamId ? a.nehmerTeamId : a.geberTeamId;
    return `Damit brichst du dein Wort bei ${teamName(gameState, partner)}.`;
  }
  const woche = gespraechsWoche(gameState);
  const recht = laufendeAbmachungen(gameState, meinTeamId).find(
    (a) => a.art === "vorkaufsrecht" && a.geberTeamId === meinTeamId && a.playerId === playerId && a.nehmerTeamId !== (angebotKaeufer ?? gegenTeamId),
  );
  if (!recht) return null;
  const hatAntwort = istKiTeam(gameState, recht.nehmerTeamId) ? !kiGehtMit(gameState, recht) || Object.values(recht.gemeldet ?? {}).includes("frei") : Object.values(recht.gemeldet ?? {}).some((w) => w !== woche);
  return hatAntwort ? null : `Damit brichst du dein Wort bei ${teamName(gameState, recht.nehmerTeamId)}: sie haben ein Vorkaufsrecht.`;
}

/** Ein KI-Berechtigter geht nur mit, wenn er den Spieler selbst will. */
export function kiGehtMit(gameState: GameState, recht: KlubAbmachung): boolean {
  return Boolean(recht.playerId) && interesseStufe(gameState, recht.nehmerTeamId, recht.playerId!) >= 2;
}

export function postenText(gameState: GameState, posten: GespraechPosten): { titel: string; unter: string } {
  switch (posten.art) {
    case "geld":
      return { titel: `Geld ${geldText(posten.betrag)}`, unter: "sofort" };
    case "bericht":
      return { titel: `Bericht über ${spielerName(gameState, posten.playerId)}`, unter: "was das Scouting herausgefunden hat" };
    case "nicht_abwerben":
      return { titel: "Nicht abwerben", unter: "eine Saison, gilt für beide" };
    case "vorkaufsrecht":
      return { titel: `Vorkaufsrecht auf ${spielerName(gameState, posten.playerId)}`, unter: "jedes Gebot wird zuerst gemeldet, zwei Saisons" };
    case "nicht_bieten":
      return { titel: `Nicht bieten: ${spielerName(gameState, posten.playerId)}`, unter: "diese Saison" };
    case "gefallen":
      return posten.groesse === "klein"
        ? { titel: "Kleiner Gefallen", unter: klubPaketAktivFuer(gameState) ? "Bericht, Vortritt oder Leihe, zwei Saisons" : "ein Bericht, zwei Saisons einlösbar" }
        : { titel: "Großer Gefallen", unter: klubPaketAktivFuer(gameState) ? "Schützenhilfe, günstiger Kredit oder Rate später, zwei Saisons" : "eine Abmachung, zwei Saisons einlösbar" };
    case "kredit":
      return {
        titel: `Kredit ${geldText(posten.betrag)}`,
        unter: posten.zins != null ? `${Math.round(posten.zins * 1000) / 10} % je Saison, ${posten.laufzeit} Saisons`.replace(".", ",") : `${posten.laufzeit} Saisons`,
      };
    case "stundung":
      return { titel: "Eine Rate später", unter: "die nächste Rate fällt aus und kommt ans Ende" };
    case "leihe":
      return { titel: `Leihe: ${spielerName(gameState, posten.playerId)}`, unter: `${posten.dauer === "winter" ? "bis zum Winter" : "bis Saisonende"}, ${Math.round(posten.gehaltsAnteil * 100)} % Gehalt beim Ausleiher` };
    case "freundschaftsspiel":
      return { titel: "Freundschaftsspiel", unter: "vor der Saison, mit der zweiten Reihe" };
    case "einloesen":
    {
      const gross = klubHandelVon(gameState).gefallen.find((g) => g.id === posten.gefallenId)?.groesse === "gross";
      const neu = klubPaketAktivFuer(gameState);
      return { titel: "Gefallen einlösen", unter: gross ? (neu ? "Schützenhilfe, günstiger Kredit oder Rate später" : "eine Abmachung ohne Gegenleistung") : neu ? "Bericht, Vortritt oder Leihe ohne Gegenleistung" : "ein Bericht ohne Gegenleistung" };
    }
    case "schuetzenhilfe":
      return { titel: `Schützenhilfe gegen ${teamName(gameState, posten.rivaleTeamId)}`, unter: `beste freie Formkarte, Spieltag ${(gameState.season.matchdayIds ?? []).indexOf(posten.matchdayId) + 1}` };
  }
}

export function offeneGefallen(gameState: GameState, meinTeamId: string, gegenTeamId: string) {
  const saison = saisonNr(gameState);
  const offen = klubHandelVon(gameState).gefallen.filter((g) => g.status === "offen" && g.bisSaison >= saison);
  return {
    gut: offen.filter((g) => g.glaeubigerTeamId === meinTeamId && g.schuldnerTeamId === gegenTeamId),
    schuldig: offen.filter((g) => g.schuldnerTeamId === meinTeamId && g.glaeubigerTeamId === gegenTeamId),
  };
}

export function hatWortGebrochen(gameState: GameState, teamId: string): boolean {
  const saison = saisonNr(gameState);
  return klubHandelVon(gameState).wortbruch.some((w) => w.teamId === teamId && saison - w.seasonNr < 2);
}

export function offeneAnrufe(gameState: GameState, anTeamId: string) {
  return klubHandelVon(gameState).anrufe.filter((a) => a.anTeamId === anTeamId && a.status === "offen" && !geldAnrufVerfallen(gameState, a));
}
