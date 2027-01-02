/**
 * DIE INNENSEITEN (02.01.): Tabellen, Ergebnisse, Wechselliste, Ausland, Verletzte, Extrablatt. Rein aus gebuchten Zahlen zum
 * Spieltag `nr`, deshalb auch fuer alte Ausgaben baubar. Oeffentlich ist nur, was hier steht (keine Kassen, Gehaelter, Leihen).
 */
import { restNachSpieltag } from "@/lib/verletzung/verletzungs-anzeige";
import { managerZiele } from "@/lib/namen/manager";
import { bauzeitFuerStufe } from "@/lib/facilities/bauzeit-tabelle";
import { FACILITY_CATALOG_BY_ID } from "@/lib/facilities/facility-catalog";
import { gedaechtnisVon } from "@/lib/text/textbausteine";
import { weltKontinente, weltSpieltag, weltSpielerListe, weltTabelle, weltKlub } from "@/lib/schatten/schatten-anzeige";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import { karriereBuchVon } from "@/lib/alter/karriere-ende";
import { fassungsWahl, type Lage } from "@/lib/zeitung/baustein";
import { tabelle, type Saison } from "@/lib/zeitung/lage";
import { klubSatz, reihe, satz, zahl, Zahlwort } from "@/lib/zeitung/sprache";
import type { Blatt, BlattKlub, BlattSpieler, Text } from "@/lib/zeitung/typen";
import { bildVon, kuerzelVon, verlinkeText } from "@/lib/zeitung/verlinken";
import { ueberraschungFuer } from "@/lib/zeitung/ueberraschung";
import { z14 } from "@/lib/zeitung/vorschau";
import { klubAnzeige, wechselBis, type FesterWechsel } from "@/lib/zeitung/wechsel";

export type BlattEingabe = { haupt: Saison; neben: Saison | null; andere: Saison | null; nr: number; juengste: boolean };

