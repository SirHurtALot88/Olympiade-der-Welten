/**
 * KABINEN-BRIEFE (M6): die Versprechen aus der Kabine abrechnen. Ausgang und Folgen stehen als eigener Bericht im Postfach, damit Moral und
 * Beziehung sichtbar gebucht sind (auch nach dem Saisonwechsel, wo der alte Brief nicht mehr zaehlt). Jedes Versprechen genau einmal.
 */
import { meldeZusageEnde } from "@/lib/ereignisse/zusage-ende";
import type { GameState } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, ereignisEintraege, istMerkliste, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { verhindertZwischen } from "@/lib/ereignisse/helfer";
import { KABINE_PAAR } from "@/lib/ereignisse/katalog-kabine-paare";
import { freundUnholbar, KABINE, zusammenAufgestellt } from "@/lib/ereignisse/katalog-kabine";
import type { EreignisEintrag, EreignisFolge, EreignisZusage, KabinenZusage } from "@/lib/ereignisse/typen";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";

type Ausgang = { status: "gehalten" | "gebrochen" | "entfallen"; titel: string; satz: string; folgen: EreignisFolge[] };

const imKader = (gs: GameState, teamId: string, playerId: string) => gs.rosters.some((r) => r.teamId === teamId && r.playerId === playerId);
const nameVon = (gs: GameState, playerId: string) => gs.players.find((p) => p.id === playerId)?.name ?? playerId;
const moral = (spielerId: string, punkte: number, wer: string, grund?: string): EreignisFolge => ({ art: "moral", spielerIds: [spielerId], punkte, wer, ...(grund ? { grund } : {}) });
const entfallen: Ausgang = { status: "entfallen", titel: "", satz: "", folgen: [] };

/** Hat der Klub dem Spieler ein Angebot gemacht (egal mit welchem Ausgang)? */
function angebotGemacht(gs: GameState, teamId: string, playerId: string): boolean {
  const s = gs.seasonState;
  return (
    (s.angebote ?? []).some((a) => a.kaeuferTeamId === teamId && a.playerId === playerId) ||
    (s.vorvertraege ?? []).some((v) => v.zielTeamId === teamId && v.playerId === playerId) ||
    (s.kaufVormerkungen ?? []).some((v) => v.teamId === teamId && v.playerId === playerId)
  );
}

function ausgangHolen(gs: GameState, e: EreignisEintrag, z: EreignisZusage, k: Extract<KabinenZusage, { art: "holen" }>, gewertet: number): Ausgang | "offen" | "angebot" {
  const fragt = z.spielerId;
  const wer = nameVon(gs, fragt);
  if (imKader(gs, e.teamId, k.freundId)) {
    const zugesagt = k.ziel === "kader";
    const punkte = zugesagt ? z.gehalten : KABINE.merkenMoral + 1;
    const folgen: EreignisFolge[] = [
      moral(fragt, punkte, wer, zugesagt ? "du hast Wort gehalten" : "der Freund ist da"),
      moral(k.freundId, punkte, k.freund),
      ...(zugesagt ? [{ art: "beziehung" as const, wer: `${wer} und ${k.freund}:`, paare: [{ a: fragt, b: k.freundId, punkte: KABINE.zusageBeziehung }] }] : []),
    ];
    return { status: "gehalten", titel: zugesagt ? `Du hast Wort gehalten: ${k.freund} ist da` : `${k.freund} ist da`, satz: `${wer} hatte ${k.freund} genannt. Jetzt stehen beide im selben Kader.`, folgen };
  }
  if (!imKader(gs, e.teamId, fragt)) return entfallen;
  const alt = e.seasonId !== aktuelleSaisonId(gs);
  const mitte = mittelSpieltagNummer(gs);
  const vorbei = alt || (k.fenster === "mitte" && mitte != null && gewertet >= mitte + 1);
  const geboten = z.gespraech === true || angebotGemacht(gs, e.teamId, k.freundId);
  if (!vorbei) return geboten && !z.gespraech ? "angebot" : "offen";
  // Wer ein Angebot gemacht hat und leer ausging, hat sein Wort nicht gebrochen. Ebenso, wenn der Freund gar nicht zu holen ist.
  if (geboten || freundUnholbar(gs, e.teamId, k.freundId)) return entfallen;
  const punkte = k.ziel === "kader" ? z.gebrochen : KABINE.merkenOhneAngebot;
  return {
    status: "gebrochen",
    titel: k.ziel === "kader" ? `Versprechen gebrochen: ${k.freund} kommt nicht` : `${wer} wartet nicht länger`,
    satz: `${wer} hatte ${k.freund} genannt. Ein Angebot kam nie.`,
    folgen: [moral(fragt, punkte, wer, k.ziel === "kader" ? "dein Wort galt nicht" : "hat auf ein Angebot gewartet")],
  };
}

