/** Chris 22.12.: Spieler anklicken zeigt seine Sicht und setzt ihn nie. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { klickAuswahl, NICHTS_GEWAEHLT, type Auswahl } from "@/lib/lineups/einsatzliste-auswahl";

const ZUSTAENDE: Auswahl[] = [NICHTS_GEWAEHLT, { art: "spieler", id: "a" }, { art: "spieler", id: "b" }, { art: "platz", slotKey: "d1::0" }, { art: "platz", slotKey: "d1::1" }];

describe("Auswahl in der Einsatzliste", () => {
  it("Klick auf einen Spieler setzt nie, egal was vorher gewählt war", () => {
    for (const vorher of ZUSTAENDE) {
      for (const id of ["a", "b"]) expect(klickAuswahl(vorher, { typ: "spieler", id }).setzen).toBeNull();
    }
    expect(klickAuswahl({ art: "platz", slotKey: "d1::0" }, { typ: "spieler", id: "a" })).toEqual({ auswahl: { art: "spieler", id: "a" }, setzen: null });
  });

  it("Titelzeile, Klick ins Leere und derselbe Klick nochmal setzen nichts und heben auf", () => {
    for (const vorher of ZUSTAENDE) {
      expect(klickAuswahl(vorher, { typ: "platzTitel", slotKey: "d1::0" }).setzen).toBeNull();
      expect(klickAuswahl(vorher, { typ: "leeren" })).toEqual({ auswahl: NICHTS_GEWAEHLT, setzen: null });
    }
    expect(klickAuswahl({ art: "spieler", id: "a" }, { typ: "spieler", id: "a" }).auswahl).toEqual(NICHTS_GEWAEHLT);
    expect(klickAuswahl({ art: "platz", slotKey: "d1::0" }, { typ: "platzTitel", slotKey: "d1::0" }).auswahl).toEqual(NICHTS_GEWAEHLT);
  });

  it("gesetzt wird nur über einen Platz: leerer Platz oder „Einsetzen“", () => {
    expect(klickAuswahl({ art: "spieler", id: "a" }, { typ: "leererPlatz", slotKey: "d1::2" }).setzen).toEqual({ slotKey: "d1::2", id: "a" });
    expect(klickAuswahl({ art: "spieler", id: "a" }, { typ: "einsetzen", slotKey: "d1::1" })).toEqual({ auswahl: NICHTS_GEWAEHLT, setzen: { slotKey: "d1::1", id: "a" } });
    const platz: Auswahl = { art: "platz", slotKey: "d1::0" };
    expect(klickAuswahl(platz, { typ: "einsetzen", slotKey: "d1::0", id: "b" })).toEqual({ auswahl: platz, setzen: { slotKey: "d1::0", id: "b" } });
    expect(klickAuswahl(NICHTS_GEWAEHLT, { typ: "leererPlatz", slotKey: "d1::2" })).toEqual({ auswahl: { art: "platz", slotKey: "d1::2" }, setzen: null });
    expect(klickAuswahl(NICHTS_GEWAEHLT, { typ: "einsetzen", slotKey: "d1::2" }).setzen).toBeNull();
  });

  it("die Seite benutzt diese Regel: die Kaderzeile meldet nur „spieler“ und ist nie wegen eines fehlenden Platzes gesperrt", () => {
    const quelle = readFileSync("app/foundation/legacy-lineup-lab/EinsatzlisteModern.tsx", "utf8");
    const zeile = quelle.slice(quelle.indexOf("onZeile={"), quelle.indexOf("leer={", quelle.indexOf("onZeile={")));
    expect(zeile).toContain('klick({ typ: "spieler", id: z.id })');
    expect(zeile).not.toContain("setzeAuf");
    expect(quelle).not.toContain("disabled: !kannBedienen || Boolean(z.sperre) || !fokusSlot");
  });
});
