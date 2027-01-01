/**
 * WIRKUNGS-TRACKING, AUSWERTUNG: nicht „wie oft“, sondern „was bringt es“ (Punkte 1 bis 9 und die Zusaetze vom 1.1.).
 * Reine Funktionen ueber `WirkungDaten` und den Mitschrieb. Vergleiche sind Beobachtungen, kein Experiment: wo es geht, steht eine
 * Vergleichsgruppe daneben (gleiche Ausgangslage), und jede Zeile nennt ihre Fallzahl.
 */
import { apronKonjunkturhebel } from "@/lib/season/apron-service";

import type { Saison, WirkungDaten, Spieler, Tabellenzeile } from "./daten";
import { saisonNr } from "./daten";
import type { Notiz, SaisonNotiz, SpieltagNotiz } from "./mitschrieb";

export type Tabelle = { titel: string; kopf: string[]; zeilen: Array<Array<string | number>> };
export type Abschnitt = { titel: string; tabellen: Tabelle[]; hinweise?: string[] };

/** Chris, 1.1.: Zielwert fuer Eignung zu Spielerpunkten je Disziplin. */
export const ZIEL_EIGNUNG_PUNKTE = 0.75;

type Obj = Record<string, any>;
const r = (x: number, n = 1) => (Number.isFinite(x) ? Math.round(x * 10 ** n) / 10 ** n : Number.NaN);
const mittel = (w: number[]) => (w.length ? w.reduce((a, b) => a + b, 0) / w.length : Number.NaN);
const median = (w: number[]) => {
  const s = [...w].sort((a, b) => a - b);
  return s.length ? (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2 : Number.NaN;
};
const anteil = (n: number, von: number) => (von ? r((100 * n) / von, 0) : Number.NaN);
const zeige = (x: number, n = 1) => (Number.isFinite(x) ? r(x, n) : "-");
const gruppiere = <T>(w: T[], k: (x: T) => string | number) => {
  const m = new Map<string | number, T[]>();
  for (const x of w) {
    const s = k(x);
    const l = m.get(s);
    if (l) l.push(x);
    else m.set(s, [x]);
  }
  return m;
};

export function korrelation(x: number[], y: number[]): number {
  if (x.length < 3) return Number.NaN;
  const mx = mittel(x);
  const my = mittel(y);
  let n = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < x.length; i += 1) {
    n += (x[i]! - mx) * (y[i]! - my);
    dx += (x[i]! - mx) ** 2;
    dy += (y[i]! - my) ** 2;
  }
  return dx && dy ? n / Math.sqrt(dx * dy) : Number.NaN;
}

/** Gesamtplatz 1 bis 40: Liga 2 steht hinter Liga 1. */
export const gesamtPlatz = (t: Tabellenzeile) => (t.liga === "liga2" ? 20 + t.rang : t.rang);
const platzVon = (s: Saison | undefined, team: string) => {
  const t = s?.tabelle.find((x) => x.teamId === team);
  return t ? gesamtPlatz(t) : Number.NaN;
};
const saisonVon = (d: WirkungDaten, nr: number) => d.saisons.find((s) => s.nr === nr);
const notizen = <A extends Notiz["art"]>(n: Notiz[], art: A) => n.filter((x): x is Extract<Notiz, { art: A }> => x.art === art);

/**
 * Wie weit ein Auftritt ueber oder unter dem liegt, was die Grundstaerke erwarten laesst (je Saison und Disziplin), in zwei Massen:
 * `prozent` = Wertung VOR der Simulation (`finalPlayerScore`: Form, Moral, Karte, Kapitaen stecken drin, das Spiel selbst nicht),
 * `pp` = gebuchte Spielerpunkte mehr oder weniger. Nur die Punkte tragen die Arena-Leistung; ihren Rohwert speichert der Stand nicht.
 */
export function abweichungen(s: Saison): Array<{ playerId: string; teamId: string; spieltag: string; prozent: number; pp: number; kapitaen: number }> {
  const aus: Array<{ playerId: string; teamId: string; spieltag: string; prozent: number; pp: number; kapitaen: number }> = [];
  for (const w of gruppiere(s.auftritte, (a) => a.disziplin).values()) {
    const x = w.map((a) => a.basis);
    const mx = mittel(x);
    const nenner = x.reduce((a, v) => a + (v - mx) ** 2, 0);
    const gerade = (y: number[]) => {
      const my = mittel(y);
      const b = nenner ? x.reduce((a, v, i) => a + (v - mx) * (y[i]! - my), 0) / nenner : 0;
      return (basis: number) => my + b * (basis - mx);
    };
    const wertErwartet = gerade(w.map((a) => a.wert));
    const punkteErwartet = gerade(w.map((a) => a.punkte));
    for (const a of w) {
      const erwartet = wertErwartet(a.basis);
      if (erwartet > 1) aus.push({ playerId: a.playerId, teamId: a.teamId, spieltag: a.spieltag, prozent: 100 * (a.wert / erwartet - 1), pp: a.punkte - punkteErwartet(a.basis), kapitaen: a.kapitaen });
    }
  }
  return aus;
}

const MORAL_STUFEN: Array<[string, number, number]> = [["unter 40", 0, 40], ["40 bis 59", 40, 60], ["60 bis 79", 60, 80], ["ab 80", 80, 101]];

