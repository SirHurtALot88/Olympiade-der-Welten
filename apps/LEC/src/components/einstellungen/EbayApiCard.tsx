"use client";

import { useCallback, useEffect, useState } from "react";
import type { EbayStatus } from "@/lib/ebay/credentials";
import type { AdsSyncState } from "@/lib/ebay/adsSync";
import type { T1Result } from "@/lib/ebay/t1";
import type { EbayTestDef, TestStatusMap, TestState } from "@/lib/ebay/testplan";

interface ApiState {
  secretConfigured: boolean;
  status: EbayStatus;
  callbackUrl: string | null;
  t1: T1Result | null;
  tests: EbayTestDef[];
  testStatus: TestStatusMap;
  adsSync?: AdsSyncState;
}

const fmtDate = (iso: string) => new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));
const fmtTime = (iso: string) =>
  new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

const STATE_LABEL: Record<TestState, string> = { offen: "offen", bestanden: "bestanden", abgebrochen: "abgebrochen" };

/** eBay-Schnittstelle (src/lib/ebay/): Schlüssel, Anmeldung, Test T1 und die Testliste T1 bis T10. */
export function EbayApiCard() {
  const [data, setData] = useState<ApiState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [form, setForm] = useState({ appId: "", certId: "", ruName: "" });
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/ebay/status", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = (await res.json()) as ApiState;
      setData(d);
      setNotes(Object.fromEntries(Object.entries(d.testStatus).map(([id, e]) => [id, e.note])));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Stand nicht abrufbar.");
    }
  }, []);

  useEffect(() => {
    void load();
    // Rückmeldung nach der Anmeldung bei eBay (Adresse ?ebay=… bzw. ?ebay_ok=…).
    const q = new URLSearchParams(window.location.search);
    const bad = q.get("ebay");
    const good = q.get("ebay_ok");
    if (bad || good) setNotice({ text: (bad ?? good)!, ok: !!good });
  }, [load]);

  async function saveKeys(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/ebay/credentials", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? `HTTP ${res.status}`);
      setForm({ appId: "", certId: "", ruName: "" });
      setEditing(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Speichern fehlgeschlagen.");
    } finally {
      setSaving(false);
    }
  }

  async function removeKeys() {
    if (!window.confirm("eBay-Zugang aus LEC entfernen? Die Schlüssel und die Anmeldung werden gelöscht.")) return;
    await fetch("/api/ebay/credentials", { method: "DELETE" });
    await load();
  }

  async function runT1() {
    setTesting(true);
    setError(null);
    try {
      const res = await fetch("/api/ebay/test", { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? `HTTP ${res.status}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "T1 fehlgeschlagen.");
    } finally {
      setTesting(false);
    }
  }

  async function runAdsSync() {
    setSyncing(true);
    setError(null);
    try {
      const res = await fetch("/api/ebay/ads-sync", { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? `HTTP ${res.status}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Abruf fehlgeschlagen.");
      await load();
    } finally {
      setSyncing(false);
    }
  }

  async function setTest(id: string, state: TestState) {
    setError(null);
    try {
      const res = await fetch("/api/ebay/tests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, state, note: notes[id] ?? "" }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? `HTTP ${res.status}`);
      setData((d) => (d ? { ...d, testStatus: body.testStatus } : d));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Speichern fehlgeschlagen.");
    }
  }

  const st = data?.status;
  const hasKeys = !!st && st.state !== "nicht_eingerichtet";
  const showForm = data !== null && (!hasKeys || editing);
  const input = { width: "100%", padding: "8px 10px", marginTop: 4, borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit" } as const;
  const statusText =
    st?.state === "verbunden"
      ? `Verbunden${st.refreshExpiresAt ? ` bis ${fmtDate(st.refreshExpiresAt)}` : ""}`
      : st?.state === "abgelaufen"
        ? "Anmeldung abgelaufen, bitte neu verbinden"
        : st?.state === "schluessel_da"
          ? "Schlüssel gespeichert, noch nicht mit eBay verbunden"
          : "Nicht eingerichtet";
  const t1 = data?.t1;

  return (
    <div className="card" style={{ padding: "15px 16px 16px" }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>eBay-Schnittstelle</div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10, lineHeight: 1.5 }}>
        Vorbereitung für die direkte Anbindung an eBay. Zunächst nur lesen; LEC ändert bei eBay nichts, außer dass die Anmeldung ein Token holt.
      </div>

      {notice && (
        <div className={notice.ok ? "up" : "down"} style={{ fontSize: 12, marginBottom: 10 }}>
          {notice.text}
        </div>
      )}
      {error && (
        <div className="down" style={{ fontSize: 12, marginBottom: 10 }}>
          {error}
        </div>
      )}
      {data && !data.secretConfigured && (
        <div className="down" style={{ fontSize: 12, marginBottom: 10 }}>
          LEC_AUTH_SECRET fehlt auf dem Server: ohne ihn lassen sich die Schlüssel nicht verschlüsselt speichern.
        </div>
      )}

      {data && (
        <div style={{ fontSize: 12.5, marginBottom: 10 }}>
          Status:{" "}
          <b className={st?.state === "verbunden" ? "up" : st?.state === "abgelaufen" ? "down" : undefined}>{statusText}</b>
          {hasKeys && st && (
            <div style={{ color: "var(--muted)", fontSize: 12, marginTop: 4 }}>
              App-ID …{st.appId.last4} · Cert-ID …{st.certId.last4} · RuName …{st.ruName.last4}
            </div>
          )}
        </div>
      )}

      {showForm && (
        <form onSubmit={saveKeys} autoComplete="off" style={{ display: "grid", gap: 10, marginBottom: 12, fontSize: 12 }}>
          <details style={{ color: "var(--muted)", lineHeight: 1.5 }}>
            <summary style={{ cursor: "pointer" }}>Einrichtung in kurzen Schritten</summary>
            <ol style={{ margin: "6px 0 0 18px", padding: 0 }}>
              <li>Im eBay-Entwicklerkonto (developer.ebay.com) unter „Application Keys“ die Produktions-Schlüssel anlegen (nicht Sandbox).</li>
              <li>
                Dort bei „User Tokens“ einen RuName anlegen. Als „Auth accepted URL“ eintragen:{" "}
                <b style={{ color: "inherit" }}>{data?.callbackUrl ?? "https://<deine-adresse>/api/ebay/callback"}</b>
              </li>
              <li>App-ID (Client ID), Cert-ID (Client Secret) und den RuName hier eintragen und speichern.</li>
              <li>Danach „Mit eBay verbinden“ drücken, bei eBay anmelden und zustimmen. LEC erneuert das Token selbst.</li>
            </ol>
          </details>
          <label>
            App-ID (Client ID)
            <input style={input} type="text" required autoComplete="off" value={form.appId} onChange={(e) => setForm({ ...form, appId: e.target.value })} />
          </label>
          <label>
            Cert-ID (Client Secret)
            <input style={input} type="password" required autoComplete="new-password" value={form.certId} onChange={(e) => setForm({ ...form, certId: e.target.value })} />
          </label>
          <label>
            RuName
            <input style={input} type="text" required autoComplete="off" value={form.ruName} onChange={(e) => setForm({ ...form, ruName: e.target.value })} />
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" className="chip" disabled={saving}>
              {saving ? "Speichert…" : "Speichern"}
            </button>
            {editing && (
              <button type="button" className="chip" onClick={() => setEditing(false)}>
                Abbrechen
              </button>
            )}
          </div>
        </form>
      )}

      {hasKeys && !showForm && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          <a className="chip" href="/api/ebay/connect">
            {st?.state === "verbunden" ? "Neu mit eBay verbinden" : "Mit eBay verbinden"}
          </a>
          <button type="button" className="chip" onClick={runT1} disabled={testing || st?.state !== "verbunden"}>
            {testing ? "Prüft…" : "T1 testen"}
          </button>
          <button type="button" className="chip" onClick={runAdsSync} disabled={syncing || st?.state !== "verbunden"} title="Anzeigenzahlen der letzten 14 Tage von eBay holen (dauert oft eine Minute)">
            {syncing ? "Ruft ab…" : "Anzeigenzahlen jetzt abrufen"}
          </button>
          <button type="button" className="chip" onClick={() => setEditing(true)}>
            Schlüssel ändern
          </button>
          <button type="button" className="chip" onClick={removeKeys}>
            Zugang entfernen
          </button>
        </div>
      )}

      {st?.state === "verbunden" && data?.adsSync && (
        <div style={{ fontSize: 12.5, marginBottom: 12, lineHeight: 1.6 }}>
          <b>Anzeigenzahlen</b> (automatisch alle 14 Tage):{" "}
          {data.adsSync.lastError ? (
            <span className="down">letzter Abruf fehlgeschlagen: {data.adsSync.lastError}</span>
          ) : data.adsSync.lastOkAt ? (
            <span className="up">zuletzt abgerufen am {fmtTime(data.adsSync.lastOkAt)}</span>
          ) : (
            <span style={{ color: "var(--muted)" }}>noch kein Abruf</span>
          )}
        </div>
      )}

      {t1 && (
        <div style={{ fontSize: 12.5, marginBottom: 12, lineHeight: 1.6 }}>
          <b>T1 vom {fmtTime(t1.at)}</b> {t1.allMatch ? <span className="up">alles deckungsgleich</span> : <span className="down">Abweichungen</span>}
          <div>Aktive Angebote bei eBay: {t1.ebayActive.toLocaleString("de-DE")}, davon in LEC zugeordnet: {t1.matched.toLocaleString("de-DE")}</div>
          <div>In LEC ohne eBay-Angebot: {t1.lecWithoutEbay.toLocaleString("de-DE")} · Bei eBay ohne LEC-Artikel: {t1.ebayWithoutLec.toLocaleString("de-DE")}</div>
          <div>Beobachter insgesamt: {t1.watchersTotal.toLocaleString("de-DE")}</div>
          {(t1.samples.lecWithoutEbay.length > 0 || t1.samples.ebayWithoutLec.length > 0) && (
            <details style={{ color: "var(--muted)", fontSize: 12 }}>
              <summary style={{ cursor: "pointer" }}>Beispiele für Abweichungen</summary>
              {t1.samples.lecWithoutEbay.map((s) => (
                <div key={`l${s.itemId}`}>
                  Nur LEC: {s.itemId} {s.name}
                </div>
              ))}
              {t1.samples.ebayWithoutLec.map((s) => (
                <div key={`e${s.itemId}`}>
                  Nur eBay: {s.itemId} {s.title}
                </div>
              ))}
            </details>
          )}
        </div>
      )}

      {data && (
        <>
          <div style={{ fontSize: 12.5, fontWeight: 700, margin: "6px 0 8px" }}>Testliste</div>
          <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 8, lineHeight: 1.5 }}>
            Der Reihe nach, jeder Test mit Abbruchkriterium. Schreibende Tests (T6 bis T10) erst nach zwei Wochen Lesen ohne Abweichung. Status von Hand setzen.
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", fontSize: 12 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>Test</th>
                  <th style={{ textAlign: "left" }}>Erfolg, wenn …</th>
                  <th style={{ textAlign: "left" }}>Abbruch, wenn …</th>
                  <th style={{ textAlign: "left" }}>Status</th>
                  <th style={{ textAlign: "left" }}>Notiz</th>
                </tr>
              </thead>
              <tbody>
                {data.tests.map((t) => {
                  const e = data.testStatus[t.id];
                  return (
                    <tr key={t.id}>
                      <td>
                        <b>{t.id}</b> {t.name}
                        {t.writes && <span style={{ color: "var(--muted)" }}> (schreibt)</span>}
                      </td>
                      <td>{t.success}</td>
                      <td>{t.abort}</td>
                      <td>
                        <select
                          value={e.state}
                          onChange={(ev) => void setTest(t.id, ev.target.value as TestState)}
                          style={{ ...input, marginTop: 0, padding: "4px 6px" }}
                          aria-label={`Status ${t.id}`}
                        >
                          {(Object.keys(STATE_LABEL) as TestState[]).map((s) => (
                            <option key={s} value={s}>
                              {STATE_LABEL[s]}
                            </option>
                          ))}
                        </select>
                        {e.at && <div style={{ color: "var(--muted)" }}>{fmtTime(e.at)}</div>}
                      </td>
                      <td>
                        <input
                          style={{ ...input, marginTop: 0, padding: "4px 6px" }}
                          value={notes[t.id] ?? ""}
                          maxLength={500}
                          onChange={(ev) => setNotes({ ...notes, [t.id]: ev.target.value })}
                          onBlur={() => {
                            if ((notes[t.id] ?? "") !== e.note) void setTest(t.id, e.state);
                          }}
                          aria-label={`Notiz ${t.id}`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
