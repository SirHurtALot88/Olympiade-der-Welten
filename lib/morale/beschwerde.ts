/**
 * DAS GESPRAECH, DIE FOLGEN (28.12., Lebendige Welt Schritt 5, Teil "gespraech-zwei"): Aufschub, Presse-Anstoss, Wechselwunsch und
 * der heimliche Abschied. Vergleich: `beschwerde-vergleich.ts`, Brief: `lib/ereignisse/katalog-beschwerde.ts`.
 *
 * Alles ausser dem stillen Zaehler des heimlichen Abschieds und dem Wunsch selbst wird aus Buch und Kader abgeleitet. Rein, ohne Zufall.
 */
import { beziehungFuer, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState, WechselwunschEintrag } from "@/lib/data/olyDataTypes";
import { bucheMoral, zusageFenster } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, aktuellerSpieltag, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { saat } from "@/lib/ereignisse/helfer";
import { BESCHWERDE_NR } from "@/lib/ereignisse/katalog-beschwerde";
import type { EreignisEintrag, EreignisZusage } from "@/lib/ereignisse/typen";
import { bauPosition } from "@/lib/facilities/facility-bauzeit";
import { beschwerdenIm, charakterVon, gespraechZweiAktiv } from "@/lib/morale/beschwerde-vergleich";
import { wunschSchwelle } from "@/lib/morale/moral-verhalten";
import { getContractIntent } from "@/lib/morale/player-morale-service";
import { wortDesKlubs } from "@/lib/wechsel/zwei-ja-spielstand";

export const AUFSCHUB = {
  /** So viele Spieltage mehr. */
  spieltage: 3,
  gebaeude: 4,
  /** Ab diesem Wert stimmt er zu. */
  schwelle: 50,
  /** Moral, wenn er ablehnt. */
  moralNein: -4,
  /** Auch ein angenommener Aufschub kostet etwas Vertrauen. */
  moralJa: -2,
} as const;

/** So viele Spieltage mit Zeichen, bevor aus dem heimlichen Umsehen ein Wunsch wird. */
export const HEIMLICH_SPIELTAGE = 4;

export type AufschubErgebnis = { ok: true; angenommen: boolean; satz: string; gameState: GameState } | { ok: false; grund: string; gameState: GameState };

/** Wie gern er wartet: Vertrauen (Wort des Managers), Moral, Charakter und die echte Kassenlage. */
export function aufschubNeigung(gameState: GameState, teamId: string, playerId: string): { wert: number; knapp: boolean } {
  const player = gameState.players.find((p) => p.id === playerId);
  const w = player ? charakterVon(player).werte : null;
  const moral = gameState.playerMoraleState?.find((m) => m.playerId === playerId && m.teamId === teamId)?.morale ?? 60;
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const gehalt = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId)?.salary ?? 0;
  const knapp = kasse < gehalt;
  const wert =
    50 +
    (moral - 55) +
    (wortDesKlubs(gameState, teamId) ?? 0) * 20 +
    (w ? (w.LOY - 50) * 0.4 + (w.TEA - 50) * 0.2 - (w.EHR - 50) * 0.2 : 0) +
    (knapp ? -30 : kasse >= 3 * gehalt ? 10 : 0);
  return { wert: Math.round(wert), knapp };
}

