/**
 * SPIELER-EREIGNISSE (22.12., Katalog docs/design/ereignis-katalog-21-12.md, Teil S, nur Ampel „sicher“). S03 und S16 stehen in `katalog.ts`.
 * Jede Vorlage findet ihren Anlass in echten Spieldaten. Wie sehr eine Antwort den Spieler trifft, haengt an Wesenszuegen und Wichtigkeit.
 * Die Texte kommen ohne Fuerwoerter fuer den Spieler aus, damit sie fuer jedes Geschlecht (auch „n“) natuerlich klingen.
 * Erlaubte Hebel: Kasse (mit Gegenseite), Moral, Vertrauen, Beziehung, Fans, Kapitaensbinde, Transferliste, Zusage. Nie Eignung, Punkte, Karten oder Praemien.
 * Nur Typ-Importe aus `katalog.ts`, damit kein Import-Ring entsteht.
 */
import { istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import { ABSCHIED_TEIL, ansageBekannt, klubHeute } from "@/lib/alter/abschiedssaison-kern";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { istLetzteSaison, karriereBuchVon } from "@/lib/alter/karriere-ende";
import { kiInteresseAnSpieler } from "@/lib/ai/ki-merkliste-lesen";
import { laeuftMitDieserSaisonAus } from "@/lib/contracts/vertragslaufzeit";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { WICHTIGKEIT_WORT, wichtigkeitVon, type Wichtigkeit } from "@/lib/ereignisse/charakter";
import { STADT, aufgestelltAm, hatZug, kader, kassenKachel, listbar, moralVon, saat, teamName, type KaderSpieler } from "@/lib/ereignisse/helfer";
import type { EreignisBrief, EreignisKontext, EreignisVorlage } from "@/lib/ereignisse/katalog";
import type { EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import { istGelistet } from "@/lib/market/transferliste";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { traitsVon } from "@/lib/market/kaderrolle";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { gespeicherterKapitaen } from "@/lib/morale/kapitaens-binde";
import { KAPITAENS_WECHSEL_MORAL, KAPITAENS_WECHSEL_SPIELTAGE } from "@/lib/morale/player-morale-service";
import { buildCaptainRecordForPlayer, kapitaensWechselStatus } from "@/lib/morale/team-captain-service";
import { findeSpieltagsFixtures } from "@/lib/resolve/battle-mode-pps-duell";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";
import { kartenStrafenAktivFuer } from "@/lib/resolve/karten-strafen";
import { trainingsVorliebenAktivFuer } from "@/lib/resolve/trainings-vorlieben";
import { leiteTrainingsVorliebenAb } from "@/lib/training/trainings-vorlieben";

const LIGA = "an die Liga";

/* ---------- Charakter und Wichtigkeit ---------- */

export type Haltung = "mag" | "neutral" | "stoert";
type Gruende = Partial<Record<string, string>>;
export type CharakterRegel = { mag?: Gruende; stoert?: Gruende; neutral: string };
type Stufen = Record<Wichtigkeit, number>;
export type CharakterWerte = Record<Haltung, Stufen>;

export const w = (ergaenzung: number, stamm: number, star: number): Stufen => ({ ergaenzung, stamm, star });

export function haltungNach(p: KaderSpieler, regel: CharakterRegel): { haltung: Haltung; grund: string } {
  const zuege = traitsVon(p.player).sort();
  const pro = zuege.filter((z) => regel.mag?.[z]);
  const contra = zuege.filter((z) => regel.stoert?.[z]);
  if (pro.length > contra.length) return { haltung: "mag", grund: regel.mag![pro[0]!]! };
  if (contra.length > pro.length) return { haltung: "stoert", grund: regel.stoert![contra[0]!]! };
  return { haltung: "neutral", grund: pro.length ? "ist hin- und hergerissen" : regel.neutral };
}

export function moral(p: KaderSpieler, punkte: number, grund?: string): EreignisFolge {
  return { art: "moral", spielerIds: [p.id], punkte, wer: p.name, ...(grund ? { grund } : {}) };
}

export function moralNach(ctx: EreignisKontext, p: KaderSpieler, regel: CharakterRegel, werte: CharakterWerte): EreignisFolge {
  const { haltung, grund } = haltungNach(p, regel);
  return moral(p, werte[haltung][wichtigkeitVon(ctx.gameState, ctx.teamId, p.id)], grund);
}

/** Kader-Moral ohne die genannten Spieler. */
export function kaderMoral(ctx: EreignisKontext, punkte: number, ohne: string[] = []): EreignisFolge {
  return { art: "moral", spielerIds: kader(ctx.gameState, ctx.teamId).map((p) => p.id).filter((id) => !ohne.includes(id)), punkte, wer: "Kader" };
}

export function kachelnZu(ctx: EreignisKontext, p: KaderSpieler): { label: string; wert: string }[] {
  return [
    { label: "Wichtigkeit", wert: WICHTIGKEIT_WORT[wichtigkeitVon(ctx.gameState, ctx.teamId, p.id)] },
    { label: "Moral heute", wert: String(Math.round(moralVon(ctx.gameState, p.id))) },
  ];
}

/** Wurde dieser Brief diese Saison schon (an diesen Spieler) geschickt? */
export function schonDa(ctx: EreignisKontext, nr: string, spielerId?: string): boolean {
  return ereignisEintraege(ctx.gameState).some((e) => e.katalogNr === nr && e.teamId === ctx.teamId && e.seasonId === ctx.seasonId && (!spielerId || e.spielerId === spielerId));
}

/** Der wichtigste zuerst, bei Gleichstand die feste Saat. */
export function wichtigste(ctx: EreignisKontext, liste: KaderSpieler[]): KaderSpieler | null {
  const rang: Record<Wichtigkeit, number> = { star: 2, stamm: 1, ergaenzung: 0 };
  const mit = liste.map((p) => ({ p, r: rang[wichtigkeitVon(ctx.gameState, ctx.teamId, p.id)], s: saat(`${ctx.saveId}|${ctx.seasonId}|${ctx.spieltag}|${p.id}`) }));
  mit.sort((a, b) => b.r - a.r || a.s - b.s);
  return mit[0]?.p ?? null;
}

export function spielbereit(ctx: EreignisKontext): KaderSpieler[] {
  return kader(ctx.gameState, ctx.teamId).filter((p) => !istVerletzt(ctx.gameState, p.id, ctx.teamId));
}

/** Kennung des Kaderplatzes (die Transferliste fuehrt ihn, nicht den Spieler). */
export function vertragVon(gameState: EreignisKontext["gameState"], teamId: string, spielerId: string): string {
  return gameState.rosters.find((r) => r.teamId === teamId && r.playerId === spielerId)?.id ?? "";
}

/** Der Kapitaen, wenn es nicht der Spieler selbst ist. */
export function andererKapitaen(ctx: EreignisKontext, spielerId: string): KaderSpieler | null {
  const id = gespeicherterKapitaen(ctx.gameState, ctx.teamId)?.playerId;
  return id && id !== spielerId ? kader(ctx.gameState, ctx.teamId).find((p) => p.id === id) ?? null : null;
}

export const paar = (a: KaderSpieler, b: KaderSpieler, punkte: number): EreignisFolge => ({
  art: "beziehung",
  paare: [{ a: a.id, b: b.id, punkte }],
  wer: `${a.name} und ${b.name}`,
});

export function vorlage(nr: string, absender: EreignisVorlage["absender"], baue: (ctx: EreignisKontext) => EreignisBrief | null, art: EreignisVorlage["art"] = "brief"): EreignisVorlage {
  return { nr, ebene: "spieler", absender, art, charakter: [], baue };
}

/* ---------- S01 Strafe nach Vergehen ---------- */

const ZAHLT_SELBST: CharakterRegel = {
  neutral: "zahlt zähneknirschend",
  mag: { fair: "findet das nur gerecht", disciplined: "steht zum eigenen Fehler" },
  stoert: { mercenary: "rechnet jeden Cent nach", diva: "findet das eine Zumutung", renegade: "sieht sich im Recht", feisty: "kocht innerlich" },
};

const S01 = vorlage("S01", "vorstand", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  const vorher = gameState.season.matchdayIds?.[spieltag - 2];
  // KARTEN_STRAFEN (30.12.): dort kostet jede Karte schon nach Gehalt, der feste 2-C-Brief kaeme doppelt.
  if (!vorher || kartenStrafenAktivFuer(gameState, vorher)) return null;
  const sperren = (gameState.seasonState.kartenKonto?.sperren ?? []).filter((s) => s.gebuchtSaisonId === ctx.seasonId && s.gebuchtMatchdayId === vorher);
  const p = wichtigste(ctx, kader(gameState, teamId).filter((x) => sperren.some((s) => s.spielerId === x.id)));
  if (!p) return null;
  const rot = sperren.some((s) => s.spielerId === p.id && s.grund === "rot");
  const stufe = wichtigkeitVon(gameState, teamId, p.id);
  return {
    spielerId: p.id,
    titel: `Strafe für ${p.name}`,
    text: [
      rot
        ? `Am letzten Spieltag hat ${p.name} glatt Rot gesehen. Die Liga verhängt dafür eine Geldstrafe.`
        : `Am letzten Spieltag hat ${p.name} die fünfte Gelbe Karte gesehen. Die Liga verhängt dafür eine Geldstrafe.`,
      "Jetzt steht die Frage im Raum, wer das Geld bezahlt. In der Kabine wird genau hingeschaut, wie du damit umgehst.",
    ],
    kacheln: [kassenKachel(gameState, teamId), { label: "Strafe", wert: "2,0 C" }, { label: "Wichtigkeit", wert: WICHTIGKEIT_WORT[stufe] }],
    optionen: [
      { id: "uebernehmen", label: "Strafe übernehmen", detail: `Der Klub bezahlt, ${p.name} muss nichts zahlen.`, geste: "strafe", folgen: [{ art: "kasse", betrag: 2, an: LIGA }, moral(p, 6, "rechnet dir das hoch an")] },
      {
        id: "selbst",
        label: `${p.name} zahlt selbst`,
        detail: "Der Klub zahlt nichts dazu.",
        folgen: [moralNach(ctx, p, ZAHLT_SELBST, { mag: w(-4, -5, -6), neutral: w(-6, -8, -9), stoert: w(-8, -10, -12) })],
      },
      {
        id: "einspruch",
        label: "Einspruch einlegen",
        detail: "Die Liga halbiert die Strafe, dafür kommt eine Gebühr dazu. An der Sperre ändert das nichts.",
        folgen: [{ art: "kasse", betrag: 1.3, an: LIGA }, moral(p, -2, "hätte lieber Ruhe")],
      },
    ],
    standardOptionId: "selbst",
  };
});

/* ---------- S05 Will Kapitaen werden ---------- */

const ABGELEHNT_BINDE: CharakterRegel = {
  neutral: "schluckt die Absage",
  mag: { loyal: "bleibt dir trotzdem treu", relaxed: "kann warten", fair: "versteht die Entscheidung" },
  stoert: { egomaniac: "fühlt sich übergangen", diva: "fühlt sich übergangen", ambitious: "wollte unbedingt die Binde", vindictive: "merkt sich das" },
};

/** So viel Moral bringt die Binde ihrem Traeger (dieselbe Zahl wie in der Moralrechnung). */
const BINDEN_BONUS = 6;

/** Genau der Preis, den die bestehende Kapitaensregel beim Wechsel mitten in der Saison bucht (player-morale-service). */
function abgesetztPunkte(p: KaderSpieler): number {
  if (hatZug(p.player, ["egomaniac", "diva"])) return 15;
  return hatZug(p.player, ["ambitious", "eloquent"]) ? 12 : 5;
}

const S05 = vorlage("S05", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  if (!kapitaensProfilAktiv(gameState) || schonDa(ctx, "S05") || !kapitaensWechselStatus(gameState, teamId).moeglich) return null;
  const binde = gespeicherterKapitaen(gameState, teamId);
  const alt = binde ? kader(gameState, teamId).find((p) => p.id === binde.playerId) ?? null : null;
  if (!binde || !alt) return null;
  const messlatte = buildCaptainRecordForPlayer(gameState, teamId, alt.player).leadershipScore;
  const bewerber = spielbereit(ctx).filter((p) => p.id !== alt.id && hatZug(p.player, ["ambitious", "egomaniac"]) && buildCaptainRecordForPlayer(gameState, teamId, p.player).leadershipScore > messlatte);
  const p = wichtigste(ctx, bewerber);
  if (!p) return null;
  const vize = binde.vizePlayerId && binde.vizePlayerId !== p.id ? kader(gameState, teamId).find((x) => x.id === binde.vizePlayerId) ?? null : null;
  // Der Bonus der Binde (player-morale-service, „team_captain_role_boost“) wandert mit ihr.
  const bonus: EreignisFolge[] = [
    { art: "regel", wer: p.name, punkte: BINDEN_BONUS, dauer: "Bonus der Binde" },
    { art: "regel", wer: alt.name, punkte: -BINDEN_BONUS, dauer: "Bonus der Binde entfällt" },
  ];
  // Vor dem ersten gebuchten Spieltag ist der Wechsel frei; danach bucht die Kapitaensregel diesen Preis selbst.
  const preis: EreignisFolge[] = kapitaensWechselStatus(gameState, teamId).frei
    ? []
    : [
        { art: "regel", wer: alt.name, punkte: -abgesetztPunkte(alt), dauer: "bis Saisonende" },
        { art: "regel", wer: "Kader", punkte: KAPITAENS_WECHSEL_MORAL, dauer: `${KAPITAENS_WECHSEL_SPIELTAGE} Spieltage` },
      ];
  const optionen: EreignisOption[] = [
    {
      id: "binde",
      label: "Die Binde geben",
      detail: `${p.name} wird Kapitän. Ein zweiter Wechsel ist diese Saison nicht möglich.`,
      folgen: [{ art: "kapitaen", spielerId: p.id, wer: p.name, rolle: "kapitaen" }, moral(p, 8, "trägt die Binde"), paar(p, alt, -10), ...bonus, ...preis],
    },
  ];
  if (binde.vizePlayerId !== p.id) {
    optionen.push({
      id: "vize",
      label: "Zum Vize machen",
      detail: vize ? `${p.name} löst ${vize.name} als Vize ab.` : `${p.name} wird Vize, der Kapitän bleibt.`,
      folgen: [{ art: "kapitaen", spielerId: p.id, wer: p.name, rolle: "vize" }, moral(p, 3, "bekommt mehr Verantwortung"), ...(vize ? [moral(vize, -3, "verliert das Amt")] : [])],
    });
  }
  optionen.push({ id: "ablehnen", label: "Ablehnen", detail: "Alles bleibt, wie es ist.", folgen: [moralNach(ctx, p, ABGELEHNT_BINDE, { mag: w(-2, -2, -3), neutral: w(-4, -5, -6), stoert: w(-6, -8, -10) })] });
  return {
    spielerId: p.id,
    titel: `${p.name} will die Binde`,
    text: [
      `${p.name} führt in der Kabine schon länger das Wort, und heute kam es offen auf den Tisch: ${p.name} will Kapitän werden.`,
      `Bisher trägt ${alt.name} die Binde.`,
    ],
    kacheln: kachelnZu(ctx, p),
    optionen,
    standardOptionId: "ablehnen",
  };
});

