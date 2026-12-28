/**
 * SPORT UND MENSCHEN (Z01 bis Z28, Abschnitt 9.2). Jede Funktion liefert Kandidaten nur, wenn es etwas zu melden gibt.
 * Fassungen sind fertige Saetze; eingesetzt werden nur Namen und Zahlen. Eine Pointe je Meldung, keine ueber Verletzungen.
 */
import { andereLigaAbschluss, endstandSaetze } from "@/lib/zeitung/bausteine-sonder";
import { folge, klub, naechsterGegner, rangSprung, sortiert, summeJeSpieler, verlauf, zeile, type Kandidat, type Lage } from "@/lib/zeitung/baustein";
import { einordneSpieler } from "@/lib/zeitung/einordnung";
import type { Klub, Paarung, Rangzeile, Spieler } from "@/lib/zeitung/lage";
import { mitPunkten, punkte, reihe, satz, spieltagen, streu, zahl, zahlwort, Zahlwort } from "@/lib/zeitung/sprache";
import type { Inhalt, TabellenZeile, Text } from "@/lib/zeitung/typen";
import { ausfallSaetze } from "@/lib/zeitung/spieler-saetze";
import { KABINE, KABINE_OHNE, oeffentlicheWesenszuege, SIEGER_ZITAT, SIEGER_ZITAT_OHNE } from "@/lib/zeitung/zitate";

/** Zitat zu einem Spieler, mit Beleg "Name, Klasse, Klub". */
export function zitatVon(lage: Lage, spieler: Spieler, versatz = 0, klubId?: string): NonNullable<Inhalt["zitat"]> {
  const zug = oeffentlicheWesenszuege(spieler).find((t) => SIEGER_ZITAT[t]);
  // Der Klub, fuer den er zuletzt angetreten ist: wer inzwischen entlassen oder ins Ausland verkauft ist, hat heute keinen.
  const damals = [...lage.saison.tage].reverse().flatMap((t) => (t.nr <= lage.nr ? t.auftritte.filter((x) => x.spielerId === spieler.id) : []))[0];
  const k = klub(lage, klubId ?? damals?.klubId ?? spieler.klubId);
  return {
    text:
      zug && !lage.vorher8.texte.some((t) => t.includes(SIEGER_ZITAT[zug]!))
        ? SIEGER_ZITAT[zug]!
        : lage.w("zitat", [...SIEGER_ZITAT_OHNE.slice(versatz), ...SIEGER_ZITAT_OHNE.slice(0, versatz)]),
    von: k ? satz`${spieler.n}, ${spieler.klasse}, ${k.n}` : satz`${spieler.n}, ${spieler.klasse}`,
  };
}

/** Der beste Spieler eines Klubs an diesem Spieltag (Bild und Zitat zu Klubmeldungen). */
function besterVon(lage: Lage, klubId: string): Spieler | null {
  return summeJeSpieler(lage, true).find((e) => e.klubId === klubId)?.spieler ?? null;
}

function rangSatz(lage: Lage, k: Klub): Text {
  const z = zeile(lage, k.id);
  return z ? satz`${k.Nom} ${k.v("steht", "stehen")} damit auf Rang ${z.rang}.` : [];
}

/** Oben sieben, unten drei; keine Sonderplaetze fuer die Klubs von Menschen. */
export function tabellenZeilen(lage: Lage, oben = 7, unten = 3): TabellenZeile[] {
  const n = lage.tabelle.length;
  const zeigen = lage.tabelle.filter((z) => z.rang <= oben || z.rang > n - unten);
  const aus: TabellenZeile[] = lage.saison.liga ? [{ kopf: `Liga ${lage.saison.liga}` }] : [];
  let zuletzt = 0;
  for (const z of zeigen) {
    if (z.rang > zuletzt + 1) aus.push(null);
    aus.push({ rang: z.rang, klubId: z.klub.id, name: z.klub.name, punkte: z.punkte, sprung: rangSprung(lage, z) });
    zuletzt = z.rang;
  }
  return aus;
}

/** Schlusslicht und groesster Sprung (ab zwei Plaetzen): mehr steht unter der Spitze nicht. */
function schlussUndSprung(lage: Lage): Text {
  const letzter = lage.tabelle[lage.tabelle.length - 1]!;
  const K = letzter.klub;
  const hinten = satz` ${lage.w("Z01l", [
    satz`Ganz hinten ${K.v("steht", "stehen")} ${K.nom}.`,
    satz`Am Tabellenende ${K.v("steht", "stehen")} ${K.nom}.`,
    satz`Die rote Laterne ${K.v("trägt", "tragen")} ${K.nom}.`,
  ])}`;
  const sprung = lage.tabelle
    .filter((z) => z.rang > 2 && z !== letzter)
    .sort((a, b) => Math.abs(rangSprung(lage, b)) - Math.abs(rangSprung(lage, a)) || a.rang - b.rang)[0];
  const d = sprung ? rangSprung(lage, sprung) : 0;
  if (!sprung || Math.abs(d) < 2) return hinten;
  const S = sprung.klub;
  return satz` ${S.Nom} ${d > 0 ? S.v("klettert", "klettern") : S.v("rutscht", "rutschen")} von Rang ${sprung.rang + d} auf ${sprung.rang}.${hinten}`;
}

