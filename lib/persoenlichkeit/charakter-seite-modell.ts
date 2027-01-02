/**
 * REITER „CHARAKTER“ DER SPIELERAKTE, Datenkern (23.12.; Mockup `public/mockups/profil-rest-22-12/charakter.html`, Doku `docs/design/profil-rest-22-12.md`).
 *
 * REINE ANZEIGE: liest den Spielstand und baut, was der Reiter zeigt. Nichts wird gebucht. Zwei getrennte Formen:
 *  - `eigen`  Spieler des aktiven Managers: neun Werte als Zahl, Moral mit Gruenden, Wuensche, Kabine.
 *  - `fremd`  nie eine Zahl zum Charakter und nie eine Schaetzung: nur der Begriff (je nach Wissen), sichtbare Wesenszuege und was jeder von aussen sieht.
 *             Aus fremden Charakterwerten wird hier NICHTS gerechnet (ein Test prueft das), verglichen werden nur UNSERE Werte mit dem bekannten Begriff.
 * Gezeigt = gebucht: Werte, Begriffe, Passung, Rolle, Kapitaen, Wirkungen und Sichtbarkeit kommen aus denselben Funktionen, die das Spiel benutzt.
 */
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import { erwarteteRolleImTeam } from "@/lib/contracts/tisch-vertragspunkte";
import type { GameState, KaderRolle, Player } from "@/lib/data/olyDataTypes";
import { FAMILIE_FARBE, familienWort, familieVon } from "@/lib/beziehungen/familie";
import {
  beziehungenVon,
  eintragVon,
  spielerBeziehungenVon,
  stufeFuerWert,
  beziehungsWert,
  BEZIEHUNG_STUFE_FARBE,
  BEZIEHUNG_STUFE_NAME,
  type BeziehungsStufe,
  type SpielerBeziehungenStand,
} from "@/lib/beziehungen/spieler-beziehungen";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { spieltagNummer } from "@/lib/foundation/spielerprofil-modell";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { hatEgoAnspruch, rollenNameFuer, rolleMitEgo, rolleNachRang, rollenInfo } from "@/lib/market/kaderrolle";
import { anzahlGebuchterSpieltage, kapitaenAltFormel } from "@/lib/morale/kapitaens-binde";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { moralGrundText } from "@/lib/morale/moral-grund-text";
import { begriffFuer, type CharakterAnzeige } from "@/lib/persoenlichkeit/persoenlichkeit-anzeige";
import {
  PERSOENLICHKEITS_WERTE,
  PERSOENLICHKEITS_WERT_NAME,
  PERSOENLICHKEIT_AUFFAELLIG,
  PERSOENLICHKEIT_MINDEST_PASSUNG,
  begriffMerkmale,
  begriffPassung,
  charakterAbstand,
  persoenlichkeitVon,
  persoenlichkeitsHerleitung,
  sichereMerkmale,
  type PersoenlichkeitsWert,
  type WertHerleitung,
} from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { wesenszugWirkungen, type WesenszugWirkung } from "@/lib/persoenlichkeit/wesenszug-wirkung";
import { entwicklungNeuFuer } from "@/lib/resolve/entwicklung-regel";
import { trainingsVorliebenAktivFuer } from "@/lib/resolve/trainings-vorlieben";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { entwicklungsParameterFuer } from "@/lib/training/entwicklung-neu";
import { vorliebenSicht } from "@/lib/training/trainings-vorlieben-sicht";
import { aktuellesTrainingsZielId, leiteTrainingsVorliebenAb, VORLIEBE_MORAL_LIEBLING, VORLIEBE_MORAL_UNGELIEBT } from "@/lib/training/trainings-vorlieben";

export type CharakterWert = {
  key: PersoenlichkeitsWert;
  name: string;
  wert: number;
  kaderSchnitt: number;
  rang: number;
  auffaellig: "hoch" | "niedrig" | null;
  herleitung: WertHerleitung;
};

export type HerkunftAnteil = { id: "traits" | "unterklassen" | "attribute" | "gesinnung" | "klasse"; name: string; prozent: number; was: string };

export type Wesenszug = { kennung: string; name: string; gut: boolean; wirkungen: WesenszugWirkung[] };

