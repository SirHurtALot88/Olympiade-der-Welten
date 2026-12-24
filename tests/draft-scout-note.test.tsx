import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { brettFitPasst, DraftBrett } from "@/app/foundation/draft-modern/DraftLive";

/** Chris 23.12.: Favoriten aus der Scout-Mappe im Draft „mit allen Informationen“ wiederfinden. */

const sicht = (id: string) => {
  const achse = { anzeige: "B", exakt: true, sortWert: 3 };
  return {
    playerId: id,
    name: `Spieler ${id}`,
    stufe: 5,
    disziplinen: { hockey: { text: "82", exakt: true, schaetzung: 82, von: null, bis: null } },
    achsen: { pow: achse, spe: achse, men: achse, soc: achse },
  };
};

const brett = (ids: string[], teil: Record<string, unknown>) => {
  const zeilen = ids.map((id) => ({
    item: { playerId: id, name: `Spieler ${id}`, className: "Rogue", race: "Lizard", marketValue: 50, salary: 10, traitsPositive: [], traitsNegative: [] },
    sicht: sicht(id),
    gehaltEcht: 10,
  }));
  const k = {
    ansicht: { mein: null, gefragt: {}, verlauf: [], picks: 0 },
    zeilen,
    zeilenById: new Map(zeilen.map((z) => [z.item.playerId, z])),
    feedBusy: false,
    feedFehler: null,
    nebelAus: true,
    disziplin: "hockey",
    setDisziplin: () => undefined,
    wunsch: new Set<string>(),
    toggleWunsch: () => undefined,
    streicheWunsch: () => undefined,
    portrait: () => null,
    profil: () => undefined,
    klick: () => undefined,
    nameKlick: () => undefined,
    wahl: null,
    setWahl: () => undefined,
    ...teil,
  };
  return renderToStaticMarkup(createElement(DraftBrett, { k: k as never, aktionen: {} as never, tastenAktiv: false }));
};

const note = { text: "2+", stufe: 2, punkte: 81, sicher: "sicher", hebt: [], drueckt: [], wort: "Stammspieler", ton: "gut", satz: "Passt." };

describe("Draft-Brett: Scout-Note wie in der Mappe", () => {
  it("zeigt je Zeile die Note, ungesehene bekommen „?“", () => {
    const h = brett(["a", "b"], { scoutNoten: new Map([["a", { note, urteil: { wort: note.wort, ton: note.ton, satz: note.satz } }]]) });
    expect(h).toContain('data-testid="draft-kopf-note"');
    const zellen = [...h.matchAll(/data-testid="draft-scout-note"><span class="dsn n(\d)[^"]*"[^>]*>([^<]*)</g)].map((m) => `${m[1]}:${m[2]}`);
    expect(zellen).toEqual(["2:2+", "0:?"]);
  });

  it("ohne Scout-Kraft im Spielstand gibt es die Spalte nicht", () => {
    const h = brett(["a"], { scoutNoten: null });
    expect(h).not.toContain("draft-scout-note");
    expect(h).not.toContain("draft-kopf-note");
  });
});

describe("Draft-Brett: solange das Spielerfeld noch lädt", () => {
  it("steht da, dass der Rest kommt, statt „Keine Spieler“", () => {
    const h = brett([], { feedNachladen: true });
    expect(h).toContain("Die restlichen Spieler werden noch geladen");
    expect(h).not.toContain("Keine Spieler für diese Filter");
  });

  it("ist alles geladen, bleibt es bei „Keine Spieler für diese Filter.“", () => {
    const h = brett([], { feedNachladen: false });
    expect(h).toContain("Keine Spieler für diese Filter");
    expect(h).not.toContain("draft-laedt-rest");
  });
});

describe("Draft-Brett: die Merkliste zeigt jeden Favoriten", () => {
  const passtNicht = { fit: -5, mercenary: false };

  it("der Standardfilter „Negativer Fit ausgeblendet“ greift nicht, wenn die Merkliste an ist", () => {
    expect(brettFitPasst(passtNicht, false, false)).toBe(false);
    expect(brettFitPasst(passtNicht, true, false)).toBe(true);
  });

  it("ohne Merkliste bleibt er, wie er war (abschaltbar)", () => {
    expect(brettFitPasst(passtNicht, false, true)).toBe(true);
  });
});

describe("Draft-Brett: Alter vor der Eignung", () => {
  it("steht je Zeile da, auch ohne Scouting, und ohne Lebenslauf als Strich", () => {
    const h = brett(["a", "b"], { alterVon: (id: string) => (id === "a" ? 33 : null) });
    expect(h).toContain('data-testid="draft-kopf-alter"');
    const alter = [...h.matchAll(/data-testid="draft-alter"><b class="t">([^<]*)</g)].map((m) => m[1]);
    expect(alter.sort()).toEqual(["33", "—"]);
  });
});
