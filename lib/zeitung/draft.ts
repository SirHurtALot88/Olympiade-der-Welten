/**
 * DIE DRAFT-AUSGABE (24.12., Chris: „sollte nicht schon eine nach dem draft kommen und die highlights hervorheben?“): Ausgabe 1,
 * „Spieltag 0“. Eine Zeitung fuer alle. Nur, was nach dem Draft jeder sehen darf: wer wen mit welchem Pick fuer welche Abloese
 * geholt hat und die Kaderstaerke-Raenge. Nie Eignung, Attribute, Potenzial, Gehaelter oder Merklisten.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { nulaSonderPickFuer } from "@/lib/draft/liga-draft-ansicht";
import { buildTeamDisciplineRankRowsFromGameState } from "@/lib/foundation/team-discipline-rank-engine";
import { getLeagueOf } from "@/lib/season/league-split";
import { fassungsWahl } from "@/lib/zeitung/baustein";
import type { Klub, LigaNummer, Saison, Spieler } from "@/lib/zeitung/lage";
import { satz, zahl } from "@/lib/zeitung/sprache";
import type { Meldung, Platz, TabellenZeile, Text } from "@/lib/zeitung/typen";
import { oeffentlicheWesenszuege } from "@/lib/zeitung/zitate";

/** Der fertige Draft dieser Saison, sonst `null` (laeuft noch, gab keinen, alte Saison). */
export function fertigerDraft(gameState: GameState) {
  const d = gameState.seasonState.ligaDraft;
  return d && d.saisonId === gameState.season.id && d.status === "fertig" && d.verlauf.some((e) => e.art === "pick") ? d : null;
}

type Zug = { nr: number; runde: number; klubId: string; spieler: Spieler; abloese: number };

type Kader = {
  klub: Klub;
  /** Alle Picks, teuerster zuerst. */
  picks: Zug[];
  ausgegeben: number;
  /** Raenge innerhalb der Liga, 1 = am staerksten bzw. am meisten ausgegeben. */
  rang: number;
  geldRang: number;
  stark: { id: string; rang: number };
  luecke: { id: string; rang: number };
};

type LigaDraft = { liga: LigaNummer | null; kader: Kader[]; picks: Zug[] };

/** Zitate zum Einstand, je oeffentlichem Wesenszug. */
const DRAFT_ZITAT: Record<string, string> = {
  Loyal: "Ich habe unterschrieben, um zu bleiben.",
  Ambitious: "Teuer? Wartet ab, bis ich geliefert habe.",
  Mercenary: "Die Ablöse stimmt. Über den Rest reden wir noch.",
  Egomaniac: "Endlich ein Klub, der meinen Preis versteht.",
  Diva: "Ich hoffe, die Kabine hat einen Spiegel.",
  Cool: "Eine Zahl auf einem Zettel. Mehr ist das nicht.",
  FiredUp: "Wann geht es los? Jetzt wäre gut.",
  Timid: "So viel? Hoffentlich merkt keiner, wie nervös ich bin.",
  Diligent: "Heute feiern die anderen, ich gehe trainieren.",
  Lazy: "Der Umzug war anstrengend genug.",
  Relaxed: "Schöne Stadt. Gibt es hier auch gutes Essen?",
  FanFavorite: "Ich will, dass die Kurve meinen Namen lernt.",
  Fearless: "Den Preis trage ich. Schickt die Gegner.",
  Eloquent: "Ich habe eine Rede vorbereitet. Sie ist kurz, versprochen.",
  Gambler: "Auf mich würde ich wetten.",
  Disciplined: "Erst der Plan, dann das Reden.",
};
const DRAFT_ZITAT_OHNE = [
  "Ich freue mich auf die Aufgabe.",
  "Neuer Klub, neue Schuhe, alte Gewohnheiten.",
  "Den Preis habe nicht ich gemacht.",
  "Jetzt muss ich nur noch halten, was der Zettel verspricht.",
];

const median = (werte: number[]) => {
  const s = [...werte].sort((a, b) => a - b);
  return s.length ? (s[Math.floor((s.length - 1) / 2)]! + s[Math.ceil((s.length - 1) / 2)]!) / 2 : 0;
};
const c = (n: number) => `${zahl(n)} C`;

