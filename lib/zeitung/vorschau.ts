/**
 * VORSCHAU (Z14, 30.12.): Chris' „ne Menge Texte“. Die Lage der Paarung bestimmt den Topf, `lage.w` wählt darin die Fassung,
 * die in den letzten acht Ausgaben nicht stand. Gedruckt werden nur Ränge, Punkte und Disziplinen.
 */
import { frisch, klub, zeile, type Kandidat, type Lage } from "@/lib/zeitung/baustein";
import type { Klub } from "@/lib/zeitung/lage";
import { komma, satz, zahl } from "@/lib/zeitung/sprache";
import type { Text } from "@/lib/zeitung/typen";

type Duell = {
  H: Klub;
  G: Klub;
  rh: number;
  rg: number;
  ph: number;
  pg: number;
  /** Der besser platzierte und der andere. */
  O: Klub;
  U: Klub;
  ro: number;
  ru: number;
  po: number;
  pu: number;
  /** "Breaking und Tennis", sonst leer. */
  dz: string;
};

export type VorschauLage = "start" | "gleich" | "spitze" | "fuehrt" | "knapp" | "gefaelle" | "feld";

export function vorschauLage(d: Pick<Duell, "ro" | "ru" | "po" | "pu">): VorschauLage {
  if (d.po === 0 && d.pu === 0) return "start";
  if (d.po === d.pu) return "gleich";
  if (d.ro <= 5 && d.ru <= 6) return "spitze";
  if (d.ro === 1) return "fuehrt";
  if (Math.abs(d.po - d.pu) <= 2) return "knapp";
  if (d.ru - d.ro >= 9) return "gefaelle";
  return "feld";
}

const pkt = (n: number) => (Number.isInteger(n) ? zahl(n) : komma(n, 1));
const punktWort = (n: number) => (n === 1 ? "Punkt" : "Punkte");

type Fassung = (d: Duell) => Text;

/** "ein Punkt", "1,5 Punkte". */
const abstand = (d: Duell, ein: "ein" | "Ein") => (d.po - d.pu === 1 ? `${ein} Punkt` : `${pkt(d.po - d.pu)} Punkte`);

/** 02.01. (Chris: „sagt nichts aus“): jede Ueberschrift nennt die Paarung und den Grund (Plaetze oder Punkte). */
const platzPaar = (d: Duell) => satz`${d.H.Nom} (${d.rh}.) gegen ${d.G.akk} (${d.rg}.)`;

