/**
 * DER GROSSE TRANSFER als eigene Geschichte (02.01.): Einigung (T01), „Der Mann nach …“ (T02, was der Verkaeufer mit dem Geld
 * macht) und „Was ihn dort erwartet“ (T03, der Klub im Ausland). Nur was belegt ist: ohne Beleg fehlt der Satz.
 */
import { weltKlub, weltTabelle } from "@/lib/schatten/schatten-anzeige";
import { klub, type Kandidat, type Lage } from "@/lib/zeitung/baustein";
import { tabelle, type Saison } from "@/lib/zeitung/lage";
import { klubSatz, komma, satz, zahlwort } from "@/lib/zeitung/sprache";
import type { Fakt, Inhalt, Text } from "@/lib/zeitung/typen";
import { klubAnzeige, wechselBis, type FesterWechsel } from "@/lib/zeitung/wechsel";

const c = (n: number) => `${komma(n, 1)} C`;

function klubText(saison: Saison, id: string) {
  const a = klubAnzeige(saison, id);
  return { a, s: klubSatz(id, a.name) };
}

/** Beide Ligen zaehlen: ein grosser Wechsel ist auch eine Geschichte, wenn er in der anderen Liga passiert. */
const beiUns = (lage: Lage, id: string) => lage.saison.klubs.has(id) || lage.saison.andere.has(id);

/** Tabellenzeile eines Klubs in seiner Liga, nach Spieltag `nr`. */
function rangIn(lage: Lage, klubId: string, nr = lage.nr): number | null {
  const klubs = lage.saison.klubs.has(klubId) ? lage.saison.klubs : lage.saison.andere.has(klubId) ? lage.saison.andere : null;
  if (!klubs || !lage.saison.tage.some((t) => t.nr === nr)) return null;
  return tabelle(lage.saison, klubs, nr).find((z) => z.klub.id === klubId)?.rang ?? null;
}

/** „Platz 3“ bzw. „Aurelien, Platz 18 von 20“; `null`, wenn es keinen Stand gibt. */
export function standSatz(lage: Lage, klubId: string): string | null {
  const rang = rangIn(lage, klubId);
  if (rang != null) return `Platz ${rang}`;
  const fremd = weltKlub(klubId);
  if (!fremd) return null;
  const t = weltTabelle(lage.saison.gameState, fremd.kontinent, fremd.ligaStufe);
  const e = t.zeilen.find((x) => x.klubId === klubId);
  return e && t.gewertet ? `Platz ${e.platz} von ${t.zeilen.length}` : null;
}

/** Was der Spieler im Draft gekostet hat, falls belegt. */
function draftPreis(lage: Lage, spielerId: string): number | null {
  const t = (lage.saison.gameState.transferHistory ?? []).find((x) => x.playerId === spielerId && x.source === "ai_roster_fill" && x.transferType === "buy");
  return t && t.fee > 0 ? t.fee : null;
}

/** Groesse gemessen an den bisherigen Abloesen der Saison, keine feste C-Grenze. */
function istGross(alle: FesterWechsel[], w: FesterWechsel): boolean {
  const drittgroesste = alle[Math.min(2, alle.length - 1)]?.abloese ?? 0;
  return w.abloese >= Math.max(5, drittgroesste);
}