/** Kasten unter der Tabelle: was in der anderen Liga los ist. */
function andereLigaKasten(lage: Lage, andereTabelle: Rangzeile[]): Inhalt["kasten"] {
  const [a, b] = andereTabelle;
  if (!a || !b || !lage.saison.liga) return undefined;
  const liga = lage.saison.liga === 1 ? 2 : 1;
  const titel = `Aus Liga ${liga}`;
  const ende = andereLigaAbschluss(lage, andereTabelle, liga, true);
  if (ende) return { titel, text: satz`${ende.titel} ${ende.text}` };
  const A = a.klub;
  const B = b.klub;
  const spitze =
    a.punkte === b.punkte
      ? satz`${A.Nom} ${A.v("führt", "führen")} punktgleich vor ${B.dat}, beide mit ${mitPunkten(a.punkte)}.`
      : satz`${A.Nom} ${A.v("führt", "führen")} mit ${mitPunkten(a.punkte)} vor ${B.dat} mit ${mitPunkten(b.punkte)}.`;
  // Die meisten PP des Tages dort.
  const je = new Map<string, { klubId: string; pp: number }>();
  for (const x of lage.tag.alleAuftritte) {
    if (!lage.saison.andere.has(x.klubId)) continue;
    je.set(x.spielerId, { klubId: x.klubId, pp: (je.get(x.spielerId)?.pp ?? 0) + x.pp });
  }
  const bester = [...je.entries()].sort((x, y) => y[1].pp - x[1].pp || x[0].localeCompare(y[0]))[0];
  const P = bester ? lage.saison.spieler(bester[0]) : null;
  const tagesbeste = bester && P ? satz` Die meisten PP des Tages holte dort ${P.n} (${klub(lage, bester[1].klubId).n}): ${zahl(bester[1].pp)}.` : satz``;
  return { titel, text: satz`${spitze}${tagesbeste}` };
}

/** Z01 Lage an der Spitze: Schlagzeile zur Tabelle, immer. Mit dem Kasten zur anderen Liga. */
export function z01(lage: Lage, andereTabelle: Rangzeile[]): Kandidat[] {
  const [a, b] = lage.tabelle;
  if (!a || !b) return [];
  const A = a.klub;
  const B = b.klub;
  const gleich = a.punkte === b.punkte;
  const neu = !gleich && lage.vorher != null && lage.vorher[0]?.klub.id !== A.id;
  // Ab drei punktgleichen Klubs an der Spitze nennt die Meldung nicht nur zwei (23.12.).
  const gleichauf = lage.tabelle.filter((z) => z.punkte === a.punkte);
  const titel = gleichauf.length > 2
    ? satz`${Zahlwort(gleichauf.length)} Teams punktgleich an der Spitze.`
    : gleich
    ? lage.w("Z01g", [
        satz`${A.Nom} und ${B.nom} punktgleich an der Spitze.`,
        satz`An der Spitze wird es eng: ${A.nom} und ${B.nom} haben gleich viele Punkte.`,
        satz`Gleichstand ganz oben zwischen ${A.dat} und ${B.dat}.`,
        satz`${A.Nom} ${A.v("führt", "führen")} nur noch nach Feinwertung vor ${B.dat}.`,
      ])
    : neu
      ? lage.w("Z01n", [
          satz`Wechsel an der Spitze: ${A.Nom} ${A.v("steht", "stehen")} jetzt oben.`,
          satz`Neuer Tabellenführer: ${A.nom}.`,
          satz`${A.Nom} ${A.v("übernimmt", "übernehmen")} die Tabellenführung.`,
          satz`${A.Nom} ${A.v("klettert", "klettern")} auf Platz eins.`,
        ])
      : lage.w("Z01v", [
          satz`${A.Nom} ${A.v("bleibt", "bleiben")} vorn.`,
          satz`${A.Nom} ${A.v("führt", "führen")} die Liga an.`,
          satz`Oben nichts Neues: ${A.nom} vor ${B.dat}.`,
          satz`${A.Nom} ${A.v("gibt", "geben")} die Spitze nicht her.`,
        ]);
  const oben = gleichauf.length > 2
    ? satz`${reihe(gleichauf.map((z, i) => (i === 0 ? z.klub.Nom : z.klub.nom)))} haben je ${punkte(a.punkte)}, die Feinwertung entscheidet.`
    : gleich
    ? satz`Beide haben ${punkte(a.punkte)}, die Feinwertung entscheidet.`
    : a.punkte - b.punkte === 1
      ? satz`Der Vorsprung auf ${B.akk} beträgt nur einen Punkt.`
      : satz`Der Vorsprung auf ${B.akk} beträgt ${punkte(a.punkte - b.punkte)}.`;
  const ende = endstandSaetze(lage);
  return [
    {
      z: "Z01",
      rubrik: `${ende ? "Endstand" : "Tabelle"}${lage.saison.liga ? ` · Liga ${lage.saison.liga}` : ""} nach Spieltag ${lage.nr}`,
      plaetze: ["B"],
      punkte: 100,
      klubs: [A.id, B.id],
      spieler: [],
      baue: () => ({
        titel: ende?.titel ?? titel,
        text: [ende?.text ?? satz`${oben}${schlussUndSprung(lage)}`],
        tabelle: tabellenZeilen(lage),
        kasten: andereLigaKasten(lage, andereTabelle),
      }),
    },
  ];
}

