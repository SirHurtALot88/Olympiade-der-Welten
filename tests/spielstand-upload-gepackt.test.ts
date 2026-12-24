import { gzipSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { packeSpielstandUpload } from "@/lib/foundation/tabs/use-foundation-persist";
import { leseSpielstandUpload } from "@/lib/server/spielstand-upload";

const anfrage = (body: BodyInit, headers: Record<string, string>) =>
  new Request("http://localhost/api/singleplayer-state", { method: "PUT", headers, body });

describe("Spielstand gepackt hochladen", () => {
  const spielstand = { saveId: "s1", namen: Array.from({ length: 20_000 }, (_, i) => `Spielerin Ö-${i} 🏆`), zahl: 0.1 + 0.2 };
  const json = JSON.stringify(spielstand);

  it("packt grosse Stände und der Server liest denselben Inhalt", async () => {
    const upload = await packeSpielstandUpload(json);
    expect(upload.headers["Content-Encoding"]).toBe("gzip");
    expect((upload.body as Blob).size).toBeLessThan(json.length / 3);
    await expect(leseSpielstandUpload(anfrage(upload.body, upload.headers))).resolves.toEqual(spielstand);
  });

  it("lässt kleine Körper ungepackt und liest sie wie bisher", async () => {
    const upload = await packeSpielstandUpload('{"saveId":"s1"}');
    expect(upload.headers["Content-Encoding"]).toBeUndefined();
    await expect(leseSpielstandUpload(anfrage(upload.body, upload.headers))).resolves.toEqual({ saveId: "s1" });
  });

  it("liest auch von anderswo gepackte Körper und wirft bei Unsinn", async () => {
    const headers = { "Content-Type": "application/json", "Content-Encoding": "gzip" };
    await expect(leseSpielstandUpload(anfrage(gzipSync(json), headers))).resolves.toEqual(spielstand);
    await expect(leseSpielstandUpload(anfrage("kein gzip", headers))).rejects.toThrow();
  });
});