export function moral(d: WirkungDaten, n: Notiz[]): Abschnitt {
  const tage = notizen(n, "spieltag");
  const jeStufe = MORAL_STUFEN.map(() => [] as Array<{ prozent: number; pp: number }>);
  const jeSpielerTag = new Map<string, SpieltagNotiz>(tage.map((t) => [`${t.saison}|${t.spieltag}`, t]));
  for (const s of d.saisons) {
    for (const a of abweichungen(s)) {
      // Moral VOR dem Spieltag: die Notiz des vorherigen Spieltags.
      const nr = Number(/(\d+)$/.exec(a.spieltag)?.[1] ?? 0);
      const vorher = jeSpielerTag.get(`${s.nr}|${a.spieltag.replace(/\d+$/, String(nr - 1))}`);
      const m = vorher?.moral[a.playerId];
      if (m == null) continue;
      jeStufe[MORAL_STUFEN.findIndex(([, von, bis]) => m >= von && m < bis)]?.push(a);
    }
  }
  const mitDaten = jeStufe.some((w) => w.length);
  const kopfMoral = ["Moral", "Auftritte", "Wertung vor dem Spiel %", "Spielerpunkte mehr/weniger"];
  const zeilenMoral = (je: Array<Array<{ prozent: number; pp: number }>>) => MORAL_STUFEN.map(([name], i) => [name, je[i]!.length, zeige(mittel(je[i]!.map((x) => x.prozent)), 2), zeige(mittel(je[i]!.map((x) => x.pp)), 2)]);

  const wuensche: Array<Array<string | number>> = [];
  const nachgetragen: Array<Array<{ prozent: number; pp: number }>> = MORAL_STUFEN.map(() => []);
  for (const e of notizen(n, "saisonende")) {
    const mit = new Set(e.wechselWuensche.map((w) => w.playerId));
    const a = Object.entries(e.moralEnde).filter(([id]) => mit.has(id)).map(([, m]) => m);
    const b = Object.entries(e.moralEnde).filter(([id]) => !mit.has(id)).map(([, m]) => m);
    wuensche.push([e.saison, a.length, zeige(mittel(a)), b.length, zeige(mittel(b))]);
    const s = e.nachgetragen ? saisonVon(d, e.saison) : undefined;
    for (const x of s ? abweichungen(s) : []) {
      const m = e.moralEnde[x.playerId];
      if (m != null) nachgetragen[MORAL_STUFEN.findIndex(([, von, bis]) => m >= von && m < bis)]?.push(x);
    }
  }

  const verlaengern = d.saisons.map((s) => {
    const alle = d.gescheitert.filter((x) => saisonNr(x.seasonId) === s.nr);
    const ausMoral = alle.filter((x) => x.grund === "morale");
    return [s.nr, alle.length, ausMoral.length, zeige(anteil(ausMoral.length, alle.length), 0)];
  });
  return {
    titel: "1. Moral: schwaechere Leistung, Wechselwuensche?",
    tabellen: [
      ...(mitDaten
        ? [{ titel: "Gegen die Grundstaerke nach Moral vor dem Spieltag", kopf: kopfMoral, zeilen: zeilenMoral(jeStufe) }]
        : []),
      ...(!mitDaten && nachgetragen.some((w) => w.length)
        ? [{ titel: "Nur Anhaltspunkt: letzte Saison nach Moral an ihrem Ende (Ursache und Folge nicht trennbar)", kopf: kopfMoral, zeilen: zeilenMoral(nachgetragen) }]
        : []),
      ...(wuensche.length ? [{ titel: "Wechselwuensche und Moral am Saisonende", kopf: ["Saison", "mit Wunsch", "Moral", "ohne Wunsch", "Moral"], zeilen: wuensche }] : []),
      { titel: "Gescheiterte Verlaengerungen wegen Moral", kopf: ["Saison", "gescheitert", "davon Moral", "%"], zeilen: verlaengern },
    ],
    hinweise: mitDaten ? [] : ["Moral je Spieltag gibt der Spielstand nicht her; der naechste Messlauf schreibt sie mit (wirkung-mitschrieb.jsonl)."],
  };
}

export function leihen(d: WirkungDaten): Abschnitt {
  const gruppen: Record<string, Array<{ zuwachs: number; klasse: number }>> = {};
  const merke = (name: string, jetzt: Spieler, vorher: Spieler) => (gruppen[name] ??= []).push({ zuwachs: jetzt.attribute - vorher.attribute, klasse: jetzt.klasse - vorher.klasse });
  for (const s of d.saisons) {
    const vor = saisonVon(d, s.nr - 1);
    if (!vor) continue;
    const verliehen = new Map(d.leihen.filter((l) => saisonNr(l.seasonId) === s.nr).map((l) => [l.playerId as string, l]));
    const einsaetze = new Map(s.leistungen.map((p) => [p.playerId, p.einsaetze]));
    for (const [id, jetzt] of s.spieler) {
      const vorher = vor.spieler.get(id);
      const alter = d.alter(id, s.nr, jetzt.leben);
      if (!vorher || vorher.leben !== jetzt.leben || alter == null || alter > 23) continue;
      const leihe = verliehen.get(id);
      if (leihe) merke(Number(leihe.einsaetze ?? 0) >= 10 ? "verliehen, gespielt (ab 10)" : "verliehen, Bank (unter 10)", jetzt, vorher);
      else if (jetzt.teamId) merke((einsaetze.get(id) ?? 0) >= 10 ? "nicht verliehen, gespielt (ab 10)" : "nicht verliehen, Bank (unter 10)", jetzt, vorher);
    }
  }
  return {
    titel: "2. Leihen: werden Talente (bis 23) besser?",
    tabellen: [
      {
        titel: "Zuwachs in der Leihsaison gegen Gleichaltrige",
        kopf: ["Gruppe", "Faelle", "Attributpunkte je Saison", "Eignung (3 beste Disziplinen) je Saison"],
        zeilen: Object.entries(gruppen).sort().map(([name, w]) => [name, w.length, zeige(mittel(w.map((x) => x.zuwachs))), zeige(mittel(w.map((x) => x.klasse)), 2)]),
      },
    ],
    hinweise: [`Leihen insgesamt: ${d.leihen.length}.`],
  };
}

