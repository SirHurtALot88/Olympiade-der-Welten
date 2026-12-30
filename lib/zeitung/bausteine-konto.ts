/**
 * ZAHLEN ÜBER SPIELER (30.12., Chris): Z91 „Das Preisschild“ (Ablöse gegen Player Points) und Z92 „Heiß und kalt“ (die letzten
 * vier Spieltage gegen die davor). Nur Öffentliches: PP und gezahlte Ablösen, **keine Gehälter und keine Marktwerte** (beides
 * ist bei Fremden vernebelt, eine Zeitung für alle darf es nicht verraten). Alles aus dem, was bis zum Spieltag der Ausgabe
 * gebucht ist, nie aus dem heutigen Kader.
 */
import { frisch, klub, type Kandidat, type Lage } from "@/lib/zeitung/baustein";
import type { Spieler } from "@/lib/zeitung/lage";
import { komma, satz, zahlwort, Zahlwort } from "@/lib/zeitung/sprache";
import type { ListenZeile, Text } from "@/lib/zeitung/typen";

/** An diesen Spieltagen erscheint die Rubrik; nicht jede Woche, sonst liest sie sich ab. */
export const PREISSCHILD_TAGE = [6, 12, 17];
export const HEISS_KALT_TAGE = [9, 13, 18];
const FENSTER = 4;

const pp1 = (n: number) => komma(n, 1);

type Zahlen = { spieler: Spieler; klubId: string; je: Map<number, number> };

/** PP je Spieler und Spieltag bis zur Ausgabe, mit dem Klub des letzten Auftritts. */
function ppBis(lage: Lage): Map<string, Zahlen> {
  const aus = new Map<string, Zahlen>();
  for (const tag of lage.saison.tage) {
    if (tag.nr > lage.nr) break;
    for (const a of tag.auftritte) {
      const spieler = lage.saison.spieler(a.spielerId);
      if (!spieler) continue;
      const e = aus.get(a.spielerId) ?? { spieler, klubId: a.klubId, je: new Map<number, number>() };
      e.klubId = a.klubId;
      e.je.set(tag.nr, (e.je.get(tag.nr) ?? 0) + a.pp);
      aus.set(a.spielerId, e);
    }
  }
  return aus;
}

const summe = (je: Map<number, number>, passt: (nr: number) => boolean = () => true) => [...je].reduce((s, [nr, w]) => (passt(nr) ? s + w : s), 0);

export type Kauf = { spieler: Spieler; klubId: string; abloese: number; pp: number };

/**
 * Wer sein Geld wert ist und wer (noch) nicht: Käufe dieser Saison mit gezahlter Ablöse, deren Spieler seitdem für diesen Klub
 * an mindestens der Hälfte der Spieltage antrat (Verletzte stehen nie am Pranger). Gemessen in PP je C.
 */
export function preisschild(lage: Lage): { gut: Kauf[]; teuer: Kauf[] } {
  const gs = lage.saison.gameState;
  const zahlen = ppBis(lage);
  const letzter = new Map<string, { klubId: string; abloese: number; tag: number }>();
  for (const t of gs.transferHistory ?? []) {
    if (t.seasonId !== gs.season.id || t.transferType !== "buy" || !t.toTeamId || !(t.fee > 0)) continue;
    const tag = Math.max(0, gs.season.matchdayIds.indexOf(t.matchdayId ?? "") + 1);
    if (tag > lage.nr) continue;
    letzter.set(t.playerId, { klubId: t.toTeamId, abloese: t.fee, tag });
  }
  const kaeufe: Kauf[] = [];
  for (const [id, kauf] of letzter) {
    const e = zahlen.get(id);
    if (!e || e.klubId !== kauf.klubId || !lage.saison.klubs.has(kauf.klubId)) continue;
    const seit = (nr: number) => nr >= kauf.tag;
    const einsaetze = [...e.je.keys()].filter(seit).length;
    if (einsaetze < Math.max(3, Math.ceil((lage.nr - kauf.tag) / 2))) continue;
    kaeufe.push({ spieler: e.spieler, klubId: kauf.klubId, abloese: kauf.abloese, pp: summe(e.je, seit) });
  }
  if (kaeufe.length < 8) return { gut: [], teuer: [] };
  const preise = kaeufe.map((k) => k.abloese).sort((a, b) => a - b);
  const ab = (anteil: number) => preise[Math.floor(preise.length * anteil)]!;
  const je = (k: Kauf) => k.pp / k.abloese;
  const nachJe = (a: Kauf, b: Kauf) => je(b) - je(a) || a.spieler.id.localeCompare(b.spieler.id);
  // Gut: kein Schnäppchen um ein paar Münzen (ab dem mittleren Preis). Teuer: nur das obere Viertel. Beide Seiten messen sich
  // am mittleren Ertrag aller Käufe, damit bei wenigen Zugängen niemand unter „gut“ steht, der nichts gebracht hat.
  const mitte = kaeufe.map(je).sort((a, b) => a - b)[Math.floor(kaeufe.length / 2)]!;
  const gut = kaeufe.filter((k) => k.abloese >= ab(0.5) && je(k) > mitte).sort(nachJe).slice(0, 3);
  const teuer = kaeufe.filter((k) => k.abloese >= ab(0.75) && je(k) < mitte).sort(nachJe).reverse().slice(0, 3);
  return { gut, teuer };
}