export function baueBlatt({ haupt, neben, andere, nr, juengste }: BlattEingabe): Blatt | undefined {
  const tag = haupt.tage.find((t) => t.nr === nr);
  if (!tag) return undefined;
  const gs = haupt.gameState;
  const kuerzel = kuerzelVon(haupt, nr);
  const klubVon = (id: string): BlattKlub => {
    const a = klubAnzeige(haupt, id);
    return { id, name: a.name, logo: a.logo };
  };
  const spielerVon = (id: string): BlattSpieler => {
    const name = haupt.spieler(id)?.name ?? gs.players.find((p) => p.id === id)?.name ?? id;
    const k = kuerzel(id);
    return { id, name, ...(k ? { kuerzel: k } : {}), bild: bildVon(haupt, "spieler", id) };
  };

  // Ligen: die gespielte zuerst, dann die andere.
  const ligen = [haupt, neben ?? andere].filter((s): s is Saison => Boolean(s && s.klubs.size));
  const tabellen = ligen.map((s) => {
    const jetzt = tabelle(s, s.klubs, nr);
    const davor = s.tage.some((t) => t.nr === nr - 1) ? tabelle(s, s.klubs, nr - 1) : null;
    return {
      liga: s.liga,
      zeilen: jetzt.map((z) => ({ ...klubVon(z.klub.id), rang: z.rang, punkte: z.punkte, sprung: davor ? (davor.find((v) => v.klub.id === z.klub.id)?.rang ?? z.rang) - z.rang : 0 })),
    };
  });
  const ergebnisse = ligen.map((s) => ({
    liga: s.liga,
    paarungen: (s.tage.find((t) => t.nr === nr)?.paarungen ?? []).map((p) => ({ a: klubVon(p.a), b: klubVon(p.b), stand: `${zahl(p.punkteA)}:${zahl(p.punkteB)}` })),
  }));

  const pp = new Map<string, { klubId: string; pp: number }>();
  for (const a of tag.auftritte) pp.set(a.spielerId, { klubId: a.klubId, pp: (pp.get(a.spielerId)?.pp ?? 0) + a.pp });
  const beste = [...pp.entries()]
    .sort((x, y) => y[1].pp - x[1].pp || x[0].localeCompare(y[0]))
    .slice(0, 5)
    .map(([id, v]) => ({ ...spielerVon(id), klub: klubVon(v.klubId), pp: v.pp }));

  // Markt: alles, was bis zum Spieltag fest war.
  const alle = wechselBis(haupt, nr);
  const auslandsziel = (w: FesterWechsel) => Boolean(weltKlub(w.zuId));
  const zeileVon = (w: FesterWechsel) => ({
    spieler: spielerVon(w.spielerId),
    von: w.vonId ? klubVon(w.vonId) : null,
    zu: { ...klubVon(w.zuId), land: klubAnzeige(haupt, w.zuId).land },
    tag: w.tag,
    betrag: w.abloese,
    neu: w.tag === nr,
  });
  const summeJeKlub = (liste: FesterWechsel[], seite: "vonId" | "zuId") => {
    const je = new Map<string, number>();
    for (const w of liste) {
      const id = w[seite];
      if (id && (haupt.klubs.has(id) || haupt.andere.has(id))) je.set(id, (je.get(id) ?? 0) + w.abloese);
    }
    return [...je.entries()].sort((a, b) => b[1] - a[1]);
  };

  const gebautAb = Math.max(1, nr - 1);
  const bauten = (gs.seasonState.facilityEvents ?? []).filter((e) => {
    const i = gs.season.matchdayIds.indexOf(e.matchdayId ?? "") + 1;
    return e.seasonId === gs.season.id && e.source === "facility_build_completed" && i >= gebautAb && i <= nr;
  });
  const jeBau = new Map<string, string[]>();
  for (const e of bauten) {
    const schluessel = `${e.facilityId}|${e.nextLevel > 1 ? "größer" : "neu"}`;
    jeBau.set(schluessel, [...(jeBau.get(schluessel) ?? []), e.teamId]);
  }
  const gebaut = [...jeBau.entries()].slice(0, 3).map(([schluessel, ids]) => {
    const [anlage, art] = schluessel.split("|") as [string, string];
    const label = FACILITY_CATALOG_BY_ID[anlage as keyof typeof FACILITY_CATALOG_BY_ID]?.label ?? anlage;
    const namen = reihe(ids.slice(0, 4).map((id) => klubSatz(id, klubVon(id).name).n));
    return satz`${label} ${art === "neu" ? "neu" : "ausgebaut"}: ${namen}.`;
  });

  // Baubeginne groesserer Umbauten (02.01.): ab Zielstufe 3, also mindestens 3 Spieltage Baustelle.
  const beginne = new Map<string, string[]>();
  for (const e of gs.seasonState.facilityEvents ?? []) {
    const i = gs.season.matchdayIds.indexOf(e.matchdayId ?? "") + 1;
    const ziel = e.previousLevel + 1;
    if (e.seasonId !== gs.season.id || e.source !== "facility_build_started" || i < gebautAb || i > nr || ziel < 3) continue;
    const schluessel = `${e.facilityId}|${ziel}`;
    beginne.set(schluessel, [...(beginne.get(schluessel) ?? []), e.teamId]);
  }
  const baubeginne = [...beginne.entries()]
    .sort((a, b) => Number(b[0].split("|")[1]) - Number(a[0].split("|")[1]))
    .slice(0, 3)
    .map(([schluessel, ids]) => {
      const [anlage, stufe] = schluessel.split("|") as [string, string];
      const label = FACILITY_CATALOG_BY_ID[anlage as keyof typeof FACILITY_CATALOG_BY_ID]?.label ?? anlage;
      const namen = reihe(ids.slice(0, 4).map((id) => klubSatz(id, klubVon(id).name).n));
      return satz`Baubeginn ${label} Stufe ${stufe}: ${namen}. ${bauzeitFuerStufe(Number(stufe))} Spieltage Baustelle.`;
    });

  // Ausland: die ersten Ligen, Plaetze seit dem letzten Spieltag (zurueckgerechnet aus den Duellen).
  const kontinente = weltKontinente(gs);
  const auslandsLigen = kontinente
    .map((k) => {
      const t = weltTabelle(gs, k.id, 1);
      if (!t.gewertet) return null;
      const abziehen = new Map<string, number>();
      const davorAbziehen = new Map<string, number>();
      for (let s = nr + 1; s <= gs.season.matchdayIds.length; s += 1) {
        for (const p of weltSpieltag(gs, k.id, 1, s).paarungen) {
          abziehen.set(p.heim.id, (abziehen.get(p.heim.id) ?? 0) + p.punkteHeim);
          abziehen.set(p.gast.id, (abziehen.get(p.gast.id) ?? 0) + p.punkteGast);
        }
      }
      for (const p of weltSpieltag(gs, k.id, 1, nr).paarungen) {
        davorAbziehen.set(p.heim.id, p.punkteHeim);
        davorAbziehen.set(p.gast.id, p.punkteGast);
      }
      const stand = t.zeilen.map((z, i) => ({ id: z.klubId, name: z.name, punkte: z.punkte - (abziehen.get(z.klubId) ?? 0), i }));
      const ordne = (f: (x: (typeof stand)[number]) => number) => [...stand].sort((a, b) => f(b) - f(a) || a.i - b.i).map((x) => x.id);
      const jetzt = ordne((x) => x.punkte);
      const davor = nr > 1 ? ordne((x) => x.punkte - (davorAbziehen.get(x.id) ?? 0)) : null;
      return {
        land: k.name,
        zeilen: jetzt.slice(0, 5).map((id, i) => {
          const z = stand.find((x) => x.id === id)!;
          return { id, name: z.name, logo: auslandLogoUrl(id), punkte: z.punkte, rang: i + 1, sprung: davor ? davor.indexOf(id) - i : 0 };
        }),
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  const besten = juengste
    ? kontinente
        .flatMap((k) => weltSpielerListe(gs, k.id, null, 5))
        .sort((a, b) => b.summe - a.summe)
        .slice(0, 5)
        .map((z) => ({ id: z.spielerId, name: z.name, kuerzel: z.klubKuerzel, bild: bildVon(haupt, "spieler", z.spielerId), pp: z.summe }))
    : [];
  const jeLand = new Map<string, Array<{ id: string; name: string; abloese: number }>>();
  for (const w of alle) {
    const land = weltKlub(w.zuId) ? klubAnzeige(haupt, w.zuId).land : null;
    if (!land) continue;
    const name = haupt.spieler(w.spielerId)?.name ?? gs.players.find((p) => p.id === w.spielerId)?.name ?? w.spielerId;
    jeLand.set(land, [...(jeLand.get(land) ?? []), { id: w.spielerId, name, abloese: w.abloese }]);
  }

  // Verletzte: alle, die nach diesem Spieltag noch fehlen (auch von frueher).
  const raus = new Map<string, { klubId: string; spieltage: number; rest: ReturnType<typeof restNachSpieltag> }>();
  for (const e of gs.seasonState.injuryEvents ?? []) {
    if (e.seasonId !== gs.season.id || e.result !== "injured") continue;
    const verletztAn = gs.season.matchdayIds.indexOf(e.matchdayId) + 1;
    if (verletztAn < 1 || verletztAn > nr) continue;
    const bis = e.unavailableUntil ? gs.season.matchdayIds.indexOf(e.unavailableUntil) + 1 || verletztAn + (e.unavailableForMatchdays ?? 1) : verletztAn + (e.unavailableForMatchdays ?? 1);
    const rest = bis - nr;
    if (rest > 0 && rest > (raus.get(e.playerId)?.spieltage ?? 0)) raus.set(e.playerId, { klubId: e.teamId, spieltage: rest, rest: restNachSpieltag(gs, e, nr, rest) });
  }
  // Wer seine Karriere beendet hat, fehlt nicht "noch ein paar Spieltage".
  for (const k of karriereBuchVon(gs)?.entscheidungen ?? []) if (k.verletzung && k.verletzung.spieltag <= nr) raus.delete(k.playerId);
  const imSpiel = [...raus.entries()].filter(([, v]) => haupt.klubs.has(v.klubId) || haupt.andere.has(v.klubId));
  // Gereiht nach der gezeigten Spanne, nicht nach der gebuchten Dauer: sonst verriete die Reihenfolge, was die Spanne offen lässt.
  const laengste = imSpiel
    .sort((a, b) => b[1].rest.spanne.max - a[1].rest.spanne.max || b[1].rest.spanne.min - a[1].rest.spanne.min || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([id, v]) => ({ spieler: spielerVon(id), klub: klubVon(v.klubId), dauer: v.rest.text }));

  const entlassen = (gs.seasonState.managerWechsel ?? []).filter((w) => w.seasonId === gs.season.id && w.grund && (w.spieltag ?? 0) <= nr && (w.spieltag ?? 0) > nr - 4);
  let trainer: Text | null = null;
  if (entlassen.length) {
    const namen = entlassen.map((w) => klubSatz(w.teamId, klubVon(w.teamId).name).n);
    trainer = satz`${entlassen.length === 1 ? "Eine Entlassung" : `${Zahlwort(entlassen.length)} Entlassungen`} auf der Trainerbank in den letzten Spieltagen: ${reihe(namen)}.`;
  }

  const lageBei = (n: number) =>
    ({
      saison: haupt,
      tag: haupt.tage.find((t) => t.nr === n) ?? tag,
      nr: n,
      tabelle: tabelle(haupt, haupt.klubs, n),
      vorher: null,
      w: fassungsWahl(haupt.saveId, haupt.nummer, n, []),
      vorher8: { texte: [], geruechte: [], ausgaben: [] },
      gedaechtnis: gedaechtnisVon(gs, "zeitung"),
      art: "normal",
    }) as unknown as Lage;

  // Morgen: die wichtigste Paarung des naechsten Spieltags, wie sie auch die Vorschau druckt.
  let morgen: Blatt["morgen"] = null;
  const naechster = gs.season.matchdayIds[nr];
  if (naechster) {
    const lage = lageBei(nr);
    const k = z14(lage)[0];
    if (k) {
      const inhalt = k.baue("F");
      const plan = gs.seasonState.disciplineSchedule?.find((e) => e.matchdayId === naechster);
      const disziplinen = [plan?.discipline1, plan?.discipline2].flatMap((d) => (d ? [d.displayName ?? d.disciplineId] : [])).join(" und ");
      const ziele = [...[...haupt.klubs.values(), ...haupt.andere.values()].map((x) => ({ art: "klub" as const, id: x.id, name: x.name })), ...managerZiele(gs)];
      morgen = { titel: verlinkeText(inhalt.titel, ziele), text: inhalt.text.map((t) => verlinkeText(t, ziele)), disziplinen };
    }
  }

  // Extrablatt: nur in den Ausgaben direkt nach einem Fenster.
  const nachFenster = (nr === 1 && haupt.nummer > 1) || nr === haupt.halbzeit || nr === haupt.halbzeit + 1;
  const vollzogen = nachFenster ? alle.filter((w) => w.vollzogen) : [];
  let extrablatt: Blatt["extrablatt"] = null;
  if (vollzogen.length >= 3) {
    const ein = new Map(summeJeKlub(vollzogen, "zuId"));
    const aus = new Map(summeJeKlub(vollzogen, "vonId"));
    const saldo = [...new Set([...ein.keys(), ...aus.keys()])].map((id) => [id, (ein.get(id) ?? 0) - (aus.get(id) ?? 0)] as const).sort((a, b) => b[1] - a[1]);
    const groesste = vollzogen[0]!;
    extrablatt = {
      zeilen: vollzogen.slice(0, 14).map(zeileVon),
      gewinner: saldo.filter((x) => x[1] > 0).slice(0, 5).map(([id, summe]) => ({ ...klubVon(id), summe })),
      verlierer: saldo.filter((x) => x[1] < 0).slice(-5).reverse().map(([id, summe]) => ({ ...klubVon(id), summe })),
      rekord: satz`Rekord des Fensters: ${spielerVon(groesste.spielerId).name} für ${zahl(groesste.abloese)} C.`,
    };
  }

  return {
    tabellen,
    ergebnisse,
    beste,
    markt: {
      anzahl: alle.length,
      summe: alle.reduce((s, w) => s + w.abloese, 0),
      ausland: alle.filter(auslandsziel).length,
      zeilen: alle.slice(0, 10).map(zeileVon),
      abgeber: summeJeKlub(alle, "vonId").slice(0, 3).map(([id, summe]) => ({ ...klubVon(id), summe })),
      gebaut: [...baubeginne, ...gebaut],
    },
    welt: { ligen: auslandsLigen, besten, ziele: [...jeLand.entries()].map(([land, liste]) => ({ land, anzahl: liste.length, spieler: [...liste].sort((a, b) => b.abloese - a.abloese).slice(0, 10) })).sort((a, b) => b.anzahl - a.anzahl) },
    menschen: { verletzte: imSpiel.length, laengste, trainer },
    morgen,
    extrablatt,
    ueberraschung: ueberraschungFuer(lageBei, nr),
  };
}

