/**
 * TEAM-EREIGNISSE, zweiter Teil (22.12., Katalog docs/design/ereignis-katalog-21-12.md). Bauweise und Takt wie `katalog-team.ts`.
 * T11, T20 und T30 sind Berichte ohne Wahl, sie ersetzen nur die ruhige Woche.
 *
 * Abweichungen vom Katalog:
 *   T09      „eine Woche auf Mittel“ heisst: die Spieler trainieren ab sofort mittel (jederzeit aenderbar), es gibt keine befristete Stufe.
 *   T15      die Reparatur kostet genau so viel wie der Knopf beim Gebaeude. „Flicken“ hebt den Zustand auf 70, eine Frist gibt es nicht.
 *   T22      keine „Liga-Akte“ (gibt es noch nicht). Sticheln kostet stattdessen etwas Vertrauen beim Vorstand. Anlass ist eine Rote Karte.
 *   T24      nicht gebaut: haengt am Spieler-Ereignis S01 und wuerde nur dessen Haeufigkeit aendern, das selbst selten ist.
 *   T25      kein Versprechen ueber „Heimweh“ (nicht gebaut). Ein Einstand je Saison.
 *   T26      „eine Bitte mehr“ entfaellt, das Vorstandsgespraech kennt keine Zahl von Bitten.
 *   T27      die drei Namen kommen aus einer festen Liste (Saat), nicht aus Klubname und Rasse. Der Name taucht in den Fanbriefen T19 und T28 wieder auf.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { holeArenaStand, ligaRaenge } from "@/lib/arena/arena-stand";
import { eintragVon, beziehungsWert, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { c, kader, kassenKachel, saat, STADT, type KaderSpieler } from "@/lib/ereignisse/helfer";
import type { EreignisKontext, EreignisVorlage } from "@/lib/ereignisse/katalog";
import { beziehungFolge, derbyGegner, kapitaenVon, maskottchenNamen, maskottchenVon, rangZiel } from "@/lib/ereignisse/katalog-team";
import type { EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import { FACILITY_CATALOG_BY_ID, type FacilityId } from "@/lib/facilities/facility-catalog";
import { calculateFacilityMaintenanceCost } from "@/lib/facilities/facility-condition";
import { facilityLevelDefinitionFuer, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";
import { findeSpieltagsFixtures } from "@/lib/resolve/battle-mode-pps-duell";
import { buildTrainingModeDemandMap } from "@/lib/training/training-mode-demand-service";

const ZUSCHAUER = "an die Zuschauer";
const laengeVon = (gameState: GameState) => gameState.season.matchdayIds?.length || 20;

/** Hatte dieser Klub das Ereignis schon (in dieser Saison, oder mit `jeSpielstand` ueberhaupt)? */
function hatte(ctx: EreignisKontext, nr: string, jeSpielstand = false): boolean {
  return ereignisEintraege(ctx.gameState).some((e) => e.teamId === ctx.teamId && e.katalogNr === nr && (jeSpielstand || e.seasonId === ctx.seasonId));
}

const moralAlle = (ids: string[], punkte: number, wer: string, grund?: string): EreignisFolge => ({ art: "moral", spielerIds: ids, punkte, wer, grund });

/** Ein Bericht ohne Wahl: eine einzige „Antwort“, die sofort gebucht wird. */
function bericht(nr: string, absender: EreignisVorlage["absender"], baue: (ctx: EreignisKontext) => { titel: string; text: string[]; kacheln?: { label: string; wert: string }[]; folgen: EreignisFolge[] } | null): EreignisVorlage {
  return {
    nr,
    ebene: "team",
    absender,
    art: "bericht",
    charakter: [],
    baue: (ctx) => {
      const b = baue(ctx);
      return b && { titel: b.titel, text: b.text, kacheln: b.kacheln ?? [], optionen: [{ id: "gelesen", label: "Gelesen", detail: "", folgen: b.folgen }], standardOptionId: "gelesen" };
    },
  };
}

function brief(nr: string, absender: EreignisVorlage["absender"], baue: EreignisVorlage["baue"]): EreignisVorlage {
  return { nr, ebene: "team", absender, art: "brief", charakter: [], baue };
}

/* ---------- T03 Freundschaft ---------- */

const GEMEINSAME_SIEGE = 5;