export function trainerwechsel(d: WirkungDaten): Abschnitt {
  const zeilen: Array<Array<string | number>> = [];
  for (const abstand of [1, 2]) {
    const mit: number[] = [];
    const ohne: number[] = [];
    let besser = 0;
    let besserOhne = 0;
    let vergleiche = 0;
    for (const s of d.saisons) {
      const spaeter = saisonVon(d, s.nr + abstand);
      if (!spaeter) continue;
      const gewechselt = new Set(d.managerWechsel.filter((w) => saisonNr(w.seasonId) === s.nr).map((w) => w.teamId as string));
      for (const team of gewechselt) {
        const start = platzVon(s, team);
        const delta = start - platzVon(spaeter, team);
        if (!Number.isFinite(delta)) continue;
        // Gleiche Ausgangslage ohne Wechsel: sonst misst man nur, dass Schlusslichter ohnehin wieder steigen.
        const vergleich = s.tabelle
          .filter((t) => !gewechselt.has(t.teamId) && Math.abs(gesamtPlatz(t) - start) <= 3)
          .map((t) => gesamtPlatz(t) - platzVon(spaeter, t.teamId))
          .filter(Number.isFinite);
        if (!vergleich.length) continue;
        mit.push(delta);
        ohne.push(mittel(vergleich));
        if (delta > 0) besser += 1;
        besserOhne += vergleich.filter((v) => v > 0).length / vergleich.length;
        vergleiche += 1;
      }
    }
    zeilen.push([`nach ${abstand} Saison(en)`, mit.length, zeige(mittel(mit)), zeige(mittel(ohne)), zeige(anteil(besser, vergleiche), 0), zeige(anteil(besserOhne, vergleiche), 0)]);
  }
  return {
    titel: "3. Trainer-/Managerwechsel: wird der Klub danach besser?",
    tabellen: [{ titel: "Plaetze gutgemacht (Gesamtplatz 1 bis 40), gegen Klubs mit gleichem Platz ohne Wechsel", kopf: ["Zeitraum", "Faelle", "mit Wechsel", "ohne Wechsel", "besser % mit", "besser % ohne"], zeilen }],
  };
}

export function ziele(d: WirkungDaten): Abschnitt {
  const gruppen: Record<string, Array<{ gm: number; platz: number; kauf: number; gehalt: number }>> = {};
  const jeSaison: Array<Array<string | number>> = [];
  for (const s of d.saisons) {
    const alle = d.ziele.filter((z) => saisonNr(z.seasonId) === s.nr && z.status !== "open");
    const verfehlt = alle.filter((z) => z.status !== "completed");
    jeSaison.push([s.nr, alle.length, zeige(anteil(verfehlt.length, alle.length), 0)]);
    const naechste = saisonVon(d, s.nr + 1);
    if (!naechste) continue;
    for (const [team, w] of gruppiere(alle, (z) => z.teamId)) {
      const q = w.filter((z) => z.status !== "completed").length / w.length;
      const name = q === 0 ? "alle erreicht" : q < 0.5 ? "unter der Haelfte verfehlt" : "Haelfte oder mehr verfehlt";
      const t = String(team);
      const platz = platzVon(s, t) - platzVon(naechste, t);
      if (!Number.isFinite(platz)) continue;
      const alt = s.tabelle.find((x) => x.teamId === t)!;
      const neu = naechste.tabelle.find((x) => x.teamId === t)!;
      (gruppen[name] ??= []).push({
        gm: d.managerWechsel.some((m) => m.teamId === t && saisonNr(m.seasonId) === s.nr + 1) ? 1 : 0,
        platz,
        kauf: d.transfers.filter((e) => e.transferType === "buy" && e.toTeamId === t && saisonNr(e.seasonId) === s.nr + 1).reduce((a, e) => a + (e.fee ?? 0), 0),
        gehalt: neu.gehalt - alt.gehalt,
      });
    }
  }
  return {
    titel: "4. Vorstandsziele: hat Verfehlen Folgen?",
    tabellen: [
      {
        titel: "Folgesaison nach Zielerfuellung",
        kopf: ["Gruppe", "Faelle", "Managerwechsel %", "Plaetze gutgemacht", "Abloesen gezahlt", "Gehaltssumme Aenderung"],
        zeilen: Object.entries(gruppen).sort().map(([n, w]) => [n, w.length, zeige(100 * mittel(w.map((x) => x.gm)), 0), zeige(mittel(w.map((x) => x.platz))), zeige(mittel(w.map((x) => x.kauf))), zeige(mittel(w.map((x) => x.gehalt)))]),
      },
      { titel: "Verfehlte Ziele je Saison", kopf: ["Saison", "Ziele", "nicht erreicht %"], zeilen: jeSaison },
    ],
  };
}

