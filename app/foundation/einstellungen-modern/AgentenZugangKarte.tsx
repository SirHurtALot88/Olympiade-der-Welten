"use client";

/**
 * Karte „Agenten-Zugang (nur lesen)“ in den Einstellungen (16.12., Chris). Nur fuer Chris' Konto sichtbar (die Route meldet sonst sichtbar:false und die Karte
 * bleibt weg). Das neue Token wird genau einmal gezeigt; danach gibt es nur noch die Endung und „Sperren“. Server: `app/api/auth/agent-token/route.ts`.
 */
import { useEffect, useState } from "react";

type Eintrag = { id: string; label: string; ende: string; erstelltAm: string; gesperrtAm: string | null };

function datum(iso: string): string {
  try {
    return new Date(iso).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return iso;
  }
}

export function AgentenZugangKarte() {
  const [sichtbar, setSichtbar] = useState(false);
  const [tokens, setTokens] = useState<Eintrag[]>([]);
  const [label, setLabel] = useState("");
  const [neu, setNeu] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [kopiert, setKopiert] = useState(false);

  useEffect(() => {
    let aktiv = true;
    fetch("/api/auth/agent-token", { cache: "no-store" })
      .then(async (antwort) => {
        if (!antwort.ok || !aktiv) return;
        const daten = (await antwort.json()) as { sichtbar?: boolean; tokens: Eintrag[] };
        if (daten.sichtbar === false) return;
        setTokens(daten.tokens);
        setSichtbar(true);
      })
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, []);

  if (!sichtbar) return null;

  async function erzeuge() {
    setFehler(null);
    setKopiert(false);
    const antwort = await fetch("/api/auth/agent-token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ label }) });
    const daten = (await antwort.json().catch(() => ({}))) as { klartext?: string; tokens?: Eintrag[]; message?: string };
    if (!antwort.ok || !daten.klartext) return setFehler(daten.message ?? "Token konnte nicht erzeugt werden.");
    setNeu(daten.klartext);
    setTokens(daten.tokens ?? []);
    setLabel("");
  }

  async function sperre(id: string) {
    setFehler(null);
    const antwort = await fetch(`/api/auth/agent-token?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const daten = (await antwort.json().catch(() => ({}))) as { tokens?: Eintrag[]; message?: string };
    if (!antwort.ok) return setFehler(daten.message ?? "Token konnte nicht gesperrt werden.");
    setTokens(daten.tokens ?? []);
  }

  async function kopiere() {
    if (!neu) return;
    try {
      await navigator.clipboard.writeText(neu);
      setKopiert(true);
    } catch {
      setFehler("Kopieren ging nicht, bitte von Hand markieren.");
    }
  }

  return (
    <section className="ein-pan" aria-label="Agenten-Zugang" data-testid="agenten-zugang">
      <div className="ein-pk">
        <h2>Agenten-Zugang (nur lesen)</h2>
        <span className="sp" />
        <span className="ein-mk p">{tokens.filter((t) => !t.gesperrtAm).length} aktiv</span>
      </div>
      <div className="ein-pb">
        <p className="ein-txt">
          Mit einem Token dürfen Agenten die Live-Seite <b>ansehen</b> (Chris-Sicht), aber nichts ändern. Trage es als Secret ein: Host <b>olympiade.duckdns.org</b>, Header <b>Authorization</b>, Präfix <b>Bearer</b>.
        </p>
        <div className="ein-rg" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
          <input type="text" value={label} maxLength={60} placeholder="Name, z. B. Prüfer Cloud" aria-label="Name des Tokens" onChange={(e) => setLabel(e.target.value)} data-testid="agent-token-label" />
          <button type="button" onClick={() => void erzeuge()} data-testid="agent-token-neu">
            Neues Token erzeugen
          </button>
        </div>
        {neu ? (
          <div className="ein-meld g" role="status" data-testid="agent-token-klartext">
            <span>
              Jetzt kopieren, es wird nur dieses eine Mal gezeigt:
              <br />
              <code style={{ wordBreak: "break-all", userSelect: "all" }}>{neu}</code>
            </span>
            <button type="button" onClick={() => void kopiere()}>
              {kopiert ? "Kopiert" : "Kopieren"}
            </button>
            <button type="button" aria-label="Schließen" onClick={() => setNeu(null)}>
              ✕
            </button>
          </div>
        ) : null}
        {fehler ? <p className="ein-hinw" role="alert">{fehler}</p> : null}
        {tokens.map((t) => (
          <div key={t.id} className="ein-rg" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }} data-testid="agent-token-zeile">
            <span>
              <b>{t.label}</b>
              <small>
                …{t.ende} · erzeugt {datum(t.erstelltAm)}
                {t.gesperrtAm ? ` · gesperrt ${datum(t.gesperrtAm)}` : ""}
              </small>
            </span>
            {t.gesperrtAm ? <span className="wert">gesperrt</span> : <button type="button" onClick={() => void sperre(t.id)}>Sperren</button>}
          </div>
        ))}
      </div>
    </section>
  );
}
