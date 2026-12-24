import { describe, expect, it } from "vitest";

import { einladungsZiel } from "@/lib/auth/einladungs-ziel";

describe("Einladungslink nach der Anmeldung", () => {
  it("merkt sich nur einen Raum-Pfad dieser App", () => {
    expect(einladungsZiel("/room/872K-U33C")).toBe("/room/872K-U33C");
    for (const fremd of [null, "", "/", "/foundation", "//boese.example", "https://boese.example/room/x", "/room/x/../../api", "/room/a?b=1"]) {
      expect(einladungsZiel(fremd)).toBeNull();
    }
  });
});
