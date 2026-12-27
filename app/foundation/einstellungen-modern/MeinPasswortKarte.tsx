"use client";

/** Karte „Mein Passwort ändern“ (27.12., Chris), für jede angemeldete Person. Server: `app/api/auth/passwort/route.ts`. */
import { useEffect, useState, type FormEvent } from "react";

import { verbindeSocketNeu } from "@/lib/socket/client";

type Stand = { name: string; eigenesSeit: string | null };

const LEER = { altes: "", neues: "", wiederholung: "" };
const FELDER = [
  { id: "altes", label: "Altes Passwort", autoComplete: "current-password" },
  { id: "neues", label: "Neues Passwort", autoComplete: "new-password" },
  { id: "wiederholung", label: "Neues Passwort noch einmal", autoComplete: "new-password" },
] as const;

const zeit = (iso: string) => new Date(iso).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function MeinPasswortKarte() {
  const [stand, setStand] = useState<Stand | null | "ohne">(null);
  const [werte, setWerte] = useState(LEER);
  const [meldung, setMeldung] = useState<{ gut: boolean; text: string } | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  useEffect(() => {
    let aktiv = true;
    fetch("/api/auth/passwort", { cache: "no-store" })
      .then(async (antwort) => {
        if (!antwort.ok || !aktiv) return;
        const daten = (await antwort.json()) as Stand & { sichtbar?: boolean };
        setStand(daten.sichtbar ? daten : "ohne");
      })
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, []);

  if (!stand) return null;
  if (stand === "ohne") return <p className="ein-hinw">Hier gibt es gerade keine Anmeldung, also auch kein Passwort zu ändern.</p>;

  async function speichere(event: FormEvent) {
    event.preventDefault();
    setMeldung(null);
    setLaeuft(true);
    try {
      const antwort = await fetch("/api/auth/passwort", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(werte) });
      const daten = (await antwort.json().catch(() => ({}))) as { ok?: boolean; error?: string; eigenesSeit?: string; pcOffen?: boolean };
      if (!antwort.ok || !daten.ok) {
        setMeldung({ gut: false, text: daten.error ?? "Das ging nicht." });
        return;
      }
      setStand((alt) => (alt && alt !== "ohne" ? { ...alt, eigenesSeit: daten.eigenesSeit ?? null } : alt));
      setWerte(LEER);
      verbindeSocketNeu();
      const rest = daten.pcOffen ? "Das PC-Spiel ließ sich nicht abmelden." : "Andere Geräte sind abgemeldet.";
      setMeldung({ gut: true, text: `Gespeichert. Ab jetzt gilt nur das neue Passwort. ${rest}` });
    } catch {
      setMeldung({ gut: false, text: "Der Server ist nicht erreichbar." });
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <section className="ein-pan" aria-label="Mein Passwort ändern" data-testid="mein-passwort">
      <div className="ein-pk">
        <h2>Mein Passwort ändern</h2>
        <span className="sp" />
        <span className="ein-mk p">{stand.name}</span>
      </div>
      <form className="ein-pb" onSubmit={(event) => void speichere(event)}>
        <p className="ein-txt">
          {stand.eigenesSeit ? `Zuletzt geändert ${zeit(stand.eigenesSeit)}. ` : ""}Mindestens 8 Zeichen. Danach gilt das alte nicht mehr, und deine anderen Anmeldungen enden.
        </p>
        <input type="text" autoComplete="username" value={stand.name} readOnly hidden />
        {FELDER.map((feld) => (
          <label key={feld.id} className="ein-rg" style={{ gridTemplateColumns: "minmax(0, 1fr) 22em" }}>
            <span>
              <b>{feld.label}</b>
            </span>
            <input
              className="ein-feld"
              type="password"
              name={feld.id}
              autoComplete={feld.autoComplete}
              required
              value={werte[feld.id]}
              onChange={(event) => setWerte((alt) => ({ ...alt, [feld.id]: event.target.value }))}
            />
          </label>
        ))}
        {meldung ? (
          <p className="ein-hinw" role="alert">
            {meldung.text}
          </p>
        ) : null}
        <div>
          <button type="submit" className="ein-kn gold" disabled={laeuft}>
            Passwort ändern
          </button>
        </div>
      </form>
    </section>
  );
}
