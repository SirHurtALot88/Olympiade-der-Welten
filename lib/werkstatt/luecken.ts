/**
 * „Was fehlt uns?“ (Werkstatt, Chris 26.12.: „dann kann man sich da ein bisschen drauf einschießen“): wie voll ist welche Ecke des
 * Spieler-Bestands. Nur Anregung, nie ein Grund, Werte zu verbiegen. Gezählt werden Rasse und Unterklassen, nie die Klasse
 * (Chris, 27.12.: „Die Klassen sind ja berechnet. Du musst auf die Unterklassen gehen.“).
 */
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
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

let grundlage: { zeilen: Zeile[]; karten: Omit<Luecken, "eigene"> } | null = null;

function baue(): { zeilen: Zeile[]; karten: Omit<Luecken, "eigene"> } {
  const L = werkstattListen();
  const unterklassen = new Set(L.unterklassen);
  const P: Zeile[] = werkstattBestand().map((p) => ({
    n: p.name,
    r: p.race,
    u: (p.subclasses ?? []).filter((x) => unterklassen.has(x)),
    g: p.gender,
    a: p.alignment ?? "",
    h: p.attributeSheetStats?.height ?? Number.POSITIVE_INFINITY,
    bild: getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath, { variant: "thumb" }),
  }));
  const c = (f: (p: Zeile) => boolean) => P.filter(f).length;
  const R = L.rassen;
  const U = L.unterklassen;
  const rasse = (r: string) => c((p) => p.r === r);
  const uk = (u: string) => c((p) => p.u.includes(u));
  const ru = (r: string, u: string) => c((p) => p.r === r && p.u.includes(u));
  const zahl = (n: number) => n.toLocaleString("de-DE");
  const chipR = (r: string) => ({ t: r, n: zahl(rasse(r)) });
  const chipU = (u: string) => ({ t: u, n: zahl(uk(u)) });
  const chipRU = (r: string, u: string) => ({ t: `${r} als ${u}`, n: zahl(ru(r, u)) });
  const WORT = ["null", "eine", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
  const wort = (n: number) => WORT[n] ?? String(n);
  const Wort = (n: number) => wort(n).replace(/^./, (x) => x.toUpperCase());
  const zeig = (f: (p: Zeile) => boolean) => P.filter(f).slice(0, 6);
  const bilder = (liste: Zeile[]) => liste.slice(0, 6).map((p) => ({ name: p.n, url: p.bild }));
  const selteneR = [...R].sort((a, b) => rasse(a) - rasse(b)).slice(0, 7);
  const selteneU = [...U].sort((a, b) => uk(a) - uk(b)).slice(0, 8);
  const gnomFehlt = GNOM_ANREGUNGEN.filter((u) => !ru("Gnom", u)).slice(0, 3);
  const goblinFehlt = GOBLIN_ANREGUNGEN.filter((u) => !ru("Goblin", u)).slice(0, 6);
  const rollen = ANREGUNGEN.filter(([r, u]) => ru(r, u) <= 3).slice(0, 8);
  const MEHRZAHL: Record<string, string> = { Elf: "Elfen", Goblin: "Goblins", Orc: "Orcs", Dragon: "Drachen", Dwarf: "Zwergen", Lizard: "Echsen", Animal: "Tieren", Alien: "Aliens", Aqua: "Wasserwesen" };
  // Die zwei ersten Paare tragen den Beispielsatz, mit den heutigen Zahlen.
  const satz = rollen.slice(0, 2).map(([r, u]) => `unter ${zahl(rasse(r))} ${MEHRZAHL[r] ?? r} ${ru(r, u) === 0 ? `noch keinen ${u}` : ru(r, u) === 1 ? `genau einen ${u}` : `nur ${wort(ru(r, u))} ${u}s`}`);
  const gut = (r: string) => c((p) => p.r === r && p.a.endsWith("-G"));
  const boese = (r: string) => c((p) => p.r === r && p.a.endsWith("-B"));
  const frau = (r: string) => c((p) => p.r === r && p.g === "f");

  const karten: Luecken["karten"] = [
    { titel: "Seltene Rassen", text: `Gnome gibt es nur ${wort(rasse("Gnom"))}.${gnomFehlt.length ? ` Noch keiner ist ${reihe(gnomFehlt, "oder")}, so ein Gnom wäre der erste.` : ""} Auch Pflanzenwesen sind mit ${rasse("Plant")} noch eine kleine Truppe.`, chips: selteneR.map(chipR), bilder: bilder(zeig((p) => p.r === "Gnom")) },
    { titel: "Goblins, die nicht tricksen", text: `${Wort(ru("Goblin", "Trickster"))} von ${rasse("Goblin")} Goblins sind Trickster.${goblinFehlt.length ? ` Noch kein Goblin ist ${reihe(goblinFehlt.slice(0, 3), "oder")}. Ein Goblin als ${goblinFehlt[0]} wäre etwas ganz Neues.` : ""}`, chips: goblinFehlt.map((u) => chipRU("Goblin", u)), bilder: bilder(zeig((p) => p.r === "Goblin")) },
    { titel: "Seltene Unterklassen", text: `Am seltensten sind ${reihe(selteneU.slice(0, 3))}: Tüftler, Henker und Planer gibt es kaum. Vigilantes fehlen dagegen nicht, davon haben wir ${zahl(uk("Vigilante"))}.`, chips: selteneU.map(chipU), bilder: bilder(zeig((p) => p.u.includes("Engineer") || p.u.includes("Strategist"))) },
    { titel: "Rollen, die fast fehlen", text: `${satz.length ? `Es gibt ${satz.join(" und ")}. ` : ""}Solche Paare fallen im Spiel sofort auf.`, chips: rollen.map(([r, u]) => chipRU(r, u)), bilder: bilder(rollen.flatMap(([r, u]) => zeig((p) => p.r === r && p.u.includes(u)))) },
    { titel: "Gegen den Strich", text: "Gute Dämonen und böse Zwerge sind selten. Auch weibliche Drachen und Tauren gibt es kaum, und katzenkleine Figuren sind eine Ausnahme.", chips: [{ t: "gute Dämonen", n: `${gut("Demon")} von ${rasse("Demon")}` }, { t: "böse Zwerge", n: `${boese("Dwarf")} von ${rasse("Dwarf")}` }, { t: "weibliche Drachen", n: `${frau("Dragon")} von ${rasse("Dragon")}` }, { t: "weibliche Tauren", n: `${frau("Tauren")} von ${rasse("Tauren")}` }, { t: "so klein wie eine Katze", n: zahl(c((p) => p.h <= 2)) }], bilder: bilder([...zeig((p) => p.r === "Demon" && p.a.endsWith("-G")).slice(0, 2), ...zeig((p) => p.r === "Dwarf" && p.a.endsWith("-B")).slice(0, 2), ...zeig((p) => p.r === "Dragon" && p.g === "f").slice(0, 2)]) },
    { titel: "Davon haben wir genug", text: "Menschen, Warrior und Trickster sind reichlich da. Neue dürfen trotzdem kommen, sie brauchen dann eine besonders gute Geschichte.", chips: [chipR("Human"), chipU("Warrior"), chipU("Trickster"), chipRU("Human", "Knight"), chipRU("Human", "Undead"), chipRU("Construct", "Bot")], bilder: bilder(zeig((p) => p.r === "Human" && p.u.includes("Warrior"))) },
  ];
  const kopf = `Am meisten fehlen uns kleine Leute und Tüftler. Es gibt nur ${wort(rasse("Gnom"))} Gnome und ${rasse("Goblin")} Goblins, aber ${zahl(rasse("Human"))} Menschen. In diesen Ecken fällt eine neue Figur am meisten auf.`;
  return { zeilen: P, karten: { spieler: P.length, kopf, karten } };
}

export function luecken(eintraege: ReadonlyArray<WerkstattEintrag>): Luecken {
  grundlage ??= baue();
  const { zeilen, karten } = grundlage;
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
