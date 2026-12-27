import { generateKeyPairSync, verify } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ladePrivatenSchluessel, signiereAnfrage } from "./signatur";

describe("eBay-Anfragesignatur (Finances, Ed25519)", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const schluessel = { signingKeyId: "test", jwe: "jwe-test", privateKey: pem };

  it("signiert GET ohne Content-Digest und prüft die Signatur", () => {
    const url = "https://apiz.ebay.com/sell/finances/v1/seller_funds_summary";
    const h = signiereAnfrage(schluessel, { method: "GET", url, created: 1658440308 });
    expect(h["x-ebay-signature-key"]).toBe("jwe-test");
    expect(h["Signature-Input"]).toBe('sig1=("x-ebay-signature-key" "@method" "@path" "@authority");created=1658440308');
    expect(h["Content-Digest"]).toBeUndefined();
    const base = [
      '"x-ebay-signature-key": jwe-test',
      '"@method": GET',
      '"@path": /sell/finances/v1/seller_funds_summary',
      '"@authority": apiz.ebay.com',
      '"@signature-params": ("x-ebay-signature-key" "@method" "@path" "@authority");created=1658440308',
    ].join("\n");
    const sig = Buffer.from(h["Signature"].slice("sig1=:".length, -1), "base64");
    expect(verify(null, Buffer.from(base), publicKey, sig)).toBe(true);
  });

  it("setzt den Query-Teil als @query, @path bleibt der Pfad; Digest bei Body", () => {
    const h = signiereAnfrage(schluessel, { method: "POST", url: "https://apiz.ebay.com/x/y?a=1", created: 1, body: "{}" });
    expect(h["Signature-Input"]).toBe('sig1=("content-digest" "x-ebay-signature-key" "@method" "@path" "@query" "@authority");created=1');
    expect(h["Signature-Input"]).toContain('"content-digest"');
    expect(h["Content-Digest"]).toMatch(/^sha-256=:.+:$/);
  });

  it("liest PKCS#8 als base64 (DER) und als PEM gleich", () => {
    const der = privateKey.export({ type: "pkcs8", format: "der" }).toString("base64");
    expect(ladePrivatenSchluessel(der).asymmetricKeyType).toBe("ed25519");
    expect(ladePrivatenSchluessel(pem).asymmetricKeyType).toBe("ed25519");
  });
});