function ausgangGetrennt(gs: GameState, e: EreignisEintrag, z: EreignisZusage, k: Extract<KabinenZusage, { art: "getrennt" }>, gewertet: number): Ausgang | "offen" {
  const wer = nameVon(gs, z.spielerId);
  const beziehung = (punkte: number): EreignisFolge => ({ art: "beziehung", wer: `${wer} und ${k.partner}:`, paare: [{ a: z.spielerId, b: k.partnerId, punkte }] });
  if (e.seasonId !== aktuelleSaisonId(gs)) return entfallen;
  if (gewertet < z.abSpieltag) return "offen";
  for (let t = z.abSpieltag; t <= Math.min(gewertet, z.bisSpieltag); t += 1) {
    if (!zusammenAufgestellt(gs, e.teamId, z.spielerId, k.partnerId, t).length) continue;
    return {
      status: "gebrochen",
      titel: `Versprechen gebrochen: ${wer} stand neben ${k.partner}`,
      satz: `Du hattest ${wer} zugesagt, dass ${wer} und ${k.partner} nicht in derselben Disziplin stehen. Am Spieltag ${t} standen beide dort.`,
      folgen: [moral(z.spielerId, z.gebrochen, wer, "dein Wort galt nicht"), beziehung(KABINE.getrenntBruchBeziehung)],
    };
  }
  if (!imKader(gs, e.teamId, z.spielerId) || !imKader(gs, e.teamId, k.partnerId)) return entfallen;
  if (gewertet < z.bisSpieltag) return "offen";
  return { status: "gehalten", titel: `Du hast Wort gehalten: ${wer}`, satz: `${wer} und ${k.partner} sind sich aus dem Weg gegangen, und die Luft ist raus.`, folgen: [beziehung(KABINE.getrenntGehalten)] };
}

/** „Gemeinsam auflaufen“ (T33): so oft standen beide im Fenster schon in derselben Disziplin, und ob jemand gefehlt hat. */
function standZusammen(gs: GameState, e: EreignisEintrag, z: EreignisZusage, partnerId: string, gewertet: number): EreignisZusage {
  if (e.seasonId !== aktuelleSaisonId(gs) || gewertet < z.abSpieltag) return z;
  let stand = 0;
  for (let t = z.abSpieltag; t <= Math.min(gewertet, z.bisSpieltag); t += 1) if (zusammenAufgestellt(gs, e.teamId, z.spielerId, partnerId, t).length) stand += 1;
  // Eine Sperre steht vor ihrem Spieltag im Konto und wird danach abgeraeumt: jeder Abschluss merkt sich, was noch kommt.
  const verhindert = z.verhindert || [z.spielerId, partnerId].some((id) => verhindertZwischen(gs, e.teamId, id, gewertet, z.bisSpieltag));
  return stand === z.stand && !!verhindert === !!z.verhindert ? z : { ...z, stand, ...(verhindert ? { verhindert: true } : {}) };
}