/** Wie oft je zwei Spieler in derselben Disziplin standen und das Team sie gewonnen hat (laufende Saison). */
function gemeinsameSiege(gameState: GameState, teamId: string): Map<string, number> {
  const saison = gameState.seasonState.seasonId;
  const tagVon = new Map((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === saison).map((r) => [r.id, r.matchdayId]));
  const siege = new Set(
    (gameState.seasonState.disciplineResults ?? []).filter((r) => r.teamId === teamId && (r.teamPoints ?? 0) >= 2 && tagVon.has(r.matchdayResultId)).map((r) => `${tagVon.get(r.matchdayResultId)}|${r.disciplineId}`),
  );
  const zahl = new Map<string, number>();
  for (const draft of gameState.seasonState.lineupDrafts ?? []) {
    if (draft.teamId !== teamId || draft.seasonId !== saison) continue;
    const je = new Map<string, Set<string>>();
    for (const e of draft.entries) {
      if (!siege.has(`${draft.matchdayId}|${e.disciplineId}`)) continue;
      // `activePlayerId` ist die Kaderplatz-Kennung, nicht der Spieler.
      je.set(e.disciplineId, (je.get(e.disciplineId) ?? new Set<string>()).add(e.playerId));
    }
    for (const ids of je.values()) {
      const liste = [...ids].sort();
      for (let i = 0; i < liste.length; i += 1) for (let j = i + 1; j < liste.length; j += 1) zahl.set(`${liste[i]}|${liste[j]}`, (zahl.get(`${liste[i]}|${liste[j]}`) ?? 0) + 1);
    }
  }
  return zahl;
}

const T03 = brief("T03", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  if (!spielerBeziehungenRegelAktivFuer(gameState) || hatte(ctx, "T03")) return null;
  const k = new Map(kader(gameState, teamId).map((p) => [p.id, p]));
  const stand = spielerBeziehungenVon(gameState);
  const paar = [...gemeinsameSiege(gameState, teamId)]
    .filter(([schluessel, n]) => n >= GEMEINSAME_SIEGE && schluessel.split("|").every((id) => k.has(id)))
    .filter(([schluessel]) => beziehungsWert(eintragVon(stand, schluessel.split("|")[0]!, schluessel.split("|")[1]!)) > -10)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  if (!paar) return null;
  const [a, b] = paar[0].split("|").map((id) => k.get(id)!) as [KaderSpieler, KaderSpieler];
  return {
    spielerId: a.id,
    titel: `${a.name} und ${b.name} verstehen sich`,
    text: [`${a.name} und ${b.name} standen ${paar[1]} Mal zusammen in einer Disziplin, die ihr gewonnen habt. Inzwischen trainieren die beiden auch freiwillig miteinander.`],
    kacheln: [{ label: "Gemeinsame Siege", wert: String(paar[1]) }],
    optionen: [
      { id: "foerdern", label: "Fördern", detail: "Der Klub bucht den beiden eigene Hallenzeit für gemeinsame Übungen.", folgen: [{ art: "kasse", betrag: 0.2, an: STADT }, moralAlle([a.id, b.id], 2, "Beide", "freuen sich über das Vertrauen"), beziehungFolge(a, b, 10)] },
      { id: "nichts", label: "Nichts tun", detail: "Was gut läuft, läuft von allein.", folgen: [] },
    ],
    standardOptionId: "nichts",
  };
});

/* ---------- T08 Alte gegen Neue, T25 Einstand ---------- */

/** Kurz nach einem Transferfenster: Saisonbeginn oder kurz nach der Mitte. */
function nachFenster(ctx: EreignisKontext): boolean {
  const mitte = Math.floor(laengeVon(ctx.gameState) / 2);
  return ctx.spieltag <= 4 || (ctx.spieltag > mitte && ctx.spieltag <= mitte + 4);
}

function neueUndAlte(gameState: GameState, teamId: string): { neue: KaderSpieler[]; alte: KaderSpieler[] } {
  const gekauft = new Set((gameState.transferHistory ?? []).filter((t) => t.seasonId === gameState.season.id && t.transferType === "buy" && t.toTeamId === teamId).map((t) => t.playerId));
  const k = kader(gameState, teamId);
  return { neue: k.filter((p) => gekauft.has(p.id)), alte: k.filter((p) => !gekauft.has(p.id)) };
}

