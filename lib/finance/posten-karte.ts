/**
 * Hover-Karten der Finanzseite (Chris, 2.1.: Balken je Posten statt Textblock). Reine Anzeige auf fertigen Zahlen (GuV-Posten, Kontoauszug-Zeilen):
 * Einnahmen und Ausgaben stehen getrennt, nichts wird verrechnet. Die Sponsoren (Vertrag, Sponsorentermin, Sponsorenabend) zählen als eine Zeile.
 */
import { KONTOAUSZUG_ART_TEXT } from "@/lib/finance/kontoauszug-art-text";
import type { KontoauszugArt, KontoauszugZeile } from "@/lib/finance/kontoauszug";
import type { SeasonGuvPosten } from "@/lib/finance/season-end-guv";

const r2 = (v: number) => Math.round(v * 100) / 100;

export type KartenZeile = { key: string; label: string; betrag: number; teile?: Array<{ label: string; betrag: number }> };
export type KartenBlock = { titel: string; zeilen: KartenZeile[]; summe: number };

const SPONSOREN: Record<string, string> = { sponsor: "Vertrag", sponsorereignisse: "Sponsorentermin", sponsorenabend: "Sponsorenabend" };

/** GuV-Posten mit den drei Sponsor-Quellen als einer Zeile „Sponsoren“ (`teile` nennt die Quellen). */
export function sponsorenZusammen<T extends Pick<SeasonGuvPosten, "key" | "label" | "amount" | "note"> & { teile?: SeasonGuvPosten["teile"] }>(
  posten: readonly T[],
): Array<{ key: string; label: string; amount: number; note?: string | null; teile?: Array<{ label: string; amount: number }> }> {
  const sponsoren = posten.filter((p) => p.key in SPONSOREN && p.amount > 0);
  if (sponsoren.length < 2) return [...posten];
  const zusammen = {
    key: "sponsor",
    label: "Sponsoren",
    amount: r2(sponsoren.reduce((s, p) => s + p.amount, 0)),
    note: null,
    teile: sponsoren.map((p) => ({ label: SPONSOREN[p.key]!, amount: p.amount })),
  };
  return [zusammen, ...posten.filter((p) => !sponsoren.includes(p))];
}

function block(titel: string, zeilen: KartenZeile[]): KartenBlock {
  const sortiert = [...zeilen].sort((a, b) => Math.abs(b.betrag) - Math.abs(a.betrag));
  return { titel, zeilen: sortiert, summe: r2(sortiert.reduce((s, z) => s + z.betrag, 0)) };
}

/** GuV-Prognose: Einnahmen und Ausgaben der gezählten Posten. */
export function guvKartenBloecke(posten: readonly SeasonGuvPosten[]): KartenBlock[] {
  const zeilen = sponsorenZusammen(posten.filter((p) => p.counted && Math.abs(p.amount) > 0.004)).map((p) => ({
    key: p.key,
    label: p.label,
    betrag: p.amount,
    ...(p.teile && p.teile.length > 1 ? { teile: p.teile.filter((t) => Math.abs(t.amount) > 0.004).map((t) => ({ label: t.label, betrag: t.amount })) } : {}),
  }));
  return [block("Einnahmen", zeilen.filter((z) => z.betrag > 0)), block("Ausgaben", zeilen.filter((z) => z.betrag < 0))];
}

const INVEST_ARTEN: ReadonlySet<KontoauszugArt> = new Set([
  "kaderaufbau", "transfer_kauf", "transfer_verkauf", "abloese_rate", "weiterverkauf_anteil", "vertragsende_abloese", "handgeld", "arena_ausbau",
  "gebaeude_bau", "gebaeude_rueckbau", "gebaeude_wartung",
]);

function zeilenName(z: Pick<KontoauszugZeile, "art" | "text">): string {
  if (z.art === "marketing_aktion" && z.text.startsWith("Sponsorenabend")) return "Sponsorenabend";
  if (z.art === "sponsor_basis_spieltag" && z.text.includes("TV-Gelder")) return "Sponsor + TV";
  return KONTOAUSZUG_ART_TEXT[z.art] ?? z.art;
}

/**
 * „Einnahmen bisher“ und „Ausgaben bisher“: was wirklich geflossen ist, je Buchungsart und Vorzeichen. Die Summen sind die der Kacheln
 * (Kredit-Aufnahme ist keine Einnahme); Draft, Transfers und Bauten stehen bei den Ausgaben in einem eigenen Block.
 */
export function bisherKartenBloecke(zeilen: readonly KontoauszugZeile[]): KartenBlock[] {
  const gruppen = new Map<string, KartenZeile & { invest: boolean }>();
  for (const z of zeilen) {
    if (z.art === "startkasse" || (z.art === "kredit_aufnahme" && z.betrag > 0)) continue;
    const name = zeilenName(z);
    const key = `${name}:${z.betrag > 0 ? "+" : "-"}`;
    const g = gruppen.get(key) ?? gruppen.set(key, { key, label: name, betrag: 0, invest: INVEST_ARTEN.has(z.art) }).get(key)!;
    g.betrag = r2(g.betrag + z.betrag);
  }
  const alle = [...gruppen.values()];
  return [
    block("Einnahmen", alle.filter((z) => z.betrag > 0)),
    block("Ausgaben laufend", alle.filter((z) => z.betrag < 0 && !z.invest)),
    block("Draft, Transfers, Bauten", alle.filter((z) => z.betrag < 0 && z.invest)),
  ];
}
