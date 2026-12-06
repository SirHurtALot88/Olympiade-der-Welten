"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { VOUCHER_KINDS } from "@/lib/tax/quarter";

const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());

/** Beleg erfassen: Datum, Art, Lieferant, Betrag, Steuersatz. */
export function VoucherForm() {
  const router = useRouter();
  const [day, setDay] = useState(today());
  const [kind, setKind] = useState("display");
  const [supplier, setSupplier] = useState("");
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState("19");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hint = VOUCHER_KINDS.find((k) => k.kind === kind)?.hint ?? "";

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/tax/vouchers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ day, kind, supplier, amount, rate }) });
      const d = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) setMsg(d?.error ?? "Nicht gespeichert.");
      else {
        setAmount("");
        setSupplier("");
        setMsg("Gespeichert.");
        router.refresh();
      }
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="tax-form">
      <label>Datum<input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label>
      <label>Art<select value={kind} onChange={(e) => setKind(e.target.value)}>{VOUCHER_KINDS.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}</select></label>
      <label>Lieferant / Notiz<input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder={kind === "entnahme" ? "z. B. 3 Karten aus Display RA05" : "z. B. Card-Attack"} /></label>
      <label>{kind === "entnahme" ? "Netto-Wert €" : "Brutto €"}<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></label>
      <label>Satz<select value={rate} onChange={(e) => setRate(e.target.value)}><option value="19">19 %</option><option value="7">7 %</option><option value="0">0 %</option></select></label>
      <button className="bst-btn pri" disabled={busy || !amount} onClick={save}>Beleg speichern</button>
      <small className="tax-hint">{hint}</small>
      {msg && <small className="tax-msg">{msg}</small>}
    </div>
  );
}

export function DeleteVoucher({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button className="tax-del" disabled={busy} title="Beleg löschen" onClick={async () => {
      if (!confirm("Beleg löschen?")) return;
      setBusy(true);
      await fetch(`/api/tax/vouchers?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
      router.refresh();
    }}>×</button>
  );
}

export function FiledButton({ quarter, filed }: { quarter: string; filed: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button className={`bst-btn${filed ? "" : " pri"}`} disabled={busy} onClick={async () => {
      setBusy(true);
      await fetch("/api/tax/filed", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ quarter, filed: !filed }) }).catch(() => null);
      setBusy(false);
      router.refresh();
    }}>{filed ? "Vermerk „abgegeben“ zurücknehmen" : "Als abgegeben markieren"}</button>
  );
}

/** Turnus der Umsatzsteuer-Voranmeldung und Dauerfristverlängerung (eine Einstellung für Steuer, Banner, Bericht und Forecast). */
export function UstRegelForm({ modus, dfv }: { modus: "quartal" | "monat"; dfv: boolean }) {
  const router = useRouter();
  const [m, setM] = useState(modus);
  const [d, setD] = useState(dfv);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/tax/regel", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ modus: m, dfv: d }) });
      const b = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) setMsg(b?.error ?? "Nicht gespeichert.");
      else {
        setMsg("Gespeichert.");
        router.refresh();
      }
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="tax-form">
      <label>Voranmeldung<select value={m} onChange={(e) => setM(e.target.value as "quartal" | "monat")}><option value="quartal">vierteljährlich</option><option value="monat">monatlich</option></select></label>
      <label className="tax-filed-item"><input type="checkbox" checked={d} onChange={(e) => setD(e.target.checked)} /> Dauerfristverlängerung (einen Monat später)</label>
      <button className="bst-btn pri" disabled={busy || (m === modus && d === dfv)} onClick={save}>Speichern</button>
      {msg && <small className="tax-msg">{msg}</small>}
    </div>
  );
}