/** Z02 Kampf im Keller, ab Spieltag 4. */
function z02(lage: Lage): Kandidat[] {
  if (lage.nr < 4 || lage.tabelle.length < 4) return [];
  const z = lage.tabelle[lage.tabelle.length - 1]!;
  const vorletzter = lage.tabelle[lage.tabelle.length - 2]!;
  const K = z.klub;
  return [
    {
      z: "Z02",
      rubrik: "Keller",
      plaetze: ["C"],
      punkte: 36,
      klubs: [K.id],
      spieler: [],
      baue: () => {
        const titel = lage.w("Z02t", [
          satz`${K.Nom} ${K.v("steht", "stehen")} am Tabellenende.`,
          satz`Ganz unten: ${K.nom}.`,
          satz`${K.Nom} ${K.v("sucht", "suchen")} den Anschluss.`,
          satz`Die rote Laterne hängt ${K.bei}.`,
        ]);
        const abstand = vorletzter.punkte - z.punkte;
        const stand = satz`${Zahlwort(z.punkte)} ${z.punkte === 1 ? "Punkt" : "Punkte"} nach ${spieltagen(lage.nr)}, ${abstand > 0 ? satz`${vorletzter.klub.nom} ${vorletzter.klub.v("liegt", "liegen")} ${punkte(abstand)} weiter.` : satz`punktgleich mit ${vorletzter.klub.dat}.`}`;
        const pointe = lage.w("Z02p", [
          "Der Vorstand spricht von einem Projekt.",
          "Die Fans haben ihre Erwartungen bereits angepasst.",
          "Die gute Nachricht: Tiefer geht es nicht.",
          "Nach oben ist der Weg lang genug, um unterwegs etwas zu lernen.",
        ]);
        return { titel, text: [satz`${stand} ${pointe}`], bild: K.bild };
      },
    },
  ];
}

/** Ergebnissatz je Disziplin, aus Sicht des Siegers dieser Disziplin. */
/** `rollen`: statt des Klubnamens "der Aussenseiter" bzw. "der Favorit" (der Name steht dann schon davor). */
function disziplinSaetze(lage: Lage, p: Paarung, rollen?: { aussenseiterId: string; favoritId: string }): Text {
  const siegerVon = (d: Paarung["duelle"][number]) => (d.punkteA === d.punkteB ? null : d.punkteB > d.punkteA ? p.b : p.a);
  const teile: Text[] = p.duelle.map((d, i) => {
    const dz = lage.saison.disziplinName(d.disziplinId);
    const id = siegerVon(d);
    const [x, y] = d.zahlen ? (d.punkteB > d.punkteA ? [d.zahlen[1], d.zahlen[0]] : d.zahlen) : [null, null];
    const stand = x != null && y != null ? `${x} zu ${y}` : null;
    const mit = stand ? ` mit ${stand}` : "";
    if (!id) return satz`${i ? "Dazu kommt ein Remis" : "Es gab ein Remis"} ${dz.im}${stand ? ` (${stand})` : ""}.`;
    // Zweimal derselbe Sieger: nicht noch einmal den Namen.
    if (i > 0 && siegerVon(p.duelle[i - 1]!) === id) return satz`Auch ${dz.im} reicht es${stand ? `, mit ${stand}` : ""}.`;
    const wer = klub(lage, id);
    const rolle = id === rollen?.aussenseiterId ? "Außenseiter" : id === rollen?.favoritId ? "Favorit" : null;
    const gewinnt = rolle ? "gewinnt" : wer.v("gewinnt", "gewinnen");
    const setzt = rolle ? "setzt" : wer.v("setzt", "setzen");
    const Wer: Text | string = rolle ? `Der ${rolle}` : wer.Nom;
    const erster = satz`${Wer} ${gewinnt} ${dz.das}${mit}.`;
    if (i === 0 && !lage.saison.auswahlNeu) return erster;
    return i === 0
      ? lage.w("Z03d", [
          erster,
          satz`${dz.im.replace(/^i/, "I")} ${rolle ? "liegt" : wer.v("liegt", "liegen")} ${rolle ? `der ${rolle}` : wer.nom} vorn${stand ? `, ${stand}` : ""}.`,
          satz`${Wer} ${rolle ? "holt" : wer.v("holt", "holen")} sich ${dz.das}${mit}.`,
        ])
      : satz`${dz.im.replace(/^i/, "I")} ${setzt} sich ${rolle ? `der ${rolle}` : wer.nom}${mit} durch.`;
  });
  return teile.flatMap((t, i) => (i ? [" ", ...t] : t));
}

/** "Nach Punkten stand es 3 zu 2", mit Hinweis, wenn eine grosse Disziplin drei statt zwei Punkte brachte. */
function punktstandSatz(lage: Lage, p: Paarung): Text {
  const e = sortiert(p);
  const gross = p.duelle.find((d) => Math.max(d.punkteA, d.punkteB) === 3);
  const klein = p.duelle.find((d) => Math.max(d.punkteA, d.punkteB) === 2);
  const hinweis = gross && klein ? satz`, weil ${lage.saison.disziplinName(gross.disziplinId).das.replace(/^den /, "der ")} drei Punkte bringt` : satz``;
  return satz`Nach Punkten stand es ${zahl(e.pw)} zu ${zahl(e.pl)}${hinweis}.`;
}

function knappheit(p: Paarung): number {
  return p.duelle.reduce((s, d) => s + Math.abs(d.a - d.b), 0) + Math.abs(p.punkteA - p.punkteB) * 4;
}

