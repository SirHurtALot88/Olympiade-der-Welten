import { NextResponse } from "next/server";

import { kartenZugriff } from "@/lib/kartenschmiede/besitzer";
import {
  KonfliktFehler,
  eintragStand,
  type Art,
  istGueltigeKartenId,
  ladeEintrag,
  ladeFaehigkeiten,
  listeGruppen,
  listeKarten,
  listeSpielstaende,
  listeSzenarien,
  loescheEintrag,
  speichereEintrag,
  speichereFaehigkeiten,
} from "@/lib/kartenschmiede/karten-store";

/** Gemeinsame Handler für /api/kartenschmiede/karten, /gruppen und /szenarien. */
type Kontext = { params: Promise<{ id: string }> };
const nichtEingeloggt = () => NextResponse.json({ ok: false, error: "nicht_eingeloggt" }, { status: 401 });
const nurSpielleitung = () => NextResponse.json({ ok: false, error: "nur_spielleitung" }, { status: 403 });
/** Was Mitspielende sehen dürfen: nur Helden. Gefährten sind Gegnerkarten, die die Spielleitung freischaltet (Chris, 13.12.). */
const fuerSpieler = (rolle: unknown) => rolle === "hero";

export function listenRoute(art: Art) {
  return async function GET() {
    const zugriff = await kartenZugriff();
    if (!zugriff) return nichtEingeloggt();
    if (zugriff.rolle === "spieler" && art !== "karten") return nurSpielleitung();
    const eintraege =
      art === "karten"
        ? listeKarten(zugriff.sammlung).filter(k => zugriff.rolle !== "spieler" || fuerSpieler(k.role))
        : art === "szenarien"
          ? listeSzenarien(zugriff.sammlung)
          : art === "spielstaende"
            ? listeSpielstaende(zugriff.sammlung)
            : listeGruppen(zugriff.sammlung);
    return NextResponse.json({ ok: true, [art]: eintraege });
  };
}

export function eintragRouten(art: Art) {
  async function vorpruefen(kontext: Kontext) {
    const zugriff = await kartenZugriff();
    if (!zugriff) return { fehler: nichtEingeloggt() };
    const { id } = await kontext.params;
    if (!istGueltigeKartenId(id)) return { fehler: NextResponse.json({ ok: false, error: "ungueltige_id" }, { status: 400 }) };
    return { sammlung: zugriff.sammlung, wer: zugriff.wer, id, rolle: zugriff.rolle };
  }
  return {
    async GET(_request: Request, kontext: Kontext) {
      const v = await vorpruefen(kontext);
      if ("fehler" in v) return v.fehler;
      if (v.rolle === "spieler" && art !== "karten") return nurSpielleitung();
      const inhalt = ladeEintrag(v.sammlung, art, v.id);
      // Gegnerkarten sehen für Mitspielende genauso aus wie nicht vorhanden
      if (!inhalt || (v.rolle === "spieler" && !fuerSpieler(inhalt.role))) return NextResponse.json({ ok: false, error: "nicht_gefunden" }, { status: 404 });
      return NextResponse.json({ ok: true, inhalt, karte: inhalt, updatedAt: eintragStand(v.sammlung, art, v.id) });
    },
    async PUT(request: Request, kontext: Kontext) {
      const v = await vorpruefen(kontext);
      if ("fehler" in v) return v.fehler;
      if (v.rolle === "spieler" && art !== "karten") return nurSpielleitung();
      try {
        const body = (await request.json()) as { inhalt?: unknown; karte?: unknown; vorschau?: unknown; basis?: unknown };
        if (v.rolle === "spieler") {
          // Mitspielende dürfen nur Helden anlegen oder ändern, nie eine vorhandene Gegnerkarte überschreiben
          const neu = (body.inhalt ?? body.karte) as { role?: unknown } | null;
          const alt = ladeEintrag(v.sammlung, art, v.id);
          if (!fuerSpieler(neu?.role) || (alt && !fuerSpieler(alt.role))) return nurSpielleitung();
        }
        const basis = typeof body.basis === "string" && body.basis ? body.basis : null;
        const updatedAt = speichereEintrag(v.sammlung, art, v.id, body.inhalt ?? body.karte, body.vorschau, v.wer, basis);
        return NextResponse.json({ ok: true, updatedAt });
      } catch (error) {
        if (error instanceof KonfliktFehler) return NextResponse.json({ ok: false, error: "konflikt", von: error.von, um: error.um }, { status: 409 });
        const meldung = error instanceof Error ? error.message : "speichern_fehlgeschlagen";
        const status = meldung === "zu_gross" ? 413 : meldung === "inhalt_fehlt" ? 400 : 500;
        return NextResponse.json({ ok: false, error: meldung }, { status });
      }
    },
    async DELETE(_request: Request, kontext: Kontext) {
      const v = await vorpruefen(kontext);
      if ("fehler" in v) return v.fehler;
      if (v.rolle === "spieler") {
        if (art !== "karten") return nurSpielleitung();
        const alt = ladeEintrag(v.sammlung, art, v.id);
        if (alt && !fuerSpieler(alt.role)) return nurSpielleitung();
      }
      return NextResponse.json({ ok: true, geloescht: loescheEintrag(v.sammlung, art, v.id) });
    },
  };
}

export const faehigkeitenRouten = {
  async GET() {
    const zugriff = await kartenZugriff();
    if (!zugriff) return nichtEingeloggt();
    return NextResponse.json({ ok: true, faehigkeiten: ladeFaehigkeiten(zugriff.sammlung) });
  },
  async PUT(request: Request) {
    const zugriff = await kartenZugriff();
    if (!zugriff) return nichtEingeloggt();
    try {
      const body = (await request.json()) as { faehigkeiten?: unknown };
      return NextResponse.json({ ok: true, faehigkeiten: speichereFaehigkeiten(zugriff.sammlung, body.faehigkeiten) });
    } catch (error) {
      return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "speichern_fehlgeschlagen" }, { status: 400 });
    }
  },
};