/* ---------- S06 Wechselwunsch ---------- */

const GEHEN: CharakterRegel = {
  neutral: "hört sich das an",
  mag: { mercenary: "wittert den besseren Vertrag", ambitious: "will dorthin, wo mehr geht", renegade: "wollte sowieso weg" },
  stoert: { loyal: "will den Klub nicht verlassen", caring: "hängt an der Kabine", timid: "hat Angst vor dem Neuanfang" },
};

const BLEIBEN_MUSS: CharakterRegel = {
  neutral: "fügt sich nur ungern",
  mag: { loyal: "bleibt gern", relaxed: "nimmt es locker" },
  stoert: { mercenary: "sieht Geld auf der Straße liegen", ambitious: "fühlt sich festgehalten", renegade: "lässt sich nicht einsperren", vindictive: "trägt das lange nach" },
};

const S06 = vorlage("S06", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  const vorgemerkt = new Set((gameState.seasonState.transferSellMarkers ?? []).filter((m) => m.teamId === teamId).map((m) => m.playerId));
  const interessent = (id: string) => kiInteresseAnSpieler(gameState, id).find((i) => i.teamId !== teamId)?.teamId ?? null;
  const unruhig = spielbereit(ctx).filter((p) => {
    if (vorgemerkt.has(p.id) || istUnverkaeuflich(gameState, p.id) || istFrischVerlaengert(gameState, p.id) || istGelistet(gameState, teamId, vertragVon(gameState, teamId, p.id)) || schonDa(ctx, "S06", p.id)) return false;
    if (moralVon(gameState, p.id) < 35) return true;
    return hatZug(p.player, ["mercenary", "ambitious"]) && interessent(p.id) != null;
  });
  const p = wichtigste(ctx, unruhig);
  if (!p) return null;
  const klub = interessent(p.id);
  const stufe = wichtigkeitVon(gameState, teamId, p.id);
  const fans: EreignisFolge[] = hatZug(p.player, ["fanfavorite"]) ? [{ art: "fans", prozent: stufe === "star" ? -3 : stufe === "stamm" ? -2 : -1, grund: "Publikumsliebling" }] : [];
  const kapitaen = andererKapitaen(ctx, p.id);
  return {
    spielerId: p.id,
    titel: `${p.name} denkt an einen Wechsel`,
    text: [
      klub
        ? `${teamName(gameState, klub)} hat ${p.name} auf der Merkliste, und das ist in der Kabine nicht unbemerkt geblieben. Jetzt steht die Frage im Raum, ob ein Wechsel für dich in Betracht kommt.`
        : `${p.name} ist mit der Lage unzufrieden. Heute fiel der Satz, dass auch ein anderer Klub in Frage kommt.`,
      "Verkauft wird ohnehin erst im nächsten Fenster. Es geht darum, was du heute sagst.",
    ],
    kacheln: kachelnZu(ctx, p),
    optionen: [
      ...(listbar(gameState, teamId, p.id)
        ? [
            {
              id: "liste",
              label: "Auf die Transferliste setzen",
              detail: `${p.name} kommt auf die Transferliste. Verkauft ist damit noch nichts, über Angebote entscheidest du.`,
              folgen: [{ art: "vormerken" as const, spielerId: p.id, wer: p.name }, moralNach(ctx, p, GEHEN, { mag: w(3, 4, 5), neutral: w(2, 2, 1), stoert: w(-4, -5, -7) }), ...fans],
            },
          ]
        : []),
      {
        id: "reden",
        label: kapitaen ? "Den Kapitän reden lassen" : "Selbst das Gespräch suchen",
        detail: `${kapitaen ? `${kapitaen.name} nimmt ${p.name} zur Seite.` : "Ihr sprecht unter vier Augen."} Das Thema ruht für den Rest der Saison.`,
        folgen: [moral(p, stufe === "star" ? -2 : -1, "bleibt vorerst")],
      },
      {
        id: "ablehnen",
        label: "Ablehnen",
        detail: `${p.name} bleibt, und das sagst du auch so.`,
        folgen: [moralNach(ctx, p, BLEIBEN_MUSS, { mag: w(-3, -4, -5), neutral: w(-6, -8, -9), stoert: w(-8, -10, -12) }), kaderMoral(ctx, -1, [p.id])],
      },
    ],
    standardOptionId: "reden",
  };
});

