/**
 * DIE KI-EINKAUFSRUNDE ZUR SAISONMITTE IM NEBENLAUF (28.12.). Im Server-Prozess rechnete sie auf dem echten Server über sieben Minuten
 * (25.12.) und schrieb dabei rund hundertmal den ganzen Spielstand. Jetzt rechnet ein eigener Prozess (`scripts/mittelrunde-lauf.ts`,
 * dieselbe Funktion `fuehreKiPreseasonLaufAus`) im Speicher und schreibt EINMAL am Ende.
 *
 *  - ALLES ODER NICHTS: bricht der Lauf oder der Server mittendrin ab, ist nichts geschrieben. Die Marke bleibt „offen“, die Runde wird nachgeholt.
 *  - SPERRE: solange er rechnet, schreibt der Server diesen Spielstand nicht (`lib/persistence/schreibsperre.ts`). Lesen geht.
 *  - REIHE: rechnet schon etwas anderes Großes, wartet die Runde (`rechen-reihe.ts`).
 *  - RÜCKWEG: `OLY_MITTELRUNDE_NEBENLAUF=aus`, außerhalb von `NODE_ENV=production` nur mit `=an`. Aus, zu wenig Speicher frei oder
 *    Kind gescheitert, ohne geschrieben zu haben: der bisherige Weg im Server-Prozess.
 */
import type { KiMittelRundenFortschritt } from "@/lib/ai/ki-mittelrunde";
import { allesOderNichtsLaeuft } from "@/lib/persistence/gesammelt-speichern";
import { entsperreSpielstand, schreibsperreGrund, sperreSpielstand } from "@/lib/persistence/schreibsperre";
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { starteRechenKind, type KindErgebnis } from "@/lib/season/rechen-kind";

export const MITTELRUNDE_LAUF_MELDUNG = "Die Klubs kaufen und verkaufen gerade. Bitte warte, bis die Einkaufsrunde fertig ist.";
export const MITTELRUNDE_ERGEBNIS_KENNUNG = "MITTELRUNDE_ERGEBNIS ";
export const MITTELRUNDE_FORTSCHRITT_KENNUNG = "MITTELRUNDE_FORTSCHRITT ";
/** Der Nebenprozess brauchte an einem 40-Klub-Stand nach Spieltag 10 in der Spitze rund 880 MB (28.12.); der Server hat oft nur 1,2 GB frei. */
const MIN_FREI_MB_STANDARD = 1100;
/** Ein hängendes Kind hielte die Sperre für immer. */
const ZEITGRENZE_MS = 20 * 60_000;

type Starter = (input: { saveId: string; fortschritt: (stand: KiMittelRundenFortschritt) => void }) => Promise<KindErgebnis>;

export function mittelrundeNebenlaufAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  const schalter = env.OLY_MITTELRUNDE_NEBENLAUF?.trim().toLowerCase();
  if (schalter === "aus") return false;
  return schalter === "an" || env.NODE_ENV === "production";
}

function speicherHindernis(): string | null {
  const noetig = Number(process.env.OLY_MITTELRUNDE_NEBENLAUF_MIN_FREI_MB?.trim() || MIN_FREI_MB_STANDARD);
  const frei = freierSpeicherMb(noetig);
  return frei >= noetig ? null : `zu wenig Speicher frei (${frei} von ${noetig} MB)`;
}

const starteProzess: Starter = ({ saveId, fortschritt }) =>
  starteRechenKind({
    skript: "mittelrunde-lauf",
    argumente: [saveId],
    heapMb: 2048,
    ergebnisKennung: MITTELRUNDE_ERGEBNIS_KENNUNG,
    zeitgrenzeMs: ZEITGRENZE_MS,
    hindernis: speicherHindernis,
    zeile: (text) => {
      if (text.startsWith(MITTELRUNDE_FORTSCHRITT_KENNUNG)) fortschritt(JSON.parse(text.slice(MITTELRUNDE_FORTSCHRITT_KENNUNG.length)) as KiMittelRundenFortschritt);
      else console.info(text);
    },
  });

/** Was sich bei jedem Schreiben des Spielstands ändert (ohne `updatedAt`: das bewegt auch ein bloßes Aktivsetzen). */
function standKennung(saveId: string): string {
  const meta = createSaveRepository().getSaveVersionMetadata(saveId);
  return `${meta?.saveVersion}|${meta?.contentSignature}`;
}

/**
 * Rechnet die Runde im Nebenprozess. `true`: der Stand ist geschrieben, hier ist nichts mehr zu tun. `false`: nichts geschrieben,
 * der Aufrufer nimmt den bisherigen Weg.
 */
export async function rechneMittelRundeImNebenlauf(input: {
  saveId: string;
  fortschritt: (stand: KiMittelRundenFortschritt) => void;
  starter?: Starter;
}): Promise<boolean> {
  const { saveId } = input;
  if (!input.starter && !mittelrundeNebenlaufAktiv()) return false;
  // Ein anderer Lauf hält den Stand schon: dessen Sperre nicht überschreiben oder aufheben.
  if (schreibsperreGrund(saveId) || allesOderNichtsLaeuft(saveId)) return false;
  const vorher = standKennung(saveId);
  let ergebnis: KindErgebnis;
  sperreSpielstand(saveId, MITTELRUNDE_LAUF_MELDUNG);
  try {
    ergebnis = await (input.starter ?? starteProzess)({ saveId, fortschritt: input.fortschritt });
  } catch (error) {
    ergebnis = { ok: false, fehler: error instanceof Error ? error.message : String(error) };
  } finally {
    entsperreSpielstand(saveId);
  }
  if (ergebnis.ok) return true;
  const geschrieben = standKennung(saveId) !== vorher;
  console.warn(`[mittelrunde-nebenlauf] ${saveId}: ${ergebnis.fehler}; ${geschrieben ? "Stand ist schon geschrieben" : "bisheriger Weg"}`);
  return geschrieben;
}