/** `zuletzt` und `davor` sind Summen; `jeZuletzt` und `jeDavor` der Schnitt je Spieltag mit Einsatz (nur so vergleichbar). */
export type Kurve = { spieler: Spieler; klubId: string; zuletzt: number; davor: number; jeZuletzt: number; jeDavor: number };

export function heissUndKalt(lage: Lage): { heiss: Kurve[]; kalt: Kurve[] } {
  const ab = lage.nr - FENSTER + 1;
  if (ab - 1 < FENSTER) return { heiss: [], kalt: [] };
  const alle = [...ppBis(lage).values()].map((e) => {
    const n = [...e.je.keys()].filter((nr) => nr >= ab).length;
    const nDavor = e.je.size - n;
    const zuletzt = summe(e.je, (nr) => nr >= ab);
    const davor = summe(e.je, (nr) => nr < ab);
    return { spieler: e.spieler, klubId: e.klubId, zuletzt, davor, jeZuletzt: n ? zuletzt / n : 0, jeDavor: nDavor ? davor / nDavor : 0, n, nDavor };
  });
  // Heiß heißt: der größte Zuwachs gegenüber vorher, nicht der höchste Wert; dazu eine kleine Mindestleistung (kein Sprung von 0,1 auf 0,8).
  const zuwachs = (x: (typeof alle)[number]) => x.jeZuletzt - x.jeDavor;
  const heiss = alle
    .filter((x) => x.n >= FENSTER - 1 && x.nDavor >= FENSTER - 1 && x.jeZuletzt >= 1.5 && zuwachs(x) > 0)
    .sort((a, b) => zuwachs(b) - zuwachs(a) || b.jeZuletzt - a.jeZuletzt || a.spieler.id.localeCompare(b.spieler.id))
    .slice(0, 3);
  // Kalt heißt: immer dabei, vorher ein fester Lieferant und jetzt deutlich (unter 70 %) darunter. Wer fehlte, steht hier nicht.
  const abfall = (x: (typeof alle)[number]) => x.jeDavor - x.jeZuletzt;
  const kalt = alle
    .filter((x) => x.n === FENSTER && x.nDavor >= FENSTER - 1 && x.jeDavor >= 1.5 && x.jeZuletzt < x.jeDavor * 0.7 && !heiss.includes(x))
    .sort((a, b) => abfall(b) - abfall(a) || a.spieler.id.localeCompare(b.spieler.id))
    .slice(0, 3);
  return { heiss, kalt };
}

const kopf = (titel: string): ListenZeile => ({ name: [titel], zusatz: [], wert: "", kopf: true });

function z91(lage: Lage): Kandidat[] {
  if (!PREISSCHILD_TAGE.includes(lage.nr)) return [];
  const { gut, teuer } = preisschild(lage);
  if (!gut.length || !teuer.length) return [];
  const G = gut[0]!;
  const T = teuer[0]!;
  const zeileVon = (k: Kauf): ListenZeile => ({
    name: k.spieler.n,
    zusatz: satz`${klub(lage, k.klubId).n}, ${pp1(k.abloese)} C`,
    wert: `${pp1(k.pp)} PP`,
  });
  return [
    {
      z: "Z91",
      rubrik: "Das Preisschild",
      plaetze: ["C", "E"],
      punkte: 70,
      ereignis: true,
      pflicht: true,
      klubs: [...new Set([G.klubId, T.klubId])],
      spieler: [G.spieler.id, T.spieler.id],
      baue: () => {
        // Die erste Zeile behauptet „mehr“ und darf nur stehen, wenn es stimmt.
        const titel = [
          satz`${pp1(T.abloese)} C für ${T.spieler.n}, und ${G.spieler.n} liefert für ${pp1(G.abloese)} mehr ab.`,
          satz`Wer sein Geld wert ist: ${G.spieler.n}. Wer noch nicht: ${T.spieler.n}.`,
          satz`${G.spieler.n}, der gute Griff. ${T.spieler.n}, die offene Rechnung.`,
          satz`Die Quittungen liegen auf dem Tisch.`,
          satz`Billig war das nicht: ${T.spieler.n} unter der Lupe.`,
          satz`Bei ${G.spieler.n} hat sich jeder Cent gelohnt.`,
        ];
        const t = frisch(lage, G.pp > T.pp ? "Z91t:mehr" : "Z91t", G.pp > T.pp ? titel : titel.slice(1));
        const x = frisch(lage, "Z91x", [
            satz`${Zahlwort(lage.nr)} Spieltage sind gespielt. Zeit, auf die Ablösen dieser Saison zu schauen.`,
            satz`${klub(lage, G.klubId).Nom} ${klub(lage, G.klubId).v("zahlte", "zahlten")} ${pp1(G.abloese)} C für ${G.spieler.n} und ${klub(lage, G.klubId).v("bekam", "bekamen")} dafür ${pp1(G.pp)} PP.`,
            satz`Der Preis steht sofort fest, geliefert wird Spieltag für Spieltag. So steht es nach ${zahlwort(lage.nr)} davon.`,
            satz`${T.spieler.n} kostete ${pp1(T.abloese)} C und steht bei ${pp1(T.pp)} PP. ${klub(lage, T.klubId).Nom} ${klub(lage, T.klubId).v("wird", "werden")} mehr erwartet haben.`,
            satz`Die Kassenwarte rechnen nach. Nicht alle tun es gern.`,
        ]);
        return {
        titel: t.wert,
        text: [x.wert],
        textIds: [t.id, x.id],
        liste: {
          zeilen: [kopf("Gut eingekauft"), ...gut.map(zeileVon), kopf("Noch nicht bezahlt gemacht"), ...teuer.map(zeileVon)],
          fuss: "Ablösen dieser Saison, PP seit dem Wechsel. Wer meistens fehlte, ist nicht gezählt.",
        },
        };
      },
    },
  ];
}