/* ---------- S07 Treueschwur ---------- */

const S07 = vorlage("S07", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  const vertrag = new Map(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => [r.playerId, r]));
  const treue = spielbereit(ctx).filter((p) => {
    const r = vertrag.get(p.id);
    return r && hatZug(p.player, ["loyal"]) && moralVon(gameState, p.id) > 60 && laeuftMitDieserSaisonAus(r, gameState) && !schonDa(ctx, "S07", p.id) && !istLetzteSaison(gameState, p.id, teamId);
  });
  const p = wichtigste(ctx, treue);
  if (!p) return null;
  const stufe = wichtigkeitVon(gameState, teamId, p.id);
  return {
    spielerId: p.id,
    titel: `${p.name} will bleiben`,
    text: [
      `„Ich will nirgendwo anders hin“, sagt ${p.name}. Der Vertrag läuft am Saisonende aus, und jetzt steht die Frage im Raum, ob du weiter mit ${p.name} planst.`,
      "Über Gehalt und Laufzeit verhandelt ihr später ganz normal, aber dein Wort gilt.",
    ],
    kacheln: [...kachelnZu(ctx, p), { label: "Vertrag", wert: "läuft aus" }],
    optionen: [
      {
        id: "zusagen",
        label: "Verlängerung zusagen",
        detail: `Du versprichst, dass ${p.name} auch nächste Saison hier spielt. Steht ${p.name} dann nicht im Kader, ist das Wort gebrochen.`,
        folgen: [moral(p, 6, "fühlt sich gewollt"), { art: "bleibt", spielerId: p.id, wer: p.name, gebrochen: stufe === "star" ? -14 : stufe === "stamm" ? -12 : -9, fans: -3 }],
      },
      { id: "offen", label: "Offen lassen", detail: "Du legst dich noch nicht fest.", folgen: [moral(p, -2, "hatte auf ein Wort gehofft")] },
    ],
    standardOptionId: "offen",
  };
});

