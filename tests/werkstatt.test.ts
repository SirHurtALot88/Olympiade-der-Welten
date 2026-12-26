import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { aendereEintrag, ladeWerkstatt, leseVorschlagsDateien } from "@/lib/werkstatt/ablage";
import { klasseAusWerten } from "@/lib/werkstatt/klasse";
import { werkstattBestand, werkstattListen } from "@/lib/werkstatt/listen";
import { pruefeName } from "@/lib/werkstatt/namen";
import { pruefeVorschlag, pruefeWerte } from "@/lib/werkstatt/pruefung";
import { rechneVorschlag } from "@/lib/werkstatt/rechnung";

const sitzung = vi.hoisted(() => ({ owner: "" }));
vi.mock("@/lib/auth/session", () => ({ resolveAuthoritativeWriteOwnerId: async () => sitzung.owner }));

let ordner: string;
beforeEach(async () => {
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "werkstatt-"));
  fs.cpSync(path.join(process.cwd(), "data", "werkstatt"), ordner, { recursive: true });
  process.env.OLY_WERKSTATT_DIR = ordner;
  process.env.OLY_WERKSTATT_STAND = path.join(ordner, "stand", "pruefung.json");
});
afterEach(() => {
  delete process.env.OLY_WERKSTATT_DIR;
  delete process.env.OLY_WERKSTATT_STAND;
  fs.rmSync(ordner, { recursive: true, force: true });
});

