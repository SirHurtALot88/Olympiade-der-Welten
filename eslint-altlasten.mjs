/**
 * Ausnahmeliste der Projektregeln (eslint-regeln/oly-regeln.mjs): Dateien, die eine Regel
 * heute schon verletzen. Die Regel greift für alle anderen Dateien. Die Liste darf nur
 * SCHRUMPFEN (Wächter: tests/eslint-altlasten-waechter.test.ts). Abbau: docs/regeln/lint-regeln.md
 */
export default {
  "oly/spielregel-env": [
    "lib/arena/arena-regel.ts",
    "lib/marketing/marketing-regel.ts",
    "lib/medaillen/medaillen-regel.ts"
  ],
  "oly/kein-teams-null": [
    "app/api/lineups/legacy/lab-context/route.ts",
    "app/foundation/battle-arena/ArenaVorraum.tsx",
    "app/foundation/battle-arena/FoundationBattleArenaHost.tsx",
    "app/foundation/ranks-v2/RanksModern.tsx",
    "app/foundation/training-modern/PlanR2.tsx",
    "app/foundation/transfermarkt-modern/TransfermarktModern.tsx",
    "lib/ai/ai-needs-picks-compare-service.ts",
    "lib/ai/ai-picks-run-service.ts",
    "lib/ai/unified-pick-planner-service.ts",
    "lib/foundation/battle-arena/arena-vorstellung-tafel.ts",
    "lib/foundation/season-playability-gate.ts",
    "lib/foundation/tabs/foundation-page-module-helpers.tsx",
    "lib/foundation/tabs/use-foundation-market-feed-actions.ts",
    "lib/foundation/tabs/use-foundation-page-state.ts",
    "lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx",
    "lib/season/title-race.ts"
  ],
  "oly/kein-user-local": [],
  "oly/kein-online-4v4-vergleich": [
    "app/api/team-settings/ownership/route.ts",
    "lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx",
    "lib/game/new-game-setup-service.ts",
    "lib/room/room-store.ts"
  ],
  "oly/kein-browser-dialog": [
    "app/HomePageClient.tsx",
    "app/foundation/PlayerGeneratorPanelNewLook.tsx",
    "app/foundation/cockpit-v2/FoundationCockpitPanel.tsx",
    "app/foundation/legacy-lineup-lab/LegacyLineupLabClient.tsx",
    "app/room/[roomCode]/RoomPageClient.tsx",
    "app/start-modern/SpielstaendeSicht.tsx"
  ],
  "oly/determinismus": [
    "lib/resolve/legacy-matchday-resolve-engine.ts",
    "lib/resolve/legacy-matchday-result-apply-service.ts"
  ]
};
