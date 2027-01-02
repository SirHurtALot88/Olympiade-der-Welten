import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { istDraftKandidat, urteilGilt } from "@/app/foundation/draft-modern/draft-tor";
import {
  fehlerText,
  fertigGrundText,
  fertigSperrGrund,
  istStandKonflikt,
  pickHerkunft,
  draftKopfSchluessel,
  wiederholeBeiStandKonflikt,
} from "@/app/foundation/draft-modern/draft-format";
import { baueDraftLeseParameter, baueDraftPostKoerper } from "@/app/foundation/draft-modern/draft-protokoll";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";

const raum: FoundationRoomContext = { roomCode: "ABCD", participantId: "p1", userId: "u1", seatToken: "tok", saveId: "s1", ownerId: null };
const draftLaeuft = (status: "laeuft" | "nachzug" | "fertig", saisonId = "season-1") => ({ saisonId, status }) as never;

describe("Draft-Tor: Entscheidung Draft ja/nein", () => {
  it("fragt bei Aufbau und bei offenem Draft, auch bei ready (Reload im Nachzug)", () => {
    const basis = { saveId: "s1", saisonId: "season-1" };
    expect(istDraftKandidat({ ...basis, leagueSetupStatus: "in_progress", ligaDraft: null })).toBe(true);
    expect(istDraftKandidat({ ...basis, leagueSetupStatus: "failed", ligaDraft: null })).toBe(true);
    expect(istDraftKandidat({ ...basis, leagueSetupStatus: "ready", ligaDraft: draftLaeuft("nachzug") })).toBe(true);
    expect(istDraftKandidat({ ...basis, leagueSetupStatus: "ready", ligaDraft: draftLaeuft("laeuft") })).toBe(true);
  });

  it("fragt nicht: fertiger Draft, Draft einer anderen Saison, kein Draft, kein Spielstand", () => {
    const basis = { saveId: "s1", saisonId: "season-2" };
    expect(istDraftKandidat({ ...basis, leagueSetupStatus: "ready", ligaDraft: draftLaeuft("fertig", "season-2") })).toBe(false);
    expect(istDraftKandidat({ ...basis, leagueSetupStatus: "ready", ligaDraft: draftLaeuft("nachzug", "season-1") })).toBe(false);
    expect(istDraftKandidat({ ...basis, leagueSetupStatus: "ready", ligaDraft: null })).toBe(false);
    expect(istDraftKandidat({ saveId: "loading-save", saisonId: "season-2", leagueSetupStatus: "in_progress", ligaDraft: null })).toBe(false);
  });

  it("ein altes „nein“ gilt nicht mehr, wenn sich die Lage ändert; ein „ja“ bleibt", () => {
    expect(urteilGilt({ saveId: "s1", wert: "nein", schluessel: "a" }, "s1", "a")).toBe(true);
    expect(urteilGilt({ saveId: "s1", wert: "nein", schluessel: "a" }, "s1", "b")).toBe(false);
    expect(urteilGilt({ saveId: "s1", wert: "ja", schluessel: "a" }, "s1", "b")).toBe(true);
    expect(urteilGilt({ saveId: "s1", wert: "ja", schluessel: "a" }, "s2", "a")).toBe(false);
  });
});

describe("Draft-Protokoll: erwarteteNr und Raumfelder", () => {
  it("GET trägt Raumfelder und eigenes Team als Query", () => {
    const p = baueDraftLeseParameter({ saveId: "s1", teamId: "t7", roomContext: raum });
    expect(p.get("roomCode")).toBe("ABCD");
    expect(p.get("participantId")).toBe("p1");
    expect(p.get("seatToken")).toBe("tok");
    expect(p.get("userId")).toBe("u1");
    expect(p.get("teamId")).toBe("t7");
    expect(p.get("activeManagerTeamId")).toBe("t7");
    const solo = baueDraftLeseParameter({ saveId: "s1", teamId: "t7", roomContext: null });
    expect(solo.get("roomCode")).toBeNull();
  });

  it("jeder POST außer starten trägt erwarteteNr = Stand", () => {
    for (const aktion of ["ki_schritt", "ki_hintergrund", "pick", "auslassen", "fertig", "ueberspringen", "auto_pick", "abbrechen"]) {
      const k = baueDraftPostKoerper({ saveId: "s1", teamId: "t7", aktion, stand: 12, roomContext: raum });
      expect(k.erwarteteNr, aktion).toBe(12);
      expect(k.roomCode).toBe("ABCD");
    }
    expect("erwarteteNr" in baueDraftPostKoerper({ saveId: "s1", teamId: "t7", aktion: "starten", stand: 12, roomContext: null })).toBe(false);
  });

  it("ki_schritt.maxPicks bleibt zwischen 1 und 8", () => {
    const m = (maxPicks: number) => baueDraftPostKoerper({ saveId: "s1", teamId: "t7", aktion: "ki_schritt", stand: 0, roomContext: null, extra: { maxPicks } }).maxPicks;
    expect(m(50)).toBe(8);
    expect(m(0)).toBe(1);
    expect(m(3)).toBe(3);
  });

  it("die Seite schickt jeden POST über den gemeinsamen Körperbau", () => {
    const quelle = readFileSync("app/foundation/draft-modern/draft-daten.ts", "utf8");
    expect(quelle).toContain("baueDraftPostKoerper(");
    expect(quelle).toContain("baueDraftLeseParameter(");
    expect((quelle.match(/method: "POST"/g) ?? []).length).toBe(1);
  });
});

