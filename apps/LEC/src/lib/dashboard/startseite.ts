import type { DashboardViewModel, MoverItem, SortimentRow } from "./viewModel";
import { taskCounts, type TaskKey } from "./tasks";
import { capitalByAge, type CapitalAge } from "./kapitalAlter";
import { findDuplicateGroups } from "./board";

/**
 * Daten der Startseite, auf dem Server gerechnet (Chris 12.12.2026: „das erste Laden dauert sehr lange“). Vorher gingen alle rund 3.800
 * Sortiment-Zeilen (über 10 MB HTML) an den Browser, nur damit er daraus 15 Zeilen und ein paar Zähler rechnet. Jetzt gehen nur die
 * gezeigten Zeilen und die Zähler hinaus; die Rechnung ist dieselbe wie vorher in `DashboardShell`/`DashboardBlocks`.
 */

/** Eine gezeigte Zeile (nur, was die Kachel braucht). */
export interface StartZeile {
  articleId: string;
  nameRaw: string;
  stock: number;
  qty30: number;
  qty90: number;
}

export interface Startseite {
  counts: Record<TaskKey, number>;
  /** Kapital nach Alter ohne die Einzelliste (die steht in `mustGo`). */
  age: Omit<CapitalAge, "items">;
  good: { r: StartZeile; profit: number }[];
  top: number;
  topShare: number;
  soldOutGood: number;
  fallingCount: number;
  falling: StartZeile[];
  lossCount: number;
  cheap: number;
  mustGo: { r: StartZeile; capital: number; days: number }[];
  moversBad: MoverItem[];
  cardArticleCount: number;
}

const zeile = (r: SortimentRow): StartZeile => ({ articleId: r.articleId, nameRaw: r.nameRaw, stock: r.stock, qty30: r.windows["30"]?.qty ?? 0, qty90: r.windows["90"]?.qty ?? 0 });

export function baueStartseite(vm: DashboardViewModel, now: number = Date.now()): Startseite {
  const rows = vm.sortiment;
  const { items, ...age } = capitalByAge(rows, now);
  const counts = taskCounts(rows, new Set(findDuplicateGroups(rows).keys()));
  const active = rows.filter((r) => r.active && !r.hidden);
  const q = (r: SortimentRow, w: "30" | "90") => r.windows[w]?.qty ?? 0;
  // Läuft gut: Verkauf in 30 T, Marge nicht negativ; nach Gewinn (Gewinn je Stück x Stück 30 T)
  const good = active
    .filter((r) => q(r, "30") > 0 && r.today && r.today.profitPerUnit >= 0)
    .map((r) => ({ r: zeile(r), profit: q(r, "30") * (r.today?.profitPerUnit ?? 0) }))
    .sort((a, b) => b.profit - a.profit)
    .slice(0, 5);
  const top = active.filter((r) => r.articleClass === "champion" || r.articleClass === "solide");
  const rev = active.reduce((n, r) => n + (r.revenue365 ?? 0), 0);
  const topShare = rev > 0 ? top.reduce((n, r) => n + (r.revenue365 ?? 0), 0) / rev : 0;
  const soldOutGood = active.filter((r) => r.stock <= 0 && q(r, "90") > 0).length;
  // Läuft schlecht
  const falling = active.filter((r) => r.articleClass === "faellt_ab" && r.stock > 0).sort((a, b) => (b.revenue365 ?? 0) - (a.revenue365 ?? 0));
  const lossCount = active.filter((r) => !r.ekMissing && r.dbIIPercent < 0 && q(r, "90") > 0).length;
  const cheap = active.filter((r) => r.market?.rated && r.market.status === "zu_guenstig").length;
  // Muss weg: Langsam + Ladenhüter
  const byId = new Map(rows.map((r) => [r.articleId, r]));
  const mustGo = items
    .filter((i) => i.group === "langsam" || i.group === "ladenhueter")
    .slice(0, 5)
    .flatMap((i) => {
      const r = byId.get(i.articleId);
      return r ? [{ r: zeile(r), capital: i.capital, days: i.days }] : [];
    });
  return {
    counts,
    age,
    good,
    top: top.length,
    topShare,
    soldOutGood,
    fallingCount: falling.length,
    falling: falling.slice(0, 2).map(zeile),
    lossCount,
    cheap,
    mustGo,
    moversBad: vm.moversBad.slice(0, 3),
    cardArticleCount: vm.totals.cardArticleCount,
  };
}