export const VORSCHAU_TITEL: Record<VorschauLage, Fassung[]> = {
  start: [
    (d) => satz`${d.H.Nom} gegen ${d.G.akk}: beide noch ohne Punkt.`,
    (d) => satz`Noch null Punkte: ${d.H.nom} gegen ${d.G.akk}.`,
    (d) => satz`Auftakt ohne Punktepolster: ${d.H.nom} gegen ${d.G.akk}.`,
    (d) => satz`Erste Punkte gesucht: ${d.H.nom} gegen ${d.G.akk}.`,
    (d) => satz`${d.H.Nom} empfängt ${d.G.akk}, beide stehen bei null.`,
  ],
  gleich: [
    (d) => satz`${d.H.Nom} gegen ${d.G.akk}: beide ${pkt(d.po)} ${punktWort(d.po)}.`,
    (d) => satz`Punktgleich: ${d.H.nom} gegen ${d.G.akk}.`,
    (d) => satz`Je ${pkt(d.po)} ${punktWort(d.po)}: ${d.H.nom} gegen ${d.G.akk}.`,
    (d) => satz`Gleichauf: ${platzPaar(d)}.`,
    (d) => satz`Wer zieht davon? ${d.H.Nom} und ${d.G.nom} haben je ${pkt(d.po)} ${punktWort(d.po)}.`,
  ],
  spitze: [
    (d) => satz`Spitzenspiel: ${platzPaar(d)}.`,
    (d) => satz`Oben wird es eng: ${platzPaar(d)}.`,
    (d) => satz`Zwei aus der Spitze: ${platzPaar(d)}.`,
    (d) => satz`Platz ${d.rh} gegen Platz ${d.rg}: ${d.H.nom} gegen ${d.G.akk}.`,
    (d) => satz`Topspiel: ${platzPaar(d)}.`,
  ],
  fuehrt: [
    (d) => satz`Spitzenreiter gegen den ${d.ru}.: ${d.O.nom} gegen ${d.U.akk}.`,
    (d) => satz`Wer stoppt den Ersten? ${d.U.Nom} (${d.ru}.) gegen ${d.O.akk}.`,
    (d) => satz`Die Jagd auf den Ersten: ${d.U.nom} (${d.ru}.) gegen ${d.O.akk}.`,
    (d) => satz`Besuch vom Spitzenreiter: ${platzPaar(d)}.`,
    (d) => satz`Der Erste muss liefern: ${d.O.nom} gegen ${d.U.akk} (${d.ru}.).`,
  ],
  knapp: [
    (d) => satz`Nur ${abstand(d, "ein")} auseinander: ${d.H.nom} gegen ${d.G.akk}.`,
    (d) => satz`${abstand(d, "Ein")} Abstand: ${d.H.nom} gegen ${d.G.akk}.`,
    (d) => satz`${platzPaar(d)}: nur ${abstand(d, "ein")} dazwischen.`,
    (d) => satz`Nachbarn in der Tabelle: ${platzPaar(d)}.`,
    (d) => satz`Hier kann die Reihenfolge kippen: ${platzPaar(d)}.`,
  ],
  gefaelle: [
    (d) => satz`Der ${d.ru}. gegen den ${d.ro}.: ${d.U.nom} gegen ${d.O.akk}.`,
    (d) => satz`${d.U.Nom} (${d.ru}.) gegen den Favoriten: ${d.O.nom} (${d.ro}.).`,
    (d) => satz`Ungleiches Duell: ${platzPaar(d)}.`,
    (d) => satz`${d.ru - d.ro} Plätze Unterschied: ${d.U.nom} gegen ${d.O.akk}.`,
    (d) => satz`Außenseiter gesucht: ${d.U.Nom} (${d.ru}.) gegen ${d.O.akk} (${d.ro}.).`,
  ],
  feld: [
    (d) => satz`${platzPaar(d)}.`,
    (d) => satz`Duell im Mittelfeld: ${platzPaar(d)}.`,
    (d) => satz`Mittelfeld: Platz ${d.rh} gegen Platz ${d.rg}, ${d.H.nom} gegen ${d.G.akk}.`,
    (d) => satz`Kampf um Anschluss: ${platzPaar(d)}.`,
    (d) => satz`${d.H.Nom} (${d.rh}.) empfängt ${d.G.akk} (${d.rg}.).`,
  ],
};

const LAGE_WORT: Record<VorschauLage, string> = {
  start: "beide noch ohne Punkt",
  gleich: "punktgleich",
  spitze: "beide in der Spitzengruppe",
  fuehrt: "der Tabellenführer ist beteiligt",
  knapp: "höchstens zwei Punkte Abstand",
  gefaelle: "mindestens neun Plätze Unterschied",
  feld: "Mittelfeld",
};

const nachDisziplinen = (d: Duell) => (d.dz ? `Nach ${d.dz}` : "Nach dem Spieltag");
const stand = (d: Duell) => satz`${d.H.Nom} ${d.H.v("hat", "haben")} ${pkt(d.ph)} ${punktWort(d.ph)}, ${d.G.nom} ${pkt(d.pg)}.`;
const raenge = (d: Duell) => satz`Rang ${d.rh} empfängt Rang ${d.rg}.`;

