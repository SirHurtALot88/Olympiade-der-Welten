import {
  FOUNDATION_NAV_GROUPS,
  type FoundationNavGroup,
} from "@/lib/foundation/foundation-nav-config";
import type { FoundationViewId } from "@/lib/foundation/foundation-view-routing";
import { reorderGlobalTableColumns } from "@/lib/ui/global-table-layout";

export const FOUNDATION_SIDEBAR_ORDER_STORAGE_KEY = "foundation-sidebar-order-v3";
// v3 (2.1.): sechs Bereiche; eine alte gespeicherte Ordnung passt nicht mehr.

export type FoundationSidebarOrderState = Partial<Record<FoundationNavGroup["id"], FoundationViewId[]>>;

export function reorderFoundationSidebarItems(
  currentOrder: FoundationViewId[],
  sourceId: FoundationViewId,
  targetId: FoundationViewId,
): FoundationViewId[] {
  return reorderGlobalTableColumns(currentOrder, sourceId, targetId) as FoundationViewId[];
}

export function applyFoundationSidebarOrder(
  groups: FoundationNavGroup[],
  order: FoundationSidebarOrderState | null,
): FoundationNavGroup[] {
  if (!order) {
    return groups;
  }

  return groups.map((group) => {
    const savedOrder = order[group.id];
    if (!savedOrder?.length) {
      return group;
    }

    const itemById = new Map(group.items.map((item) => [item.id, item]));
    const orderedItems = savedOrder
      .map((id) => itemById.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    const seen = new Set(orderedItems.map((item) => item.id));
    for (const item of group.items) {
      if (!seen.has(item.id)) {
        orderedItems.push(item);
      }
    }

    return {
      ...group,
      items: orderedItems,
    };
  });
}

export function getDefaultFoundationSidebarOrder(): FoundationSidebarOrderState {
  const order: FoundationSidebarOrderState = {};
  for (const group of FOUNDATION_NAV_GROUPS) {
    order[group.id] = group.items.map((item) => item.id);
  }
  return order;
}

export function loadFoundationSidebarOrder(): FoundationSidebarOrderState | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(FOUNDATION_SIDEBAR_ORDER_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as FoundationSidebarOrderState;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function saveFoundationSidebarOrder(order: FoundationSidebarOrderState): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(FOUNDATION_SIDEBAR_ORDER_STORAGE_KEY, JSON.stringify(order));
}

/** Angeheftete Seiten (Stern), oben in der Leiste. Je Browser, also je Mitspieler. */
export const FOUNDATION_MENUE_PINS_STORAGE_KEY = "foundation-menue-pins-v1";
/** Je Bereich die Seite, auf der man dort zuletzt war. */
export const FOUNDATION_MENUE_ZULETZT_STORAGE_KEY = "foundation-menue-zuletzt-v1";
export const FOUNDATION_MENUE_PINS_MAX = 4;

function liesJson<T>(key: string, sonst: T): T {
  if (typeof window === "undefined") return sonst;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? ((JSON.parse(raw) as T) ?? sonst) : sonst;
  } catch {
    return sonst;
  }
}

function schreibJson(key: string, wert: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(wert));
  } catch {
    // Gesperrter Speicher: die Leiste merkt es sich dann nur bis zum Neuladen.
  }
}

export function toggleFoundationPin(pins: FoundationViewId[], id: FoundationViewId): FoundationViewId[] {
  if (pins.includes(id)) return pins.filter((pin) => pin !== id);
  return [...pins, id].slice(-FOUNDATION_MENUE_PINS_MAX);
}

export function loadFoundationPins(): FoundationViewId[] {
  const pins = liesJson<unknown>(FOUNDATION_MENUE_PINS_STORAGE_KEY, []);
  return Array.isArray(pins) ? (pins as FoundationViewId[]).slice(-FOUNDATION_MENUE_PINS_MAX) : [];
}

export function saveFoundationPins(pins: FoundationViewId[]): void {
  schreibJson(FOUNDATION_MENUE_PINS_STORAGE_KEY, pins);
}

export type FoundationZuletzt = Partial<Record<FoundationNavGroup["id"], FoundationViewId>>;

export function loadFoundationZuletzt(): FoundationZuletzt {
  return liesJson<FoundationZuletzt>(FOUNDATION_MENUE_ZULETZT_STORAGE_KEY, {});
}

export function saveFoundationZuletzt(zuletzt: FoundationZuletzt): void {
  schreibJson(FOUNDATION_MENUE_ZULETZT_STORAGE_KEY, zuletzt);
}