const paareZwischen = (a: KaderSpieler[], b: KaderSpieler[], punkte: number, wer: string): EreignisFolge => ({
  art: "beziehung",
  paare: a.flatMap((x) => b.filter((y) => y.id !== x.id).map((y) => ({ a: x.id, b: y.id, punkte }))),
  wer,
});

const T08 = brief("T08", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  if (!spielerBeziehungenRegelAktivFuer(gameState) || !nachFenster(ctx) || hatte(ctx, "T08")) return null;
  const { neue, alte } = neueUndAlte(gameState, teamId);
  if (!alte.length || neue.length * 3 <= neue.length + alte.length) return null;
  const kapitaen = kapitaenVon(gameState, teamId);
  const neuIds = neue.map((p) => p.id);
  const optionen: EreignisOption[] = [
    {
      id: "abend",
      label: "Gemeinsamer Abend",
      detail: "Alle an einen Tisch, Alte und Neue durcheinander.",
      geste: "teamabend",
      folgen: [{ art: "kasse", betrag: 0.8, an: STADT }, paareZwischen(neue, alte, 5, "Alt und Neu:")],
    },
    ...(kapitaen && !neuIds.includes(kapitaen.id)
      ? [{ id: "kapitaen", label: `${kapitaen.name} vermittelt`, detail: `${kapitaen.name} kümmert sich darum, das kostet Nerven.`, folgen: [moralAlle([kapitaen.id], -2, kapitaen.name, "trägt die Vermittlung"), paareZwischen(neue, alte, 3, "Alt und Neu:")] }]
      : []),
    { id: "laufen", label: "Laufen lassen", detail: "Die Neuen müssen sich ihren Platz selbst suchen.", folgen: [moralAlle(neuIds, -3, "Die Neuen", "finden keinen Anschluss")] },
  ];
  return {
    titel: "Alte gegen Neue",
    text: [`${neue.length} von ${neue.length + alte.length} Spielern sind neu. Beim Essen sitzen die Alten an einem Tisch und die Neuen am anderen.`],
    kacheln: [kassenKachel(gameState, teamId), { label: "Neu im Kader", wert: String(neue.length) }],
    optionen,
    standardOptionId: "laufen",
  };
});

const T25 = brief("T25", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  if (!spielerBeziehungenRegelAktivFuer(gameState) || !nachFenster(ctx) || hatte(ctx, "T25") || hatte(ctx, "T08")) return null;
  const { neue, alte } = neueUndAlte(gameState, teamId);
  if (!neue.length || !alte.length) return null;
  const kapitaen = kapitaenVon(gameState, teamId);
  const namen = neue.length === 1 ? neue[0]!.name : `${neue.slice(0, -1).map((p) => p.name).join(", ")} und ${neue.at(-1)!.name}`;
  const optionen: EreignisOption[] = [
    { id: "abend", label: "Einstandsabend", detail: "Essen in der Stadt, der Verein lädt ein.", geste: "einstand", folgen: [{ art: "kasse", betrag: 0.2, an: STADT }, paareZwischen(neue, alte, 5, "Neue und Kabine:")] },
    ...(kapitaen && alte.some((p) => p.id === kapitaen.id)
      ? [{ id: "kapitaen", label: `${kapitaen.name} hilft beim Einstieg`, detail: `${kapitaen.name} zeigt, wie es hier läuft, und gibt dafür freie Zeit her.`, folgen: [moralAlle([kapitaen.id], -1, kapitaen.name, "gibt freie Zeit her"), paareZwischen(neue, [kapitaen], 3, `Neue und ${kapitaen.name}:`)] }]
      : []),
    { id: "nichts", label: "Nichts tun", detail: "Das ergibt sich im Training.", folgen: [] },
  ];
  return {
    titel: neue.length === 1 ? `Einstand für ${namen}` : "Einstand für die Neuen",
    text: [`${namen} ${neue.length === 1 ? "ist" : "sind"} neu in der Kabine. Die Frage ist, wie der Start aussehen soll.`],
    kacheln: [kassenKachel(gameState, teamId)],
    optionen,
    standardOptionId: "nichts",
  };
});

/* ---------- T09 Kabine will leichter trainieren ---------- */

