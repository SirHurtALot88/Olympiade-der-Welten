/**
 * ANSICHT DER BINDE (07.12., Mockup `public/mockups/kapitaen-07-12.html`): Zeilen fuer den Dialog „Kapitän wählen“, die Kachel im Team und den
 * Kapitaens-Moment. Rechnet NICHTS eigenes: jede Zahl kommt aus `kapitaens-profil-rechner.ts`, `kapitaens-binde.ts`, `kapitaens-form.ts` bzw.
 * der Moral-Rechnung (gezeigt = gebucht). Texte geschlechtsrichtig ueber `kapitaens-sprache.ts`.
 */
import { kapitaenVerletztFuer } from "@/lib/resolve/kapitaen-verletzt";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getCachedPlayerRatingContractMap, mvsAlsGuete, mvsBetrag } from "@/lib/foundation/player-rating-contract";
import { istEinsetzbar } from "@/lib/fatigue/fatigue-injury-service";
import {
  anzahlGebuchterSpieltage,
  gespeicherterKapitaen,
  kapitaensBindeFuer,
  kapitaensStrahlkraft,
  kapitaensVorstandsDaempfung,
  kapitaensProfilVon,
  naechsterSpieltag,
  type KapitaensBinde,
} from "@/lib/morale/kapitaens-binde";
import { kapitaensBilanzDesTeams } from "@/lib/morale/kapitaens-bilanz";
import { kapitaensFormFaktor } from "@/lib/morale/kapitaens-form";
import {
  besteKapitaensWirkung,
  fuehrungswertAlt,
  KAPITAENS_FORM_MAX,
  KAPITAENS_ROLLEN_NAME,
  KAPITAENS_WIRKUNG_VON,
  KAPITAENS_WIRKUNGEN,
  kapitaensWirkungsWert,
  type KapitaensProfil,
  type KapitaensRolle,
  type KapitaensWirkungKey,
  type KapitaensWirkungStufe,
} from "@/lib/morale/kapitaens-profil-rechner";
import { kapitaensErnennenText, kapitaensTitel, vizeSatz } from "@/lib/morale/kapitaens-sprache";
import { buildTeamPlayerDemandMap } from "@/lib/morale/player-demands-service";
import { kapitaensMoralUrsachen } from "@/lib/morale/player-morale-service";
import { kapitaensWechselStatus } from "@/lib/morale/team-captain-service";

export { vz } from "@/lib/morale/kapitaens-moment-text";
import { werbeKurveFuer } from "@/lib/marketing/marketing-regel";
import { vz } from "@/lib/morale/kapitaens-moment-text";

export function ton(x: number): "plus" | "minus" | "null" {
  return x > 0.04 ? "plus" : x < -0.04 ? "minus" : "null";
}

/**
 * WERBE-STERNKURVE (Stempel `marketingRegel.werbeKurve`): dort gibt es den Posten „Kapitän“ im Team-Anteil nicht, jeder Spieler bringt dem
 * Verein den Werbesatz. Strahlkraft wirkt dann NUR auf die Moral bei „Verein nimmt mehr“ (`satzMoralAus`: −1/20 je Punkt). `werbeStar` muss
 * deshalb in jeden Text, sonst verspricht die Anzeige Geld, das nie gebucht wird.
 */
export type WirkungsTextOptionen = { werbeStar?: boolean };

export function kapitaensWirkungSatz(key: KapitaensWirkungKey, positiv: boolean, optionen: WirkungsTextOptionen = {}): string {
  if (key === "strahl" && optionen.werbeStar) {
    return positiv ? "dämpft den Moral-Ärger, wenn der Verein mehr Werbegeld nimmt" : "verstärkt den Moral-Ärger, wenn der Verein mehr Werbegeld nimmt";
  }
  const def = KAPITAENS_WIRKUNG_VON[key];
  return positiv ? def.gut : def.schlecht;
}

/** Wirkung einer Stufe als Klartext in ihrer Einheit (Mockup `eff`). */
export function wirkungsText(key: KapitaensWirkungKey, stufe: number, optionen: WirkungsTextOptionen = {}): string {
  // Form-Wirkungen tragen den Disziplin-Faktor (Standard der Tabelle `kapitaens-form-faktoren.json`): gezeigt = gebucht.
  const v = kapitaensWirkungsWert(key, stufe) * (key === "plan" || key === "nerven" ? kapitaensFormFaktor(null) : 1);
  switch (key) {
    case "rueckhalt":
      return `Moralverlust je Ereignis ${vz(-v, 1)}`;
    case "aufrichten":
      return `${vz(v, 1)} Moral für alle nach einem verlorenen Spieltag`;
    case "kabine":
      return `Ärger aus Forderungen und Bank ${vz(-v, 0)} %`;
    case "vorstand":
      return `Vorstands-Druck ${vz(-v, 1)}`;
    case "strahl":
      return optionen.werbeStar ? `Werbe-Ärger bei „Verein nimmt mehr“ ${vz(-v * 5, 0)} %` : `Team-Anteil am Werbegeld ${vz(v, 1)} Punkte`;
    case "plan":
      return `Kapitäns-Karte bis ${vz(v, 1)} Form`;
    case "nerven":
      return `bis ${vz(v, 1)} Form im Rivalen-Duell`;
    case "haerte":
      return `Erschöpfungs-Aufbau ${vz(-v, 1)} %`;
  }
}

