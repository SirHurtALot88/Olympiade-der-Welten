/**
 * „Was fehlt uns?“ (Werkstatt, Chris 26.12.: „dann kann man sich da ein bisschen drauf einschießen“): wie voll ist welche Ecke des
 * Spieler-Bestands. Nur Anregung, nie ein Grund, Werte zu verbiegen. Gezählt werden Rasse und Unterklassen, nie die Klasse
 * (Chris, 27.12.: „Die Klassen sind ja berechnet. Du musst auf die Unterklassen gehen.“).
 *
 * Gezählt wird, was ein neues Spiel bekommt, also auch die freigeschalteten neuen Figuren und Änderungen an vorhandenen
 * Spielern (Chris, 29.12.: „wir haben sicher mehr gnome und voidborn“). Bei jedem Aufruf frisch, darum stehen auch in den
 * Texten keine festen Zahlen oder Behauptungen.
 */
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { aktiveFreigaben, leseFreigaben } from "@/lib/werkstatt/freigabe-ablage";
import { werkstattBestand, werkstattListen } from "@/lib/werkstatt/listen";
import type { WerkstattEintrag } from "@/lib/werkstatt/typen";

type Zeile = { n: string; r: string; u: string[]; g: string; a: string; h: number; bild: string | null };
export type EckeFigur = { name: string; r: string; u: string[] };
export type Ecke = { stufe: string; farbe: "green" | "blue" | "mut" | "red"; text: string };
export type Luecken = {
  spieler: number;
  kopf: string;
  karten: Array<{ titel: string; text: string; chips: Array<{ t: string; n: string }>; bilder: Array<{ name: string; url: string | null }> }>;
  eigene: Array<Ecke & { id: string; name: string; bildUrl: string | null; rasse: string }>;
};

/** „A, B und C“. */
const reihe = (teile: ReadonlyArray<string>, wort = "und") => (teile.length > 1 ? `${teile.slice(0, -1).join(", ")} ${wort} ${teile.at(-1)}` : (teile[0] ?? ""));

/** Wie voll die Ecke aus Rasse und Unterklassen schon ist. Die Stufe richtet sich nach der leersten Unterklasse. */
export function ecke(bestand: ReadonlyArray<Pick<Zeile, "n" | "r" | "u">>, f: EckeFigur): Ecke {
  const andere = bestand.filter((p) => p.n !== f.name);
  const r = andere.filter((p) => p.r === f.r);
  const platz = r.length < 35 ? "eine seltene Rasse" : r.length < 120 ? "noch Platz" : "gut gefüllt";
  const kopf = `${f.r}: ${r.length} Spieler, ${platz}.`;
  if (!f.u.length) return { stufe: "Ohne Unterklasse", farbe: "mut", text: `${kopf} Noch keine Unterklasse gewählt.` };
  const je = f.u.map((u) => ({ u, wer: r.filter((p) => p.u.includes(u)).map((p) => p.n) }));
  const n = Math.min(...je.map((x) => x.wer.length));
  const stufe = n === 0 ? "Neue Ecke" : n <= 3 ? "Fast leere Ecke" : n <= 14 ? "Gut besetzt" : "Volle Ecke";
  const farbe = n === 0 ? "green" : n <= 3 ? "blue" : n <= 14 ? "mut" : "red";
  const davon = je.map(({ u, wer }) => (wer.length === 0 ? `noch kein ${u}` : wer.length <= 3 ? `nur ${reihe(wer)} als ${u}` : `${wer.length} ${u}`));
  const selten = f.u.map((x) => [x, andere.filter((p) => p.u.includes(x)).length] as const).filter((x) => x[1] <= 45).sort((a, b) => a[1] - b[1])[0];
  const text = `${kopf} Davon ${davon.join("; ")}.${selten ? ` ${selten[0]} ist selten, im ganzen Spiel ${selten[1]}.` : ""}`;
  return { stufe, farbe, text };
}

