/**
 * „Was fehlt uns?“ (Werkstatt, Chris 26.12.: „dann kann man sich da ein bisschen drauf einschießen“): wie voll ist welche Ecke des
 * Spieler-Bestands. Nur Anregung, nie ein Grund, Werte zu verbiegen. Gezählt wird die Klasse, die im Spiel am Spieler steht.
 */
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { werkstattBestand, werkstattListen } from "@/lib/werkstatt/listen";
import { klasseAusWerten } from "@/lib/werkstatt/klasse";
import type { WerkstattEintrag } from "@/lib/werkstatt/typen";

type Zeile = { n: string; k: string; r: string; u: string[]; g: string; a: string; h: number; bild: string | null };
export type EckeFigur = { name: string; k: string; r: string; u: string[] };
export type Ecke = { stufe: string; farbe: "green" | "blue" | "mut" | "red"; text: string };
export type Luecken = {
  spieler: number;
  kopf: string;
  karten: Array<{ titel: string; text: string; chips: Array<{ t: string; n: string }>; bilder: Array<{ name: string; url: string | null }> }>;
  eigene: Array<Ecke & { id: string; name: string; bildUrl: string | null; rasse: string; klasse: string }>;
};

/** Wie voll die Ecke aus Rasse, Klasse und Unterklassen schon ist. */
export function ecke(bestand: ReadonlyArray<Pick<Zeile, "n" | "k" | "r" | "u">>, f: EckeFigur): Ecke {
  const andere = bestand.filter((p) => p.n !== f.name);
  const r = andere.filter((p) => p.r === f.r);
  const rk = r.filter((p) => p.k === f.k);
  const gleich = rk.filter((p) => p.u.some((x) => f.u.includes(x)));
  const n = gleich.length;
  const erwartet = (r.length * andere.filter((p) => p.k === f.k).length) / andere.length;
  const stufe = n === 0 ? "Neue Ecke" : n <= 3 ? "Fast leere Ecke" : n <= 14 ? "Gut besetzt" : "Volle Ecke";
  const farbe = n === 0 ? "green" : n <= 3 ? "blue" : n <= 14 ? "mut" : "red";
  const oder = f.u.length > 1 ? `${f.u.slice(0, -1).join(", ")} oder ${f.u.at(-1)}` : (f.u[0] ?? "");
  const wer = n === 0 ? "noch niemand" : n <= 3 ? `nur ${gleich.map((p) => p.n).join(", ").replace(/, ([^,]*)$/, " und $1")}` : `schon ${n}`;
  const selten = f.u.map((x) => [x, andere.filter((p) => p.u.includes(x)).length] as const).filter((x) => x[1] <= 45).sort((a, b) => a[1] - b[1])[0];
  const platz = r.length < 35 ? "eine seltene Rasse" : r.length < 120 ? "noch Platz" : "gut gefüllt";
  const anteil = rk.length && rk.length < erwartet * 0.5 ? ", das ist wenig" : rk.length >= 5 && rk.length > erwartet * 1.5 ? ", das ist viel" : "";
  const text = `${f.r}: ${r.length} Spieler, ${platz}. Davon ${rk.length || "noch kein"} ${f.k}${anteil}${oder ? `, mit ${oder} ${wer}` : ""}.${selten ? ` ${selten[0]} ist selten, im ganzen Spiel ${selten[1]}.` : ""}`;
  return { stufe, farbe, text };
}

let grundlage: { zeilen: Zeile[]; karten: Omit<Luecken, "eigene"> } | null = null;