export type KapitaensWirkZeile = {
  key: KapitaensWirkungKey;
  name: string;
  kurz: string;
  wertung: boolean;
  stufe: number;
  ton: "plus" | "minus" | "null";
  text: string;
  herleitung: string;
};

function herleitungVon(w: KapitaensWirkungStufe): string {
  const teile = w.teile.map((t) => `${t.text} ${vz(t.wert, 1)}`);
  if (w.deckel === "max") teile.push("Deckel +5");
  if (w.deckel === "min") teile.push("Deckel −2");
  if (w.deckel === "gesamt") teile.push("Gesamtdeckel 24");
  return teile.join(" · ");
}

export function wirkZeilen(profil: KapitaensProfil, optionen: WirkungsTextOptionen = {}): KapitaensWirkZeile[] {
  return profil.wirkungen.map((w) => {
    const def = KAPITAENS_WIRKUNG_VON[w.key];
    return { key: w.key, name: def.name, kurz: def.kurz, wertung: def.wertung, stufe: w.stufe, ton: ton(w.stufe), text: wirkungsText(w.key, w.stufe, optionen), herleitung: herleitungVon(w) };
  });
}

/** Staerken (Stufe ≥ 2, hoechstens drei) und Schwaechen (Stufe ≤ 0,6, hoechstens drei) in Klartext. */
export function klartext(profil: KapitaensProfil, optionen: WirkungsTextOptionen = {}): { staerken: Array<{ text: string; stufe: number }>; schwaechen: Array<{ text: string; stufe: number }> } {
  const sortiert = profil.wirkungen.slice().sort((a, b) => b.stufe - a.stufe);
  const staerken = sortiert.filter((w) => w.stufe >= 2).slice(0, 3).map((w) => ({ text: kapitaensWirkungSatz(w.key, true, optionen), stufe: w.stufe }));
  const schwaechen = sortiert
    .filter((w) => w.stufe <= 0.6)
    .reverse()
    .slice(0, 3)
    .map((w) => ({ text: w.stufe < -0.04 ? kapitaensWirkungSatz(w.key, false, optionen) : `kaum Wirkung: ${KAPITAENS_WIRKUNG_VON[w.key].name}`, stufe: w.stufe }));
  return { staerken, schwaechen };
}

export type KapitaensKandidat = {
  player: Player;
  playerId: string;
  name: string;
  rolle: KapitaensRolle;
  rolleName: string;
  profil: KapitaensProfil;
  summe: number;
  fuehrungAlt: number;
  istKapitaen: boolean;
  istVize: boolean;
  verletzt: boolean;
  fordertBinde: string | null;
};

/** Alle Kaderspieler als Kandidaten, nach Summe sortiert (Rang 1 = beste Summe). */
export function kapitaensKandidaten(gameState: GameState, teamId: string): KapitaensKandidat[] {
  const ids = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const record = gespeicherterKapitaen(gameState, teamId);
  const ratings = getCachedPlayerRatingContractMap(gameState);
  const md = naechsterSpieltag(gameState);
  let forderungen: ReturnType<typeof buildTeamPlayerDemandMap> | null = null;
  try {
    forderungen = buildTeamPlayerDemandMap(gameState, teamId);
  } catch {
    forderungen = null;
  }
  return gameState.players
    .filter((p) => ids.has(p.id))
    .map((p) => {
      const profil = kapitaensProfilVon(gameState, teamId, p);
      const forderung = (forderungen?.get(p.id) ?? []).find((d) => d.type === "captaincy") ?? null;
      return {
        player: p,
        playerId: p.id,
        name: p.name,
        rolle: profil.rolle,
        rolleName: KAPITAENS_ROLLEN_NAME[profil.rolle],
        profil,
        summe: profil.summe,
        fuehrungAlt: fuehrungswertAlt(p, mvsAlsGuete(mvsBetrag(ratings.get(p.id)))),
        istKapitaen: record?.playerId === p.id,
        istVize: record?.vizePlayerId === p.id,
        verletzt: md ? !istEinsetzbar(gameState, p.id, teamId, md) : false,
        fordertBinde: forderung ? forderung.label : null,
      };
    })
    .sort((a, b) => b.summe - a.summe || a.name.localeCompare(b.name, "de"));
}

