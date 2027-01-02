/**
 * ROLLEN JE SPIELER — der ALLGEMEINE Teil (02.01., Rollen-Bildschirm, Konzept plan/charakter-am-platz-02-01). Jede Disziplin liefert nur ihre Inhalte
 * (`lib/rollen/time-trial.ts`); Bildschirm, Speicherform und Pruefung sind hier einmal. Fehlt eine Wahl, gilt der Vorschlag der Disziplin.
 */

/** Gespeicherte Wahl eines Managers zu einem Spieler (`modifiers[d1|d2].rollen[id]`). `fuer` = Schuetzling, `gehtMit` = Mitspieler-Id oder "gegner". */
export type RollenWahl = { rolle?: string | null; fuer?: string | null; gehtMit?: string | null };

export type RollenWahlen = Record<string, RollenWahl>;

export type RolleDef = {
  id: string;
  name: string;
  zeichen: string;
  farbe: string;
  /** Was sie tut, was sie bringt, was sie kostet, wo sie passt (Text fuer die Erklaerungskarte). */
  tut: string;
  bringt: string;
  kostet: string;
  passt: string;
  /** Helfer und Co. brauchen ein Ziel. */
  brauchtZiel?: boolean;
};

export type GrundtaktikDef = { id: string; name: string; tut: string; bringt: string; kostet: string };

/** Nur gueltige Rollen und erlaubte Spieler; leer -> null (Feld fehlt = Vorschlag). */
export function bereinigeRollen(plan: unknown, erlaubt: ReadonlySet<string>, rollenIds: ReadonlySet<string>): RollenWahlen | null {
  if (!plan || typeof plan !== "object") return null;
  const aus: RollenWahlen = {};
  for (const [id, roh] of Object.entries(plan as Record<string, unknown>)) {
    if (!erlaubt.has(id) || !roh || typeof roh !== "object") continue;
    const w = roh as RollenWahl;
    const eintrag: RollenWahl = {};
    if (typeof w.rolle === "string" && rollenIds.has(w.rolle)) eintrag.rolle = w.rolle;
    if (typeof w.fuer === "string" && erlaubt.has(w.fuer) && w.fuer !== id) eintrag.fuer = w.fuer;
    if (typeof w.gehtMit === "string" && (w.gehtMit === "gegner" || w.gehtMit === "niemand" || (erlaubt.has(w.gehtMit) && w.gehtMit !== id))) eintrag.gehtMit = w.gehtMit;
    if (Object.keys(eintrag).length > 0) aus[id] = eintrag;
  }
  return Object.keys(aus).length > 0 ? aus : null;
}