/**
 * Nur Paare, aus denen sich eine Figur denken lässt. Alle leeren Rasse-Unterklasse-Paare wären Hunderte, die meisten Zufall
 * oder Unsinn („Human als God“). Gezeigt wird nur, was noch höchstens dreimal da ist.
 */
const ANREGUNGEN: ReadonlyArray<readonly [string, string]> = [
  ["Dwarf", "Vigilante"], ["Goblin", "Strategist"], ["Orc", "Healer"], ["Dwarf", "Pirate"],
  ["Orc", "Mage"], ["Dwarf", "Assassin"], ["Elf", "Behemoth"], ["Dragon", "Ninja"], ["Dwarf", "Undead"], ["Goblin", "Cleric"],
];
const GOBLIN_ANREGUNGEN = ["Beast", "Behemoth", "Maniac", "Pet Master", "Shaman", "Pirate", "Royalty", "Healer"];
const GNOM_ANREGUNGEN = ["Warrior", "Mage", "Vigilante", "Assassin", "Beast"];

/** Wie „Alle Spieler“ und das neue Spiel: die Liste aus dem Repo mit freigeschalteten Änderungen, davor die neuen Figuren. */
let alte: Zeile[] | null = null;
let ids: string[] = [];
function zeilenVomNeuenSpiel(unterklassen: ReadonlySet<string>): Zeile[] {
  const nur = (u: ReadonlyArray<string> | undefined) => (u ?? []).filter((x) => unterklassen.has(x));
  if (!alte) {
    const spieler = werkstattBestand();
    ids = spieler.map((p) => p.id);
    alte = spieler.map((p) => ({
      n: p.name,
      r: p.race,
      u: nur(p.subclasses),
      g: p.gender,
      a: p.alignment ?? "",
      h: p.attributeSheetStats?.height ?? Number.POSITIVE_INFINITY,
      bild: getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath, { variant: "thumb" }),
    }));
  }
  const ablage = leseFreigaben();
  const geaendert = alte.map((z, i): Zeile => {
    const a = ablage.bestand?.[ids[i]!]?.aenderungen;
    if (!a) return z;
    return { ...z, r: a.race ?? z.r, u: a.subclasses ? nur(a.subclasses) : z.u, g: a.gender ?? z.g, a: a.alignment ?? z.a, h: a.height ?? z.h };
  });
  const vorhanden = new Set(werkstattBestand().flatMap((p) => [p.id, p.name]));
  const neue = aktiveFreigaben(ablage)
    .filter((f) => !vorhanden.has(f.playerId) && !vorhanden.has(f.name))
    .sort((a, b) => b.am.localeCompare(a.am))
    .map((f): Zeile => ({ n: f.name, r: f.werte.race, u: nur(f.werte.subclasses), g: f.werte.gender, a: f.werte.alignment, h: f.werte.height, bild: f.bildUrl }));
  // Neue zuerst: die Beispielbilder zeigen damit die jüngsten Figuren.
  return [...neue, ...geaendert];
}

const EINZAHL: Record<string, string> = { Human: "Mensch", Gnom: "Gnom", Dwarf: "Zwerg", Elf: "Elf", Dragon: "Drache", Demon: "Dämon", Plant: "Pflanzenwesen", Construct: "Konstrukt", Animal: "Tier", Lizard: "Echse", Aqua: "Wasserwesen", Mutant: "Mutant" };
const MEHRZAHL: Record<string, string> = { Human: "Menschen", Gnom: "Gnome", Dwarf: "Zwerge", Elf: "Elfen", Dragon: "Drachen", Demon: "Dämonen", Plant: "Pflanzenwesen", Construct: "Konstrukte", Animal: "Tiere", Lizard: "Echsen", Aqua: "Wasserwesen", Mutant: "Mutanten", Goblin: "Goblins", Orc: "Orcs", Alien: "Aliens" };
const mehrzahl = (r: string) => MEHRZAHL[r] ?? r;

