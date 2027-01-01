/**
 * BACKSTAGE-VORFAELLE abrechnen (Wette S94, Formkarten-Wort S96) und die Antwort der KI. Jede Abrechnung genau einmal, als eigener
 * Bericht im Postfach; gezaehlt werden nur gebuchte Leistungen und wirklich gelegte Karten.
 */
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { BACKSTAGE, BACKSTAGE_NR } from "@/lib/ereignisse/katalog-backstage";
import type { BackstageSpiel, EreignisEintrag, EreignisFolge } from "@/lib/ereignisse/typen";
import { getTeamFormCardOptions } from "@/lib/lineups/legacy-lineup-modifiers";

type Ausgang = { titel: string; satz: string; folgen: EreignisFolge[] };

const nameVon = (gs: GameState, id: string) => gs.players.find((p) => p.id === id)?.name ?? id;
const moral = (id: string, punkte: number, wer: string): EreignisFolge => ({ art: "moral", spielerIds: [id], punkte, wer });
const zahl = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function wetteAusgang(gs: GameState, e: EreignisEintrag, w: Extract<BackstageSpiel, { typ: "wette" }>, gewertet: number): Ausgang | "offen" {
  if (gewertet < w.spieltag) return "offen";
  const matchdayId = gs.season.matchdayIds?.[w.spieltag - 1];
  const ergebnisse = new Set((gs.seasonState.matchdayResults ?? []).filter((r) => r.matchdayId === matchdayId && r.seasonId === gs.season.id).map((r) => r.id));
  const punkte = (id: string) => {
    const zeilen = (gs.seasonState.playerDisciplinePerformances ?? []).filter((z) => z.playerId === id && z.teamId === e.teamId && ergebnisse.has(z.matchdayResultId));
    return zeilen.length ? zeilen.reduce((s, z) => s + z.scoreContribution, 0) : null;
  };
  const pa = punkte(w.a);
  const pb = punkte(w.b);
  const [a, b] = [nameVon(gs, w.a), nameVon(gs, w.b)];
  if (pa == null || pb == null || pa === pb) {
    return { titel: `Die Wette ist geplatzt`, satz: pa == null || pb == null ? `${pa == null ? a : b} stand nicht auf dem Platz. Die Wette zählt nicht.` : `${a} und ${b} holen beide ${zahl(pa)}. Keiner schleppt etwas.`, folgen: [] };
  }
  const W = BACKSTAGE.wette;
  const [sieger, verlierer, ps, pv] = pa > pb ? [w.a, w.b, pa, pb] : [w.b, w.a, pb, pa];
  const knapp = !w.preis && ps - pv <= Math.max(Math.abs(ps), 1) * W.knappAnteil;
  const beziehung = w.preis ? W.preisBeziehung : knapp ? W.knappBeziehung : W.beziehung;
  return {
    titel: `${nameVon(gs, sieger)} gewinnt die Wette`,
    satz: `${nameVon(gs, sieger)} holt ${zahl(ps)}, ${nameVon(gs, verlierer)} holt ${zahl(pv)}. ${knapp ? "So knapp, dass beide plötzlich Respekt voreinander haben." : `${nameVon(gs, verlierer)} trägt seit heute Morgen zwei Taschen und spricht nicht darüber.`}`,
    folgen: [
      moral(sieger, w.preis ? W.preisSieger : W.sieger, nameVon(gs, sieger)),
      moral(verlierer, w.preis ? W.preisVerlierer : W.verlierer, nameVon(gs, verlierer)),
      { art: "beziehung", wer: `${a} und ${b}:`, paare: [{ a: w.a, b: w.b, punkte: beziehung }] },
    ],
  };
}

