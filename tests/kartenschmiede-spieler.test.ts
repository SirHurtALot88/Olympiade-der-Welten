import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { rolleVon, type KartenZugriff } from "@/lib/kartenschmiede/besitzer";
import { eintragRouten, faehigkeitenRouten, listenRoute } from "@/lib/kartenschmiede/routen";
import { speichereEintrag } from "@/lib/kartenschmiede/karten-store";
import * as sammlungListe from "@/app/api/kartenschmiede/sammlung/route";
import * as sammlungFoto from "@/app/api/kartenschmiede/sammlung/foto/[id]/route";
import * as bildRoute from "@/app/api/kartenschmiede/bild/[key]/route";
import * as vorschauRoute from "@/app/api/kartenschmiede/karten/[id]/vorschau/route";
import { baueKartenschmiedeSeite, kartenschmiedeAusgabe, spielerDokument } from "@/lib/kartenschmiede/seite";

let zugriff: KartenZugriff | null = null;
vi.mock("@/lib/kartenschmiede/besitzer", async orig => ({
  ...(await orig<typeof import("@/lib/kartenschmiede/besitzer")>()),
  kartenZugriff: async () => zugriff,
}));

const als = (wer: string): KartenZugriff => ({ sammlung: "gemeinsam", wer, rolle: rolleVon(wer) });
const kontext = (id: string) => ({ params: Promise.resolve({ id }) });

