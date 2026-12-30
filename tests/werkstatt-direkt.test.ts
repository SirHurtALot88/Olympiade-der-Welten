import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { apiBrauchtAnmeldung } from "@/proxy";

const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "werkstatt-direkt-"));
process.env.OLY_APP_SQLITE_PATH = path.join(ordner, "oly.sqlite");

const { POST } = await import("@/app/api/werkstatt/direkt/route");
const { erzeugeSchluessel } = await import("@/lib/werkstatt/direkt-schluessel");
const { schalteFrei } = await import("@/lib/werkstatt/freigabe");
const { aendereEintrag } = await import("@/lib/werkstatt/ablage");
const { leseFreigaben } = await import("@/lib/werkstatt/freigabe-ablage");
const { uebertrageWerkstattOptik } = await import("@/lib/werkstatt/optik");
const { holeSpielerOptik } = await import("@/lib/persistence/spieler-optik-db");
const { getDatabase } = await import("@/lib/persistence/sqlite");
const { aendereEigene, ladeAlles, loescheEigene, speichereBild } = await import("@/lib/werkstatt/eigene");

const figur = {
  format: 1,
  status: "zur_pruefung",
  name: "Zwirbel Quastenhut",
  gender: "m",
  race: "Human",
  subclasses: ["Scout", "Hunter"],
  alignment: "N-G",
  traitsPositive: ["Fearless"],
  traitsNegative: ["Lazy"],
  height: 5,
  attributes: Object.fromEntries(["power", "health", "stamina", "speed", "dexterity", "intelligence", "awareness", "determination", "will", "charisma", "spirit", "torment"].map((a) => [a, 40])),
  kurztext: "Ein Kundschafter.",
  kurzzeile: "Findet jeden Weg.",
  bildPrompt: "A wiry human scout with a tasselled hat, standing on a mossy cliff at dusk, dark fantasy portrait.",
};

let schluessel = "";
const ruf = async (daten: unknown, kopf: string | null = schluessel) => {
  const res = await POST(new Request("http://x/api/werkstatt/direkt", { method: "POST", headers: kopf ? { "x-werkstatt-schluessel": kopf } : {}, body: typeof daten === "string" ? daten : JSON.stringify(daten) }));
  return { status: res.status, json: (await res.json()) as { ok: boolean; id: string; neu: boolean; behalten: string[]; fehler: string[]; bild?: string } };
};
const eintrag = (id: string) => ladeAlles().eintraege.find((e) => e.id === id)!;

afterAll(() => fs.rmSync(ordner, { recursive: true, force: true }));

