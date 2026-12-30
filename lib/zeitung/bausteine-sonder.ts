/**
 * TEIL 2 (23.12.): die Sonderausgaben zur Halbzeit und zum Saisonende und die Bausteine, die dafuer fehlten (Konzept
 * docs/design/ereignis-katalog-21-12.md Abschnitt 9). Alles aus gebuchten Zahlen; nichts wird gespeichert oder gebucht
 * (die Moral aus L24 „Team der Halbserie“ bleibt deshalb weg). Keine Kassen, keine Scouting-Werte.
 */
import { ligaAnsehenZahlen, LIGA_ANSEHEN, LIGA_ANSEHEN_TEIL } from "@/lib/liga/liga-ansehen";
import { linienKaufgrund } from "@/lib/ai/klub-philosophie";
import { ABSCHIED_TEIL, ansageBekannt, klubHeute } from "@/lib/alter/abschiedssaison-kern";
import { karriereBuchVon } from "@/lib/alter/karriere-ende";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { baueAchievements } from "@/lib/awards/awards-historie";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { weltKlub, weltKontinente, weltTabelle } from "@/lib/schatten/schatten-anzeige";
import { aufAbErgebnis, playoffErgebnisFuer } from "@/lib/season/auf-abstieg";
import { klub, sortiert, verlauf, zeile, type Kandidat, type Lage } from "@/lib/zeitung/baustein";
import { einordneSpieler } from "@/lib/zeitung/einordnung";
import { rueckkehrSatz } from "@/lib/zeitung/spieler-saetze";
import { tabelle, type Spieler, type Wechsel } from "@/lib/zeitung/lage";
import { klubSatz, komma, mitPunkten, punkte, reihe, satz, spieltagen, streu, zahl, zahlwort, Zahlwort } from "@/lib/zeitung/sprache";
import type { ListenZeile, Text } from "@/lib/zeitung/typen";

/* ---------- Helfer ---------- */

/** PP je Spieler aus den Spieltagen `von` bis `bis`. */
function ppJeSpieler(lage: Lage, von: number, bis: number): Array<{ spieler: Spieler; klubId: string; pp: number; tage: number }> {
  const aus = new Map<string, { spieler: Spieler; klubId: string; pp: number; tage: Set<number> }>();
  for (const tag of lage.saison.tage) {
    if (tag.nr < von || tag.nr > bis) continue;
    for (const a of tag.auftritte) {
      const spieler = lage.saison.spieler(a.spielerId);
      if (!spieler) continue;
      const e = aus.get(a.spielerId) ?? { spieler, klubId: a.klubId, pp: 0, tage: new Set<number>() };
      e.pp += a.pp;
      e.klubId = a.klubId;
      e.tage.add(tag.nr);
      aus.set(a.spielerId, e);
    }
  }
  return [...aus.values()].map((e) => ({ ...e, tage: e.tage.size })).sort((x, y) => y.pp - x.pp || x.spieler.name.localeCompare(y.spieler.name, "de"));
}

const ligaName = (lage: Lage) => (lage.saison.liga === 2 ? "Zweitliga-Meister" : "Meister");

/** Klub in unserer Welt oder im Ausland, anklickbar bzw. als Text. */
function klubText(lage: Lage, id: string | null): Text | null {
  if (!id) return null;
  const k = lage.saison.klubs.get(id) ?? lage.saison.andere.get(id);
  if (k) return k.nom;
  const fremd = weltKlub(id);
  return fremd ? [fremd.name] : null;
}

const beteiligt = (lage: Lage, w: Wechsel) => Boolean((w.zuId && lage.saison.klubs.has(w.zuId)) || (w.vonId && lage.saison.klubs.has(w.vonId)));

/** Die Wechsel eines Fensters: vor dem ersten Spieltag (Saisonstart) bzw. nach der Halbzeit. */
function fensterWechsel(lage: Lage, fenster: "start" | "mitte"): Wechsel[] {
  const halb = lage.saison.halbzeit;
  return lage.saison.wechsel.filter((w) => beteiligt(lage, w) && (fenster === "start" ? w.tag === 1 && lage.saison.nummer > 1 : w.tag === halb || w.tag === halb + 1));
}

/* ---------- Z16 Meister ---------- */

/** Weg des Klubs bis zu dieser Ausgabe: groesster Sieg und groesste Niederlage nach Tagespunkten, bei Gleichstand die juengere. */
function wegZahlen(lage: Lage, klubId: string): Array<{ marke: string; wert: Text }> {
  const spiele = verlauf(lage.saison, klubId, lage.nr);
  const deutlichste = (ausgang: "s" | "n") =>
    spiele
      .filter((d) => d.ausgang === ausgang)
      .sort((a, b) => Math.abs(b.eigen - b.gegner) - Math.abs(a.eigen - a.gegner) || b.nr - a.nr)[0];
  const zeileVon = (d: NonNullable<ReturnType<typeof deutlichste>>): Text => satz`${zahl(d.eigen)}:${zahl(d.gegner)} gegen ${klub(lage, d.gegnerId).akk} am ${d.nr}. Spieltag`;
  const sieg = deutlichste("s");
  const niederlage = deutlichste("n");
  return [
    ...(sieg ? [{ marke: "Höchster Sieg", wert: zeileVon(sieg) }] : []),
    { marke: "Bitterste Niederlage", wert: niederlage ? zeileVon(niederlage) : ["Keine. Die Kabine erwähnt das gelegentlich."] },
  ];
}

/** Rang nach jedem Spieltag: hoher Balken = weit oben. */
function rangLinie(lage: Lage, klubId: string) {
  return lage.saison.tage
    .filter((t) => t.nr <= lage.nr)
    .flatMap((t) => {
      const z = tabelle(lage.saison, lage.saison.klubs, t.nr).find((x) => x.klub.id === klubId);
      return z ? [{ marke: String(t.nr), wert: lage.saison.klubs.size + 1 - z.rang, schild: `${z.rang}.`, jetzt: z.rang === 1 }] : [];
    });
}

/** Zur Halbzeit der Halbzeitmeister, am Ende der Meister der eigenen Liga. */
function z16(lage: Lage): Kandidat[] {
  if (lage.art === "normal") return [];
  const [a, b] = lage.tabelle;
  if (!a || !b) return [];
  const M = a.klub;
  const Z = b.klub;
  const ende = lage.art === "saisonende";
  const oben = lage.saison.tage.filter((t) => t.nr <= lage.nr && tabelle(lage.saison, lage.saison.klubs, t.nr)[0]?.klub.id === M.id).length;
  const beste = ppJeSpieler(lage, 1, lage.nr).filter((e) => e.klubId === M.id);
  const star = beste[0];
  const drei = beste.slice(0, 3);
  return [
    {
      z: "Z16",
      rubrik: ende ? "Meister" : "Halbzeit",
      plaetze: ["A"],
      punkte: 200,
      klubs: [M.id, Z.id],
      spieler: drei.map((e) => e.spieler.id),
      baue: () => {
        const titel = ende
          ? lage.w("Z16m", [
              satz`${M.Nom} ${M.v("ist", "sind")} ${ligaName(lage)}.`,
              satz`Der Titel geht an ${M.akk}.`,
              satz`${M.Nom} ${M.v("holt", "holen")} den Titel.`,
              satz`Es ist vorbei: ${M.nom} ${M.v("ist", "sind")} ${ligaName(lage)}.`,
            ])
          : lage.w("Z16h", [
              satz`${M.Nom} ${M.v("ist", "sind")} Halbzeitmeister.`,
              satz`Zur Halbzeit ${M.v("führt", "führen")} ${M.nom}.`,
              satz`${M.Nom} ${M.v("geht", "gehen")} als Tabellenführer in die zweite Hälfte.`,
              satz`Halbzeit: ${M.nom} vorn.`,
            ]);
        const vorsprung = a.punkte - b.punkte;
        const unter =
          vorsprung === 0
            ? satz`Punktgleich mit ${Z.dat}, die Feinwertung entscheidet.`
            : satz`${vorsprung === 1 ? "Ein Punkt" : `${Zahlwort(vorsprung)} Punkte`} Vorsprung auf ${Z.akk}.`;
        const tageSatz = satz`${M.Nom} ${M.v("stand", "standen")} nach ${oben === lage.nr ? "jedem Spieltag" : `${oben === 1 ? "einem" : zahlwort(oben)} von ${spieltagen(lage.nr)}`} oben.`;
        const pointe = ende
          ? lage.w("Z16pm", [
              "Die Feier dauert bis zum Saisonwechsel. Die Liga bittet darum, die Arena danach wieder abzugeben.",
              "Der Vorstand spricht bereits von einer Dynastie. Die Kabine spricht vom Buffet.",
              "Die anderen Klubs gratulieren höflich und schauen nach Verstärkung.",
              "Gezählt wird am Ende, und diesmal hat es gereicht.",
            ])
          : lage.w("Z16ph", [
              "Die zweite Hälfte hat noch niemand gespielt. Daran erinnert jetzt jeder, der hinten liegt.",
              "Der Klub bittet darum, das Wort Meisterschaft noch nicht zu benutzen. Die Fans benutzen es schon.",
              "Halbzeitmeister bekommen keinen Pokal. Sie bekommen Druck.",
              "Die Verfolger rechnen nach, ob das noch geht. Es geht.",
            ]);
        return {
          titel,
          unter,
          text: [tageSatz, satz`${pointe}`],
          bild: star?.spieler.bild ?? M.bild,
          liste: { zeilen: drei.map((e): ListenZeile => ({ name: e.spieler.n, zusatz: [], wert: zahl(e.pp) })), fuss: "" },
          zahlen: wegZahlen(lage, M.id),
          funke: rangLinie(lage, M.id),
        };
      },
    },
  ];
}

