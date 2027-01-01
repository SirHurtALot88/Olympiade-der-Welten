/**
 * DRAFT VORRECHNEN, WÄHREND DER MENSCH AM ZUG IST (24.12.). Angenommen wird der gerade ausgewählte Spieler (mit den Konditionen der letzten
 * Vorschau am Tisch): sein Pick und die KI-Züge bis zum nächsten Menschen laufen auf einem eigenen Laufkontext. Gemerkt werden die
 * Bewertungen (`draft-vorrechnen-speicher.ts`) und der fertige Lauf zum Übernehmen (`draft-lauf-uebernahme.ts`).
 *
 * KEIN KINDPROZESS, wie beim Vorrechnen der Spieltagsbuchung: ein zweiter Spielstand kostet den Server (3,7 GB) rund 1 GB. Stattdessen
 * ein Zug je Schritt im Server-Prozess und dazwischen Luft, damit andere Anfragen drankommen (höchstens ein Zug Wartezeit).
 *
 * SCHREIBT NIE: alles läuft in `nurImSpeicher` und wird nie gespeichert. Schalter `OLY_DRAFT_VORRECHNEN=aus` stellt es ab; bei weniger als
 * `OLY_DRAFT_VORRECHNEN_MIN_FREI_MB` (Standard 900) freiem Speicher fällt es aus. Gemessen braucht es rund 500 MB zusätzlich (24.12.);
 * solange eine große Rechnung läuft (eigener Prozess, bis 1,3 GB), fängt es nicht an und hört auf (`rechen-reihe.ts`).
 */
import { getHeapStatistics } from "node:v8";

import { laufUebernahmeAktiv, type VorgerechneterLauf } from "@/lib/draft/draft-lauf-uebernahme";
import { draftVorrechnungStand } from "@/lib/draft/draft-vorrechnen-stand";
import {
  bewertenMit,
  draftKaufSchluessel,
  draftStandKennung,
  draftVorrechnungFuer,
  laufendeDraftVorrechnung,
  verwirfDraftVorrechnung,
  type DraftAuftrag,
} from "@/lib/draft/draft-vorrechnen-speicher";
import { bucheMenschPick, rechneDraftZugImSpeicher } from "@/lib/draft/liga-draft-dienst";
import { ligaDraftLaeuft, werIstDran } from "@/lib/draft/liga-draft-modell";
import { createLocalTransfermarktRunContext, flushLocalTransfermarktRunContext } from "@/lib/market/transfermarkt-local-service";
import { mitZielwertSpeicher, neuerZielwertSpeicher } from "@/lib/marktwert/marktwert-spielstand";
import { nurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { normalizeLegacyFinanceScale } from "@/lib/persistence/save-repository";
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import type { PersistenceService } from "@/lib/persistence/types";
import { rechenPlatzBesetzt } from "@/lib/season/rechen-reihe";

const MIN_FREI_MB_STANDARD = 900;
/**
 * Im Heap reicht weniger Luft als im Rechner: `used_heap_size` zählt Müll mit, den V8 bei Bedarf wegräumt; bleibend braucht der Lauf unter
 * 100 MB. Mit 900 fiel das Vorrechnen auf dem 3,7-GB-Server (Grenze rund 1,9 GB) schon nach wenigen Zügen aus (gemessen 24.12.).
 */
const MIN_FREI_HEAP_MB = 500;
/** Ungenutzt soll nichts liegen bleiben; Ungültiges verwirft ohnehin die Stand-Kennung. */
const HALTBAR_MS = 15 * 60_000;
/** Luft zwischen zwei Zügen. */
const PAUSE_MS = 5;

/**
 * Hat das Aufräumen nicht gereicht, so lange nicht noch einmal (01.01.): der Lauf hält den ganzen Server an, und `erlaubt` läuft nach jedem
 * angeklickten Spieler. Bei knappem Speicher stockte so beim Durchklicken der Draft, ohne dass je vorgerechnet wurde.
 */
const AUFRAEUM_PAUSE_MS = 5 * 60_000;
let ohneAufraeumenBis = 0;

let lauf: Promise<void> = Promise.resolve();

function erlaubt(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.OLY_DRAFT_VORRECHNEN?.trim().toLowerCase() === "aus") return false;
  const gesetzt = Number(env.OLY_DRAFT_VORRECHNEN_MIN_FREI_MB?.trim() || Number.NaN);
  const minFreiMb = Number.isFinite(gesetzt) && gesetzt >= 0 ? gesetzt : MIN_FREI_MB_STANDARD;
  const darfAufraeumen = Date.now() >= ohneAufraeumenBis;
  const freiImRechnerMb = freierSpeicherMb(darfAufraeumen ? minFreiMb : 0); // 0 = nur nachsehen
  if (darfAufraeumen && freiImRechnerMb < minFreiMb) ohneAufraeumenBis = Date.now() + AUFRAEUM_PAUSE_MS;
  const heap = getHeapStatistics();
  const freiImHeapMb = (heap.heap_size_limit - heap.used_heap_size) / (1024 * 1024);
  const heapReicht = freiImHeapMb >= Math.min(minFreiMb, MIN_FREI_HEAP_MB);
  if (freiImRechnerMb >= minFreiMb && heapReicht) return true;
  draftVorrechnungStand.letzterAusfall =
    !heapReicht ? `heap:${Math.round(freiImHeapMb)}MB` : `speicher:${Math.round(freiImRechnerMb)}MB`;
  return false;
}

