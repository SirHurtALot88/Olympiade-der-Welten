/**
 * ENDSPURT (29.12., Teil `endspurt` des Stempels `menschenRegel`; Regel docs/regeln/ereignisse.md). Vor den Spieltagen 15 bis 19
 * kommt höchstens ein Brief je Spieltag und Klub, und nur mit echtem Anlass aus der Tabelle: Titelkampf, Aufstieg, Abstieg,
 * auslaufender Vertrag eines wichtigen Spielers, Abschied (S11). Jeder Brief hat eine Entscheidung mit spürbarer, aber
 * vorübergehender Folge (Moral, Fans, Vorstand, Kasse, ein Versprechen). Keine Punkte, keine Spielerwerte.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ligaRaenge } from "@/lib/arena/arena-stand";
import { kiWuerdeAngebotVorlegen } from "@/lib/contracts/ki-verlaengerung-in-saison";
import { istBezahlbar, kostenVon } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, ereignisEintraege } from "@/lib/ereignisse/buch";
import { WICHTIGKEIT_WORT, moralFolge, wichtigkeitVon } from "@/lib/ereignisse/charakter";
import { STADT, c, kader, kassenKachel, listbar, saat } from "@/lib/ereignisse/helfer";
import type { EreignisBrief, EreignisKontext, EreignisVorlage } from "@/lib/ereignisse/katalog";
import { gmGewichte } from "@/lib/ereignisse/takt-team";
import type { EreignisEintrag, EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import { pruefeZusageAngebot } from "@/lib/morale/versprechen";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { playoffPlaetze } from "@/lib/season/aufstieg-playoff";
import { RELEGATION_COUNT } from "@/lib/season/league-split";
import { ligaZuordnungDerSaison } from "@/lib/season/liga-raenge";
import { tabellenKennzahlenVon } from "@/lib/standings/tabellen-kennzahlen";

export const ENDSPURT_TEIL = "endspurt";

/** Ungemessene Vorschläge. */
export const ENDSPURT = {
  /** Briefe liegen vor den Spieltagen `laenge - vorEnde` bis `laenge - 1` (bei 20: 15 bis 19). */
  vorEnde: 5,
  /** Titelrennen: höchstens dieser Rang. */
  titelRang: 3,
  /** So viele Punkte je restlichem Spieltag gelten noch als aufholbar. */
  punkteJeSpieltag: 2,
  /** Ab so vielen Punkten je restlichem Spieltag ist nichts mehr zu drehen (zwei Disziplinen mit drei Punkten). */
  maxJeSpieltag: 6,
  /** Außerhalb der Zone nur so viele Ränge dahinter, in der Zone so viele davor. */
  naehe: 4,
  puffer: 2,
  kiGibtAbKasse: 20,
} as const;

export type Lage = {
  art: "titel" | "aufstieg" | "abstieg";
  rang: number;
  /** Rang, den ein Versprechen zusagt. */
  zielRang: number;
  /** Punkte Vorsprung (positiv) oder Rückstand (negativ) auf die Grenze. */
  abstand: number;
  rest: number;
};

export function imEndspurt(gameState: GameState, spieltag: number): boolean {
  const laenge = gameState.season.matchdayIds?.length || 20;
  return spieltag >= laenge - ENDSPURT.vorEnde && spieltag <= laenge - 1;
}