/* ---------- Z15 Team der Halbserie ---------- */

function z15(lage: Lage): Kandidat[] {
  if (lage.art === "normal") return [];
  const ende = lage.art === "saisonende";
  const von = ende ? lage.saison.halbzeit + 1 : 1;
  const beste = ppJeSpieler(lage, von, lage.nr).slice(0, 6);
  if (beste.length < 6) return [];
  const erster = beste[0]!;
  return [
    {
      z: "Z15",
      rubrik: ende ? "Team der Rückrunde" : "Team der Halbserie",
      plaetze: ["C"],
      punkte: 180,
      klubs: [...new Set(beste.map((e) => e.klubId))].slice(0, 2),
      spieler: [erster.spieler.id],
      baue: () => ({
        titel: lage.w("Z15t", [
          satz`Die besten sechs der ${ende ? "Rückrunde" : "Hinrunde"}.`,
          satz`${erster.spieler.n} führt das Team ${ende ? "der Rückrunde" : "der Halbserie"} an.`,
          satz`Das Team ${ende ? "der Rückrunde" : "der Halbserie"} steht fest.`,
          satz`Sechs Namen, die man sich merken kann.`,
        ]),
        text: [],
        liste: {
          zeilen: beste.map((e): ListenZeile => ({ name: e.spieler.n, zusatz: klub(lage, e.klubId).n, wert: zahl(e.pp) })),
          fuss: `Nach PP aus den Spieltagen ${von} bis ${lage.nr}.`,
        },
      }),
    },
  ];
}

/* ---------- Z33 Fenster-Bilanz und Z30 Transfer ---------- */

function z33(lage: Lage): Kandidat[] {
  const halb = lage.saison.halbzeit;
  const start = lage.nr === 1 && lage.saison.nummer > 1;
  const mitte = lage.nr === halb || lage.nr === halb + 1;
  if (!start && !mitte) return [];
  const w = fensterWechsel(lage, start ? "start" : "mitte");
  if (!w.length) return [];
  // Ein Verkauf an den Markt und der Kauf desselben Spielers im selben Fenster sind zusammen ein Wechsel von Klub zu Klub.
  const abgaben = w.filter((x) => x.vonId && lage.saison.klubs.has(x.vonId));
  const zugaenge = w.filter((x) => x.zuId && lage.saison.klubs.has(x.zuId));
  const direkt = zugaenge.filter((x) => vorigerKlub(lage, x, w) != null).length;
  const fremd = (id: string | null) => Boolean(id && weltKlub(id));
  const raus = abgaben.filter((x) => fremd(x.zuId)).length;
  const rein = zugaenge.filter((x) => fremd(x.vonId)).length;
  const jeKlub = new Map<string, number>();
  for (const x of abgaben) jeKlub.set(x.vonId!, (jeKlub.get(x.vonId!) ?? 0) + 1);
  for (const x of zugaenge) jeKlub.set(x.zuId!, (jeKlub.get(x.zuId!) ?? 0) + 1);
  const meiste = [...jeKlub.entries()].sort((a, b) => b[1] - a[1])[0];
  return [
    {
      z: "Z33",
      rubrik: start ? "Das Fenster zum Saisonstart" : lage.nr === halb ? "Das Fenster zur Halbzeit" : "Fenster-Bilanz",
      plaetze: ["F"],
      punkte: lage.art === "halbzeit" ? 190 : 52,
      klubs: meiste ? [meiste[0]] : [],
      spieler: [],
      baue: () => {
        const neue = zugaenge.length === 1 ? "Ein Neuzugang" : `${Zahlwort(zugaenge.length)} Neuzugänge`;
        const weg = abgaben.length === 1 ? "ein Abgang" : `${zahlwort(abgaben.length)} Abgänge`;
        // Nach dem Doppelpunkt bleibt „Ein“ klein, das Hauptwort gross.
        const mitten = neue.replace(/^E/, "e");
        const titel = lage.w("Z33t", [
          satz`${neue}, ${weg}.`,
          satz`Die Liga hat gepackt: ${mitten}, ${weg}.`,
          satz`Umzugskartons: ${mitten}, ${weg}.`,
          satz`Kommen und Gehen: ${mitten}, ${weg}.`,
        ]);
        const zeilen: ListenZeile[] = [
          { name: ["Neu verpflichtet"], zusatz: [], wert: String(zugaenge.length) },
          { name: ["Abgegeben"], zusatz: [], wert: String(abgaben.length) },
          ...(direkt ? [{ name: ["Davon von Klub zu Klub"], zusatz: [], wert: String(direkt) }] : []),
          ...(raus ? [{ name: ["Ins Ausland gegangen"], zusatz: [], wert: String(raus) }] : []),
          ...(rein ? [{ name: ["Aus dem Ausland gekommen"], zusatz: [], wert: String(rein) }] : []),
        ];
        const text = meiste ? [satz`Am meisten los war ${klub(lage, meiste[0]).bei}: ${meiste[1] === 1 ? "ein Zu- oder Abgang" : `${zahlwort(meiste[1])} Zu- und Abgänge`}.`] : [];
        return { titel, text, liste: { zeilen, fuss: lage.saison.liga ? `Gezählt ist Liga ${lage.saison.liga}.` : "Gezählt sind alle Klubs." } };
      },
    },
  ];
}

/** Woher ein Neuzugang kam: direkt laut Buchung, sonst der Klub, der ihn im selben Fenster abgegeben hat. */
function vorigerKlub(lage: Lage, w: Wechsel, fenster: readonly Wechsel[]): string | null {
  if (w.vonId) return w.vonId;
  return fenster.find((x) => x.spielerId === w.spielerId && x.vonId && x.vonId !== w.zuId && !x.zuId)?.vonId ?? null;
}

