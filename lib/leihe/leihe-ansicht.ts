/**
 * LEIHE, ANSICHT UND ZUEGE (KM6). Nur Server: der Browser zeigt, was hier gerechnet wird; gebucht wird nur ueber `leiheZug`.
 * Fremde Marktwerte bleiben eine Spanne (`marktwertSichtVon`); Gebuehr und Kaufoption sind Preise der Gegenseite und stehen genau da.
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { pronomen } from "@/lib/text/pronomen";
import type { GameState, LeihBuch, Player } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { gmPortraetPfad } from "@/lib/foundation/gm-aussehen";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { getTeamPlayerMax } from "@/lib/foundation/roster-limits";
import { istKiTeam, klubStufe, klubWert } from "@/lib/klub/klub-beziehung";
import { geldText, spielerName, teamName } from "@/lib/klub/klub-handel-lesen";
import {
  einsatzBild,
  fuehreLeiheAus,
  leiheEinsaetze,
  geliehene,
  kaufOptionMindestens,
  kaufOptionSperre,
  leihBuchVon,
  LEIHE_ZAHLEN,
  leihbarSperre,
  leiheFenster,
  leiheKosten,
  leiheUnterMenschenErlaubt,
  leiheWegSperre,
  mitLeihBuch,
  pruefeLeihe,
  ruefeZurueck,
  spielerWill,
  verliehene,
  zieheKaufOption,
  type LeiheBedingungen,
  type LeiheKosten,
} from "@/lib/leihe/leihe";
import {
  AUSLAND_LEIHE_KADER_MAX,
  auslandKlubsMitPlatz,
  auslandKlub,
  auslandLeiheMoeglich,
  insAuslandVerliehen,
  leiheSicht,
  spielStufe,
} from "@/lib/leihe/leihe-ausland";
import { kiLeihHartesNein, kiLeihUrteil, LEIHE_KI } from "@/lib/leihe/leihe-ki";
import { auslandKlubName, istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { auslandsGm } from "@/lib/schatten/auslands-gm";
import { marktwertAnzeigeText } from "@/lib/marktwert/marktwert-anzeige";
import { marktwertSichtVon } from "@/lib/marktwert/marktwert-sicht";
import { marktwertFuerId } from "@/lib/marktwert/marktwert-spielstand";
import { vorstandGibtAbloeseFrei } from "@/lib/market/kauf-reserve";
import { leiheAktivFuer } from "@/lib/resolve/leihe";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { scoutFundWissensStufe, sichtbarerBereich } from "@/lib/scouting/scout-auftraege";
import { baueScoutKaderKontext, scoutKaderWirkung } from "@/lib/scouting/scout-kaderwirkung";

export type LeiheRichtung = "leihen" | "verleihen";

export type LeiheWunsch = {
  richtung?: LeiheRichtung;
  playerId?: string | null;
  dauer?: "winter" | "saisonende";
  gehaltsAnteil?: number;
  einsatzVersprechen?: boolean;
  kaufOption?: boolean;
  /** Ausgehandelter Preis der Kaufoption und der Leihgebühr; ohne Angabe der Listenpreis. */
  kaufOptionPreis?: number;
  gebuehr?: number;
  rueckruf?: boolean;
};

type Spieler = { id: string; geschlecht: string | null; name: string; bild: string | null; alter: number | null; marktwert: string; einsaetze: string | null; staerkste: string | null; sperre: string | null; nichtHin?: boolean };