/* ---------- S11 Abschied ---------- */

const S11 = vorlage("S11", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  const buch = karriereBuchVon(gameState);
  const gehen = new Map((buch?.entscheidungen ?? []).filter((e) => e.ende && (menschenTeilAktiv(gameState, ABSCHIED_TEIL) ? klubHeute(gameState, e) : e.teamId) === teamId && ansageBekannt(gameState, e, teamId)).map((e) => [e.playerId, e] as const));
  const p = wichtigste(ctx, kader(gameState, teamId).filter((x) => gehen.has(x.id) && !schonDa(ctx, "S11", x.id)));
  if (!p) return null;
  return {
    spielerId: p.id,
    titel: `Karriereende: ${p.name}`,
    text: [
      gehen.get(p.id)?.verletzung
        ? `Nach der schweren Verletzung ist für ${p.name} Schluss. Bis zum Saisonende bleibt ${p.name} noch bei euch.`
        : `Am Ende dieser Saison ist Schluss. ${p.name} hat sich entschieden, und daran ist nichts mehr zu rütteln.`,
      ...(gehen.get(p.id)?.ansage === "klub" ? [`${p.name} sagt es nur euch. Nach außen soll es still bleiben.`] : []),
      `In der Kabine fragen einige, ob ihr ${p.name} gebührend verabschiedet.`,
    ],
    kacheln: [kassenKachel(gameState, teamId), { label: "Wichtigkeit", wert: WICHTIGKEIT_WORT[wichtigkeitVon(gameState, teamId, p.id)] }],
    optionen: [
      {
        id: "runde",
        label: "Abschiedsabend ausrichten",
        detail: "Ein Fest mit Fans, Kader und alten Bildern.",
        folgen: [{ art: "kasse", betrag: 0.5, an: STADT }, { art: "fans", prozent: 4 }, kaderMoral(ctx, 2)],
      },
      { id: "still", label: "Stiller Abschied", detail: "Ihr macht kein Aufheben darum.", folgen: [moral(p, -3, "hätte sich mehr gewünscht"), kaderMoral(ctx, -1, [p.id])] },
    ],
    standardOptionId: "still",
  };
});