/** Z30 der teuerste vollzogene Wechsel im Fenster. */
function z30(lage: Lage): Kandidat[] {
  const halb = lage.saison.halbzeit;
  const fenster = lage.nr === 1 && lage.saison.nummer > 1 ? "start" : lage.nr === halb || lage.nr === halb + 1 ? "mitte" : null;
  if (!fenster) return [];
  const alle = fensterWechsel(lage, fenster);
  const beste = alle
    .filter((w) => w.zuId && lage.saison.klubs.has(w.zuId) && lage.saison.spieler(w.spielerId))
    .sort((a, b) => b.abloese - a.abloese)
    .slice(0, 2);
  return beste.map((w, i): Kandidat => {
    const P = lage.saison.spieler(w.spielerId)!;
    const Z = klub(lage, w.zuId!);
    const vonId = vorigerKlub(lage, w, alle);
    const vonText = klubText(lage, vonId);
    return {
      z: "Z30",
      rubrik: "Transfer",
      plaetze: ["C"],
      punkte: (lage.art === "halbzeit" ? 170 : 56) - i * 12,
      klubs: [Z.id, ...(vonId && lage.saison.klubs.has(vonId) ? [vonId] : [])],
      spieler: [P.id],
      baue: () => {
        const titel = lage.w("Z30t", [
          satz`${Z.Nom} ${Z.v("holt", "holen")} ${P.n}.`,
          satz`${P.n} wechselt zu ${Z.dat}.`,
          satz`Neu ${Z.bei}: ${P.n}.`,
          satz`${Z.Nom} ${Z.v("greift", "greifen")} bei ${P.n} zu.`,
        ]);
        const vonKlub = vonId ? (lage.saison.klubs.get(vonId) ?? lage.saison.andere.get(vonId)) : null;
        const herkunft = vonText ? satz`${P.ErOderName} kommt von ${vonKlub ? vonKlub.dat : vonText}.` : satz`${P.ErOderName} war zuletzt ohne Klub.`;
        const preis = w.abloese > 0 ? satz` Der Preis: ${zahl(w.abloese)} C.` : satz``;
        const pointe = lage.w("Z30p", [
          "Der Spind ist schon beschriftet.",
          vonText ? "Der alte Klub wünscht alles Gute, mit zusammengebissenen Zähnen." : "Die Vorfreude ist auf beiden Seiten groß, sagt jedenfalls der Klub.",
          "Die neuen Kollegen haben vorsorglich ihre Plätze verteidigt.",
          "Jetzt muss es nur noch klappen.",
        ]);
        // KLUB_PHILOSOPHIE: der Kaufgrund, aber nur, wenn er heute stimmt.
        const linie = linienKaufgrund(lage.saison.gameState, Z.id, P.id);
        const grund = linie ? satz` ${Z.Nom} ${Z.v("setzt", "setzen")} auf ${linie.achse}, und dort gehört ${P.erOderName} beim Klub sofort zu den besten drei.` : satz``;
        return { titel, text: [satz`${herkunft}${preis}${grund} ${pointe}`], bild: P.bild };
      },
    };
  });
}

/* ---------- Z34 auslaufende Vertraege (Laufzeiten sind oeffentlich; nur die Zahl) ---------- */
// Z35 „Klub in Geldnot“ fehlt absichtlich: Kredite fremder Klubs sind im Spiel verdeckt (Koordinator 23.12.).

function z34(lage: Lage): Kandidat[] {
  if (lage.nr < lage.saison.halbzeit || lage.art === "saisonende") return [];
  const je = new Map<string, number>();
  for (const r of lage.saison.gameState.rosters) if (lage.saison.klubs.has(r.teamId) && (r.contractLength ?? 9) <= 1) je.set(r.teamId, (je.get(r.teamId) ?? 0) + 1);
  const reihenfolge = [...je.entries()].sort((a, b) => b[1] - a[1]);
  const top = reihenfolge[0];
  if (!top || top[1] < 3) return [];
  const gleichviel = reihenfolge.filter((e) => e[1] === top[1]);
  const [id, n] = gleichviel[streu(`${lage.saison.saveId}:Z34:${lage.nr}`) % gleichviel.length]!;
  const K = klub(lage, id);
  return [
    {
      z: "Z34",
      rubrik: "Verträge laufen aus",
      plaetze: ["D"],
      punkte: lage.art === "halbzeit" ? 90 : 33,
      klubs: [id],
      spieler: [],
      baue: () => ({
        titel: lage.w("Z34t", [
          satz`${K.Bei} laufen ${zahlwort(n)} Verträge aus.`,
          satz`${Zahlwort(n)} Verträge ${K.bei} enden mit der Saison.`,
          satz`${K.Nom} ${K.v("hat", "haben")} ${zahlwort(n)} offene Verträge.`,
          satz`Im Büro ${K.bei} stapelt sich Papier.`,
        ]),
        text: [
          satz`Für ${zahlwort(n)} Leute ${K.bei} ist es das letzte Vertragsjahr. ${lage.w("Z34p", [
            "Die anderen Klubs haben sich den Termin notiert.",
            "In der Kabine wird viel telefoniert.",
            "Der Vorstand nennt das eine Gelegenheit zum Gestalten.",
            "Wer bleiben will, sollte jetzt freundlich sein.",
          ])}`,
        ],
      }),
    },
  ];
}

/* ---------- Z36 Zuschauer, Z40 Fans ---------- */

function z36(lage: Lage): Kandidat[] {
  const alle = lage.saison.tage.filter((t) => t.nr <= lage.nr).flatMap((t) => t.zuschauer.map((z) => ({ ...z, nr: t.nr })));
  if (!alle.length) return [];
  const heute = lage.tag.zuschauer;
  const saisonende = lage.art === "saisonende";
  const bester = (saisonende ? alle : heute.map((z) => ({ ...z, nr: lage.nr }))).slice().sort((a, b) => b.personen - a.personen)[0];
  if (!bester) return [];
  const frueher = alle.filter((z) => z.nr < lage.nr);
  const rekord = !saisonende && lage.nr >= 3 && frueher.length > 0 && bester.personen > Math.max(...frueher.map((z) => z.personen));
  const voll = heute.filter((z) => z.ausverkauft).length;
  if (!saisonende && !rekord && !voll) return [];
  const K = klub(lage, bester.klubId);
  const anzahl = zahl(bester.personen, 0);
  return [
    {
      z: "Z36",
      beiwerk: !saisonende && !rekord,
      rubrik: "Zuschauer",
      plaetze: ["C", "G"],
      punkte: saisonende ? 130 : rekord ? 46 : 30,
      klubs: [K.id],
      spieler: [],
      baue: (platz) => {
        const titel = saisonende
          ? lage.w("Z36s", [
              satz`Die vollste Halle der Saison stand ${K.bei}.`,
              satz`Zuschauerrekord der Saison: ${K.nom}.`,
              satz`${anzahl} Menschen ${K.bei}, mehr ging nirgends.`,
              satz`${K.Nom} ${K.v("hatte", "hatten")} das größte Publikum.`,
            ])
          : rekord
            ? lage.w("Z36r", [
                satz`Zuschauerrekord ${K.bei}.`,
                satz`So voll war es in dieser Saison noch nie: ${K.nom}.`,
                satz`${K.Nom} ${K.v("füllt", "füllen")} die Ränge wie noch nie.`,
                satz`Neuer Höchststand ${K.bei}.`,
              ])
            : lage.w("Z36v", [
                satz`Ausverkauft ${K.bei}.`,
                satz`Kein Platz mehr ${K.bei}.`,
                satz`${K.Nom} ${K.v("meldet", "melden")} ein volles Haus.`,
                satz`Volle Ränge ${K.bei}.`,
              ]);
        const zahlSatz = saisonende
          ? satz`${anzahl} Zuschauer kamen am ${bester.nr}. Spieltag.`
          : satz`${anzahl} Zuschauer kamen am ${lage.nr}. Spieltag.${voll > 1 ? ` Ausverkauft meldeten ${zahlwort(voll)} Klubs der Liga.` : ""}`;
        const pointe = lage.w("Z36p", [
          "Die Wurststände haben den Abend als Erfolg gewertet.",
          "Der Kassenwart ist zufrieden, das passiert selten.",
          "Die Warteschlange vor den Toiletten war ebenfalls rekordverdächtig.",
          "Die Nachbarn hätten gern weniger davon.",
        ]);
        return { titel, text: [satz`${zahlSatz} ${pointe}`], ...(platz === "C" ? { bild: K.bild } : {}) };
      },
    },
  ];
}