export function verlaengerungen(d: WirkungDaten): Abschnitt {
  const zeilen: Array<Array<string | number>> = [];
  const verbleib: Record<string, number> = {};
  const gruende: Record<string, number> = {};
  for (const s of d.saisons) {
    const alle = d.gescheitert.filter((x) => saisonNr(x.seasonId) === s.nr);
    const naechste = saisonVon(d, s.nr + 1);
    const jeSpieler = new Map(alle.map((x) => [x.playerId as string, x]));
    let gut = 0;
    let gutWeg = 0;
    for (const [id, x] of jeSpieler) {
      gruende[x.grund] = (gruende[x.grund] ?? 0) + 1;
      const kader = [...s.spieler].filter(([, p]) => p.teamId === x.teamId).sort((a, b) => b[1].marktwert - a[1].marktwert);
      // Der Spieler kann beim Sichern schon weg sein: verglichen wird mit dem fuenftwertvollsten des Klubs.
      const er = s.spieler.get(id);
      const top = er != null && kader.length >= 5 && er.marktwert >= kader[4]![1].marktwert;
      if (top) gut += 1;
      if (!naechste) continue;
      const jetzt = naechste.spieler.get(id);
      const wo = !jetzt ? "nicht mehr in der Welt" : jetzt.teamId === x.teamId ? "doch noch im Klub" : jetzt.teamId ? "anderer Klub bei uns" : "Ausland oder ohne Klub";
      verbleib[wo] = (verbleib[wo] ?? 0) + 1;
      if (top && jetzt?.teamId !== x.teamId) gutWeg += 1;
    }
    zeilen.push([s.nr, jeSpieler.size, gut, naechste ? gutWeg : "-"]);
  }
  const summe = Object.values(verbleib).reduce((a, b) => a + b, 0);
  return {
    titel: "5. Gescheiterte Verlaengerungen: gehen zu viele Gute?",
    tabellen: [
      { titel: "Je Saison (Spieler, nicht Versuche)", kopf: ["Saison", "gescheitert", "davon unter den 5 Wertvollsten im Klub", "davon am Ende der Folgesaison weg"], zeilen },
      { titel: "Wo sie eine Saison spaeter sind", kopf: ["Verbleib", "Spieler", "%"], zeilen: Object.entries(verbleib).map(([k, v]) => [k, v, zeige(anteil(v, summe), 0)]) },
      { titel: "Gruende", kopf: ["Grund", "Faelle"], zeilen: Object.entries(gruende).sort((a, b) => b[1] - a[1]) },
    ],
  };
}

export function talente(d: WirkungDaten): Abschnitt {
  // Talente: bis 21 mit mindestens 100 Attributpunkten Luft bis zur Obergrenze, beim ersten Auftauchen. Verfolgt ueber 3 und 6 Saisons.
  const start = new Map<string, { s: Saison; p: Spieler }>();
  for (const s of d.saisons) {
    for (const [id, p] of s.spieler) {
      const a = d.alter(id, s.nr, p.leben);
      if (!start.has(id) && p.teamId && a != null && a <= 21 && (d.decke.get(id) ?? 0) - p.attribute >= 100) start.set(id, { s, p });
    }
  }
  const zeilen: Array<Array<string | number>> = [];
  for (const dauer of [3, 6]) {
    const gruppen: Record<string, number[]> = {};
    for (const [id, { s, p }] of start) {
      const ende = saisonVon(d, s.nr + dauer)?.spieler.get(id);
      if (!ende || ende.leben !== p.leben) continue;
      const gespielt = mittel(
        d.saisons.filter((x) => x.nr >= s.nr && x.nr < s.nr + dauer).map((x) => x.leistungen.find((l) => l.playerId === id)?.einsaetze ?? 0),
      );
      const name = gespielt >= 10 ? "regelmaessig gespielt" : "wenig gespielt";
      (gruppen[name] ??= []).push((ende.attribute - p.attribute) / (d.decke.get(id)! - p.attribute));
    }
    for (const [name, w] of Object.entries(gruppen).sort()) {
      zeilen.push([`nach ${dauer} Saisons`, name, w.length, zeige(100 * median(w), 0), zeige(anteil(w.filter((x) => x >= 0.75).length, w.length), 0), zeige(anteil(w.filter((x) => x <= 0).length, w.length), 0)]);
    }
  }

  // Scouting: Stufe des Scouting-Bueros beim Kauf gegen die Entwicklung des Gekauften zwei Saisons spaeter.
  const stufeIn = (team: string, nr: number) =>
    d.gebaeude.filter((e) => e.teamId === team && e.facilityId === "scouting_office" && saisonNr(e.seasonId) <= nr).reduce((a, e) => Math.max(a, Number(e.nextLevel ?? 0)), 0);
  const funde = new Set(d.scoutFunde.map((f) => `${f.teamId}|${f.playerId}`));
  const scout: Record<string, Array<{ klasse: number; mw: number; fund: number }>> = {};
  for (const e of d.transfers) {
    if (e.transferType !== "buy" || !e.toTeamId) continue;
    const nr = saisonNr(e.seasonId);
    const a = saisonVon(d, nr)?.spieler.get(e.playerId);
    const b = saisonVon(d, nr + 2)?.spieler.get(e.playerId);
    if (!a || !b || a.leben !== b.leben) continue;
    const stufe = stufeIn(e.toTeamId, nr);
    (scout[stufe === 0 ? "ohne Buero" : stufe === 1 ? "Stufe 1" : "Stufe 2 und mehr"] ??= []).push({ klasse: b.klasse - a.klasse, mw: b.marktwert - a.marktwert, fund: funde.has(`${e.toTeamId}|${e.playerId}`) ? 1 : 0 });
  }
  return {
    titel: "6. Scouting und Talente",
    tabellen: [
      { titel: "Anteil der Luecke zum Potenzial, der geschlossen wurde", kopf: ["Zeitraum", "Gruppe", "Talente", "Median %", "ab 75 % %", "kein Zuwachs %"], zeilen },
      {
        titel: "Kaeufe nach Scouting-Stufe, zwei Saisons spaeter",
        kopf: ["Scouting-Buero", "Kaeufe", "Eignungs-Zuwachs", "Marktwert-Zuwachs", "aus Scout-Fund (nur aktuelle Auftraege) %"],
        zeilen: Object.entries(scout).sort().map(([n, w]) => [n, w.length, zeige(mittel(w.map((x) => x.klasse)), 2), zeige(mittel(w.map((x) => x.mw))), zeige(100 * mittel(w.map((x) => x.fund)), 0)]),
      },
    ],
    hinweise: [`Talente im Blick (bis 21, mindestens 100 Attributpunkte Luft): ${start.size}. Die Obergrenze ist die von heute.`],
  };
}