/** Z03 Spiel des Spieltags: das engste Duell. */
function z03(lage: Lage): Kandidat[] {
  const liste = [...lage.tag.paarungen].sort((x, y) => knappheit(x) - knappheit(y));
  const p = liste[0];
  if (!p) return [];
  const e = sortiert(p);
  const W = klub(lage, e.w);
  const L = klub(lage, e.l);
  return [
    {
      z: "Z03",
      rubrik: "Spiel des Spieltags",
      plaetze: ["A", "C"],
      punkte: 55,
      klubs: [W.id, L.id],
      spieler: [],
      baue: (platz) => {
        const titel = e.gleich
          ? lage.w("Z03g", [
              satz`Unentschieden zwischen ${W.dat} und ${L.dat}.`,
              satz`${W.Nom} und ${L.nom} trennen sich unentschieden.`,
              satz`Keiner gibt nach zwischen ${W.dat} und ${L.dat}.`,
              satz`${zahl(e.pw)} zu ${zahl(e.pl)} zwischen ${W.dat} und ${L.dat}.`,
            ])
          : lage.w("Z03s", [
              satz`${W.Nom} ${W.v("holt", "holen")} das Duell gegen ${L.akk}.`,
              satz`${zahl(e.pw)} zu ${zahl(e.pl)} für ${W.akk} gegen ${L.akk}.`,
              satz`${W.Nom} ${W.v("behält", "behalten")} gegen ${L.akk} die Oberhand.`,
              satz`${L.Nom} ${L.v("muss", "müssen")} sich ${W.dat} geschlagen geben.`,
            ]);
        const geteilt = p.duelle.length > 1 && p.duelle.some((d) => d.punkteA > d.punkteB) && p.duelle.some((d) => d.punkteB > d.punkteA);
        const pointe = geteilt
          ? lage.w("Z03pg", [
              "Beide Kabinen halten sich für den moralischen Sieger.",
              "Die Fans beider Lager gehen mit halb vollem Becher nach Hause.",
              "Wer wirklich besser war, wird bis zum Rückspiel diskutiert.",
              "Am Ende hat eine einzige Disziplin den Unterschied gemacht.",
            ])
          : lage.w("Z03ps", [
              "Auf der Heimfahrt der Verlierer soll es sehr still gewesen sein.",
              "Die Verlierer prüfen, ob man ein Ergebnis anfechten kann, auch wenn es stimmt.",
              "Beim Sieger wurde schon nach einem stärkeren Gegner gefragt.",
              "Der Busfahrer der Verlierer bittet um Verständnis für die Stimmung.",
            ]);
        const punktstand = punktstandSatz(lage, p);
        const kurz = satz`${disziplinSaetze(lage, p)} ${pointe}`;
        if (platz !== "A") return { titel, text: [kurz], bild: W.bild };
        const star = besterVon(lage, W.id);
        return {
          titel,
          unter: satz`${punktstand} ${pointe}`,
          text: [disziplinSaetze(lage, p), zeile(lage, W.id) && zeile(lage, L.id) ? satz`In der Tabelle stehen die beiden damit auf den Rängen ${zeile(lage, W.id)!.rang} und ${zeile(lage, L.id)!.rang}.` : []],
          bild: star?.bild ?? W.bild,
          zitat: star ? zitatVon(lage, star) : undefined,
        };
      },
    },
  ];
}

/** Z04 Ueberraschung: der nach Kaderstaerke deutlich Schwaechere gewinnt. */
function z04(lage: Lage): Kandidat[] {
  const faelle = lage.tag.paarungen
    .map((p) => ({ p, e: sortiert(p) }))
    .filter((x) => !x.e.gleich)
    .map((x) => ({ ...x, W: klub(lage, x.e.w), L: klub(lage, x.e.l) }))
    .filter((x) => x.W.staerkeRang != null && x.L.staerkeRang != null && x.W.staerkeRang - x.L.staerkeRang >= 7)
    .sort((a, b) => b.W.staerkeRang! - b.L.staerkeRang! - (a.W.staerkeRang! - a.L.staerkeRang!));
  const f = faelle[0];
  if (!f) return [];
  const { W, L, p } = f;
  return [
    {
      z: "Z04",
      rubrik: "Überraschung",
      plaetze: ["A", "C"],
      punkte: 60 + (W.staerkeRang! - L.staerkeRang!),
      klubs: [W.id, L.id],
      spieler: [],
      baue: (platz) => {
        const titel = lage.w("Z04t", [
          satz`Überraschung: ${W.nom} ${W.v("schlägt", "schlagen")} ${L.akk}.`,
          satz`${W.Nom} ${W.v("ärgert", "ärgern")} den Favoriten.`,
          satz`Damit hatte kaum jemand gerechnet: ${W.nom} ${W.v("besiegt", "besiegen")} ${L.akk}.`,
          satz`${L.Nom} ${L.v("stolpert", "stolpern")} über ${W.akk}.`,
        ]);
        const papier = satz`Nach Kaderstärke ${W.v("liegt", "liegen")} ${W.nom} nur auf Rang ${W.staerkeRang!}, ${L.nom} auf Rang ${L.staerkeRang!}. ${punktstandSatz(lage, p)}`;
        const pointe = lage.w("Z04p", [
          "Die Papierform ist eben auch nur Papier.",
          "Die Wettbüros haben für den Rest des Tages geschlossen.",
          "In der Kabine des Siegers wird seitdem sehr laut nachgerechnet.",
          "Der Favorit will die Kaderstärke noch einmal prüfen lassen.",
        ]);
        if (platz !== "A") return { titel, text: [satz`${papier} ${pointe}`], bild: W.bild };
        const star = besterVon(lage, W.id);
        return { titel, unter: satz`${pointe}`, text: [papier, satz`${disziplinSaetze(lage, p, { aussenseiterId: W.id, favoritId: L.id })} ${zeile(lage, W.id) ? satz`In der Tabelle bedeutet das Rang ${zeile(lage, W.id)!.rang}.` : []}`], bild: star?.bild ?? W.bild, zitat: star ? zitatVon(lage, star) : undefined };
      },
    },
  ];
}

