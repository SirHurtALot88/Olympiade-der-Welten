import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * TDM Runde 2 (18.12.): Lader. Wortlaut-Wächter, damit die drei Teile nicht still wieder herausfallen:
 * (1) die Sprite-Galerie (rund 1.500 Bilder) lädt nur auf Knopfdruck, (2) die Baukasten-Bilder aller Disziplinen laufen gedrosselt im Hintergrund,
 * (3) der TDM-Anpfiff wartet auf Bühne und Figuren-Grundposen und zeigt den Fortschritt.
 */
const lies = (p: string) => readFileSync(p, "utf8");

describe("Arena-Lader TDM", () => {
  it("Sprite-Galerie lädt erst nach Klick", () => {
    const host = lies("app/foundation/battle-arena/FoundationBattleArenaHost.tsx");
    expect(host).toMatch(/galerieOffen \? \(\s*<FoundationBattleArenaSpriteGallery \/>/);
    expect(host).toContain("setGalerieOffen(true)");
    expect(host.match(/<FoundationBattleArenaSpriteGallery \/>/g)).toHaveLength(1);
  });

  it("Hintergrund-Bilder sind gedrosselt und lassen sich hochstufen", () => {
    const k = lies("arena-engine/00-01-kern-start-bilder-sprites.js");
    expect(k).toContain("ENGINE_HINTERGRUND_PARALLEL");
    expect(k).toContain("function engineBilderHochstufen()");
    expect(k).toContain("sprBild[k]=engineBild(SPRITES[k],true)");
    expect(k).toContain("bBild[k]=engineBild(B_SPRITES[k],true)");
  });

  it("TDM-Anpfiff wartet auf die Bühne und zeigt den Fortschritt", () => {
    const a = lies("arena-engine/80-02-kern-reset-steuerung-serie.js");
    expect(a).toContain("TDM_LADE_WARTE_MS");
    expect(a).toContain("Lade Arena und Figuren");
    expect(a).toContain("engineBilderGeladen(true)");
    const b = lies("arena-engine/61-10-tdm-buehne-gemalt.js");
    expect(b).toContain("function tdmLadeStand()");
  });

  it("Gebaute Engine enthält die Änderungen", () => {
    const e = lies("public/mockups/battle-mode.engine.js");
    expect(e).toContain("function tdmLadeStand()");
    expect(e).toContain("engineBilderHochstufen");
  });

  it("TDM-HUD: ein Stand im Kopf, Rollen-Legende zu", () => {
    const h = lies("app/foundation/battle-arena/ArenaHudErlebnis.tsx");
    expect(h).toContain("e1 && (!kampfAn || stand.done)");
    expect(h).toContain('{kampfAn || (stand.zf && !istPod) ? null : <div className="viz">');
    const l = lies("app/foundation/battle-arena/ArenaHudKampf.tsx");
    expect(l).toContain("kr-legende kompakt");
  });
});