/** Z40 wer in dieser Saison Fans gewonnen und verloren hat. */
function z40(lage: Lage): Kandidat[] {
  if (lage.nr < Math.max(3, lage.saison.halbzeit)) return [];
  const arena = lage.saison.gameState.seasonState.arena ?? {};
  const liste = [...lage.saison.klubs.values()].flatMap((k) => {
    const v = arena[k.id]?.fanVerlauf ?? [];
    const jetzt = v[Math.min(lage.nr, v.length - 1)];
    return v.length > 1 && v[0]! > 0 && jetzt != null ? [{ k, diff: Math.round(((jetzt - v[0]!) / v[0]!) * 100) }] : [];
  });
  if (liste.length < 6) return [];
  liste.sort((a, b) => b.diff - a.diff);
  const zeilen = [...liste.slice(0, 3), ...liste.slice(-2)];
  if (zeilen[0]!.diff <= 0 && zeilen[zeilen.length - 1]!.diff >= 0) return [];
  return [
    {
      z: "Z40",
      rubrik: "Stimmung der Liga",
      plaetze: ["F"],
      punkte: 34,
      klubs: [],
      spieler: [],
      baue: () => ({
        titel: lage.w("Z40t", [satz`Wer Fans gewinnt und wer sie verliert.`, satz`Die Fankurven rechnen ab.`, satz`Zulauf und Abwanderung.`, satz`Wohin die Fans gehen.`]),
        text: [],
        liste: {
          zeilen: zeilen.map((e): ListenZeile => ({ name: e.k.n, zusatz: [], wert: `${e.diff > 0 ? "+" : e.diff < 0 ? "−" : "±"}${Math.abs(e.diff)} %` })),
          fuss: "Fanbasis seit Saisonbeginn.",
        },
      }),
    },
  ];
}

/* ---------- Z05, Z10, Z17, Z22 Sport und Menschen ---------- */

/** Z05 Kantersieg: beide Disziplinen gewonnen, deutlich. */
function z05(lage: Lage): Kandidat[] {
  const faelle = lage.tag.paarungen
    .map((p) => ({ p, e: sortiert(p), abstand: Math.abs(p.duelle.reduce((s, d) => s + d.a - d.b, 0)) }))
    .filter((x) => !x.e.gleich && x.e.pl === 0 && x.p.duelle.length > 1)
    .sort((a, b) => b.abstand - a.abstand);
  const f = faelle[0];
  if (!f || f.abstand <= 0) return [];
  const W = klub(lage, f.e.w);
  const L = klub(lage, f.e.l);
  return [
    {
      z: "Z05",
      rubrik: "Kantersieg",
      plaetze: ["C", "G"],
      punkte: 38,
      klubs: [W.id, L.id],
      spieler: [],
      baue: (platz) => ({
        titel: lage.w("Z05t", [
          satz`${W.Nom} ${W.v("lässt", "lassen")} ${L.dat} keine Chance.`,
          satz`Deutlicher Sieg für ${W.akk}.`,
          satz`${L.Nom} ${L.v("geht", "gehen")} gegen ${W.akk} unter.`,
          satz`${zahl(f.e.pw)}:0 für ${W.akk}.`,
        ]),
        text: [
          satz`${W.Nom} ${W.v("gewinnt", "gewinnen")} beide Disziplinen gegen ${L.akk}. ${lage.w("Z05p", [
            "Die Verlierer haben die Heimreise angetreten, ohne zu reden.",
            "Der Trainer der Verlierer sucht noch nach dem guten Teil.",
            "Der Platzwart hätte früher schließen können.",
            "Mehr war nicht zu holen, und das auch nicht.",
          ])}`,
        ],
        ...(platz === "C" ? { bild: W.bild } : {}),
      }),
    },
  ];
}

/** Z10 Rekord: neue Bestmarke der Saison (PP eines Spielers an einem Spieltag). Am Ende: die meisten PP der Saison. */
function z10(lage: Lage): Kandidat[] {
  if (lage.art === "saisonende") {
    const e = ppJeSpieler(lage, 1, lage.nr)[0];
    if (!e) return [];
    const P = e.spieler;
    const K = klub(lage, e.klubId);
    return [
      {
        z: "Z10",
        rubrik: "Rekord der Saison",
        plaetze: ["C"],
        punkte: 140,
        klubs: [K.id],
        spieler: [P.id],
        baue: () => ({
          titel: lage.w("Z10s", [
            satz`${P.n} beendet die Saison mit den meisten PP.`,
            satz`Niemand sammelte mehr PP als ${P.n}.`,
            satz`Die PP-Krone der Saison geht an ${P.n}.`,
            satz`${P.n} führt die Rangliste bis zuletzt an.`,
          ]),
          text: [
            satz`${zahl(e.pp)} PP aus ${e.tage === 1 ? "einem Einsatztag" : `${zahlwort(e.tage)} Einsatztagen`} für ${K.akk}. ${lage.w("Z10ps", [
              "Der Vorstand lässt prüfen, ob man das zweimal aufstellen darf.",
              "Die Konkurrenz hat bereits höflich nach dem Preis gefragt.",
              "Eine Büste ist nicht geplant. Die Kabine plant trotzdem eine.",
              "Die Liga gratuliert und meint es auch so.",
            ])}`,
          ],
          bild: P.bild,
        }),
      },
    ];
  }
  if (lage.nr < 4) return [];
  const jeTag = (nr: number) => ppJeSpieler(lage, nr, nr)[0];
  const heute = jeTag(lage.nr);
  if (!heute || heute.pp <= 0) return [];
  const bisher = Math.max(0, ...lage.saison.tage.filter((t) => t.nr < lage.nr).map((t) => jeTag(t.nr)?.pp ?? 0));
  if (heute.pp <= bisher) return [];
  const P = heute.spieler;
  const K = klub(lage, heute.klubId);
  return [
    {
      z: "Z10",
      rubrik: "Rekord",
      plaetze: ["A", "C"],
      punkte: 57,
      klubs: [K.id],
      spieler: [P.id],
      baue: () => ({
        titel: lage.w("Z10t", [
          satz`Neuer Saisonrekord durch ${P.n}.`,
          satz`${P.n} stellt eine neue Bestmarke auf.`,
          satz`So viele PP holte in dieser Saison noch niemand: ${P.n}.`,
          satz`${P.n} schreibt die Tafel neu.`,
        ]),
        text: [
          satz`${marke(heute.pp, bisher)} ${lage.w("Z10p", [
            "Die Statistiker haben den Kalender herausgeholt.",
            "Das Zeugnis wird sehr gut ausfallen.",
            "In der Kabine gab es dafür Applaus und eine leere Flasche.",
          ])}`,
        ],
        bild: P.bild,
      }),
    },
  ];
}

/** Neue und alte Bestmarke. Gerundet gleich: zwei Nachkommastellen; auch dann gleich: ohne die alte Marke. */
export function marke(neu: number, alt: number): string {
  const [n, a] = zahl(neu) === zahl(alt) ? [komma(neu, 2), komma(alt, 2)] : [zahl(neu), zahl(alt)];
  return n === a ? `${n} PP an einem Spieltag, so viele wie noch nie in dieser Saison.` : `${n} PP an einem Spieltag, die alte Marke lag bei ${a}.`;
}