function ausgangZusammen(gs: GameState, e: EreignisEintrag, z: EreignisZusage, k: Extract<KabinenZusage, { art: "zusammen" }>, gewertet: number): Ausgang | "offen" {
  const wer = nameVon(gs, z.spielerId);
  if (e.seasonId !== aktuelleSaisonId(gs)) return entfallen;
  if (gewertet < z.abSpieltag) return "offen";
  if (z.stand >= z.einsaetze) {
    return {
      status: "gehalten",
      titel: `Du hast Wort gehalten: ${wer} und ${k.partner}`,
      satz: `${wer} und ${k.partner} standen zusammen auf der Liste, wie versprochen.`,
      folgen: [{ art: "beziehung", wer: `${wer} und ${k.partner}:`, paare: [{ a: z.spielerId, b: k.partnerId, punkte: KABINE_PAAR.zusammenBeziehung }] }],
    };
  }
  if (!imKader(gs, e.teamId, z.spielerId) || !imKader(gs, e.teamId, k.partnerId)) return entfallen;
  if (gewertet < z.bisSpieltag) return "offen";
  if (z.verhindert) return entfallen;
  return {
    status: "gebrochen",
    titel: `Versprechen gebrochen: ${wer} und ${k.partner}`,
    satz: `Du hattest ${wer} und ${k.partner} gemeinsame Einsätze zugesagt. Dazu kam es nicht.`,
    folgen: [moral(z.spielerId, z.gebrochen, wer, "dein Wort galt nicht"), moral(k.partnerId, z.gebrochen, k.partner, "dein Wort galt nicht")],
  };
}

/** Nach dem gewerteten Spieltag; `spieltag` ist der, vor dem der Bericht im Postfach liegt. KI-Berichte bleiben schlank. */
export function rechneKabineAb(gameState: GameState, input: { saveId: string; gewertet: number; spieltag: number; istKi: (teamId: string) => boolean }): GameState {
  const saison = aktuelleSaisonId(gameState);
  let stand = gameState;
  for (const e of ereignisEintraege(gameState)) {
    let z = e.zusage;
    if (!z?.kabine || z.status !== "offen") continue;
    if (z.kabine.art === "zusammen") {
      const neu = standZusammen(stand, e, z, z.kabine.partnerId, input.gewertet);
      if (neu !== z) stand = mitEreignisBuch(stand, ereignisEintraege(stand).map((x) => (x.id === e.id ? { ...x, zusage: neu } : x)));
      z = neu;
    }
    const k = z.kabine!;
    const ausgang =
      k.art === "holen" ? ausgangHolen(stand, e, z, k, input.gewertet) : k.art === "getrennt" ? ausgangGetrennt(stand, e, z, k, input.gewertet) : ausgangZusammen(stand, e, z, k, input.gewertet);
    if (ausgang === "offen") continue;
    const zusage: EreignisZusage = ausgang === "angebot" ? { ...z, gespraech: true } : { ...z, status: ausgang.status };
    stand = mitEreignisBuch(stand, ereignisEintraege(stand).map((x) => (x.id === e.id ? { ...x, zusage } : x)));
    if (ausgang === "angebot") continue;
    if (!ausgang.folgen.length) {
      // „Entfallen“ kurz melden (A6), nie an KI-Klubs.
      if (ausgang.status === "entfallen" && !input.istKi(e.teamId)) stand = meldeZusageEnde(stand, { eintrag: e, zusage: z, ende: "entfallen", punkte: 0, spieltag: input.spieltag });
      continue;
    }
    const id = `${e.id}:nachtrag`;
    const bericht: EreignisEintrag = {
      id,
      katalogNr: e.katalogNr,
      ebene: "spieler",
      absender: "kabine",
      art: "bericht",
      pflicht: false,
      teamId: e.teamId,
      spielerId: z.spielerId,
      partnerId: e.partnerId,
      seasonId: saison,
      spieltag: input.spieltag,
      matchdayId: stand.season.matchdayIds?.[input.spieltag - 1] ?? "",
      platz: "nachtrag",
      nachtrag: true,
      titel: ausgang.titel,
      text: [ausgang.satz],
      kacheln: [],
      optionen: [{ id: "nachtrag", label: istMerkliste(z) ? (ausgang.status === "gehalten" ? "Der Freund ist da" : "Kein Angebot gekommen") : ausgang.status === "gehalten" ? "Wort gehalten" : "Wort gebrochen", detail: "", folgen: ausgang.folgen }],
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
          const { text: _text, kacheln: _kacheln, optionen: _optionen, ...schlank } = x;
          return schlank;
        }),
      );
    }
  }
  return stand;
}