function baue(): { zeilen: Zeile[]; karten: Omit<Luecken, "eigene"> } {
  const L = werkstattListen();
  const unterklassen = new Set(L.unterklassen);
  const P: Zeile[] = werkstattBestand().map((p) => ({
    n: p.name,
    k: p.className,
    r: p.race,
    u: (p.subclasses ?? []).filter((x) => unterklassen.has(x)),
    g: p.gender,
    a: p.alignment ?? "",
    h: p.attributeSheetStats?.height ?? Number.POSITIVE_INFINITY,
    bild: getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath, { variant: "thumb" }),
  }));
  const c = (f: (p: Zeile) => boolean) => P.filter(f).length;
  const R = L.rassen;
  const K = L.klassen;
  const U = L.unterklassen;
  const rasse = (r: string) => c((p) => p.r === r);
  const uk = (u: string) => c((p) => p.u.includes(u));
  const rk = (r: string, k: string) => c((p) => p.r === r && p.k === k);
  const fehlt = (r: string) => K.filter((k) => !rk(r, k));
  const zahl = (n: number) => n.toLocaleString("de-DE");
  const chipR = (r: string) => ({ t: r, n: zahl(rasse(r)) });
  const chipU = (u: string) => ({ t: u, n: zahl(uk(u)) });
  const chipRK = (r: string, k: string) => ({ t: `${r} als ${k}`, n: zahl(rk(r, k)) });
  const WORT = ["null", "eine", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
  const wort = (n: number) => WORT[n] ?? String(n);
  const Wort = (n: number) => wort(n).replace(/^./, (x) => x.toUpperCase());
  const zeig = (f: (p: Zeile) => boolean) => P.filter(f).slice(0, 6);
  const bilder = (liste: Zeile[]) => liste.slice(0, 6).map((p) => ({ name: p.n, url: p.bild }));
  const selteneR = [...R].sort((a, b) => rasse(a) - rasse(b)).slice(0, 7);
  const selteneU = [...U].sort((a, b) => uk(a) - uk(b)).slice(0, 8);
  const gnomK = [...new Set(P.filter((p) => p.r === "Gnom").map((p) => p.k))];
  const rollen = R.flatMap((r) => K.map((k) => ({ r, k, n: rk(r, k), e: (rasse(r) * c((p) => p.k === k)) / P.length })))
    .filter((x) => x.n <= 1 && x.e >= 1.5)
    .sort((a, b) => b.e - b.n - (a.e - a.n));
  const gut = (r: string) => c((p) => p.r === r && p.a.endsWith("-G"));
  const boese = (r: string) => c((p) => p.r === r && p.a.endsWith("-B"));
  const frau = (r: string) => c((p) => p.r === r && p.g === "f");
  const einer = (n: number, eins: string, viele: string) => (n === 1 ? `genau ${eins}` : `${n} ${viele}`);

  const karten: Luecken["karten"] = [
    { titel: "Seltene Rassen", text: `Alle ${wort(rasse("Gnom"))} Gnome sind ${gnomK.join(" oder ")}. Ein Gnom, der rennt, zaubert oder zuschlägt, wäre der erste. Auch Pflanzenwesen sind mit ${rasse("Plant")} noch eine kleine Truppe.`, chips: selteneR.map(chipR), bilder: bilder(zeig((p) => p.r === "Gnom")) },
    { titel: "Goblins, die nicht tricksen", text: `${Wort(c((p) => p.r === "Goblin" && p.u.includes("Trickster")))} von ${rasse("Goblin")} Goblins sind Trickster. Diese ${wort(fehlt("Goblin").length)} Klassen hat noch kein Goblin. Ein dicker, treuer Goblin als Tank wäre etwas ganz Neues.`, chips: fehlt("Goblin").map((k) => chipRK("Goblin", k)), bilder: bilder(zeig((p) => p.r === "Goblin")) },
    { titel: "Seltene Unterklassen", text: "Tüftler, Henker und kluge Köpfe für den Plan gibt es kaum. Wenn eine Geschichte vom Bauen, Richten oder Planen erzählt, passt sie genau in diese Lücke.", chips: selteneU.map(chipU), bilder: bilder(zeig((p) => p.u.includes("Engineer") || p.u.includes("Strategist"))) },
    { titel: "Rollen, die fast fehlen", text: `Unter ${rasse("Elf")} Elfen gibt es ${einer(rk("Elf", "Tank"), "einen Tank", "Tanks")}, unter ${rasse("Orc")} Orcs ${einer(rk("Orc", "Rogue"), "einen Rogue", "Rogues")}. Eine Elfe, die einfach stehen bleibt, oder ein Orc, der schleicht, fällt sofort auf.`, chips: rollen.slice(0, 8).map((x) => chipRK(x.r, x.k)), bilder: bilder(rollen.slice(0, 6).flatMap((x) => zeig((p) => p.r === x.r && p.k === x.k))) },
    { titel: "Gegen den Strich", text: "Gute Dämonen und böse Zwerge sind selten. Auch weibliche Drachen und Tauren gibt es kaum, und katzenkleine Figuren sind eine Ausnahme.", chips: [{ t: "gute Dämonen", n: `${gut("Demon")} von ${rasse("Demon")}` }, { t: "böse Zwerge", n: `${boese("Dwarf")} von ${rasse("Dwarf")}` }, { t: "weibliche Drachen", n: `${frau("Dragon")} von ${rasse("Dragon")}` }, { t: "weibliche Tauren", n: `${frau("Tauren")} von ${rasse("Tauren")}` }, { t: "so klein wie eine Katze", n: zahl(c((p) => p.h <= 2)) }], bilder: bilder([...zeig((p) => p.r === "Demon" && p.a.endsWith("-G")).slice(0, 2), ...zeig((p) => p.r === "Dwarf" && p.a.endsWith("-B")).slice(0, 2), ...zeig((p) => p.r === "Dragon" && p.g === "f").slice(0, 2)]) },
    { titel: "Davon haben wir genug", text: "Menschen, Krieger und Trickser sind reichlich da. Neue dürfen trotzdem kommen, sie brauchen dann eine besonders gute Geschichte.", chips: [chipR("Human"), chipU("Warrior"), chipU("Trickster"), chipRK("Human", "Overseer"), chipRK("Human", "Rogue"), chipRK("Construct", "Tank")], bilder: bilder(zeig((p) => p.r === "Human" && p.u.includes("Warrior"))) },
  ];
  const kopf = `Am meisten fehlen uns kleine Leute und Tüftler. Es gibt nur ${wort(rasse("Gnom"))} Gnome und ${rasse("Goblin")} Goblins, aber ${zahl(rasse("Human"))} Menschen. In diesen Ecken fällt eine neue Figur am meisten auf.`;
  return { zeilen: P, karten: { spieler: P.length, kopf, karten } };
}

export function luecken(eintraege: ReadonlyArray<WerkstattEintrag>): Luecken {
  grundlage ??= baue();
  const { zeilen, karten } = grundlage;
  const eigene = eintraege
    .filter((e) => e.name && e.werte.race)
    .map((e) => {
      const klasse = klasseAusWerten(e.werte);
      return {
        ...ecke(zeilen, { name: e.name, k: klasse, r: e.werte.race, u: e.werte.subclasses }),
        id: e.id,
        name: e.name,
        bildUrl: e.bildKleinUrl ?? e.bildUrl,
        rasse: e.werte.race,
        klasse,
      };
    });
  return { ...karten, eigene };
}