function baue(P: Zeile[]): Omit<Luecken, "eigene"> {
  const L = werkstattListen();
  const c = (f: (p: Zeile) => boolean) => P.filter(f).length;
  const R = [...new Set([...L.rassen, ...P.map((p) => p.r).filter(Boolean)])];
  const U = L.unterklassen;
  const rasse = (r: string) => c((p) => p.r === r);
  const uk = (u: string) => c((p) => p.u.includes(u));
  const ru = (r: string, u: string) => c((p) => p.r === r && p.u.includes(u));
  const zahl = (n: number) => n.toLocaleString("de-DE");
  const chipR = (r: string) => ({ t: r, n: zahl(rasse(r)) });
  const chipU = (u: string) => ({ t: u, n: zahl(uk(u)) });
  const chipRU = (r: string, u: string) => ({ t: `${r} als ${u}`, n: zahl(ru(r, u)) });
  const WORT = ["null", "eine", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
  const wort = (n: number) => WORT[n] ?? zahl(n);
  const zeig = (f: (p: Zeile) => boolean) => P.filter(f).slice(0, 6);
  const bilder = (liste: Zeile[]) => liste.slice(0, 6).map((p) => ({ name: p.n, url: p.bild }));
  const mitZahl = (r: string) => `${mehrzahl(r)} (${zahl(rasse(r))})`;

  const nachRasse = [...R].filter((r) => rasse(r) > 0).sort((a, b) => rasse(a) - rasse(b));
  const selteneR = nachRasse.slice(0, 7);
  const [r0 = "", r1 = "", r2 = ""] = selteneR;
  const haeufigsteR = nachRasse.at(-1) ?? "";
  const nachUk = [...U].sort((a, b) => uk(a) - uk(b));
  const selteneU = nachUk.slice(0, 8);
  const [haeufigU0 = "", haeufigU1 = ""] = [...nachUk].reverse();
  const r0Fehlt = GNOM_ANREGUNGEN.filter((u) => !ru(r0, u)).slice(0, 3);
  const goblins = rasse("Goblin");
  const trickser = ru("Goblin", "Trickster");
  const goblinFehlt = GOBLIN_ANREGUNGEN.filter((u) => !ru("Goblin", u)).slice(0, 6);
  const rollen = ANREGUNGEN.filter(([r, u]) => ru(r, u) <= 3).sort((a, b) => ru(...a) - ru(...b)).slice(0, 8);
  const paar = ([r, u]: readonly [string, string]) => `unter ${zahl(rasse(r))} ${r === "Dwarf" ? "Zwergen" : r === "Dragon" ? "Drachen" : mehrzahl(r)} ${ru(r, u) === 0 ? `noch keinen ${u}` : ru(r, u) === 1 ? `genau einen ${u}` : `nur ${wort(ru(r, u))} ${u}s`}`;
  const satz = rollen.slice(0, 2).map(paar);

  const gut = (p: Zeile) => p.r === "Demon" && p.a.endsWith("-G");
  const boese = (p: Zeile) => p.r === "Dwarf" && p.a.endsWith("-B");
  const frau = (r: string) => (p: Zeile) => p.r === r && p.g === "f";
  const klein = (p: Zeile) => p.h <= 2;
  const strich = [
    { t: "gute Dämonen", f: gut, von: rasse("Demon") },
    { t: "böse Zwerge", f: boese, von: rasse("Dwarf") },
    { t: "weibliche Drachen", f: frau("Dragon"), von: rasse("Dragon") },
    { t: "weibliche Tauren", f: frau("Tauren"), von: rasse("Tauren") },
    { t: "so klein wie eine Katze", f: klein, von: P.length },
  ].map((x) => ({ ...x, n: c(x.f) }));
  // „Selten“ nur, was wirklich unter einem Viertel liegt: die Figuren von morgen verschieben das.
  const rar = strich.filter((x) => x.von > 0 && x.n / x.von < 0.25);

  const karten: Luecken["karten"] = [
    {
      titel: "Seltene Rassen",
      text: `Am seltensten sind bei uns ${reihe([r0, r1, r2].filter(Boolean).map(mitZahl))}.${r0Fehlt.length ? ` Noch kein ${EINZAHL[r0] ?? r0} ist ${reihe(r0Fehlt, "oder")}.` : ""}`,
      chips: selteneR.map(chipR),
      bilder: bilder(zeig((p) => p.r === r0)),
    },
    {
      titel: trickser * 2 >= goblins ? "Goblins, die nicht tricksen" : "Was es bei Goblins nicht gibt",
      text: `${zahl(trickser)} von ${zahl(goblins)} Goblins sind Trickster.${goblinFehlt.length ? ` Noch kein Goblin ist ${reihe(goblinFehlt.slice(0, 3), "oder")}. Ein Goblin als ${goblinFehlt[0]} wäre etwas ganz Neues.` : ""}`,
      chips: goblinFehlt.map((u) => chipRU("Goblin", u)),
      bilder: bilder(zeig((p) => p.r === "Goblin")),
    },
    {
      titel: "Seltene Unterklassen",
      text: `Am seltensten sind ${reihe(selteneU.slice(0, 3).map((u) => `${u} (${zahl(uk(u))})`))}. Eine Geschichte, die dazu passt, trifft genau in eine Lücke.`,
      chips: selteneU.map(chipU),
      bilder: bilder(zeig((p) => p.u.includes(selteneU[0]!) || p.u.includes(selteneU[1]!))),
    },
    { titel: "Rollen, die fast fehlen", text: `${satz.length ? `Es gibt ${satz.join(" und ")}. ` : ""}Solche Paare fallen im Spiel sofort auf.`, chips: rollen.map(([r, u]) => chipRU(r, u)), bilder: bilder(rollen.flatMap(([r, u]) => zeig((p) => p.r === r && p.u.includes(u)))) },
    {
      titel: "Gegen den Strich",
      text: rar.length ? `Selten sind ${reihe(rar.map((x) => x.t))}.` : "Gerade ist keine dieser Ecken besonders leer.",
      chips: strich.map((x) => ({ t: x.t, n: x.von === P.length ? zahl(x.n) : `${zahl(x.n)} von ${zahl(x.von)}` })),
      bilder: bilder([...zeig(gut).slice(0, 2), ...zeig(boese).slice(0, 2), ...zeig(frau("Dragon")).slice(0, 2)]),
    },
    {
      titel: "Davon haben wir genug",
      text: `${reihe([mehrzahl(haeufigsteR), haeufigU0, haeufigU1])} sind reichlich da. Neue dürfen trotzdem kommen, sie brauchen dann eine besonders gute Geschichte.`,
      chips: [chipR(haeufigsteR), chipU(haeufigU0), chipU(haeufigU1), chipRU("Human", "Knight"), chipRU("Human", "Undead"), chipRU("Construct", "Bot")],
      bilder: bilder(zeig((p) => p.r === haeufigsteR && p.u.includes(haeufigU0))),
    },
  ];
  const kopf = `Am seltensten sind bei uns ${reihe([r0, r1].filter(Boolean).map((r) => `${mehrzahl(r)} (${zahl(rasse(r))})`))}, ${mehrzahl(haeufigsteR)} gibt es ${zahl(rasse(haeufigsteR))}. Gezählt sind alle ${zahl(P.length)} Spieler eines neuen Spiels, auch die freigeschalteten neuen Figuren.`;
  return { spieler: P.length, kopf, karten };
}

export function luecken(eintraege: ReadonlyArray<WerkstattEintrag>): Luecken {
  const zeilen = zeilenVomNeuenSpiel(new Set(werkstattListen().unterklassen));
  const karten = baue(zeilen);
  const eigene = eintraege
    .filter((e) => e.name && e.werte.race)
    .map((e) => ({
      ...ecke(zeilen, { name: e.name, r: e.werte.race, u: e.werte.subclasses }),
      id: e.id,
      name: e.name,
      bildUrl: e.bildKleinUrl ?? e.bildUrl,
      rasse: e.werte.race,
    }));
  return { ...karten, eigene };
}
