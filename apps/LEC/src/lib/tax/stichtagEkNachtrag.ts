import type { PrismaClient } from "@prisma/client";
import { STICHTAG_LISTE_KEY } from "./lotsDb";

/**
 * Einmaliger EK-Nachtrag für festgeschriebene Stichtag-Lose (Chris 01.01.2027): Die drei privat gekauften Dreireich-Riss-Karten wurden
 * am Stichtag ohne EK festgeschrieben, obwohl der Kaufpreis bekannt war (Probekauf Cardmarket 05.12.2026, ein Verkäufer,
 * docs/enterich-cards/EINKAUFS_CHECK.md). Ohne EK zählt bei § 25a der ganze Verkaufspreis als Marge.
 *
 * Nur diese drei Artikel, nur ihr § 25a-Stichtag-Los und nur, solange dort noch kein EK steht. Alle anderen Lose bleiben unberührt.
 * Jeder Nachtrag wird mit altem Wert, neuem Wert, Zeitpunkt und Quelle in AppSetting `steuer.stichtag.ekNachtrag` vermerkt; zum Umkehren
 * das Los wieder auf den alten Wert (`alt`) setzen. Läuft im Steuer-Takt nach dem Festschreiben und tut danach nichts mehr.
 */
export const EK_NACHTRAG_KEY = "steuer.stichtag.ekNachtrag";
export const EK_NACHTRAG_QUELLE = "Probekauf Cardmarket 05.12.2026 (ein Verkäufer, 16,00 € + 1,25 € Versand), EINKAUFS_CHECK.md";

export const EK_NACHTRAG: readonly { articleId: string; name: string; ek: number }[] = [
  { articleId: "cmxoqa5hs0f4hpe1uqul6nc5f", name: "GLVI-DE031 Dreireich-Riss Hollows", ek: 7 },
  { articleId: "cmxoqa5i10f4ipe1urc4ef4um", name: "GLVI-DE037 Dreireich-Riss Savage Storms", ek: 5 },
  { articleId: "cmxoqa5hk0f4gpe1up03ewru4", name: "GLVI-DE038 Dreireich-Riss Darkness", ek: 4 },
];

export interface EkNachtragEintrag {
  articleId: string;
  lotId: string;
  name: string;
  alt: number | null;
  neu: number;
  am: string;
  quelle: string;
}

export async function loadEkNachtrag(prisma: PrismaClient): Promise<EkNachtragEintrag[]> {
  const row = await prisma.appSetting.findUnique({ where: { key: EK_NACHTRAG_KEY } });
  if (!row) return [];
  try {
    return JSON.parse(row.value) as EkNachtragEintrag[];
  } catch {
    return [];
  }
}

/** Trägt die fehlenden EKs nach; gibt die in diesem Lauf nachgetragenen Einträge zurück (leer, wenn nichts zu tun war). */
export async function stichtagEkNachtragen(prisma: PrismaClient, now: Date = new Date()): Promise<EkNachtragEintrag[]> {
  const ids = EK_NACHTRAG.map((e) => e.articleId);
  const lots = await prisma.stockLot.findMany({ where: { herkunft: "stichtag", topf: "25a", ekBrutto: null, articleId: { in: ids } }, select: { id: true, articleId: true, ekBrutto: true } });
  if (lots.length === 0) return [];
  const neu: EkNachtragEintrag[] = lots.map((l) => {
    const e = EK_NACHTRAG.find((x) => x.articleId === l.articleId)!;
    return { articleId: l.articleId, lotId: l.id, name: e.name, alt: l.ekBrutto, neu: e.ek, am: now.toISOString(), quelle: EK_NACHTRAG_QUELLE };
  });
  await prisma.$transaction(async (tx) => {
    for (const n of neu) await tx.stockLot.update({ where: { id: n.lotId }, data: { ekBrutto: n.neu } });
    // Eingefrorene Stichtagsliste (Export) mitziehen, damit Datei und Lose dasselbe zeigen.
    const liste = await tx.appSetting.findUnique({ where: { key: STICHTAG_LISTE_KEY } });
    if (liste) {
      try {
        const rows = JSON.parse(liste.value) as { id: string; topf: string; ek: number | null }[];
        for (const r of rows) {
          const n = neu.find((x) => x.articleId === r.id);
          if (n && r.topf === "25a" && r.ek == null) r.ek = n.neu;
        }
        await tx.appSetting.update({ where: { key: STICHTAG_LISTE_KEY }, data: { value: JSON.stringify(rows) } });
      } catch {
        // Liste unlesbar: Lose sind maßgeblich, Liste bleibt, wie sie ist.
      }
    }
    const alt = await tx.appSetting.findUnique({ where: { key: EK_NACHTRAG_KEY } });
    const bisher = alt ? (JSON.parse(alt.value) as EkNachtragEintrag[]) : [];
    const value = JSON.stringify([...bisher, ...neu]);
    await tx.appSetting.upsert({ where: { key: EK_NACHTRAG_KEY }, create: { key: EK_NACHTRAG_KEY, value }, update: { value } });
  });
  return neu;
}