function karteAusgang(gs: GameState, e: EreignisEintrag, k: Extract<BackstageSpiel, { typ: "karte" }>, gewertet: number): Ausgang | "offen" | null {
  const name = nameVon(gs, k.spielerId);
  const gelegt = getTeamFormCardOptions({ gameState: gs, seasonId: e.seasonId, teamId: e.teamId }).some((x) => k.kartenIds.includes(x.id) && x.isUsed);
  const K = BACKSTAGE.karte;
  if (gelegt) return { titel: `Du hast Wort gehalten: ${name}`, satz: `Die Karte von ${name} liegt auf dem Tisch. In der Kabine ist das Thema durch.`, folgen: [moral(k.spielerId, K.gehalten, name)] };
  if (!gs.rosters.some((r) => r.teamId === e.teamId && r.playerId === k.spielerId)) return null;
  if (gewertet < k.bis) return "offen";
  return { titel: `Versprechen gebrochen: ${name}`, satz: `Du hattest ${name} eine Karte bis Spieltag ${k.bis} zugesagt. Sie liegt noch im Stapel.`, folgen: [moral(k.spielerId, K.gebrochen, name)] };
}

/** Nach dem gewerteten Spieltag; `spieltag` ist der, vor dem der Bericht im Postfach liegt. */
export function rechneBackstageAb(gameState: GameState, input: { saveId: string; gewertet: number; spieltag: number; istKi: (teamId: string) => boolean }): GameState {
  const saison = aktuelleSaisonId(gameState);
  let stand = gameState;
  for (const e of ereignisEintraege(gameState)) {
    if (e.seasonId !== saison || e.nachtrag || !e.antwort) continue;
    const spiel = e.antwort.wirkung.find((f) => f.art === "backstage");
    if (spiel?.art !== "backstage" || spiel.spiel.typ === "hinweis") continue;
    const id = `${e.id}:nachtrag`;
    if (ereignisEintraege(stand).some((x) => x.id === id)) continue;
    const ausgang = spiel.spiel.typ === "wette" ? wetteAusgang(stand, e, spiel.spiel, input.gewertet) : karteAusgang(stand, e, spiel.spiel, input.gewertet);
    if (ausgang === "offen" || !ausgang) continue;
    const bericht: EreignisEintrag = {
      id,
      katalogNr: e.katalogNr,
      ebene: "spieler",
      absender: "kabine",
      art: "bericht",
      pflicht: false,
      teamId: e.teamId,
      spielerId: e.spielerId,
      seasonId: saison,
      spieltag: input.spieltag,
      matchdayId: stand.season.matchdayIds?.[input.spieltag - 1] ?? "",
      platz: "nachtrag",
      nachtrag: true,
      titel: ausgang.titel,
      text: [ausgang.satz],
      kacheln: [],
      optionen: [{ id: "nachtrag", label: "Nachtrag", detail: "", zwang: true, folgen: ausgang.folgen }],
      standardOptionId: "nachtrag",
      fristSpieltage: null,
    };
    stand = mitEreignisBuch(stand, [...ereignisEintraege(stand), bericht]);
    stand = beantworteEreignis(stand, { eintragId: id, optionId: "nachtrag", von: "ki", saveId: input.saveId, spieltag: input.spieltag }).gameState;
    if (input.istKi(e.teamId)) {
      stand = mitEreignisBuch(
        stand,
        ereignisEintraege(stand).map((x) => {
          if (x.id !== id) return x;
          const { text: _t, kacheln: _k, optionen: _o, ...schlank } = x;
          return schlank;
        }),
      );
    }
  }
  return stand;
}

/** KI nach der Art ihres Sportchefs (Harmonie 0 bis 10). Delegierte Menschen: nie Geld, nie ein Wort. */
export function backstageKiOption(gameState: GameState, eintrag: EreignisEintrag, team: Team, delegierterMensch: boolean, harmonie: number): string | null {
  const gibt = new Set((eintrag.optionen ?? []).map((o) => o.id));
  const erste = (...ids: string[]) => ids.find((id) => gibt.has(id)) ?? null;
  switch (eintrag.katalogNr) {
    case BACKSTAGE_NR.wette:
      return erste(harmonie >= 6 ? "verbot" : "laufen");
    case BACKSTAGE_NR.gegner:
      return erste(harmonie >= 5 ? "vertrauen" : "verbot");
    case BACKSTAGE_NR.karte:
      return erste("begruenden");
    case BACKSTAGE_NR.preis:
      return erste(!delegierterMensch && (team.cash ?? 0) > 0 && harmonie >= 6 ? "hinter" : "kapitaen", "druck");
    case BACKSTAGE_NR.kurve:
      return erste("erklaeren");
    default:
      return null;
  }
}
