export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Anzeige und Knoepfe zum PC-Abgleich (Website und lokales Spiel). Auf der Website gilt die normale Anmeldung. */
import { NextResponse } from "next/server";

import { AUTH_USERS, isAuthEnabled, type AuthUsername } from "@/lib/auth/config";
import { getSessionUser } from "@/lib/auth/session";
import { getDatabase } from "@/lib/persistence/sqlite";
import { leseAusleihe, type Ausleihe } from "@/lib/pc-abgleich/ausleihe";
import { sperreGeraeteVon } from "@/lib/pc-abgleich/geraete";
import { pcAbgleichRolle } from "@/lib/pc-abgleich/schalter";
import { AbgleichFehler, darfAusleihen, nebenstandGesehen, uebernehmen } from "@/lib/pc-abgleich/server-dienst";

async function werFragt(): Promise<AuthUsername | null> {
  if (!isAuthEnabled()) return "chris";
  const user = await getSessionUser();
  return user && user.username in AUTH_USERS ? (user.username as AuthUsername) : null;
}

/** Der gezeigte Spielstand: der aus der Adresse, sonst der zuletzt gewaehlte. */
function spielstandId(benutzer: AuthUsername, gewuenscht: string | null): string | null {
  if (gewuenscht && gewuenscht !== "active" && gewuenscht !== "current") return gewuenscht;
  const db = getDatabase();
  const zeiger = db.prepare("SELECT save_id FROM active_saves WHERE owner_id = ?").get(AUTH_USERS[benutzer].ownerId) as { save_id: string } | undefined;
  if (zeiger) return zeiger.save_id;
  const aktiv = db.prepare("SELECT save_id FROM saves WHERE status = 'active' ORDER BY updated_at DESC LIMIT 1").get() as { save_id: string } | undefined;
  return aktiv?.save_id ?? null;
}

const oeffentlich = (a: Ausleihe) => ({
  status: a.status,
  letzterAbgleich: a.letzter_abgleich_am,
  zuletztGesehen: a.zuletzt_gesehen_am,
  offen: a.offen === 1,
  hinweis: a.hinweis,
  netz: a.netz,
  /** Am PC: aendert sich, wenn der Stand neu geholt wurde (dann laedt das Fenster neu). */
  ausgeliehenAm: a.ausgeliehen_am,
});

export async function GET(request: Request) {
  const rolle = pcAbgleichRolle();
  if (rolle === "aus") return NextResponse.json({ rolle });
  const benutzer = await werFragt();
  if (!benutzer) return NextResponse.json({ rolle: "aus" });
  const db = getDatabase();
  const saveId = spielstandId(benutzer, new URL(request.url).searchParams.get("saveId"));
  if (!saveId) return NextResponse.json({ rolle });
  const ausleihe = leseAusleihe(db, saveId);
  if (rolle === "pc") {
    const irgendeine = db.prepare("SELECT 1 FROM pc_ausleihen").get();
    return NextResponse.json({ rolle, saveId, ausleihe: ausleihe ? oeffentlich(ausleihe) : null, nichtAbgeglichen: !ausleihe && Boolean(irgendeine) });
  }
  const spiel = db.prepare("SELECT created_by FROM saves WHERE save_id = ?").get(saveId) as { created_by: string } | undefined;
  if (!ausleihe || !spiel || !darfAusleihen(benutzer, spiel.created_by)) return NextResponse.json({ rolle, saveId, ausleihe: null });
  const nebenstand =
    ausleihe.nebenstand_save_id && !ausleihe.nebenstand_gesehen && db.prepare("SELECT 1 FROM saves WHERE save_id = ?").get(ausleihe.nebenstand_save_id)
      ? { saveId: ausleihe.nebenstand_save_id, name: ausleihe.nebenstand_name }
      : null;
  return NextResponse.json({ rolle, saveId, ausleihe: oeffentlich(ausleihe), nebenstand });
}

export async function POST(request: Request) {
  if (pcAbgleichRolle() !== "server") return NextResponse.json({ meldung: "Nicht verfügbar." }, { status: 404 });
  const benutzer = await werFragt();
  if (!benutzer) return NextResponse.json({ meldung: "Bitte anmelden." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { aktion?: unknown; saveId?: unknown };
  const saveId = typeof body.saveId === "string" ? body.saveId : "";
  try {
    if (body.aktion === "uebernehmen") uebernehmen(benutzer, saveId);
    else if (body.aktion === "nebenstand-gesehen") nebenstandGesehen(benutzer, saveId);
    else if (body.aktion === "geraete-sperren") sperreGeraeteVon(benutzer);
    else return NextResponse.json({ meldung: "Unbekannte Aktion." }, { status: 400 });
  } catch (fehler) {
    if (fehler instanceof AbgleichFehler) return NextResponse.json({ meldung: fehler.message }, { status: fehler.status });
    throw fehler;
  }
  return NextResponse.json({ ok: true });
}
