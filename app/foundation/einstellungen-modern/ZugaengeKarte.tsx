"use client";

/**
 * Karte „Anmeldung der Mitspieler“ in den Einstellungen (27.12., Chris): Passwort von Franky oder Ramona zurücksetzen, wenn es
 * vergessen ist. Nur für Chris sichtbar. Mail-Adressen werden nie angezeigt. Server: `app/api/auth/zuruecksetzen/route.ts`.
 */
import { useEffect, useState } from "react";

type Konto = { konto: string; name: string; stand: "eigenes" | "start" | "gestoert" };

const STAND_TEXT: Record<Konto["stand"], string> = {
  eigenes: "eigenes Passwort festgelegt",
  start: "wartet auf die Anmeldung mit dem Startpasswort",
  gestoert: "Zugangsdatei beschädigt",
};

export function ZugaengeKarte() {
  const [konten, setKonten] = useState<Konto[]>([]);
  const [sicher, setSicher] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    fetch("/api/auth/zuruecksetzen", { cache: "no-store" })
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

  async function setzeZurueck(konto: string) {
    setFehler(null);
    setSicher(null);
    const antwort = await fetch("/api/auth/zuruecksetzen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ konto }) });
    const daten = (await antwort.json().catch(() => ({}))) as { konten?: Konto[]; message?: string };
    if (!antwort.ok || !daten.konten) return setFehler(daten.message ?? "Das Passwort konnte nicht zurückgesetzt werden.");
    setKonten(daten.konten);
  }

  return (
    <section className="ein-pan" aria-label="Anmeldung der Mitspieler" data-testid="zugaenge">
      <div className="ein-pk">
        <h2>Anmeldung der Mitspieler</h2>
      </div>
      <div className="ein-pb">
        <p className="ein-txt" title="Angemeldet wird dann mit dem Startpasswort, danach legt die Person ein neues fest. Klub und Spielstände bleiben.">
          Passwort vergessen? Zurücksetzen, dann gilt wieder das <b>Startpasswort</b>.
        </p>
        {konten.map((k) => (
          <div key={k.konto} className="ein-rg" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }} data-testid={`zugang-${k.konto}`}>
            <span>
              <b>{k.name}</b>
              <small>{STAND_TEXT[k.stand]}</small>
            </span>
            {k.stand !== "eigenes" ? null : sicher === k.konto ? (
              <button type="button" onClick={() => void setzeZurueck(k.konto)}>
                Wirklich zurücksetzen
              </button>
            ) : (
              <button type="button" onClick={() => setSicher(k.konto)}>
                Passwort zurücksetzen
              </button>
            )}
          </div>
        ))}
        {fehler ? <p className="ein-hinw" role="alert">{fehler}</p> : null}
      </div>
    </section>
  );
}