export function disziplinen(d: WirkungDaten): Abschnitt {
  const werte = new Map<string, { e: number[]; wertung: number[]; punkte: number[] }>();
  for (const s of d.saisons) {
    for (const p of s.leistungen) {
      const sp = s.spieler.get(p.playerId);
      if (!sp) continue;
      for (const x of p.disziplinen) {
        const eignung = sp.eignung[x.id];
        if (eignung == null || !x.einsaetze) continue;
        let w = werte.get(x.id);
        if (!w) werte.set(x.id, (w = { e: [], wertung: [], punkte: [] }));
        w.e.push(eignung);
        w.wertung.push(x.wertung);
        w.punkte.push(x.punkte);
      }
    }
  }
  const zeilen = [...werte]
    .map(([id, w]) => {
      const a = korrelation(w.e, w.wertung);
      const b = korrelation(w.e, w.punkte);
      return [id, w.e.length, zeige(a, 2), zeige(b, 2), b < ZIEL_EIGNUNG_PUNKTE ? "unter Ziel" : ""] as Array<string | number>;
    })
    .sort((a, b) => Number(a[3]) - Number(b[3]));
  return {
    titel: "7. Disziplinen: setzt sich die Eignung durch?",
    tabellen: [{ titel: `Zusammenhang Eignung (1,0 = perfekt), Ziel Spielerpunkte rund ${ZIEL_EIGNUNG_PUNKTE}`, kopf: ["Disziplin", "Spieler-Saisons", "zur Wertung vor dem Spiel", "zu Spielerpunkten (aus dem Spiel)", ""], zeilen }],
    hinweise: ["„Wertung vor dem Spiel“ ist der Wert, mit dem ein Spieler antritt; die Arena-Leistung steckt erst in den Spielerpunkten. Einen Rohwert der Arena je Spieler speichert der Spielstand nicht."],
  };
}