/** Z06 Serie (ab drei Siegen bzw. Niederlagen in Folge, ungeschlagen ab vier) und Z07 Serie gerissen. */
function serien(lage: Lage): Kandidat[] {
  const aus: Kandidat[] = [];
  for (const K of lage.saison.klubs.values()) {
    const v = verlauf(lage.saison, K.id, lage.nr);
    if (v.length < 3 || v[v.length - 1]!.nr !== lage.nr) continue;
    const siege = folge(v, (a) => a === "s");
    const pleiten = folge(v, (a) => a === "n");
    const ohne = folge(v, (a) => a !== "n");
    const art = siege >= 3 ? "s" : pleiten >= 3 ? "n" : ohne >= 4 ? "o" : null;
    if (art) {
      const len = art === "s" ? siege : art === "n" ? pleiten : ohne;
      aus.push({
        z: "Z06",
        rubrik: "Serie",
        plaetze: ["A", "C"],
        punkte: (art === "n" ? 48 : 58) + len * 6,
        klubs: [K.id],
        spieler: [],
        baue: (platz) => {
          const titel =
            art === "s"
              ? lage.w("Z06s", [satz`${Zahlwort(len)} Siege in Folge für ${K.akk}.`, satz`${K.Nom} ${K.v("gewinnt", "gewinnen")} schon wieder.`, satz`${K.Nom} ${K.v("ist", "sind")} nicht zu stoppen.`, satz`Der Lauf ${K.bei} hält an.`])
              : art === "n"
                ? lage.w("Z06n", [satz`${Zahlwort(len)} Niederlagen in Folge ${K.bei}.`, satz`${K.Nom} ${K.v("wartet", "warten")} seit ${zahlwort(len)} Spieltagen auf einen Sieg.`, satz`Die Krise ${K.bei} geht weiter.`, satz`${K.Nom} ${K.v("findet", "finden")} nicht aus dem Loch.`])
                : lage.w("Z06o", [satz`${K.Nom} ${K.v("ist", "sind")} seit ${zahlwort(len)} Spieltagen ungeschlagen.`, satz`${Zahlwort(len)} Spiele, keine Niederlage ${K.bei}.`, satz`${K.Nom} ${K.v("lässt", "lassen")} sich nicht schlagen.`, satz`Gegen ${K.akk} findet derzeit keiner ein Mittel.`]);
          const g = naechsterGegner(lage, K.id);
          const weiter = g ? satz`Als Nächstes ${g.v("wartet", "warten")} ${g.nom}.` : satz``;
          const pointe =
            art === "n"
              ? lage.w("Z06pn", ["Der Kapitän hat eine Aussprache angekündigt.", "Der Vorstand schaut sehr genau auf den Kalender.", "Aufgegeben wird nicht, sagt die Kabine, und zwar zweimal.", "Die Fans üben inzwischen Geduld."])
              : lage.w("Z06ps", ["Die Liga sucht ein Gegenmittel.", "In der Kabine redet keiner darüber, aus Aberglauben.", "Irgendwann wird es jemand merken und etwas dagegen tun.", "Der Zeugwart wäscht seitdem nichts mehr."]);
          const last = v[v.length - 1]!;
          const G = klub(lage, last.gegnerId);
          const zuletzt =
            last.ausgang === "u"
              ? satz`Zuletzt gab es ein ${zahl(last.eigen)} zu ${zahl(last.gegner)} gegen ${G.akk}.`
              : satz`Zuletzt ${K.v("hieß", "hieß")} es ${zahl(last.eigen)} zu ${zahl(last.gegner)} gegen ${G.akk}.`;
          if (platz !== "A") return { titel, text: [g ? satz`${zuletzt} ${weiter} ${pointe}` : satz`${zuletzt} ${pointe}`], bild: K.bild };
          const star = art === "n" ? null : besterVon(lage, K.id);
          return { titel, unter: satz`${pointe}`, text: [zuletzt, satz`${rangSatz(lage, K)} ${weiter}`], bild: star?.bild ?? K.bild, zitat: star ? zitatVon(lage, star) : undefined };
        },
      });
      continue;
    }
    // Z07: bis zum vorigen Spieltag lief eine Serie, heute ist sie gerissen.
    const davor = v.slice(0, -1);
    const heute = v[v.length - 1]!;
    const sVor = folge(davor, (a) => a === "s");
    const nVor = folge(davor, (a) => a === "n");
    const gerissen = sVor >= 3 && heute.ausgang !== "s" ? "s" : nVor >= 3 && heute.ausgang === "s" ? "n" : null;
    if (!gerissen) continue;
    const G = klub(lage, heute.gegnerId);
    const len = gerissen === "s" ? sVor : nVor;
    aus.push({
      z: "Z07",
      rubrik: "Serie gerissen",
      plaetze: ["C"],
      punkte: 45 + len * 4,
      klubs: [K.id, G.id],
      spieler: [],
      baue: () => ({
        titel:
          gerissen === "s"
            ? lage.w("Z07s", [satz`Die Siegesserie ${K.bei} ist gerissen.`, satz`${G.Nom} ${G.v("stoppt", "stoppen")} ${K.akk}.`, satz`Nach ${zahlwort(len)} Siegen ist ${K.bei} Schluss.`, satz`${K.Nom} ${K.v("kann", "können")} doch noch verlieren.`])
            : lage.w("Z07n", [satz`Endlich: ${K.nom} ${K.v("gewinnt", "gewinnen")} wieder.`, satz`${K.Nom} ${K.v("beendet", "beenden")} die schwarze Serie.`, satz`Aufatmen ${K.bei}.`, satz`Nach ${zahlwort(len)} Niederlagen gibt es ${K.bei} wieder einen Sieg.`]),
        text: [satz`Gegen ${G.akk} stand es am Ende ${zahl(heute.eigen)} zu ${zahl(heute.gegner)}. ${lage.w("Z07p", ["Serien sind zum Beenden da.", "In der Kabine wurde hinterher sehr lange geduscht.", "Die Statistik beginnt wieder bei null.", "Manche Fans hatten schon nicht mehr hingesehen."])}`],
        bild: K.bild,
      }),
    });
  }
  return aus;
}

