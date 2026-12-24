/**
 * NUR ÄNDERUNGEN NACHLADEN (Umbauplan Schritt 3), Browser-Seite. Der Browser hält den zuletzt geladenen Stand so, wie der Server ihn
 * geschickt hat (die „Grundlage“), und nennt beim Laden seine Kennung. Kommt eine Änderung zurück, wird sie auf genau diese
 * Grundlage gesetzt; für alle Aufrufer sieht die Antwort danach aus wie ein vollständiges Laden.
 *
 * Passt irgendetwas nicht (Kennung, Aufbau), lädt der Browser von selbst vollständig. Server-Schalter `OLY_SPIELSTAND_DELTA=aus`:
 * der Server schickt keine Kennung mehr, es bleibt beim alten vollständigen Laden.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { kopiereStand, wendeStandPatchAn, type StandPatch } from "@/lib/persistence/stand-delta/patch";

export const STAND_PARAMETER = "stand";

export type StandMarke = { kennung: string; basis?: string };

type Grundlage = { saveId: string; kennung: string; roh: unknown };

type StandAntwort = {
  save?: { saveId: string; gameState?: GameState; delta?: StandPatch } | null;
  stand?: StandMarke;
};

type LadeErgebnis<T> = { ok: true; data: T } | { ok: false };

function mitParameter(pfad: string, kennung: string): string {
  return `${pfad}${pfad.includes("?") ? "&" : "?"}${STAND_PARAMETER}=${encodeURIComponent(kennung)}`;
}

/** Ein Browser-Fenster hat genau einen (unten `standLader`); Tests bauen je Fenster/Mitspieler einen eigenen. */
export function erzeugeStandLader() {
  let grundlage: Grundlage | null = null;

  function uebernimmVollstaendig<T extends object, R extends LadeErgebnis<T>>(ergebnis: R): { ergebnis: R; kennung: string | null } {
    const antwort = (ergebnis as unknown as { data: T }).data as StandAntwort;
    const save = antwort.save;
    const kennung = antwort.stand?.kennung ?? null;
    if (save?.gameState && kennung) {
      grundlage = { saveId: save.saveId, kennung, roh: save.gameState };
      save.gameState = kopiereStand(save.gameState);
      return { ergebnis, kennung };
    }
    // Server ohne Änderungs-Laden (Schalter aus): nichts merken.
    if (save?.gameState) grundlage = null;
    return { ergebnis, kennung: null };
  }

  return {
    /** Der Server-Stand, den der Browser gerade hat (z. B. aus der Seite selbst). Die Grundlage ist eine eigene Kopie. */
    merke(saveId: string, kennung: string, stand: GameState): void {
      grundlage = { saveId, kennung, roh: kopiereStand(stand) };
    },
    vergiss(): void {
      grundlage = null;
    },
    kennung(): string | null {
      return grundlage?.kennung ?? null;
    },
    /**
     * Lädt den kompakten Spielstand über `hole` und setzt eine Änderung wieder zum ganzen Stand zusammen. `kennung` ist die Kennung
     * des gelieferten Standes (`null`: Server ohne Änderungs-Laden).
     */
    async lade<T extends object, R extends LadeErgebnis<T>>(
      pfad: string,
      saveId: string | undefined,
      hole: (pfad: string) => Promise<R>,
    ): Promise<{ ergebnis: R; kennung: string | null }> {
      const benutzt = grundlage && (!saveId || grundlage.saveId === saveId) ? grundlage : null;
      const ergebnis = await hole(mitParameter(pfad, benutzt?.kennung ?? ""));
      if (!ergebnis.ok) return { ergebnis, kennung: null };

      const antwort = (ergebnis as unknown as { data: T }).data as StandAntwort;
      const save = antwort.save;
      const kennung = antwort.stand?.kennung ?? null;
      if (!save || save.delta === undefined) return uebernimmVollstaendig<T, R>(ergebnis);

      try {
        if (!benutzt || !kennung || antwort.stand?.basis !== benutzt.kennung) throw new Error("stand_grundlage_passt_nicht");
        const roh = wendeStandPatchAn(benutzt.roh, save.delta) as GameState;
        grundlage = { saveId: save.saveId, kennung, roh };
        save.gameState = kopiereStand(roh);
        delete save.delta;
        return { ergebnis, kennung };
      } catch (fehler) {
        console.warn("Änderung passt nicht zum Stand im Browser, lade vollständig.", fehler);
        grundlage = null;
        const voll = await hole(mitParameter(pfad, ""));
        if (!voll.ok) return { ergebnis: voll, kennung: null };
        return uebernimmVollstaendig<T, R>(voll);
      }
    },
  };
}

export const standLader = erzeugeStandLader();

export const merkeStandGrundlage = standLader.merke;
export const standGrundlageKennung = standLader.kennung;
export const ladeStandAntwort = standLader.lade;

/**
 * Welcher Server-Stand steht WIRKLICH auf dem Schirm? Nur dann darf ein Laden mit unveränderter Kennung abgekürzt werden. Wurde im
 * Browser vorgegriffen (und das Schreiben ist gescheitert) oder kam ein anderer Stand zurück, ist `gezeigt` ein anderes Objekt:
 * dann wird normal übernommen, der falsche Stand heilt wie beim vollen Laden.
 */
export function erzeugeUebernahmeMerker<S extends object>(startKennung: string | null, startStand: S) {
  let kennung = startKennung;
  let stand = startStand;
  return {
    merke(neueKennung: string | null, uebernommen: S): void {
      kennung = neueKennung;
      stand = uebernommen;
    },
    unveraendert(geliefert: string | null, gezeigt: S): boolean {
      return geliefert !== null && geliefert === kennung && gezeigt === stand;
    },
  };
}

/**
 * Nachladen mit einem zweiten Versuch. `lade` ruft `meldeFehler` nur bei einem echten Fehlschlag (nicht, wenn inzwischen ein neuerer
 * Stand ankam). `nachladen`: nur dann zweiter Versuch und Meldung (der Spielstand steht schon auf dem Schirm).
 */
export async function ladeMitZweitemVersuch<T>(
  lade: (meldeFehler: () => void) => Promise<T>,
  nachladen: () => boolean,
  warte: () => Promise<void>,
): Promise<{ ergebnis: T; fehlgeschlagen: boolean }> {
  let fehler = false;
  const melde = () => void (fehler = true);
  let ergebnis = await lade(melde);
  if (!fehler || !nachladen()) return { ergebnis, fehlgeschlagen: false };
  await warte();
  fehler = false;
  ergebnis = await lade(melde);
  return { ergebnis, fehlgeschlagen: fehler };
}