/* ---------- S26 Wunschdisziplin ---------- */

const ABWINKEN: CharakterRegel = {
  neutral: "ist enttäuscht",
  mag: { loyal: "vertraut deiner Aufstellung", relaxed: "nimmt es locker", disciplined: "ordnet sich ein", flexible: "spielt auch anderswo gern" },
  stoert: { ambitious: "wollte unbedingt ran", diva: "hält das für eine Frechheit", egomaniac: "sieht sich klar vorne", obsessive: "denkt an nichts anderes", vindictive: "merkt sich das" },
};

/** Disziplin-Seiten eines Spieltags (1-basiert) aus dem gespeicherten Spielplan. */
export function disziplinenAm(gameState: EreignisKontext["gameState"], spieltag: number): { side: "d1" | "d2"; disziplinId: string; name: string }[] {
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  const plan = (gameState.seasonState.disciplineSchedule ?? []).find((e) => e.seasonId === gameState.season.id && e.matchdayId === matchdayId);
  return ([["d1", plan?.discipline1], ["d2", plan?.discipline2]] as const).flatMap(([side, slot]) => (slot?.playerCount ? [{ side, disziplinId: slot.disciplineId, name: slot.displayName }] : []));
}

/** Stand der Spieler an diesem Spieltag in der Aufstellung dieser Disziplin-Seite? */
export function standDrin(gameState: EreignisKontext["gameState"], teamId: string, spielerId: string, spieltag: number, side: "d1" | "d2"): boolean {
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  return (gameState.seasonState.lineupDrafts ?? []).some(
    (d) => d.teamId === teamId && d.seasonId === gameState.seasonState.seasonId && d.matchdayId === matchdayId && d.entries.some((e) => e.disciplineSide === side && (e.playerId === spielerId || e.activePlayerId === spielerId)),
  );
}