export type LeiheAnsicht = {
  partner: { teamId: string; name: string; manager: string; bild: string | null; logo: string | null; stufe: string; mensch: boolean };
  ich: { teamId: string; name: string };
  fenster: "sommer" | "winter" | null;
  richtung: LeiheRichtung;
  spieler: Spieler[];
  wahl: (Spieler & { bringt: string | null }) | null;
  /** Partner im Ausland: bis Saisonende, ohne Rückruf. */
  ausland: boolean;
  /** Ins Ausland verleihen: die Klubs, bei denen der gewählte Spieler spielen würde. */
  klubWahl: Array<{ teamId: string; name: string; satz: string }>;
  /** Das letzte Wort des KI-Managers; `null` bei Mitspielern. */
  antwort: { art: "offen" | "ja" | "gegen" | "nein"; spruch: string } | null;
  bedingungen: { gebuehr: number; dauer: "winter" | "saisonende"; gehaltsAnteil: number; einsatzVersprechen: boolean; kaufOption: number | null; rueckruf: boolean; winterMoeglich: boolean; optionPreis: number | null };
  kosten: (LeiheKosten & { haelfte: number; apron: string }) | null;
  kader: { ausleiher: string; eigene: number; max: number; plaetze: number; geliehen: Array<{ name: string; bild: string | null; geliehen: boolean }> };
  /** Warum der Knopf gesperrt ist (in Worten). */
  sperre: string | null;
  laufend: Array<{ playerId: string; name: string; richtung: LeiheRichtung; klub: string; bis: string; einsaetze: string; rueckruf: boolean; kaufOption: number | null; optionGezogen: boolean; optionSperre: string | null }>;
  angebote: Array<{ id: string; satz: string; eigen: boolean }>;
  meldung: string | null;
};

/** Wie genau `ich` die Werte dieses Spielers sieht: eigene ganz, fremde nach Scouting-Wissen. */
function wissen(gameState: GameState, ich: string, verleiher: string, playerId: string): number {
  return verleiher === ich ? 5 : scoutFundWissensStufe(gameState, ich, playerId);
}

function staerksteDisziplin(gameState: GameState, ich: string, verleiher: string, p: Player): string | null {
  const stufe = wissen(gameState, ich, verleiher, p.id);
  const nebelAus = isScoutingNebelAus(gameState);
  let beste: { name: string; wert: number } | null = null;
  for (const d of gameState.disciplines ?? []) {
    const roh = p.disciplineRatings?.[d.id];
    if (typeof roh !== "number") continue;
    const sicht = sichtbarerBereich(roh, stufe, nebelAus);
    const wert = (sicht.von + sicht.bis) / 2;
    if (!beste || wert > beste.wert) beste = { name: d.name, wert };
  }
  return beste?.name ?? null;
}

/** Was er dem Ausleiher bringt: die Disziplin mit dem groessten Sprung in der Liga, nie ein Wert von ihm selbst. */
function bringtText(gameState: GameState, ich: string, verleiher: string, ausleiher: string, playerId: string): string | null {
  const p = gameState.players.find((x) => x.id === playerId);
  if (!p || !gameState.disciplines?.length) return null;
  const zeilen = scoutKaderWirkung(baueScoutKaderKontext(gameState, ausleiher), p, wissen(gameState, ich, verleiher, playerId), isScoutingNebelAus(gameState));
  const bei = ausleiher === ich ? "Bei euch" : `Bei ${teamName(gameState, ausleiher)}`;
  const sprung = (z: (typeof zeilen)[number]) => z.liga.vorher - (z.liga.nachherBest + z.liga.nachherSchlecht) / 2;
  const beste = [...zeilen].sort((a, b) => sprung(b) - sprung(a) || a.kaderBest - b.kaderBest)[0];
  if (!beste) return null;
  if (sprung(beste) <= 0) return `${bei} bringt ${pronomen(p).er} in keiner Disziplin einen Platz in der Liga.`;
  const platz = beste.liga.nachherBest === beste.liga.nachherSchlecht ? `${beste.liga.nachherBest}` : `${beste.liga.nachherBest} bis ${beste.liga.nachherSchlecht}`;
  return `${bei} im ${beste.name} Platz ${platz} statt ${beste.liga.vorher}`;
}