export type Beziehungsbild = {
  /** Unsere Sicht (Spieler der Akte bzw. unser Spieler) und die Gegenseite als gerichtete Werte; `null` = gibt es nicht bzw. verdeckt. */
  hin: number;
  zurueck: number | null;
  stufe: BeziehungsStufe;
  stufeName: string;
  farbe: string;
};

export type MitSpieler = {
  id: string;
  name: string;
  klasse: string | null;
  begriff: string;
  beziehung: Beziehungsbild | null;
  /** Mittlerer Abstand ueber die neun Werte. */
  abstand: number;
  unterschied: { name: string; er: number; wir: number };
  /** Die drei groessten Unterschiede fuer den Hover. */
  groesste: Array<{ name: string; er: number; wir: number }>;
};

export type Gegner = { id: string; name: string; klasse: string | null; teamName: string | null; beziehung: Beziehungsbild };

export type Grund = { id: string; text: string; delta: number };

export type MoralBild = {
  wert: number | null;
  /** Stand vor dem letzten gebuchten Spieltag und dessen Nummer (aeltere Spieltage werden nicht gespeichert). */
  vorher: { wert: number; spieltag: number } | null;
  spieltage: number;
  rang: number | null;
  kaderSchnitt: number | null;
  kaderWerte: number[];
  freut: Grund[];
  aergert: Grund[];
  vertrag: string | null;
};

export type Disziplin = { id: string; name: string; eignung: number | null; rang: number | null; plaetze: number | null };

export type EigenSicht = {
  art: "eigen";
  werte: CharakterWert[];
  begriff: string;
  passung: number;
  begriffGruende: Array<{ wertName: string; richtung: "hoch" | "niedrig"; gewicht: number; wert: number; passt: boolean }>;
  herkunft: HerkunftAnteil[];
  herkunftKarte: Array<{ quelle: string; text: string; hover: Array<[string, string]> }>;
  wesenszuege: Wesenszug[];
  moral: MoralBild;
  rolle: { name: string; ausStaerke: string; zugesagt: string | null; rang: number; kader: number; einsaetze: number; spieltage: number; gebrochenMoral: number };
  kapitaen: { id: string; name: string; vorschlag: boolean; fuehrung: number; teamgeist: number; kapitaenFuehrung: number } | null;
  beziehungen: { gefuehrt: boolean; zahlen: Array<{ name: string; anzahl: number }>; namen: string[] };
  liebste: Disziplin[];
  training: Array<{ art: "gern" | "ungern"; disziplinId: string; name: string; imPlan: boolean; moral: number }> | null;
  wuensche: Array<{ id: string; label: string; detail: string; status: "open" | "fulfilled" | "at_risk" | "failed"; lohn: number; strafe: number }>;
  kabine: { mitspieler: MitSpieler[]; gegner: Gegner[]; abstand: number | null; naechster: string | null };
};

export type FremdSicht = {
  art: "fremd";
  wissen: number;
  begriff: string | null;
  beiwort: string | null;
  /** Nur Achsen, die der Begriff bei jedem Traeger zwangslaeufig hat. */
  sichereAchsen: Partial<Record<PersoenlichkeitsWert, "hoch" | "niedrig">>;
  wesenszuege: Wesenszug[];
  verdeckteWesenszuege: number;
  unterklassen: string[];
  einsaetze: { spiele: number; spieltageMit: number; spieltage: number };
  bindungen: { vertragBis: number | null };
  liebste: Disziplin[] | null;
  vorlieben: { gern: string[]; ungern: string | null } | null;
  /** „Bei uns waere sie“: Rolle nach der Staerke, die wir sehen. */
  beiUns: { von: string; bis: string; staerke: string | null; unsereHoechste: number | null } | null;
  unsere: Array<{ id: string; name: string; klasse: string | null; begriff: string; gruppe: "gleich" | "dazwischen" | "gegen"; werte: Array<{ name: string; wert: number }>; beziehung: Beziehungsbild | null }>;
  /** Was der Begriff verlangt, in EINEM Wortlaut fuer Netz, Karte und Hover: „niedrig“ bzw. „hoch“ nur, wenn gesichert, sonst „eher …“. */
  begriffMerkmale: Array<{ key: PersoenlichkeitsWert; name: string; wort: string }>;
  kenntBeziehungen: number;
  beziehungenGefuehrt: boolean;
};

export type CharakterSeite = EigenSicht | FremdSicht;

export type SichtbareStaerke = { von: number; bis: number } | null;