/** Was für diesen Klub noch auf dem Spiel steht; `null` im Mittelfeld oder wenn alles entschieden ist. */
export function endspurtLage(gameState: GameState, teamId: string, spieltag: number): Lage | null {
  const zuordnung = ligaZuordnungDerSaison(gameState);
  const liga = zuordnung?.[teamId];
  const stand = ligaRaenge(gameState).get(teamId);
  if (!liga || !stand) return null;
  const punkte = (id: string): number => tabellenKennzahlenVon(gameState, id).punkte ?? 0;
  const reihe = [...ligaRaenge(gameState)]
    .filter(([id]) => zuordnung?.[id] === liga)
    .sort((a, b) => a[1].rang - b[1].rang)
    .map(([id]) => punkte(id));
  const { rang, n } = stand;
  const eigene = punkte(teamId);
  const rest = (gameState.season.matchdayIds?.length || 20) - (spieltag - 1);
  const offen = rest * ENDSPURT.punkteJeSpieltag;
  const entschieden = rest * ENDSPURT.maxJeSpieltag;
  const platz = (r: number) => reihe[r - 1] ?? 0;
  const playoff = aufstiegPlayoffFuer(gameState) === "neu";
  const plaetze = playoffPlaetze(n);

  if (liga === "liga1") {
    const gerettet = playoff ? plaetze.liga1PlayoffVon - 1 : n - RELEGATION_COUNT;
    if (rang <= ENDSPURT.titelRang) {
      const abstand = rang === 1 ? eigene - platz(2) : eigene - platz(1);
      return Math.abs(abstand) <= offen ? { art: "titel", rang, zielRang: 1, abstand, rest } : null;
    }
    const abstand = rang <= gerettet ? eigene - platz(gerettet + 1) : eigene - platz(gerettet);
    const bedroht = rang > gerettet ? -abstand <= entschieden : abstand <= offen && rang >= gerettet - ENDSPURT.puffer;
    return bedroht ? { art: "abstieg", rang, zielRang: gerettet, abstand, rest } : null;
  }
  const grenze = playoff ? plaetze.liga2PlayoffBis : RELEGATION_COUNT;
  const drin = rang <= grenze;
  const abstand = drin ? eigene - platz(grenze + 1) : eigene - platz(grenze);
  const offenNoch = drin ? abstand <= entschieden : -abstand <= offen && rang <= grenze + ENDSPURT.naehe;
  return offenNoch ? { art: "aufstieg", rang, zielRang: grenze, abstand, rest } : null;
}

const WORT: Record<Lage["art"], string> = { titel: "Titelrennen", aufstieg: "Aufstiegsrennen", abstieg: "Abstiegskampf" };

function kacheln(gameState: GameState, teamId: string, l: Lage) {
  const abstand = l.abstand === 0 ? "gleichauf" : `${Math.abs(l.abstand).toLocaleString("de-DE")} ${Math.abs(l.abstand) === 1 ? "Punkt" : "Punkte"} ${l.abstand > 0 ? "Vorsprung" : "Rückstand"}`;
  return [
    { label: "Rang heute", wert: String(l.rang) },
    { label: l.art === "titel" ? (l.rang === 1 ? "auf Rang 2" : "auf die Spitze") : `zur Grenze (Rang ${l.zielRang})`, wert: abstand },
    { label: "Spieltage übrig", wert: String(l.rest) },
    kassenKachel(gameState, teamId),
  ];
}

const alle = (ctx: EreignisKontext) => kader(ctx.gameState, ctx.teamId).map((p) => p.id);
const kaderMoral = (ctx: EreignisKontext, punkte: number): EreignisFolge => ({ art: "moral", spielerIds: alle(ctx), punkte, wer: "Kader" });
const schonHatte = (ctx: EreignisKontext, nr: string) => ereignisEintraege(ctx.gameState).some((e) => e.katalogNr === nr && e.teamId === ctx.teamId && e.seasonId === ctx.seasonId);

const zahl = (x: number) => x.toLocaleString("de-DE");

function zusageRang(ctx: EreignisKontext, l: Lage, label: string, gehalten: number, gebrochen: number): EreignisOption {
  const laenge = ctx.gameState.season.matchdayIds?.length || 20;
  const ziel = l.art === "titel" ? "Rang 1" : `mindestens Rang ${l.zielRang}`;
  return {
    id: "versprechen",
    label,
    detail: "Ein gehaltenes Wort zählt. Ein gebrochenes zählt mehr.",
    folgen: [
      { art: "fans", prozent: 2 },
      {
        art: "wette",
        wette: { art: "rang", bisSpieltag: laenge, zielRang: l.zielRang, gehalten, gebrochen },
        satz: `Zusage ${ziel} am Saisonende: gehalten Vertrauen +${zahl(gehalten)}, gebrochen −${zahl(Math.abs(gebrochen))}`,
      },
    ],
  };
}