export function kapitaeneBeziehungenAnsprachen(d: WirkungDaten, n: Notiz[]): Abschnitt {
  const tabellen: Tabelle[] = [];
  const mit: Array<{ prozent: number; pp: number }> = [];
  const ohne: Array<{ prozent: number; pp: number }> = [];
  let auftritte = 0;
  let mitBonus = 0;
  const bonus: number[] = [];
  const tage = new Map(notizen(n, "spieltag").map((t) => [`${t.saison}|${t.spieltag}`, t]));
  for (const s of d.saisons) {
    for (const a of s.auftritte) {
      auftritte += 1;
      if (a.kapitaen) {
        mitBonus += 1;
        bonus.push((100 * a.kapitaen) / Math.max(1, a.wert - a.kapitaen));
      }
    }
    const abw = abweichungen(s);
    for (const w of gruppiere(abw, (a) => `${a.spieltag}|${a.teamId}`).values()) {
      const kap = tage.get(`${s.nr}|${w[0]!.spieltag}`)?.kapitaene[w[0]!.teamId];
      if (!kap) continue;
      const dabei = w.some((a) => a.playerId === kap);
      (dabei ? mit : ohne).push(...w.filter((a) => a.playerId !== kap));
    }
  }
  tabellen.push({
    titel: "Kapitaen",
    kopf: ["Kennzahl", "Wert"],
    zeilen: [
      ["Auftritte mit spuerbarer Kapitaenswirkung %", zeige(anteil(mitBonus, auftritte), 1)],
      ["Wirkung auf die Wertung vor dem Spiel, Median %", zeige(median(bonus))],
      ...(mit.length && ohne.length ? [
            ["Mitspieler mit Kapitaen auf dem Feld: Wertung vor dem Spiel %", zeige(mittel(mit.map((x) => x.prozent)), 2)],
            ["Mitspieler ohne: Wertung vor dem Spiel %", zeige(mittel(ohne.map((x) => x.prozent)), 2)],
            ["Mitspieler mit Kapitaen: Spielerpunkte mehr/weniger", zeige(mittel(mit.map((x) => x.pp)), 2)],
            ["Mitspieler ohne: Spielerpunkte mehr/weniger", zeige(mittel(ohne.map((x) => x.pp)), 2)],
          ] : []),
    ],
  });

  // Zusammenhalt: schneiden Klubs mit besseren Beziehungen besser ab, als ihr Kaderwert erwarten laesst?
  const ende = notizen(n, "saisonende");
  const x: number[] = [];
  const y: number[] = [];
  for (const e of ende) {
    const s = saisonVon(d, e.saison);
    if (!s) continue;
    const nachWert = [...s.tabelle].sort((a, b) => b.kaderwert - a.kaderwert).map((t) => t.teamId);
    for (const t of s.tabelle) {
      const z = e.zusammenhalt[t.teamId];
      if (z == null) continue;
      x.push(z);
      y.push(nachWert.indexOf(t.teamId) + 1 - gesamtPlatz(t));
    }
  }
  tabellen.push({ titel: "Beziehungen", kopf: ["Kennzahl", "Wert"], zeilen: [["Klub-Saisons", x.length], ["Zusammenhang Zusammenhalt zu „Platz besser als der Kaderwert“", zeige(korrelation(x, y), 2)]] });

  const ansprachen = ende.flatMap((e) => e.ansprachen.map((a) => ({ ...a, saison: e.saison })));
  const abwJe = new Map(d.saisons.map((s) => [s.nr, new Map(abweichungen(s).map((a) => [`${a.spieltag}|${a.playerId}`, a]))]));
  const jeTon = gruppiere(ansprachen, (a: Obj) => a.ton);
  tabellen.push({
    titel: "Ansprachen: Leistung am selben Spieltag",
    kopf: ["Ton", "Ansprachen", "gespielt", "Wertung vor dem Spiel %", "Spielerpunkte mehr/weniger"],
    zeilen: [...jeTon].map(([ton, w]) => {
      const p = (w as Obj[]).map((a) => abwJe.get(a.saison)?.get(`${a.matchdayId}|${a.playerId}`)).filter((v): v is NonNullable<typeof v> => v != null);
      return [ton, w.length, p.length, zeige(mittel(p.map((x) => x.prozent)), 2), zeige(mittel(p.map((x) => x.pp)), 2)];
    }),
  });
  const ansagen = ende.flatMap((e) => e.ansagen);
  const derbys = ende.flatMap((e) => e.derbys);
  tabellen.push({
    titel: "Ansagen und Derbys",
    kopf: ["Kennzahl", "Wert"],
    zeilen: [
      ...[...gruppiere(ansagen, (a: Obj) => a.ergebnis)].map(([k, w]) => [`Ansage „${k}“ (Fans im Mittel ${zeige(mittel((w as Obj[]).map((a) => Number(a.fans ?? 0))))})`, w.length]),
      ...[...gruppiere(derbys, (a: Obj) => a.ausgang)].map(([k, w]) => [`Derby ${k} (Moral ${zeige(mittel((w as Obj[]).map((a) => Number(a.moral ?? 0))))})`, w.length]),
    ],
  });
  return {
    titel: "8. Kapitaene, Beziehungen, Ansprachen",
    tabellen,
    hinweise: ende.every((e) => e.nachgetragen) ? ["Alter Lauf: nur die letzte Saison, nachtraeglich aus dem Endstand. Kader und Beziehungen sind die von danach."] : [],
  };
}

export function ausland(d: WirkungDaten, n: Notiz[]): Abschnitt {
  const ende = notizen(n, "saisonende").filter((e) => !e.nachgetragen).sort((a, b) => a.saison - b.saison) as SaisonNotiz[];
  const gruppen = [...new Set(ende.flatMap((e) => Object.keys(e.staerke)))].sort();
  const gebiete = [...new Set(d.auslandVerlauf.map((v) => v.k))].sort();
  const saisons = [...new Set(d.auslandVerlauf.map((v) => v.saison))].sort((a, b) => a - b);
  return {
    titel: "9. Ausland: bleiben die anderen Ligen aehnlich stark?",
    tabellen: [
      ...(ende.length
        ? [{ titel: "Attributsumme der 11 Besten je Klub, Mittel je Liga", kopf: ["Liga", ...ende.map((e) => `S${e.saison}`)], zeilen: gruppen.map((g) => [g, ...ende.map((e) => e.staerke[g] ?? "-")]) }]
        : []),
      {
        titel: "Auslandsgebiete: Vermoegen / Kadergroesse / Gehaltsquote %",
        kopf: ["Gebiet", ...saisons.map((s) => `S${s}`)],
        zeilen: gebiete.map((k) => [
          k,
          ...saisons.map((s) => {
            const v = d.auslandVerlauf.find((x) => x.k === k && x.saison === s);
            return v ? `${r(v.vermoegen, 0)} / ${r(v.kaderSchnitt)} / ${r(100 * v.gehaltsquote, 0)}` : "-";
          }),
        ]),
      },
    ],
    hinweise: ende.length ? [] : ["Die Staerke je Auslandsliga und Saison schreibt erst der naechste Messlauf mit."],
  };
}

