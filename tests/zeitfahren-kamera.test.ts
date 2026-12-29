import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * ZEITFAHR-KAMERA (19.12., docs/design/zeitfahren-kamera-19-12.md): Wortlaut-Wächter für die fünf Kamera-Zusagen an Chris. Reine Anzeige, die Wertung bleibt
 * (Fingerabdruck). Die Rechnung selbst läuft im Browser; hier wird nur geprüft, dass die Haken im Motor stehen und nicht stillschweigend verschwinden:
 *  1. Ruckeln: die Iso-Kamera wird in der Render-Interpolation (70-01 viMische) mitgemischt, nie bei freier Kamera und nie bei einem Schnitt.
 *  2. Nachlauf: Vorhalt um die Folgezeit (61-09 ZF_KAM_LEAD = 1 / ZF_KAM_FOLGE).
 *  3. Zoom: weicher Massstab (zfIsoK.T) statt Sprung zwischen Stufen, Stufen kleiner als vorher.
 *  4. Strg+Mausrad zoomt; der Knopf stellt Zoom und freie Kamera zurück.
 *  5. Die Karte weicht HUD-Blöcken aus.
 *  6. Zoom zur Maus: der Boden-Punkt unter dem Zeiger bleibt beim Zoomen an seiner Stelle (Kamera wird dazu frei gesetzt).
 */
const lies = (datei: string) => readFileSync(join(process.cwd(), "arena-engine", datei), "utf8");
const iso = lies("61-09-zeitfahren-iso-welt.js");
const ui = lies("70-01-ui-effekte-zeit-livestand.js");

describe("Zeitfahr-Kamera (19.12.)", () => {
  it("mischt die Iso-Kamera in der Render-Interpolation, außer bei freier Kamera und Schnitt", () => {
    expect(ui).toContain("viZk=zfIso()?[zfIsoK.x,zfIsoK.y,zfIsoK.T]:null");
    expect(ui).toMatch(/viZk&&zfIso\(\)&&!zfIsoK\.frei/);
    expect(ui).toMatch(/Math\.hypot\(zfIsoK\.x-viZk\[0\],zfIsoK\.y-viZk\[1\]\)<2\.5/);
    expect(ui).toContain("if(gesichert.zk){ zfIsoK.x=gesichert.zk[0]");
  });

  it("hält den Gefilmten um die Folgezeit vor (kein dauerhafter Nachlauf)", () => {
    expect(iso).toMatch(/ZF_KAM_FOLGE=5, ZF_KAM_LEAD=1\/ZF_KAM_FOLGE/);
    expect(iso).toContain("zx+=k.vx*ZF_KAM_LEAD; zy+=k.vy*ZF_KAM_LEAD;");
    expect(iso).toContain("const t=Math.min(1,dt*(total?1.5:folgt?ZF_KAM_FOLGE:4));");
  });

  it("zoomt weich (kein Sprung zwischen Stufen), mit großen Fahrern und Hysterese gegen Pumpen", () => {
    // 29.12. (Time-Trial als Benchmark): die Stufen sind wieder näher (die Fahrer waren winzig). Chris' Klage vom 19.12. („Zoom zu stark“) betraf den SPRUNG zwischen Stufen; der Maßstab gleitet weiter weich.
    const stufen = /ZF_ISO_STUFEN=Object\.freeze\(\{weit:(\d+),mittel:(\d+),nah:(\d+),kontakt:(\d+)\}\)/.exec(iso);
    expect(stufen).not.toBeNull();
    const [weit, mittel, nah, kontakt] = stufen!.slice(1).map(Number);
    expect(weit).toBeLessThan(mittel);
    expect(mittel).toBeLessThan(nah);
    expect(nah).toBeLessThan(kontakt);
    expect(mittel).toBeGreaterThanOrEqual(56);
    expect(kontakt).toBeLessThanOrEqual(100);
    expect(iso).toContain("k.T+=(Tz-k.T)*Math.min(1,dt*3)");
    expect(iso).toContain("pass<k.Th*0.96||pass>k.Th*1.12");
    expect(iso).toMatch(/function zfIsoStufe\(\)\{ return zfIsoK\.T!=null/);
  });

  it("Strg+Mausrad zoomt, der Knopf bringt zur geführten Kamera zurück", () => {
    expect(iso).toMatch(/if\(ev\.ctrlKey\|\|ev\.metaKey\)\{[^}]*zfIsoZoomen\(/);
    expect(iso).toMatch(/function zfIsoGefuehrt\(\)\{[^}]*k\.zoomF=1; k\.frei=null;/);
    expect(iso).toContain("zfIsoKnopfZeichnen(X+bb+6,Y-27,X+38)");
    expect(iso).toContain("zfIsoGefuehrt(); return; }");
  });

  it("legt die Karte auf den ersten freien Platz (links, sonst rechts, sonst kleiner)", () => {
    expect(iso).toContain(".oly-hud-erlebnis > .hud");
    expect(iso).toContain("if(frei(X0,Y,b,h))return {X:X0,MT:m};");
    expect(iso).toContain("if(frei(W-14-b,Y,b,h))return {X:W-14-b,MT:m};");
  });

  it("zoomt auf den Punkt unter der Maus (Strg+Mausrad reicht die Zeigerlage durch)", () => {
    expect(iso).toContain("function zfIsoZoomen(delta,mx,my){");
    expect(iso).toContain("const f=zfIsoRahmen(), dx=(mx-f.ox)*(1/T0-1/k.T), dy=(my-f.oy)*(1/T0-1/k.T);");
    expect(iso).toContain("zfIsoFreiSetzen(k.x+dx,k.y+dy,\"Zoom zur Maus\");");
    expect(iso).toMatch(/ev\.ctrlKey\|\|ev\.metaKey\)\{[^}]*zfIsoZoomen\(-ev\.deltaY\*\(ev\.deltaMode===1\?16:1\),\(ev\.clientX-rz\.left\)\*\(W\/rz\.width\),\(ev\.clientY-rz\.top\)\*\(H\/rz\.height\)\)/);
  });
});