function tabelle(nr: "E01" | "E02" | "E03", art: Lage["art"]): EreignisVorlage {
  return {
    nr,
    ebene: "team",
    absender: art === "abstieg" ? "vorstand" : "fanblock",
    art: "brief",
    charakter: [],
    baue: (ctx) => {
      const { gameState, teamId, spieltag } = ctx;
      if (schonHatte(ctx, nr)) return null;
      const l = endspurtLage(gameState, teamId, spieltag);
      if (!l || l.art !== art) return null;
      const drin = l.rang <= l.zielRang;
      let titel: string;
      let text: string[];
      let optionen: EreignisOption[];
      if (art === "titel") {
        titel = l.rang === 1 ? "Die Spitze gehört euch, noch" : "Der Titel ist in Reichweite";
        text = [
          l.rang === 1
            ? `Ihr führt die Tabelle an, und ${l.rest} Spieltage sind noch zu gehen. In der Stadt redet keiner mehr über etwas anderes.`
            : `Ihr steht auf Rang ${l.rang}, und bis zur Spitze ist es nicht weit. ${l.rest} Spieltage sind noch zu gehen.`,
          "Die Kurve will von euch hören, was drin ist.",
        ];
        optionen = [
          zusageRang(ctx, l, "Den Titel ansagen", 0.4, -0.4),
          { id: "praemie", label: "Titelprämie aussetzen", detail: "Der Vorstand zahlt eine Prämie an die Mannschaft.", folgen: [{ art: "kasse", betrag: 1, an: "an die Mannschaft" }, kaderMoral(ctx, 4)] },
          { id: "leise", label: "Leise bleiben", detail: "Ihr redet nur vom nächsten Spiel.", folgen: [kaderMoral(ctx, 1), { art: "fans", prozent: -1 }] },
        ];
      } else if (art === "aufstieg") {
        titel = drin ? "Der Aufstieg liegt auf dem Tisch" : "Noch ist der Aufstieg möglich";
        text = [
          `Ihr steht auf Rang ${l.rang} der zweiten Liga. Wer am Saisonende mindestens Rang ${l.zielRang} hat, steigt auf oder spielt um den Aufstieg.`,
          `Noch ${l.rest} Spieltage. Die Fans wollen wissen, ob ihr es ernst meint.`,
        ];
        optionen = [
          zusageRang(ctx, l, "Das Ziel ausrufen", 0.3, -0.3),
          { id: "fahrt", label: "Sonderzug für die Fans", detail: "Ihr nehmt die Kurve mit in die Endphase.", folgen: [{ art: "kasse", betrag: 0.5, an: STADT }, { art: "fans", prozent: 4 }] },
          { id: "leise", label: "Ball flach halten", detail: "Ihr macht keinen Druck.", folgen: [kaderMoral(ctx, 1), { art: "fans", prozent: -1 }] },
        ];
      } else {
        titel = drin ? "Die Gefahr rückt näher" : "Ihr steht im Abstiegsbereich";
        text = [
          drin
            ? `Ihr steht auf Rang ${l.rang}, die Gefahrenzone beginnt bei Rang ${l.zielRang + 1}. Noch ${l.rest} Spieltage.`
            : `Ihr steht auf Rang ${l.rang}. Gerettet ist, wer Rang ${l.zielRang} oder besser erreicht. Noch ${l.rest} Spieltage.`,
          "Der Vorstand erwartet eine Antwort, und die Kabine merkt, wie ihr reagiert.",
        ];
        optionen = [
          zusageRang(ctx, l, "Den Klassenerhalt versprechen", 0.3, -0.5),
          { id: "abend", label: "Mannschaftsabend", detail: "Ein gemeinsamer Abend ohne Fans und Presse.", folgen: [{ art: "kasse", betrag: 0.4, an: STADT }, kaderMoral(ctx, 2)] },
          { id: "klartext", label: "Klartext in der Kabine", detail: "Du sagst, was auf dem Spiel steht.", folgen: [{ art: "vertrauen", punkte: 0.15 }, kaderMoral(ctx, -2)] },
          { id: "ruhe", label: "Ruhe bewahren", detail: "Ihr macht weiter wie bisher.", folgen: [{ art: "vertrauen", punkte: -0.1 }, kaderMoral(ctx, -1)] },
        ];
      }
      return { titel, text, kacheln: kacheln(gameState, teamId, l), optionen, standardOptionId: art === "abstieg" ? "ruhe" : "leise" };
    },
  };
}

