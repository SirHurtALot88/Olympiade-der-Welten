"use client";

import { useEffect, useState, type ReactNode } from "react";

/** „Aus Text einfügen“ (Reserve für Chris) und der Schlüssel für den Charakter-Thread. */

function Dialog({ titel, onZu, children }: { titel: string; onZu: () => void; children: ReactNode }) {
  useEffect(() => {
    const taste = (e: KeyboardEvent) => e.key === "Escape" && onZu();
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [onZu]);
  return (
    <div className="ww-dialog" role="dialog" aria-modal="true" aria-label={titel}>
      <div className="ww-dialogkasten ww-direkt">
        <h2>{titel}</h2>
        {children}
      </div>
    </div>
  );
}

export function TextEinfuegen({ onFertig, onZu }: { onFertig: (id: string, meldung: string) => void; onZu: () => void }) {
  const [text, setText] = useState("");
  const [fehler, setFehler] = useState<string[]>([]);
  const [laedt, setLaedt] = useState(false);

  const anlegen = async () => {
    setLaedt(true);
    setFehler([]);
    try {
      const res = await fetch("/api/werkstatt/eigene/einfuegen", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: string; name?: string; neu?: boolean; behalten?: string[]; fehler?: string[]; message?: string };
      if (!json.ok || !json.id) return setFehler(json.fehler ?? [json.message ?? "Nicht gespeichert"]);
      onFertig(json.id, `${json.name || "Die Figur"} ${json.neu ? "liegt in der Werkstatt" : "ist ergänzt"}.${json.behalten?.length ? " Deine verstellten Werte sind geblieben." : ""}`);
    } catch {
      setFehler(["Nicht gespeichert, keine Verbindung."]);
    } finally {
      setLaedt(false);
    }
  };

  return (
    <Dialog titel="Figur aus Text einfügen" onZu={onZu}>
      <p>Den Datenblock aus dem Chat hier hineinkopieren, von der ersten bis zur letzten geschweiften Klammer.</p>
      <textarea aria-label="Daten der Figur" value={text} autoFocus spellCheck={false} onChange={(e) => setText(e.target.value)} />
      {fehler.length ? <div className="ww-warn" role="alert">{fehler.join(" · ")}</div> : null}
      <div className="ww-direktfuss">
        <button type="button" onClick={onZu}>Abbrechen</button>
        <button type="button" className="ww-ja" disabled={laedt || !text.trim()} onClick={() => void anlegen()}>In die Werkstatt legen</button>
      </div>
    </Dialog>
  );
}

export function SchluesselDialog({ onZu }: { onZu: () => void }) {
  const [stand, setStand] = useState<{ aktiv: boolean; erstelltAm: string | null } | null>(null);
  const [klartext, setKlartext] = useState("");
  const [kopiert, setKopiert] = useState(false);

  const ruf = async (method: "GET" | "POST" | "DELETE") => {
    const res = await fetch("/api/werkstatt/schluessel", { method, cache: "no-store" });
    const json = (await res.json()) as { ok: boolean; aktiv: boolean; erstelltAm: string | null; klartext?: string };
    if (!json.ok) return;
    setStand(json);
    setKlartext(json.klartext ?? "");
    setKopiert(false);
  };
  useEffect(() => {
    void ruf("GET");
  }, []);

  return (
    <Dialog titel="Schlüssel für den Charakter-Thread" onZu={onZu}>
      <p>Damit legt Claude neue Figuren selbst in die Werkstatt. Der Schlüssel kann sonst nichts: nicht freischalten, nicht löschen, keine Spielstände.</p>
      {klartext ? (
        <>
          <p>Nur jetzt sichtbar. Als Netzwerk-Secret in der Cloud-Umgebung eintragen: Host <b>olympiade.duckdns.org</b>, Header <b>X-Werkstatt-Schluessel</b>.</p>
          <code className="ww-schluessel">{klartext}</code>
          <button type="button" onClick={() => void navigator.clipboard.writeText(klartext).then(() => setKopiert(true))}>{kopiert ? "Kopiert" : "Schlüssel kopieren"}</button>
        </>
      ) : (
        <p>{!stand ? "…" : stand.aktiv ? `Ein Schlüssel ist aktiv seit ${new Date(stand.erstelltAm!).toLocaleDateString("de-DE")}.` : "Noch kein Schlüssel: der direkte Weg ist aus."}</p>
      )}
      <div className="ww-direktfuss">
        {stand?.aktiv ? <button type="button" className="ww-weg" onClick={() => void ruf("DELETE")}>Abschalten</button> : null}
        <button type="button" onClick={() => void ruf("POST")}>{stand?.aktiv ? "Neu erzeugen" : "Schlüssel erzeugen"}</button>
        <button type="button" className="ww-ja" onClick={onZu}>Schließen</button>
      </div>
    </Dialog>
  );
}