describe("Draft-Seite: „Ich bin fertig“ oben, auslassen/überspringen ohne eigenen Knopf (Chris, 02.01.)", () => {
  const live = readFileSync("app/foundation/draft-modern/DraftLive.tsx", "utf8");

  it("die Knöpfe „Pick auslassen“ und „Überspringen“ gibt es nicht mehr, „Ich bin fertig“ steht in der Kopfleiste", () => {
    for (const id of ["draft-auslassen", "draft-ueberspringen", "draft-nicht-picken"]) expect(live).not.toContain(`data-testid="${id}"`);
    expect(live.match(/data-testid="draft-fertig"/g)).toHaveLength(1);
    expect(live).toContain("disabled={!a.mein.darfFertig}");
  });

  it("der goldene Knopf führt weiter, wenn niemand zu holen ist (sonst hinge der Draft)", () => {
    const seite = readFileSync("app/foundation/draft-modern/LigaDraftSeite.tsx", "utf8");
    expect(seite).toContain('return bereit("Ich bin fertig", "Niemand ist mehr bezahlbar"');
    expect(seite).toContain('return bereit("Zum nächsten Pick"');
  });

  it("Grund in Klartext, warum „Ich bin fertig“ noch gesperrt ist", () => {
    expect(fertigSperrGrund({ darfFertig: false, kader: 5 }, 8)).toMatch(/ab 8 Spielern/);
  });
});

describe("Draft-Seite: Fehlertexte und Anzeige", () => {
  it("neue Fehlercodes sind verständlich, Stand-Konflikte still", () => {
    for (const code of ["liga_draft_modus_aus", "erwarteteNr_fehlt", "draft_laeuft_nicht", "auslassen_unter_mindestkader", "draft_schon_fertig", "nur_saison_1", "saison_laeuft_schon", "nur_im_saisonaufbau", "auto_pick_ist_an"]) {
      expect(fehlerText(code), code).not.toMatch(/\(.*\)$/);
    }
    expect(istStandKonflikt("draft_stand_veraltet")).toBe(true);
    expect(istStandKonflikt("erwarteteNr_fehlt")).toBe(true);
    // Zweiter Mensch im Raum hat den Draft beendet: die Seite muss neu laden, nicht im Takt weiterfragen.
    expect(istStandKonflikt("draft_laeuft_nicht")).toBe(true);
    expect(istStandKonflikt("kader_voll")).toBe(false);
  });

  it("zeigt abgebrochen, Notkauf-Grund neutral als KI-Pick", () => {
    expect(fertigGrundText("abgebrochen")).toBe("Draft abgebrochen");
    expect(pickHerkunft({ quelle: "ki", grund: "notkauf_mindestkader" })).toBe("KI");
    expect(pickHerkunft({ quelle: "ki", grund: null })).toBe("KI");
  });
});

describe("Draft-Seite: Überspringen/Auto-Pick/Fertig trotz weiterpickender KI (Abnahme 19.11., F2)", () => {
  it("sendet nach einem Stand-Konflikt erneut, bis die Aktion durchgeht", async () => {
    const antworten = [{ success: false, error: "draft_stand_veraltet" }, { success: false, error: "draft_stand_veraltet" }, { success: true }];
    let aufrufe = 0;
    const ergebnis = await wiederholeBeiStandKonflikt(async () => antworten[aufrufe++]!);
    expect(ergebnis.success).toBe(true);
    expect(aufrufe).toBe(3);
  });

  it("gibt einen echten Fehler sofort zurück und hört nach der Versuchsgrenze auf", async () => {
    let aufrufe = 0;
    const echt = await wiederholeBeiStandKonflikt(async () => {
      aufrufe += 1;
      return { success: false, error: "team_nicht_aktiv" };
    });
    expect(echt.error).toBe("team_nicht_aktiv");
    expect(aufrufe).toBe(1);
    aufrufe = 0;
    const immer = await wiederholeBeiStandKonflikt(async () => {
      aufrufe += 1;
      return { success: false, error: "draft_stand_veraltet" };
    }, 4);
    expect(immer.success).toBe(false);
    expect(aufrufe).toBe(4);
  });

  it("F4: der Shell-Kopf lädt nach, wenn sich der eigene Kader/die eigene Kasse ändert oder der Draft endet — nicht bei fremden Picks", () => {
    const basis = { status: "laeuft", mein: { kader: 3, kasse: 200.5 } };
    expect(draftKopfSchluessel(basis)).toBe(draftKopfSchluessel({ ...basis }));
    expect(draftKopfSchluessel({ ...basis, mein: { kader: 4, kasse: 180 } })).not.toBe(draftKopfSchluessel(basis));
    expect(draftKopfSchluessel({ ...basis, status: "fertig" })).not.toBe(draftKopfSchluessel(basis));
    expect(draftKopfSchluessel({ ...basis, status: "nachzug" })).toBe(draftKopfSchluessel(basis));
    const quelle = readFileSync("app/foundation/draft-modern/LigaDraftSeite.tsx", "utf8");
    expect(quelle).toMatch(/draftKopfSchluessel\(ansicht\)/);
    expect(quelle).toMatch(/hostProps\.loadSave\(activeSaveId\)/);
  });

  it("die Seite schickt Überspringen, Auto-Pick und Fertig über den Neuversuch", () => {
    const quelle = readFileSync("app/foundation/draft-modern/draft-daten.ts", "utf8");
    expect(quelle).toMatch(/sendeStandfest\("ueberspringen"/);
    // 24.12.: Auto-Pick wartet zusätzlich einen Neustart des Servers ab; der Weg darunter bleibt `sendeStandfest`.
    expect(quelle).toMatch(/sendeNeustartfest\("auto_pick"/);
    expect(quelle).toMatch(/wiederholeWennServerWeg\(\(\) => sendeStandfest\(aktion, extra\)/);
    expect(quelle).toMatch(/sendeStandfest\("fertig"\)/);
  });
});