/** Einmal je Versprechen um Geduld bitten. */
export function bitteUmAufschub(gameState: GameState, input: { teamId: string; eintragId: string }): AufschubErgebnis {
  const nein = (grund: string): AufschubErgebnis => ({ ok: false, grund, gameState });
  if (!gespraechZweiAktiv(gameState)) return nein("Einen Aufschub gibt es in diesem Spiel nicht.");
  const eintrag = ereignisEintraege(gameState).find((e) => e.id === input.eintragId && e.teamId === input.teamId);
  const z = eintrag?.zusage;
  if (!eintrag || !z || z.status !== "offen" || eintrag.seasonId !== aktuelleSaisonId(gameState)) return nein("Da ist kein offenes Versprechen.");
  if (z.kabine || z.bedingung || z.nurSpieltag) return nein("Diese Zusage lässt sich nicht verschieben.");
  if (z.aufschub) return nein("Um Aufschub wurde schon gebeten.");
  const laenge = gameState.season.matchdayIds?.length || 20;
  if (!z.gebaeude && z.bisSpieltag >= laenge) return nein("Die Saison ist zu Ende.");

  const { wert, knapp } = aufschubNeigung(gameState, input.teamId, z.spielerId);
  const angenommen = wert >= AUFSCHUB.schwelle;
  const fenster = zusageFenster(gameState, 1, aktuellerSpieltag(gameState));
  const neu: EreignisZusage = !angenommen
    ? { ...z, aufschub: "nein" }
    : {
        ...z,
        aufschub: "ja",
        bisSpieltag: Math.min(laenge, Math.max(z.bisSpieltag, fenster.abSpieltag) + (z.gebaeude ? AUFSCHUB.gebaeude : AUFSCHUB.spieltage)),
        ...(z.gebaeude ? { gebaeude: { ...z.gebaeude, fristPos: Math.max(z.gebaeude.fristPos, bauPosition(gameState)) + AUFSCHUB.gebaeude } } : {}),
      };
  let stand = mitEreignisBuch(gameState, ereignisEintraege(gameState).map((e) => (e.id === eintrag.id ? { ...e, zusage: neu } : e)));
  const name = gameState.players.find((p) => p.id === z.spielerId)?.name ?? "Der Spieler";
  stand = bucheAufschub(stand, eintrag, z.spielerId, name, angenommen);
  const satz = angenommen
    ? `${name} wartet bis Spieltag ${neu.bisSpieltag}.`
    : knapp
      ? "„Kannst du überhaupt noch mein Gehalt zahlen?“"
      : "„Du hast es versprochen. Dabei bleibt es.“";
  return { ok: true, angenommen, satz, gameState: stand };
}

/** Der Abzug steht als eigener Bericht im Buch, damit die Moral ihn so lange sieht wie jede andere Antwort. */
function bucheAufschub(gameState: GameState, eintrag: EreignisEintrag, playerId: string, name: string, angenommen: boolean): GameState {
  const punkte = angenommen ? AUFSCHUB.moralJa : AUFSCHUB.moralNein;
  const spieltag = aktuellerSpieltag(gameState);
  const bericht: EreignisEintrag = {
    id: `${eintrag.id}:aufschub`,
    katalogNr: eintrag.katalogNr,
    ebene: "spieler",
    absender: "kabine",
    art: "bericht",
    pflicht: false,
    nachtrag: true,
    platz: "nachtrag",
    standardOptionId: null,
    fristSpieltage: null,
    teamId: eintrag.teamId,
    spielerId: playerId,
    seasonId: eintrag.seasonId,
    spieltag,
    matchdayId: gameState.season.matchdayIds?.[spieltag - 1] ?? "",
    titel: angenommen ? `Aufschub: ${name}` : `Kein Aufschub: ${name}`,
    antwort: { optionId: "aufschub", von: "ki", spieltag, wirkung: [{ art: "moral", spielerIds: [playerId], punkte, wer: name }] },
  };
  return mitEreignisBuch(bucheMoral(gameState, [playerId], punkte), [...ereignisEintraege(gameState), bericht]);
}

export type Geplatzt = { eintragId: string; teamId: string; playerId: string; seasonId: string; spieltag: number; stark: boolean; wortbruch: boolean; erledigt: boolean };

/** Geplatzte Gespraeche dieser Saison: ein Nein (am Brief), oder das daraus gegebene Wort wurde gebrochen (an der Zusage). */
export function geplatzteGespraeche(gameState: GameState): Geplatzt[] {
  const saison = aktuelleSaisonId(gameState);
  const alle = ereignisEintraege(gameState);
  return alle.flatMap((e) => {
    const wortbruch = e.zusage?.beschwerde === true && e.zusage.status === "gebrochen";
    const nein = e.katalogNr === BESCHWERDE_NR && e.art !== "bericht" && e.antwort?.optionId === "nein";
    const playerId = wortbruch ? e.zusage!.spielerId : e.spielerId;
    if (e.seasonId !== saison || !playerId || (!wortbruch && !nein)) return [];
    // Die Staerke des Grunds steht am Brief; nach einem Saisonwechsel kann er aus der Vorsaison sein.
    const brief = nein ? e : alle.filter((b) => b.teamId === e.teamId && b.spielerId === playerId && b.beschwerde).at(-1);
    return [{ eintragId: e.id, teamId: e.teamId, playerId, seasonId: saison, spieltag: e.spieltag, stark: Boolean(brief?.beschwerde?.stark), wortbruch, erledigt: e.beschwerdeErledigt === true }];
  });
}