export const VORSCHAU_TEXT: Record<VorschauLage, Fassung[]> = {
  start: [
    (d) => satz`${d.H.Nom} und ${d.G.nom} haben noch nichts auf der Tafel. ${nachDisziplinen(d)} dürfte sich das geändert haben.`,
    (d) => satz`Bisher hat weder ${d.H.nom} noch ${d.G.nom} gepunktet. Gelegenheit gibt es jetzt${d.dz ? ` in ${d.dz}` : ""}.`,
    () => satz`Beide Kabinen versichern, die Form sei besser als die Tabelle. Bald weiß man es.`,
  ],
  gleich: [
    (d) => satz`${d.H.Nom} und ${d.G.nom} haben je ${pkt(d.po)} ${punktWort(d.po)}. ${nachDisziplinen(d)} steht vermutlich einer allein da.`,
    (d) => satz`Rang ${d.rh} gegen Rang ${d.rg}, und in Punkten kein Unterschied.${d.dz ? ` Gespielt werden ${d.dz}.` : ""}`,
    (d) => satz`Die Feinwertung hat bisher entschieden, wer vorne steht. ${d.dz ? `${d.dz} machen das jetzt selbst.` : "Jetzt dürfen es die Spieler selbst tun."}`,
  ],
  spitze: [
    (d) => satz`${raenge(d)} ${stand(d)}`,
    (d) => satz`Beide gehören zur Spitzengruppe: ${d.H.nom} auf Rang ${d.rh}, ${d.G.nom} auf Rang ${d.rg}.${d.dz ? ` Entschieden wird es in ${d.dz}.` : ""}`,
    (d) => satz`${stand(d)} Verlieren möchte das keiner, gewinnen kann nur einer.`,
    (d) => satz`Wer oben bleiben will, braucht diese Punkte. ${raenge(d)}`,
  ],
  fuehrt: [
    (d) => satz`${d.O.Nom} ${d.O.v("führt", "führen")} mit ${pkt(d.po)} Punkten, ${d.U.nom} ${d.U.v("liegt", "liegen")} auf Rang ${d.ru}.${d.dz ? ` ${d.dz} sind kein schlechter Ort für eine Überraschung.` : ""}`,
    (d) => satz`Der Erste gegen den ${d.ru}. Dazwischen: ${abstand(d, "ein")}.`,
    (d) => satz`${d.O.Nom} ${d.O.v("kommt", "kommen")} als Tabellenführer und ${d.O.v("wird", "werden")} das vermutlich auch wissen. ${d.U.Nom} ${d.U.v("hat", "haben")} ${pkt(d.pu)} ${punktWort(d.pu)}.`,
    (d) => satz`Wenn jemand oben wackeln soll, dann gern jetzt. Das sagt man jedenfalls ${d.U.bei}.`,
    (d) => satz`${d.O.Nom} ${d.O.v("darf", "dürfen")} sich wenig leisten, wenn es so bleiben soll. ${d.U.Nom} ${d.U.v("hat", "haben")} dagegen wenig zu verlieren.`,
    (d) => satz`Auf Rang ${d.ro} steht man bequem, bis jemand kommt. Diesmal ${d.U.v("kommt", "kommen")} ${d.U.nom}.`,
  ],
  knapp: [
    (d) => satz`${stand(d)} ${nachDisziplinen(d)} könnte die Reihenfolge eine andere sein.`,
    (d) => satz`${d.O.Nom} ${d.O.v("steht", "stehen")} auf Rang ${d.ro}, ${d.U.nom} auf Rang ${d.ru}. Mehr als ${abstand(d, "ein")} ist das nicht.`,
    (d) => satz`Ein guter Abend reicht, um vorbeizuziehen.${d.dz ? ` Die Bühne dafür: ${d.dz}.` : ""}`,
    (d) => satz`${raenge(d)} Auf dem Zettel trennt die beiden fast nichts.`,
  ],
  gefaelle: [
    (d) => satz`${raenge(d)} ${stand(d)} Gespielt wird trotzdem.`,
    (d) => satz`${d.ru - d.ro} Plätze liegen zwischen beiden.${d.dz ? satz` ${d.U.Nom} ${d.U.v("hofft", "hoffen")} auf ${d.dz}.` : []}`,
    (d) => satz`${d.U.Nom} ${d.U.v("kann", "können")} eigentlich nur gewinnen. Verlieren wäre ja erwartet worden.`,
    (d) => satz`${d.O.Nom} ${d.O.v("reist", "reisen")} mit ${pkt(d.po)} Punkten an den Tisch, ${d.U.nom} ${d.U.v("sitzt", "sitzen")} dort mit ${pkt(d.pu)}.`,
  ],
  feld: [
    (d) => satz`Rang ${d.rh} trifft auf Rang ${d.rg}.${d.dz ? ` Gespielt werden ${d.dz}.` : ""}`,
    (d) => satz`${stand(d)} Für einen von beiden geht es danach nach oben.`,
    (d) => satz`Kein Spitzenspiel, aber eines, das in der Endabrechnung fehlen oder zählen kann. ${raenge(d)}`,
    (d) => satz`${nachDisziplinen(d)} weiß man, wer den Blick nach oben richten darf.`,
    (d) => satz`Zwischen ${d.H.dat} und ${d.G.dat} geht es um Anschluss. Wer verliert, schaut in der Tabelle erst einmal nach unten.`,
    (d) => satz`${d.H.Nom} ${d.H.v("empfängt", "empfangen")} ${d.G.akk}, und beide haben noch etwas vor.${d.dz ? ` Entschieden wird es in ${d.dz}.` : ""}`,
  ],
};