function spielerKarte(gameState: GameState, ich: string, verleiher: string, playerId: string): Spieler {
  const p = gameState.players.find((x) => x.id === playerId)!;
  const bild = einsatzBild(gameState, playerId);
  return {
    id: playerId,
    geschlecht: p.gender ?? null,
    name: p.name,
    bild: getPlayerPortraitBrowserUrl(playerId, p.portraitUrl, p.portraitPath, { variant: "preview" }) ?? null,
    alter: alterVonSpieler(gameState, playerId) ?? null,
    marktwert: `${marktwertAnzeigeText(marktwertSichtVon(gameState, ich, p))} C`,
    einsaetze: bild ? `${bild.einsaetze} von ${bild.von}, ${bild.wann}` : null,
    staerkste: staerksteDisziplin(gameState, ich, verleiher, p),
    sperre: leihbarSperre(gameState, verleiher, playerId),
  };
}

function bedingungenAus(gameState: GameState, w: LeiheWunsch, ich: string, gegen: string, playerId: string): LeiheBedingungen {
  const richtung = w.richtung ?? "leihen";
  const fenster = leiheFenster(gameState);
  const ausland = istAuslandKlubId(gegen);
  const dauer = w.dauer === "winter" && fenster === "sommer" && !ausland ? "winter" : "saisonende";
  const [verleiher, ausleiher] = richtung === "leihen" ? [gegen, ich] : [ich, gegen];
  const anteil = Math.round(Math.max(LEIHE_ZAHLEN.anteilMin, Math.min(1, w.gehaltsAnteil ?? LEIHE_KI.anteil)) * 10) / 10;
  const optionPreis = dauer === "winter" ? null : Math.ceil(Math.max(marktwertFuerId(gameState, playerId) * LEIHE_KI.optionAufschlag, kaufOptionMindestens(gameState, playerId)));
  return { verleiherTeamId: verleiher, ausleiherTeamId: ausleiher, playerId, dauer, gehaltsAnteil: anteil, einsatzVersprechen: w.einsatzVersprechen ?? false, kaufOption: w.kaufOption ? (w.kaufOptionPreis ?? optionPreis) : null, rueckruf: !ausland && (w.rueckruf ?? false), ...(w.gebuehr != null ? { gebuehr: w.gebuehr } : {}) };
}

export function sperreFuer(gameState: GameState, ich: string, gegen: string, b: LeiheBedingungen): string | null {
  const grund = pruefeLeihe(gameState, b);
  if (grund) return grund;
  const sofort = leiheKosten(gameState, b).sofort;
  if (ich === b.ausleiherTeamId && sofort > 0 && !vorstandGibtAbloeseFrei(gameState, ich, sofort)) return `Der Vorstand gibt ${geldText(sofort)} dafür nicht frei.`;
  if (!istKiTeam(gameState, gegen) && !(leiheUnterMenschenErlaubt(gameState, ich) && leiheUnterMenschenErlaubt(gameState, gegen))) return "Ein delegiertes Team schließt mit Menschen keine Leihen.";
  if (!spielerWill(gameState, b.ausleiherTeamId, b.playerId)) return `${spielerName(gameState, b.playerId)} will spielen und sieht dort keine Chance.`;
  return istKiTeam(gameState, gegen) ? kiLeihHartesNein(gameState, ich, b) : null;
}