/** Die Kader, wie sie aus dem Draft kamen (nicht der heutige Kader: spaetere Wechsel gehoeren nicht in diese Ausgabe). */
function ladeDraft(saison: Saison, liga: LigaNummer | null): LigaDraft {
  const gameState = saison.gameState;
  const draft = fertigerDraft(gameState)!;
  const inLiga = (teamId: string) => liga == null || getLeagueOf(gameState, teamId) === (liga === 1 ? "liga1" : "liga2");
  const gezogen = draft.verlauf.filter((e) => e.art === "pick" && e.playerId != null);
  const picks: Zug[] = gezogen.flatMap((e) => {
    const spieler = saison.spieler(e.playerId!);
    return spieler && inLiga(e.teamId) ? [{ nr: e.pickNr ?? 0, runde: e.runde, klubId: e.teamId, spieler, abloese: e.abloese ?? 0 }] : [];
  });

  // Staerke aus den Draft-Kadern: dieselbe Rangrechnung wie auf der Seite „Raenge“.
  // Das Maskottchen (Nula, vor dem Draft gekauft) steht mit im Kader, zaehlt aber nicht als Pick.
  const maskottchen = nulaSonderPickFuer(gameState, draft);
  const rosters = [...gezogen, ...(maskottchen ? [maskottchen] : [])].map((e, i) => ({ id: `draft-${i}`, teamId: e.teamId, playerId: e.playerId })) as unknown as GameState["rosters"];
  const zeilen = buildTeamDisciplineRankRowsFromGameState({ ...gameState, rosters }, gameState.disciplines).filter((z) => inLiga(z.teamId));
  zeilen.sort((a, b) => b.scorePack.total - a.scorePack.total || a.teamName.localeCompare(b.teamName, "de"));

  const klubs = new Map([...saison.klubs, ...saison.andere]);
  const roh = zeilen.flatMap((z, i) => {
    const klub = klubs.get(z.teamId);
    const eigene = picks.filter((p) => p.klubId === z.teamId).sort((a, b) => b.abloese - a.abloese || a.nr - b.nr);
    if (!klub || !eigene.length) return [];
    const nach = Object.entries(z.disciplineRanks).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
    const [stark, luecke] = [nach[0]!, nach[nach.length - 1]!];
    return [{ klub, picks: eigene, ausgegeben: eigene.reduce((s, p) => s + p.abloese, 0), rang: i + 1, stark: { id: stark[0], rang: stark[1] }, luecke: { id: luecke[0], rang: luecke[1] } }];
  });
  const geld = [...roh].sort((a, b) => b.ausgegeben - a.ausgegeben);
  return { liga, picks, kader: roh.map((k, i) => ({ ...k, rang: i + 1, geldRang: geld.indexOf(k) + 1 })) };
}
export function baueDraftMeldungen(haupt: Saison, neben: Saison | null): Meldung[] {
  const eigen = ladeDraft(haupt, haupt.liga as LigaNummer | null);
  if (eigen.kader.length < 2) return [];
  const andere: LigaDraft | null = haupt.liga ? ladeDraft(haupt, haupt.liga === 1 ? 2 : 1) : null;
  const w = fassungsWahl(haupt.saveId, haupt.nummer, 0, []);
  const ligaWort = haupt.liga ? `Liga ${haupt.liga}` : "der Liga";
  const dz = (id: string) => haupt.disziplinName(id).im;
  const meldungen: Meldung[] = [];
  const dazu = (z: string, platz: Platz, rubrik: string, klubs: Klub[], spieler: Spieler[], inhalt: Omit<Meldung, "z" | "platz" | "rubrik" | "klubs" | "spieler">) =>
    meldungen.push({ z, platz, rubrik, klubs: klubs.map((k) => k.id), spieler: spieler.map((s) => s.id), ...inhalt });
  const klubVon = (id: string) => eigen.kader.find((k) => k.klub.id === id)!;

  // Aufmacher: der teuerste Pick.
  const teuer = [...eigen.picks].sort((a, b) => b.abloese - a.abloese || a.nr - b.nr);
  const rekord = teuer[0]!;
  const R = rekord.spieler;
  const RK = klubVon(rekord.klubId);
  const K = RK.klub;
  const weitere = RK.picks.slice(1, 3).filter((p) => teuer.slice(0, 5).includes(p));
  const zug = oeffentlicheWesenszuege(R).find((t) => DRAFT_ZITAT[t]);
  dazu("D01", "A", "Aufmacher · Rekord im Draft", [K], [R], {
    titel: w("D01t", [
      satz`${c(rekord.abloese)} für ${R.n}: Rekord im Draft.`,
      satz`${K.Nom} ${K.v("greift", "greifen")} tief in die Kasse.`,
      satz`Der teuerste Name des Drafts: ${R.n}.`,
    ]),
    unter: satz`Pick ${rekord.nr} in Runde ${rekord.runde}, so teuer war in ${ligaWort} sonst niemand.`,
    text: [
      satz`${K.Nom} ${K.v("holt", "holen")} ${R.n} für ${c(rekord.abloese)}.`,
      ...(weitere.length
        ? [satz`Und es bleibt nicht bei einem großen Namen: Auch ${weitere.map((p, i) => [i ? " und " : "", p.spieler.n, ` (${c(p.abloese)})`]).flat(2) as Text} ${weitere.length > 1 ? "gehen" : "geht"} dorthin.`]
        : []),
      satz`Insgesamt ${K.v("gibt", "geben")} ${K.nom} ${c(RK.ausgegeben)} aus, ${RK.geldRang === 1 ? "mehr als jeder andere Klub der Liga" : `Platz ${RK.geldRang} beim Geldausgeben`}.`,
    ],
    zitat: {
      text: zug ? DRAFT_ZITAT[zug]! : w("zitat", DRAFT_ZITAT_OHNE),
      von: satz`${R.n}, neu ${K.bei}`,
    },
    listenTitel: "Die fünf teuersten Picks",
    liste: {
      zeilen: teuer.slice(0, 5).map((p) => ({ name: p.spieler.n, zusatz: satz`${klubVon(p.klubId).klub.n}, Runde ${p.runde}`, wert: c(p.abloese) })),
      fuss: "",
    },
    zahlen: [
      // Der Kasten steht neben den Picks aller Klubs: ohne Namen las er sich wie die eigenen Zahlen.
      { marke: "Klub", wert: satz`${K.n}` },
      { marke: "Ausgegeben", wert: satz`${c(RK.ausgegeben)} für ${RK.picks.length} Spieler` },
      { marke: "Kaderstärke", wert: satz`Rang ${RK.rang} von ${eigen.kader.length}` },
      { marke: "Stark", wert: satz`${dz(RK.stark.id)} (Rang ${RK.stark.rang})` },
      { marke: "Lücke", wert: satz`${dz(RK.luecke.id)} (Rang ${RK.luecke.rang})` },
    ],
  });

  // Tabelle: die Prognose nach Kaderstaerke.
  const [eins, zwei, drei] = eigen.kader;
  const letzter = eigen.kader[eigen.kader.length - 1]!;
  // Spitze und Schluss; alle Klubs stehen unten im Zeugnis.
  const zeile = (k: Kader): TabellenZeile => ({ rang: k.rang, klubId: k.klub.id, name: k.klub.name, punkte: Math.round(k.ausgegeben), sprung: 0 });
  const tabelle: TabellenZeile[] = [
    { kopf: haupt.liga ? `Liga ${haupt.liga}` : "Alle Klubs", spalte: "Ausgegeben (C)" },
    ...(eigen.kader.length > 12 ? [...eigen.kader.slice(0, 8).map(zeile), null, ...eigen.kader.slice(-3).map(zeile)] : eigen.kader.map(zeile)),
  ];
  const rekordDort = andere ? [...andere.picks].sort((a, b) => b.abloese - a.abloese || a.nr - b.nr)[0] : undefined;
  const dort = andere?.kader[0];
  dazu("D02", "B", "Die Prognose nach Kaderstärke", [eins!.klub], [], {
    titel: w("D02t", [
      satz`${eins!.klub.Nom} ${eins!.klub.v("geht", "gehen")} als Favorit in die Saison.`,
      satz`Auf dem Papier vorn: ${eins!.klub.nom}.`,
    ]),
    text: [
      satz`Nach Kaderstärke ${eins!.klub.v("liegt", "liegen")} ${eins!.klub.nom} vor ${zwei!.klub.dat}${drei && drei !== letzter ? satz` und ${drei.klub.dat}` : []}. Ganz hinten ${letzter.klub.v("steht", "stehen")} ${letzter.klub.nom}.`,
    ],
    tabelle,
    ...(andere && rekordDort && dort
      ? {
          kasten: {
            titel: `Aus Liga ${andere.liga}`,
            text: satz`Der teuerste Pick dort: ${rekordDort.spieler.n} für ${c(rekordDort.abloese)}. Favorit auf dem Papier ${dort.klub.v("ist", "sind")} ${dort.klub.nom}.`,
          },
        }
      : {}),
  });

  // Mitte: Sparfuchs, spaeter Fund, frueher Griff, Sorgenkind.
  const jeRunde = new Map<number, number>();
  for (const runde of new Set(eigen.picks.map((p) => p.runde))) jeRunde.set(runde, median(eigen.picks.filter((p) => p.runde === runde).map((p) => p.abloese)));
  const benutzt = new Set([K.id, letzter.klub.id]);
  const sparfuchs = eigen.kader
    .filter((k) => !benutzt.has(k.klub.id) && k.geldRang - k.rang > 0)
    .sort((a, b) => b.geldRang - b.rang - (a.geldRang - a.rang) || a.rang - b.rang)[0];
  if (sparfuchs) {
    const S = sparfuchs.klub;
    const top = sparfuchs.picks[0]!;
    benutzt.add(S.id);
    dazu("D03", "C", "Viel für wenig", [S], [top.spieler], {
      titel: w("D03t", [satz`${S.Nom} ${S.v("kauft", "kaufen")} klug ein.`, satz`Die beste Rechnung des Drafts: ${S.nom}.`]),
      text: [
        satz`Beim Geldausgeben Platz ${sparfuchs.geldRang} (${c(sparfuchs.ausgegeben)}), bei der Kaderstärke Rang ${sparfuchs.rang}.`,
        satz`Teuerster Zugang: ${top.spieler.n} für ${c(top.abloese)}. Am stärksten ${dz(sparfuchs.stark.id)}.`,
      ],
    });
  }
  const spaet = eigen.picks
    .filter((p) => p.runde >= 3 && !benutzt.has(p.klubId))
    .sort((a, b) => b.abloese - jeRunde.get(b.runde)! - (a.abloese - jeRunde.get(a.runde)!) || a.nr - b.nr)[0];
  if (spaet && spaet.abloese > jeRunde.get(spaet.runde)!) {
    const S = klubVon(spaet.klubId).klub;
    const P = spaet.spieler;
    benutzt.add(S.id);
    dazu("D04", "C", "Der späte Fund", [S], [P], {
      titel: w("D04t", [satz`${P.n} war in Runde ${spaet.runde} noch frei.`, satz`In Runde ${spaet.runde} noch zugeschlagen: ${P.n}.`]),
      text: [
        satz`Erst mit Pick ${spaet.nr} ${S.v("greift", "greifen")} ${S.nom} zu, für ${c(spaet.abloese)}. Ein Pick dieser Runde kostete im Mittel ${c(jeRunde.get(spaet.runde)!)}.`,
        w("D04s", [satz`Alle anderen haben vorbeigeschaut.`, satz`Manche Namen übersieht man genau einmal.`]),
      ],
    });
  }
  const frueh = eigen.picks
    .filter((p) => p.runde <= 2 && !benutzt.has(p.klubId))
    .sort((a, b) => a.abloese / (jeRunde.get(a.runde) || 1) - b.abloese / (jeRunde.get(b.runde) || 1) || a.nr - b.nr)[0];
  if (frueh && frueh.abloese < jeRunde.get(frueh.runde)!) {
    const S = klubVon(frueh.klubId).klub;
    const P = frueh.spieler;
    benutzt.add(S.id);
    dazu("D05", "C", "Die Überraschung", [S], [P], {
      titel: w("D05t", [satz`${P.n} schon mit Pick ${frueh.nr}.`, satz`Früher Griff ${S.bei}: ${P.n}.`]),
      text: [
        satz`Nur ${c(frueh.abloese)} hat der Name gekostet, in Runde ${frueh.runde} waren sonst ${c(jeRunde.get(frueh.runde)!)} üblich.`,
        satz`${S.Nom} ${S.v("weiß", "wissen")} offenbar mehr als die anderen. Oder ${S.v("glaubt", "glauben")} es zumindest.`,
      ],
    });
  }
  const L = letzter.klub;
  const hoffnung = letzter.picks[0]!;
  dazu("D06", "C", "Das Sorgenkind", [L], [hoffnung.spieler], {
    titel: w("D06t", [satz`${L.Nom} ${L.v("startet", "starten")} als Außenseiter.`, satz`Viel Arbeit ${L.bei}.`]),
    text: [
      satz`${c(letzter.ausgegeben)} ausgegeben, Rang ${letzter.rang} bei der Kaderstärke. Am meisten fehlt es ${dz(letzter.luecke.id)}.`,
      satz`Die Hoffnung heißt ${hoffnung.spieler.n} (${c(hoffnung.abloese)}), dazu ein Lichtblick ${dz(letzter.stark.id)}.`,
    ],
  });

  // Zeugnis: jeder Klub mit teuerstem Zugang, Staerke und Luecke.
  const bloecke = [eigen, ...(neben && andere ? [andere] : [])];
  for (const d of bloecke) {
    dazu(d === eigen ? "D07" : "D08", "H", `Das Draft-Zeugnis${d.liga ? ` · Liga ${d.liga}` : ""}: Stärken und Lücken aller Klubs`, [], [], {
      titel: [],
      text: [],
      liste: {
        zeilen: d.kader.map((k) => ({
          name: satz`${k.rang}. ${k.klub.n}: ${k.picks[0]!.spieler.n}`,
          zusatz: satz`stark ${dz(k.stark.id)}, Lücke ${dz(k.luecke.id)}`,
          wert: c(k.picks[0]!.abloese),
        })),
        fuss: d === bloecke[bloecke.length - 1] ? "Hinter dem Klub steht sein teuerster Zugang." : "",
      },
    });
  }
  return meldungen;
}