export function geld(d: WirkungDaten): Abschnitt {
  const EINNAHMEN = ["sponsorBasis", "tvGeld", "tickets", "dauerkarten", "marketing", "gebaeudeEinnahme"];
  const AUSGABEN = ["gehalt", "gebaeudeUnterhalt", "rangAbschlag"];
  const zeilen: Array<Array<string | number>> = [];
  const kader: Array<Array<string | number>> = [];
  const kaeufe: Array<Array<string | number>> = [];
  for (const s of d.saisons) {
    const fin = d.finanzen.filter((f) => saisonNr(f.seasonId) === s.nr);
    const tr = d.transfers.filter((t) => saisonNr(t.seasonId) === s.nr);
    for (const liga of [...new Set(s.tabelle.map((t) => t.liga))].sort()) {
      const teams = new Set(s.tabelle.filter((t) => t.liga === liga).map((t) => t.teamId));
      const eigene = fin.filter((f) => teams.has(f.teamId));
      const je = (k: string) => eigene.reduce((a, f) => a + Number(f[k] ?? 0), 0) / Math.max(1, teams.size);
      zeilen.push([s.nr, liga, ...EINNAHMEN.map((k) => r(je(k))), ...AUSGABEN.map((k) => r(je(k))), r(je("cashDelta"))]);
      const summe = (w: Obj[]) => w.reduce((a, t) => a + Number(t.marketValue ?? 0), 0) / Math.max(1, teams.size);
      const rein = tr.filter((t) => t.transferType === "buy" && teams.has(t.toTeamId));
      const raus = tr.filter((t) => t.transferType === "sell" && teams.has(t.fromTeamId));
      kader.push([s.nr, liga, r(summe(rein)), r(summe(raus)), r(summe(rein) - summe(raus))]);
    }
    const mitAbloese = tr.filter((t) => t.transferType === "buy" && Number(t.fee ?? 0) > 0 && Number(t.marketValue ?? 0) > 0);
    kaeufe.push([s.nr, tr.filter((t) => t.transferType === "buy").length, mitAbloese.length, zeige(median(mitAbloese.map((t) => t.fee / t.marketValue)), 2)]);
  }
  return {
    titel: "Zusatz: Geld und Transfers",
    tabellen: [
      { titel: "Je Klub und Saison im Liga-Mittel (spieltagFinanzen, ohne Transfers und Praemien)", kopf: ["Saison", "Liga", "Sponsor", "TV", "Tickets", "Dauerk.", "Marketing", "Gebaeude", "Gehalt", "Unterhalt", "Rangabschlag", "Saldo"], zeilen },
      { titel: "Kaderwert gekommen gegen gegangen (Marktwert je Klub)", kopf: ["Saison", "Liga", "gekommen", "gegangen", "Saldo"], zeilen: kader },
      { titel: "Kaeufe mit Abloese", kopf: ["Saison", "Kaeufe", "mit Abloese", "Abloese zu Marktwert, Median"], zeilen: kaeufe },
    ],
  };
}

export function starsUndRollen(d: WirkungDaten): Abschnitt {
  const gehalt: Array<Array<string | number>> = [];
  const rollen: Array<Array<string | number>> = [];
  for (const s of d.saisons) {
    const vor = saisonVon(d, s.nr - 1);
    const stars: number[] = [];
    const rest: number[] = [];
    for (const p of s.leistungen) {
      if (p.marktwert <= 0 || p.gehalt <= 0) continue;
      const alt = vor?.spieler.get(p.playerId)?.marktwert;
      const gewachsen = p.marktwert >= 40 && alt != null && alt > 0 && p.marktwert >= 1.25 * alt;
      (gewachsen ? stars : rest).push(p.gehalt / p.marktwert);
    }
    if (vor) gehalt.push([s.nr, stars.length, zeige(median(stars), 2), rest.length, zeige(median(rest), 2)]);
    let beste = 0;
    let klein = 0;
    const namen: Record<string, number> = {};
    for (const w of gruppiere(s.leistungen, (p) => p.teamId).values()) {
      for (const p of [...w].sort((a, b) => b.marktwert - a.marktwert).slice(0, 3)) {
        if (!p.rolle) continue;
        beste += 1;
        namen[p.rolle] = (namen[p.rolle] ?? 0) + 1;
        if (["rotation", "reserve", "prospect"].includes(p.rolle)) klein += 1;
      }
    }
    rollen.push([s.nr, beste, zeige(anteil(klein, beste), 0), Object.entries(namen).map(([k, v]) => `${k} ${v}`).join(", ")]);
  }
  return {
    titel: "Zusatz: Gehalt gewachsener Stars, Vertragsrolle gegen Marktwert",
    tabellen: [
      { titel: "Gehalt zu Marktwert (gewachsen = ab 40 C und mindestens 25 % mehr als im Vorjahr)", kopf: ["Saison", "gewachsene Stars", "Verhaeltnis", "andere", "Verhaeltnis"], zeilen: gehalt },
      { titel: "Die drei wertvollsten je Klub: zugesagte Rolle", kopf: ["Saison", "Spieler", "nur Rotation oder weniger %", "Rollen"], zeilen: rollen },
    ],
  };
}

