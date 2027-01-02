/**
 * REITER „WARUM“ DER ERGEBNISSEITE (Chris 22.12.): aus den Zerlegungen beider Seiten die Vergleichszeilen (größter Grund zuerst) und den
 * einen Satz zum Hauptgrund. Rein: kein React, keine Wertung.
 *
 * Nebel (Scouting): die Stärke eines fremden Teams steht nur als Spanne da, der Team-Wert entsteht AUS der Spanne (nie aus der genauen
 * Summe), die übrigen Posten des Gegners nur ganzzahlig. Der Hauptgrund folgt dagegen immer den gespeicherten Werten.
 */
import type { WarumKarte, WarumSpieler, WarumTeamDaten } from "@/lib/foundation/battle-arena/arena-warum-daten";

export type WarumSeite = { teamId: string; name: string; kurz: string; daten: WarumTeamDaten; spieler: WarumSpieler[] };

export type WarumZeile = {
  id: "staerke" | "form" | "kapitaen" | "ermuedung" | "verletzung" | "rest" | "summe";
  titel: string;
  links: string;
  rechts: string;
  /** Links/rechts ist eine Spanne (Nebel) bzw. ein Name statt einer Zahl. */
  linksArt: "zahl" | "spanne" | "text";
  rechtsArt: "zahl" | "spanne" | "text";
  /** Unterschied aus Sicht des Betrachters als Spanne [von, bis] (bei genauen Werten von = bis). */
  diff: [number, number];
  diffText: string;
  diffTon: "plus" | "minus" | "null";
  /** Zeilen der Einzelheiten beim Drüberfahren; `titel` fett. */
  info: Array<{ titel: string | null; text: string }>;
};

export type WarumErgebnis = {
  kopf: string;
  satz: string;
  /** `true`: die Werte gingen in die Simulation; sonst Punkte-Rechnung. */
  simulation: boolean;
  zeilen: WarumZeile[];
  summe: WarumZeile;
  /** Skala der Balken: größter Unterschied aller Zeilen (mindestens 20). */
  skala: number;
  karten: { links: WarumKarte[]; rechts: WarumKarte[] };
};

const MINUS = "−";
const FARBE: Record<string, string> = { red: "Rot", green: "Grün", blue: "Blau", yellow: "Gelb" };
export const kartenFarbName = (f: string) => FARBE[f] ?? f;

const de = (n: number, stellen = 1) => Math.abs(n).toFixed(stellen).replace(".", ",");
export const warumZahl = (n: number, stellen = 1) => `${n < 0 && de(n, stellen) !== de(0, stellen) ? MINUS : ""}${de(n, stellen)}`;
export const warumPlus = (n: number, stellen = 1) => (de(n, stellen) === de(0, stellen) ? "±0" : `${n > 0 ? "+" : MINUS}${de(n, stellen)}`);

type Werte = { staerke: number; form: number; kapitaen: number; ermuedung: number; verletzung: number; rest: number; gesamt: number };

function werteVon(d: WarumTeamDaten): Werte {
  const t = d.teile;
  if (t) {
    return {
      staerke: t.staerke,
      form: t.form + t.karte,
      kapitaen: t.kapitaen,
      ermuedung: t.ermuedung,
      verletzung: t.verletzung,
      rest: t.rolle + t.moral + t.uebrige,
      gesamt: t.gesamt,
    };
  }
  const a = d.alt!;
  return { staerke: a.staerke, form: a.form, kapitaen: 0, ermuedung: 0, verletzung: 0, rest: a.gesamt - a.staerke - a.form, gesamt: a.gesamt };
}

type Fassung = {
  seite: WarumSeite;
  w: Werte;
  nebel: boolean;
  staerke: [number, number];
  /** Gezeigte Posten (bei Nebel ganzzahlig). */
  z: Werte;
  gesamt: [number, number];
};

