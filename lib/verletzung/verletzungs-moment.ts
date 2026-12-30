/**
 * VERLETZUNG ALS MOMENT IN DER ARENA (23.12., Baustein V2 des Verletzungs-Bauplans, Regel `verletzungsMoment`, `docs/regeln/verletzung-folgen.md`).
 *
 * Der Wurf selbst (ob, wie schwer, Name) bleibt der aus `verletzungs-wurf.ts` bzw. die Ausdauerverletzung: hier wird nur entschieden, in welcher Disziplin er IM SPIEL passiert.
 * Rein und ohne Zufall; die Engine hängt den Plan an einen echten Moment (Ausschaltung, Treffer, Falle, Sturz, Rempler), sonst an einen Unfall ohne Fremdeinwirkung.
 * Weitere Disziplinen kommen in `MOMENT_DISZIPLINEN` dazu, sobald ihr Motor den Plan (`spieler.vm`) liest.
 */
import { weiterspielbareDiagnose } from "@/lib/verletzung/verletzungs-diagnosen";
import { NACH_DEM_MOMENT, type VerletzungsSchwere } from "@/lib/verletzung/verletzungs-tabelle";

/** Disziplinen, deren Motor den Moment zeigt und wertet. Nur sie nehmen den Wurf aus der alten Ganz-Disziplin-Halbierung heraus. */
export const MOMENT_DISZIPLINEN: ReadonlySet<string> = new Set(["tdm", "time-trial", "gewichtheben", "breaking", "mini-dm", "staffel", "hockey", "football", "fechten"]);

/** Was der Motor je Spieler und Disziplin bekommt. `ab` = Anteil der Disziplin (0 = schon angeschlagen ins Spiel). */
export type ArenaVerletzungsMoment = {
  ab: number;
  /** Leistung ab dem Moment: 0,5 (leicht, mittel) oder 0 (schwer, sehr schwer: scheidet aus). */
  faktor: number;
  name: string;
  schwere: VerletzungsSchwere;
  ursache: "einsatz" | "ausdauer";
};

export type ArenaVerletzungsPlan = Record<string, ArenaVerletzungsMoment>;

/** Der eine geplante Vorfall eines Spieltags: Moment plus die Disziplin, in der er passiert. */
export type VerletzungsMomentWurf = ArenaVerletzungsMoment & { disziplinId: string; art?: string };

type Seite = "d1" | "d2";

export function planeVerletzungsMoment(input: {
  /** Erste Disziplin-Seite mit Einsatzverletzung (gleiche Reihenfolge wie die Buchung). */
  einsatz: { schwere: VerletzungsSchwere; diagnose: string; moment: number; disziplinId: string; art?: string } | null;
  /** Ausdauerverletzung, falls der Wurf sie getroffen hat: sie gehört zur letzten Seite, auf der der Spieler steht. */
  ausdauer: { disziplinId: string | null; diagnose: string; moment: number } | null;
  /** Welche Disziplinen heute angeschlossen sind (TDM nur im Respawn-Format). */
  angeschlossen?: ReadonlySet<string>;
}): VerletzungsMomentWurf | null {
  const { einsatz, ausdauer, angeschlossen = MOMENT_DISZIPLINEN } = input;
  if (einsatz) {
    if (!angeschlossen.has(einsatz.disziplinId)) return null;
    return {
      disziplinId: einsatz.disziplinId,
      ab: einsatz.moment,
      faktor: NACH_DEM_MOMENT[einsatz.schwere],
      name: NACH_DEM_MOMENT[einsatz.schwere] > 0 ? weiterspielbareDiagnose(einsatz.diagnose) : einsatz.diagnose,
      schwere: einsatz.schwere,
      ursache: "einsatz",
      ...(einsatz.art ? { art: einsatz.art } : {}),
    };
  }
  if (!ausdauer?.disziplinId || !angeschlossen.has(ausdauer.disziplinId)) return null;
  return {
    disziplinId: ausdauer.disziplinId,
    ab: ausdauer.moment,
    faktor: NACH_DEM_MOMENT.leicht,
    name: weiterspielbareDiagnose(ausdauer.diagnose),
    schwere: "leicht",
    ursache: "ausdauer",
  };
}

/**
 * Der Plan am Spieler: die Disziplin des Vorfalls, und wer danach noch eine angeschlossene zweite Disziplin läuft, geht dort schon angeschlagen an den Start (`ab: 0`).
 * Vor dem Vorfall (und in nicht angeschlossenen Disziplinen) bleibt die Leistung unverändert.
 */
export function planFuerSpieler(
  wurf: VerletzungsMomentWurf,
  seiten: readonly Seite[],
  disziplinFuerSeite: (seite: Seite) => string | null,
  angeschlossen: ReadonlySet<string> = MOMENT_DISZIPLINEN,
): ArenaVerletzungsPlan {
  const { disziplinId, art: _art, ...moment } = wurf;
  const plan: ArenaVerletzungsPlan = { [disziplinId]: moment };
  if (seiten.includes("d1") && seiten.includes("d2") && disziplinFuerSeite("d1") === disziplinId) {
    const danach = disziplinFuerSeite("d2");
    if (danach && danach !== disziplinId && angeschlossen.has(danach)) plan[danach] = { ...moment, ab: 0 };
  }
  return plan;
}

/** Was im Spiel passiert ist (Nachlese aus dem Motor, Namen schon zu IDs aufgelöst): wer, durch wen, bei welchem Moment. */
export type ArenaVorfall = {
  playerId: string;
  verursacherId: string | null;
  /** ausschaltung|treffer|falle|sturz|unfall|rausschub|angeschlagen (Motor). */
  art: string;
};

/** Motor-Protokoll (`r.verletzungen`: {n, von, art}) zu IDs. Ein nicht eindeutiger Name fällt weg (nie raten). */
export function arenaVorfaelleAusProtokoll(roh: unknown, idVonName: (name: string) => string | null): ArenaVorfall[] {
  if (!Array.isArray(roh)) return [];
  const aus: ArenaVorfall[] = [];
  for (const zeile of roh as Array<{ n?: unknown; von?: unknown; art?: unknown }>) {
    if (!zeile || typeof zeile.n !== "string" || typeof zeile.art !== "string") continue;
    const playerId = idVonName(zeile.n);
    if (!playerId) continue;
    const verursacherId = typeof zeile.von === "string" ? idVonName(zeile.von) : null;
    aus.push({ playerId, verursacherId: verursacherId === playerId ? null : verursacherId, art: zeile.art });
  }
  return aus;
}