const T09 = brief("T09", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  if (hatte(ctx, "T09")) return null;
  const wuensche = buildTrainingModeDemandMap(gameState, teamId);
  const k = kader(gameState, teamId).filter((p) => {
    const w = wuensche.get(p.id);
    return w?.currentMode === "hart" && w.preferredMode !== "hart";
  });
  if (k.length < 4) return null;
  const ids = k.map((p) => p.id);
  return {
    titel: "Die Kabine will leichter trainieren",
    text: [`${k.length} Spieler trainieren hart und wünschen sich weniger. Nach der Einheit bleibt eine Gruppe stehen und spricht es offen an.`],
    kacheln: [{ label: "Wollen leichter", wert: String(k.length) }],
    optionen: [
      { id: "nachgeben", label: "Nachgeben", detail: "Diese Spieler trainieren ab sofort mittel. Du kannst das im Training jederzeit ändern.", folgen: [{ art: "training", spielerIds: ids, modus: "mittel", wer: "Diese Spieler" }, moralAlle(ids, 2, "Diese Spieler", "fühlen sich gehört")] },
      { id: "hart", label: "Hart bleiben", detail: "Es bleibt, wie es ist, und du sagst das auch so.", folgen: [moralAlle(ids, -3, "Diese Spieler", "sind unzufrieden"), { art: "vertrauen", punkte: 0.1 }] },
      { id: "frei", label: "Ein freier Tag", detail: "Einmal durchschnaufen, am Plan ändert sich nichts.", folgen: [moralAlle(ids, 1, "Diese Spieler")] },
      { id: "schweigen", label: "Nicht antworten", detail: "Die Gruppe wartet auf eine Antwort.", folgen: [moralAlle(ids, -2, "Diese Spieler", "bekommen keine Antwort")] },
    ],
    standardOptionId: "schweigen",
  };
});

/* ---------- T11 Vertrauen kippt ---------- */

const VERTRAUEN_TIEF = 3.5;

const T11 = bericht("T11", "vorstand", (ctx) => {
  const { gameState, teamId } = ctx;
  const wert = gameState.seasonState.boardConfidence?.[teamId]?.value;
  if (wert == null || wert > VERTRAUEN_TIEF || hatte(ctx, "T11")) return null;
  const ziel = rangZiel(gameState, teamId);
  const rang = ligaRaenge(gameState).get(teamId)?.rang;
  return {
    titel: "Der Vorstand wird unruhig",
    text: [
      `Das Vertrauen des Vorstands liegt nur noch bei ${wert.toLocaleString("de-DE", { maximumFractionDigits: 1 })} von 10.`,
      ziel != null && rang != null ? `Am meisten zählt jetzt die Tabelle: Das Saisonziel ist Rang ${ziel}, ihr steht auf Rang ${rang}.` : "Am meisten zählt jetzt, dass die Saisonziele erreicht werden.",
    ],
    folgen: [],
  };
});

/* ---------- T15 Gebaeude-Panne ---------- */

const ZUSTAND_SCHLECHT = 60;
const FLICKEN_BIS = 70;

const T15 = brief("T15", "vorstand", (ctx) => {
  const { gameState, teamId } = ctx;
  if (hatte(ctx, "T15")) return null;
  const gebaeude = Object.entries(gameState.seasonState.teamFacilities?.[teamId]?.facilities ?? {})
    .filter(([id, g]) => id !== "arena_upgrade" && g.enabled && g.level > 0 && (g.conditionPct ?? 100) < ZUSTAND_SCHLECHT)
    .sort((a, b) => (a[1].conditionPct ?? 100) - (b[1].conditionPct ?? 100) || a[0].localeCompare(b[0]))[0];
  if (!gebaeude) return null;
  const facilityId = gebaeude[0] as FacilityId;
  const definition = FACILITY_CATALOG_BY_ID[facilityId];
  if (!definition) return null;
  const zustand = Math.round(gebaeude[1].conditionPct ?? 100);
  // Dieselben Kosten wie der Reparatur-Knopf beim Gebaeude, auf eine Nachkommastelle.
  const voll = Math.round(calculateFacilityMaintenanceCost({ facilityId, level: gebaeude[1].level, conditionPct: zustand, definition: facilityLevelDefinitionFuer(getTeamFacilityState(gameState, teamId), facilityId, gebaeude[1].level) }) * 10) / 10;
  const flicken = Math.round(voll * ((FLICKEN_BIS - zustand) / (100 - zustand)) * 10) / 10;
  const name = definition.label;
  const reparatur = (id: string, label: string, detail: string, betrag: number, bis: number): EreignisOption => ({
    id,
    label,
    detail,
    folgen: [{ art: "kasse", betrag, an: "an die Handwerker" }, { art: "zustand", facilityId, punkte: bis - zustand, wer: name }],
  });
  return {
    titel: `Schaden im Gebäude: ${name}`,
    text: [`Im Gebäude „${name}“ geht immer mehr kaputt, der Zustand liegt bei ${zustand} %. Die Leute vor Ort fragen, ob jemand kommt.`],
    kacheln: [kassenKachel(gameState, teamId), { label: "Zustand", wert: `${zustand} %` }],
    optionen: [
      reparatur("reparieren", "Sofort reparieren", `Alles wird gemacht, für ${c(voll)}.`, voll, 100),
      reparatur("flicken", "Flicken", `Nur das Nötigste, der Zustand steigt auf ${FLICKEN_BIS} %. Die volle Wirkung kommt erst ab 80 % zurück.`, flicken, FLICKEN_BIS),
      { id: "sperren", label: "Kaputtes absperren", detail: "Der Schaden wächst nicht weiter. Das Gebäude wirkt aber nicht mehr, bis du es reparierst oder die Saison endet.", folgen: [{ art: "zustand", facilityId, punkte: 0, sperren: true, wer: name }] },
      { id: "warten", label: "Liegen lassen", detail: "Der Schaden wird größer.", folgen: [{ art: "zustand", facilityId, punkte: -5, wer: name }] },
    ],
    standardOptionId: "warten",
  };
});

