"use client";

import { useEffect, useState } from "react";

const btn = { padding: "7px 12px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit", fontWeight: 600, cursor: "pointer" } as const;

const datum = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

interface Status {
  vorhanden: boolean;
  seit: string | null;
  zuletztGenutzt: string | null;
}

/**
 * Agenten-Zugang: ein nur lesendes Token (GET unter /api), mit dem Claude-Sitzungen LEC-Daten lesen, ohne dass Chris sein Passwort weitergibt.
 * Das Token wird nur als Hash gespeichert und genau einmal angezeigt; hier erzeugen und widerrufen.
 */
export function AgentTokenCard() {
  const [status, setStatus] = useState<Status | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/agent-token")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Status | null) => d && setStatus(d))
      .catch(() => {});
  }, []);

  async function erzeugen() {
    if (status?.vorhanden && !window.confirm("Das bisherige Token hört sofort auf zu funktionieren. Neues Token erzeugen?")) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/agent-token", { method: "POST" });
      const d = (await r.json().catch(() => null)) as { token?: string; seit?: string } | null;
      if (!r.ok || !d?.token) throw new Error("erzeugen");
      setToken(d.token);
      setStatus({ vorhanden: true, seit: d.seit ?? null, zuletztGenutzt: null });
    } catch {
      setMsg("Das Token konnte nicht erzeugt werden.");
    } finally {
      setBusy(false);
    }
  }

  async function widerrufen() {
    if (!window.confirm("Agenten-Token widerrufen? Agenten können LEC dann nicht mehr lesen.")) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/agent-token", { method: "DELETE" });
      if (!r.ok) throw new Error("widerrufen");
      setToken(null);
      setStatus({ vorhanden: false, seit: null, zuletztGenutzt: null });
      setMsg("Token widerrufen.");
    } catch {
      setMsg("Das Token konnte nicht widerrufen werden.");
    } finally {
      setBusy(false);
    }
  }

  async function kopieren() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setMsg("Token kopiert.");
    } catch {
      setMsg("Kopieren nicht möglich: Token von Hand markieren und kopieren.");
    }
  }

  return (
    <div className="card" style={{ padding: "15px 16px 16px" }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>Agenten-Zugang (nur lesen)</div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 12, lineHeight: 1.5 }}>
        Ein eigenes Token für Claude-Sitzungen, damit du dein Passwort nicht mehr im Chat weitergeben musst. Es erlaubt nur Lesen
        (Abrufe unter /api, nie Ändern, Anmelden oder Schlüssel verwalten) und wird als Header „Authorization: Bearer …“ gesendet.
        Es wird nur als Hash gespeichert und genau einmal angezeigt; wer es kennt, kann alle Daten lesen, die du im Login siehst. Bei Verdacht sofort widerrufen.
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <div style={{ fontSize: 12, color: status?.vorhanden ? "var(--good)" : "var(--muted)" }}>
          {status === null
            ? ""
            : status.vorhanden
              ? `Eingerichtet${status.seit ? ` seit ${datum.format(new Date(status.seit))}` : ""}${status.zuletztGenutzt ? `, zuletzt genutzt ${datum.format(new Date(status.zuletztGenutzt))}` : ", noch nicht genutzt"}`
              : "Kein Token eingerichtet"}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <button type="button" style={btn} disabled={busy} onClick={() => void erzeugen()}>Neues Token erzeugen</button>
          {status?.vorhanden && (
            <button type="button" style={btn} disabled={busy} onClick={() => void widerrufen()}>Token widerrufen</button>
          )}
        </div>
        {token && (
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              Das Token wird nur jetzt angezeigt. Kopieren und als geheime Umgebungsvariable LEC_AGENT_TOKEN in der Claude-Umgebung eintragen, nicht in den Chat:
            </div>
            <input readOnly value={token} onFocus={(e) => e.currentTarget.select()} style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit", fontSize: 12 }} />
            <div><button type="button" style={btn} onClick={() => void kopieren()}>Token kopieren</button></div>
          </div>
        )}
        {msg && <div style={{ fontSize: 12, color: "var(--muted)" }}>{msg}</div>}
      </div>
    </div>
  );
}
