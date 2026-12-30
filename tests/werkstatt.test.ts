import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { aendereEintrag, ladeWerkstatt, leseVorschlagsDateien } from "@/lib/werkstatt/ablage";
import { aendereEigene, bildDateiPfad, ladeAlles, legeNeueAn, loescheEigene, setzeAusschnitt, speichereBild } from "@/lib/werkstatt/eigene";
import { klasseAusWerten } from "@/lib/werkstatt/klasse";
import { werkstattBestand, werkstattListen } from "@/lib/werkstatt/listen";
import { pruefeName } from "@/lib/werkstatt/namen";
import { pruefeVorschlag, pruefeWerte } from "@/lib/werkstatt/pruefung";
import { rechneVorschlag } from "@/lib/werkstatt/rechnung";
import { istUngeprueft, WERKSTATT_ATTRIBUTE, type WerkstattAttribut } from "@/lib/werkstatt/typen";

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
    const { geladen } = leseVorschlagsDateien();
    for (const e of eintraege.filter((x) => !x.eigen)) expect(e.status).toBe(geladen.find((g) => g.id === e.id)!.datei.status);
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

  it("übernimmt Chris' Prüfung: geprüft, seine Werte, unsere Ausgangswerte daneben", () => {
    const grump = ladeWerkstatt().eintraege.find((e) => e.id === "hausmeister-grump")!;
    expect(grump.status).toBe("geprueft");
    expect(grump.vorschlagWerte.will).not.toBe(grump.werte.attributes.will);
    // Eine geänderte Geschichte braucht eine neue Prüfung, ein Regler nicht.
    const regler = { ...grump.werte, attributes: { ...grump.werte.attributes, power: grump.werte.attributes.power + 1 } };
    const gespeichert = aendereEintrag(grump.id, "speichern", regler, "chris");
    expect(gespeichert.ok && gespeichert.eintrag.status).toBe("geprueft");
    const text = aendereEintrag(grump.id, "speichern", { ...regler, kurzzeile: "Neue Zeile" }, "chris");
    expect(text.ok && text.eintrag.status).toBe("zur_pruefung");
  });

  it("lässt „geprüft“ und „von Chris“ nur mit seinem gespeicherten Stand gelten", () => {
    const { geladen } = leseVorschlagsDateien();
    const g = geladen.find((x) => x.id === "hausmeister-grump")!;
    const L = werkstattListen();
    const ohne = pruefeVorschlag({ ...g.datei, geprueftVon: undefined }, g.original, L, werkstattBestand(), false).fehler.join();
    expect(ohne).toContain("geprueft braucht");
    const offen = pruefeVorschlag({ ...g.datei, status: "zur_pruefung" }, g.original, L, werkstattBestand(), false).fehler.join();
    expect(offen).toContain("Beleg ohne Zitat");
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
    const eignung = buildLeagueDisciplineRatingsWithAttributeOverrides([...bestand, roh], "alt").get(roh.id)!;
    const neu = materializeCalculatedEconomyForPlayers([...bestand, { ...roh, disciplineRatings: eignung }]).at(-1)!;
    const gerechnet = rechneVorschlag(werte);
    expect(gerechnet.marktwert).toBe(neu.marketValue);
    expect(gerechnet.gehalt).toBe(neu.salaryDemand);
    expect(rechneVorschlag({ ...werte, attributes: { ...werte.attributes, speed: 99, power: 99, awareness: 99 } }).marktwert).toBeGreaterThan(gerechnet.marktwert);
  }, 30_000);
});

