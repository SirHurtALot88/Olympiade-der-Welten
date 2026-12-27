"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { LobbyCard } from "@/components/LobbyCard";
import { einladungsZiel } from "@/lib/auth/einladungs-ziel";

// Bewusst nicht aus lib/auth/config.ts importiert: das Modul zieht `node:crypto` und gehoert nicht
// ins Client-Bundle. Die Liste muss zu `AUTH_USERNAMES` passen (tests/auth-ramona-login.test.ts).
type AuthUsername = "chris" | "franky" | "ramona";

const USER_OPTIONS: Array<{ username: AuthUsername; label: string }> = [
  { username: "chris", label: "Chris" },
  { username: "franky", label: "Franky" },
  { username: "ramona", label: "Ramona" },
];

export default function LoginFormClient({ eigenePasswoerter = false }: { eigenePasswoerter?: boolean }) {
  const router = useRouter();
  const [username, setUsername] = useState<AuthUsername>("chris");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  // Nach der Anmeldung mit dem Startpasswort geht es erst weiter, wenn das eigene Passwort steht (lib/auth/zugaenge.ts).
  const [festlegen, setFestlegen] = useState(false);
  const [neu, setNeu] = useState("");
  const [nochmal, setNochmal] = useState("");
  const [email, setEmail] = useState("");

  function weiter() {
    // Wer über einen Einladungslink kam, landet nach der Anmeldung im Raum statt auf der Startseite.
    router.push(einladungsZiel(new URLSearchParams(window.location.search).get("weiter")) ?? "/");
    router.refresh();
  }

  async function handleFestlegen(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (neu !== nochmal) {
      setError("Die beiden Passwörter sind nicht gleich.");
      return;
    }
    setIsBusy(true);
    try {
      const response = await fetch("/api/auth/festlegen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: neu, email }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string; neuAnmelden?: boolean } | null;
        setError(payload?.error ?? "Speichern fehlgeschlagen. Bitte erneut versuchen.");
        if (payload?.neuAnmelden) {
          setFestlegen(false);
          setPassword("");
        }
        setIsBusy(false);
        return;
      }
      weiter();
    } catch {
      setError("Speichern fehlgeschlagen. Bitte erneut versuchen.");
      setIsBusy(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? "Falscher Benutzer oder falsches Passwort.");
        setIsBusy(false);
        return;
      }

      const payload = (await response.json().catch(() => null)) as { passwortFestlegen?: boolean } | null;
      if (payload?.passwortFestlegen) {
        setFestlegen(true);
        setIsBusy(false);
        return;
      }
      weiter();
    } catch {
      setError("Anmeldung fehlgeschlagen. Bitte erneut versuchen.");
      setIsBusy(false);
    }
  }

  return (
    <main className="app-shell oly-login-shell">
      <header className="hero">
        <p className="eyebrow">Olympiade der Welten</p>
        <h1>Willkommen zurück</h1>
        <p>{festlegen ? "Einmal noch, dann geht es weiter." : "Wähle deinen Namen und gib dein Passwort ein, um weiterzuspielen."}</p>
      </header>

      {error ? <div className="error-banner">{error}</div> : null}

      <div className="oly-login-grid">
        {festlegen ? (
          <LobbyCard title="Eigenes Passwort festlegen">
            <form className="form-stack" onSubmit={handleFestlegen} data-testid="passwort-festlegen">
              <label className="filter-field">
                <span>Neues Passwort (mindestens 8 Zeichen)</span>
                <input className="input" type="password" autoComplete="new-password" minLength={8} required value={neu} onChange={(event) => setNeu(event.target.value)} autoFocus />
              </label>
              <label className="filter-field">
                <span>Noch einmal</span>
                <input className="input" type="password" autoComplete="new-password" required value={nochmal} onChange={(event) => setNochmal(event.target.value)} />
              </label>
              <label className="filter-field">
                <span>Deine Mail-Adresse</span>
                <input className="input" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              <p>Die Adresse ist nur zum Wiederfinden deines Zugangs da. Die anderen sehen sie nicht.</p>
              <button className="primary-button" type="submit" disabled={isBusy}>
                {isBusy ? "Speichern ..." : "Speichern und weiter"}
              </button>
            </form>
          </LobbyCard>
        ) : (
        <LobbyCard title="Anmelden">
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="filter-field">
              <span>Wer bist du?</span>
              <div className="pill-toggle-group" role="radiogroup" aria-label="Benutzer">
                {USER_OPTIONS.map((option) => (
                  <button
                    key={option.username}
                    type="button"
                    role="radio"
                    aria-checked={username === option.username}
                    className={`pill-toggle${username === option.username ? " is-selected" : ""}`}
                    onClick={() => setUsername(option.username)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </label>
            <label className="filter-field">
              <span>Passwort</span>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoFocus
              />
            </label>
            <button className="primary-button" type="submit" disabled={isBusy}>
              {isBusy ? "Anmelden ..." : "Anmelden"}
            </button>
            {eigenePasswoerter && username !== "chris" ? <p>Passwort vergessen? Chris kann es zurücksetzen.</p> : null}
          </form>
        </LobbyCard>
        )}
      </div>
    </main>
  );
}