function t01(lage: Lage): Kandidat[] {
  const alle = wechselBis(lage.saison, lage.nr);
  const w = alle.filter((x) => x.tag === lage.nr && x.vonId && istGross(alle, x)).sort((a, b) => b.abloese - a.abloese)[0];
  if (!w) return [];
  if (!beiUns(lage, w.vonId!) && !beiUns(lage, w.zuId)) return [];
  const P = lage.saison.spieler(w.spielerId);
  if (!P) return [];
  const rekord = alle[0] === w;
  const von = klubText(lage.saison, w.vonId!);
  const zu = klubText(lage.saison, w.zuId);
  const ausland = Boolean(zu.a.land);
  return [
    {
      z: "T01",
      rubrik: rekord ? "Transfer · Teuerster Wechsel der Saison" : "Großer Transfer",
      plaetze: ["A", "C"],
      punkte: rekord ? 200 : 150,
      ereignis: true,
      klubs: [w.vonId!, w.zuId].filter((id) => beiUns(lage, id)),
      spieler: [P.id],
      baue: (platz): Inhalt => {
        const titel = ausland ? satz`${P.n} geht für ${c(w.abloese)} ins Ausland` : satz`${P.n} wechselt für ${c(w.abloese)} zu ${zu.s.dat}`;
        const land = zu.a.land ? satz` aus ${zu.a.land}` : satz``;
        const erster = satz`${von.s.Nom} ${von.s.v("gibt", "geben")} ${P.n} ab, ${zu.s.nom}${land} ${zu.s.v("holt", "holen")} ${P.er === "sie" ? "sie" : "ihn"}. ${w.vollzogen ? "Der Wechsel ist vollzogen." : satz`Der Wechsel ist fest, bis zum Transferfenster läuft ${P.erOderName} noch für den alten Klub auf.`}`;
        const text: Text[] = [erster];
        const weitere = alle.filter((x) => x.vonId === w.vonId && x !== w);
        if (weitere.length) {
          const vorher = weitere[0]!;
          const V = lage.saison.spieler(vorher.spielerId);
          const Z2 = klubText(lage.saison, vorher.zuId);
          if (V) text.push(satz`Es ist nicht der einzige Abgang: ${V.n} geht für ${c(vorher.abloese)} zu ${Z2.s.dat}.`);
        }
        const jetzt = rangIn(lage, w.vonId!);
        const davor = rangIn(lage, w.vonId!, lage.nr - 1);
        if (jetzt != null && davor != null && davor !== jetzt) {
          text.push(satz`${von.s.Nom} ${von.s.v("ist", "sind")} an diesem Spieltag von Platz ${davor} auf ${jetzt} ${jetzt > davor ? "gerutscht" : "geklettert"}.`);
        }
        const draft = draftPreis(lage, P.id);
        if (draft != null) {
          text.push(
            w.abloese < draft
              ? satz`Ein Geschäft war es nicht: Im Draft hatte ${P.n} ${c(draft)} gekostet.`
              : satz`Im Draft hatte ${P.n} ${c(draft)} gekostet, jetzt bringt der Verkauf ${c(w.abloese)}.`,
          );
        }
        const sv = standSatz(lage, w.vonId!);
        const sz = standSatz(lage, w.zuId);
        const weg = {
          von: { id: w.vonId!, name: von.a.name, logo: von.a.logo, ...(sv ? { zusatz: sv } : {}) },
          zu: { id: w.zuId, name: zu.a.name, logo: zu.a.logo, zusatz: [zu.a.land, sz].filter(Boolean).join(", ") },
          preis: c(w.abloese),
        };
        const groesste = alle.slice(0, 3);
        const balken = {
          titel: "Die teuersten Wechsel bisher",
          zeilen: groesste.map((x) => ({
            name: lage.saison.spieler(x.spielerId)?.n ?? [x.spielerId],
            wert: komma(x.abloese, 1),
            anteil: x.abloese / groesste[0]!.abloese,
            ...(x === w ? { jetzt: true } : {}),
          })),
        };
        const fakten: Fakt[] = [
          { feld: "Wechsel", wert: `${P.name} von ${von.a.name} zu ${zu.a.name}${zu.a.land ? ` (${zu.a.land})` : ""}` },
          { feld: "Ablöse", wert: c(w.abloese) },
          { feld: "Einig seit", wert: `Spieltag ${w.tag}` },
          { feld: "Vollzogen", wert: w.vollzogen ? "ja" : "nein, läuft bis zum Fenster beim alten Klub" },
          { feld: "Rang der Ablöse in dieser Saison", wert: `${alle.indexOf(w) + 1} von ${alle.length}` },
          ...(draft != null ? [{ feld: "Preis im Draft", wert: c(draft) }] : []),
          ...(weitere.length ? [{ feld: "Weitere Abgänge des alten Klubs", wert: `${weitere.length} für zusammen ${c(weitere.reduce((s, x) => s + x.abloese, 0))}` }] : []),
        ];
        return { titel, text: platz === "A" ? text : [satz`${erster}`], bild: P.bild, weg, balken, fakten };
      },
    },
  ];
}

