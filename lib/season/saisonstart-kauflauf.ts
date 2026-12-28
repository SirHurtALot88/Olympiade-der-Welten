/**
 * DAS KI-KAUFFENSTER ZUM SAISONSTART IM NEBENLAUF (23.12.). Nach „Neue Saison starten" planen, verkaufen und kaufen die
 * KI-Klubs rund zwei Minuten am Stueck. Im Server-Prozess stand dabei alles, auch die Antwort auf den Knopf. Deshalb rechnet
 * ein eigener Prozess (`scripts/saisonstart-kauflauf.ts`, dieselbe Funktion `fuehreKiPreseasonLaufAus`).
 *
 *  - SPERRE: solange er rechnet, schreibt der Server diesen Spielstand nicht (`lib/persistence/schreibsperre.ts`).
 *  - ALLES ODER NICHTS: der Lauf rechnet im Speicher und schreibt einmal am Ende. Stirbt er oder der Server mittendrin, ist die
 *    neue Saison unveraendert da und der Lauf kann neu gestartet werden (Knopf, oder die Oberflaeche stoesst ihn beim Laden an).
 *  - RUECKWEG: `OLY_SAISONSTART_NEBENLAUF=aus`, außerhalb von `NODE_ENV=production` nur mit `=an`. Zu wenig Speicher
 *    (unter 1300 MB frei) oder aus: der bisherige Lauf im Server-Prozess.
 */
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import { pruefeKiSaisonstartKaufLauf, type KiPreseasonLaufScope } from "@/lib/ai/ai-preseason-background-service";
import { entsperreSpielstand, sperreSpielstand } from "@/lib/persistence/schreibsperre";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { starteRechenKind } from "@/lib/season/rechen-kind";
import { rechenPlatzBesetzt } from "@/lib/season/rechen-reihe";

export const SAISONSTART_KAUF_MELDUNG = "Die KI-Klubs stellen gerade ihre Kader auf. Bitte warte, bis sie fertig sind.";
export const SAISONSTART_SCHRITT_KENNUNG = "SAISONSTART_SCHRITT ";
export const SAISONSTART_ERGEBNIS_KENNUNG = "SAISONSTART_ERGEBNIS ";
/** Gemessen lokal mit 40 Klubs: rund 1,1 GB in der Spitze (Kindprozess samt Starter). */
const MIN_FREI_MB_STANDARD = 1300;

export type SaisonstartKaufStand = {
  status: "laeuft" | "fertig" | "fehler";
  seasonId: string;
  gestartetAm: string;
  /** 1-basiert, Index in `SAISONSTART_KAUF_SCHRITTE`. */
  schritt: number;
  fehler: string | null;
};

type Ergebnis = { ok: boolean; fehler: string | null };
type Starter = (input: { saveId: string; scope: KiPreseasonLaufScope; zeile: (text: string) => void }) => Promise<Ergebnis>;

const speicher = globalThis as typeof globalThis & { __olySaisonstartLaeufe?: Map<string, SaisonstartKaufStand> };
const laeufe = (speicher.__olySaisonstartLaeufe ??= new Map<string, SaisonstartKaufStand>());

export function saisonstartNebenlaufAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  const schalter = env.OLY_SAISONSTART_NEBENLAUF?.trim().toLowerCase();
  if (schalter === "aus") return false;
  return schalter === "an" || env.NODE_ENV === "production";
}

function speicherHindernis(): string | null {
  const noetig = Number(process.env.OLY_SAISONSTART_NEBENLAUF_MIN_FREI_MB?.trim() || MIN_FREI_MB_STANDARD);
  const frei = freierSpeicherMb(noetig);
  return frei >= noetig ? null : `zu wenig Speicher frei (${frei} von ${noetig} MB)`;
}

/** Rechnet gerade etwas anderes, stellt sich der Lauf an und prüft erst, wenn er dran ist (`rechen-reihe.ts`). */
function kannStarten(): boolean {
  const hindernis = rechenPlatzBesetzt() ? null : speicherHindernis();
  if (hindernis) console.warn(`[saisonstart-kauflauf] ${hindernis}, bisheriger Weg`);
  return !hindernis;
}

/** Der echte Starter: ein eigener Node-Prozess (`rechen-kind.ts`), der Schreibbereich geht über stdin. */
const starteProzess: Starter = ({ saveId, scope, zeile }) =>
  starteRechenKind({
    skript: "saisonstart-kauflauf",
    argumente: [saveId],
    heapMb: 2048,
    eingabe: JSON.stringify(scope),
    ergebnisKennung: SAISONSTART_ERGEBNIS_KENNUNG,
    zeile,
    hindernis: speicherHindernis,
  });

/** Stand des Laufs dieses Spielstands in diesem Server-Prozess. */
export function saisonstartKaufStand(saveId: string): SaisonstartKaufStand | null {
  return laeufe.get(saveId) ?? null;
}

/**
 * Startet den Lauf im Nebenprozess (oder haengt sich an den laufenden). `null`: nicht moeglich oder nicht noetig, der Aufrufer nimmt den
 * bisherigen Weg (der selbst noch einmal prueft).
 */
export function starteSaisonstartKaufNebenlauf(input: {
  saveId: string;
  scope: KiPreseasonLaufScope;
  persistence?: PersistenceService;
  starter?: Starter;
  onFertig?: () => void;
}): { stand: SaisonstartKaufStand; fertig: Promise<void> } | null {
  const { saveId } = input;
  const laeuft = laeufe.get(saveId);
  if (laeuft?.status === "laeuft") return { stand: laeuft, fertig: Promise.resolve() };
  if (!input.starter && (!saisonstartNebenlaufAktiv() || !kannStarten())) return null;
  const persistence = input.persistence ?? createPersistenceService();
  const pruefung = pruefeKiSaisonstartKaufLauf(saveId, persistence);
  if (!pruefung.ok) return null;

  const stand: SaisonstartKaufStand = { status: "laeuft", seasonId: pruefung.seasonId, gestartetAm: new Date().toISOString(), schritt: 1, fehler: null };
  laeufe.set(saveId, stand);
  sperreSpielstand(saveId, SAISONSTART_KAUF_MELDUNG);

  const fertig = (input.starter ?? starteProzess)({
    saveId,
    scope: input.scope,
    zeile: (text) => {
      if (text.startsWith(SAISONSTART_SCHRITT_KENNUNG)) stand.schritt = Number(text.slice(SAISONSTART_SCHRITT_KENNUNG.length)) || stand.schritt;
    },
  })
    .catch((error) => ({ ok: false, fehler: error instanceof Error ? error.message : String(error) }))
    .then((ergebnis) => {
      entsperreSpielstand(saveId);
      stand.status = ergebnis.ok ? "fertig" : "fehler";
      stand.fehler = ergebnis.fehler;
      if (!ergebnis.ok) console.error(`[saisonstart-kauflauf] ${saveId}: ${ergebnis.fehler}`);
      else input.onFertig?.();
    });
  return { stand, fertig };
}