function fasse(seite: WarumSeite, eigen: boolean): Fassung {
  const w = werteVon(seite.daten);
  // Ohne bekannte Aufstellung eines fremden Teams lieber grob als genau.
  const nebel = !eigen && (seite.spieler.length === 0 || seite.spieler.some((s) => !s.eignung || !s.eignung.exakt));
  if (!nebel) return { seite, w, nebel, staerke: [w.staerke, w.staerke], z: w, gesamt: [w.gesamt, w.gesamt] };
  const bekannt = seite.spieler.length > 0 && seite.spieler.every((s) => s.eignung);
  const von = bekannt ? Math.round(seite.spieler.reduce((a, s) => a + s.eignung!.von, 0)) : 0;
  const bis = bekannt ? Math.round(seite.spieler.reduce((a, s) => a + s.eignung!.bis, 0)) : 100 * Math.max(1, seite.spieler.length);
  const z: Werte = {
    staerke: 0,
    form: Math.round(w.form),
    kapitaen: Math.round(w.kapitaen),
    ermuedung: Math.round(w.ermuedung),
    verletzung: Math.round(w.verletzung),
    rest: Math.round(w.rest),
    gesamt: 0,
  };
  const posten = z.form + z.kapitaen + z.ermuedung + z.verletzung + z.rest;
  return { seite, w, nebel, staerke: [von, bis], z, gesamt: [Math.round(von + posten), Math.round(bis + posten)] };
}

/** Ohne Binde in der Aufstellung kann trotzdem der Saison-Kapitän wirken: dann nicht „nicht gesetzt“ sagen. */
const kapitaenName = (f: Fassung) => f.seite.daten.kapitaen ?? (Math.abs(f.z.kapitaen) >= 0.05 ? "Team-Kapitän" : "nicht gesetzt");

const spanne = (s: [number, number]) => `${warumZahl(s[0], 0)}–${warumZahl(s[1], 0)}`;

/** Spieler einer Seite als „Name 72 · Name 40–50“. */
function eignungListe(s: WarumSeite): string {
  return s.spieler
    .map((p) => `${p.name} ${p.eignung ? (p.eignung.exakt ? Math.round(p.eignung.von) : `${p.eignung.von}–${p.eignung.bis}`) : "?"}`)
    .join(" · ");
}

function kartenSatz(k: WarumKarte[]): string {
  if (!k.length) return "keine Formkarte gelegt";
  return k.map((c) => `${c.wert < 0 ? "Minuskarte" : "Pluskarte"} ${kartenFarbName(c.farbe)} ${warumPlus(c.wert, 0)} (${c.spieler})`).join(", ");
}

/** Anteile je Spieler, nur für Seiten ohne Nebel (fremde Punkte ließen auf die Eignung schließen). */
function jeSpieler(f: Fassung, wert: (s: NonNullable<NonNullable<WarumTeamDaten["teile"]>["spieler"]>[number]) => number): string {
  if (f.nebel) return "";
  const namen = new Map(f.seite.spieler.map((s) => [s.playerId, s.name] as const));
  return (f.seite.daten.teile?.spieler ?? [])
    .filter((s) => Math.abs(wert(s)) >= 0.05)
    .map((s) => `${namen.get(s.playerId) ?? "?"} ${warumPlus(wert(s))}`)
    .join(" · ");
}

function diffSpanne(mein: [number, number], fremd: [number, number]): [number, number] {
  return [mein[0] - fremd[1], mein[1] - fremd[0]];
}

/**
 * Der Unterschied in Worten, ohne Minus vor dem Vorteil des anderen („22,4 Vorteil Gegner“, nicht „−22,4 für den Gegner“). Reicht die
 * Spanne über null, steht sie neutral aus Sicht des Betrachters da („unklar, −10 bis +20 aus deiner Sicht“).
 */
function diffWorte(d: [number, number], wir: string, sie: string, sicht: string): { text: string; ton: WarumZeile["diffTon"] } {
  const wer = (v: number) => ({ text: v > 0 ? wir : sie, ton: (v > 0 ? "plus" : "minus") as WarumZeile["diffTon"] });
  const mitte = (d[0] + d[1]) / 2;
  if (Math.abs(d[1] - d[0]) < 0.5) {
    if (Math.abs(mitte) < 0.05) return { text: "kein Unterschied", ton: "null" };
    return { text: `${warumZahl(Math.abs(mitte))} Vorteil ${wer(mitte).text}`, ton: wer(mitte).ton };
  }
  const von = Math.round(d[0]);
  const bis = Math.round(d[1]);
  if (von < 0 && bis > 0) return { text: `unklar, ${warumPlus(von, 0)} bis ${warumPlus(bis, 0)} ${sicht}`, ton: "null" };
  if (von === 0 && bis === 0) return { text: "kein Unterschied", ton: "null" };
  const [klein, gross] = [Math.abs(von), Math.abs(bis)].sort((x, y) => x - y);
  const spanne = klein === gross ? String(klein) : `${klein} bis ${gross}`;
  return { text: `${spanne} Vorteil ${wer(von + bis).text}`, ton: wer(von + bis).ton };
}