describe("Kartenschmiede – Spoilerschutz für Mitspielende", () => {
  let ordner: string;
  beforeEach(() => {
    ordner = fs.mkdtempSync(path.join(os.tmpdir(), "kartenschmiede-"));
    process.env.KARTENSCHMIEDE_DIR = ordner;
    speichereEintrag("gemeinsam", "karten", "held-1234abcd", { name: "Ritterin", role: "hero", tier: 3 }, null, "Chris");
    speichereEintrag("gemeinsam", "karten", "boss-1234abcd", { name: "Die Erblühte", role: "enemy", tier: 5 }, null, "Chris");
    speichereEintrag("gemeinsam", "szenarien", "szen-1234abcd", { titel: "Geheim" }, null, "Chris");
  });
  afterEach(() => {
    delete process.env.KARTENSCHMIEDE_DIR;
    fs.rmSync(ordner, { recursive: true, force: true });
  });

  it("ordnet Franky und Ramona den Spielern zu, alle anderen der Spielleitung", () => {
    expect(rolleVon("franky")).toBe("spieler");
    expect(rolleVon("Ramona")).toBe("spieler");
    expect(rolleVon("chris")).toBe("spielleiter");
    expect(rolleVon(undefined)).toBe("spielleiter");
  });

  it("zeigt Spielern nur Helden, der Spielleitung alles", async () => {
    zugriff = als("franky");
    const spieler = await (await listenRoute("karten")()).json();
    expect(spieler.karten.map((k: { name: string }) => k.name)).toEqual(["Ritterin"]);
    zugriff = als("chris");
    const leitung = await (await listenRoute("karten")()).json();
    expect(leitung.karten).toHaveLength(2);
  });

  it("sperrt Spielern Szenarien, Gruppen, Spielstände und Gegnerkarten", async () => {
    zugriff = als("ramona");
    for (const art of ["szenarien", "gruppen", "spielstaende"] as const) expect((await listenRoute(art)()).status).toBe(403);
    expect((await eintragRouten("sammlung").GET(new Request("http://x"), kontext("mini-1234abcd"))).status).toBe(403);
    expect((await eintragRouten("sammlung").PUT(new Request("http://x", { method: "PUT", body: "{}" }), kontext("mini-1234abcd"))).status).toBe(403);
    expect((await sammlungListe.GET(new Request("http://x"))).status).toBe(403);
    expect((await sammlungFoto.GET(new Request("http://x"), kontext("mini-1234abcd"))).status).toBe(403);
    expect((await eintragRouten("szenarien").GET(new Request("http://x"), kontext("szen-1234abcd"))).status).toBe(403);
    expect((await eintragRouten("karten").GET(new Request("http://x"), kontext("boss-1234abcd"))).status).toBe(404);
    expect((await eintragRouten("karten").GET(new Request("http://x"), kontext("held-1234abcd"))).status).toBe(200);
  });

  it("lässt Spieler nur Heldenkarten speichern und löschen", async () => {
    zugriff = als("franky");
    const put = (inhalt: unknown) => new Request("http://x", { method: "PUT", body: JSON.stringify({ inhalt }) });
    const karten = eintragRouten("karten");
    expect((await karten.PUT(put({ name: "Neuer Held", role: "hero" }), kontext("held-neu12345"))).status).toBe(200);
    expect((await karten.PUT(put({ name: "Gegner", role: "enemy" }), kontext("held-neu12345"))).status).toBe(403);
    // vorhandene Gegnerkarte weder überschreiben (auch nicht als „Held“ getarnt) noch löschen
    expect((await karten.PUT(put({ name: "Gekapert", role: "hero" }), kontext("boss-1234abcd"))).status).toBe(403);
    expect((await karten.DELETE(new Request("http://x"), kontext("boss-1234abcd"))).status).toBe(403);
    expect((await karten.DELETE(new Request("http://x"), kontext("held-neu12345"))).status).toBe(200);
    expect((await eintragRouten("gruppen").PUT(put({ name: "G" }), kontext("gruppe-1234abcd"))).status).toBe(403);
    expect((await faehigkeitenRouten.GET()).status).toBe(200);
  });

  it("baut die Karten-Seite für Spieler ohne Kampagnenskripte und ohne Szenarien-Reiter", () => {
    const { kopf, rumpf } = baueKartenschmiedeSeite("spieler");
    const alles = kopf + rumpf;
    expect(alles).not.toContain("{{");
    expect(alles).toContain("window.KARTENSCHMIEDE_SERVER=true");
    // app.js prüft nur, ob die Reiter-Skripte da sind; ihre Definitionen und der Kampagnentext dürfen fehlen
    for (const spoiler of ["window.KartenschmiedeSzenarien =", "window.KartenschmiedeSpiel =", "Sporenuhr", "SPIELMODUS_MAPS", "h-szenarien", "Moosgrab", "Myzel", "sporenhuelle", "Sporenhülle", "Umranken", "Rauschsporen", "Seuchenstich", "Schwarzer Gral", "schwarzer-gral", "Frostfang"]) expect(alles).not.toContain(spoiler);
    for (const tab of ["szenarien", "spielen", "gruppe", "sammlung"]) expect(alles).not.toContain(`data-tab="${tab}"`);
    expect(alles).toContain('data-tab="karten"');
    // keine Gegner-Auswahl: weder Rolle noch „+ Gegner“ und Elite-Version
    expect(alles).not.toContain('<option value="enemy">');
    expect(alles).toMatch(/id="bNewEnemy" hidden/);
    // Heldenvorlagen bleiben
    expect(alles).toContain("Held: Schurke");
    expect(alles).toContain("/kartenschmiede/spieler");
    // Spielleitung bekommt weiter alles
    expect(baueKartenschmiedeSeite("server").rumpf).toContain("h-szenarien");
  });

  it("sperrt Spielern Beispielbilder und Vorschaubilder von Gegnerkarten und trennt den Seiten-Zwischenspeicher", async () => {
    zugriff = als("franky");
    expect((await bildRoute.GET(new Request("http://x"), { params: Promise.resolve({ key: "werwolf" }) })).status).toBe(403);
    expect((await vorschauRoute.GET(new Request("http://x"), kontext("boss-1234abcd"))).status).toBe(404);
    zugriff = als("chris");
    expect((await bildRoute.GET(new Request("http://x"), { params: Promise.resolve({ key: "werwolf" }) })).status).toBe(200);
    const leitung = kartenschmiedeAusgabe("server"), spieler = kartenschmiedeAusgabe("spieler");
    expect(spieler.etag).not.toBe(leitung.etag);
    expect(spieler.html).not.toContain("h-szenarien");
    expect(leitung.html).toContain("h-szenarien");
  });

  it("baut die Spielerseite ohne Kampagnentext", () => {
    const html = spielerDokument();
    expect(html).not.toContain("{{");
    expect(html).toContain("Meine Karte");
    expect(html).toContain("Aktionswürfel");
    expect(html).not.toContain("SPIELMODUS_MAPS");
    expect(html).not.toContain("h-szenarien");
    expect(html).not.toContain("Sporenuhr");
  });
});