export type KapitaensSortKey = "name" | "rolle" | "summe" | "alt" | KapitaensWirkungKey;

/** Sortierung der Wahl-Tabelle; `ab` = absteigend (Zahlen) bzw. A–Z umgekehrt (Text). */
export function sortiereKandidaten(zeilen: KapitaensKandidat[], key: KapitaensSortKey, ab: boolean): KapitaensKandidat[] {
  const wert = (x: KapitaensKandidat): number | string =>
    key === "name" ? x.name : key === "rolle" ? x.rolleName : key === "summe" ? x.summe : key === "alt" ? x.fuehrungAlt : x.profil.stufen[key];
  return zeilen.slice().sort((a, b) => {
    const x = wert(a);
    const y = wert(b);
    const c = typeof x === "string" ? String(y).localeCompare(x, "de") : (x as number) - (y as number);
    return ab ? -c : c;
  });
}

/** Hinweis unter dem Profil: Form-Deckel, Kapitaen auf dem Platz, Preis eines Wechsels. Geschlechtsrichtig, ohne Pronomen bei neutral. */
export function formHinweis(gameState: GameState, teamId: string, kandidat: KapitaensKandidat): { roh: number; gedeckelt: number; text: string } {
  const f = kapitaensFormFaktor(null);
  const roh = Math.max(0, kapitaensWirkungsWert("plan", kandidat.profil.stufen.plan) * f) + Math.max(0, kapitaensWirkungsWert("nerven", kandidat.profil.stufen.nerven) * f);
  const gedeckelt = Math.min(KAPITAENS_FORM_MAX, roh);
  const deckel = roh > KAPITAENS_FORM_MAX ? ` (hier ${vz(roh)}, gedeckelt auf ${vz(gedeckelt)})` : ` (hier ${vz(roh)})`;
  const status = kapitaensWechselStatus(gameState, teamId);
  const wechsel = kandidat.istKapitaen ? "" : status.frei ? "" : status.moeglich ? " Ein Wechsel mitten in der Saison kostet den Kader 3 Moral." : " Der Wechsel dieser Saison ist verbraucht.";
  return {
    roh,
    gedeckelt,
    text: `Gold zählt als Form in der Wertung: zusammen höchstens +3,0 Form je Spieler${deckel}, voll nur, wenn ${kandidat.name} selbst aufgestellt ist, sonst halb${kapitaenVerletztFuer(gameState) === "neu" ? " (verletzt und ohne fitten Vize gar nicht)" : ""}.${wechsel}`,
  };
}

export function ernennenKnopf(kandidat: Pick<KapitaensKandidat, "player">): string {
  return kapitaensErnennenText(kandidat.player);
}

/* ------------------------------------------------------------------------------------------------------------------------------ */
/* Kachel                                                                                                                          */
/* ------------------------------------------------------------------------------------------------------------------------------ */

export type KapitaensVerlaufZeile = {
  nr: number;
  matchdayId: string;
  gegnerTeamId: string | null;
  rivale: boolean;
  traeger: string;
  vertretung: boolean;
  eigenePunkte: number | null;
  gegnerPunkte: number | null;
  /** Hoechste gebuchte Kapitaens-Form eines Aufgestellten an diesem Spieltag. */
  form: number;
  chips: Array<{ art: "w" | "m" | "n"; text: string }>;
};

export type KapitaensKachel = {
  binde: KapitaensBinde;
  titel: string;
  werbeStar: boolean;
  zeilen: KapitaensWirkZeile[];
  vize: { name: string; rolleName: string; satz: string } | null;
  vertretungText: string | null;
  summeMitVize: number;
  zaehler: { moralGepuffert: number; spieler: number; formGebucht: number; formDisziplinen: number; disziplinen: number; vorstand: number; druckJetzt: number | null; werbegeld: number };
  verlauf: KapitaensVerlaufZeile[];
  wechsel: ReturnType<typeof kapitaensWechselStatus>;
  gebucht: number;
};

function punkteVon(gameState: GameState, matchdayId: string, teamId: string): number | null {
  const res = (gameState.seasonState.matchdayResults ?? []).find((r) => r.seasonId === gameState.season.id && r.matchdayId === matchdayId && r.status === "preview_applied");
  if (!res) return null;
  const zeilen = (gameState.seasonState.disciplineResults ?? []).filter((d) => d.matchdayResultId === res.id && d.teamId === teamId && typeof d.teamPoints === "number");
  return zeilen.length ? zeilen.reduce((s, d) => s + (d.teamPoints ?? 0), 0) : null;
}