/** Der letzte Brief vor den letzten zwei Spieltagen, wenn die Entscheidung noch offen ist. */
const E04: EreignisVorlage = {
  nr: "E04",
  ebene: "team",
  absender: "kabine",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    const laenge = gameState.season.matchdayIds?.length || 20;
    if (spieltag !== laenge - 1 || schonHatte(ctx, "E04")) return null;
    const l = endspurtLage(gameState, teamId, spieltag);
    if (!l || Math.abs(l.abstand) > l.rest * ENDSPURT.punkteJeSpieltag) return null;
    return {
      titel: `Noch zwei Spieltage im ${WORT[l.art]}`,
      text: [`Alles offen: Ihr steht auf Rang ${l.rang}, und es sind noch zwei Spieltage. In der Kabine ist es stiller als sonst.`],
      kacheln: kacheln(gameState, teamId, l),
      optionen: [
        { id: "kurve", label: "Die Kurve einladen", detail: "Freikarten und ein Treffen am Trainingsplatz.", folgen: [{ art: "kasse", betrag: 0.5, an: STADT }, { art: "fans", prozent: 3 }, kaderMoral(ctx, 1)] },
        { id: "ruhe", label: "Abschirmen", detail: "Keine Termine, nur die Mannschaft.", folgen: [kaderMoral(ctx, 3), { art: "fans", prozent: -1 }] },
        { id: "nichts", label: "Nichts ändern", detail: "Ihr behandelt die Tage wie alle anderen.", folgen: [kaderMoral(ctx, -2)] },
      ],
      standardOptionId: "nichts",
    };
  },
};

/** Vertrag eines Stars oder Schlüsselspielers läuft aus, und ein Gespräch ist gerade erlaubt. */
const E05: EreignisVorlage = {
  nr: "E05",
  ebene: "spieler",
  absender: "kabine",
  art: "brief",
  charakter: ["vertroesten", "wechsel"],
  baue: (ctx): EreignisBrief | null => {
    const { gameState, teamId, spieltag, saveId, seasonId } = ctx;
    // Erst ab der Mitte des Endspurts, damit Tabelle und Vertraege nicht am selben Tag kommen.
    const laenge = gameState.season.matchdayIds?.length || 20;
    if (spieltag < laenge - ENDSPURT.vorEnde + 2 || schonHatte(ctx, "E05")) return null;
    const kandidaten = kader(gameState, teamId)
      .filter((p) => (gameState.rosters.find((r) => r.teamId === teamId && r.playerId === p.id)?.contractLength ?? 9) <= 1)
      .map((p) => ({ p, stufe: wichtigkeitVon(gameState, teamId, p.id) }))
      .filter((x) => x.stufe === "star")
      .sort((a, b) => saat(`${saveId}|${seasonId}|${a.p.id}`) - saat(`${saveId}|${seasonId}|${b.p.id}`));
    const treffer = kandidaten.find((x) => pruefeZusageAngebot(gameState, { teamId, playerId: x.p.id, art: "vertrag", spieltag }).ok);
    if (!treffer) return null;
    const { p, stufe } = treffer;
    return {
      spielerId: p.id,
      titel: `${p.name}: Der Vertrag läuft aus`,
      text: [
        `Der Vertrag von ${p.name} endet mit dieser Saison. In der Endphase fragt ${p.name} offen, wie es weitergeht.`,
        "Kommt keine Einigung zustande, geht der Spieler ohne Ablöse.",
      ],
      kacheln: [{ label: "Wichtigkeit", wert: WICHTIGKEIT_WORT[stufe] }, { label: "Kasse heute", wert: c(gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) }],
      optionen: [
        {
          id: "gespraech",
          label: "Vertragsgespräch zusagen",
          detail: "Du legst in den nächsten Spieltagen ein Angebot vor.",
          folgen: [{ art: "versprechen", spielerId: p.id, wer: p.name, versprechen: "vertrag", satz: `Zugesagt: Vertragsgespräch mit ${p.name}` }],
        },
        { id: "warten", label: "Erst nach der Saison", detail: "Du legst dich noch nicht fest.", folgen: [moralFolge(gameState, teamId, p, "vertroesten")] },
        ...(listbar(gameState, teamId, p.id)
          ? [{ id: "liste", label: "Auf die Transferliste setzen", detail: "Ihr plant ohne den Spieler. Verkauft ist damit noch nichts.", folgen: [{ art: "vormerken" as const, spielerId: p.id, wer: p.name }, moralFolge(gameState, teamId, p, "wechsel")] }]
          : []),
      ],
      standardOptionId: "warten",
    };
  },
};