export function z14(lage: Lage): Kandidat[] {
  const matchdayId = lage.saison.gameState.season.matchdayIds[lage.nr];
  if (!matchdayId) return [];
  const spiele = lage.saison.gameState.seasonState.schedule.filter((f) => f.matchdayId === matchdayId && lage.saison.klubs.has(f.homeTeamId));
  if (!spiele.length) return [];
  const rang = (id: string) => zeile(lage, id)?.rang ?? 99;
  const wichtig = [...spiele].sort((a, b) => rang(a.homeTeamId) + rang(a.awayTeamId) - (rang(b.homeTeamId) + rang(b.awayTeamId)));
  // Im Titel steht nicht Ausgabe für Ausgabe derselbe Klub: unter den drei wichtigsten Spielen das am längsten ungenannte.
  const genannt = lage.vorher8.ausgaben.slice(-3).map((a) => new Set(a.meldungen.filter((m) => m.z === "Z14").flatMap((m) => m.klubs)));
  const alter = (f: (typeof spiele)[number]) => genannt.reduce((j, s, i) => (s.has(f.homeTeamId) || s.has(f.awayTeamId) ? i : j), -1);
  const f = wichtig.slice(0, 3).reduce((beste, x) => (alter(x) < alter(beste) ? x : beste), wichtig[0]!);
  const H = klub(lage, f.homeTeamId);
  const G = klub(lage, f.awayTeamId);
  const plan = lage.saison.gameState.seasonState.disciplineSchedule?.find((s) => s.matchdayId === matchdayId);
  const dz = [plan?.discipline1?.disciplineId, plan?.discipline2?.disciplineId].filter((d): d is string => Boolean(d)).map((d) => lage.saison.disziplinName(d).name);
  const wert = (id: string) => zeile(lage, id)?.punkte ?? 0;
  const heimOben = rang(H.id) <= rang(G.id);
  const d: Duell = {
    H,
    G,
    rh: rang(H.id),
    rg: rang(G.id),
    ph: wert(H.id),
    pg: wert(G.id),
    O: heimOben ? H : G,
    U: heimOben ? G : H,
    ro: Math.min(rang(H.id), rang(G.id)),
    ru: Math.max(rang(H.id), rang(G.id)),
    po: wert(heimOben ? H.id : G.id),
    pu: wert(heimOben ? G.id : H.id),
    dz: dz.length === 2 ? `${dz[0]} und ${dz[1]}` : "",
  };
  const art = vorschauLage(d);
  return [
    {
      z: "Z14",
      rubrik: `Vorschau auf Spieltag ${lage.nr + 1}`,
      plaetze: ["F", "G"],
      punkte: 34,
      klubs: [H.id, G.id],
      spieler: [],
      baue: (platz) => {
        const t = frisch(lage, `Z14t:${art}`, VORSCHAU_TITEL[art]);
        const x_ = frisch(lage, `Z14x:${art}`, VORSCHAU_TEXT[art]);
        const titel = t.wert(d);
        const text = x_.wert(d);
        const textIds = [t.id, x_.id];
        const fakten = [
          { feld: "Nächstes Spiel", wert: `Spieltag ${lage.nr + 1}${d.dz ? ` (${d.dz})` : ""}: ${H.name} (Platz ${d.rh}, ${pkt(d.ph)} Punkte) gegen ${G.name} (Platz ${d.rg}, ${pkt(d.pg)} Punkte)` },
          { feld: "Lage der Paarung", wert: LAGE_WORT[art] },
        ];
        if (platz !== "F") return { titel, text: [text], textIds, fakten };
        return {
          textIds,
          fakten,
          titel,
          text: [text],
          liste: {
            zeilen: wichtig.slice(0, 5).map((x) => ({ name: satz`${klub(lage, x.homeTeamId).n} – ${klub(lage, x.awayTeamId).n}`, zusatz: [], wert: `Platz ${rang(x.homeTeamId)} und ${rang(x.awayTeamId)}` })),
            fuss: "Rechts steht, auf welchen Plätzen beide gerade liegen.",
          },
        };
      },
    },
  ];
}