const luft = () => new Promise<void>((resolve) => setTimeout(resolve, PAUSE_MS).unref?.());

/** Eigene Funktion, damit der gemerkte Abbruch-Rückruf nichts anderes (Spielstand) festhält. */
function neuerAbbruch() {
  let aus = false;
  return {
    abbrechen: () => {
      aus = true;
    },
    abgebrochen: () => aus,
  };
}

/** Beim Verlassen des Drafts und bei jeder Aktion, die am Draft sonst etwas ändert. */
export function stoppeDraftVorrechnung(saveId: string): void {
  verwirfDraftVorrechnung(saveId);
}

/** Wartet das laufende Vorrechnen ab (Messung, Tests). */
export function draftVorrechnungFertig(): Promise<void> {
  return lauf;
}

export type DraftKonditionen = Pick<Parameters<typeof bucheMenschPick>[0], "contractLength" | "verhandelt">;

/**
 * Stößt das Vorrechnen für „dieses Team nimmt diesen Spieler“ an und kehrt sofort zurück. `false`: nicht möglich (Team nicht am Zug,
 * Schalter aus, Speicher knapp). Eine neue Auswahl bricht die vorige ab; schon Gerechnetes bleibt.
 * `konditionen` wie bei `bucheMenschPick`, `ergebnis` = `draftKaufSchluessel` der Vorschau dazu: neu begonnen wird nur, wenn sich das
 * Gebuchte ändert. Eine Anfrage ohne Konditionen ersetzt nie den Auftrag für denselben Spieler.
 */
export function starteDraftVorrechnung(input: {
  persistence: PersistenceService;
  saveId: string;
  teamId: string;
  playerId: string;
  konditionen?: DraftKonditionen | null;
  ergebnis?: string | null;
}): boolean {
  const { saveId, teamId, playerId, konditionen } = input;
  if (rechenPlatzBesetzt() || !erlaubt()) return false;
  const kennung = draftStandKennung(saveId);
  const save = input.persistence.getSaveById(saveId);
  if (!kennung || !save || !ligaDraftLaeuft(save.gameState)) return false;
  const zug = werIstDran(save.gameState.seasonState.ligaDraft!);
  if (!zug || zug.automatisch || zug.teamId !== teamId) return false;

  const vorrechnung = draftVorrechnungFuer(saveId, kennung);
  const auftrag: DraftAuftrag = { teamId, playerId, konditionen: konditionen ? JSON.stringify(konditionen) : null, ergebnis: input.ergebnis ?? null };
  const da = vorrechnung.auftrag;
  if (da && da.teamId === teamId && da.playerId === playerId) {
    if (!auftrag.konditionen || da.konditionen === auftrag.konditionen) return true;
    if (auftrag.ergebnis != null && da.ergebnis === auftrag.ergebnis) return true;
  }
  vorrechnung.abbrechen?.();
  const abbruch = neuerAbbruch();
  vorrechnung.abbrechen = abbruch.abbrechen;
  vorrechnung.auftrag = auftrag;
  vorrechnung.lauf = null;
  // Verworfen, ersetzt oder der Stand hat sich geändert: aufhören.
  const vorbei = () => {
    if (rechenPlatzBesetzt() && vorrechnung.auftrag === auftrag) vorrechnung.auftrag = null; // später darf dieselbe Auswahl neu anlaufen
    return abbruch.abgebrochen() || rechenPlatzBesetzt() || laufendeDraftVorrechnung() !== vorrechnung || draftStandKennung(saveId) !== vorrechnung.kennung;
  };

  lauf = nurImSpeicher(
    saveId,
    async () => {
      await luft();
      if (vorbei()) return;
      const persistence = createPersistenceService();
      const ctx = createLocalTransfermarktRunContext({ save, persistence });
      const pick = bucheMenschPick({ persistence, saveId, teamId, playerId, ...konditionen, kontext: ctx });
      auftrag.ergebnis = draftKaufSchluessel(pick.kauf);
      // Wie nach dem echten Pick: erst schreiben (hier in den Speicher, mit allen Ableitungen), dann so lesen, wie der Server liest.
      flushLocalTransfermarktRunContext(ctx);
      ctx.save = { ...ctx.save, gameState: normalizeLegacyFinanceScale(ctx.save.gameState) };
      const merken: VorgerechneterLauf | null = laufUebernahmeAktiv()
        ? { hNach: ctx.save.gameState, fNach: null, zuege: 0, deferredWrites: 0, pendingDerivationPlayerIds: [] }
        : null;
      vorrechnung.lauf = merken;
      const zielwerte = neuerZielwertSpeicher();
      const bewerten = bewertenMit(vorrechnung, true);
      for (;;) {
        await luft();
        if (vorbei() || !mitZielwertSpeicher(() => rechneDraftZugImSpeicher(ctx, saveId, bewerten), zielwerte)) return;
        // Den Zug, der den Draft beendet, rechnet der echte Lauf selbst (Abschluss).
        if (merken && ctx.save.gameState.seasonState.ligaDraft?.status === "laeuft") {
          merken.fNach = ctx.save.gameState;
          merken.zuege += 1;
          merken.deferredWrites = ctx.deferredWrites;
          merken.pendingDerivationPlayerIds = [...ctx.pendingDerivationPlayerIds];
        }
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
