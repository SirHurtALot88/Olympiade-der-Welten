import path from "node:path";
import fs from "node:fs/promises";

import { describe, expect, it } from "vitest";

const barPath = path.join(process.cwd(), "components/foundation/FoundationRoomFlowBar.tsx");
const shellBodyPath = path.join(process.cwd(), "app/foundation/FoundationShellRouterBody.tsx");
const liveSyncPath = path.join(process.cwd(), "lib/foundation/tabs/use-foundation-live-sync.ts");
const scopePath = path.join(process.cwd(), "lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx");

describe("Foundation-Shell Room-Flow-Leiste", () => {
  it("zeigt den echten Stand des Spieltags statt der alten Bereit-Schritte", async () => {
    const barText = await fs.readFile(barPath, "utf8");

    expect(barText).toContain("data-testid=\"foundation-room-flow-bar\"");
    expect(barText).toContain("useRaumSpieltagStand");
    expect(barText).toContain("standWarteText");
    // Keine eigene Abstimmung mehr in der Leiste: kein Bereit-Knopf, kein Socket-Emit, kein zweites Abo.
    expect(barText).not.toContain("emitRoomFlowButtonAction");
    expect(barText).not.toContain("foundation-room-flow-button");
    expect(barText).not.toMatch(/\.on\(\s*["'](roomJoined|roomState|roomError)["']/);
  });

  it("ist in die Foundation-Shell eingehaengt und ersetzt die Flow-Details im Chip-Tooltip", async () => {
    const shellText = await fs.readFile(shellBodyPath, "utf8");

    expect(shellText).toContain("FoundationRoomFlowBar");
    expect(shellText).toContain("<FoundationRoomFlowBar roomContext={roomContext} roomLiveState={roomLiveState} />");
    // In der Arena wird sie nicht eingehaengt, sie wuerde das Bild verdecken (23.12.).
    expect(shellText).toContain('roomContext && roomLiveState && activeView !== "matchdayArena" && activeView !== "battleArena"');
    // Der Tooltip zeigt keine Flow-Schritt-Details mehr — die stehen jetzt sichtbar in der
    // Leiste. Zwei Stellen mit derselben Wahrheit waeren nur eine Quelle fuer Drift gewesen.
    expect(shellText).not.toMatch(/Schritt: \$\{getRoomFlowStep/);
  });

  it("navigiert bei einem Room-Flow-Schrittwechsel automatisch in die passende View", async () => {
    const liveSyncText = await fs.readFile(liveSyncPath, "utf8");
    const scopeText = await fs.readFile(scopePath, "utf8");

    expect(liveSyncText).toContain("onRoomFlowStepChanged");
    expect(liveSyncText).toContain("mapRoomFlowViewToFoundationViewId");
    // Guard: nur bei echtem Schrittwechsel navigieren, nicht bei jedem State-Broadcast.
    expect(liveSyncText).toContain("lastRoomFlowStepRef");
    expect(liveSyncText).toContain("previousStep === roomFlowStep");

    expect(scopeText).toContain("onRoomFlowStepChanged");
    expect(scopeText).toContain("onHostStartedArena");
  });
});