/** Z17 wer die meisten Siege in den grossen Disziplinen (drei Punkte) geholt hat. */
function z17(lage: Lage): Kandidat[] {
  if (lage.nr < 5) return [];
  const je = new Map<string, number>();
  for (const tag of lage.saison.tage) {
    if (tag.nr > lage.nr) continue;
    for (const p of tag.paarungen)
      for (const d of p.duelle) {
        if (d.punkteA === 3) je.set(p.a, (je.get(p.a) ?? 0) + 1);
        if (d.punkteB === 3) je.set(p.b, (je.get(p.b) ?? 0) + 1);
      }
  }
  const reihenfolge = [...je.entries()].sort((a, b) => b[1] - a[1]);
  const top = reihenfolge[0];
  if (!top || top[1] < 3 || reihenfolge[1]?.[1] === top[1]) return [];
  const K = klub(lage, top[0]);
  return [
    {
      z: "Z17",
      rubrik: "Drei-Punkte-Jäger",
      plaetze: ["G"],
      punkte: 28,
      klubs: [K.id],
      spieler: [],
      baue: () => ({
        titel: lage.w("Z17t", [satz`${K.Nom} ${K.v("sammelt", "sammeln")} Dreier.`, satz`Die großen Disziplinen liegen ${K.dat}.`, satz`Drei Punkte sind ${K.bei} Gewohnheit.`, satz`${K.Nom} ${K.v("mag", "mögen")} es groß.`]),
        text: [satz`${Zahlwort(top[1])} Siege in den großen Disziplinen, jeder drei Punkte wert. Mehr hat keiner.`],
      }),
    },
  ];
}

/** Z22 Comeback: erster Einsatz nach einer Verletzungspause. */
function z22(lage: Lage): Kandidat[] {
  const dabei = new Set(lage.tag.auftritte.map((a) => a.spielerId));
  const faelle = lage.saison.tage
    .filter((t) => t.nr < lage.nr - 1)
    .flatMap((t) => t.verletzte.map((v) => ({ ...v, nr: t.nr })))
    .filter((v) => dabei.has(v.spielerId) && lage.saison.tage.every((t) => t.nr <= v.nr || t.nr >= lage.nr || !t.auftritte.some((a) => a.spielerId === v.spielerId)))
    .filter((v) => lage.nr - v.nr > 3) // mindestens drei verpasste Spieltage
    .sort((a, b) => a.nr - b.nr);
  const v = faelle[0];
  const P = v ? lage.saison.spieler(v.spielerId) : null;
  if (!v || !P) return [];
  const K = klub(lage, v.klubId);
  const pause = lage.nr - v.nr - 1;
  const e = einordneSpieler(lage.saison, v.spielerId, v.nr);
  return [
    {
      z: "Z22",
      beiwerk: e?.rolle !== "leistungstraeger",
      rubrik: "Comeback",
      plaetze: ["C", "G"],
      punkte: 40,
      klubs: [K.id],
      spieler: [P.id],
      baue: (platz) => ({
        titel: lage.w("Z22t", [satz`${P.n} ist zurück.`, satz`Wieder dabei: ${P.n}.`, satz`${K.Nom} ${K.v("begrüßt", "begrüßen")} ${P.n} zurück.`, satz`Die Pause ist vorbei für ${P.n}.`]),
        text: [satz`${P.n} stand nach ${zahlwort(pause)} Spieltagen Pause wieder ${K.bei} im Einsatz.`, ...(e ? [rueckkehrSatz(lage, P, e)] : [])].filter((t) => t.length),
        ...(platz === "C" ? { bild: P.bild } : {}),
      }),
    },
  ];
}

/* ---------- Z25 Abschied (Ansage, Saisonende), Z49 Meister der Welten ---------- */

/** Laufbahn eines Spielers aus dem Archiv plus der laufenden Saison: Einsaetze, Klubs, Auszeichnungen, Titel. */
function laufbahnSaetze(lage: Lage, spielerId: string, klubName: string): Text[] {
  const gs = lage.saison.gameState;
  const a = baueAchievements(gs, spielerId);
  const frueher = a.laufbahn.filter((l) => l.seasonId !== gs.season.id);
  const jetzt = lage.saison.tage.filter((t) => t.nr <= lage.nr).reduce((n, t) => n + t.auftritte.filter((x) => x.spielerId === spielerId).length, 0);
  const einsaetze = jetzt + frueher.reduce((n, l) => n + (l.einsaetze ?? 0), 0);
  const saisons = frueher.length + (jetzt ? 1 : 0);
  const klubs = [...new Set([...[...a.laufbahn].reverse().flatMap((l) => (l.teamName ? [l.teamName] : [])), klubName])];
  const einsatzSatz = einsaetze
    ? `${einsaetze === 1 ? "Ein Einsatz" : `${zahlwort(einsaetze)} Einsätze`} in ${saisons === 1 ? "einer Saison" : `${zahlwort(saisons)} Saisons`}`
    : "";
  // Mit Artikel und anklickbar, wo der Klub noch in der Liga ist ("für die Hell Raisers"); Archivnamen sonst schlicht.
  const mitArtikel = klubs.map((name): Text => {
    const k = [...lage.saison.klubs.values()].find((x) => x.name === name);
    return k ? klubSatz(k.id, k.name).akk : [name];
  });
  const aufzaehlung = mitArtikel.flatMap((t, i) => (i === 0 ? t : [i === mitArtikel.length - 1 ? " und " : ", ", ...t]));
  const { gold, silber, bronze } = a.gesamt;
  const awards = [gold ? `${gold}× Gold` : "", silber ? `${silber}× Silber` : "", bronze ? `${bronze}× Bronze` : ""].filter(Boolean);
  const titel = a.mitDemTeam.meister;
  const erfolge = [
    awards.length ? `Bei den Auszeichnungen stehen ${awards.join(", ")} zu Buche.` : "",
    titel ? `${titel === 1 ? "Einmal" : `${Zahlwort(titel)} Mal`} wurde dabei die Meisterschaft gefeiert.` : "",
  ].filter(Boolean);
  const erster = einsatzSatz ? [satz`${einsatzSatz[0]!.toUpperCase()}${einsatzSatz.slice(1)}, für ${aufzaehlung}.`] : [];
  return [...erster, ...erfolge.map((e): Text => [e])];
}

function z25(lage: Lage): Kandidat[] {
  if (lage.art !== "saisonende") return [];
  const buch = karriereBuchVon(lage.saison.gameState);
  const pp = new Map(ppJeSpieler(lage, 1, lage.nr).map((e) => [e.spieler.id, e]));
  // ABSCHIEDSSAISON: vor der Ausfuehrung nur, wer sich selbst oeffentlich erklaert hat.
  // Der Klub von heute: nach der Ansage kann gewechselt worden sein.
  const gehen = (buch?.entscheidungen ?? [])
    .filter((e) => e.ende && ansageBekannt(lage.saison.gameState, e))
    .map((e) => ({ ...e, teamId: klubHeute(lage.saison.gameState, e) }))
    .filter((e) => e.teamId && lage.saison.klubs.has(e.teamId))
    .sort((a, b) => (pp.get(b.playerId)?.pp ?? 0) - (pp.get(a.playerId)?.pp ?? 0));
  const e = gehen[0];
  const P = e ? lage.saison.spieler(e.playerId) : null;
  if (!e || !P) return [];
  const K = klub(lage, e.teamId!);
  const andere = gehen.length - 1;
  return [
    {
      z: "Z25",
      rubrik: "Abschied",
      plaetze: ["C"],
      punkte: 160,
      klubs: [K.id],
      spieler: [P.id],
      baue: () => ({
        titel: lage.w("Z25t", [satz`Karriereende für ${P.n}.`, satz`Abschied: ${P.n} beendet die Karriere.`, satz`${K.Nom} ${K.v("verabschiedet", "verabschieden")} ${P.n}.`, satz`Für ${P.n} ist Schluss.`]),
        text: [
          laufbahnSaetze(lage, P.id, K.name).reduce<Text>((t, x) => satz`${t} ${x}`, e.verletzung ? satz`Eine schwere Verletzung beendet die Laufbahn: Mit ${e.alter} Jahren ist für ${P.n} Schluss.` : satz`Mit ${e.alter} Jahren ist für ${P.n} Schluss.`),
          ...(e.ansage === "still" ? [satz`Angekündigt hatte das niemand, ${P.n} geht ohne ein Wort.`] : []),
          ...(e.ansage === "oeffentlich" ? letzterHeimAbend(lage, P, K) : []),
          satz`${lage.w("Z25s", ["Die Liga sagt Danke.", "In der Kabine bleibt ein Platz frei.", "Die Kurve wird den Namen noch lange singen.", "So eine Laufbahn endet nicht leise."])}${andere > 0 ? ` In der Liga ${andere === 1 ? "verabschiedet sich außerdem eine weitere Person" : `verabschieden sich außerdem ${zahlwort(andere)} weitere`}.` : ""}`,
        ],
        bild: P.bild,
      }),
    },
  ];
}