const rund = (n: number) => Math.round(n);

function beziehungsBild(stand: SpielerBeziehungenStand, von: string, zu: string, zeigeZurueck: boolean): Beziehungsbild {
  const hin = beziehungsWert(eintragVon(stand, von, zu));
  const zurueckEintrag = eintragVon(stand, zu, von);
  const stufe = stufeFuerWert(hin);
  const familie = familienWort(von, zu);
  return {
    hin,
    zurueck: zeigeZurueck ? beziehungsWert(zurueckEintrag) : null,
    stufe,
    stufeName: familie ?? BEZIEHUNG_STUFE_NAME[stufe],
    farbe: familie ? FAMILIE_FARBE : BEZIEHUNG_STUFE_FARBE[stufe],
  };
}

function kaderVon(gameState: GameState, teamId: string | null): Player[] {
  if (!teamId) return [];
  const ids = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  return gameState.players.filter((p) => ids.has(p.id));
}

function disziplinListe(data: PlayerDetailDrawerData, gameState: GameState, ids: readonly string[], kader: Player[]): Disziplin[] {
  return ids.map((id) => {
    const zeile = data.disciplineValues.find((d) => d.id === id);
    const disz = gameState.disciplines.find((d) => d.id === id);
    const eignung = zeile?.value ?? null;
    const rang = eignung != null && kader.length > 0 ? 1 + kader.filter((p) => (p.disciplineRatings?.[id] ?? 0) > eignung).length : null;
    return { id, name: zeile?.label ?? disz?.name ?? id, eignung, rang, plaetze: disz?.playerCount ?? null };
  });
}

function wesenszuegeVon(data: PlayerDetailDrawerData, gameState: GameState): Wesenszug[] {
  const umgebung = {
    adminConfig: gameState.seasonState.adminBalancingConfig ?? null,
    entwicklung: entwicklungNeuFuer(gameState) ? entwicklungsParameterFuer(gameState) : null,
    fans: true,
  };
  return [
    ...data.traitsPositive.map((t) => ({ t, gut: true })),
    ...data.traitsNegative.map((t) => ({ t, gut: false })),
  ].map(({ t, gut }) => ({ kennung: t, name: traitAnzeige(t), gut, wirkungen: wesenszugWirkungen(t, umgebung) }));
}

const VERTRAG_WORT: Record<string, string> = {
  willing_to_extend: "verlängerungsbereit",
  short_term_only: "nur kurz",
  demands_raise: "fordert Aufwertung",
  considering_exit: "denkt an Abschied",
  refuses_extension: "will nicht verlängern",
};

/** Alte vierstufige Zusage (`promisedRole`) auf die Rollennamen der Kaderrolle. */
const ZUSAGE: Record<string, KaderRolle> = { starter: "stamm", rotation: "rotation", bench: "ersatz", prospect: "reserve" };

function einsaetzeVon(gameState: GameState, ppReihe: ReadonlyArray<{ eintraege: unknown[] }>) {
  const spiele = ppReihe.reduce((s, z) => s + z.eintraege.length, 0);
  return { spiele, spieltageMit: ppReihe.length, spieltage: anzahlGebuchterSpieltage(gameState) };
}

