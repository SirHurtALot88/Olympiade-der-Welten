/**
 * Browser-Seite zum vollen Speichern (02.01.): merkt Sendungen ohne Antwort (Gegenstück `lib/persistence/eigener-schreibstand.ts`),
 * staffelt neue Versuche und erkennt Konflikte in Folge, die das Nachladen allein nicht heilt.
 */
const HOECHSTENS_OFFEN = 20;
export const SEITE_NEU_LADEN_SPERRE_MS = 5 * 60_000;
export const SEITE_NEU_LADEN_SCHLUESSEL = "oly-speichern-neu-geladen";

const neueId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export class SpeicherWiederholung {
  private offen: string[] = [];
  private konflikteInFolge = 0;
  private fehlversuche = 0;

  /** Vor jeder Sendung. Die eigene ID steht mit in der Liste: eine Wiederholung derselben Sendung erkennt der Server so auch. */
  beginne(): { schreibId: string; offeneSchreibIds: string[] } {
    const schreibId = neueId();
    this.offen = [...this.offen, schreibId].slice(-HOECHSTENS_OFFEN);
    return { schreibId, offeneSchreibIds: [...this.offen] };
  }

  gespeichert(): void {
    this.offen = [];
    this.konflikteInFolge = 0;
    this.fehlversuche = 0;
  }

  /** Der Server hat die Sendung abgelehnt: sie steht sicher nicht dort. */
  abgelehnt(schreibId: string): void {
    this.offen = this.offen.filter((id) => id !== schreibId);
  }

  /** Ein Server-Stand wurde übernommen: darauf baut die Seite jetzt auf. */
  geladen(): void {
    this.offen = [];
  }

  /** Keine oder keine gute Antwort: Wartezeit bis zum nächsten Versuch. */
  wartezeitNachFehler(): number {
    this.fehlversuche += 1;
    return Math.min(60_000, 5_000 * 2 ** (this.fehlversuche - 1));
  }

  /** `true` ab dem zweiten Konflikt ohne erfolgreiches Speichern dazwischen: das Nachladen des Stands allein hat nicht geholfen. */
  konflikt(schreibId: string): boolean {
    this.abgelehnt(schreibId);
    this.konflikteInFolge += 1;
    return this.konflikteInFolge >= 2;
  }
}

/** Die ganze Seite neu laden heilt jeden veralteten Rest im Browser; höchstens einmal je Sperrzeit, damit daraus keine Schleife wird. */
export function darfSeiteNeuLaden(ablage: Pick<Storage, "getItem" | "setItem">, jetzt = Date.now()): boolean {
  try {
    const zuletzt = Number(ablage.getItem(SEITE_NEU_LADEN_SCHLUESSEL) ?? 0);
    if (jetzt - zuletzt < SEITE_NEU_LADEN_SPERRE_MS) return false;
    ablage.setItem(SEITE_NEU_LADEN_SCHLUESSEL, String(jetzt));
    return true;
  } catch {
    return false;
  }
}
