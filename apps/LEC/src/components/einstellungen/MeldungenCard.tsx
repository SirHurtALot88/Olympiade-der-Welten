"use client";

import { useEffect, useState } from "react";

const btn = { padding: "7px 12px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit", fontWeight: 600, cursor: "pointer" } as const;

function urlBase64ToUint8Array(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

type Support = "unknown" | "yes" | "no";

/**
 * Meldungen zu neuen Bestellungen: Billbee-Webhook einrichten (Bestellung kommt sofort statt alle paar Minuten) und dieses Handy
 * fuer Meldungen anmelden (Web-Push, Android). Der Tipp auf die Meldung oeffnet die Bestellung.
 */
export function MeldungenCard() {
  const [hook, setHook] = useState<{ registered: boolean; registeredAt: string | null } | null>(null);
  const [support, setSupport] = useState<Support>("unknown");
  const [subscribed, setSubscribed] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/billbee/webhook-setup")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setHook({ registered: !!d.registered, registeredAt: d.registeredAt ?? null }))
      .catch(() => {});
    const ok = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    setSupport(ok ? "yes" : "no");
    if (ok) {
      setPermission(Notification.permission);
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => reg?.pushManager.getSubscription())
        .then((sub) => setSubscribed(!!sub))
        .catch(() => {});
    }
  }, []);

  async function setupHook() {
    setBusy("hook");
    setMsg(null);
    try {
      const r = await fetch("/api/billbee/webhook-setup", { method: "POST" });
      const d = await r.json().catch(() => null);
      if (!r.ok) setMsg(d?.message ?? "Der Webhook konnte nicht eingerichtet werden.");
      else {
        setHook({ registered: true, registeredAt: new Date().toISOString() });
        setMsg("Webhook bei Billbee eingerichtet.");
      }
    } catch {
      setMsg("Der Webhook konnte nicht eingerichtet werden.");
    } finally {
      setBusy(null);
    }
  }

  async function enablePush() {
    setBusy("push");
    setMsg(null);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") {
        setMsg("Meldungen sind im Browser blockiert. In den Website-Einstellungen von Chrome erlauben.");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const key = (await (await fetch("/api/push/key")).json()) as { publicKey: string };
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key.publicKey) }));
      const r = await fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      if (!r.ok) throw new Error("subscribe");
      setSubscribed(true);
      setMsg("Meldungen sind auf diesem Handy aktiv.");
    } catch {
      setMsg("Die Anmeldung für Meldungen hat nicht geklappt.");
    } finally {
      setBusy(null);
    }
  }

  async function disablePush() {
    setBusy("push");
    setMsg(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setMsg("Meldungen auf diesem Handy sind aus.");
    } finally {
      setBusy(null);
    }
  }

  async function sendTest() {
    setBusy("test");
    setMsg(null);
    try {
      const r = await fetch("/api/push/test", { method: "POST" });
      const d = (await r.json().catch(() => null)) as { sent?: number } | null;
      setMsg(d && d.sent ? "Testmeldung geschickt." : "Kein Handy angemeldet.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card" style={{ padding: "15px 16px 16px" }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>Meldungen: neue Bestellungen aufs Handy</div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 12, lineHeight: 1.5 }}>
        Billbee meldet eine neue Bestellung per Webhook, LEC holt nur diese Bestellung und schickt eine Meldung mit Gewinn und Sternen. Der Tipp öffnet die Bestellung.
        Als Sicherheitsnetz prüft LEC zusätzlich alle 10 Minuten. Am besten die Seite in Chrome zum Startbildschirm hinzufügen.
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <button type="button" style={btn} disabled={busy !== null} onClick={() => void setupHook()}>
            {hook?.registered ? "Webhook neu einrichten" : "Webhook bei Billbee einrichten"}
          </button>
          <span style={{ fontSize: 12, color: hook?.registered ? "var(--good)" : "var(--muted)" }}>
            {hook === null ? "" : hook.registered ? "eingerichtet" : "noch nicht eingerichtet"}
          </span>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          {support === "no" ? (
            <span style={{ fontSize: 12, color: "var(--warn)" }}>Dieser Browser kann keine Meldungen. Bitte Chrome auf Android nutzen.</span>
          ) : subscribed ? (
            <>
              <button type="button" style={btn} disabled={busy !== null} onClick={() => void sendTest()}>Testmeldung schicken</button>
              <button type="button" style={btn} disabled={busy !== null} onClick={() => void disablePush()}>Auf diesem Handy ausschalten</button>
            </>
          ) : (
            <button type="button" style={btn} disabled={busy !== null || support !== "yes" || permission === "denied"} onClick={() => void enablePush()}>
              Meldungen auf diesem Handy aktivieren
            </button>
          )}
          {permission === "denied" && <span style={{ fontSize: 12, color: "var(--warn)" }}>Im Browser blockiert.</span>}
        </div>
        {msg && <div role="status" style={{ fontSize: 12, color: "var(--muted)" }}>{msg}</div>}
      </div>
    </div>
  );
}