export function gebaeude(d: WirkungDaten): Abschnitt {
  const zeilen: Array<Array<string | number>> = [];
  const stufen = new Map<string, number>();
  const ereignisse = gruppiere(d.gebaeude.filter((e) => e.facilityId !== "stadium"), (e) => saisonNr(e.seasonId));
  for (const s of d.saisons) {
    for (const e of (ereignisse.get(s.nr) ?? []) as Obj[]) stufen.set(`${e.teamId}|${e.facilityId}`, Number(e.nextLevel ?? 0));
    const summe = (team: string) => [...stufen].filter(([k]) => k.startsWith(`${team}|`)).reduce((a, [, v]) => a + v, 0);
    const z: Array<string | number> = [s.nr];
    for (const liga of ["liga1", "liga2"]) {
      const t = s.tabelle.filter((x) => x.liga === liga).sort((a, b) => a.rang - b.rang);
      const halb = Math.ceil(t.length / 2);
      z.push(zeige(mittel(t.slice(0, halb).map((x) => summe(x.teamId)))), zeige(mittel(t.slice(halb).map((x) => summe(x.teamId)))));
    }
    zeilen.push(z);
  }
  return {
    titel: "Zusatz: Gebaeude je Ligahaelfte",
    tabellen: [{ titel: "Summe der Gebaeudestufen ohne Stadion je Klub", kopf: ["Saison", "L1 oben", "L1 unten", "L2 oben", "L2 unten"], zeilen }],
  };
}

export function verletzungen(d: WirkungDaten, n: Notiz[]): Abschnitt {
  const zeilen = d.saisons.map((s) => {
    const jeKlub = new Map<string, number>();
    for (const v of s.verletzungen) jeKlub.set(v.teamId, (jeKlub.get(v.teamId) ?? 0) + v.spieltage);
    const t = [...s.tabelle].sort((a, b) => (jeKlub.get(a.teamId) ?? 0) - (jeKlub.get(b.teamId) ?? 0));
    const viertel = Math.floor(t.length / 4);
    const platz = (w: Tabellenzeile[]) => zeige(mittel(w.map(gesamtPlatz)));
    const arten = gruppiere(s.verletzungen, (v) => v.schwere);
    return [s.nr, s.verletzungen.length, [...arten].map(([k, w]) => `${k} ${w.length}`).join(", "), s.verletzungen.reduce((a, v) => a + v.spieltage, 0), platz(t.slice(0, viertel)), platz(t.slice(-viertel))];
  });
  const leiden = notizen(n, "saisonende").map((e) => {
    const s = saisonVon(d, e.saison);
    const betroffen = new Set(e.leiden.map((l) => l.playerId));
    const p = (s?.leistungen ?? []).filter((x) => betroffen.has(x.playerId));
    const rest = (s?.leistungen ?? []).filter((x) => !betroffen.has(x.playerId));
    const je = (w: typeof p) => zeige(mittel(w.filter((x) => x.einsaetze).map((x) => x.punkte / x.einsaetze)), 2);
    return [e.saison, e.leiden.filter((l) => l.art === "neu").length, e.leiden.filter((l) => l.art !== "neu").length, betroffen.size, je(p), je(rest)];
  });
  return {
    titel: "Zusatz: Verletzungen und Leiden samt Wirkung",
    tabellen: [
      { titel: "Verletzungen und Platz der Klubs mit den wenigsten und meisten Ausfalltagen", kopf: ["Saison", "Verletzungen", "Schwere", "Ausfall-Spieltage", "Platz: wenigste Ausfaelle (Viertel)", "Platz: meiste"], zeilen },
      ...(leiden.length ? [{ titel: "Leiden", kopf: ["Saison", "neu", "andere Ereignisse", "Betroffene", "PP je Einsatz Betroffene", "uebrige"], zeilen: leiden }] : []),
    ],
  };
}

/** Saisons ohne Vorstandspraemien oder ohne Luxussteuer. Bis zum Wirtschaftsfaktor 0,88 faellt laut Regel keine Steuer an: keine Warnung. */
export function warnungen(d: WirkungDaten): string[] {
  const aus: string[] = [];
  for (const s of d.saisons) {
    const abgabefrei = s.faktor != null && apronKonjunkturhebel(s.faktor) === 0;
    if (!abgabefrei && !d.apron.some((a) => saisonNr(a.seasonId) === s.nr && a.kind === "levy")) aus.push(`Saison ${s.nr}: KEINE Luxussteuer gebucht.`);
    if (!d.praemien.some((a) => saisonNr(a.seasonId) === s.nr)) aus.push(`Saison ${s.nr}: KEINE Vorstandspraemien gebucht.`);
  }
  return aus;
}

export function werteAus(d: WirkungDaten, n: Notiz[]): Abschnitt[] {
  return [
    moral(d, n),
    leihen(d),
    trainerwechsel(d),
    ziele(d),
    verlaengerungen(d),
    talente(d),
    disziplinen(d),
    kapitaeneBeziehungenAnsprachen(d, n),
    ausland(d, n),
    geld(d),
    starsUndRollen(d),
    gebaeude(d),
    verletzungen(d, n),
  ];
}

export function alsMarkdown(abschnitte: Abschnitt[], warnliste: string[]): string {
  const tabelle = (t: Tabelle) => [`**${t.titel}**`, "", `| ${t.kopf.join(" | ")} |`, `|${t.kopf.map(() => "---").join("|")}|`, ...t.zeilen.map((z) => `| ${z.join(" | ")} |`), ""].join("\n");
  return [
    "# Wirkungs-Tracking",
    "",
    warnliste.length ? `## WARNUNG\n\n${warnliste.map((w) => `- ${w}`).join("\n")}\n` : "Keine Saison mit fehlender Luxussteuer oder fehlenden Vorstandspraemien.\n",
    ...abschnitte.map((a) => [`## ${a.titel}`, "", ...(a.hinweise ?? []).map((h) => `> ${h}\n`), ...a.tabellen.map(tabelle)].join("\n")),
  ].join("\n");
}