/* ---------- T20 Fan-Info, T30 Zeugwart ---------- */

const T20 = bericht("T20", "fanblock", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  if (!arenaAktiv(gameState) || spieltag < 5 || hatte(ctx, "T20")) return null;
  const stand = holeArenaStand(gameState, teamId);
  const start = stand.fanStart ?? stand.fanbasis;
  if (!(start > 0) || stand.fanbasis < start * 1.05) return null;
  const zahl = (x: number) => Math.round(x).toLocaleString("de-DE");
  return {
    titel: "Die Kurve wächst",
    text: [`Bei euch wird es voller. Zu Beginn waren es ${zahl(start)} Fans, heute sind es ${zahl(stand.fanbasis)}.`],
    kacheln: [{ label: "Fans heute", wert: zahl(stand.fanbasis) }],
    folgen: [],
  };
});

const T30 = bericht("T30", "kabine", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  if (spieltag < 3 || hatte(ctx, "T30", true)) return null;
  const k = kader(gameState, teamId);
  if (!k.length) return null;
  return {
    titel: "Der Zeugwart geht",
    text: ["Nach vielen Jahren hört euer Zeugwart auf. Zum Abschied gibt es Kuchen in der Kabine, und alle haben eine Geschichte über verschwundene Socken."],
    folgen: [moralAlle(k.map((p) => p.id), 1, "Kader")],
  };
});

/* ---------- T22 Beschwerde ueber den Schiri ---------- */

/** Das eigene Duell an diesem Spieltag: weniger Punkte als der Gegner. */
function spielVerloren(gameState: GameState, teamId: string, matchdayId: string): boolean {
  const spiel = findeSpieltagsFixtures(gameState, matchdayId).find((x) => x.homeTeamId === teamId || x.awayTeamId === teamId);
  if (!spiel) return false;
  const gegner = spiel.homeTeamId === teamId ? spiel.awayTeamId : spiel.homeTeamId;
  const saison = gameState.seasonState.seasonId;
  const ids = new Set((gameState.seasonState.matchdayResults ?? []).filter((x) => x.seasonId === saison && x.matchdayId === matchdayId).map((x) => x.id));
  const punkte = (team: string) => (gameState.seasonState.disciplineResults ?? []).filter((d) => d.teamId === team && ids.has(d.matchdayResultId)).reduce((s, d) => s + (d.teamPoints ?? 0), 0);
  return punkte(teamId) < punkte(gegner);
}

