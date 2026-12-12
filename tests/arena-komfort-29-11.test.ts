import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ARENA_TASTEN } from "@/app/foundation/battle-arena/ArenaHudErlebnis";

// Komfort der Arena (29.11., docs/design/arena-hud-alle-disziplinen-29-11.md): Vollbild, Tab-Tafel, Tastenhilfe, eine Belegung je Taste.
const lies = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const hud = lies("app/foundation/battle-arena/ArenaHudErlebnis.tsx");
const css = lies("app/foundation/battle-arena/arena-hud-erlebnis.css");
const motor = lies("public/mockups/battle-mode.engine.js");

describe("Tastenhilfe und Belegung", () => {
  it("die Tastenliste nennt jede Taste des HUD und des Motors genau einmal", () => {
    const tasten = ARENA_TASTEN.map(([k]) => k);
    expect(new Set(tasten).size).toBe(tasten.length);
    for (const k of ["Leertaste", "T", "Tab gehalten", "1  2  3  4", "S", "H", "F", "K", "L", "V", "?", "Esc"]) expect(tasten).toContain(k);
  });
  it("F gehoert dem HUD (Vollbild); der Filter des Motors liegt auf V und liest kein F mehr", () => {
    expect(hud).toMatch(/k === "f" && !ev\.repeat\) \{\s*nimm\(\);\s*vollbild\(\);/);
    const hudTaste = motor.slice(motor.indexOf("function hudTaste(ev)"), motor.indexOf("function hudSysInit()"));
    expect(hudTaste).toContain('(k==="v"||k==="V")&&!ev.repeat){ ev.preventDefault(); hudAktion("filter"); }');
    expect(hudTaste).not.toMatch(/k==="f"/);
    expect(motor).toContain("Spielverlauf-Filter durchschalten (V)");
    // V, ? und Tab sind sonst nirgends im HUD belegt.
    expect(hud.match(/k === "v"/g) ?? []).toHaveLength(0);
  });
  it("Leertaste und T gehen an die Motor-Knoepfe, im Mini-DM an #mdffaStart bzw. #mdffaSpeedBtn", () => {
    expect(hud).toContain('stand?.pod?.art === "mini-dm" ? "#mdffaStart" : "#play"');
    expect(hud).toContain('stand?.pod?.art === "mini-dm" ? "#mdffaSpeedBtn" : "#spd"');
  });
  it("Taste ? und Knopf \"Tasten\" zeigen die Tafel; Esc schliesst erst die Hilfe, dann das Blatt", () => {
    expect(hud).toContain('k === "?" && !ev.repeat');
    expect(hud).toContain('knopf("hilfe", "hlp", "Tasten", "?"');
    expect(hud).toContain('data-testid="arena-hud-hilfe"');
    expect(hud).toMatch(/k === "escape" && \(hilfe \|\| blatt\)/);
    // Die Tafel darf keine transform-Zentrierung tragen: die Einblend-Animation setzt transform und schob sie sonst zur Seite.
    const regel = css.match(/\.oly-hud-erlebnis \.hilfe\{[^}]*\}/)?.[0] ?? "";
    expect(regel).not.toContain("transform:translateX");
  });
});

describe("Tab gehalten = Leistungstafel", () => {
  it("Tab oeffnet das Leistungsblatt, Loslassen/Fensterwechsel stellt das vorherige Blatt wieder her", () => {
    expect(hud).toContain('k === "tab" && !ev.shiftKey');
    expect(hud).toContain('setBlatt("leistung")');
    expect(hud).toContain('window.addEventListener("keyup", hoch, true)');
    expect(hud).toContain('window.addEventListener("blur", tabLos)');
    expect(hud).toContain('document.addEventListener("visibilitychange", wechsel)');
    // Die Tab-Merkung wird NICHT im Tasten-Effekt zurueckgesetzt (der baut sich bei jedem Blattwechsel neu auf, sonst bliebe die Tafel offen).
    const effekt = hud.slice(hud.indexOf('window.addEventListener("keydown", vorher, true);'), hud.indexOf("// Beim Verlassen der Arena"));
    expect(effekt).not.toContain("tabVorherRef.current = null");
  });
  it("am Ende steht in der Tafel PP (gebucht), davor Impact", () => {
    // Seit 07.12. steht die Leistungstafel in ArenaOverlayBlaetter.tsx (docs/design/arena-overlays-live-07-12.md); das HUD reicht `fertig` herein.
    const blaetter = lies("app/foundation/battle-arena/ArenaOverlayBlaetter.tsx");
    expect(blaetter).toContain('["imp", fertig ? "PP" : "Impact", true]');
    expect(blaetter).toContain('{fertig ? "PP gebucht" : "Impact"}');
    expect(hud).toContain("fertig={stand.done && spieler.length > 0 && spieler.every((x) => x.gebucht)}");
  });
});

describe("Vollbild", () => {
  it("echtes Browser-Vollbild auf der Buehne (enthaelt HUD, Karten, Tafeln, Leiste); Zustand folgt fullscreenchange", () => {
    expect(hud).toContain('closest<HTMLElement>(".oly-arena-buehne")');
    expect(hud).toContain("el.requestFullscreen()");
    expect(hud).toContain("webkitRequestFullscreen");
    expect(hud).toContain('document.addEventListener("fullscreenchange", lies)');
    expect(hud).toContain('istVollbild ? "Vollbild aus" : "Vollbild"');
    expect(css).toContain(".oly-arena-buehne:fullscreen{background:#06080c}");
  });
});

describe("Meldungen und Mini-DM in der Vollflaeche", () => {
  it("der Toast \"Spieltag wird gewertet\" liegt nicht mehr ueber der Bedienleiste", () => {
    expect(css).toMatch(/body:has\(\.oly-arena-buehne\[data-voll="1"\]\) \.foundation-action-feedback\.is-toast\{\s*bottom:auto;top:/);
  });
  it("Mini-DM: Teamzeile statt Karten, Paarungsliste nicht mehr unter dem Fenster", () => {
    expect(css).toContain('[data-hud-pod="mini-dm"] #p2 #mdffaPaarungen{display:none}');
    expect(css).toContain("(100vh - 56px - 11*var(--r) - 13*var(--r))");
  });
  it("Speed-Schach-Endstand liest einen fehlenden Verlauf nicht mehr als Fehler", () => {
    expect(motor).toContain('(z.u.verlauf||[])[art.rundenN-1]>0?"+"');
    expect(motor).not.toContain(":(z.u.verlauf[art.rundenN-1]>0");
  });
});

describe("Aufnahme-Skript", () => {
  it("liegt im Repo und deckt alle zwanzig Disziplinen", () => {
    const skript = lies("scripts/arena-alle-disziplinen-aufnahmen.mjs");
    const ids = ["hockey", "basketball", "football", "tdm", "battlefield", "mini-dm", "tennis", "fechten", "breaking", "gewichtheben", "showcase", "wettessen", "speed-schach", "eiskunstlauf", "time-trial", "staffel", "spurt", "takeshis-castle", "climbing", "i-spy"];
    for (const id of ids) expect(skript).toContain(`"${id}"`);
    expect(ids).toHaveLength(20);
  });
});
