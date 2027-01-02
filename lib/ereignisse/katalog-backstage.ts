/**
 * BACKSTAGE-VORFAELLE (Chris, 31.12./01.01., Teil "backstage"): fuenf Briefe um Dinge, die man am Spieltag sieht.
 * S94 Wette in der Kabine, S95 Gesehen mit dem Gegner, S96 Und meine Formkarte?, S97 Das Preisschild, S98 Die Kurve ruft.
 * Sie fuellen den vorhandenen Spieler-Platz (takt-spieler.ts), also nicht mehr Post. Alle Zahlen sind Startwerte und ungemessen.
 * Abgerechnet werden Wette und Formkarten-Wort in takt-backstage.ts.
 */
import { bandZwischen } from "@/lib/beziehungen/familie";
import { beziehungFuer, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { aufgestelltAm, hatZug, kader, kassenKachel, saat, teamName, type KaderSpieler } from "@/lib/ereignisse/helfer";
import type { EreignisKontext, EreignisVorlage } from "@/lib/ereignisse/katalog";
import { gegnerAm } from "@/lib/ereignisse/katalog-liga-welt";
import type { EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import { getTeamFormCardOptions } from "@/lib/lineups/legacy-lineup-modifiers";
import { rankPlayersForDiscipline } from "@/lib/morale/player-demands-service";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { sperreFuer } from "@/lib/resolve/schiri-karten";
import { pronomen } from "@/lib/text/pronomen";

export const BACKSTAGE_TEIL = "backstage";
export const BACKSTAGE_NR = { wette: "S94", gegner: "S95", karte: "S96", preis: "S97", kurve: "S98" } as const;

export const BACKSTAGE = {
  rivaleAb: -30,
  freundAb: 30,
  wette: { sieger: 5, verlierer: -4, beziehung: -5, knappBeziehung: 10, knappAnteil: 0.1, preisKosten: 0.5, preisSieger: 7, preisVerlierer: -6, preisKabine: 1, preisBeziehung: -10, verbot: -2, verbotHitzkopf: -4, stillKabine: -1 },
  karte: { spieltage: 3, andereGespielt: 3, gehalten: 4, gebrochen: -8, begruenden: -2, abwinken: -5 },
} as const;

export const backstageAktiv = (gameState: GameState, matchdayId?: string | null) => menschenTeilAktiv(gameState, BACKSTAGE_TEIL, matchdayId);

const moral = (ids: string[], punkte: number, wer: string): EreignisFolge[] => (ids.length && punkte ? [{ art: "moral", spielerIds: ids, punkte, wer }] : []);
const ich = (p: KaderSpieler, punkte: number) => moral([p.id], punkte, p.name);
const fassung = <T>(ctx: EreignisKontext, schluessel: string, liste: T[]): T => liste[saat(`${ctx.saveId}|${ctx.seasonId}|${ctx.teamId}|${schluessel}`) % liste.length]!;

/** Nicht in dieser Saison schon gehabt (jeder Vorfall hoechstens einmal je Saison und Klub). */
const schonDa = (ctx: EreignisKontext, nr: string) => ereignisEintraege(ctx.gameState).some((e) => e.katalogNr === nr && e.teamId === ctx.teamId && e.seasonId === ctx.seasonId);
const bereit = (ctx: EreignisKontext, nr: string) => backstageAktiv(ctx.gameState) && !schonDa(ctx, nr);

const einsatzfaehig = (ctx: EreignisKontext, id: string) => {
  const matchdayId = ctx.gameState.season.matchdayIds?.[ctx.spieltag - 1];
  return !istVerletzt(ctx.gameState, id, ctx.teamId) && !(matchdayId && sperreFuer(ctx.gameState, id, matchdayId));
};

const saisonIds = (ctx: EreignisKontext) => new Set([ctx.seasonId, ctx.gameState.season.id]);

/* ---------- S94: die Wette ---------- */

function baueWette(ctx: EreignisKontext): ReturnType<EreignisVorlage["baue"]> {
  if (!bereit(ctx, BACKSTAGE_NR.wette)) return null;
  const stand = spielerBeziehungenVon(ctx.gameState);
  const zuletzt = stand ? aufgestelltAm(ctx.gameState, ctx.teamId, ctx.spieltag - 1) : null;
  if (!stand || !zuletzt) return null;
  const dabei = kader(ctx.gameState, ctx.teamId).filter((p) => zuletzt.has(p.id) && einsatzfaehig(ctx, p.id));
  const paare = dabei.flatMap((a, i) => dabei.slice(i + 1).map((b) => ({ a, b, wert: Math.min(beziehungFuer(stand, a.id, b.id), beziehungFuer(stand, b.id, a.id)) })));
  const paar = paare.filter((x) => x.wert <= BACKSTAGE.rivaleAb).sort((x, y) => x.wert - y.wert)[0];
  if (!paar) return null;
  const { a, b } = paar;
  const W = BACKSTAGE.wette;
  const wette = (preis: boolean): EreignisFolge => ({ art: "backstage", satz: `Die Wette gilt für den ${ctx.spieltag}. Spieltag`, spiel: { typ: "wette", a: a.id, b: b.id, spieltag: ctx.spieltag, preis } });
  const alle = kader(ctx.gameState, ctx.teamId).map((p) => p.id);
  const verbot = [a, b].flatMap((p) => ich(p, hatZug(p.player, ["feisty", "firedup"]) ? W.verbotHitzkopf : W.verbot));
  const optionen: EreignisOption[] = [
    { id: "laufen", label: "Lasst sie machen", detail: "Du hältst dich raus.", folgen: [wette(false)] },
    { id: "preis", label: "Ich lege 0,5 C drauf", detail: "Aus der Wette wird eine Prämie für den Besseren.", folgen: [{ art: "kasse", betrag: W.preisKosten, an: "als Prämie" }, ...moral(alle, W.preisKabine, "Kabine"), wette(true)] },
    { id: "verbot", label: "Schluss damit", detail: "Du beendest die Sache vor allen.", folgen: verbot },
    { id: "still", label: "Nichts dazu sagen", detail: "Du gehst weiter.", folgen: [...moral(alle, W.stillKabine, "Kabine"), wette(false)] },
  ];
  const brief = fassung(ctx, `wette|${a.id}|${b.id}`, [
    `„Chef, das sollten Sie wissen. ${a.name} hat beim Essen verkündet, am Spieltag mehr zu holen als ${b.name}. ${b.name} hat so laut gelacht, dass die Suppe kalt wurde. Der Verlierer soll eine Woche lang die Ausrüstung des Siegers schleppen.“`,
    `„In der Kabine hängt seit heute ein Zettel. Oben steht ${a.name}, darunter ${b.name}, und dazwischen ein Strich für die Punkte vom Spieltag. Wer weniger hat, putzt eine Woche lang die Sachen des anderen.“`,
    `„${b.name} hat gesagt, dass ${a.name} den Mund ziemlich voll nimmt. ${a.name} will das jetzt am Spieltag klären, Punkt gegen Punkt. Alle anderen haben schon gewettet, wer heult.“`,
  ]);
  return {
    spielerId: a.id,
    partnerId: b.id,
    titel: fassung(ctx, `wette-t|${a.id}`, [`${a.name} und ${b.name} wetten um die Ehre`, `Wette in der Kabine: ${a.name} gegen ${b.name}`]),
    text: [brief, "Jetzt warten alle auf dein Wort."],
    kacheln: [kassenKachel(ctx.gameState, ctx.teamId)],
    optionen,
    standardOptionId: "still",
  };
}

/* ---------- S95: gesehen mit dem Gegner ---------- */

function menschlich(gameState: GameState, teamId: string): boolean {
  const modus = gameState.seasonState.teamControlSettings?.[teamId]?.controlMode;
  return modus ? modus !== "ai" : !!gameState.teams.find((t) => t.teamId === teamId)?.humanControlled;
}

/** Ein wahrer Satz ueber die Aufstellung des Gegners: aus seinem Entwurf, sonst seine staerkste Wahl. Nie bei einem menschlichen Klub. */
function hinweisUeber(ctx: EreignisKontext, gegnerId: string): string | null {
  const gs = ctx.gameState;
  if (menschlich(gs, gegnerId)) return null;
  const matchdayId = gs.season.matchdayIds?.[ctx.spieltag - 1];
  const plan = (gs.seasonState.disciplineSchedule ?? []).find((e) => e.seasonId === gs.season.id && e.matchdayId === matchdayId);
  const slot = plan?.discipline1;
  if (!slot) return null;
  const name = (id: string) => gs.players.find((p) => p.id === id)?.name;
  const entwurf = (gs.seasonState.lineupDrafts ?? []).find((d) => d.teamId === gegnerId && d.matchdayId === matchdayId && d.seasonId === gs.season.id)?.entries.find((e) => e.disciplineSide === "d1");
  const gesetzt = entwurf ? name(entwurf.activePlayerId || entwurf.playerId) : null;
  if (gesetzt) return `Aus dem Lager von ${teamName(gs, gegnerId)}: ${gesetzt} steht für ${slot.displayName} auf dem Zettel`;
  const ihre = new Set(gs.rosters.filter((r) => r.teamId === gegnerId).map((r) => r.playerId));
  const erste = rankPlayersForDiscipline(gs.players.filter((p) => ihre.has(p.id) && !istVerletzt(gs, p.id, gegnerId)), slot.disciplineId)[0];
  const bester = erste ? name(erste[0]) : null;
  return bester ? `Aus dem Lager von ${teamName(gs, gegnerId)}: ${bester} gilt dort in ${slot.displayName} als erste Wahl` : null;
}

function baueGegner(ctx: EreignisKontext): ReturnType<EreignisVorlage["baue"]> {
  if (!bereit(ctx, BACKSTAGE_NR.gegner)) return null;
  const stand = spielerBeziehungenVon(ctx.gameState);
  const gegnerId = gegnerAm(ctx.gameState, ctx.teamId, ctx.spieltag);
  if (!stand || !gegnerId) return null;
  const eigene = kader(ctx.gameState, ctx.teamId);
  const fremde = kader(ctx.gameState, gegnerId);
  const treffer = eigene
    .flatMap((a) => fremde.map((f) => ({ a, f, wert: beziehungFuer(stand, a.id, f.id) })))
    .filter((x) => x.wert >= BACKSTAGE.freundAb && !bandZwischen(x.a.id, x.f.id))
    .sort((x, y) => y.wert - x.wert)[0];
  if (!treffer) return null;
  const { a, f } = treffer;
  const kapitaen = (ctx.gameState.teamCaptains ?? []).find((c) => c.teamId === ctx.teamId && c.seasonId === ctx.gameState.season.id)?.playerId;
  let misstrauisch = eigene.filter((p) => p.id !== a.id && hatZug(p.player, ["paranoid", "vindictive"]));
  if (!misstrauisch.length) misstrauisch = eigene.filter((p) => p.id === kapitaen && p.id !== a.id);
  const argwohn = (punkte: number) => moral(misstrauisch.map((p) => p.id), punkte, misstrauisch.map((p) => p.name).join(", "));
  const zu = (punkte: number): EreignisFolge => ({ art: "beziehung", wer: `${a.name} und ${f.name}:`, paare: [{ a: a.id, b: f.id, punkte }] });
  const treu = hatZug(a.player, ["loyal", "fair"]);
  const hinweis = hinweisUeber(ctx, gegnerId);
  const optionen: EreignisOption[] = [
    { id: "vertrauen", label: "Freundschaft ist Freundschaft", detail: "Du lässt die beiden in Ruhe.", folgen: [...ich(a, 3), zu(5), ...argwohn(-2)] },
    { id: "verbot", label: "Bis zum Spiel kein Kontakt", detail: "Bis zum Abpfiff wird nicht geredet.", folgen: [...ich(a, treu ? -2 : -4), ...argwohn(1)] },
    ...(hinweis
      ? [{ id: "aushorchen", label: `${a.name} soll sich umhören`, detail: `Beim nächsten Treffen mit ${f.name} werden die Ohren aufgemacht.`, folgen: [...ich(a, hatZug(a.player, ["devious", "mercenary"]) ? 2 : treu ? -6 : -3), zu(-10), { art: "backstage" as const, satz: hinweis, spiel: { typ: "hinweis" as const } }] }]
      : []),
    { id: "still", label: "Nichts dazu sagen", detail: "Das Gerede bleibt, wo es ist.", folgen: ich(a, -2) },
  ];
  const gegner = teamName(ctx.gameState, gegnerId);
  return {
    spielerId: a.id,
    titel: fassung(ctx, `gegner-t|${a.id}`, [`${a.name} war gestern nicht allein`, `Besuch vom Gegner bei ${a.name}`, `Gesehen mit ${gegner}`]),
    text: [
      fassung(ctx, `gegner|${a.id}|${f.id}`, [
        `„Ich sage nur, was der Wirt sagt. ${a.name} saß bis spät mit ${f.name} von ${gegner} am selben Tisch, und gelacht wurde viel.“`,
        `„Beim Bäcker erzählt man, ${a.name} sei gestern mit ${f.name} von ${gegner} spazieren gegangen. Zwei Stunden, und keiner hatte es eilig.“`,
        `„${f.name} von ${gegner} stand gestern vor unserem Tor und hat ${a.name} abgeholt. Das haben ein paar gesehen, die nicht den Mund halten.“`,
      ]),
      "Kann eine alte Freundschaft sein. Zwei in der Kabine nennen es anders.",
    ],
    kacheln: [{ label: "Nächster Gegner", wert: gegner }],
    optionen,
    standardOptionId: "still",
  };
}

/* ---------- S96: und meine Formkarte? ---------- */

function baueKarte(ctx: EreignisKontext): ReturnType<EreignisVorlage["baue"]> {
  if (!bereit(ctx, BACKSTAGE_NR.karte)) return null;
  const K = BACKSTAGE.karte;
  const bis = ctx.spieltag + K.spieltage - 1;
  if (bis > (ctx.gameState.season.matchdayIds?.length || 20)) return null;
  const karten = getTeamFormCardOptions({ gameState: ctx.gameState, seasonId: ctx.seasonId, teamId: ctx.teamId });
  const gespielt = karten.filter((k) => k.isUsed);
  if (gespielt.length < K.andereGespielt) return null;
  const meine = (id: string) => karten.filter((k) => k.playerId === id && k.value > 0);
  const p = kader(ctx.gameState, ctx.teamId)
    .filter((x) => einsatzfaehig(ctx, x.id) && meine(x.id).length && !gespielt.some((k) => k.playerId === x.id) && hatZug(x.player, ["ambitious", "egomaniac", "diva", "motivated"]))
    .sort((x, y) => saat(`${ctx.saveId}|${ctx.seasonId}|${x.id}`) - saat(`${ctx.saveId}|${ctx.seasonId}|${y.id}`))[0];
  if (!p) return null;
  const wort: EreignisFolge = { art: "backstage", satz: `Dein Wort: eine Karte von ${p.name} bis Spieltag ${bis}`, spiel: { typ: "karte", spielerId: p.id, kartenIds: meine(p.id).map((k) => k.id), bis } };
  return {
    spielerId: p.id,
    titel: fassung(ctx, `karte-t|${p.id}`, [`${p.name}: „Und meine Formkarte?“`, `${p.name} zählt die Karten`]),
    text: [
      fassung(ctx, `karte|${p.id}`, [
        `„Von den anderen sind inzwischen ${gespielt.length} Karten auf dem Tisch gelandet. Meine liegt immer noch im Stapel. Trauen Sie mir nichts zu?“`,
        `„Ich will nicht kleinlich sein, Chef. Aber ${gespielt.length} Karten sind gespielt, und keine davon war meine. Das fällt nicht nur mir auf.“`,
        `„Wozu habe ich eine Karte, wenn sie Staub ansetzt? Bei den anderen ging das schnell.“`,
      ]),
    ],
    kacheln: [{ label: "Gespielte Karten im Team", wert: String(gespielt.length) }, { label: `Offene Karten von ${p.name}`, wert: String(meine(p.id).length) }],
    optionen: [
      { id: "zusagen", label: "Die nächsten Spieltage spielen wir sie", detail: `Du sagst zu, eine Karte von ${p.name} bis Spieltag ${bis} zu legen.`, folgen: [wort] },
      { id: "begruenden", label: "Ehrlich begründen", detail: "Du erklärst, warum du sie bisher aufhebst.", folgen: ich(p, K.begruenden) },
      { id: "abwinken", label: "Abwinken", detail: "Du hast dafür keine Zeit.", folgen: ich(p, K.abwinken) },
    ],
    standardOptionId: "abwinken",
  };
}

/* ---------- S97: das Preisschild ---------- */

function bauePreis(ctx: EreignisKontext): ReturnType<EreignisVorlage["baue"]> {
  if (!bereit(ctx, BACKSTAGE_NR.preis)) return null;
  const gs = ctx.gameState;
  const saisons = saisonIds(ctx);
  const eigene = kader(gs, ctx.teamId);
  const kauf = (gs.transferHistory ?? [])
    .filter((t) => t.transferType === "buy" && t.toTeamId === ctx.teamId && saisons.has(t.seasonId) && t.fee > 0)
    .sort((x, y) => y.fee - x.fee)[0];
  const p = kauf ? eigene.find((x) => x.id === kauf.playerId) : undefined;
  if (!kauf || !p) return null;
  const tage = gs.season.matchdayIds ?? [];
  const tagVon = new Map((gs.seasonState.matchdayResults ?? []).filter((r) => saisons.has(r.seasonId)).map((r) => [r.id, tage.indexOf(r.matchdayId)]));
  const erste = (gs.seasonState.playerDisciplinePerformances ?? [])
    .filter((z) => z.teamId === ctx.teamId && z.playerId === p.id && tagVon.has(z.matchdayResultId))
    .sort((a, b) => tagVon.get(a.matchdayResultId)! - tagVon.get(b.matchdayResultId)! || a.disciplineSide.localeCompare(b.disciplineSide))
    .slice(0, 2);
  if (erste.length < 2 || !erste.every((z) => z.baseValue > 0 && z.finalPlayerScore < z.baseValue)) return null;
  const preis = `${kauf.fee.toLocaleString("de-DE", { maximumFractionDigits: 1 })} C`;
  const kapitaenId = (gs.teamCaptains ?? []).find((c) => c.teamId === ctx.teamId && c.seasonId === gs.season.id)?.playerId;
  const kapitaen = eigene.find((x) => x.id === kapitaenId && x.id !== p.id);
  return {
    spielerId: p.id,
    titel: fassung(ctx, `preis-t|${p.id}`, [`${p.name} heißt jetzt nur noch „${preis}“`, `Das Preisschild hängt an ${p.name}`]),
    text: [
      fassung(ctx, `preis|${p.id}`, [
        `„Guten Morgen, ${preis}.“ So wird ${p.name} seit zwei Auftritten in der Kabine begrüßt. Gelacht wird darüber nicht mehr von allen.`,
        `An ${p.name}s Spind klebt ein Preisschild, darauf steht ${preis}. Nach zwei schwachen Auftritten hat es niemand abgemacht.`,
        `„Für ${preis} hätte ich mehr erwartet.“ Der Satz fiel laut genug, dass ${p.name} ihn hören musste.`,
      ]),
    ],
    kacheln: [{ label: "Ablöse", wert: preis }],
    optionen: [
      { id: "hinter", label: `Öffentlich hinter ${pronomen(p.player.gender).ihn} stellen`, detail: `Du sagst vor allen, dass du ${pronomen(p.player.gender).ihn} wolltest.`, folgen: [...ich(p, 5), { art: "vertrauen", punkte: -0.1 }] },
      ...(kapitaen
        ? [{ id: "kapitaen", label: "Den Kapitän regeln lassen", detail: `${kapitaen.name} nimmt sich der Spötter an.`, folgen: [...ich(p, 2), { art: "beziehung" as const, wer: `${p.name} und ${kapitaen.name}:`, paare: [{ a: p.id, b: kapitaen.id, punkte: 10 }] }] }]
        : []),
      { id: "druck", label: "Den Druck wirken lassen", detail: "Wer so viel kostet, muss das aushalten.", folgen: [...ich(p, hatZug(p.player, ["coldblooded", "cool"]) ? -1 : -4), { art: "vertrauen", punkte: 0.1 }] },
      { id: "still", label: "Nichts dazu sagen", detail: "Das Schild bleibt hängen.", folgen: ich(p, -3) },
    ],
    standardOptionId: "still",
  };
}

/* ---------- S98: die Kurve ruft ---------- */

function baueKurve(ctx: EreignisKontext): ReturnType<EreignisVorlage["baue"]> {
  if (!bereit(ctx, BACKSTAGE_NR.kurve) || ctx.spieltag < 4) return null;
  const tage = [1, 2, 3].map((n) => aufgestelltAm(ctx.gameState, ctx.teamId, ctx.spieltag - n));
  if (tage.some((t) => !t)) return null;
  const p = kader(ctx.gameState, ctx.teamId).find((x) => hatZug(x.player, ["fanfavorite"]) && einsatzfaehig(ctx, x.id) && tage.every((t) => !t!.has(x.id)));
  if (!p) return null;
  return {
    spielerId: p.id,
    titel: fassung(ctx, `kurve-t|${p.id}`, [`Die Kurve ruft nach ${p.name}`, `${p.name}! ${p.name}! ${p.name}!`]),
    text: [
      fassung(ctx, `kurve|${p.id}`, [
        `Dreimal in Folge stand ${p.name} nicht auf der Liste. Beim letzten Spiel hat die Kurve trotzdem nur einen Namen gesungen.`,
        `Vor dem Eingang hängt ein Bettlaken: „Wo ist ${p.name}?“ Seit drei Spielen sitzt ${p.name} draußen, und die Fans haben mitgezählt.`,
        `Der Fanblock hat ein neues Lied. Es hat eine Zeile, und die besteht aus ${p.name}s Namen. Drei Spiele ohne Einsatz reichen ihnen.`,
      ]),
    ],
    kacheln: [{ label: "Ohne Einsatz", wert: "3 Spieltage" }],
    optionen: [
      { id: "zusagen", label: "Einsatz zusagen", detail: `Du sagst zu, dass ${pronomen(p.player.gender).er} in den nächsten zwei Spieltagen ran darf.`, folgen: [{ art: "fans", prozent: 1 }, { art: "zusage", spielerId: p.id, wer: p.name, einsaetze: 1, spieltage: 2, gehalten: 4, gebrochen: -8 }] },
      { id: "erklaeren", label: "Den Fans die Gründe erklären", detail: "Du stellst dich an den Zaun.", folgen: [{ art: "fans", prozent: -0.5 }, ...ich(p, -2)] },
      { id: "ueberhoeren", label: "Überhören", detail: "Die Aufstellung machst du, nicht die Kurve.", folgen: [{ art: "fans", prozent: -2 }, ...ich(p, -3)] },
    ],
    standardOptionId: "ueberhoeren",
  };
}

const vorlage = (nr: string, absender: EreignisVorlage["absender"], baue: EreignisVorlage["baue"]): EreignisVorlage => ({ nr, ebene: "spieler", absender, art: "brief", charakter: [], baue });

export const BACKSTAGE_VORLAGEN = {
  S94: vorlage("S94", "kabine", baueWette),
  S95: vorlage("S95", "kabine", baueGegner),
  S96: vorlage("S96", "kabine", baueKarte),
  S97: vorlage("S97", "kabine", bauePreis),
  S98: vorlage("S98", "fanblock", baueKurve),
};