export type WarumEingabe = {
  /** Heim bzw. das zuerst genannte Team (steht links). */
  links: WarumSeite;
  rechts: WarumSeite;
  /** Seite des gesteuerten Teams; `null`, wenn es nicht spielt. */
  ich: "links" | "rechts" | null;
  /** Wer gewonnen hat; `null`, wenn offen. */
  ausgang: "links" | "rechts" | "remis" | null;
  /** Vierergruppe: Platz des Betrachters. */
  platz?: { eigen: number; von: number } | null;
  disziplin: string;
};

export function baueWarum(e: WarumEingabe): WarumErgebnis | null {
  if ((!e.links.daten.teile && !e.links.daten.alt) || (!e.rechts.daten.teile && !e.rechts.daten.alt)) return null;
  // Ein fremdes Team ohne vollständige Aufstellung ließe sich nicht als ehrliche Spanne zeigen.
  if ((["links", "rechts"] as const).some((x) => x !== e.ich && (!e[x].spieler.length || e[x].spieler.some((s) => !s.eignung)))) return null;
  const blickLinks = e.ich !== "rechts";
  const l = fasse(e.links, e.ich === "links");
  const r = fasse(e.rechts, e.ich === "rechts");
  const [mein, fremd] = blickLinks ? [l, r] : [r, l];
  const dabei = e.ich !== null;
  const wir = dabei ? "für dich" : mein.seite.kurz;
  const sie = dabei ? "Gegner" : fremd.seite.kurz;
  const sicht = dabei ? "aus deiner Sicht" : `aus Sicht ${mein.seite.kurz}`;
  const simulation = l.seite.daten.teile?.quelle === "arena" && r.seite.daten.teile?.quelle === "arena";
  const alt = !l.seite.daten.teile || !r.seite.daten.teile;

  const zeile = (
    id: WarumZeile["id"],
    titel: string,
    wert: (f: Fassung) => [number, number],
    zeigen: (f: Fassung) => { text: string; art: WarumZeile["linksArt"] },
    info: WarumZeile["info"],
  ): WarumZeile => {
    const diff = diffSpanne(wert(mein), wert(fremd));
    const worte = diffWorte(diff, wir, sie, sicht);
    const li = zeigen(l);
    const re = zeigen(r);
    return { id, titel, links: li.text, rechts: re.text, linksArt: li.art, rechtsArt: re.art, diff, diffText: worte.text, diffTon: worte.ton, info };
  };
  const punkt = (v: (w: Werte) => number) => (f: Fassung): [number, number] => [v(f.z), v(f.z)];
  const zahlZelle = (v: (w: Werte) => number) => (f: Fassung) => ({ text: warumPlus(v(f.z), f.nebel ? 0 : 1), art: "zahl" as const });
  const beide = (fn: (f: Fassung) => string) => [mein, fremd].map((f) => ({ titel: f.seite.name, text: fn(f) }));
  const nebelHinweis = l.nebel || r.nebel ? [{ titel: null, text: "Fremde Spieler kennst du nur als Spanne, deshalb steht auch hier eine Spanne." }] : [];

  const zeilen: WarumZeile[] = [
    zeile(
      "staerke",
      "Stärke der Aufstellung",
      (f) => f.staerke,
      (f) => (f.nebel ? { text: spanne(f.staerke), art: "spanne" } : { text: warumZahl(f.staerke[0]), art: "zahl" }),
      [{ titel: null, text: `Summe der Eignung für ${e.disziplin}.` }, ...beide((f) => eignungListe(f.seite)), ...nebelHinweis],
    ),
    zeile(
      "form",
      "Form und Formkarten",
      punkt((w) => w.form),
      zahlZelle((w) => w.form),
      beide((f) => {
        const t = f.seite.daten.teile;
        const karte = t && !f.nebel ? ` (Formkarte ${warumPlus(t.karte)}, Form ${warumPlus(t.form)})` : "";
        const spieler = jeSpieler(f, (s) => s.form + s.karte);
        return `${warumPlus(f.z.form, f.nebel ? 0 : 1)}${karte}: ${kartenSatz(f.seite.daten.karten)}.${spieler ? ` Je Spieler: ${spieler}.` : ""}`;
      }),
    ),
  ];
  if (!alt) {
    zeilen.push(
      zeile(
        "kapitaen",
        "Kapitän",
        punkt((w) => w.kapitaen),
        (f) => ({ text: kapitaenName(f), art: "text" }),
        beide((f) => (f.seite.daten.kapitaen || Math.abs(f.z.kapitaen) >= 0.05 ? `${kapitaenName(f)}: ${warumPlus(f.z.kapitaen, f.nebel ? 0 : 1)}.` : "Kein Kapitän gesetzt.")),
      ),
    );
    for (const [id, titel, v, satz] of [
      ["ermuedung", "Erschöpfung", (w: Werte) => w.ermuedung, "Abzug für müde Beine"],
      ["verletzung", "Verletzung", (w: Werte) => w.verletzung, "Wer sich verletzt, bringt nur die Hälfte"],
    ] as const) {
      if (Math.abs(v(mein.z)) < 0.5 && Math.abs(v(fremd.z)) < 0.5) continue;
      zeilen.push(
        zeile(id, titel, punkt(v), zahlZelle(v), [
          { titel: null, text: `${satz}.` },
          ...beide((f) => {
            const spieler = id === "verletzung" ? jeSpieler(f, (s) => s.verletzung) : "";
            return `${warumPlus(v(f.z), f.nebel ? 0 : 1)}${spieler ? `: ${spieler}` : ""}`;
          }),
        ]),
      );
    }
  }
  zeilen.push(
    zeile(
      "rest",
      "Rolle und Übriges",
      punkt((w) => w.rest),
      zahlZelle((w) => w.rest),
      alt
        ? [{ titel: null, text: "Der Rest zwischen Eignung, Form und Team-Wert (Rollen, Kapitän und Weiteres). Für ältere Spiele nicht einzeln gespeichert." }]
        : beide((f) => {
            const t = f.seite.daten.teile!;
            if (f.nebel) return `${warumPlus(f.z.rest, 0)} insgesamt`;
            const rollen = jeSpieler(f, (s) => s.rolle);
            return `Rolle ${warumPlus(t.rolle)} · Moral ${warumPlus(t.moral)} · Übriges ${warumPlus(t.uebrige)}${rollen ? `. Rolle je Spieler: ${rollen}` : ""}`;
          }),
    ),
  );
  // Reihenfolge wie der Hauptgrund: nach den gespeicherten Werten, nicht nach der Mitte der gezeigten Spanne.
  const rangfolge: string[] = gruende(mein, fremd).map((g) => g.id);
  zeilen.sort((a, b) => rangfolge.indexOf(a.id) - rangfolge.indexOf(b.id));
  const summe = zeile(
    "summe",
    "Team-Wert",
    (f) => f.gesamt,
    (f) => (f.nebel ? { text: spanne(f.gesamt), art: "spanne" } : { text: warumZahl(f.gesamt[0]), art: "zahl" }),
    [{ titel: null, text: simulation ? "So stark sind beide Aufstellungen in die Simulation gegangen." : "Daraus wird dieses Spiel gewertet." }],
  );
  const skala = Math.max(20, ...[...zeilen, summe].flatMap((z) => z.diff.map(Math.abs)));
  return {
    // Nebensätze nur über Posten, deren gezeigte Spanne die Richtung ohnehin hergibt (sonst verriete der Satz die Eignung).
    ...urteilSatz(e, mein, fremd, simulation, new Set([...zeilen, summe].filter((z) => z.diff[0] < 0 && z.diff[1] > 0).map((z) => z.id))),
    simulation,
    zeilen,
    summe,
    skala,
    karten: { links: e.links.daten.karten, rechts: e.rechts.daten.karten },
  };
}