/** Karriereende durch Verletzung: in der Ausgabe des Spieltags, an dem es passiert ist. Ernst und knapp. */
function z25Verletzung(lage: Lage): Kandidat[] {
  if (lage.art === "saisonende") return [];
  const e = (karriereBuchVon(lage.saison.gameState)?.entscheidungen ?? [])
    .filter((x) => x.verletzung?.spieltag === lage.nr)
    .map((x) => ({ ...x, teamId: klubHeute(lage.saison.gameState, x) }))
    .find((x) => x.teamId && lage.saison.klubs.has(x.teamId));
  const P = e ? lage.saison.spieler(e.playerId) : null;
  if (!e || !P) return [];
  const K = klub(lage, e.teamId!);
  const diagnose = e.verletzung!.diagnose;
  return [
    {
      z: "Z25",
      rubrik: "Abschied",
      plaetze: ["C", "G"],
      punkte: 190,
      klubs: [K.id],
      spieler: [P.id],
      baue: () => ({
        titel: satz`Karriere vorbei: ${P.n} kommt nicht zurück.`,
        text: [
          diagnose ? satz`${diagnose}: Für ${P.n} ist es mit ${e.alter} Jahren das Ende der Laufbahn.` : satz`Eine schwere Verletzung beendet mit ${e.alter} Jahren die Laufbahn von ${P.n}.`,
          satz`${K.Nom} ${K.v("behält", "behalten")} ${P.n} bis zum Saisonende im Kader.`,
        ],
        bild: P.bild,
      }),
    },
  ];
}

/** Applaus beim letzten Heimspiel der Saison (nur wer sich vorher erklaert hat, und nur mit gebuchten Zuschauern). */
function letzterHeimAbend(lage: Lage, P: Spieler, K: ReturnType<typeof klub>): Text[] {
  const gs = lage.saison.gameState;
  const heim = (gs.seasonState.arena?.[K.id]?.heimspiele ?? []).filter((h) => h.seasonId === gs.season.id).at(-1);
  const personen = heim ? Math.round((["steh", "sitz", "loge"] as const).reduce((s, a) => s + heim.plaetze[a] * heim.auslastung[a], 0)) : 0;
  if (!personen) return [];
  const menge = personen.toLocaleString("de-DE");
  return [
    lage.w("Z25h", [
      satz`Beim letzten Heimspiel standen ${menge} Menschen auf und klatschten für ${P.n}.`,
      satz`Das letzte Heimspiel wurde zum Abschied: ${menge} Menschen feierten ${P.n} im Stehen.`,
      satz`Minutenlang Applaus von ${menge} Menschen: So ging für ${P.n} das letzte Heimspiel zu Ende.`,
    ]),
  ];
}

/** Die Ansage selbst: in der Ausgabe des Spieltags, an dem jemand sein Karriereende oeffentlich macht. */
function z25Ansage(lage: Lage): Kandidat[] {
  if (lage.art === "saisonende" || !menschenTeilAktiv(lage.saison.gameState, ABSCHIED_TEIL)) return [];
  const buch = karriereBuchVon(lage.saison.gameState);
  const pp = new Map(ppJeSpieler(lage, 1, lage.nr).map((e) => [e.spieler.id, e]));
  const neu = (buch?.entscheidungen ?? [])
    .filter((e) => e.ende && e.ansage === "oeffentlich" && e.ansageAb === lage.nr)
    .map((e) => ({ ...e, teamId: klubHeute(lage.saison.gameState, e) }))
    .filter((e) => e.teamId && lage.saison.klubs.has(e.teamId))
    .sort((a, b) => (pp.get(b.playerId)?.pp ?? 0) - (pp.get(a.playerId)?.pp ?? 0) || a.playerId.localeCompare(b.playerId));
  const e = neu[0];
  const P = e ? lage.saison.spieler(e.playerId) : null;
  if (!e || !P) return [];
  const K = klub(lage, e.teamId!);
  const weitere = neu.slice(1).flatMap((x) => lage.saison.spieler(x.playerId) ?? []);
  // Wer verletzt ist, verspricht keine letzten grossen Auftritte.
  const verletzt = (lage.saison.gameState.seasonState.playerAvailabilityState ?? []).some(
    (v) => v.playerId === e.playerId && v.injuryStatus === "injured",
  );
  return [
    {
      z: "Z25",
      rubrik: "Abschied",
      plaetze: ["C", "G"],
      punkte: 120,
      klubs: [K.id],
      spieler: [P.id],
      baue: (platz) => ({
        titel: lage.w("Z25at", [
          satz`${P.n} kündigt das Karriereende an.`,
          satz`Die letzte Saison für ${P.n}.`,
          satz`${P.n} geht auf Abschiedstour.`,
          satz`Im Sommer ist für ${P.n} Schluss.`,
        ]),
        text: [
          lage.w("Z25a", [
            satz`${P.n} hat sich erklärt: Diese Saison ist die letzte. Die Kurve ${K.bei} antwortete mit langem Applaus.`,
            satz`Die Nachricht des Tages kommt ${K.bei} aus der Kabine: ${P.n} macht mit ${e.alter} Jahren die letzte Runde.`,
            ...(verletzt
              ? []
              : [
                satz`Mit ${e.alter} Jahren zieht ${P.n} einen Schlussstrich: Nach dieser Saison endet die Karriere. Bis dahin will ${P.n} für ${K.akk} noch alles geben.`,
                satz`Jetzt ist es offiziell: Am Saisonende beendet ${P.n} mit ${e.alter} Jahren die Karriere und will sich mit starken Auftritten verabschieden.`,
              ]),
          ]),
          ...(weitere.length ? [satz`Auch ${reihe(weitere.map((s) => s.n))} ${weitere.length === 1 ? "hat" : "haben"} das Karriereende angekündigt.`] : []),
        ],
        ...(platz === "C" ? { bild: P.bild } : {}),
      }),
    },
  ];
}

/** NACHFOLGER (Teil `nachfolger`): in der ersten Ausgabe der Saison stellt sich das groesste Erbe vor. */
function z25Erbe(lage: Lage): Kandidat[] {
  if (lage.art !== "normal" || lage.nr !== 1) return [];
  const gs = lage.saison.gameState;
  const saison = gs.seasonState.ehemalige;
  if (!saison) return [];
  const nummer = Number(gs.season.id.replace(/\D+/g, "")) || 1;
  const erbe = gs.players
    .filter((p) => p.nachfolge?.saison === nummer && saison[p.nachfolge.vorgaengerId]?.teamId)
    .sort((a, b) => (saison[b.nachfolge!.vorgaengerId]!.staerke ?? 0) - (saison[a.nachfolge!.vorgaengerId]!.staerke ?? 0) || a.id.localeCompare(b.id))[0];
  const P = erbe ? lage.saison.spieler(erbe.id) : null;
  const A = erbe ? lage.saison.spieler(erbe.nachfolge!.vorgaengerId) : null;
  if (!erbe || !P || !A) return [];
  return [
    {
      z: "Z25",
      rubrik: "Neues Gesicht",
      plaetze: ["C", "G"],
      punkte: 100,
      klubs: [],
      spieler: [P.id, A.id],
      baue: (platz) => ({
        titel: lage.w("Z25et", [satz`${P.n} tritt das Erbe an.`, satz`Ein großer Name kehrt zurück: ${P.n}.`, satz`Hier kommt ${P.n}.`]),
        text: [
          lage.w("Z25es", [
            satz`${A.n} hat die Schuhe an den Nagel gehängt, jetzt steht ${P.n} bereit: 18 Jahre jung, noch ohne Klub und mit einem Namen, der Erwartungen weckt.`,
            satz`Die Laufbahn von ${A.n} ist vorbei, die von ${P.n} beginnt. Mit 18 und ohne Klub muss sich der Nachwuchs den Ruhm erst verdienen.`,
          ]),
        ],
        ...(platz === "C" ? { bild: P.bild } : {}),
      }),
    },
  ];
}

