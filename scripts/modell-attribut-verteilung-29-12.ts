/**
 * Vorher-Nachher der gleichmäßigen Attributverteilung (`lib/alter/attribut-verteilung.ts`) am Startstand eines neuen Spiels. Nur lesend.
 * Aufruf: npx tsx scripts/modell-attribut-verteilung-29-12.ts <ordner mit w.json und bestand_details.json> <aus.json>
 * w.json = GET /api/werkstatt, bestand_details.json = Liste der GET /api/werkstatt/bestand/[id] („eintrag“) aller freigeschalteten Änderungen.
 */
import fs from "node:fs";
import path from "node:path";

import { verteileWelt } from "@/lib/alter/attribut-verteilung";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { persoenlichkeitVon, PERSOENLICHKEITS_WERTE } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { figurAlsSpieler } from "@/lib/werkstatt/freigabe-spiel";
import { spielerMitAenderungen } from "@/lib/werkstatt/bestand-anwenden";
import { mitRamonaPersoenlichkeit } from "@/lib/werkstatt/ramona-bestand";
import { WERKSTATT_ATTRIBUTE } from "@/lib/werkstatt/typen";

const [ordner, aus] = process.argv.slice(2) as [string, string];
const lies = (n: string) => JSON.parse(fs.readFileSync(path.join(ordner, n), "utf8"));
const eigene = lies("w.json").eintraege as any[];
const bestand = lies("bestand_details.json") as any[];

const start = createFreshSeasonOneGameState("messung");
const fest = new Map<string, { attribute: Set<string>; persoenlichkeit: Set<string> }>();
const zu = (id: string) => fest.get(id) ?? fest.set(id, { attribute: new Set(), persoenlichkeit: new Set() }).get(id)!;
const gleich = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const geaendert = new Map(
  bestand.map((e) => {
    const a: Record<string, unknown> = {};
    for (const k of ["race", "alignment", "gender", "height", "subclasses", "traitsPositive", "traitsNegative"]) if (!gleich(e.werte[k], e.vorschlag[k])) a[k] = e.werte[k];
    const attr = Object.fromEntries(WERKSTATT_ATTRIBUTE.filter((k) => e.werte.attributes[k] !== e.vorschlag.attributes[k]).map((k) => [k, e.werte.attributes[k]]));
    if (Object.keys(attr).length) a.attributes = attr;
    for (const k of Object.keys(attr)) zu(e.id).attribute.add(k);
    if (Object.keys(e.werte.persoenlichkeit ?? {}).length) a.persoenlichkeit = e.werte.persoenlichkeit;
    for (const [k, w] of Object.entries(e.werte.persoenlichkeit ?? {})) if (e.vorschlag.persoenlichkeit?.[k] !== w) zu(e.id).persoenlichkeit.add(k);
    return [e.id as string, a];
  }),
);
const liste = start.players.map((p) => {
  const mit = mitRamonaPersoenlichkeit(p);
  const a = geaendert.get(p.id);
  return a ? spielerMitAenderungen(mit, a as never) : mit;
});
const figuren = eigene
  .filter((e) => e.freigabe)
  .map((e) => {
    const id = e.freigabe.playerId as string;
    for (const k of WERKSTATT_ATTRIBUTE) if (e.vorschlag.attributes[k] !== e.werte.attributes[k]) zu(id).attribute.add(k);
    for (const [k, w] of Object.entries(e.werte.persoenlichkeit ?? {})) if (e.vorschlag.persoenlichkeit?.[k] !== w) zu(id).persoenlichkeit.add(k);
    return figurAlsSpieler({ werkstattId: e.id, playerId: id, name: e.name, werte: e.werte, beziehungen: [], bildUrl: null, am: "", von: e.von });
  });

const vorher = [...liste, ...figuren];
const t = Date.now();
const nachher = verteileWelt(vorher, fest);
console.error("Rechenzeit ms", Date.now() - t);

const kurz = (p: (typeof vorher)[number]) => {
  const a = p.attributeSheetStats as unknown as Record<string, number>;
  const pers = persoenlichkeitVon(p);
  const beste = Object.entries(p.disciplineRatings).sort((x, y) => y[1] - x[1]);
  return {
    attr: WERKSTATT_ATTRIBUTE.map((k) => a[k]),
    rating: p.rating,
    beste: beste.slice(0, 3),
    disziplinen: p.disciplineRatings,
    mw: p.marketValue,
    gehalt: p.salaryDemand,
    klasse: p.className,
    pers: PERSOENLICHKEITS_WERTE.map((k) => pers.werte[k]),
    begriff: pers.begriff,
  };
};
fs.writeFileSync(
  aus,
  JSON.stringify({
    attribute: WERKSTATT_ATTRIBUTE,
    persoenlichkeit: PERSOENLICHKEITS_WERTE,
    fest: fest.size,
    festeWerte: [...fest.values()].reduce((s, f) => s + f.attribute.size, 0),
    festePersoenlichkeit: [...fest.values()].reduce((s, f) => s + f.persoenlichkeit.size, 0),
    spieler: vorher.map((p, i) => ({ id: p.id, name: p.name, eigen: i >= liste.length, fest: [...(fest.get(p.id)?.attribute ?? [])], alt: kurz(p), neu: kurz(nachher[i]!) })),
  }),
);
