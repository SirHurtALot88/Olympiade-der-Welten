/**
 * WAS BEIM ENDE EINER WOCHE OHNE SPIEL PASSIERT (27.12., Pakete P4 bis P6). Der eine Aufrufer ist `POST /api/kalender/fertig`
 * bei `weiter: true`; die Woche ist dann schon geschlossen und gespeichert. Jede Phase hängt hier ihren Zweig ein.
 */
import { pruefeSommerZusagen } from "@/lib/finance/sommer-urteil";
import type { PersistenceService } from "@/lib/persistence/types";
import { klubWochenWirkung } from "@/lib/klub/klub-wochen";
import { kiLeihRunde } from "@/lib/leihe/leihe-ki";
import { kiMarktListeAbschluss } from "@/lib/market/ki-markt-liste";
import { zuHabenAktivFuer } from "@/lib/resolve/zu-haben";
import type { KalenderWoche } from "@/lib/season/saison-kalender";
import { starteKiSaisonstartKaufLaufImHintergrund } from "@/lib/ai/ai-preseason-background-service";
import { schliesseTransfersNachPreseasonAb } from "@/lib/draft/draft-transfer-abschluss";
import { starteSaisonstartKaufNebenlauf } from "@/lib/season/saisonstart-kauflauf";
import { kiZiehtRueckkaeufe } from "@/lib/market/rueckkauf-vertrag";
import { kiMarktRunde } from "@/lib/ai/ki-markt-runde";
import { fuehreKiNachfassenAus } from "@/lib/market/ki-nachfassen";
import { istRechenWoche, rechneWoche, rechneWocheImNebenlauf } from "@/lib/season/wochen-nebenlauf";

export async function fuehreWochenWirkungAus(input: { saveId: string; persistence: PersistenceService; woche: KalenderWoche }): Promise<void> {
  const { saveId, persistence, woche } = input;
  // MARKTRUNDEN: nach dem Deadline Day erst die Geschäfte der letzten Runde, dann der große Einkauf.
  if (woche.art === "preseason" && woche.imBlock === 2) kiMarktRunde({ saveId, persistence, schritt: "runde3" });
  // Preseason Woche 2 ist zu (alle Menschen fertig): jetzt kaufen die KI-Klubs ein.
  if (woche.art === "preseason" && woche.imBlock === 2) starteKiKaeufe(input);
  // LEIHE (KM6): die KI-Klubs verleihen vor Fensterschluss (Preseason Woche 3) und nach der ersten Woche der Winterpause.
  if ((woche.art === "preseason" && woche.imBlock === 3) || (woche.art === "winterpause" && woche.imBlock === 1)) fuehreKiLeihenAus(input);
  // KLUB_ABMACHUNGEN: KI-Klubs untereinander, Freundschaftsspiele und Anrufe um Leihe bzw. Spiel.
  fuehreKlubWochenAus(input);
  // Preseason Woche 3 ist zu: das Fenster schließt, die Formkarten der Saison liegen bereit („Transfers finalisieren“ entfällt).
  if (woche.art === "preseason" && woche.imBlock === 3) schliesseFenster(input);
  // Winterpause und Postseason 1–2 rechnen lange: im Nebenprozess, sonst wie bisher hier (`wochen-nebenlauf.ts`).
  const meldungen = istRechenWoche(woche) ? ((await rechneWocheImNebenlauf({ saveId, woche })) ?? (await rechneWoche(saveId, persistence, woche))) : [];
  // ZU_HABEN (27.12.): nach dem Durchgang der KI-Klubs schreiben sie ihre Liste neu, damit die nächste Marktwoche frisch auswählt.
  if ((woche.art === "preseason" && woche.imBlock === 1) || woche.art === "winterpause") schreibeListeNeu(input);
  if (woche.art === "postseason") {
    // RUECKKAUF: mit dem Geld aus der Abrechnung ziehen die KI-Klubs zu Beginn von Woche 2 ihre Rechte.
    if (woche.imBlock === 1) zieheKiRueckkaeufe(input);
    if (meldungen.length > 0) console.warn(`[kalender] Postseason Woche ${woche.imBlock}:`, meldungen.join(", "));
  }
  // KI_BEOBACHTER (K3): auch zwischen den Spieltagen melden sich die Klubs wieder. Nicht ab Preseason Woche 2 (dort läuft der KI-Kauflauf bzw. das Fenster
  // schließt) und nicht in der Winterpause (dort im Durchgang selbst, `winterpause-wirkung.ts`).
  if (woche.art !== "winterpause" && !(woche.art === "preseason" && woche.imBlock >= 2)) legeKiNach(input);
  // MARKTRUNDEN (K4): die Gebote für die neue Woche, am Saisonende und zum Auftakt der Marktwoche; nach dem Deadline Day der letzte Schritt.
  if (woche.art === "postseason" && woche.imBlock === 1) kiMarktRunde({ saveId, persistence, schritt: "abend" });
  if (woche.art === "postseason" && woche.imBlock === 2) kiMarktRunde({ saveId, persistence, schritt: "abschiede" });
  if (woche.art === "preseason" && woche.imBlock === 1) kiMarktRunde({ saveId, persistence, schritt: "auftakt" });
}