const S26 = vorlage("S26", "kabine", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  if (spieltag < 3 || !trainingsVorliebenAktivFuer(gameState)) return null;
  const laenge = gameState.season.matchdayIds?.length || 20;
  const vergangen = new Map<string, { spieltag: number; side: "d1" | "d2" }[]>();
  for (let t = 1; t < spieltag; t += 1) for (const d of disziplinenAm(gameState, t)) vergangen.set(d.disziplinId, [...(vergangen.get(d.disziplinId) ?? []), { spieltag: t, side: d.side }]);
  const kommt = new Map<string, string>();
  for (let t = spieltag; t <= Math.min(laenge, spieltag + 2); t += 1) for (const d of disziplinenAm(gameState, t)) kommt.set(d.disziplinId, d.name);
  const wunsch = new Map<string, { id: string; name: string }>();
  const unzufrieden = spielbereit(ctx).filter((p) => {
    if (schonDa(ctx, "S26", p.id)) return false;
    const treffer = leiteTrainingsVorliebenAb(p.player, ctx.seasonId).lieblinge.find((d) => {
      const zwei = vergangen.get(d) ?? [];
      return kommt.has(d) && zwei.length >= 2 && zwei.every((v) => !standDrin(gameState, teamId, p.id, v.spieltag, v.side));
    });
    if (treffer) wunsch.set(p.id, { id: treffer, name: kommt.get(treffer)! });
    return Boolean(treffer);
  });
  const p = wichtigste(ctx, unzufrieden);
  if (!p) return null;
  const d = wunsch.get(p.id)!;
  const stufe = wichtigkeitVon(gameState, teamId, p.id);
  const kapitaen = andererKapitaen(ctx, p.id);
  return {
    spielerId: p.id,
    titel: `${p.name} will in ${d.name} ran`,
    text: [
      `${d.name} ist in dieser Saison eine Lieblingsdisziplin von ${p.name}. Zweimal stand sie auf dem Plan, und beide Male ohne ${p.name} in der Aufstellung.`,
      `Bald ist ${d.name} wieder dran, und ${p.name} möchte dabei sein.`,
    ],
    kacheln: [...kachelnZu(ctx, p), { label: "Lieblingsdisziplin", wert: d.name }],
    optionen: [
      {
        id: "zusagen",
        label: "Einsatz zusagen",
        detail: `Ein Einsatz in ${d.name} innerhalb der nächsten drei Spieltage. Bei Verletzung oder Sperre gilt die Zusage nicht als gebrochen.`,
        folgen: [
          moral(p, 4, "freut sich darauf"),
          { art: "zusage", spielerId: p.id, wer: p.name, einsaetze: 1, spieltage: 3, gehalten: 3, gebrochen: stufe === "star" ? -11 : stufe === "stamm" ? -8 : -6, disziplinId: d.id, disziplinName: d.name },
        ],
      },
      {
        id: "erklaeren",
        label: "Erklären, warum nicht",
        detail: kapitaen ? `${kapitaen.name} sitzt mit am Tisch.` : "Du erklärst deine Aufstellung.",
        folgen: [moral(p, -2, "versteht dich halbwegs"), ...(kapitaen ? [paar(p, kapitaen, 2)] : [])],
      },
      { id: "abwinken", label: "Abwinken", detail: "Dafür hast du keine Zeit.", folgen: [moralNach(ctx, p, ABWINKEN, { mag: w(-2, -3, -3), neutral: w(-4, -5, -6), stoert: w(-6, -8, -9) })] },
    ],
    standardOptionId: "erklaeren",
  };
});

