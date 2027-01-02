/**
 * Was in der oberen Zeile steht: die Karten der Woche und „Was ansteht“, ohne Dopplung (ein Eintrag, dessen Briefe schon in einer
 * Karte stehen, fällt weg), rot vorn, höchstens fünf.
 */
import type { KartenInhalt } from "@/app/foundation/start-kalender/karten-inhalt";
import type { StartKachel } from "@/app/foundation/start-kalender/StartLeiste";
import type { WasAnstehtEintrag, WasAnstehtZiel } from "@/lib/foundation/was-ansteht";

const HOECHSTENS = 5;
const ZEICHEN: Record<WasAnstehtEintrag["id"], string> = { verletzte: "✚", ansprache: "!", angebote: "⇄", vertraege: "✎", geld: "C", post: "✉" };

export function baueStartLeiste(input: {
  karten: KartenInhalt[];
  wasAnsteht: readonly WasAnstehtEintrag[];
  spielerBild: (playerId: string) => { src: string | null; kuerzel: string };
  onKarte: () => void;
  onZiel: (ziel: WasAnstehtZiel) => void;
  onMehr: () => void;
}): StartKachel[] {
  const inKarten = new Set(input.karten.flatMap((k) => k.karte.itemIds));
  const karten = input.karten.map(
    (k): StartKachel => ({
      id: k.karte.schluessel,
      titel: k.titel,
      unter: k.kategorie,
      rot: Boolean(k.rot),
      bilder: (k.paar ? k.paar.map((p) => p.bild) : [k.bild]).map((b) => ({ src: b.src, kuerzel: b.kuerzel, art: b.art === "team" || b.art === "truhe" ? b.art : ("spieler" as const) })),
      testId: `start-karte-${k.karte.bereich}`,
      onClick: input.onKarte,
    }),
  );
  const anliegen = input.wasAnsteht
    .filter((e) => !(e.itemIds && e.itemIds.length > 0 && e.itemIds.every((id) => inKarten.has(id))))
    .map(
      (e): StartKachel => ({
        id: e.id,
        titel: e.id === "verletzte" && (e.playerIds?.length ?? 0) > 1 ? `${e.playerIds!.length} verletzt` : e.titel,
        unter: e.text,
        rot: e.rot,
        bilder: (e.playerIds ?? []).slice(0, 2).map((id) => input.spielerBild(id)),
        zeichen: ZEICHEN[e.id],
        testId: `was-ansteht-${e.id}`,
        onClick: () => input.onZiel(e.ziel),
      }),
    );
  const alle = [...karten, ...anliegen].sort((a, b) => Number(b.rot) - Number(a.rot));
  if (alle.length <= HOECHSTENS) return alle;
  const rest = alle.length - (HOECHSTENS - 1);
  return [...alle.slice(0, HOECHSTENS - 1), { id: "mehr", titel: `${rest} weitere`, unter: "stehen im Postfach", rot: false, bilder: [], zeichen: "…", testId: "start-leiste-mehr", onClick: input.onMehr }];
}