function z49(lage: Lage): Kandidat[] {
  if (lage.art !== "saisonende") return [];
  const meister = weltKontinente(lage.saison.gameState).flatMap((k) => {
    const { zeilen, gewertet } = weltTabelle(lage.saison.gameState, k.id, 1);
    return gewertet && zeilen[0] ? [{ gebiet: k.name, name: zeilen[0].name }] : [];
  });
  if (!meister.length) return [];
  return [
    {
      z: "Z49",
      rubrik: "Meister der Welten",
      plaetze: ["E"],
      punkte: 110,
      klubs: [],
      spieler: [],
      baue: () => ({
        titel: lage.w("Z49t", [satz`Die Meister der Welten stehen fest.`, satz`Vier Gebiete, vier Meister.`, satz`Auch auswärts wurde gefeiert.`, satz`Meister gibt es nicht nur hier.`]),
        text: [],
        liste: {
          zeilen: meister.map((m): ListenZeile => ({ name: [m.name], zusatz: [], wert: m.gebiet })),
          fuss: "Erste Ligen der Auslandsgebiete.",
        },
      }),
    },
  ];
}

/* ---------- Z54, Z58, Z60 Rueckblick, Orakel, Korrektur ---------- */

/** Z54 der Vergleich zum Vorjahr, fuer die Klubs mit dem groessten Unterschied. */
function z54(lage: Lage): Kandidat[] {
  const gs = lage.saison.gameState;
  if (lage.saison.nummer < 2) return [];
  const vorjahr = (gs.seasonState.seasonSnapshots ?? []).find((s) => Number(s.seasonId.replace(/\D+/g, "")) === lage.saison.nummer - 1);
  if (!vorjahr) return [];
  const abstand = (z: Lage["tabelle"][number]) => {
    const rang = vorjahr.finalStandings?.find((f) => f.teamId === z.klub.id)?.rank;
    return rang ? Math.abs(rang - z.rang) : -1;
  };
  return [...lage.tabelle]
    .sort((a, b) => abstand(b) - abstand(a) || a.rang - b.rang)
    .slice(0, 2)
    .flatMap((z): Kandidat[] => {
      const alt = vorjahr.finalStandings?.find((f) => f.teamId === z.klub.id);
      if (!alt?.rank) return [];
      const K = z.klub;
      return [
        {
          z: "Z54",
          rubrik: "Vor einer Saison",
          plaetze: ["G"],
          punkte: 30,
          klubs: [K.id],
          spieler: [],
          baue: () => ({
            titel: lage.w("Z54t", [satz`Vor einer Saison stand ${K.nom} auf Rang ${alt.rank!}.`, satz`Damals Rang ${alt.rank!}, heute Rang ${z.rang}: ${K.nom}.`, satz`Zum Vergleich: ${K.nom} vor einem Jahr.`, satz`Ein Jahr später: ${K.nom}.`]),
            text: [satz`Jetzt ${K.v("steht", "stehen")} ${K.nom} auf Rang ${z.rang}${alt.rank! > z.rang ? ", also weiter oben" : alt.rank! < z.rang ? ", also weiter unten" : ", genau wie damals"}.`],
          }),
        },
      ];
    });
}

/**
 * Z58 Orakel zur Halbzeit: die Kapitaene tippen den Meister. Kein Wuerfel, alles aus gebuchten Zahlen; die Spitze ist der
 * Normaltipp. Den eigenen Klub tippt, wer unter den ersten drei steht und hoechstens sechs Punkte zurueckliegt. Wer gegen den
 * Zweiten verloren hat, aber nicht gegen den Ersten, tippt den Zweiten (sofern auch der hoechstens sechs Punkte zurueckliegt).
 */
function z58(lage: Lage): Kandidat[] {
  if (lage.art !== "halbzeit") return [];
  const gs = lage.saison.gameState;
  const kapitaene = (gs.teamCaptains ?? [])
    .filter((c) => c.seasonId === gs.season.id && zeile(lage, c.teamId))
    .sort((a, b) => zeile(lage, a.teamId)!.rang - zeile(lage, b.teamId)!.rang);
  const spitze = lage.tabelle[0];
  if (kapitaene.length < 3 || !spitze) return [];
  const inReichweite = (punkteDort: number) => punkteDort >= spitze.punkte - 6;
  const zweiter = lage.tabelle[1] && inReichweite(lage.tabelle[1].punkte) ? lage.tabelle[1] : null;
  const tipps = new Map<string, number>();
  let erzaehlt: { spielerId: string; klubId: string; tippId: string } | null = null;
  for (const c of kapitaene) {
    const eigen = zeile(lage, c.teamId)!;
    let wahl = spitze;
    if (eigen.rang <= 3 && inReichweite(eigen.punkte)) wahl = eigen;
    else if (zweiter) {
      const bezwinger = new Set(verlauf(lage.saison, c.teamId, lage.nr).filter((d) => d.ausgang === "n").map((d) => d.gegnerId));
      if (bezwinger.has(zweiter.klub.id) && !bezwinger.has(spitze.klub.id)) {
        wahl = zweiter;
        erzaehlt ??= { spielerId: c.playerId, klubId: c.teamId, tippId: zweiter.klub.id };
      }
    }
    tipps.set(wahl.klub.id, (tipps.get(wahl.klub.id) ?? 0) + 1);
  }
  const zeilen = [...tipps.entries()].sort((a, b) => b[1] - a[1] || zeile(lage, a[0])!.rang - zeile(lage, b[0])!.rang).slice(0, 4);
  return [
    {
      z: "Z58",
      rubrik: "Orakel",
      plaetze: ["G", "F"],
      punkte: 150,
      klubs: [],
      spieler: [],
      baue: () => {
        const P = erzaehlt ? lage.saison.spieler(erzaehlt.spielerId) : null;
        const extra = P && erzaehlt ? satz`${P.n} (${klub(lage, erzaehlt.klubId).n}) setzt auf ${klub(lage, erzaehlt.tippId).akk}. Aus eigener Erfahrung: Gegen die hat es schon einmal nicht gereicht.` : satz``;
        return {
          titel: lage.w("Z58t", [satz`Die Kapitäne tippen den Meister.`, satz`Wer wird Meister? Die Kapitäne legen sich fest.`, satz`Das Orakel der Kapitäne.`, satz`Prognose aus den Kabinen.`]),
          text: extra.length ? [extra] : [],
          liste: {
            zeilen: zeilen.map(([id, n]): ListenZeile => ({ name: klub(lage, id).n, zusatz: [], wert: n === 1 ? "eine Stimme" : `${n} Stimmen` })),
            fuss: `Befragt zur Halbzeit: ${zahlwort(kapitaene.length)} Kapitäne.`,
          },
        };
      },
    },
  ];
}

