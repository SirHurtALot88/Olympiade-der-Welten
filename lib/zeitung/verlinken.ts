/**
 * EINE STELLE fuer alle Meldungen (Chris, 02.01.): jeder Klub- und Spielername ist anklickbar, auch in Ueberschriften; hinter
 * einem Spielernamen steht das Klubkuerzel; jede Meldung hat ein Bild (Spieler, sonst Wappen).
 */
import { managerZiele } from "@/lib/namen/manager";
import { weltKlub } from "@/lib/schatten/schatten-anzeige";
import type { Saison } from "@/lib/zeitung/lage";
import type { Bild, Meldung, Stueck, Text } from "@/lib/zeitung/typen";
import { klubAnzeige, spielerBild } from "@/lib/zeitung/wechsel";

type Ziel = Exclude<Stueck, string>;

const maskiert = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Namen im Klartext zu anklickbaren Stuecken machen (laengster Name zuerst, ganze Woerter). */
export function verlinkeText(t: Text, ziele: Ziel[]): Text {
  if (!ziele.length) return t;
  const nachName = new Map(ziele.map((z) => [z.name, z]));
  const muster = new RegExp(`(?<![\\p{L}\\p{N}])(${[...nachName.keys()].sort((a, b) => b.length - a.length).map(maskiert).join("|")})(?=s?(?![\\p{L}\\p{N}]))`, "gu");
  return t.flatMap((s): Text => {
    if (typeof s !== "string") return [s];
    const aus: Text = [];
    let ab = 0;
    for (const m of s.matchAll(muster)) {
      if (m.index! > ab) aus.push(s.slice(ab, m.index));
      // Genitiv: das „s“ bleibt am Namen.
      const ende = m.index! + m[1]!.length + (s[m.index! + m[1]!.length] === "s" ? 1 : 0);
      aus.push({ ...nachName.get(m[1]!)!, name: s.slice(m.index!, ende) });
      ab = ende;
    }
    if (ab < s.length) aus.push(s.slice(ab));
    return aus;
  });
}

/** Das Kuerzel des Klubs, fuer den der Spieler bis Spieltag `nr` zuletzt antrat, sonst sein heutiger. */
export function kuerzelVon(saison: Saison, nr: number): (spielerId: string) => string | undefined {
  const teams = new Map(saison.gameState.teams.map((t) => [t.teamId, t.shortCode]));
  const klubBis = new Map<string, string>();
  for (const tag of saison.tage) {
    if (tag.nr > nr) break;
    for (const a of tag.alleAuftritte) klubBis.set(a.spielerId, a.klubId);
  }
  const kader = new Map(saison.gameState.rosters.map((r) => [r.playerId, r.teamId]));
  const fremd = new Map<string, string>();
  for (const t of saison.gameState.schattenWelt?.teams ?? []) for (const s of t.spieler) fremd.set(s.p, t.id);
  return (id) => {
    const klubId = klubBis.get(id) ?? kader.get(id) ?? fremd.get(id);
    if (!klubId) return undefined;
    return teams.get(klubId) ?? weltKlub(klubId)?.kuerzel;
  };
}

function ueberTexte(m: Meldung, f: (t: Text) => Text): Meldung {
  return {
    ...m,
    titel: f(m.titel),
    text: m.text.map(f),
    ...(m.unter ? { unter: f(m.unter) } : {}),
    ...(m.grund ? { grund: f(m.grund) } : {}),
    ...(m.lore ? { lore: f(m.lore) } : {}),
    ...(m.zitat ? { zitat: { ...m.zitat, von: f(m.zitat.von) } } : {}),
    ...(m.balken ? { balken: { ...m.balken, zeilen: m.balken.zeilen.map((z) => ({ ...z, name: f(z.name) })) } } : {}),
    ...(m.kasten ? { kasten: { ...m.kasten, text: f(m.kasten.text) } } : {}),
    ...(m.liste ? { liste: { ...m.liste, zeilen: m.liste.zeilen.map((z) => ({ ...z, name: f(z.name), zusatz: f(z.zusatz) })) } } : {}),
  };
}

const alleStuecke = (m: Meldung): Stueck[] => [m.titel, m.unter ?? [], m.grund ?? [], ...m.text, ...(m.liste?.zeilen.flatMap((z) => [z.name, z.zusatz]) ?? [])].flat();

export function verlinke(m: Meldung, saison: Saison, nr: number, kuerzel = kuerzelVon(saison, nr)): Meldung {
  const ziele: Ziel[] = [...saison.klubs.values(), ...saison.andere.values()].map((k) => ({ art: "klub", id: k.id, name: k.name }));
  for (const id of m.klubs) {
    if (!saison.klubs.has(id) && !saison.andere.has(id)) ziele.push({ art: "klub", id, name: klubAnzeige(saison, id).name });
  }
  for (const id of m.spieler) {
    const p = saison.spieler(id);
    if (p) ziele.push({ art: "spieler", id, name: p.name });
  }
  ziele.push(...managerZiele(saison.gameState));
  const aus = ueberTexte(m, (t) => verlinkeText(t, ziele));

  // Bild: der erste genannte Spieler, sonst der erste genannte Klub.
  if (!aus.bild) {
    const stuecke = alleStuecke(aus).filter((s): s is Exclude<Stueck, string> => typeof s !== "string");
    const s = stuecke.find((x) => x.art === "spieler") ?? stuecke.find((x) => x.art === "klub") ?? (aus.klubs[0] ? { art: "klub" as const, id: aus.klubs[0], name: "" } : null);
    if (s) aus.bild = bildVon(saison, s.art as "spieler" | "klub", s.id);
  }

  // Kuerzel hinter jedem Spieler einmal je Meldung, zuerst im Text, sonst in der Ueberschrift.
  const dran = new Set<string>();
  const setze = (t: Text) =>
    t.map((s) => {
      if (typeof s === "string" || s.art !== "spieler" || dran.has(s.id)) return s;
      const k = kuerzel(s.id);
      if (!k) return s;
      dran.add(s.id);
      return { ...s, kuerzel: k };
    });
  aus.text = aus.text.map(setze);
  if (aus.unter) aus.unter = setze(aus.unter);
  aus.titel = setze(aus.titel);
  if (aus.liste) aus.liste = { ...aus.liste, zeilen: aus.liste.zeilen.map((z) => (z.zusatz.some((s) => typeof s !== "string" && s.art === "klub") ? z : { ...z, name: setze(z.name) })) };
  return aus;
}

export function bildVon(saison: Saison, art: "spieler" | "klub", id: string): Bild {
  if (art === "spieler") return { art, id, ...spielerBild(saison, id) };
  const k = klubAnzeige(saison, id);
  return { art, id, src: k.logo, initialen: k.name.slice(0, 2).toUpperCase() };
}