function laufende(gameState: GameState, ich: string): LeiheAnsicht["laufend"] {
  const imAusland = insAuslandVerliehen(gameState).filter((r) => r.leihe!.verleiherTeamId === ich);
  return [...geliehene(gameState, ich), ...verliehene(gameState, ich), ...imAusland].map((r) => {
    const l = r.leihe!;
    const meinLeihspieler = r.teamId === ich;
    const e = einsatzBild(gameState, r.playerId);
    // Verliehen heisst nicht bei euch: seine Einsaetze im Ausland kommen aus dessen Wertung, auch wenn noch keine drei Spieltage gewertet sind.
    const dort = istAuslandKlubId(r.teamId) ? leiheEinsaetze(gameState, r.playerId, r.leihe!.abSpieltag) : null;
    return {
      playerId: r.playerId,
      name: spielerName(gameState, r.playerId),
      richtung: meinLeihspieler ? ("leihen" as const) : ("verleihen" as const),
      klub: teamName(gameState, meinLeihspieler ? l.verleiherTeamId : r.teamId),
      bis: l.dauer === "winter" ? "bis zum Winter" : "bis Saisonende",
      einsaetze: dort && dort.spieltage > 0 ? `${dort.einsaetze} von ${dort.spieltage} Einsätzen` : e && e.wann === "diese Saison" ? `${e.einsaetze} von ${e.von} Einsätzen` : "noch keine Wertung",
      rueckruf: !meinLeihspieler && l.rueckruf && leiheFenster(gameState) === "winter",
      kaufOption: meinLeihspieler ? l.kaufOption : null,
      optionGezogen: Boolean(l.optionGezogen),
      optionSperre: meinLeihspieler && l.kaufOption && !l.optionGezogen ? kaufOptionSperre(gameState, r) : null,
    };
  });
}

/** `gegen` = "ausland": der erste Klub, bei dem der gewünschte eigene Spieler spielen würde. */
export const AUSLAND_WAHL = "ausland";
const KLUB_WAHL_ANZAHL = 6;

/** Auslandsklubs, die diesen eigenen Spieler nehmen könnten und bei denen er unter die besten 10 käme; die mit dem besten Platz zuerst. */
function auslandsZieleFuer(gameState: GameState, ich: string, playerId: string | null): LeiheAnsicht["klubWahl"] {
  if (!auslandLeiheMoeglich(gameState) || !playerId) return [];
  const alle = auslandKlubsMitPlatz(gameState, ich, playerId, LEIHE_ZAHLEN.brauchtIhn);
  const passende = alle.filter((z) => {
    const sicht = leiheSicht(gameState, z.k.id);
    return !sperreFuer(sicht, ich, z.k.id, bedingungenAus(sicht, { richtung: "verleihen" }, ich, z.k.id, playerId));
  });
  // Sagt keiner zu, bleiben die besten stehen, als Absage gekennzeichnet: das Fenster nennt dann den Grund.
  return (passende.length ? passende : alle)
    .slice(0, KLUB_WAHL_ANZAHL)
    .map((z) => ({ teamId: z.k.id, name: auslandKlubName(z.k.id) ?? z.k.id, satz: `Liga ${z.k.liga}, dort Nummer ${z.rang} im Kader${passende.length ? "" : " · sagt ab"}` }));
}