/** Der Verkaeufer holt nach: „Der Mann nach Xavier“. */
function t02(lage: Lage): Kandidat[] {
  const alle = wechselBis(lage.saison, lage.nr);
  const neu = alle
    .filter((x) => x.tag === lage.nr && beiUns(lage, x.zuId))
    .map((x) => ({ x, abgaenge: alle.filter((y) => y.vonId === x.zuId && y.tag <= x.tag).sort((a, b) => b.abloese - a.abloese) }))
    .filter((e) => e.abgaenge.length > 0 && e.abgaenge[0]!.abloese >= 5)
    .sort((a, b) => b.abgaenge[0]!.abloese - a.abgaenge[0]!.abloese || b.x.abloese - a.x.abloese)[0];
  if (!neu) return [];
  const { x, abgaenge } = neu;
  const N = lage.saison.spieler(x.spielerId);
  const Star = lage.saison.spieler(abgaenge[0]!.spielerId);
  if (!N || !Star) return [];
  const K = klub(lage, x.zuId);
  const summe = abgaenge.reduce((s, y) => s + y.abloese, 0);
  const anteil = summe > 0 ? x.abloese / summe : 0;
  return [
    {
      z: "T02",
      rubrik: "Fortsetzung",
      plaetze: ["C", "E"],
      punkte: 105,
      ereignis: true,
      klubs: [K.id],
      spieler: [N.id, Star.id],
      baue: (): Inhalt => {
        const titel = satz`${Star.er === "sie" ? "Die Frau" : "Der Mann"} nach ${Star.n}`;
        const wie = anteil >= 0.9 ? "Das Geld ist schon wieder ausgegeben" : anteil >= 0.4 ? "Knapp die Hälfte ist schon wieder weg" : "Ein erster Teil davon ist angelegt";
        const text = satz`${c(summe)} bringen ${K.dat} ${abgaenge.length === 1 ? "der Verkauf" : `die ${zahlwort(abgaenge.length)} Verkäufe`}. ${anteil > 1 ? "Und sie geben mehr aus, als sie eingenommen haben" : wie}: ${N.n} kommt für ${c(x.abloese)}.`;
        const fakten: Fakt[] = [
          { feld: "Klub", wert: K.name },
          { feld: "Einnahmen aus Verkäufen", wert: `${c(summe)} (${abgaenge.length}), größter Abgang ${Star.name} für ${c(abgaenge[0]!.abloese)}` },
          { feld: "Neuzugang", wert: `${N.name} für ${c(x.abloese)}` },
          { feld: "Einig seit", wert: `Spieltag ${x.tag}` },
        ];
        return { titel, text: [text], bild: N.bild, fakten };
      },
    },
  ];
}

/** Wo der Teuerste landet: der Klub im Ausland und seine Lage. */
function t03(lage: Lage): Kandidat[] {
  const alle = wechselBis(lage.saison, lage.nr);
  const w = alle.find((x) => x.tag === lage.nr && x.vonId && beiUns(lage, x.vonId) && weltKlub(x.zuId) && x.abloese >= 5);
  if (!w) return [];
  const P = lage.saison.spieler(w.spielerId);
  const fremd = weltKlub(w.zuId);
  if (!P || !fremd) return [];
  const t = weltTabelle(lage.saison.gameState, fremd.kontinent, fremd.ligaStufe);
  const e = t.zeilen.find((x) => x.klubId === w.zuId);
  if (!e || !t.gewertet) return [];
  const a = klubAnzeige(lage.saison, w.zuId);
  const K = klubSatz(w.zuId, a.name);
  const n = t.zeilen.length;
  const lageArt = e.platz > n * 0.75 ? "unten" : e.platz <= 3 ? "oben" : "mitte";
  const titel =
    lageArt === "unten" ? satz`${P.n} muss retten helfen` : lageArt === "oben" ? satz`${P.n} spielt bald um den Titel` : satz`${P.n} landet mitten im Feld`;
  const satz2 = lageArt === "unten" ? "Dort wartet der Abstiegskampf." : lageArt === "oben" ? "Dort wartet das Titelrennen." : "Nach oben und unten ist noch alles offen.";
  return [
    {
      z: "T03",
      rubrik: "Was ihn dort erwartet",
      plaetze: ["C", "E", "G"],
      punkte: 90,
      ereignis: true,
      klubs: [],
      spieler: [P.id],
      baue: (): Inhalt => ({
        titel,
        text: [satz`${K.Nom} ${K.v("ist", "sind")} in ${a.land ?? "der Liga dort"} nur ${e.platz}. von ${n}. ${satz2}`.map((s) => (typeof s === "string" && lageArt !== "unten" ? s.replace(" nur ", " ") : s))],
        bild: { art: "klub", id: w.zuId, src: a.logo, initialen: a.name.slice(0, 2).toUpperCase() },
        fakten: [
          { feld: "Neuer Klub", wert: `${a.name}, ${a.land ?? "Ausland"}` },
          { feld: "Tabellenplatz dort", wert: `${e.platz} von ${n}` },
          { feld: "Ablöse", wert: c(w.abloese) },
        ],
      }),
    },
  ];
}

export function transferKandidaten(lage: Lage): Kandidat[] {
  return [...t01(lage), ...t02(lage), ...t03(lage)];
}

