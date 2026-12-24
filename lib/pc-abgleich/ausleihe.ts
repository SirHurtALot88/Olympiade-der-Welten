/**
 * Buch der Ausleihen (Tabelle `pc_ausleihen`) und die Schreibsperre dazu. Ein Spiel laeuft immer nur an einem Ort:
 * auf dem Server ist ein verliehener Spielstand nur lesbar, am PC ist er gesperrt, sobald die Website uebernommen hat.
 * Liegt in der Datenbank (nicht im Speicher): gilt nach Neustarts und auch fuer Kindprozesse.
 */
import type Database from "better-sqlite3";

import { KoopSchreibkonfliktError } from "@/lib/persistence/koop-schreibkonflikt";
import { pcAbgleichRolle } from "@/lib/pc-abgleich/schalter";

export type AusleihStatus = "aktiv" | "zurueckgegeben" | "uebernommen";

export type Ausleihe = {
  save_id: string;
  ausleihe_id: string;
  status: AusleihStatus;
  benutzer: string;
  geraet: string;
  ausgeliehen_am: string;
  letzter_abgleich_am: string | null;
  zuletzt_gesehen_am: string | null;
  /** 1, wenn der PC Aenderungen hat, die noch nicht angekommen sind. */
  offen: number;
  server_pruefsumme: string;
  /** Spielstand-Version beim letzten Ende einer Ausleihe: aeltere Lesestaende duerfen nicht mehr schreiben. */
  end_version: number | null;
  nebenstand_save_id: string | null;
  nebenstand_name: string | null;
  nebenstand_pruefsumme: string | null;
  nebenstand_gesehen: number;
  hinweis: string | null;
  netz: string | null;
};

export function leseAusleihe(db: Database.Database, saveId: string): Ausleihe | null {
  return (db.prepare("SELECT * FROM pc_ausleihen WHERE save_id = ?").get(saveId) as Ausleihe | undefined) ?? null;
}

export function leseAusleiheNachId(db: Database.Database, ausleiheId: string): Ausleihe | null {
  return (db.prepare("SELECT * FROM pc_ausleihen WHERE ausleihe_id = ?").get(ausleiheId) as Ausleihe | undefined) ?? null;
}

export function schreibeAusleihe(db: Database.Database, saveId: string, werte: Partial<Omit<Ausleihe, "save_id">>): void {
  const namen = Object.keys(werte) as Array<keyof typeof werte>;
  if (!namen.length) return;
  if (leseAusleihe(db, saveId)) {
    db.prepare(`UPDATE pc_ausleihen SET ${namen.map((n) => `${n} = @${n}`).join(", ")} WHERE save_id = @save_id`).run({ ...werte, save_id: saveId });
    return;
  }
  const alle = { ausleihe_id: "", status: "aktiv", ausgeliehen_am: new Date().toISOString(), ...werte, save_id: saveId };
  db.prepare(`INSERT INTO pc_ausleihen (${Object.keys(alle).join(", ")}) VALUES (${Object.keys(alle).map((n) => `@${n}`).join(", ")})`).run(alle);
}

/** Verliehene Spielstaende (nur auf dem Server): nicht loeschen, nicht wegraeumen. */
export function verlieheneSpielstaende(db: Database.Database): string[] {
  if (pcAbgleichRolle() !== "server") return [];
  return (db.prepare("SELECT save_id FROM pc_ausleihen WHERE status = 'aktiv'").all() as Array<{ save_id: string }>).map((r) => r.save_id);
}

const uhrzeit = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(iso)) : "noch nie";

export const PC_SPERRE_UEBERNOMMEN = "Auf der Website wurde weitergespielt. Hier am PC ist dieses Spiel jetzt gesperrt, damit nichts überschrieben wird.";

export const pcSperreVerliehen = (ausleihe: Pick<Ausleihe, "letzter_abgleich_am">) =>
  `Dieses Spiel läuft gerade auf dem PC (letzter Abgleich ${uhrzeit(ausleihe.letzter_abgleich_am)}). Zum Weiterspielen hier „Hier weiterspielen“ wählen.`;

export const PC_KEIN_NEUES_SPIEL =
  "Am PC kann noch kein Spielstand neu angelegt oder kopiert werden, er käme nicht auf die Website. Bitte dort anlegen und den PC neu starten.";

/** Am PC entsteht kein neuer Spielstand: abgeglichen wird nur der geholte, ein neuer ginge beim naechsten Holen unter. */
export function pruefeNeuesSpielErlaubt(): void {
  if (pcAbgleichRolle() === "pc") throw new Error(PC_KEIN_NEUES_SPIEL);
}

/** Wirft, wenn dieser Ort den Spielstand gerade nicht schreiben darf. Bei ausgeschaltetem Abgleich ohne jede Wirkung. */
export function pruefePcSperre(db: Database.Database, saveId: string): void {
  const rolle = pcAbgleichRolle();
  if (rolle === "aus") return;
  const ausleihe = leseAusleihe(db, saveId);
  if (!ausleihe) return;
  const grund =
    rolle === "server" && ausleihe.status === "aktiv" ? pcSperreVerliehen(ausleihe) : rolle === "pc" && ausleihe.status === "uebernommen" ? PC_SPERRE_UEBERNOMMEN : null;
  if (!grund) return;
  const fehler = new KoopSchreibkonfliktError({ saveId, geleseneVersion: 0, gespeicherteVersion: 0 });
  fehler.message = grund;
  throw Object.assign(fehler, { sperre: true });
}

/**
 * Nach dem Ende einer Ausleihe darf ein Fenster, das vorher geladen wurde, nicht mehr schreiben: es wuerde alles
 * ueberschreiben, was am PC gespielt wurde. Anders als der allgemeine Spielstand-Schutz gilt das immer als "abweisen".
 *
 * Auch eine HOEHERE Version als die gespeicherte ist alt: das Fenster stammt dann von einem Stand, den die andere Seite
 * ersetzt hat (der PC hatte ohne Netz mehr Zuege gemacht als die Website danach). Ueber diesen Weg steigt die Version
 * sonst nur, ein Schreiber kann also nie ehrlich voraus sein.
 */
export function pruefeStandNachAusleihe(
  db: Database.Database,
  saveId: string,
  geleseneVersion: number | null | undefined,
  gespeicherteVersion: number | null | undefined,
): void {
  // Auf beiden Seiten: am PC setzt das Herunterladen die Grenze, damit ein Fenster von vorher nichts zurueckschreibt.
  if (pcAbgleichRolle() === "aus" || !Number.isFinite(geleseneVersion)) return;
  const ausleihe = leseAusleihe(db, saveId);
  if (!ausleihe) return;
  const gelesen = geleseneVersion as number;
  const grenze = ausleihe.end_version;
  const voraus = Number.isFinite(gespeicherteVersion) && gelesen > (gespeicherteVersion as number);
  if (!voraus && (grenze == null || gelesen >= grenze)) return;
  throw new KoopSchreibkonfliktError({ saveId, geleseneVersion: gelesen, gespeicherteVersion: gespeicherteVersion ?? grenze ?? 0 });
}