// ------------------------------------------------------------ Hauptgrund ------------------------------------------------------------

type Grund = { id: "staerke" | "form" | "kapitaen" | "ermuedung" | "verletzung" | "rest"; diff: number };

/** Unterschiede aus den gespeicherten (genauen) Werten, aus Sicht des Betrachters. */
function gruende(mein: Fassung, fremd: Fassung): Grund[] {
  const ids = ["staerke", "form", "kapitaen", "ermuedung", "verletzung", "rest"] as const;
  return ids.map((id) => ({ id, diff: mein.w[id] - fremd.w[id] })).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
}

const WORT: Record<Grund["id"], string> = {
  staerke: "bei der Stärke der Aufstellung",
  form: "bei Form und Formkarten",
  kapitaen: "beim Kapitän",
  ermuedung: "bei der Frische",
  verletzung: "weil beim anderen Team eine Verletzung wog",
  rest: "bei Rolle, Moral und Übrigem",
};

function hauptSatz(g: Grund, vorn: { name: string; du: boolean }, anteil: number): string {
  const wer = vorn.du ? "Deine Aufstellung" : vorn.name;
  switch (g.id) {
    case "staerke":
      return `${wer} war ${anteil > 0.15 ? "klar" : "etwas"} stärker besetzt.`;
    case "form":
      return `Form und Formkarten sprachen für ${vorn.du ? "dich" : vorn.name}.`;
    case "kapitaen":
      return vorn.du ? "Dein Kapitän hat den Unterschied gemacht." : `Der Kapitän von ${vorn.name} hat den Unterschied gemacht.`;
    case "ermuedung":
      return vorn.du ? "Deine Spieler waren frischer." : `Die Spieler von ${vorn.name} waren frischer.`;
    case "verletzung":
      return vorn.du ? "Beim Gegner fiel eine Verletzung ins Gewicht." : `Eine Verletzung hat das andere Team gebremst.`;
    default:
      return vorn.du ? "Dein Vorsprung lag bei Rolle, Moral und Übrigem." : `${vorn.name} lag bei Rolle, Moral und Übrigem vorn.`;
  }
}