/** Z08 Spieler des Spieltags: die meisten PP, immer. */
function z08(lage: Lage): Kandidat[] {
  const e = summeJeSpieler(lage, true)[0];
  if (!e) return [];
  const P = e.spieler;
  const K = klub(lage, e.klubId);
  const pp = zahl(e.pp);
  const wo = reihe(e.disziplinen.map((d) => [lage.saison.disziplinName(d).name]));
  return [
    {
      z: "Z08",
      rubrik: "Spieler des Spieltags",
      plaetze: ["A", "C"],
      punkte: 62,
      klubs: [K.id],
      spieler: [P.id],
      baue: (platz) => {
        const titel = lage.w("Z08t", [
          satz`${P.n} ist der Spieler des Spieltags.`.map((s) => (typeof s === "string" && P.er === "sie" ? s.replace("der Spieler", "die Spielerin") : s)),
          satz`Niemand war besser als ${P.n}.`,
          satz`${P.n} führt die Wertung des Spieltags an.`,
          satz`Der Abend gehört ${P.n}.`,
        ]);
        const zahlen = satz`${P.n} kam für ${K.akk} auf ${pp} PP (${wo}). Mehr schaffte an diesem Spieltag niemand in ${lage.saison.liga ? `Liga ${lage.saison.liga}` : "der Liga"}.`;
        const pointe = lage.w("Z08p", [
          "Autogramme gibt es ab sofort nur noch mit Termin.",
          "Die anderen Klubs haben bereits höflich nach dem Preis gefragt.",
          "Die Kabine verlangt eine Runde.",
          "Der Gegner hätte lieber jemand anderen getroffen.",
        ]);
        if (platz !== "A") return { titel, text: [satz`${zahlen} ${pointe}`], bild: P.bild };
        return { titel, unter: satz`${pointe}`, text: [zahlen, rangSatz(lage, K)], bild: P.bild, zitat: zitatVon(lage, P) };
      },
    },
  ];
}

/** Z09 Disziplin des Spieltags: der staerkste Einzelauftritt. */
function z09(lage: Lage): Kandidat[] {
  const beste = [...lage.tag.auftritte].sort((a, b) => b.wert - a.wert);
  return beste.slice(0, 3).flatMap((a, i): Kandidat[] => {
    const P = lage.saison.spieler(a.spielerId);
    if (!P) return [];
    const K = klub(lage, a.klubId);
    const dz = lage.saison.disziplinName(a.disziplinId);
    const wert = zahl(a.wert);
    return [
      {
        z: "Z09",
        rubrik: "Disziplin des Spieltags",
        plaetze: ["C", "G", "E"],
        punkte: 36 - i * 8,
        klubs: [K.id],
        spieler: [P.id],
        baue: (platz) => {
          const titel = lage.w("Z09t", [
            satz`${P.n} liefert ${dz.im} den stärksten Auftritt.`,
            satz`Bester Auftritt des Tages: ${P.n} ${dz.im}.`,
            satz`${P.n} setzt ${dz.im} die Marke.`,
            satz`${dz.im.replace(/^i/, "I")} kommt an ${P.n} niemand vorbei.`,
          ]);
          const text = i === 0 ? satz`Eine Wertung von ${wert} schaffte an diesem Spieltag sonst niemand.` : satz`Die Wertung von ${wert} gehört zu den besten des Spieltags.`;
          return { titel, text: [platz === "C" ? satz`${text} ${P.ErOderName} tritt für ${K.akk} an.` : text], bild: P.bild };
        },
      },
    ];
  });
}