/**
 * Wie laut er sein muss (hoeherer Wert aus Rampenlicht und Aggressivitaet), damit er nach einem geplatzten Gespraech redet:
 * je schwerer der Grund, desto weniger. Stille (ruhig oder treu) reden nie.
 */
export const PRESSE_LAUT = { wortbruch: 50, stark: 55, mittel: 70 } as const;

/** PRESSE (Zeitung: `lib/season/menschen/presse.ts`): wer nach einem geplatzten Gespraech mit dem Boten redet. */
export function presseAnstoesse(gameState: GameState): Geplatzt[] {
  if (!gespraechZweiAktiv(gameState)) return [];
  return geplatzteGespraeche(gameState).filter((g) => {
    const player = gameState.players.find((p) => p.id === g.playerId);
    if (!player) return false;
    const c = charakterVon(player);
    const ab = g.wortbruch ? PRESSE_LAUT.wortbruch : g.stark ? PRESSE_LAUT.stark : PRESSE_LAUT.mittel;
    return !c.ruhig && Math.max(c.werte.RAM, c.werte.AGG) >= ab;
  });
}

/**
 * ZEICHEN vor dem heimlichen Abschied, fuer die Anzeige (Profil, Kabine). Sie wachsen mit den Spieltagen; etwa jeder zehnte Fall
 * bleibt ohne jedes Zeichen.
 */
export function abgangsZeichen(gameState: GameState, teamId: string, playerId: string): string[] {
  if (!gespraechZweiAktiv(gameState)) return [];
  const w = gameState.seasonState.wechselWuensche?.find((e) => e.teamId === teamId && e.playerId === playerId && e.beschwerde === "heimlich");
  if (!w || saat(`zeichen|${aktuelleSaisonId(gameState)}|${teamId}|${playerId}`) % 10 === 0) return [];
  const name = gameState.players.find((p) => p.id === playerId)?.name ?? "Der Spieler";
  const freund = gameState.rosters.find((r) => r.teamId === teamId && r.playerId !== playerId && beziehungFuer(spielerBeziehungenVon(gameState), playerId, r.playerId) >= 30);
  const freundName = freund && gameState.players.find((p) => p.id === freund.playerId)?.name;
  return [
    `${name} weicht dir aus.`,
    "In der Kabine ist es still um den Platz daneben.",
    freundName ? `${freundName} druckst herum, wenn die Rede darauf kommt.` : "Hinter den Kulissen hört man, es gebe Anrufe von anderen Klubs.",
  ].slice(0, Math.max(1, Math.min(3, w.tief)));
}