const T22 = brief("T22", "liga_zeitung", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  if (!arenaAktiv(gameState) || hatte(ctx, "T22")) return null;
  const vorher = gameState.season.matchdayIds?.[spieltag - 2];
  if (!vorher || !spielVerloren(gameState, teamId, vorher)) return null;
  const k = kader(gameState, teamId);
  const rot = (gameState.seasonState.kartenKonto?.sperren ?? []).filter((s) => s.grund === "rot" && s.gebuchtSaisonId === ctx.seasonId && s.gebuchtMatchdayId === vorher);
  const p = k.find((x) => rot.some((s) => s.spielerId === x.id));
  if (!p) return null;
  return {
    spielerId: p.id,
    titel: "Ärger über den Schiri",
    text: [`Rot gegen ${p.name}, und das Spiel ging verloren. In der Kabine und in der Kurve ist man sich einig, dass der Schiri danebenlag.`],
    kacheln: [kassenKachel(gameState, teamId)],
    optionen: [
      { id: "protest", label: "Protest einlegen", detail: "Ein offizielles Schreiben an die Liga. Am Ergebnis ändert es nichts.", folgen: [{ art: "kasse", betrag: 0.3, an: "an den Liga-Topf" }, { art: "fans", prozent: 2 }] },
      { id: "sticheln", label: "Über die Zeitung sticheln", detail: "Ein spitzer Satz für die Kurve. Der Vorstand mag das nicht.", folgen: [{ art: "fans", prozent: 3 }, { art: "vertrauen", punkte: -0.1 }] },
      { id: "schweigen", label: "Schweigen", detail: "Ihr sagt nichts dazu.", folgen: [] },
    ],
    standardOptionId: "schweigen",
  };
});

/* ---------- T23 Dieb in der Kabine ---------- */

/** So selten: etwa jeder sechste Klub je Saison, fest aus der Saat. */
const DIEB_JEDER = 6;

const T23 = brief("T23", "kabine", (ctx) => {
  const { gameState, teamId, spieltag, saveId, seasonId } = ctx;
  if (spieltag < 3 || hatte(ctx, "T23") || saat(`${saveId}|${seasonId}|${teamId}|T23`) % DIEB_JEDER !== 0) return null;
  const k = kader(gameState, teamId);
  if (k.length < 3) return null;
  const kapitaen = kapitaenVon(gameState, teamId);
  const [a, b] = [...k].filter((p) => p.id !== kapitaen?.id).sort((x, y) => saat(`${saveId}|${x.id}|T23`) - saat(`${saveId}|${y.id}|T23`)) as [KaderSpieler, KaderSpieler];
  const alle = k.map((p) => p.id);
  const mitBeziehung = spielerBeziehungenRegelAktivFuer(gameState);
  const optionen: EreignisOption[] = [
    ...(kapitaen
      ? [{ id: "kapitaen", label: `${kapitaen.name} klärt das`, detail: `${kapitaen.name} fragt offen nach. Dabei sagt ${a.name} laut, dass der Verdacht auf ${b.name} fällt, und die beiden geraten aneinander.`, folgen: [moralAlle(alle, 1, "Kader", "ist froh, dass es geklärt wird"), ...(mitBeziehung ? [beziehungFolge(a, b, -5)] : [])] }]
      : []),
    { id: "ersetzen", label: "Der Klub ersetzt den Schaden", detail: "Keine Fragen, das Geld liegt auf dem Tisch.", folgen: [{ art: "kasse", betrag: 0.3, an: "an die Spieler" }, moralAlle(alle, 2, "Kader")] },
    { id: "aussitzen", label: "Aussitzen", detail: "Vielleicht taucht es wieder auf.", folgen: [moralAlle(alle, -2, "Kader", "traut sich gegenseitig nicht mehr")] },
  ];
  return {
    titel: "In der Kabine fehlt etwas",
    text: ["Seit gestern fehlt in der Kabine eine teure Uhr. Keiner will es gewesen sein, und alle schauen ihre Taschen zweimal an."],
    kacheln: [kassenKachel(gameState, teamId)],
    optionen,
    standardOptionId: "aussitzen",
  };
});

/* ---------- T26 Der Vorstand ist zufrieden ---------- */