describe("Werkstatt: Neue Figur", () => {
  const vollstaendig = () => ({
    race: "Human",
    alignment: "N",
    gender: "f",
    height: 5,
    subclasses: [werkstattListen().unterklassen[0]!],
    traitsPositive: ["Fearless"],
    traitsNegative: [],
    attributes: Object.fromEntries(WERKSTATT_ATTRIBUTE.map((a) => [a, 50])) as Record<WerkstattAttribut, number>,
    kurztext: "Kommt aus dem Moor.",
    kurzzeile: "",
    persoenlichkeit: {},
  });
  const chris = async () => {
    const { DEFAULT_ACTIVE_OWNER_ID } = await import("@/lib/foundation/team-control-settings");
    sitzung.owner = DEFAULT_ACTIVE_OWNER_ID;
  };
  const eigene = () => ladeAlles().eintraege.filter((e) => e.eigen);

  it("legt leer an, ohne sich zu häufen, und lässt Ramonas Vorschläge in Ruhe", () => {
    const vorschlaege = ladeAlles().eintraege.length;
    const eins = legeNeueAn("chris");
    expect(legeNeueAn("chris").id).toBe(eins.id);
    expect(ladeAlles().eintraege).toHaveLength(vorschlaege + 1);
    expect(ladeAlles().eintraege[0]!.id).toBe(eins.id);
    expect(eins.status).toBe("zur_pruefung");
    expect(ladeWerkstatt().eintraege.some((e) => e.eigen)).toBe(false);
  });

  it("speichert Entwürfe, macht aber nur vollständige Figuren mit freiem Namen fertig", () => {
    const { id } = legeNeueAn("chris");
    const halb = aendereEigene(id, "speichern", { name: "  Qwelle   Zurbarig ", werte: { ...eigene()[0]!.werte, kurztext: "Kommt aus dem Moor." } }, "chris");
    expect(halb.ok && halb.eintrag.name).toBe("Qwelle Zurbarig");
    expect(eigene()[0]!.werte.kurztext).toBe("Kommt aus dem Moor.");
    const zuFrueh = aendereEigene(id, "geprueft", {}, "chris");
    expect(!zuFrueh.ok && zuFrueh.fehler.join()).toContain("Noch offen: Rasse, Geschlecht, Unterklasse, Eigenschaft");

    const doppelt = aendereEigene(id, "geprueft", { werte: vollstaendig(), name: "Mosbärt" }, "chris");
    expect(!doppelt.ok && doppelt.fehler.join()).toContain("vergeben");
    // Auch Ramonas Vorschläge zählen als vergeben.
    const vonRamona = aendereEigene(id, "speichern", { name: ladeWerkstatt().eintraege[0]!.name }, "chris");
    expect(vonRamona.ok && vonRamona.eintrag.eigen!.namen.vergeben.length).toBeGreaterThan(0);

    const fertig = aendereEigene(id, "geprueft", { werte: vollstaendig(), name: "Qwelle Zurbarig" }, "chris");
    expect(fertig.ok && fertig.eintrag.status).toBe("geprueft");
    // Unverändert speichern bleibt geprüft, eine Änderung macht wieder ungeprüft.
    const gleichGespeichert = aendereEigene(id, "speichern", { werte: vollstaendig(), name: "Qwelle Zurbarig" }, "chris");
    expect(gleichGespeichert.ok && gleichGespeichert.eintrag.status).toBe("geprueft");
    const nachtraeglich = aendereEigene(id, "speichern", { werte: { ...vollstaendig(), height: 3 } }, "chris");
    expect(nachtraeglich.ok && istUngeprueft(nachtraeglich.eintrag)).toBe(true);
    aendereEigene(id, "geprueft", {}, "chris");
    // Fällt wieder etwas weg, ist sie Entwurf.
    const wieder = aendereEigene(id, "speichern", { name: "" }, "chris");
    expect(wieder.ok && wieder.eintrag.status).toBe("zur_pruefung");

    // Zweite Figur darf nicht heißen wie die erste.
    aendereEigene(id, "speichern", { name: "Qwelle Zurbarig" }, "chris");
    const zwei = legeNeueAn("chris");
    expect(zwei.id).not.toBe(id);
    const gleich = aendereEigene(zwei.id, "speichern", { name: "Kwelle Zurbarig" }, "chris");
    expect(gleich.ok && gleich.eintrag.eigen!.namen.vergeben).toContain("Qwelle Zurbarig");
  });

  it("lehnt auch im Entwurf Erfundenes ab", () => {
    const { id } = legeNeueAn("chris");
    const falsch = aendereEigene(id, "speichern", { werte: { ...vollstaendig(), race: "Vogelmensch" } }, "chris");
    expect(!falsch.ok && falsch.fehler.join()).toContain("gibt es im Spiel nicht");
    expect(eigene()[0]!.werte.race).toBe("");
  });

  it("blendet Gelöschtes aus, behält es aber auf der Platte", () => {
    const { id } = legeNeueAn("chris");
    aendereEigene(id, "speichern", { name: "Qwelle Zurbarig" }, "chris");
    expect(loescheEigene(id)).toBe(true);
    expect(eigene()).toEqual([]);
    expect(loescheEigene(id)).toBe(false);
    expect(fs.readFileSync(path.join(ordner, "stand", "eigene.json"), "utf8")).toContain("Qwelle Zurbarig");
  });

  it("verkleinert das Bild, schneidet das Gesicht aus und liefert nur eigene Fassungen aus", async () => {
    const { id } = legeNeueAn("chris");
    // Hochkant: oben rot, unten blau.
    const hoch = await sharp({ create: { width: 800, height: 1600, channels: 3, background: "#0000ff" } })
      .composite([{ input: { create: { width: 800, height: 800, channels: 3, background: "#ff0000" } }, top: 0, left: 0 }])
      .png()
      .toBuffer();
    const e = await speichereBild(id, hoch);
    expect(e.ok && e.eintrag.bildUrl).toContain(`/api/werkstatt/bild/${id}.jpg`);
    const masse = async (datei: string) => {
      const m = await sharp(bildDateiPfad(datei)!).metadata();
      return [m.width, m.height];
    };
    expect(await masse(`${id}-gross.jpg`)).toEqual([1200, 1200]);
    expect(await masse(`${id}.jpg`)).toEqual([400, 400]);
    expect(await masse(`${id}-klein.jpg`)).toEqual([160, 160]);

    // Über den Inhalt lesen: sharp merkt sich sonst die Datei unter ihrem Pfad.
    const rotAnteil = async () => (await sharp(fs.readFileSync(bildDateiPfad(`${id}-klein.jpg`)!)).stats()).channels[0]!.mean;
    const gesicht = await setzeAusschnitt(id, { x: 0.3, y: 0.1, kante: 0.3 });
    expect(gesicht.ok && gesicht.eintrag.eigen!.ausschnitt).toEqual({ x: 0.3, y: 0.1, kante: 0.3 });
    expect(await rotAnteil()).toBeGreaterThan(200);
    await setzeAusschnitt(id, { x: 0.3, y: 0.65, kante: 0.3 });
    expect(await rotAnteil()).toBeLessThan(40);

    expect((await setzeAusschnitt(id, { x: 2, y: 0, kante: 0.3 })).ok).toBe(false);
    expect((await speichereBild(id, Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9'/>"))).ok).toBe(false);
    expect((await speichereBild(id, Buffer.from("kein Bild"))).ok).toBe(false);
    for (const boese of ["../eigene.json", `${id}-original.png`, `${id}.jpg/../../x`]) expect(bildDateiPfad(boese)).toBeNull();
  });

  it("lässt nur Chris anlegen, ändern, hochladen und löschen", async () => {
    const neu = await import("@/app/api/werkstatt/eigene/route");
    const eins = await import("@/app/api/werkstatt/eigene/[id]/route");
    const bild = await import("@/app/api/werkstatt/eigene/[id]/bild/route");
    const { id } = legeNeueAn("chris");
    const kontext = { params: Promise.resolve({ id }) };
    sitzung.owner = "user_franky";
    expect((await neu.POST()).status).toBe(403);
    expect((await eins.DELETE(new Request("http://x", { method: "DELETE" }), kontext)).status).toBe(403);
    expect((await bild.POST(new Request("http://x", { method: "POST" }), kontext)).status).toBe(403);
    expect((await bild.PATCH(new Request("http://x", { method: "PATCH" }), kontext)).status).toBe(403);
    await chris();
    expect((await neu.POST()).status).toBe(200);
    expect((await eins.DELETE(new Request("http://x", { method: "DELETE" }), kontext)).status).toBe(200);
  });
});