/* ---------- S34 Gegen den alten Klub ---------- */

/** Der Gegner an diesem Spieltag laut Spielplan (null ohne Paarung). */
export function gegnerAm(gameState: EreignisKontext["gameState"], teamId: string, spieltag: number): string | null {
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  if (!matchdayId) return null;
  const spiel = findeSpieltagsFixtures(gameState, matchdayId).find((f) => f.homeTeamId === teamId || f.awayTeamId === teamId);
  if (!spiel) return null;
  return spiel.homeTeamId === teamId ? spiel.awayTeamId : spiel.homeTeamId;
}

const S34 = vorlage("S34", "kabine", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  const gegner = gegnerAm(gameState, teamId, spieltag);
  if (!gegner) return null;
  // Der Wechsel, mit dem der Spieler zu uns kam: zaehlt nur, wenn er vom heutigen Gegner verkauft wurde.
  const zuletzt = new Map<string, string | null>();
  for (const t of gameState.transferHistory ?? []) {
    if (t.toTeamId === teamId) zuletzt.set(t.playerId, t.fromTeamId);
  }
  const p = wichtigste(ctx, spielbereit(ctx).filter((x) => zuletzt.get(x.id) === gegner && !schonDa(ctx, "S34", x.id)));
  if (!p) return null;
  const klub = teamName(gameState, gegner);
  const stufe = wichtigkeitVon(gameState, teamId, p.id);
  const kapitaen = andererKapitaen(ctx, p.id);
  return {
    spielerId: p.id,
    titel: `${p.name} trifft auf den alten Klub`,
    fristSpieltage: 1,
    text: [
      `Am Spieltag ${spieltag} geht es gegen ${klub}, den Klub, der ${p.name} verkauft hat.`,
      `Für ${p.name} ist das kein Spiel wie jedes andere.`,
    ],
    kacheln: kachelnZu(ctx, p),
    optionen: [
      {
        id: "einsatz",
        label: "Einsatz zusagen",
        detail: `${p.name} steht gegen ${klub} in der Aufstellung. Bei Verletzung oder Sperre gilt die Zusage nicht als gebrochen.`,
        folgen: [
          moral(p, 4, "brennt auf dieses Spiel"),
          { art: "zusage", spielerId: p.id, wer: p.name, einsaetze: 1, spieltage: 1, gehalten: 2, gebrochen: stufe === "star" ? -8 : stufe === "stamm" ? -6 : -4, nurSpieltag: spieltag },
        ],
      },
      ...(kapitaen
        ? [{ id: "binde", label: "Ehrenbinde beim Einlaufen", detail: "Nur eine Geste, an den Rollen ändert sich nichts.", folgen: [moral(p, 6, "läuft stolz ein"), moral(kapitaen, -2, "gibt die Geste nur ungern ab")] }]
        : []),
      { id: "nichts", label: "Kein Sonderwunsch", detail: "Ihr behandelt das Spiel wie jedes andere.", folgen: [moral(p, -2, "hatte mehr erwartet")] },
    ],
    standardOptionId: "nichts",
  };
});