/** Z60 Korrektur: ein Geruecht aus der Hinrunde, das im Fenster nicht eingetreten ist. */
function z60(lage: Lage): Kandidat[] {
  // Neue Auswahl: eine zweite Fassung, damit der Satz nicht neben einem gleichlautenden steht.
  const anders = <T,>(fassungen: T[]) => (lage.saison.auswahlNeu ? lage.w("Z60s", fassungen) : fassungen[0]!);
  const halb = lage.saison.halbzeit;
  if (lage.nr <= halb || lage.nr > halb + 3) return [];
  const g = lage.vorher8.geruechte;
  // Neue Auswahl: jede Korrektur nur einmal in der Saison.
  const schon = new Set(
    lage.saison.auswahlNeu ? lage.vorher8.ausgaben.flatMap((a) => a.meldungen.filter((m) => m.z.startsWith("Z60")).map((m) => `${m.klubs[0]}|${m.spieler[0]}`)) : [],
  );
  const offen = g.flatMap((ausgabe, i) => {
    const vor = g.length - i; // so viele Ausgaben zurueck
    const tag = lage.nr - vor;
    if (tag > halb) return [];
    return ausgabe.filter((x) => lage.saison.spieler(x.spielerId)?.klubId !== x.klubId && lage.saison.klubs.has(x.klubId)).map((x) => ({ ...x, vor }));
  }).filter((x) => !schon.has(`${x.klubId}|${x.spielerId}`));
  if (!offen.length) return [];
  const x = offen[streu(`${lage.saison.saveId}:Z60`) % offen.length]!;
  const P = lage.saison.spieler(x.spielerId)!;
  const K = klub(lage, x.klubId);
  return [
    {
      z: "Z60",
      rubrik: "Korrektur",
      plaetze: ["D"],
      punkte: 46,
      klubs: [K.id],
      spieler: [P.id],
      baue: () => ({
        titel: satz`${K.Nom} ${K.v("hat", "haben")} ${P.n} nicht geholt.`,
        text: [
          satz`${x.vor === 1 ? "In der letzten Ausgabe" : `Vor ${zahlwort(x.vor)} Ausgaben`} stand hier, ${anders([satz`${K.nom} ${K.v("habe", "hätten")} ${P.n} auf dem Zettel.`, satz`${K.nom} ${K.v("sei", "seien")} an ${P.n} interessiert.`])} ${lage.w("Z60p", [
            "Der Zettel wurde inzwischen weggeworfen.",
            "Die Redaktion bedauert, die Konkurrenz weniger.",
            "Wir bleiben bei unserer Meinung, nur ohne Ergebnis.",
            "Interesse ist eben kein Vertrag.",
          ])}`,
        ],
      }),
    },
  ];
}

/** Endstand-Saetze fuer die Tabellen-Meldung am Saisonende: wer geht hoch, wer runter. */
/** Wer die Liga am Saisonende verlaesst (Liga 1: Absteiger, Liga 2: Aufsteiger); `offen` = die Playoffs sind noch nicht gespielt. */
function ligaWechsler(lage: Lage, tab: Lage["tabelle"], liga: 1 | 2): { wechsler: Lage["tabelle"]; offen: boolean } {
  const gs = lage.saison.gameState;
  const mitPlayoff = aufstiegPlayoffFuer(gs) === "neu";
  const duelle = mitPlayoff ? playoffErgebnisFuer(gs, gs.season.id) : null;
  const wechsler = tab.filter((z) => {
    const e = aufAbErgebnis({ liga, rank: z.rang, ligaGroesse: tab.length, teamId: z.klub.id, playoff: mitPlayoff ? (duelle ?? []) : null });
    return liga === 1 ? e.abstieg : e.aufstieg;
  });
  return { wechsler, offen: mitPlayoff && !duelle };
}

/** Schlussausgabe, Meldung aus der anderen Liga: Meister und wer die Liga wechselt. */
export function andereLigaAbschluss(lage: Lage, andere: Lage["tabelle"], liga: 1 | 2, kurz = false): { titel: Text; text: Text } | null {
  const [a, b] = andere;
  if (lage.art !== "saisonende" || !a || !b) return null;
  const M = a.klub;
  const { wechsler, offen } = ligaWechsler(lage, andere, liga);
  const namen = reihe(wechsler.map((z, i) => (i ? z.klub.nom : z.klub.Nom)));
  const bewegung = wechsler.length
    ? satz` ${namen} ${wechsler.length === 1 ? wechsler[0]!.klub.v("steigt", "steigen") : "steigen"} ${liga === 2 ? "auf" : "ab"}.`
    : satz``;
  const spitze =
    a.punkte === b.punkte
      ? satz`${M.Nom} ${M.v("gewinnt", "gewinnen")} punktgleich nach Feinwertung.`
      : kurz // direkt nach der Meisterzeile: den Namen nicht gleich wiederholen
        ? satz`Dahinter ${b.klub.v("folgt", "folgen")} ${b.klub.nom} mit ${mitPunkten(b.punkte)}, der Meister hat ${zahl(a.punkte)}.`
        : satz`${M.Nom} ${M.v("hat", "haben")} am Ende ${punkte(a.punkte)}, ${b.klub.nom} ${punkte(b.punkte)}.`;
  return {
    titel: satz`${M.Nom} ${M.v("ist", "sind")} Meister der Liga ${liga}.`,
    text: satz`${spitze}${bewegung}${offen ? " Die Playoffs entscheiden über den Rest." : ""}`,
  };
}

export function endstandSaetze(lage: Lage): { titel: Text; text: Text } | null {
  const liga = lage.saison.liga;
  if (lage.art !== "saisonende" || !liga) return null;
  const { wechsler, offen } = ligaWechsler(lage, lage.tabelle, liga === 2 ? 2 : 1);
  const [a, b] = lage.tabelle;
  if (!a || !b) return null;
  const titel: Text =
    wechsler.length > 0
      ? liga === 1
        ? satz`${reihe(wechsler.map((z, i) => (i ? z.klub.nom : z.klub.Nom)))} ${wechsler.length === 1 ? wechsler[0]!.klub.v("steigt", "steigen") : "steigen"} ab.`
        : satz`${reihe(wechsler.map((z, i) => (i ? z.klub.nom : z.klub.Nom)))} ${wechsler.length === 1 ? wechsler[0]!.klub.v("steigt", "steigen") : "steigen"} auf.`
      : satz`Der Endstand steht.`;
  const gleich = a.punkte === b.punkte;
  const spitze = gleich
    ? satz`${a.klub.Nom} ${a.klub.v("gewinnt", "gewinnen")} punktgleich nach Feinwertung.`
    : satz`${a.klub.Nom} ${a.klub.v("hat", "haben")} am Ende ${punkte(a.punkte)}, ${b.klub.nom} ${punkte(b.punkte)}.`;
  return { titel, text: satz`${spitze}${offen ? " Die Playoffs entscheiden über den Rest." : ""}` };
}

/* ---------- Z90 Unsere Ligen gegen das Ausland ---------- */

function z90(lage: Lage): Kandidat[] {
  const gs = lage.saison.gameState;
  if (lage.art !== "saisonende" || !menschenTeilAktiv(gs, LIGA_ANSEHEN_TEIL)) return [];
  const heute = ligaAnsehenZahlen(gs);
  const start = gs.seasonState.ligaAnsehen?.saisonId === gs.season.id ? gs.seasonState.ligaAnsehen : null;
  const zuvor = start ? ` Zum Saisonstart waren es ${start.beste}.` : "";
  return [
    {
      z: "Z90",
      rubrik: "Welt",
      plaetze: ["C", "E", "F"],
      punkte: 90,
      klubs: [],
      spieler: [],
      pflicht: true,
      baue: () => ({
        titel: ["Wir und das Ausland."],
        text: [
          satz`Von den ${LIGA_ANSEHEN.besteWelt} stärksten Spielern der Welt stehen ${heute.beste} bei unseren Klubs.${zuvor}`,
          satz`Spieler ab ${LIGA_ANSEHEN.teuerAb} Millionen Marktwert: ${heute.teuerUns} bei uns, ${heute.teuerAndere} im Rest der Welt.`,
        ],
      }),
    },
  ];
}

export function sonderKandidaten(lage: Lage): Kandidat[] {
  return [z05, z10, z15, z16, z17, z22, z25, z25Verletzung, z25Ansage, z25Erbe, z30, z33, z34, z36, z40, z49, z54, z58, z60, z90].flatMap((f) => f(lage));
}