function eigenSicht(
  gameState: GameState,
  data: PlayerDetailDrawerData,
  player: Player,
  teamId: string,
  ppReihe: ReadonlyArray<{ eintraege: unknown[] }>,
  moralWert: number | null,
): EigenSicht {
  const kader = kaderVon(gameState, teamId);
  const p = persoenlichkeitVon(player);
  const herleitung = persoenlichkeitsHerleitung(player);
  const kaderWerte = new Map(kader.map((s) => [s.id, persoenlichkeitVon(s)] as const));

  const werte: CharakterWert[] = PERSOENLICHKEITS_WERTE.map((key) => {
    const wert = p.werte[key];
    const alle = [...kaderWerte.values()].map((x) => x.werte[key]);
    return {
      key,
      name: PERSOENLICHKEITS_WERT_NAME[key],
      wert,
      kaderSchnitt: alle.length > 0 ? rund(alle.reduce((s, x) => s + x, 0) / alle.length) : wert,
      rang: 1 + alle.filter((x) => x > wert).length,
      auffaellig: wert >= 50 + PERSOENLICHKEIT_AUFFAELLIG ? "hoch" : wert <= 50 - PERSOENLICHKEIT_AUFFAELLIG ? "niedrig" : null,
      herleitung: herleitung[key],
    };
  });

  // Woher der Charakter kommt: Anteil an allen Ausschlaegen (Betraege ueber alle neun Werte).
  const quellen: Array<[HerkunftAnteil["id"], string, string]> = [
    ["traits", "Wesenszüge", [...data.traitsPositive, ...data.traitsNegative].map(traitAnzeige).join(", ") || "keine"],
    ["unterklassen", "Unterklassen", (data.subclasses ?? []).join(", ") || "keine"],
    ["attribute", "Attribute", "Abstand zum eigenen Schnitt"],
    ["gesinnung", "Gesinnung", player.alignment ?? "keine"],
    ["klasse", "Klasse", data.className ?? "keine"],
  ];
  const summen = quellen.map(([id]) => werte.reduce((s, w) => s + Math.abs(w.herleitung[id]), 0));
  const gesamt = summen.reduce((s, x) => s + x, 0);
  const herkunft = quellen.map(([id, name, was], i) => ({ id, name, was, prozent: gesamt > 0 ? rund((summen[i]! / gesamt) * 100) : 0 }));

  const herkunftKarte = (["unterklassen", "gesinnung", "klasse", "attribute"] as const).flatMap((id) => {
    const treffer = werte.filter((w) => Math.abs(w.herleitung[id]) >= 0.5).sort((a, b) => Math.abs(b.herleitung[id]) - Math.abs(a.herleitung[id]));
    if (treffer.length === 0) return [];
    const vz = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(rund(n))}`;
    const titel = id === "unterklassen" ? "Unterklassen" : id === "gesinnung" ? "Gesinnung" : id === "klasse" ? "Klasse" : "Attribute";
    return [{ quelle: titel, text: `${treffer[0]!.name} ${vz(treffer[0]!.herleitung[id])}`, hover: treffer.map((w) => [w.name, vz(w.herleitung[id])] as [string, string]) }];
  });

  const begriffGruende = begriffMerkmale(p.begriff).map((m) => {
    const wert = p.werte[m.wert];
    return { wertName: PERSOENLICHKEITS_WERT_NAME[m.wert], richtung: m.richtung > 0 ? ("hoch" as const) : ("niedrig" as const), gewicht: m.gewicht, wert, passt: m.richtung * (wert - 50) > 0 };
  });

  const eintrag = gameState.rosters.find((r) => r.playerId === player.id && r.teamId === teamId) ?? null;
  const zustand = (gameState.playerMoraleState ?? []).find((z) => z.playerId === player.id && z.teamId === teamId) ?? null;
  const gruende = (zustand?.reasons ?? data.morale?.reasons ?? []).filter((r) => Math.abs(r.valueDelta) >= 0.5);
  const grundListe = (positiv: boolean): Grund[] =>
    gruende
      .filter((r) => (positiv ? r.valueDelta > 0 : r.valueDelta < 0))
      .sort((a, b) => Math.abs(b.valueDelta) - Math.abs(a.valueDelta))
      .map((r) => ({ id: r.reasonId, text: moralGrundText(r.reasonId, r.label), delta: rund(r.valueDelta * 10) / 10 }));
  const jeMoral = new Map((gameState.playerMoraleState ?? []).filter((z) => z.teamId === teamId).map((z) => [z.playerId, z.morale] as const));
  const kaderMoral = kader.map((s) => jeMoral.get(s.id)).filter((m): m is number => typeof m === "number");
  const vorherNr = zustand?.vorher && zustand.lastUpdatedSeasonId === gameState.season.id ? spieltagNummer(zustand.vorher.matchdayId) : null;
  const intent = data.morale?.contractIntent ?? zustand?.contractIntent ?? null;
  const moral: MoralBild = {
    wert: moralWert != null ? rund(moralWert) : null,
    vorher: zustand?.vorher && vorherNr != null ? { wert: rund(zustand.vorher.morale), spieltag: vorherNr } : null,
    spieltage: gameState.season.matchdayIds?.length || 20,
    rang: moralWert != null && kaderMoral.length > 0 ? 1 + kaderMoral.filter((m) => rund(m) > rund(moralWert)).length : null,
    kaderSchnitt: kaderMoral.length > 0 ? rund(kaderMoral.reduce((s, m) => s + m, 0) / kaderMoral.length) : null,
    kaderWerte: kaderMoral.map(rund),
    freut: grundListe(true),
    aergert: grundListe(false),
    vertrag: intent ? VERTRAG_WORT[intent] ?? null : null,
  };

  const staerke = getPlayerRosterStrength(player, eintrag);
  const andere = kader.filter((s) => s.id !== player.id).map((s) => getPlayerRosterStrength(s, gameState.rosters.find((r) => r.playerId === s.id) ?? null));
  const rang = andere.filter((w) => w > staerke).length + 1;
  const ausStaerke = rolleNachRang(rang, andere.length + 1);
  const rolleKey = spielerTischAktiv(gameState) ? erwarteteRolleImTeam(gameState, teamId, player) : rolleMitEgo(ausStaerke, hatEgoAnspruch(player));
  const rolleName = (k: KaderRolle) => rollenNameFuer(rollenInfo(k).name, data.gender ?? null);
  const einsatz = einsaetzeVon(gameState, ppReihe);
  const zusageKey = eintrag?.promisedRole ? ZUSAGE[eintrag.promisedRole] ?? null : null;

  const kap = kapitaenAltFormel(gameState, teamId);
  const kapitaen = kap
    ? {
        id: kap.kapitaen.id,
        name: kap.kapitaen.name,
        vorschlag: kap.vorschlag,
        fuehrung: p.werte.FUE,
        teamgeist: p.werte.TEA,
        kapitaenFuehrung: persoenlichkeitVon(kap.kapitaen).werte.FUE,
      }
    : null;

  const stand = spielerBeziehungenVon(gameState);
  const imKader = new Set(kader.map((s) => s.id));
  const mitspieler: MitSpieler[] = kader
    .filter((s) => s.id !== player.id)
    .map((s) => {
      const x = kaderWerte.get(s.id)!;
      const unterschiede = PERSOENLICHKEITS_WERTE.map((k) => ({ name: PERSOENLICHKEITS_WERT_NAME[k], er: x.werte[k], wir: p.werte[k], d: Math.abs(x.werte[k] - p.werte[k]) })).sort((a, b) => b.d - a.d);
      const strip = ({ name, er, wir }: { name: string; er: number; wir: number }) => ({ name, er, wir });
      return {
        id: s.id,
        name: s.name,
        klasse: s.className ?? null,
        begriff: begriffFuer(x.begriff, s.gender),
        beziehung: stand ? beziehungsBild(stand, player.id, s.id, true) : null,
        abstand: charakterAbstand(x.werte, p.werte),
        unterschied: strip(unterschiede[0]!),
        groesste: unterschiede.slice(0, 3).map(strip),
      };
    })
    .sort((a, b) => a.abstand - b.abstand || a.name.localeCompare(b.name, "de"));
  const gegner: Gegner[] = [];
  if (stand) {
    const teamName = new Map(gameState.teams.map((t) => [t.teamId, t.name] as const));
    for (const b of beziehungenVon(stand, player.id)) {
      if (imKader.has(b.zu) || Math.abs(b.wert) < 1) continue;
      const s = gameState.players.find((x) => x.id === b.zu);
      if (!s) continue;
      const t = gameState.rosters.find((r) => r.playerId === s.id)?.teamId ?? null;
      gegner.push({ id: s.id, name: s.name, klasse: s.className ?? null, teamName: t ? teamName.get(t) ?? null : null, beziehung: beziehungsBild(stand, player.id, s.id, true) });
      if (gegner.length >= 3) break;
    }
  }
  // Verwandte zaehlen als „Familie“ (auch ohne Beziehungseintrag) und stehen vorn, nie unter Bund oder Freund (2.1.).
  const familie = stand ? [...familieVon(player.id).keys()].filter((id) => gameState.players.some((p) => p.id === id)) : [];
  const freunde = stand ? beziehungenVon(stand, player.id).filter((b) => Math.abs(b.wert) >= 10 && !familie.includes(b.zu)) : [];
  const benannt = [...familie.map((zu) => ({ zu })), ...freunde];
  const jeStufe = new Map<string, number>(familie.length ? [["Familie", familie.length]] : []);
  for (const b of freunde) jeStufe.set(BEZIEHUNG_STUFE_NAME[b.stufe], (jeStufe.get(BEZIEHUNG_STUFE_NAME[b.stufe]) ?? 0) + 1);

  const liebsteIds = data.preferredDisciplineIdsVisible ? player.preferredDisciplineIds ?? [] : [];
  const training = trainingsVorliebenAktivFuer(gameState)
    ? (() => {
        const v = leiteTrainingsVorliebenAb(player, gameState.season.id);
        const ziel = aktuellesTrainingsZielId(player, gameState.season.id);
        const nameVon = (id: string) => gameState.disciplines.find((d) => d.id === id)?.name ?? id;
        return [
          ...v.lieblinge.map((id) => ({ art: "gern" as const, disziplinId: id, name: nameVon(id), imPlan: ziel === id, moral: VORLIEBE_MORAL_LIEBLING })),
          { art: "ungern" as const, disziplinId: v.ungeliebt, name: nameVon(v.ungeliebt), imPlan: ziel === v.ungeliebt, moral: VORLIEBE_MORAL_UNGELIEBT },
        ];
      })()
    : null;

  return {
    art: "eigen",
    werte,
    begriff: begriffFuer(p.begriff, data.gender),
    passung: p.begriffe[0]?.passung ?? 0,
    begriffGruende,
    herkunft,
    herkunftKarte,
    wesenszuege: wesenszuegeVon(data, gameState),
    moral,
    rolle: {
      name: rolleName(rolleKey),
      ausStaerke: rolleName(ausStaerke),
      zugesagt: zusageKey ? rolleName(zusageKey) : null,
      rang,
      kader: andere.length + 1,
      einsaetze: einsatz.spiele,
      spieltage: einsatz.spieltage,
      gebrochenMoral: rollenInfo(zusageKey ?? rolleKey).moralStrafe,
    },
    kapitaen,
    beziehungen: { gefuehrt: Boolean(stand), zahlen: [...jeStufe].map(([name, anzahl]) => ({ name, anzahl })), namen: benannt.slice(0, 3).map((b) => gameState.players.find((x) => x.id === b.zu)?.name ?? b.zu) },
    liebste: disziplinListe(data, gameState, liebsteIds, kader),
    training,
    wuensche: data.demands.map((d) => ({ id: d.demandId, label: d.label, detail: d.detail, status: d.status, lohn: d.moraleReward, strafe: d.moralePenalty })),
    kabine: {
      mitspieler,
      gegner,
      abstand: mitspieler.length > 0 ? mitspieler.reduce((s, m) => s + m.abstand, 0) / mitspieler.length : null,
      naechster: mitspieler[0]?.name ?? null,
    },
  };
}

function fremdSicht(
  gameState: GameState,
  data: PlayerDetailDrawerData,
  charakter: CharakterAnzeige,
  betrachterTeamId: string | null,
  ppReihe: ReadonlyArray<{ eintraege: unknown[] }>,
  s: SichtbareStaerke,
): FremdSicht {
  const unsere = kaderVon(gameState, betrachterTeamId);
  const stand = spielerBeziehungenVon(gameState);
  const begriff = charakter.begriff;
  const merkmale = begriff ? begriffMerkmale(begriff) : [];
  const sichere: FremdSicht["sichereAchsen"] = {};
  if (begriff) for (const m of sichereMerkmale(begriff)) sichere[m.wert] = m.richtung > 0 ? "hoch" : "niedrig";

  const unsereZeilen: FremdSicht["unsere"] = unsere.map((s) => {
    const x = persoenlichkeitVon(s);
    const gleich = begriff ? begriffPassung(x.werte, begriff) >= PERSOENLICHKEIT_MINDEST_PASSUNG : false;
    const gegen = begriff && !gleich ? begriffPassung(x.werte, begriff, true) >= PERSOENLICHKEIT_MINDEST_PASSUNG : false;
    return {
      id: s.id,
      name: s.name,
      klasse: s.className ?? null,
      begriff: begriffFuer(x.begriff, s.gender),
      gruppe: gleich ? "gleich" : gegen ? "gegen" : "dazwischen",
      werte: merkmale.map((m) => ({ name: PERSOENLICHKEITS_WERT_NAME[m.wert], wert: x.werte[m.wert] })),
      // Nur UNSERE Sicht auf den fremden Spieler; was er von uns haelt, bleibt verdeckt.
      beziehung: stand ? beziehungsBild(stand, s.id, data.playerId, false) : null,
    };
  });
  const ersterWert = (z: (typeof unsereZeilen)[number]) => z.werte[0]?.wert ?? 0;
  const richtung = merkmale[0]?.richtung ?? 1;
  unsereZeilen.sort((a, b) => (ersterWert(b) - ersterWert(a)) * richtung || a.name.localeCompare(b.name, "de"));

  let beiUns: FremdSicht["beiUns"] = null;
  if (unsere.length > 0 && betrachterTeamId && data.teamId !== betrachterTeamId) {
    const skala = staerkeSkalaFuer(gameState);
    const unsereStaerken = unsere.map((p) => skala?.jeSpieler.get(p.id)).filter((w): w is number => typeof w === "number");
    if (s && unsereStaerken.length === unsere.length) {
      const rolleBei = (wert: number) => rollenNameFuer(rollenInfo(rolleNachRang(1 + unsereStaerken.filter((u) => u > wert).length, unsere.length + 1)).name, data.gender ?? null);
      beiUns = {
        von: rolleBei(s.von),
        bis: rolleBei(s.bis),
        staerke: s.von === s.bis ? String(s.von) : `${s.von} bis ${s.bis}`,
        unsereHoechste: rund(Math.max(...unsereStaerken)),
      };
    }
  }

  const vorlieben = trainingsVorliebenAktivFuer(gameState) && betrachterTeamId
    ? (() => {
        const player = gameState.players.find((p) => p.id === data.playerId);
        if (!player) return null;
        const sicht = vorliebenSicht(gameState, betrachterTeamId, player);
        const nameVon = (id: string) => gameState.disciplines.find((d) => d.id === id)?.name ?? id;
        return sicht.stufe === 0 ? null : { gern: sicht.lieblinge.filter((x): x is string => Boolean(x)).map(nameVon), ungern: sicht.ungeliebt ? nameVon(sicht.ungeliebt) : null };
      })()
    : null;

  const player = gameState.players.find((p) => p.id === data.playerId);
  return {
    art: "fremd",
    wissen: data.revealConfidencePct,
    begriff: begriff ? begriffFuer(begriff, data.gender) : null,
    beiwort: charakter.beiwort ? begriffFuer(charakter.beiwort, data.gender) : null,
    sichereAchsen: sichere,
    wesenszuege: wesenszuegeVon(data, gameState),
    verdeckteWesenszuege: data.hiddenPositiveTraitCount + data.hiddenNegativeTraitCount,
    unterklassen: data.subclasses ?? [],
    einsaetze: einsaetzeVon(gameState, ppReihe),
    bindungen: { vertragBis: data.teamId ? data.contractLength : null },
    liebste: data.preferredDisciplineIdsVisible && player ? disziplinListe(data, gameState, player.preferredDisciplineIds ?? [], []).map((d) => ({ ...d, eignung: null })) : null,
    vorlieben,
    beiUns,
    unsere: unsereZeilen,
    begriffMerkmale: merkmale.map((m) => ({ key: m.wert, name: PERSOENLICHKEITS_WERT_NAME[m.wert], wort: `${sichere[m.wert] ? "" : "eher "}${m.richtung > 0 ? "hoch" : "niedrig"}` })),
    kenntBeziehungen: unsereZeilen.filter((z) => z.beziehung && Math.abs(z.beziehung.hin) >= 10).length,
    beziehungenGefuehrt: Boolean(stand),
  };
}

export function baueCharakterSeite(eingabe: {
  gameState: GameState;
  data: PlayerDetailDrawerData;
  charakter: CharakterAnzeige;
  betrachterTeamId: string | null;
  ppReihe: ReadonlyArray<{ eintraege: unknown[] }>;
  moralWert: number | null;
  /** Staerke des Spielers, wie sie der Betrachter auch sonst im Profil sieht (Zahl als von = bis, sonst Spanne); `null`, wenn verdeckt. */
  sichtbareStaerke: SichtbareStaerke;
}): CharakterSeite {
  const { gameState, data, charakter } = eingabe;
  const player = gameState.players.find((p) => p.id === data.playerId);
  if (charakter.stufe === 3 && player && data.teamId) {
    return eigenSicht(gameState, data, player, data.teamId, eingabe.ppReihe, eingabe.moralWert);
  }
  return fremdSicht(gameState, data, charakter, eingabe.betrachterTeamId, eingabe.ppReihe, eingabe.sichtbareStaerke);
}
