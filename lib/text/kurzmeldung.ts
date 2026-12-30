/**
 * KURZMELDUNGEN (30.12., docs/regeln/textbausteine.md): abgeleitete Postfach-Meldungen in mehreren Fassungen. Sie werden bei jedem Aufbau
 * neu gebildet, darum gibt es hier kein Gedaechtnis: die Kennung der Meldung waehlt die Fassung, eine Meldung liest sich also immer gleich.
 */
import { KURZMELDUNGEN } from "@/lib/text/kurzmeldungen-daten";
import { leeresGedaechtnis, waehleText } from "@/lib/text/textbausteine";
import { klubSatz } from "@/lib/zeitung/sprache";
import type { Text } from "@/lib/zeitung/typen";

export type KurzArt = keyof typeof KURZMELDUNGEN;

const nurText = (t: Text) => t.map((x) => (typeof x === "string" ? x : x.name)).join("");

/** Klubname als Satzteil („die Terrible Teachers“, „bei der Dire Legion“) samt Wahl für `[Einzahl|Mehrzahl]`. */
export function klubWerte(id: string, name: string) {
  const k = klubSatz(id, name);
  return { Klub: nurText(k.Nom), klub: nurText(k.nom), bei: nurText(k.bei), mehrzahl: k.v("", "1") === "1" };
}

const ARTIKEL: Record<string, "der" | "die" | "das"> = {
  Kraftraum: "der", Parcours: "der", Denklabor: "das", Probebühne: "die", Trainingszentrum: "das", "Reha-Zentrum": "das",
  "Scouting-Büro": "das", Lagezentrum: "das", Fanshop: "der", "Marketing-Zentrale": "die", "Arena-Ausbau": "der", Akademie: "die", Spezialtrakt: "der",
};

/** Gebäude mit Artikel (nur im Nominativ verwenden, nach „für“ nur die/das). */
export function gebaeudeWerte(name: string) {
  const a = ARTIKEL[name];
  return { Gebaeude: a ? `${a[0]!.toUpperCase()}${a.slice(1)} ${name}` : name, gebaeude: a ? `${a} ${name}` : name };
}

/** Leere Werte sind erlaubt (z. B. ein fehlender Zusatz wie „bis Spieltag 7“). */
export function kurzmeldung(art: KurzArt, kennung: string, werte: Readonly<Record<string, string | number | boolean>>): string {
  const vorrat = KURZMELDUNGEN[art].map((text, i) => ({ id: `${art}-${i}`, text }));
  const wahl = waehleText(vorrat, leeresGedaechtnis(), kennung)!;
  const gebeugt = wahl.text.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, einzahl: string, plural: string) => (werte.mehrzahl ? plural : einzahl));
  return gebeugt.replace(/\{(\w+)\}/g, (ganz, k: string) => String(werte[k] ?? ganz));
}