/** Was sichtbar für eine Seite sprach, ohne zu behaupten, es habe entschieden. `du` = das eigene Team. */
function sprachFuer(g: Grund, vorn: { name: string; du: boolean }): string {
  const wer = vorn.du ? "Deine" : null;
  switch (g.id) {
    case "staerke":
      return wer ? "Deine Aufstellung war stärker besetzt" : `${vorn.name} war stärker besetzt`;
    case "form":
      return `Form und Formkarten sprachen für ${vorn.du ? "dich" : vorn.name}`;
    case "kapitaen":
      return vorn.du ? "Beim Kapitän lagst du vorn" : `Beim Kapitän lag ${vorn.name} vorn`;
    case "ermuedung":
      return wer ? "Deine Spieler waren frischer" : `Die Spieler von ${vorn.name} waren frischer`;
    case "verletzung":
      return vorn.du ? "Beim Gegner fiel eine Verletzung ins Gewicht" : "Eine Verletzung hat das andere Team gebremst";
    default:
      return vorn.du ? "Bei Rolle, Moral und Übrigem lagst du vorn" : `Bei Rolle, Moral und Übrigem lag ${vorn.name} vorn`;
  }
}

const VORTEIL: Record<Grund["id"], { der: "die" | "der"; was: string }> = {
  staerke: { der: "die", was: "stärkere Aufstellung" },
  form: { der: "der", was: "Vorteil bei Form und Formkarten" },
  kapitaen: { der: "der", was: "Vorteil beim Kapitän" },
  ermuedung: { der: "der", was: "Vorteil bei der Frische" },
  verletzung: { der: "der", was: "Vorteil durch die Verletzung" },
  rest: { der: "der", was: "Vorteil bei Rolle, Moral und Übrigem" },
};

/** „Deine bessere Form hat nicht gereicht.“ — ein Vorteil der unterlegenen Seite, ausdrücklich als zu wenig. */
function reichteNicht(g: Grund, verlierer: { name: string; du: boolean }, ichSpiele: boolean): string {
  const v = VORTEIL[g.id];
  if (verlierer.du) return `Dein${v.der === "die" ? "e" : ""} ${v.was} hat nicht gereicht.`;
  const von = ichSpiele ? "des Gegners" : `von ${verlierer.name}`;
  return `${v.der === "die" ? "Die" : "Der"} ${v.was} ${von} hat nicht gereicht.`;
}

