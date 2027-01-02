import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { FoundationAreaIcon } from "@/app/foundation/shell/foundation-nav-icons";
import FoundationSidebar from "@/app/foundation/shell/FoundationSidebar";
import { getFoundationBreadcrumb } from "@/lib/foundation/foundation-breadcrumb";
import { FOUNDATION_NAV_GROUPS, NUR_ENTWICKLER_ANSICHTEN, VORSTAND_PUNKT } from "@/lib/foundation/foundation-nav-config";
import { FOUNDATION_MENUE_PINS_MAX, toggleFoundationPin } from "@/lib/foundation/foundation-sidebar-order";
import { normalizeFoundationViewParam, type FoundationViewId } from "@/lib/foundation/foundation-view-routing";

const lies = (rel: string) => readFileSync(path.join(process.cwd(), rel), "utf8");

/** Alles, was bis 2.1. in der linken Leiste stand: nichts davon darf beim Umbau verloren gehen. */
const FRUEHER_IM_MENUE: FoundationViewId[] = [
  "homeV2", "inboxV2", "diszis", "seasonV2", "zeitung", "lineup", "matchdayArena", "teams", "players", "trainingCompact",
  "ausruestung", "trainingV2", "marketing", "prize", "finances", "marketV2", "klubAkte", "scoutingCenterV2", "weltkarte",
  "ranks", "leagueLeaders", "seasonArchive", "encyclopedia", "changelog", "teamSettings",
];

const spielerPunkte = () => FOUNDATION_NAV_GROUPS.flatMap((g) => g.items).filter((i) => !NUR_ENTWICKLER_ANSICHTEN.has(i.id));

describe("Menüleiste mit sechs Bereichen", () => {
  it("hat sechs Bereiche in fester Reihenfolge und dazu das Zahnrad", () => {
    expect(FOUNDATION_NAV_GROUPS.map((g) => g.label)).toEqual(["Heute", "Spieltag", "Mannschaft", "Markt", "Verein", "Liga", "Hilfe"]);
  });

  it("verliert keine Seite, und jede steht genau einmal da", () => {
    const ids = spielerPunkte().map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining([...FRUEHER_IM_MENUE, VORSTAND_PUNKT, "nachDemSpieltag"]));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(getFoundationBreadcrumb(id), id).not.toBeNull();
  });

  it("alte Adressen führen weiter ans Ziel", () => {
    for (const [alt, ziel] of [["inbox", "inboxV2"], ["season", "seasonV2"], ["bestenliste", "leagueLeaders"], ["hq", "homeV2"], ["klubs", "klubAkte"]]) {
      expect(normalizeFoundationViewParam(alt)).toBe(ziel);
    }
  });

  it("rendert jeden Bereich mit Namen und Symbol und jede Seite mit Stern", () => {
    const html = renderToStaticMarkup(<FoundationSidebar activeView="inboxV2" onNavigate={() => {}} zahlByViewId={{ inboxV2: 3 }} />);
    for (const gruppe of FOUNDATION_NAV_GROUPS) {
      expect(html).toContain(`data-testid="foundation-area-${gruppe.id}"`);
      expect(renderToStaticMarkup(<FoundationAreaIcon areaId={gruppe.id} />)).toContain("<svg");
    }
    for (const item of spielerPunkte()) {
      expect(html).toContain(`data-testid="foundation-nav-${item.id}"`);
      expect(html).toContain(`data-testid="foundation-pin-${item.id}"`);
    }
    expect(html).toContain('data-testid="foundation-area-zahl-today"');
    expect(html).toContain('data-testid="foundation-nav-zahl-inboxV2"');
    expect(html).not.toContain("foundation-nav-battleArena");
  });

  it("im Office gilt „Vorstand“ als offene Seite, nicht „Start“", () => {
    const html = renderToStaticMarkup(<FoundationSidebar activeView="homeV2" officeAktiv onNavigate={() => {}} />);
    expect(html).toMatch(/data-testid="foundation-nav-hq"[^>]*aria-current="page"/);
    expect(html).not.toMatch(/data-testid="foundation-nav-homeV2"[^>]*aria-current="page"/);
  });

  it("der Stern heftet an und löst wieder, höchstens vier", () => {
    let pins: FoundationViewId[] = [];
    for (const id of ["lineup", "teams", "marketV2", "finances", "seasonV2"] as FoundationViewId[]) pins = toggleFoundationPin(pins, id);
    expect(pins).toHaveLength(FOUNDATION_MENUE_PINS_MAX);
    expect(pins).not.toContain("lineup");
    expect(toggleFoundationPin(pins, "teams")).not.toContain("teams");
  });

  it("CSS: Feld, Handy-Zeile und Fokusring sind da", () => {
    const css = lies("app/foundation/shell/menue-leiste.css");
    expect(css).toContain('.oly-menue-feld[data-offen="1"]');
    expect(css).toContain("@media (max-width: 760px)");
    expect(css).toContain(":focus-visible");
  });
});