/* ---------- S35 Suendenbock ---------- */

const SCHWEIGEN: CharakterRegel = {
  neutral: "fühlt sich allein gelassen",
  mag: { cool: "lässt das an sich abprallen", coldblooded: "liest keine Zeitung", relaxed: "nimmt es locker" },
  stoert: { fainthearted: "nimmt sich das sehr zu Herzen", timid: "traut sich kaum vor die Tür", paranoid: "vermutet Absicht dahinter", diva: "erwartet Schutz" },
};

/** Hoechstens so weit darf die Niederlage auseinanderliegen, um als knapp zu gelten (Anteil am Ergebnis des Gegners). */
export const KNAPP_ANTEIL = 0.1;
/** So weit unter dem Schnitt der Mitspieler gilt ein Einsatz als klar der schwaechste. */
export const SCHWACH_ANTEIL = 0.8;

const S35 = vorlage("S35", "kabine", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 2];
  if (!matchdayId) return null;
  const resultIds = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === ctx.seasonId && r.matchdayId === matchdayId).map((r) => r.id));
  const knapp = (gameState.seasonState.disciplineResults ?? []).filter((r) => {
    if (r.teamId !== teamId || !resultIds.has(r.matchdayResultId) || !r.duellSeiten) return false;
    const [eigen, gegner] = r.duellSeiten;
    return eigen < gegner && gegner > 0 && (gegner - eigen) / gegner <= KNAPP_ANTEIL;
  });
  const imKader = new Map(spielbereit(ctx).map((p) => [p.id, p]));
  for (const spiel of knapp) {
    const zeilen = (gameState.seasonState.playerDisciplinePerformances ?? []).filter((z) => z.teamId === teamId && z.matchdayResultId === spiel.matchdayResultId && z.disciplineSide === spiel.disciplineSide);
    if (zeilen.length < 3) continue;
    const sortiert = [...zeilen].sort((a, b) => a.finalPlayerScore - b.finalPlayerScore || a.playerId.localeCompare(b.playerId));
    const letzte = sortiert[0]!;
    const rest = sortiert.slice(1);
    const schnitt = rest.reduce((s, z) => s + z.finalPlayerScore, 0) / rest.length;
    const p = imKader.get(letzte.playerId);
    if (!p || schnitt <= 0 || letzte.finalPlayerScore > schnitt * SCHWACH_ANTEIL) continue;
    const disziplin = gameState.disciplines.find((d) => d.id === spiel.disciplineId)?.name ?? "der letzten Disziplin";
    const kapitaen = andererKapitaen(ctx, p.id);
    return {
      spielerId: p.id,
      titel: `${p.name} steht am Pranger`,
      text: [
        `In ${disziplin} ging es knapp verloren, und ${p.name} hatte den schwächsten Auftritt. Die Zeitung nennt den Namen ganz offen.`,
        "Die Kabine wartet ab, was du dazu sagst.",
      ],
      kacheln: kachelnZu(ctx, p),
      optionen: [
        { id: "ruecken", label: `Öffentlich hinter ${p.name} stellen`, detail: "Du nimmst die Schuld auf dich.", geste: "ruecken", folgen: [moral(p, 5, "spürt deinen Rückhalt"), { art: "fans", prozent: -1 }] },
        { id: "intern", label: "Intern klären", detail: "Ihr redet unter euch.", folgen: [moral(p, 1, "ist erleichtert")] },
        {
          id: "schweigen",
          label: "Schweigen",
          detail: "Du sagst nichts dazu.",
          folgen: [moralNach(ctx, p, SCHWEIGEN, { mag: w(-1, -1, -2), neutral: w(-3, -4, -5), stoert: w(-5, -7, -9) }), ...(kapitaen ? [paar(p, kapitaen, -2)] : [])],
        },
      ],
      standardOptionId: "intern",
    };
  }
  return null;
});

export const SPIELER_VORLAGEN = { S01, S05, S06, S07, S11, S26, S34, S35 } as const;
