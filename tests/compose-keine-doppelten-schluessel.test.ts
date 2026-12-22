import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * 22.12.: #3002 trug `OLY_ZEITFAHREN_RUNDFAHRT` ein zweites Mal in die Compose-Datei ein. `docker compose` bricht dann an der
 * ganzen Datei ab, der Server konnte kein neues Abbild mehr ziehen und blieb still auf dem alten Stand.
 */
function doppelteSchluessel(yaml: string): string[] {
  const doppelt: string[] = [];
  let einzug = -1;
  let gesehen = new Set<string>();
  yaml.split("\n").forEach((zeile, i) => {
    if (/^\s*(#|$)/.test(zeile)) return;
    const tiefe = zeile.length - zeile.trimStart().length;
    if (tiefe <= einzug) einzug = -1;
    if (/^\s*environment:\s*$/.test(zeile)) {
      einzug = tiefe;
      gesehen = new Set();
      return;
    }
    const name = einzug >= 0 ? /^\s*([A-Za-z_][A-Za-z0-9_]*):/.exec(zeile)?.[1] : undefined;
    if (!name) return;
    if (gesehen.has(name)) doppelt.push(`${name} (Zeile ${i + 1})`);
    gesehen.add(name);
  });
  return doppelt;
}

describe("Compose-Datei des Servers", () => {
  it("nennt in keinem environment-Block einen Schalter zweimal", () => {
    expect(doppelteSchluessel(readFileSync(join(process.cwd(), "deploy/hetzner/docker-compose.yml"), "utf8"))).toEqual([]);
  });

  it("findet eine doppelte Zeile", () => {
    expect(doppelteSchluessel("services:\n  a:\n    environment:\n      X: 1\n      # Kommentar\n      X: 2\n    ports:\n")).toEqual(["X (Zeile 6)"]);
  });
});
