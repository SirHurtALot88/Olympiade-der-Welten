import type { PrismaClient } from "@prisma/client";
import type { Spiel } from "../parsing/cardFilter";
import { kartenartOf, ordnerOf } from "../market/kartenart";
import { rarityFromTitle } from "../market/rarity";
import { berechneLadenhueter, type LadenhueterErgebnis } from "./ladenhueterTage";
import { ladeQuoteBasis } from "./verkaufsquoteLoad";

/** Liest Artikel und Verkäufe (nur lesen) und rechnet die Ladenhüter nach Tagen; gemeinsam für Seite und Druckansicht. */
export async function ladeLadenhueterTage(prisma: PrismaClient, now: Date = new Date(), spiel: Spiel | null = null): Promise<LadenhueterErgebnis> {
  const { articles, eingabe, kurve } = await ladeQuoteBasis(prisma, spiel);
  const info = new Map(articles.map((a) => [a.id, a]));
  return berechneLadenhueter(
    eingabe.map((e) => {
      const a = info.get(e.id)!;
      const seltenheit = rarityFromTitle(a.nameRaw);
      const kartenart = kartenartOf(a.cardType);
      return {
        ...e,
        name: a.nameRaw,
        stock: a.stock,
        hidden: a.hidden,
        ausgelistet: a.ebayEndedAt !== null || a.delistMarkedAt !== null,
        beendet: a.ebayEndedAt !== null,
        packQty: a.packQty,
        ebayItemId: a.ebayItemId,
        ordner: ordnerOf(seltenheit, kartenart, a.nameRaw),
        seltenheit,
        kartenart,
        markiert: a.delistMarkedAt !== null,
      };
    }),
    kurve,
    now,
  );
}
