"use client";

import { useEffect, useState } from "react";

import {
  figurAnimation,
  figurPoseUrl,
  figurStripUrl,
  type FigurAnimationKind,
  type FigurSprite,
} from "@/lib/data/figurenSprites";

/**
 * Hülle einer Pixel-Figur: das kleinste Rechteck, das in allen Bildern einer Animation sichtbare Pixel enthält,
 * als Bruchteil der Bildkante (0 bis 1). Nur Anzeige. Die Figur füllt je nach Figur und Animation sehr
 * unterschiedlich viel ihres Bildes (zwischen 36 % und 100 % der Höhe), eine feste Vergrößerung schneidet
 * deshalb große Figuren und Waffen ab. Mit der Hülle lässt sich jede Figur genau in ein Fenster einpassen.
 */
export type FigurHuelle = { x0: number; y0: number; x1: number; y1: number };

/** Bis zur Messung (oder wenn Canvas fehlt): grobe Mitte des Bildes, wie die meisten Figuren sie füllen. */
export const FIGUR_HUELLE_STANDARD: FigurHuelle = { x0: 0.2, y0: 0.15, x1: 0.8, y1: 0.9 };

type Pose = "stand" | FigurAnimationKind;
type Richtung = "south" | "east" | "west";

const cache = new Map<string, Promise<FigurHuelle | null>>();

function ladeBild(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const bild = new Image();
    bild.onload = () => resolve(bild);
    bild.onerror = () => reject(new Error(`Bild nicht geladen: ${url}`));
    bild.src = url;
  });
}

/** Misst eine Bildreihe (`frames` Bilder nebeneinander) und gibt die Hülle über alle Bilder zurück. */
export function messeHuelle(url: string, frames: number): Promise<FigurHuelle | null> {
  const bekannt = cache.get(url);
  if (bekannt) return bekannt;
  const arbeit = (async () => {
    if (typeof document === "undefined") return null;
    const bild = await ladeBild(url);
    const breite = bild.naturalWidth;
    const hoehe = bild.naturalHeight;
    if (!breite || !hoehe) return null;
    const leinwand = document.createElement("canvas");
    leinwand.width = breite;
    leinwand.height = hoehe;
    const kontext = leinwand.getContext("2d", { willReadFrequently: true });
    if (!kontext) return null;
    kontext.drawImage(bild, 0, 0);
    const daten = kontext.getImageData(0, 0, breite, hoehe).data;
    const bildBreite = breite / Math.max(1, frames);
    let x0 = bildBreite;
    let y0 = hoehe;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < hoehe; y += 1) {
      for (let x = 0; x < breite; x += 1) {
        if (daten[(y * breite + x) * 4 + 3]! <= 8) continue;
        const spalte = x % bildBreite;
        if (spalte < x0) x0 = spalte;
        if (spalte > x1) x1 = spalte;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return null;
    return { x0: x0 / bildBreite, y0: y0 / hoehe, x1: (x1 + 1) / bildBreite, y1: (y1 + 1) / hoehe };
  })().catch(() => null);
  cache.set(url, arbeit);
  return arbeit;
}

/** Die Bilddatei, die `PlayerPixelSprite` für Pose und Richtung tatsächlich zeigt (gleiche Wahl wie dort). */
function quellenFuer(sprite: FigurSprite, pose: Pose, richtung: Richtung): Array<{ url: string; frames: number; gespiegelt: boolean }> {
  const animation = pose === "stand" ? null : figurAnimation(sprite, pose);
  if (animation && animation.frames > 1) {
    const streifenRichtung = richtung === "west" ? "east" : richtung;
    return [{ url: figurStripUrl(sprite, animation, streifenRichtung), frames: animation.frames, gespiegelt: richtung === "west" }];
  }
  return [{ url: figurPoseUrl(sprite, richtung), frames: 1, gespiegelt: false }];
}

function vereine(a: FigurHuelle, b: FigurHuelle): FigurHuelle {
  return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
}

/**
 * Hülle über alle Posen einer Richtung: die Figur behält beim Wechsel zwischen Stand, Lauf, Angriff und Treffer
 * ihre Größe und passt trotzdem in jeder Pose ganz ins Fenster.
 */
export function useFigurHuelle(sprite: FigurSprite | null, posen: Pose[], richtung: Richtung): FigurHuelle {
  const [huelle, setHuelle] = useState<FigurHuelle>(FIGUR_HUELLE_STANDARD);
  const schluessel = `${sprite?.slug ?? ""}|${posen.join(",")}|${richtung}`;
  useEffect(() => {
    if (!sprite) return undefined;
    let abgebrochen = false;
    const quellen = posen.flatMap((pose) => quellenFuer(sprite, pose, richtung));
    void Promise.all(quellen.map((quelle) => messeHuelle(quelle.url, quelle.frames))).then((ergebnisse) => {
      if (abgebrochen) return;
      let gesamt: FigurHuelle | null = null;
      ergebnisse.forEach((ergebnis, index) => {
        if (!ergebnis) return;
        const gespiegelt = quellen[index]!.gespiegelt;
        const spitze = gespiegelt ? { ...ergebnis, x0: 1 - ergebnis.x1, x1: 1 - ergebnis.x0 } : ergebnis;
        gesamt = gesamt ? vereine(gesamt, spitze) : spitze;
      });
      if (gesamt) setHuelle(gesamt);
    });
    return () => {
      abgebrochen = true;
    };
    // `schluessel` fasst Figur, Posen und Richtung zusammen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schluessel]);
  return huelle;
}

/**
 * Größe und Lage des Bildes, damit die Hülle ganz in ein Fenster `breite` x `hoehe` (px) passt, mit Rand `rand`
 * (Bruchteile von Breite/Höhe) und Fuß unten. Gibt Kantenlänge des Bildes und Versatz links/oben zurück.
 */
export function figurEinpassen(
  huelle: FigurHuelle,
  breite: number,
  hoehe: number,
  rand: { links: number; rechts: number; oben: number; unten: number },
): { size: number; links: number; oben: number } {
  const innenLinks = breite * rand.links;
  const innenRechts = breite * (1 - rand.rechts);
  const innenOben = hoehe * rand.oben;
  const innenUnten = hoehe * (1 - rand.unten);
  const hBreite = Math.max(0.05, huelle.x1 - huelle.x0);
  const hHoehe = Math.max(0.05, huelle.y1 - huelle.y0);
  const size = Math.max(
    24,
    Math.floor(Math.min((innenRechts - innenLinks) / hBreite, (innenUnten - innenOben) / hHoehe)),
  );
  const mitteX = (innenLinks + innenRechts) / 2;
  return {
    size,
    links: Math.round(mitteX - ((huelle.x0 + huelle.x1) / 2) * size),
    oben: Math.round(innenUnten - huelle.y1 * size),
  };
}
