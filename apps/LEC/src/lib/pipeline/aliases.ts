import type { PrismaClient } from "@prisma/client";
/** nameVariant (normalisiert) -> nameNormalized des Ziel-Artikels. */
export type AliasMap = Map<string, string>;

/**
 * Laedt die gelernten Aliasse (ArticleAlias) als AliasMap fuer die
 * Bildzuordnung (`images/sync.ts`): nameVariant (normalisiert) -> nameNormalized des
 * Ziel-Artikels. Gelernt wurden die Aliasse im Datei-Import (am 05.12.2026 entfernt); die Tabelle bleibt Lesequelle.
 */
export async function loadAliasMap(prisma: PrismaClient): Promise<AliasMap> {
  const aliases = await prisma.articleAlias.findMany({
    include: { article: true },
  });
  const map: AliasMap = new Map();
  for (const alias of aliases) {
    map.set(alias.nameVariant, alias.article.nameNormalized);
  }
  return map;
}