function z92(lage: Lage): Kandidat[] {
  if (!HEISS_KALT_TAGE.includes(lage.nr)) return [];
  const { heiss, kalt } = heissUndKalt(lage);
  if (!heiss.length || !kalt.length) return [];
  const H = heiss[0]!;
  const K = kalt[0]!;
  const zeileVon = (k: Kurve): ListenZeile => ({
    name: k.spieler.n,
    zusatz: satz`${klub(lage, k.klubId).n}, vorher ${pp1(k.jeDavor)}`,
    wert: `${pp1(k.jeZuletzt)} PP`,
  });
  const titel: Text[] = [
    satz`${H.spieler.n} läuft heiß, ${K.spieler.n} sucht den Anschluss.`,
    satz`Niemand legt gerade so zu wie ${H.spieler.n}.`,
    satz`Wo ist ${K.spieler.n} geblieben?`,
    satz`${H.spieler.n} im Aufwind, ${K.spieler.n} im Funkloch.`,
    satz`Die Form kommt und geht: ${H.spieler.n} und ${K.spieler.n}.`,
    satz`${K.spieler.n} wartet auf den Knoten, der platzt.`,
  ];
  return [
    {
      z: "Z92",
      rubrik: "Heiß und kalt",
      plaetze: ["C", "E"],
      punkte: 68,
      ereignis: true,
      pflicht: true,
      klubs: [...new Set([H.klubId, K.klubId])],
      spieler: [H.spieler.id, K.spieler.id],
      baue: () => {
        const t = frisch(lage, "Z92t", titel);
        const x = frisch(lage, "Z92x", [
            satz`Der Schnitt der letzten ${zahlwort(FENSTER)} Spieltage gegen alles, was davor kam. So sieht man, wer gerade anders spielt als sonst.`,
            satz`${H.spieler.n} hat sich von ${pp1(H.jeDavor)} auf ${pp1(H.jeZuletzt)} PP je Spieltag gesteigert. ${K.spieler.n} war bei jedem der ${zahlwort(FENSTER)} Spieltage dabei und fiel von ${pp1(K.jeDavor)} auf ${pp1(K.jeZuletzt)}.`,
            satz`Die Saisonwertung vergisst langsam. Hier zählt, wer sich zuletzt am stärksten verändert hat.`,
            satz`${K.spieler.n} holte bisher im Schnitt ${pp1(K.jeDavor)} PP je Spieltag. Zuletzt waren es ${pp1(K.jeZuletzt)}.`,
            satz`In der Kabine ${klub(lage, H.klubId).bei} ist die Laune gut. Bei ${K.spieler.n} wird derzeit weniger gelacht.`,
        ]);
        return {
        titel: t.wert,
        text: [x.wert],
        textIds: [t.id, x.id],
        liste: {
          zeilen: [kopf("Heiß"), ...heiss.map(zeileVon), kopf("Kalt"), ...kalt.map(zeileVon)],
          fuss: `PP je Spieltag mit Einsatz, letzte ${zahlwort(FENSTER)} Spieltage; „vorher“ ist der Schnitt davor. Sortiert nach Zuwachs und Rückgang.`,
        },
        };
      },
    },
  ];
}

export function kontoKandidaten(lage: Lage): Kandidat[] {
  return [...z91(lage), ...z92(lage)];
}
