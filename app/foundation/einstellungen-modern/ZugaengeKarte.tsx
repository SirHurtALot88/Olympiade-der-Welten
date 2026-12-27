"use client";

/**
 * Karte „Anmeldung der Mitspieler“ (27.12., Chris): je Person die erste Anmeldung mit einem selbst gewählten Startpasswort
 * öffnen oder schließen. Nur für Chris sichtbar. Server: `app/api/auth/erste-anmeldung/route.ts`.
 */
import { useEffect, useState } from "react";

type Konto = {
  konto: string;
  name: string;
  eigenes: boolean;
  offenBis: string | null;
  festgelegtAm: string | null;
  benutztAm: string | null;
  fehlstoppAm: string | null;
  gestoert: boolean;
};

const zeit = (iso: string) => new Date(iso).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function standText(k: Konto): string {
  if (k.gestoert) return "Zugangsdatei beschädigt";
  return [
    k.festgelegtAm ? `eigenes Passwort seit ${zeit(k.festgelegtAm)}` : "noch kein eigenes Passwort",
    k.offenBis ? `offen bis ${zeit(k.offenBis)}` : null,
    k.benutztAm ? `Startpasswort benutzt ${zeit(k.benutztAm)}` : null,
    k.fehlstoppAm ? `nach Fehlversuchen geschlossen ${zeit(k.fehlstoppAm)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function ZugaengeKarte() {
  const [konten, setKonten] = useState<Konto[]>([]);
  const [eingaben, setEingaben] = useState<Record<string, string>>({});
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    fetch("/api/auth/erste-anmeldung", { cache: "no-store" })
      .then(async (antwort) => {
        if (!antwort.ok || !aktiv) return;
        const daten = (await antwort.json()) as { sichtbar?: boolean; konten: Konto[] };
        if (daten.sichtbar) setKonten(daten.konten);
      })
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, []);

  if (konten.length === 0) return null;

  async function sende(url: string, init: RequestInit) {
    setFehler(null);
    const antwort = await fetch(url, init);
    const daten = (await antwort.json().catch(() => ({}))) as { konten?: Konto[]; message?: string };
    if (!antwort.ok || !daten.konten) {
      setFehler(daten.message ?? "Das ging nicht.");
      return false;
    }
    setKonten(daten.konten);
    return true;
  }

  async function oeffne(konto: string) {
    const body = JSON.stringify({ konto, startpasswort: eingaben[konto] ?? "" });
    if (await sende("/api/auth/erste-anmeldung", { method: "POST", headers: { "Content-Type": "application/json" }, body })) {
      setEingaben((alt) => ({ ...alt, [konto]: "" }));
    }
  }

  return (
    <section className="ein-pan" aria-label="Anmeldung der Mitspieler" data-testid="zugaenge">
      <div className="ein-pk">
        <h2>Anmeldung der Mitspieler</h2>
      </div>
      <div className="ein-pb">
        <p className="ein-txt" title="Nimm ein neues Startpasswort, kein früher benutztes. Das Fenster schließt nach 24 Stunden oder wenn das eigene Passwort gesetzt ist.">
          Ohne eigenes Passwort kommt die Person nicht hinein. Öffne, sag ihr das Startpasswort, dann legt sie ihres fest.
        </p>
        {konten.map((k) => (
          <div key={k.konto} className="ein-rg" style={{ gridTemplateColumns: "minmax(0, 1fr) 11em 15em" }} data-testid={`zugang-${k.konto}`}>
            <span>
              <b>{k.name}</b>
              <small>{standText(k)}</small>
            </span>
            {k.offenBis ? (
              <>
                <span />
                <button type="button" className="ein-kn rot" onClick={() => void sende(`/api/auth/erste-anmeldung?konto=${encodeURIComponent(k.konto)}`, { method: "DELETE" })}>
                  Schließen
                </button>
              </>
            ) : (
              <>
                <input
                  className="ein-feld"
                  type="text"
                  autoComplete="off"
                  placeholder="Startpasswort"
                  aria-label={`Startpasswort für ${k.name}`}
                  value={eingaben[k.konto] ?? ""}
                  onChange={(event) => setEingaben((alt) => ({ ...alt, [k.konto]: event.target.value }))}
                />
                <button type="button" className="ein-kn gold" disabled={k.gestoert} onClick={() => void oeffne(k.konto)}>
                  {k.eigenes ? "Neue Anmeldung öffnen" : "Erste Anmeldung öffnen"}
                </button>
              </>
            )}
          </div>
        ))}
        {fehler ? <p className="ein-hinw" role="alert">{fehler}</p> : null}
      </div>
    </section>
  );
}