export const ENDSPURT_VORLAGEN = { E01: tabelle("E01", "titel"), E02: tabelle("E02", "aufstieg"), E03: tabelle("E03", "abstieg"), E04, E05 };

/** Reihenfolge je Spieltag: der Countdown zuerst, dann die Tabelle, dann Vertrag, dann Abschied (S11). */
export function endspurtKandidaten(ctx: EreignisKontext): ("E01" | "E02" | "E03" | "E04" | "E05" | "S11")[] {
  if (!menschenTeilAktiv(ctx.gameState, ENDSPURT_TEIL, ctx.gameState.season.matchdayIds?.[ctx.spieltag - 1]) || !imEndspurt(ctx.gameState, ctx.spieltag)) return [];
  return ["E04", "E01", "E02", "E03", "E05", "S11"];
}

/** KI wählt nach dem Sportchef; Geld erst ab Polster, delegierte Manager nie Geld, Liste oder Versprechen. */
export function endspurtKiOption(gameState: GameState, eintrag: EreignisEintrag, team: { teamId: string; cash?: number | null }, saveId: string, delegierterMensch: boolean): string | null {
  if (!/^E0\d$/.test(eintrag.katalogNr) || eintrag.seasonId !== aktuelleSaisonId(gameState)) return null;
  const g = gmGewichte(gameState, team.teamId);
  const optionen = eintrag.optionen ?? [];
  const gespraech = optionen.find((o) => o.id === "gespraech");
  if (gespraech && !delegierterMensch && eintrag.spielerId && kiWuerdeAngebotVorlegen({ saveId, gameState }, team.teamId, eintrag.spielerId)) return gespraech.id;
  const zusage = optionen.find((o) => o.id === "versprechen");
  const lage = endspurtLage(gameState, team.teamId, eintrag.spieltag);
  // Zusagen nur, wenn das Ziel gerade erreicht ist.
  if (zusage && lage && !delegierterMensch && lage.rang <= lage.zielRang && saat(eintrag.id) % 2 === 0) return zusage.id;
  const wert = (o: EreignisOption) =>
    o.folgen.reduce((s, f) => s + (f.art === "fans" ? g.fans * f.prozent : f.art === "moral" ? g.moral * f.punkte * f.spielerIds.length / 4 : f.art === "vertrauen" ? g.vertrauen * f.punkte : f.art === "kasse" ? g.kasse * f.betrag : 0), 0);
  const wahl = optionen
    .filter((o) => !o.folgen.some((f) => f.art === "wette" || f.art === "versprechen" || f.art === "vormerken"))
    .filter((o) => kostenVon(o.folgen) === 0 || (!delegierterMensch && (team.cash ?? 0) >= ENDSPURT.kiGibtAbKasse && istBezahlbar(gameState, team.teamId, o)))
    .sort((a, b) => wert(b) - wert(a))[0];
  return wahl?.id ?? eintrag.standardOptionId;
}