describe("Spieler-Werkstatt", () => {
  it("nimmt jeden eingecheckten Vorschlag an", () => {
    const { eintraege, abgelehnt } = ladeWerkstatt();
    expect(abgelehnt).toEqual([]);
    expect(eintraege.length).toBeGreaterThan(0);
    for (const e of eintraege) expect(e.status).toBe("zur_pruefung");
  });

  it("lehnt Erfundenes und Widersprüche ab", () => {
    const L = werkstattListen();
    const werte = ladeWerkstatt().eintraege[0]!.vorschlag;
    expect(pruefeWerte(werte, L)).toEqual([]);
    expect(pruefeWerte({ ...werte, race: "Vogelmensch" }, L).join()).toContain("gibt es im Spiel nicht");
    expect(pruefeWerte({ ...werte, traitsPositive: ["Royal"] }, L).join()).toContain("gibt es im Spiel nicht");
    expect(pruefeWerte({ ...werte, traitsPositive: ["Fearless"], traitsNegative: ["Timid"] }, L).join()).toContain("Widerspruch");
  });

  it("speichert festgelegte Netz-Achsen samt Ausgangswerten und lässt sie wieder frei", () => {
    const erster = ladeWerkstatt().eintraege[0]!;
    const achsen = Object.keys(erster.vorschlag.persoenlichkeit);
    expect(achsen.length).toBeGreaterThan(1);
    const [frei, ...rest] = achsen as Array<keyof typeof erster.werte.persoenlichkeit>;
    const persoenlichkeit = { ...erster.werte.persoenlichkeit, [rest[0]!]: 55 };
    delete persoenlichkeit[frei!];
    expect(aendereEintrag(erster.id, "speichern", { ...erster.werte, persoenlichkeit }, "chris").ok).toBe(true);
    const danach = ladeWerkstatt().eintraege.find((e) => e.id === erster.id)!;
    expect(danach.werte.persoenlichkeit).toEqual(persoenlichkeit);
    const stand = JSON.parse(fs.readFileSync(process.env.OLY_WERKSTATT_STAND!, "utf8"));
    expect(stand.eintraege[erster.id].vorschlag.persoenlichkeit).toEqual(erster.vorschlag.persoenlichkeit);
    expect(pruefeWerte({ ...erster.werte, persoenlichkeit: { AGG: 101 } }, werkstattListen()).join()).toContain("1 bis 100");
    expect(pruefeWerte({ ...erster.werte, persoenlichkeit: { MUT: 5 } as never }, werkstattListen()).join()).toContain("gibt es im Spiel nicht");
  });

  it("verlangt beim Einspielen Textstellen fürs Netz und ähnliche Spieler", () => {
    const bestand = werkstattBestand();
    const { geladen } = leseVorschlagsDateien();
    const g = geladen.find((x) => Object.keys(x.datei.persoenlichkeit ?? {}).length > 0)!;
    const L = werkstattListen();
    const ohne = pruefeVorschlag({ ...g.datei, persoenlichkeitGrund: [], vergleich: [] }, g.original, L, bestand).fehler.join();
    expect(ohne).toContain("Beleg fehlt");
    expect(ohne).toContain("3 bis 5");
    expect(ladeWerkstatt().eintraege[0]!.vergleichSchnitt.speed).toBeGreaterThan(0);
  });

  it("vergibt keinen Namen doppelt, auch nicht ähnlich geschrieben", () => {
    const bestand = werkstattBestand();
    for (const name of ["Moosbert", "Mosbert", "Mosbärt"]) expect(pruefeName(name, bestand).vergeben.length).toBeGreaterThan(0);
    const { geladen } = leseVorschlagsDateien();
    const g = geladen[0]!;
    const doppelt = { ...g.datei, name: "Moosbert" };
    const { fehler } = pruefeVorschlag(doppelt, `${g.original}\nMoosbert`, werkstattListen(), bestand);
    expect(fehler.join()).toContain("vergeben");
  });

  it("merkt sich Änderungen und Status, ohne den Vorschlag anzufassen", () => {
    const erster = ladeWerkstatt().eintraege[0]!;
    const datei = path.join(ordner, "vorschlaege", `${erster.id}.json`);
    const vorher = fs.readFileSync(datei, "utf8");
    const werte = { ...erster.werte, attributes: { ...erster.werte.attributes, speed: erster.werte.attributes.speed + (erster.werte.attributes.speed > 50 ? -3 : 3) } };
    const ergebnis = aendereEintrag(erster.id, "geprueft", werte, "chris");
    expect(ergebnis.ok).toBe(true);
    const danach = ladeWerkstatt().eintraege.find((e) => e.id === erster.id)!;
    expect(danach.status).toBe("geprueft");
    expect(danach.werte.attributes.speed).toBe(werte.attributes.speed);
    expect(danach.vorschlag.attributes.speed).toBe(erster.vorschlag.attributes.speed);
    expect(fs.readFileSync(datei, "utf8")).toBe(vorher);

    // Neu eingespielt: wieder zur Prüfung, Chris' Änderung bleibt, der Rest folgt dem neuen Vorschlag.
    const neu = JSON.parse(vorher);
    neu.attributes.power += neu.attributes.power > 50 ? -1 : 1;
    neu.belege.find((b: { feld: string }) => b.feld === "power").wert = neu.attributes.power;
    fs.writeFileSync(datei, JSON.stringify(neu));
    const wieder = ladeWerkstatt().eintraege.find((e) => e.id === erster.id)!;
    expect(wieder.status).toBe("zur_pruefung");
    expect(wieder.neuEingespielt).toBe(true);
    expect(wieder.werte.attributes.speed).toBe(werte.attributes.speed);
    expect(wieder.werte.attributes.power).toBe(neu.attributes.power);

    const zurueck = aendereEintrag(erster.id, "zuruecksetzen", undefined, "chris");
    expect(zurueck.ok && zurueck.eintrag.geaendert).toBe(false);
  });

  it("setzt „geprüft“ zurück, wenn die Geschichte geändert wird", () => {
    const erster = ladeWerkstatt().eintraege[0]!;
    aendereEintrag(erster.id, "geprueft", erster.werte, "chris");
    const regler = aendereEintrag(erster.id, "speichern", { ...erster.werte, height: erster.werte.height === 5 ? 6 : 5 }, "chris");
    expect(regler.ok && regler.eintrag.status).toBe("geprueft");
    const text = aendereEintrag(erster.id, "speichern", { ...erster.werte, kurzzeile: "Neue Zeile" }, "chris");
    expect(text.ok && text.eintrag.status).toBe("zur_pruefung");
    expect(text.ok && text.eintrag.werte.kurzzeile).toBe("Neue Zeile");
  });

  it("vergibt keine Klasse, sie folgt aus den Werten", () => {
    const erster = ladeWerkstatt().eintraege[0]!;
    expect(erster.werte).not.toHaveProperty("className");
    const werte = { ...erster.werte, attributes: { ...erster.werte.attributes } };
    for (const a of Object.keys(werte.attributes) as Array<keyof typeof werte.attributes>) werte.attributes[a] = 20;
    const viele = new Set([klasseAusWerten(werte), klasseAusWerten({ attributes: { ...werte.attributes, power: 99, health: 99 } }), klasseAusWerten({ attributes: { ...werte.attributes, charisma: 99, spirit: 99 } })]);
    expect(viele.size).toBeGreaterThan(1);
  });

  it("lässt nur Chris ändern", async () => {
    const { POST } = await import("@/app/api/werkstatt/pruefung/route");
    const erster = ladeWerkstatt().eintraege[0]!;
    const anfrage = () => new Request("http://x/api/werkstatt/pruefung", { method: "POST", body: JSON.stringify({ id: erster.id, aktion: "geprueft" }) });
    for (const fremd of ["user_franky", "pruefer"]) {
      sitzung.owner = fremd;
      expect((await POST(anfrage())).status).toBe(403);
    }
    expect(ladeWerkstatt().eintraege[0]!.status).toBe("zur_pruefung");
    const { DEFAULT_ACTIVE_OWNER_ID } = await import("@/lib/foundation/team-control-settings");
    sitzung.owner = DEFAULT_ACTIVE_OWNER_ID;
    expect((await POST(anfrage())).status).toBe(200);
    expect(ladeWerkstatt().eintraege[0]!.status).toBe("geprueft");
  });

  it("rechnet Marktwert und Gehalt wie das Spiel, wenn die Figur dazukommt", async () => {
    const { materializeCalculatedEconomyForPlayers } = await import("@/lib/player-formulas/imported-player-economy");
    const { buildLeagueDisciplineRatingsWithAttributeOverrides } = await import("@/lib/player-formulas/discipline-rating-engine");
    const werte = ladeWerkstatt().eintraege[0]!.vorschlag;
    const bestand = werkstattBestand();
    const roh = { ...bestand[0]!, id: "probe-neu", name: "Probe", className: klasseAusWerten(werte), traitsPositive: werte.traitsPositive, traitsNegative: werte.traitsNegative, attributeSheetStats: { ...bestand[0]!.attributeSheetStats!, ...werte.attributes } };
    const eignung = buildLeagueDisciplineRatingsWithAttributeOverrides([...bestand, roh]).get(roh.id)!;
    const neu = materializeCalculatedEconomyForPlayers([...bestand, { ...roh, disciplineRatings: eignung }]).at(-1)!;
    const gerechnet = rechneVorschlag(werte);
    expect(gerechnet.marktwert).toBe(neu.marketValue);
    expect(gerechnet.gehalt).toBe(neu.salaryDemand);
    expect(rechneVorschlag({ ...werte, attributes: { ...werte.attributes, speed: 99, power: 99, awareness: 99 } }).marktwert).toBeGreaterThan(gerechnet.marktwert);
  }, 30_000);
});