/** Nach dem gewerteten Spieltag: Aufschub der KI, Wunsch nach geplatztem Gespraech, heimliches Umsehen. */
export function beschwerdenNachSpieltag(gameState: GameState, input: { matchdayId: string; gewertet: number; istKi: (teamId: string) => boolean }): GameState {
  if (!gespraechZweiAktiv(gameState, input.matchdayId)) return gameState;
  let stand = kiAufschub(gameState, input);
  const seasonId = stand.seasonState.seasonId;
  const bisher = stand.seasonState.wechselWuensche ?? [];
  const wuensche = new Map(bisher.map((w) => [`${w.teamId}|${w.playerId}`, w]));
  const absicht = new Set<string>();
  const behoben = new Set<string>();
  const seit = `${seasonId}:${input.matchdayId}`;

  const gelesen = new Set<string>();
  for (const g of geplatzteGespraeche(stand)) {
    // Jedes geplatzte Gespraech zaehlt genau einmal: ein erledigter Wunsch kommt nicht ohne neuen Anlass zurueck.
    if (g.erledigt) continue;
    gelesen.add(g.eintragId);
    const player = stand.players.find((p) => p.id === g.playerId);
    const key = `${g.teamId}|${g.playerId}`;
    if (!player || wuensche.get(key)?.seit || !stand.rosters.some((r) => r.teamId === g.teamId && r.playerId === g.playerId)) continue;
    // Ein gebrochenes Wort reicht immer; ein Nein nur bei starkem Grund und wenig Bindung.
    if (!g.wortbruch && !(g.stark && charakterVon(player).werte.LOY < 50)) continue;
    wuensche.set(key, { playerId: g.playerId, teamId: g.teamId, tief: 0, seit, beschwerde: "offen" });
    absicht.add(g.playerId);
  }
  if (gelesen.size) {
    stand = mitEreignisBuch(stand, ereignisEintraege(stand).map((e) => (gelesen.has(e.id) ? { ...e, beschwerdeErledigt: true as const } : e)));
  }

  for (const team of stand.teams) {
    const funde = beschwerdenIm(stand, team.teamId, input.gewertet);
    const heimlich = funde.filter((f) => f.stufe === "heimlich");
    const eigene = [...wuensche.values()].filter((w) => w.teamId === team.teamId && w.beschwerde);
    // Grund behoben und wieder zufrieden: der Wunsch faellt weg.
    for (const w of eigene) {
      if (funde.some((f) => f.playerId === w.playerId)) continue;
      const player = stand.players.find((p) => p.id === w.playerId);
      const moral = stand.playerMoraleState?.find((m) => m.playerId === w.playerId && m.teamId === w.teamId)?.morale;
      if (!w.seit || (player && moral != null && moral >= wunschSchwelle(player) + 4)) {
        wuensche.delete(`${w.teamId}|${w.playerId}`);
        if (w.seit) behoben.add(w.playerId);
      }
    }
    // Hoechstens einer je Klub sieht sich heimlich um.
    const laeuft = eigene.find((w) => w.beschwerde === "heimlich" && wuensche.has(`${w.teamId}|${w.playerId}`));
    const wer = laeuft?.playerId ?? heimlich.find((f) => !wuensche.get(`${team.teamId}|${f.playerId}`)?.seit)?.playerId;
    if (!wer || laeuft?.seit) continue;
    const tief = (laeuft?.tief ?? 0) + 1;
    const reif = tief >= HEIMLICH_SPIELTAGE;
    wuensche.set(`${team.teamId}|${wer}`, { playerId: wer, teamId: team.teamId, tief, seit: reif ? seit : null, beschwerde: "heimlich" });
    if (reif) absicht.add(wer);
  }

  const neu: WechselwunschEintrag[] = [...wuensche.values()];
  if (JSON.stringify(neu) === JSON.stringify(bisher)) return stand;
  stand = { ...stand, seasonState: { ...stand.seasonState, wechselWuensche: neu } };
  // "Denkt an Abschied" tragen nur Spieler, deren Wunsch wirklich noch offen ist.
  const offen = new Set(neu.filter((w) => w.seit != null).map((w) => w.playerId));
  if (absicht.size || behoben.size) {
    stand = {
      ...stand,
      playerMoraleState: (stand.playerMoraleState ?? []).map((m) => {
        if (m.contractIntent === "refuses_extension") return m;
        if (absicht.has(m.playerId) && offen.has(m.playerId)) return { ...m, contractIntent: "considering_exit" as const };
        const player = behoben.has(m.playerId) && !offen.has(m.playerId) ? stand.players.find((p) => p.id === m.playerId) : undefined;
        return player ? { ...m, contractIntent: getContractIntent(m.morale, player) } : m;
      }),
    };
  }
  return stand;
}

/** Ein KI-Klub, der sein Wort halten will, bittet vor dem letzten Spieltag der Frist einmal um Aufschub. */
function kiAufschub(gameState: GameState, input: { gewertet: number; istKi: (teamId: string) => boolean }): GameState {
  const saison = aktuelleSaisonId(gameState);
  let stand = gameState;
  for (const e of ereignisEintraege(gameState)) {
    const z = e.zusage;
    if (!z?.beschwerde || z.status !== "offen" || z.aufschub || z.haelt === false || e.seasonId !== saison || !input.istKi(e.teamId)) continue;
    const eng = z.gebaeude ? z.gebaeude.fristPos - bauPosition(stand) <= 1 : input.gewertet + 1 >= z.bisSpieltag && z.stand < z.einsaetze && !z.gespraech;
    if (eng) stand = bitteUmAufschub(stand, { teamId: e.teamId, eintragId: e.id }).gameState;
  }
  return stand;
}