/** Was sichtbar für den Sieger sprach, wenn der klarste Grund für die andere Seite sprach. */
function siegerLagVorn(g: Grund, sieger: { name: string; du: boolean }, ichSpiele: boolean): string {
  const wer = sieger.du ? "Du lagst" : ichSpiele ? "Der Gegner lag" : `${sieger.name} lag`;
  if (g.id === "verletzung") return sieger.du ? "Beim Gegner wog eine Verletzung." : ichSpiele ? "Bei dir wog eine Verletzung." : "Beim anderen Team wog eine Verletzung.";
  return `${wer} ${WORT[g.id]} vorn.`;
}

function urteilSatz(e: WarumEingabe, mein: Fassung, fremd: Fassung, simulation: boolean, offen: ReadonlySet<string>): { kopf: string; satz: string } {
  const dabei = e.ich !== null;
  const blick = e.ich === "rechts" ? "rechts" : "links";
  const gewonnen = e.ausgang == null ? null : e.ausgang === "remis" ? "remis" : e.ausgang === blick ? "ja" : "nein";
  const siegerName = e.ausgang === "links" ? e.links.name : e.ausgang === "rechts" ? e.rechts.name : null;
  let kopf: string;
  if (e.platz && dabei) kopf = e.platz.eigen === 1 ? "Darum hast du gewonnen" : `Darum bist du Platz ${e.platz.eigen} von ${e.platz.von}`;
  else if (gewonnen === "remis") kopf = "Darum unentschieden";
  else if (dabei) kopf = gewonnen === "ja" ? "Darum hast du gewonnen" : gewonnen === "nein" ? "Darum hast du verloren" : "So standen die Chancen";
  else kopf = siegerName ? `Darum hat ${siegerName} gewonnen` : "So standen die Chancen";

  const gesamt = mein.w.gesamt - fremd.w.gesamt;
  const mittel = (Math.abs(mein.w.gesamt) + Math.abs(fremd.w.gesamt)) / 2 || 1;
  const anteil = Math.abs(gesamt) / mittel;
  const liste = gruende(mein, fremd);
  const meinTeam = { name: mein.seite.name, du: dabei };
  const fremdTeam = { name: fremd.seite.name, du: false };
  const gleich = anteil < 0.03;
  const meinVorn = gesamt > 0;
  const vorn = meinVorn ? meinTeam : fremdTeam;
  const vorteil = meinVorn ? 1 : -1;
  // der größte Posten, der in dieselbe Richtung wie der Gesamtunterschied zeigt
  const haupt = liste.find((g) => !offen.has(g.id) && g.diff * vorteil > 0.5) ?? null;
  const zweit = haupt ? liste.find((g) => g !== haupt && !offen.has(g.id) && g.diff * vorteil > 0.5 && Math.abs(g.diff) >= 0.25 * Math.abs(haupt.diff)) ?? null : null;
  const gegen = haupt ? liste.find((g) => !offen.has(g.id) && g.diff * vorteil < 0 && Math.abs(g.diff) >= 0.3 * Math.abs(haupt.diff)) ?? null : null;
  const spiel = simulation ? "im Spiel selbst" : "in der Wertung";
  // Wer gewonnen hat, aus Sicht der beiden Seiten. In der Vierergruppe ist Platz 1 gewonnen, sonst zählt `ausgang` gegen das verglichene Team.
  const sieger = e.platz && dabei && e.platz.eigen === 1 ? "mein" : e.ausgang === "remis" || e.ausgang == null ? null : e.ausgang === blick ? "mein" : "fremd";
  // DER SATZ WIDERSPRICHT DEM ERGEBNIS NIE (02.01.): spricht der klarste sichtbare Grund für die unterlegene Seite, dann zuerst,
  // was für den Sieger sprach, und der Vorteil des anderen ausdrücklich als zu wenig.
  const sichtbar = liste.filter((g) => !offen.has(g.id) && Math.abs(g.diff) > 0.5);
  const widerspruch = (): string | null => {
    if (!sieger || !sichtbar.length) return null;
    const s = sieger === "mein" ? 1 : -1;
    if (sichtbar[0]!.diff * s > 0) return null;
    const verlierer = sieger === "mein" ? fremdTeam : meinTeam;
    const fuerSieger = sichtbar.find((g) => g.diff * s > 0);
    if (fuerSieger) return `${siegerLagVorn(fuerSieger, sieger === "mein" ? meinTeam : fremdTeam, dabei)} ${reichteNicht(sichtbar[0]!, verlierer, dabei)}`;
    return `${sprachFuer(sichtbar[0]!, verlierer)}, gereicht hat es nicht. Entschieden hat es sich ${spiel}.`;
  };

  if (gleich) {
    const rest = gewonnen === "remis" ? "" : ` Entschieden hat es sich ${spiel}.`;
    return { kopf, satz: `Vor dem Anpfiff waren beide etwa gleich stark.${rest}` };
  }
  // Nebel: ist aus den gezeigten Spannen nicht zu erkennen, wer vorn lag, behauptet der Satz es auch nicht.
  if (offen.has("summe")) {
    const klar = liste.find((g) => !offen.has(g.id) && Math.abs(g.diff) >= 0.03 * mittel);
    const nah = dabei ? "Insgesamt lagt ihr nah beieinander." : "Insgesamt lagen beide nah beieinander.";
    if (klar) {
      const dagegen = widerspruch();
      if (dagegen) return { kopf, satz: dagegen };
      const vornTeam = klar.diff > 0 ? meinTeam : fremdTeam;
      // Bei Unentschieden hat nichts „den Unterschied gemacht“.
      const erst = gewonnen === "remis" && klar.id === "kapitaen" ? `${sprachFuer(klar, vornTeam)}.` : hauptSatz(klar, vornTeam, 0);
      return { kopf, satz: `${erst} ${nah}` };
    }
    return { kopf, satz: gewonnen === "remis" ? "Vor dem Anpfiff lagen beide nah beieinander, und so ging es auch aus." : `Vor dem Anpfiff lagen beide nah beieinander. Entschieden hat es sich ${spiel}.` };
  }
  if (!haupt) {
    const dagegen = widerspruch();
    if (dagegen) return { kopf, satz: dagegen };
    // Außenseitersieg ohne sichtbaren Grund: nicht von einem Vorsprung sprechen.
    if (sieger && (sieger === "mein") !== meinVorn) return { kopf, satz: `Entschieden hat es sich ${spiel}.` };
    return { kopf, satz: gewonnen === "remis" ? `Entschieden hat es sich ${spiel}.` : "Der Vorsprung kam aus vielen kleinen Dingen." };
  }
  const erster = hauptSatz(haupt, vorn, anteil);
  if (sieger && (sieger === "mein") !== meinVorn) {
    // Außenseiter hat gewonnen: die stärkere Seite und warum, dann ehrlich, wo es kippte.
    const vor = meinVorn && dabei ? "Du lagst vor dem Anpfiff vorn" : `${vorn.name} lag vor dem Anpfiff vorn`;
    const ende = sieger === "mein" && dabei ? `Gedreht hast du es ${spiel}.` : meinVorn && dabei ? `Verloren hast du es ${spiel}.` : `Gedreht hat es sich ${spiel}.`;
    return { kopf, satz: `${vor}, vor allem ${WORT[haupt.id]}. ${ende}` };
  }
  if (gewonnen === "remis") return { kopf, satz: `${haupt.id === "kapitaen" ? `${sprachFuer(haupt, vorn)}.` : erster} Es reichte trotzdem nur zum Unentschieden.` };
  if (zweit) {
    const was = zweit.id === "form" ? "Form und Formkarten" : zweit.id === "kapitaen" ? "Der Kapitän" : zweit.id === "staerke" ? "Die Stärke der Aufstellung" : zweit.id === "ermuedung" ? "Die Frische" : zweit.id === "verletzung" ? "Die Verletzung" : "Rolle, Moral und Übriges";
    const zusatz = meinVorn ? "den Vorsprung" : "den Rückstand";
    return { kopf, satz: `${erster} ${was} ${zweit.id === "form" || zweit.id === "rest" ? "haben" : "hat"} ${dabei ? zusatz : "das"} noch vergrößert.` };
  }
  if (gegen) {
    const was = gegen.id === "form" ? "der besseren Form" : gegen.id === "staerke" ? "der stärkeren Aufstellung" : gegen.id === "kapitaen" ? "des Kapitäns" : "anderer Vorteile";
    return { kopf, satz: `${erster} Trotz ${was} ${meinVorn ? "des Gegners" : "bei dir"} hat das gereicht.` };
  }
  return { kopf, satz: erster };
}