describe("Werkstatt direkt", () => {
  it("ist ohne erzeugten Schlüssel aus", async () => {
    expect((await ruf(figur, "olywerk_irgendwas")).status).toBe(404);
  });

  describe("mit Schlüssel", () => {
    let id = "";
    beforeAll(() => {
      schluessel = erzeugeSchluessel();
    });

    it("lehnt falschen oder fehlenden Schlüssel ab und speichert den Klartext nicht", async () => {
      expect((await ruf(figur, null)).status).toBe(401);
      expect((await ruf(figur, "olywerk_falsch")).status).toBe(401);
      expect(fs.readFileSync(path.join(ordner, "werkstatt", "schluessel.json"), "utf8")).not.toContain(schluessel);
    });

    it("legt eine Figur zur Prüfung an, samt Bild-Prompt", async () => {
      const r = await ruf(figur);
      expect(r.json).toMatchObject({ ok: true, neu: true, behalten: [] });
      id = r.json.id;
      expect(eintrag(id)).toMatchObject({ name: figur.name, status: "zur_pruefung", bildPrompt: figur.bildPrompt });
      expect(eintrag(id).freigabe ?? null).toBeNull();
    });

    it("meldet Fehler klar: Liste, Grenze, Pflichtfeld, Status, Name doppelt", async () => {
      expect((await ruf({ ...figur, name: "Anders Niemand", race: "Feenkönig" })).json.fehler.join()).toContain("Feenkönig");
      expect((await ruf({ ...figur, name: "Anders Niemand", attributes: { ...figur.attributes, speed: 120 } })).json.fehler.join()).toContain("speed");
      expect((await ruf({ ...figur, name: "Anders Niemand", bildPrompt: undefined })).json.fehler.join()).toContain("bildPrompt");
      expect((await ruf({ ...figur, status: "geprueft" })).status).toBe(400);
      expect((await ruf({ ...figur, freigabe: true })).json.fehler.join()).toContain("freigabe");
      expect((await ruf({ ...figur, name: "Zwirbel Quastenhutt" })).json.fehler.join()).toContain(id);
      expect((await ruf("kein json")).status).toBe(400);
      expect((await ruf({ ...figur, originalText: "x".repeat(40_000) })).status).toBe(413);
    });

    it("ergänzt, ohne Chris' verstellte Werte zu überschreiben", async () => {
      const werte = eintrag(id).werte;
      expect(aendereEigene(id, "speichern", { name: figur.name, werte: { ...werte, attributes: { ...werte.attributes, speed: 77 } } }, "chris").ok).toBe(true);
      const r = await ruf({ id, attributes: { speed: 10, power: 55 }, kurzzeile: "Neu." });
      expect(r.json).toMatchObject({ ok: true, neu: false, behalten: ["attributes.speed"] });
      expect(eintrag(id).werte.attributes).toMatchObject({ speed: 77, power: 55, health: 40 });
      expect(eintrag(id).werte.kurzzeile).toBe("Neu.");
      // Auch beim zweiten Mal bleibt Chris' Wert stehen.
      await ruf({ id, attributes: { speed: 10 } });
      expect(eintrag(id).werte.attributes.speed).toBe(77);
    });

    it("nimmt das Bild mit, ergänzt beim gleichen Namen und lässt Chris' Bild stehen", async () => {
      const malen = async (r: number) => (await sharp({ create: { width: 64, height: 64, channels: 3, background: { r, g: 0, b: 0 } } }).png().toBuffer());
      const mit = async (r: number) => ({ ...figur, bildBase64: (await malen(r)).toString("base64"), bildAusschnitt: { x: 0.1, y: 0.1, kante: 0.5 } });
      expect((await ruf({ ...figur, bildBase64: Buffer.from("<svg/>").toString("base64") })).status).toBe(400);
      expect((await ruf(await mit(10))).json).toMatchObject({ id, neu: false, bild: "gespeichert" });
      expect(eintrag(id).eigen!.ausschnitt).toEqual({ x: 0.1, y: 0.1, kante: 0.5 });
      expect((await ruf(await mit(10))).json.bild).toBe("unveraendert");
      expect((await ruf(await mit(200))).json.bild).toBe("gespeichert");
      await speichereBild(id, await malen(99));
      expect((await ruf(await mit(10))).json.bild).toBe("behalten");
      expect(ladeAlles().eintraege.filter((e) => e.name === figur.name)).toHaveLength(1);
    });

    it("rührt geprüfte, gelöschte und fremde Figuren nicht an", async () => {
      expect(aendereEigene(id, "geprueft", {}, "chris").ok).toBe(true);
      expect((await ruf({ id, kurzzeile: "Doch noch." })).status).toBe(409);
      loescheEigene(id);
      expect((await ruf({ id, kurzzeile: "Doch noch." })).status).toBe(404);
      expect((await ruf({ id: "player-0614-swiftfoot", kurzzeile: "x" })).status).toBe(404);
    });
  });

  it("ist als einzige Werkstatt-Route ohne Anmeldung erreichbar", () => {
    const env = { OLY_AUTH_ENABLED: "1" } as unknown as NodeJS.ProcessEnv;
    expect(apiBrauchtAnmeldung("/api/werkstatt/direkt", env, "POST")).toBe(false);
    for (const p of ["/api/werkstatt/direkt/x", "/api/werkstatt/schluessel", "/api/werkstatt/freigabe", "/api/werkstatt/eigene/einfuegen"]) {
      expect(apiBrauchtAnmeldung(p, env, "POST")).toBe(true);
    }
  });

    it("hat keine Obergrenze: auch weit über 100 offene Figuren werden angenommen und angezeigt", async () => {
      const { legeDirektAb } = await import("@/lib/werkstatt/eigene");
      const { bildPrompt, name: _n, format: _f, status: _s, ...werte } = figur;
      const vorher = ladeAlles().eintraege.length;
      for (let i = 0; i < 120; i++) {
        // Weit auseinander, damit die Namensprüfung keine zwei für ähnlich hält.
        const name = `Probe ${createHash("sha1").update(String(i)).digest("hex").replace(/\d/g, (d) => "ghijklmnop"[Number(d)]!).slice(0, 14)}`;
        const r = legeDirektAb({ name, werte: werte as never, mappe: { bildPrompt } });
        expect(r.ok, JSON.stringify(r)).toBe(true);
      }
      expect(ladeAlles().eintraege.length).toBe(vorher + 120);
    }, 120_000);
});