/** Z11 Pechvogel: die knappste Niederlage in einer Disziplin, immer. */
function z11(lage: Lage): Kandidat[] {
  const alle = lage.tag.paarungen.flatMap((p) =>
    p.duelle
      .filter((d) => d.punkteA !== d.punkteB)
      .map((d) => {
        const aVerliert = d.punkteA < d.punkteB;
        const verlierer = aVerliert ? p.a : p.b;
        // `x`/`y` (Skala 0–10) wählen nur die knappste Niederlage aus; gedruckt wird `zahlen`, wie in der Spieltagswertung.
        const zahlen = d.zahlen ? (aVerliert ? d.zahlen : [d.zahlen[1], d.zahlen[0]]) : null;
        return { d, verlierer, sieger: aVerliert ? p.b : p.a, x: aVerliert ? d.a : d.b, y: aVerliert ? d.b : d.a, zahlen };
      }),
  );
  alle.sort((a, b) => a.y - a.x - (b.y - b.x));
  const f = alle[0];
  if (!f) return [];
  const K = klub(lage, f.verlierer);
  const G = klub(lage, f.sieger);
  const dz = lage.saison.disziplinName(f.d.disziplinId);
  return [
    {
      z: "Z11",
      rubrik: "Pechvogel",
      plaetze: ["G", "E"],
      punkte: 32,
      klubs: [K.id],
      spieler: [],
      baue: () => ({
        titel: lage.w("Z11t", [satz`Knapper geht es kaum.`, satz`Pech ${K.bei}.`, satz`So nah und doch nichts.`, satz`Es hat nur wenig gefehlt.`]),
        text: [satz`${K.Nom} ${K.v("unterliegt", "unterliegen")} ${G.dat} ${dz.im}${f.zahlen ? ` mit ${f.zahlen[0]} zu ${f.zahlen[1]}` : ""}. ${lage.w("Z11p", ["Darüber wird noch lange geschimpft.", "Trost gibt es dafür keinen, nur diese Zeilen.", "Die Kabine hat die letzte Szene dreimal nachgestellt.", "Gutgeschrieben wird knapp leider nicht."])}`],
      }),
    },
  ];
}

/** Z12 Helfer des Spieltags: nur, wenn es an diesem Tag gebuchte Hilfen gab. */
function z12(lage: Lage): Kandidat[] {
  const je = new Map<string, { klubId: string; n: number }>();
  for (const a of lage.tag.auftritte) if (a.support > 0) je.set(a.spielerId, { klubId: a.klubId, n: (je.get(a.spielerId)?.n ?? 0) + a.support });
  const beste = [...je.entries()].sort((a, b) => b[1].n - a[1].n)[0];
  const P = beste ? lage.saison.spieler(beste[0]) : null;
  if (!beste || !P) return [];
  const K = klub(lage, beste[1].klubId);
  return [
    {
      z: "Z12",
      rubrik: "Helfer des Spieltags",
      plaetze: ["G"],
      punkte: 34,
      klubs: [K.id],
      spieler: [P.id],
      baue: () => ({
        titel: lage.w("Z12t", [satz`${P.n} denkt an die anderen.`, satz`Die helfende Hand des Spieltags: ${P.n}.`, satz`Ohne ${P.n} wäre es eng geworden.`, satz`${P.n} packt mit an.`]),
        text: [satz`${beste[1].n === 1 ? "Einmal" : `${Zahlwort(beste[1].n)} Mal`} half ${P.n} den eigenen Leuten ${K.bei}. Keiner half öfter.`],
        bild: P.bild,
      }),
    },
  ];
}

/** Z14 Vorschau auf den naechsten Spieltag. */
function z14(lage: Lage): Kandidat[] {
  const matchdayId = lage.saison.gameState.season.matchdayIds[lage.nr];
  if (!matchdayId) return [];
  const spiele = lage.saison.gameState.seasonState.schedule.filter((f) => f.matchdayId === matchdayId && lage.saison.klubs.has(f.homeTeamId));
  if (!spiele.length) return [];
  const rang = (id: string) => zeile(lage, id)?.rang ?? 99;
  const wichtig = [...spiele].sort((a, b) => rang(a.homeTeamId) + rang(a.awayTeamId) - (rang(b.homeTeamId) + rang(b.awayTeamId)));
  const plan = lage.saison.gameState.seasonState.disciplineSchedule?.find((s) => s.matchdayId === matchdayId);
  const dz = [plan?.discipline1?.disciplineId, plan?.discipline2?.disciplineId].filter((d): d is string => Boolean(d)).map((d) => lage.saison.disziplinName(d).name);
  const f = wichtig[0]!;
  const H = klub(lage, f.homeTeamId);
  const G = klub(lage, f.awayTeamId);
  const auf = dz.length === 2 ? `Am ${lage.nr + 1}. Spieltag stehen ${dz[0]} und ${dz[1]} an.` : `Weiter geht es mit Spieltag ${lage.nr + 1}.`;
  return [
    {
      z: "Z14",
      rubrik: "Vorschau",
      plaetze: ["F", "G"],
      punkte: 34,
      klubs: [H.id, G.id],
      spieler: [],
      baue: (platz) => {
        const titel = lage.w("Z14t", [satz`Als Nächstes: ${H.nom} gegen ${G.akk}.`, satz`${H.Nom} ${H.v("empfängt", "empfangen")} ${G.akk}.`, satz`Vorschau: ${H.nom} gegen ${G.akk}.`, satz`${H.Nom} ${H.v("bekommt", "bekommen")} es mit ${G.dat} zu tun.`]);
        const text = satz`${auf} Rang ${rang(H.id)} trifft auf Rang ${rang(G.id)}.`;
        if (platz !== "F") return { titel, text: [text] };
        return {
          titel: satz`Vorschau auf Spieltag ${lage.nr + 1}`,
          text: [satz`${auf}`],
          liste: {
            zeilen: wichtig.slice(0, 5).map((x) => ({ name: satz`${klub(lage, x.homeTeamId).n} – ${klub(lage, x.awayTeamId).n}`, zusatz: [], wert: `Platz ${rang(x.homeTeamId)} und ${rang(x.awayTeamId)}` })),
            fuss: "Rechts steht, auf welchen Plätzen beide gerade liegen.",
          },
        };
      },
    },
  ];
}

