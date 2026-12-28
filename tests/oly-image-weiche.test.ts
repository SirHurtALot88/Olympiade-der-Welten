/** Das Umetikettieren des oly-app-Images vergleicht mit dem zuletzt GEBAUTEN Commit, nicht mit dem Vor-Commit des Pushs (28.12.). */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const yml = readFileSync(".github/workflows/oly-image.yml", "utf8");

describe("oly-image.yml: Weiche", () => {
  it("nimmt die Basis aus dem Label des laufenden main-Images", () => {
    expect(yml).not.toContain("github.event.before");
    expect(yml).toContain('imagetools inspect "$IMAGE:main"');
    expect(yml).toContain('ci-nur-kartenschmiede.sh "$basis"');
  });

  it("schreibt das Label beim Bauen und meldet sich vor der Weiche bei der Registry an", () => {
    expect(yml).toContain("org.opencontainers.image.revision=${{ github.sha }}");
    expect(yml.indexOf("docker/login-action")).toBeLessThan(yml.indexOf("- id: weiche"));
  });
});