export function leiheAnsicht(echterStand: GameState, ich: string, gegenWunsch: string, w: LeiheWunsch = {}, meldung: string | null = null, verhandeln = false): LeiheAnsicht | null {
  if (!leiheAktivFuer(echterStand) && geliehene(echterStand, ich).length + verliehene(echterStand, ich).length === 0) return null;
  const gegen = gegenWunsch === AUSLAND_WAHL ? (auslandsZieleFuer(echterStand, ich, w.playerId ?? null)[0]?.teamId ?? "") : gegenWunsch;
  const ausland = istAuslandKlubId(gegen);
  if (ausland && !auslandLeiheMoeglich(echterStand)) return null;
  const gameState = leiheSicht(echterStand, gegen);
  const meinTeam = gameState.teams.find((t) => t.teamId === ich);
  const team = gameState.teams.find((t) => t.teamId === gegen);
  if (!meinTeam || !team || ich === gegen) return null;
  const richtung = w.richtung ?? (leiheWegSperre(gameState, gegen, ich) && !leiheWegSperre(gameState, ich, gegen) ? "verleihen" : "leihen");
  const [verleiher, ausleiher] = richtung === "leihen" ? [gegen, ich] : [ich, gegen];
  const mensch = !istKiTeam(gameState, gegen);
  const gm = mensch || ausland ? null : getTeamGeneralManager(gameState, gegen);
  const klubGm = ausland ? auslandsGm(auslandKlub(echterStand, gegen)?.gm) : undefined;
  const weg = leiheWegSperre(gameState, verleiher, ausleiher);
  const kader = gameState.rosters.filter((r) => r.teamId === verleiher && !r.leihe);
  const spieler = weg
    ? []
    : kader
        .map((r) => spielerKarte(gameState, ich, verleiher, r.playerId))
        .sort((a, b) => Number(Boolean(a.sperre)) - Number(Boolean(b.sperre)) || (a.alter ?? 99) - (b.alter ?? 99) || (a.name < b.name ? -1 : 1));
  // Wer dort keine Chance sieht, sagt es schon in der Liste (29.12.), nicht erst nach einem Angebot.
  if (!weg) for (const s of spieler) if (!s.sperre && !spielerWill(gameState, ausleiher, s.id)) s.nichtHin = true;
  // Ohne eigene Wahl steht der erste Spieler vorne, mit dem die Leihe wirklich klappen würde, nicht nur der erste verleihbare.
  const klappt = (id: string) => !sperreFuer(gameState, ich, gegen, bedingungenAus(gameState, { ...w, richtung }, ich, gegen, id));
  const playerId =
    spieler.find((s) => s.id === w.playerId)?.id ?? (spieler.find((s) => !s.sperre && klappt(s.id)) ?? spieler.find((s) => !s.sperre))?.id ?? null;
  // Ausgehandelte Preise gelten nur fuer den Spieler, ueber den geredet wurde.
  const preise = playerId === w.playerId ? w : { ...w, gebuehr: undefined, kaufOptionPreis: undefined };
  let b = playerId ? bedingungenAus(gameState, { ...preise, richtung }, ich, gegen, playerId) : null;
  const pr = pronomen(gameState.players.find((x) => x.id === playerId));
  let antwort: LeiheAnsicht["antwort"] = mensch
    ? null
    : { art: "offen", spruch: richtung === "leihen" ? `Macht mir ein Angebot. Sitzt ${pr.er} bei uns nur herum, hat keiner etwas davon.` : `Wenn der Preis stimmt, nehmen wir ${pr.ihn}.` };
  // Ein Nein steht schon vor dem Verhandeln fest: der Manager sagt dann den Grund, nicht „nehmen wir“.
  const hart = b && !mensch ? kiLeihHartesNein(gameState, ich, b) : null;
  if (hart) antwort = { art: "nein", spruch: hart };
  if (b && !mensch && verhandeln) {
    const urteil = kiLeihUrteil(gameState, ich, b);
    antwort = { art: urteil.art, spruch: urteil.spruch };
    if (urteil.art === "gegen") b = urteil.vorschlag;
  }
  // Steht die Absage schon fest (29.12.), bittet niemand mehr um ein Angebot: will der Spieler nicht, sagt es der Manager samt Grund,
  // bei anderen Sperren (Kasse, Vorstand) steht nur der Grund am Knopf.
  const sperre = weg ?? (b ? sperreFuer(gameState, ich, gegen, b) : "Hier ist gerade niemand zu verleihen.");
  if (b && sperre && antwort && antwort.art !== "nein") antwort = spielerWill(gameState, b.ausleiherTeamId, b.playerId) ? null : { art: "nein", spruch: sperre };
  const k = b ? leiheKosten(gameState, b) : null;
  const borrowerTeam = gameState.teams.find((t) => t.teamId === ausleiher);
  const max = istAuslandKlubId(ausleiher) ? AUSLAND_LEIHE_KADER_MAX - LEIHE_ZAHLEN.plaetze : getTeamPlayerMax(borrowerTeam, gameState.teamIdentities?.find((i) => i.teamId === ausleiher));
  const bild = (id: string, gelehnt: boolean) => {
    const p = gameState.players.find((x) => x.id === id);
    return { name: p?.name ?? id, bild: p ? (getPlayerPortraitBrowserUrl(id, p.portraitUrl, p.portraitPath, { variant: "preview" }) ?? null) : null, geliehen: gelehnt };
  };
  const karte = spieler.find((s) => s.id === playerId) ?? null;
  return {
    partner: { teamId: gegen, name: team.name, manager: klubGm?.name ?? gm?.profile.name ?? team.name, bild: klubGm ? gmPortraetPfad(klubGm.id) : gm ? gmPortraetPfad(gm.assignment.gmId) : null, logo: ausland ? (team.logoPath ?? null) : (getTeamLogoBrowserUrl(gegen, team.logoPath) ?? null), stufe: mensch ? "Mitspieler" : klubStufe(klubWert(gameState, gegen, ich)), mensch },
    ausland,
    klubWahl: ausland && richtung === "verleihen" ? auslandsZieleFuer(echterStand, ich, playerId) : [],
    ich: { teamId: ich, name: meinTeam.name },
    fenster: leiheFenster(gameState),
    richtung,
    spieler,
    wahl: karte ? { ...karte, bringt: bringtText(gameState, ich, verleiher, ausleiher, karte.id) } : null,
    antwort,
    bedingungen: {
      gebuehr: k?.gebuehr ?? 0,
      dauer: b?.dauer ?? "saisonende",
      gehaltsAnteil: b?.gehaltsAnteil ?? LEIHE_KI.anteil,
      einsatzVersprechen: b?.einsatzVersprechen ?? false,
      kaufOption: b?.kaufOption ?? null,
      rueckruf: b?.rueckruf ?? false,
      winterMoeglich: leiheFenster(gameState) === "sommer" && !ausland,
      optionPreis: b && b.dauer === "saisonende" ? bedingungenAus(gameState, { ...w, richtung, kaufOption: true }, ich, gegen, b.playerId).kaufOption : null,
    },
    kosten: k ? { ...k, haelfte: Math.round(k.gebuehr * 50) / 100, apron: `${pr.Sein()} Gehalt zählt beim Ausleiher nicht für 1st Apron und 2nd Apron.` } : null,
    kader: {
      ausleiher: teamName(gameState, ausleiher),
      eigene: gameState.rosters.filter((r) => r.teamId === ausleiher && !r.leihe).length,
      max,
      plaetze: LEIHE_ZAHLEN.plaetze,
      geliehen: [
        ...geliehene(gameState, ausleiher).map((r) => bild(r.playerId, true)),
        ...(playerId ? [bild(playerId, true)] : []),
      ].slice(0, LEIHE_ZAHLEN.plaetze),
    },
    sperre,
    laufend: laufende(echterStand, ich),
    angebote: leihBuchVon(gameState)
      .angebote.filter((a) => a.status === "offen" && a.seasonId === gameState.season.id && (a.vonTeamId === ich || a.anTeamId === ich))
      .map((a) => ({
        id: a.id,
        eigen: a.vonTeamId === ich,
        satz: `${teamName(gameState, a.verleiherTeamId)} verleiht ${spielerName(gameState, a.playerId)} an ${teamName(gameState, a.ausleiherTeamId)}, ${a.dauer === "winter" ? "bis zum Winter" : "bis Saisonende"}, ${Math.round(a.gehaltsAnteil * 100)} % Gehalt${a.einsatzVersprechen ? ", mit Einsatz-Versprechen" : ""}${a.kaufOption ? `, Kaufoption ${a.kaufOption} C` : ""}.`,
      })),
    meldung,
  };
}