function legeKiNach({ saveId, persistence }: { saveId: string; persistence: PersistenceService }): void {
  try {
    fuehreKiNachfassenAus({ saveId, persistence });
  } catch (error) {
    console.warn("[ki-nachfassen] in der Kalenderwoche uebersprungen:", error);
  }
}

function zieheKiRueckkaeufe({ saveId, persistence }: { saveId: string; persistence: PersistenceService }): void {
  const save = persistence.getSaveById(saveId);
  if (!save) return;
  const nach = kiZiehtRueckkaeufe(save.gameState, saveId);
  if (nach !== save.gameState) persistence.saveSingleplayerState(saveId, nach);
}

function fuehreKiLeihenAus({ saveId, persistence }: { saveId: string; persistence: PersistenceService }): void {
  try {
    const save = persistence.getSaveById(saveId);
    if (!save) return;
    const neu = kiLeihRunde(save.gameState);
    if (neu !== save.gameState) persistence.saveSingleplayerState(saveId, neu, { status: save.status });
  } catch (error) {
    console.warn("[leihe] KI-Durchgang uebersprungen:", error);
  }
}

function fuehreKlubWochenAus({ saveId, persistence, woche }: { saveId: string; persistence: PersistenceService; woche: KalenderWoche }): void {
  try {
    const save = persistence.getSaveById(saveId);
    if (!save) return;
    const neu = klubWochenWirkung(save.gameState, woche);
    if (neu !== save.gameState) persistence.saveSingleplayerState(saveId, neu, { status: save.status });
  } catch (error) {
    console.warn("[klub] Wochen-Durchgang uebersprungen:", error);
  }
}

function schreibeListeNeu({ saveId, persistence }: { saveId: string; persistence: PersistenceService }): void {
  const save = persistence.getSaveById(saveId);
  if (!save || !zuHabenAktivFuer(save.gameState)) return;
  const neu = kiMarktListeAbschluss(save.gameState, save.gameState.matchdayState.matchdayId);
  if (neu !== save.gameState) persistence.saveSingleplayerState(saveId, neu);
}

function schliesseFenster({ saveId, persistence }: { saveId: string; persistence: PersistenceService }): void {
  const save = persistence.getSaveById(saveId);
  if (!save) return;
  // SOMMER_GELD: am Deadline Day wird geprüft, ob eine Gehaltszusage gehalten wurde.
  const zu = pruefeSommerZusagen(schliesseTransfersNachPreseasonAb(save.gameState, saveId));
  if (zu !== save.gameState) persistence.saveSingleplayerState(saveId, zu);
}

/** Erst nach den Schreibvorgängen des Aufrufers: der Lauf liest frisch und sperrt ggf. den Spielstand. */
function starteKiKaeufe({ saveId, persistence }: { saveId: string; persistence: PersistenceService }): void {
  setImmediate(() => {
    const lauf = { saveId, scope: { room: null, participant: null, activeOwnerId: null }, persistence, logPrefix: "[preseason-woche-2]" };
    try {
      if (!starteSaisonstartKaufNebenlauf(lauf)) starteKiSaisonstartKaufLaufImHintergrund(lauf);
    } catch (error) {
      console.warn("[preseason] KI-Kaeufe nach Woche 2 nicht gestartet:", error);
    }
  });
}