const T26 = brief("T26", "vorstand", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  if (spieltag <= laengeVon(gameState) / 2 || hatte(ctx, "T26")) return null;
  const ziel = rangZiel(gameState, teamId);
  const rang = ligaRaenge(gameState).get(teamId)?.rang;
  if (ziel == null || rang == null || rang > ziel - 3) return null;
  const k = kader(gameState, teamId);
  if (!k.length) return null;
  return {
    titel: "Der Vorstand ist zufrieden",
    text: [`Ihr steht auf Rang ${rang}, verlangt war Rang ${ziel}. Der Vorstand lässt ausrichten, dass er so weit nicht gerechnet hat.`],
    kacheln: [kassenKachel(gameState, teamId), { label: "Rang heute", wert: String(rang) }],
    optionen: [
      { id: "praemie", label: "Prämie für den Kader", detail: "Aus der Klubkasse, der Vorstand legt nichts dazu.", geste: "praemie", folgen: [{ art: "kasse", betrag: 1, an: "an die Spieler" }, moralAlle(k.map((p) => p.id), 3, "Kader")] },
      { id: "bescheiden", label: "Bescheiden bleiben", detail: "Die Saison ist noch nicht vorbei, sagst du.", folgen: [{ art: "vertrauen", punkte: 0.1 }] },
      { id: "schweigen", label: "Nicht antworten", detail: "Das Lob bleibt so stehen.", folgen: [] },
    ],
    standardOptionId: "schweigen",
  };
});

/* ---------- T27 Maskottchen-Wahl ---------- */

const T27 = brief("T27", "fanblock", (ctx) => {
  const { gameState, teamId, saveId } = ctx;
  if (!arenaAktiv(gameState) || !/^season-[12]$/.test(ctx.seasonId) || hatte(ctx, "T27", true)) return null;
  const namen = maskottchenNamen(saveId, teamId);
  return {
    titel: "Ein Maskottchen muss her",
    text: ["Die Kurve findet, dass euch ein Maskottchen fehlt. Drei Vorschläge liegen auf dem Tisch. Wer einmal gewählt ist, bleibt."],
    kacheln: [],
    optionen: [
      ...namen.map((name, i): EreignisOption => ({ id: `name${i + 1}`, label: name, detail: "Du legst den Namen fest.", folgen: [{ art: "fans", prozent: 1 }] })),
      { id: "abstimmen", label: "Die Fans abstimmen lassen", detail: `Mehr Spaß für die Kurve, aber du hast keinen Einfluss auf den Namen. So wie es aussieht, gewinnt ${maskottchenVon(gameState, saveId, teamId, "abstimmen")}.`, folgen: [{ art: "fans", prozent: 2 }] },
      { id: "spaeter", label: "Kein Maskottchen", detail: "Das Thema ist damit erledigt.", folgen: [] },
    ],
    standardOptionId: "spaeter",
  };
});

/* ---------- T28 Auswaertsfahrt ---------- */

const T28 = brief("T28", "fanblock", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  if (!arenaAktiv(gameState) || spieltag < 3 || hatte(ctx, "T28")) return null;
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  const spiel = matchdayId ? findeSpieltagsFixtures(gameState, matchdayId).find((f) => f.awayTeamId === teamId) : null;
  if (!spiel) return null;
  const raenge = ligaRaenge(gameState);
  const ich = raenge.get(teamId)?.rang;
  const er = raenge.get(spiel.homeTeamId)?.rang;
  const derby = derbyGegner(gameState, teamId, spieltag) === spiel.homeTeamId;
  if (!derby && !(ich != null && er != null && Math.abs(ich - er) <= 1)) return null;
  const gegner = gameState.teams.find((t) => t.teamId === spiel.homeTeamId)?.name ?? spiel.homeTeamId;
  const tier = maskottchenVon(gameState, ctx.saveId, teamId);
  return {
    titel: `Auswärts bei ${gegner}`,
    text: [`Am nächsten Spieltag tretet ihr auswärts bei ${gegner} an, ${derby ? "und es ist ein Derby" : "einem direkten Tabellennachbarn"}. Die Fans wollen mitfahren.${tier ? ` ${tier} soll natürlich auch dabei sein.` : ""}`],
    kacheln: [kassenKachel(gameState, teamId)],
    optionen: [
      { id: "sonderzug", label: "Sonderzug bezuschussen", detail: "Der Klub trägt einen Teil der Fahrt.", geste: "sonderzug", folgen: [{ art: "kasse", betrag: 0.4, an: ZUSCHAUER }, { art: "fans", prozent: 3 }] },
      { id: "gruss", label: "Grußwort schicken", detail: "Ein paar Zeilen für die Mitfahrer.", folgen: [{ art: "fans", prozent: 1 }] },
      { id: "nichts", label: "Nichts tun", detail: "Die Fans kommen auch so.", folgen: [] },
    ],
    standardOptionId: "nichts",
  };
});

export const TEAM_VORLAGEN_2 = { T03, T08, T09, T11, T15, T20, T22, T23, T25, T26, T27, T28, T30 } as const;