export type LeiheAktion = "vorschlagen" | "annehmen" | "ablehnen" | "rueckruf" | "kaufoption";
export type LeiheErgebnis = { ok: true; gameState: GameState; meldung: string } | { ok: false; grund: string };

/** Alle Zuege eines Menschen. `ich` ist vorher als Besitz geprueft (Route). */
export function leiheZug(gameState: GameState, ich: string, aktion: LeiheAktion, input: { gegenTeamId?: string; wunsch?: LeiheWunsch; angebotId?: string; playerId?: string }): LeiheErgebnis {
  if (aktion === "rueckruf" || aktion === "kaufoption") {
    const r = aktion === "rueckruf" ? ruefeZurueck(gameState, ich, input.playerId ?? "") : zieheKaufOption(gameState, ich, input.playerId ?? "");
    const pr = pronomen(gameState.players.find((p) => p.id === input.playerId));
    return r.ok ? { ...r, meldung: aktion === "rueckruf" ? `${pr.Er} ist zurück.` : `Gezogen. ${pr.Er} bleibt ab der neuen Saison.` } : r;
  }
  const buch = leihBuchVon(gameState);
  const mitAngebot = (stand: GameState, angebote: LeihBuch["angebote"]) => mitLeihBuch(stand, { ...leihBuchVon(stand), angebote: angebote.slice(-40) });
  if (aktion === "annehmen" || aktion === "ablehnen") {
    const a = buch.angebote.find((x) => x.id === input.angebotId && x.status === "offen" && x.seasonId === gameState.season.id);
    if (!a || (a.anTeamId !== ich && !(aktion === "ablehnen" && a.vonTeamId === ich))) return { ok: false, grund: "Das Angebot liegt nicht mehr auf dem Tisch." };
    const setze = (stand: GameState, status: "angenommen" | "abgelehnt") => mitAngebot(stand, leihBuchVon(stand).angebote.map((x) => (x.id === a.id ? { ...x, status } : x)));
    if (aktion === "ablehnen") return { ok: true, gameState: setze(gameState, "abgelehnt"), meldung: "Abgesagt." };
    const grund = sperreFuer(gameState, ich, a.vonTeamId, a);
    if (grund) return { ok: false, grund };
    return { ok: true, gameState: setze(fuehreLeiheAus(gameState, a), "angenommen"), meldung: "Abgemacht." };
  }
  const gegen = input.gegenTeamId ?? "";
  const w = input.wunsch ?? {};
  const sicht = leiheSicht(gameState, gegen);
  if (!w.playerId || !sicht.teams.some((t) => t.teamId === gegen) || gegen === ich) return { ok: false, grund: "Erst einen Spieler wählen." };
  const b = bedingungenAus(sicht, w, ich, gegen, w.playerId);
  const grund = sperreFuer(sicht, ich, gegen, b);
  if (grund) return { ok: false, grund };
  if (!istKiTeam(sicht, gegen)) {
    if (buch.angebote.some((a) => a.status === "offen" && a.vonTeamId === ich && a.playerId === b.playerId)) return { ok: false, grund: "Dein Vorschlag liegt schon dort." };
    const id = `leihangebot-${gameState.season.id}-${buch.angebote.length + 1}-${ich}`;
    return { ok: true, gameState: mitAngebot(gameState, [...buch.angebote, { id, vonTeamId: ich, anTeamId: gegen, ...b, seasonId: gameState.season.id, status: "offen" }]), meldung: "Dein Vorschlag liegt jetzt bei deinem Mitspieler." };
  }
  const urteil = kiLeihUrteil(sicht, ich, b);
  if (urteil.art !== "ja") return { ok: false, grund: urteil.spruch };
  return { ok: true, gameState: fuehreLeiheAus(gameState, b), meldung: `Abgemacht. ${spielerName(gameState, b.playerId)} ${ich === b.ausleiherTeamId ? "spielt jetzt bei dir" : `spielt jetzt für ${teamName(gameState, gegen)}`}.` };
}