describe("Werkstatt Bildbeschreibung", () => {
  const optik = { wesen: "mensch", detail: "Ein hagerer Kundschafter mit Quastenhut." };

  it("nimmt sie an, reicht sie bei geprüften nach und bringt sie beim Freischalten nach player_optik", async () => {
    schluessel = erzeugeSchluessel();
    expect((await ruf({ ...figur, name: "Optik Ohneform", optik: { wesen: "mensch", quatsch: 1 } })).json.fehler.join()).toContain("optik");
    const r = await ruf({ ...figur, name: "Berta Kieselmund" });
    const id = r.json.id;
    await speichereBild(id, await sharp({ create: { width: 64, height: 64, channels: 3, background: "#333333" } }).png().toBuffer());
    expect(aendereEigene(id, "geprueft", {}, "chris").ok).toBe(true);
    expect((await ruf({ name: "Berta Kieselmund", optik })).json).toMatchObject({ ok: true, neu: false, id });
    expect(eintrag(id).status).toBe("geprueft");

    const frei = schalteFrei(id, "chris");
    expect(frei.ok).toBe(true);
    const playerId = frei.ok ? frei.eintrag.freigabe!.playerId : "";
    uebertrageWerkstattOptik();
    expect(holeSpielerOptik(getDatabase(), playerId)).toEqual(optik);
    // Ein Neustart lädt die Datei neu; die Figur bleibt.
    getDatabase().prepare("DELETE FROM player_optik_quelle").run();
    uebertrageWerkstattOptik();
    expect(holeSpielerOptik(getDatabase(), playerId)).toEqual(optik);
    expect(holeSpielerOptik(getDatabase(), "player-0001-umbros")).not.toBeNull();
    // Ein neues Bild ist eine Änderung: die Figur wartet wieder auf Chris.
    const neuesBild = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#aa0000" } }).png().toBuffer();
    // Das erste Bild muss dafür von der Schnittstelle stammen, sonst bleibt es stehen.
    const b = (await ruf({ ...figur, name: "Bodo Kieselmund", bildBase64: neuesBild.toString("base64") })).json.id;
    expect(aendereEigene(b, "geprueft", {}, "chris").ok).toBe(true);
    const anderes = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#00aa00" } }).png().toBuffer();
    expect((await ruf({ id: b, optik, bildBase64: anderes.toString("base64") })).json.bild).toBe("gespeichert");
    expect(eintrag(b).status).toBe("zur_pruefung");
  });
});

describe("Werkstatt Bildbeschreibung für Vorschläge aus dem Repo", () => {
  it("geht beim Freischalten aus data/werkstatt/optik mit", () => {
    const e = ladeAlles().eintraege.find((x) => x.id === "hausmeister-grump")!;
    aendereEintrag(e.id, "geprueft", e.werte, "test");
    const frei = schalteFrei(e.id, "test");
    expect(frei.ok).toBe(true);
    uebertrageWerkstattOptik();
    const playerId = Object.values(leseFreigaben().figuren).find((f) => f.werkstattId === e.id)!.playerId;
    expect(holeSpielerOptik(getDatabase(), playerId)).toMatchObject({ wesen: "goblin" });
  });
});