/** Z23 Verletzung: der wichtigste Ausfall des Spieltags (Leistungstraeger zuerst), mit Einordnung. Ohne Witz. */
function z23(lage: Lage): Kandidat[] {
  if (!lage.tag.verletzte.length) return [];
  const gewicht = { leistungstraeger: 2, stammkraft: 1, ergaenzung: 0 };
  const erster = lage.tag.verletzte
    .flatMap((v) => {
      const e = einordneSpieler(lage.saison, v.spielerId, lage.nr);
      return e ? [{ v, e }] : [];
    })
    .sort((a, b) => gewicht[b.e.rolle] - gewicht[a.e.rolle] || b.e.pp - a.e.pp || a.v.spielerId.localeCompare(b.v.spielerId))[0];
  const P = erster ? lage.saison.spieler(erster.v.spielerId) : null;
  if (!erster || !P) return [];
  const { v, e } = erster;
  const K = klub(lage, v.klubId);
  return [
    {
      z: "Z23",
      beiwerk: e.rolle === "ergaenzung",
      rubrik: "Verletzung",
      plaetze: ["C"],
      punkte: 54,
      klubs: [K.id],
      spieler: [P.id],
      baue: () => {
        const titel = lage.w("Z23t", [
          satz`${P.n} fällt verletzt aus.`,
          satz`${K.Nom} ${K.v("muss", "müssen")} ohne ${P.n} planen.`,
          satz`Verletzung ${K.bei}: ${P.n} fehlt.`,
          e.rolle === "leistungstraeger" ? satz`${K.Nom} ${K.v("verliert", "verlieren")} eine Stütze: ${P.n}.` : satz`Ausfall ${K.bei}.`,
        ]);
        const dauer = v.spieltage === 1 ? "am nächsten Spieltag" : `in den nächsten ${zahlwort(v.spieltage)} Spieltagen`;
        const diagnose = v.diagnose ? ` Diagnose: ${v.diagnose}.` : "";
        const rest = lage.tag.verletzte.length - 1;
        return {
          titel,
          text: [
            satz`Ohne ${P.n} muss es ${dauer} gehen.${diagnose}`,
            satz`${ausfallSaetze(lage, P, K, e)}${rest > 0 ? ` Insgesamt meldet die Liga ${zahlwort(rest + 1)} Verletzte an diesem Spieltag.` : ""}`,
          ],
          bild: P.bild,
        };
      },
    },
  ];
}

/** Z28 Zitat der Woche als eigene kurze Meldung (im Aufmacher steht es ohnehin). */
function z28(lage: Lage): Kandidat[] {
  const liste = summeJeSpieler(lage, true).slice(1, 8);
  if (!liste.length) return [];
  const e = liste[streu(`${lage.saison.saveId}:Z28:${lage.nr}`) % liste.length]!;
  const P = e.spieler;
  return [
    {
      z: "Z28",
      rubrik: "Zitat der Woche",
      plaetze: ["G", "E"],
      punkte: 28,
      klubs: [e.klubId],
      spieler: [P.id],
      baue: () => {
        const z = zitatVon(lage, P, 3);
        return { titel: [`„${z.text}“`], text: [z.von], bild: P.bild };
      },
    },
  ];
}

/** Z55 Aus den Kabinen: kleine Geschichte zu einem Wesenszug, aus der Saat. */
function z55(lage: Lage): Kandidat[] {
  const alle = summeJeSpieler(lage, true);
  if (!alle.length) return [];
  const e = alle[streu(`${lage.saison.saveId}:Z55:${lage.nr}`) % alle.length]!;
  const P = e.spieler;
  const K = klub(lage, e.klubId);
  const zug = oeffentlicheWesenszuege(P).find((t) => KABINE[t]);
  const vorlage = zug ? KABINE[zug]! : lage.w("Z55", KABINE_OHNE);
  const teile = vorlage.split("%");
  const text: Text = teile.flatMap((t, i) => (i ? [...P.n, t] : [t])).filter((s) => s !== "");
  return [
    {
      z: "Z55",
      rubrik: "Aus den Kabinen",
      plaetze: ["G", "E"],
      punkte: 24,
      klubs: [K.id],
      spieler: [P.id],
      baue: () => ({ titel: lage.w("Z55t", [satz`Aus der Kabine ${K.bei}.`, satz`Man hört so einiges ${K.bei}.`, satz`Hinter den Türen ${K.bei}.`, satz`Neues aus der Kabine ${K.bei}.`]), text: [text], bild: P.bild }),
    },
  ];
}

export function sportKandidaten(lage: Lage, andereTabelle: Rangzeile[]): Kandidat[] {
  return z01(lage, andereTabelle).concat([z02, z03, z04, serien, z08, z09, z11, z12, z14, z23, z28, z55].flatMap((f) => f(lage)));
}