export function kapitaensKachel(gameState: GameState, teamId: string): KapitaensKachel | null {
  const binde = kapitaensBindeFuer(gameState, teamId);
  if (!binde) return null;
  const vizeProfil = binde.vize ? kapitaensProfilVon(gameState, teamId, binde.vize) : null;
  const beste = vizeProfil ? besteKapitaensWirkung(vizeProfil) : null;
  const vize =
    binde.vize && vizeProfil && beste
      ? {
          name: binde.vize.name,
          rolleName: KAPITAENS_ROLLEN_NAME[vizeProfil.rolle],
          satz: vizeSatz(binde.vize, binde.kapitaen, KAPITAENS_WIRKUNG_VON[beste.key].name, vz(Math.max(0, beste.stufe) / 2)),
        }
      : null;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId);
  let moral = 0;
  for (const id of kader) for (const r of kapitaensMoralUrsachen(gameState, id, teamId)) if (r.reasonId !== "kapitaen_wechsel_unruhe") moral += r.valueDelta;
  const bilanz = kapitaensBilanzDesTeams(gameState, teamId);
  const formGebucht = bilanz.reduce((s, e) => s + e.form.reduce((t, f) => t + f.summe, 0), 0);
  const formDisziplinen = bilanz.filter((e) => e.form.some((f) => f.summe !== 0)).length;
  const druck = gameState.seasonState.boardConfidence?.[teamId]?.perceivedPressure ?? null;
  const ids = gameState.season.matchdayIds ?? [];
  const jeSpieltag = new Map<string, typeof bilanz>();
  for (const e of bilanz) jeSpieltag.set(e.matchdayId, [...(jeSpieltag.get(e.matchdayId) ?? []), e]);
  const verlauf: KapitaensVerlaufZeile[] = [...jeSpieltag.entries()].map(([matchdayId, eintraege]) => {
    const erster = eintraege[0];
    const gegner = erster.gegnerTeamIds.length === 1 ? erster.gegnerTeamIds[0] : null;
    const chips: KapitaensVerlaufZeile["chips"] = [];
    for (const e of eintraege) {
      const nerv = e.form.find((f) => f.nerven !== 0)?.nerven ?? 0;
      if (e.rivale && nerv !== 0) chips.push({ art: nerv > 0 ? "w" : "n", text: `Nervenstärke ${vz(nerv)} Form` });
      const plan = e.form.find((f) => f.plan !== 0)?.plan ?? 0;
      if (e.karte && plan !== 0) chips.push({ art: plan > 0 ? "w" : "n", text: `Kapitäns-Karte ${e.kapitaenAufgestellt ? "" : "halb "}${vz(plan)} Form${e.form.some((f) => f.summe !== f.plan + f.nerven) ? ", Deckel 3,0" : ""}` });
    }
    const eigene = punkteVon(gameState, matchdayId, teamId);
    const gegnerPunkte = gegner ? punkteVon(gameState, matchdayId, gegner) : null;
    if (eigene != null && gegnerPunkte != null && eigene < gegnerPunkte) {
      const auf = kapitaensWirkungsWert("aufrichten", erster.stufen.aufrichten ?? 0);
      if (auf !== 0) chips.push({ art: auf > 0 ? "m" : "n", text: `Aufrichten ${vz(auf)} Moral` });
    }
    return {
      nr: ids.indexOf(matchdayId) + 1,
      matchdayId,
      gegnerTeamId: gegner,
      rivale: eintraege.some((e) => e.rivale),
      traeger: erster.traegerName,
      vertretung: erster.vertretung,
      eigenePunkte: eigene,
      gegnerPunkte,
      form: Math.max(0, ...eintraege.flatMap((e) => e.form.map((f) => f.summe))),
      chips,
    };
  });
  return {
    binde,
    titel: kapitaensTitel(binde.traeger),
    werbeStar: werbeKurveFuer(gameState) === "star",
    zeilen: wirkZeilen(binde.profil, { werbeStar: werbeKurveFuer(gameState) === "star" }),
    vize,
    vertretungText: binde.vertretung ? `${binde.traeger.name} vertritt ${binde.kapitaen.name}` : null,
    summeMitVize: binde.profil.summe,
    zaehler: {
      moralGepuffert: Math.round(moral * 10) / 10,
      spieler: kader.length,
      formGebucht: Math.round(formGebucht * 10) / 10,
      formDisziplinen,
      disziplinen: bilanz.length,
      vorstand: kapitaensVorstandsDaempfung(gameState, teamId) ?? 0,
      druckJetzt: druck,
      werbegeld: kapitaensStrahlkraft(gameState, teamId)?.punkte ?? 0,
    },
    verlauf,
    wechsel: kapitaensWechselStatus(gameState, teamId),
    gebucht: anzahlGebuchterSpieltage(gameState),
  };
}

export { kapitaensMomentText, type KapitaensMomentText } from "@/lib/morale/kapitaens-moment-text";

export const KAPITAENS_WIRKUNGEN_ANSICHT = KAPITAENS_WIRKUNGEN;
