/**
 * DRAFT VORRECHNEN, WÄHREND DER MENSCH AM ZUG IST (24.12.). Angenommen wird der gerade ausgewählte Spieler: sein Pick und die KI-Züge bis
 * zum nächsten Menschen laufen auf einem eigenen Laufkontext, gemerkt werden nur die Bewertungen (`draft-vorrechnen-speicher.ts`).
 *
 * KEIN KINDPROZESS, wie beim Vorrechnen der Spieltagsbuchung: ein zweiter Spielstand kostet den Server (3,7 GB) rund 1 GB. Stattdessen
 * ein Zug je Schritt im Server-Prozess und dazwischen Luft, damit andere Anfragen drankommen (höchstens ein Zug Wartezeit).
 *
 * SCHREIBT NIE: alles läuft in `nurImSpeicher` und wird nie gespeichert. Schalter `OLY_DRAFT_VORRECHNEN=aus` stellt es ab; bei weniger als
 * `OLY_DRAFT_VORRECHNEN_MIN_FREI_MB` (Standard 900) freiem Speicher fällt es aus. Gemessen braucht es rund 500 MB zusätzlich (24.12.);
 * solange der Abschluss-Nebenlauf rechnet (eigener Prozess, rund 1,2 GB), fängt es nicht an und hört auf (`abschluss-kind-marke.ts`).
 */
import { getHeapStatistics } from "node:v8";

import { bucheMenschPick, rechneDraftZugImSpeicher } from "@/lib/draft/liga-draft-dienst";
import { bewertenMit, draftStandKennung, draftVorrechnungFuer, laufendeDraftVorrechnung, verwirfDraftVorrechnung } from "@/lib/draft/draft-vorrechnen-speicher";
import { ligaDraftLaeuft, werIstDran } from "@/lib/draft/liga-draft-modell";
import { createLocalTransfermarktRunContext } from "@/lib/market/transfermarkt-local-service";
import { mitZielwertSpeicher, neuerZielwertSpeicher } from "@/lib/marktwert/marktwert-spielstand";
import { nurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { normalizeLegacyFinanceScale } from "@/lib/persistence/save-repository";
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import type { PersistenceService } from "@/lib/persistence/types";
import { abschlussKindLaeuft } from "@/lib/season/abschluss-kind-marke";

const MIN_FREI_MB_STANDARD = 900;
/** Ungenutzt soll nichts liegen bleiben; Ungültiges verwirft ohnehin die Stand-Kennung. */
const HALTBAR_MS = 15 * 60_000;
/** Luft zwischen zwei Zügen. */
const PAUSE_MS = 40;

let lauf: Promise<void> = Promise.resolve();

function erlaubt(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.OLY_DRAFT_VORRECHNEN?.trim().toLowerCase() === "aus") return false;
  const gesetzt = Number(env.OLY_DRAFT_VORRECHNEN_MIN_FREI_MB?.trim() || Number.NaN);
  const minFreiMb = Number.isFinite(gesetzt) && gesetzt >= 0 ? gesetzt : MIN_FREI_MB_STANDARD;
  const freiImRechnerMb = freierSpeicherMb(minFreiMb);
  const heap = getHeapStatistics();
  return Math.min(freiImRechnerMb, (heap.heap_size_limit - heap.used_heap_size) / (1024 * 1024)) >= minFreiMb;
}

const luft = () => new Promise<void>((resolve) => setTimeout(resolve, PAUSE_MS).unref?.());

/** Beim Verlassen des Drafts und bei jeder Aktion, die am Draft sonst etwas ändert. */
export function stoppeDraftVorrechnung(saveId: string): void {
  verwirfDraftVorrechnung(saveId);
}

/** Wartet das laufende Vorrechnen ab (Messung, Tests). */
export function draftVorrechnungFertig(): Promise<void> {
  return lauf;
}

/**
 * Stößt das Vorrechnen für „dieses Team nimmt diesen Spieler“ an und kehrt sofort zurück. `false`: nicht möglich (Team nicht am Zug,
 * Schalter aus, Speicher knapp). Eine neue Auswahl bricht die vorige ab; schon Gerechnetes bleibt.
 */
export function starteDraftVorrechnung(input: { persistence: PersistenceService; saveId: string; teamId: string; playerId: string }): boolean {
  const { saveId, teamId, playerId } = input;
  if (abschlussKindLaeuft() || !erlaubt()) return false;
  const kennung = draftStandKennung(saveId);
  const save = input.persistence.getSaveById(saveId);
  if (!kennung || !save || !ligaDraftLaeuft(save.gameState)) return false;
  const zug = werIstDran(save.gameState.seasonState.ligaDraft!);
  if (!zug || zug.automatisch || zug.teamId !== teamId) return false;

  const vorrechnung = draftVorrechnungFuer(saveId, kennung);
  const auftrag = `${teamId}|${playerId}`;
  if (vorrechnung.auftrag === auftrag) return true;
  vorrechnung.abbrechen?.();
  let abgebrochen = false;
  vorrechnung.abbrechen = () => {
    abgebrochen = true;
  };
  vorrechnung.auftrag = auftrag;
  // Verworfen, ersetzt oder der Stand hat sich geändert: aufhören.
  const vorbei = () => {
    if (abschlussKindLaeuft() && vorrechnung.auftrag === auftrag) vorrechnung.auftrag = null; // später darf dieselbe Auswahl neu anlaufen
    return abgebrochen || abschlussKindLaeuft() || laufendeDraftVorrechnung() !== vorrechnung || draftStandKennung(saveId) !== vorrechnung.kennung;
  };

  lauf = nurImSpeicher(
    saveId,
    async () => {
      await luft();
      if (vorbei()) return;
      const persistence = createPersistenceService();
      const ctx = createLocalTransfermarktRunContext({ save, persistence });
      bucheMenschPick({ persistence, saveId, teamId, playerId, kontext: ctx });
      // Wie nach dem echten Pick: der Server liest den gespeicherten Stand neu, dort steht das Geld gerundet.
      ctx.save = { ...ctx.save, gameState: normalizeLegacyFinanceScale(ctx.save.gameState) };
      const zielwerte = neuerZielwertSpeicher();
      const bewerten = bewertenMit(vorrechnung, true);
      for (;;) {
        await luft();
        if (vorbei() || !mitZielwertSpeicher(() => rechneDraftZugImSpeicher(ctx, saveId, bewerten), zielwerte)) return;
      }
    },
    save,
  )
    .then(() => undefined)
    .catch((error) => {
      // Z. B. der ausgewählte Spieler ist gar nicht leistbar: dann wird beim echten Pick normal gerechnet.
      console.warn(`[draft-vorrechnen] ${saveId}: ${error instanceof Error ? error.message : String(error)}`);
    });
  planeVerfall(saveId);
  return true;
}

/** Ein Zeitgeber für alle, ohne die Vorrechnung selbst festzuhalten (sonst bliebe jede verworfene 15 Minuten im Speicher). */
let verfall: ReturnType<typeof setTimeout> | null = null;
function planeVerfall(saveId: string) {
  if (verfall) clearTimeout(verfall);
  verfall = setTimeout(() => verwirfDraftVorrechnung(saveId), HALTBAR_MS);
  verfall.unref?.();
}
