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
  const [fehlt, setFehlt] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hint = VOUCHER_KINDS.find((k) => k.kind === kind)?.hint ?? "";

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/tax/vouchers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ day, kind, supplier, amount, rate, rechnungFehlt: fehlt && (kind === "display" || kind === "haendler") }) });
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
      {(kind === "display" || kind === "haendler") && <label className="tax-filed-item"><input type="checkbox" checked={fehlt} onChange={(e) => setFehlt(e.target.checked)} /> Rechnung fehlt noch (zählt schon als 19-%-Ware, die Vorsteuer erst mit der Rechnung)</label>}
      <button className="bst-btn pri" disabled={busy || !amount} onClick={save}>Beleg speichern</button>
      <small className="tax-hint">{hint}</small>
      {msg && <small className="tax-msg">{msg}</small>}
    </div>
  );
}

/**
 * Rechnung zu einem Display-/Händlerbeleg: Datei anhängen (PDF oder Bild, nur mit Anmeldung abrufbar), dann Brutto und Satz nach der Rechnung
 * prüfen; die Steuer darin rechnet LEC mit. „Rechnung liegt vor“ schaltet die Vorsteuer frei (Chris 02.01.2027).
 */
export function RechnungBox({ id, amount, rate, fehlt, files }: { id: string; amount: number; rate: number; fehlt: boolean; files: { id: string; name: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [brutto, setBrutto] = useState(String(amount).replace(".", ","));
  const [satz, setSatz] = useState(String(rate));
  const b = Number(brutto.replace(",", "."));
  const sz = Number(satz);
  const gueltig = Number.isFinite(b) && b > 0;
  const steuer = gueltig ? Math.round(((b * (sz / 100)) / (1 + sz / 100)) * 100) / 100 : 0;
  const eur = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });

  async function hochladen(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("voucherId", id);
      fd.append("file", file);
      const r = await fetch("/api/tax/vouchers/file", { method: "POST", body: fd });
      const d = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) setMsg(d?.error ?? "Nicht gespeichert.");
      else router.refresh();
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }
  async function bestaetigen() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/tax/vouchers", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, rechnungFehlt: false, amount: b, rate: sz }) });
      const d = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) setMsg(d?.error ?? "Nicht gespeichert.");
      else router.refresh();
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <span className="tax-topf">
      {files.map((f) => <a key={f.id} className="bst-btn" href={`/api/tax/vouchers/file?id=${encodeURIComponent(f.id)}`} target="_blank" rel="noreferrer" title={f.name}>Rechnung ansehen</a>)}
      <label className="bst-btn" title="PDF, PNG, JPEG oder WebP, bis 10 MB. Liegt nur in LEC, nie im Repo.">
        {files.length > 0 ? "Weitere Datei" : "Rechnung anhängen"}
        <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" hidden disabled={busy} onChange={(e) => void hochladen(e.target.files?.[0])} />
      </label>
      {fehlt && files.length > 0 && (
        <span className="tax-form">
          <label>Brutto laut Rechnung<input inputMode="decimal" value={brutto} onChange={(e) => setBrutto(e.target.value)} /></label>
          <label>Satz<select value={satz} onChange={(e) => setSatz(e.target.value)}><option value="19">19 %</option><option value="7">7 %</option><option value="0">0 %</option></select></label>
          <small className="tax-hint">Darin Steuer {eur(steuer)}, netto {eur(gueltig ? b - steuer : 0)}. Stimmt das mit der Rechnung überein?</small>
          <button className="bst-btn pri" disabled={busy || !gueltig} onClick={() => void bestaetigen()}>Stimmt: Rechnung liegt vor</button>
        </span>
      )}
      {fehlt && files.length === 0 && <small className="tax-hint">Erst die Rechnung anhängen, dann Brutto und Steuer bestätigen.</small>}
      {msg && <small className="tax-msg">{msg}</small>}
    </span>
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

/** Startwert des Abgleichs Wareneinkauf: im Vorjahr bezahlte, erst im Jahr eingegangene Privatkäufe (brutto, mit Versand). */
export function VorjahrBezahltForm({ jahr, betrag }: { jahr: number; betrag: number }) {
  const router = useRouter();
  const [v, setV] = useState(betrag > 0 ? String(betrag).replace(".", ",") : "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function save() {
    const n = v.trim() === "" ? 0 : Number(v.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(n) || n < 0) {
      setMsg("Bitte einen Betrag in Euro eingeben.");
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/tax/einkauf-vorjahr", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jahr, betrag: n }) });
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
      <label>Im {jahr - 1} bezahlt, erst {jahr} angekommen (Privatkäufe mit Versand, €)<input inputMode="decimal" value={v} placeholder="0,00" onChange={(e) => setV(e.target.value)} /></label>
      <button className="bst-btn pri" disabled={busy} onClick={save}>Speichern</button>
      {msg && <small className="tax-msg">{msg}</small>}
    </div>
  );
}

/** Steuerart der Bestellungen: Notschalter (LEC schreibt den Steuermodus nach Billbee) und Lauf von Hand. */
export function SteuerartSchalter({ auto, ebayAuto }: { auto: boolean; ebayAuto: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function post(body: Record<string, unknown>, ok: string) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/tax/vatmode", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const b = (await r.json().catch(() => null)) as { run?: { skipped?: string; zugeteilt: number; gesetzt: number; fehler: number } | null } | null;
      if (!r.ok) setMsg("Nicht geklappt.");
      else {
        const run = b?.run;
        setMsg(run ? (run.skipped ? `Nichts gesetzt: ${run.skipped}.` : `${run.zugeteilt} zugeteilt, ${run.gesetzt} gesetzt, ${run.fehler} Fehler.`) : ok);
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
      <label className="tax-filed-item">
        <input type="checkbox" checked={auto} disabled={busy} onChange={(e) => void post({ auto: e.target.checked }, e.target.checked ? "LEC setzt die Steuerart wieder selbst." : "Notschalter an: LEC schreibt nichts mehr nach Billbee.")} /> LEC setzt die Steuerart in Billbee selbst
      </label>
      <label className="tax-filed-item">
        <input type="checkbox" checked={ebayAuto} disabled={busy} onChange={(e) => void post({ ebayAuto: e.target.checked }, e.target.checked ? "LEC setzt die Steuer am eBay-Angebot wieder selbst." : "Notschalter an: LEC ändert keine eBay-Angebote mehr.")} /> LEC setzt die Steuer am eBay-Angebot (19 % / leer)
      </label>
      <button className="bst-btn" disabled={busy} onClick={() => void post({ jetzt: true }, "Lauf fertig.")}>Jetzt prüfen und setzen</button>
      {msg && <small className="tax-msg">{msg}</small>}
    </div>
  );
}

/** Topf eines Zugangs umstellen: Nachkauf ausdrücklich 19 % oder zurück auf § 25a. */
/** Topf eines Wareneingangs bestätigen (Pflicht ab 2027): Rechnung mit ausgewiesener USt → 19 %, ohne → § 25a. */
export function TopfBestaetigen({ lotId, topf, bestaetigt }: { lotId: string; topf: "19" | "25a"; bestaetigt: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function go(next: "19" | "25a") {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/tax/lot", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lotId, topf: next }) });
      const d = (await r.json().catch(() => null)) as { error?: string; verkauft?: number } | null;
      if (!r.ok) setMsg(d?.error ?? "Nicht gespeichert.");
      else {
        if (d?.verkauft) setMsg(`${d.verkauft} Stück schon verkauft: die bleiben mit dem alten Topf abgerechnet.`);
        router.refresh();
      }
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }
  const on = (t: "19" | "25a") => (bestaetigt && topf === t ? " pri" : "");
  return (
    <span className="tax-topf">
      <button className={`bst-btn${on("19")}`} disabled={busy} onClick={() => go("19")} title="Rechnung mit ausgewiesener Umsatzsteuer (Händler, Display): Topf 19 %, Vorsteuer">mit USt-Rechnung</button>
      <button className={`bst-btn${on("25a")}`} disabled={busy} onClick={() => go("25a")} title="Ohne ausgewiesene Umsatzsteuer (privat, Kleinunternehmer, Händler mit § 25a): Topf § 25a">ohne</button>
      {!bestaetigt && <span className="bst-pill warn">offen</span>}
      {msg && <small className="tax-msg">{msg}</small>}
    </span>
  );
}

/** Ein Punkt des Monatsabschlusses: Häkchen von Hand. */
export function AbschlussHaken({ month, punkt, erledigt }: { month: string; punkt: string; erledigt: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [on, setOn] = useState(erledigt);
  async function toggle(v: boolean) {
    setBusy(true);
    setOn(v);
    try {
      const r = await fetch("/api/tax/abschluss", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ month, key: punkt, erledigt: v }) });
      if (!r.ok) throw new Error();
      router.refresh();
    } catch {
      setOn(!v);
    } finally {
      setBusy(false);
    }
  }
  return <input type="checkbox" checked={on} disabled={busy} aria-label="abhaken" onChange={(e) => void toggle(e.target.checked)} />;
}

/** „Umgestellt“: Chris hat den Satz dieser Artikel in Billbee von Hand geändert (LEC merkt sich den neuen Stand). */
export function SatzUmgestellt({ articleIds }: { articleIds: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      await fetch("/api/tax/billbee-satz", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ articleIds }) });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }
  return <button className="bst-btn" disabled={busy} onClick={() => void go()}>{articleIds.length > 1 ? "Alle umgestellt" : "Umgestellt"}</button>;
}

/** Unbestätigte Zugänge: Bestandsanstieg ohne erkennbare Lieferung. „Echter Wareneingang“ zählt ihn als Einkauf, „Kein Einkauf“ bucht ihn als Fehlbuchung. */
export function ZugangEntscheiden({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function tue(aktion: "bestaetigen" | "ablehnen") {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(`/api/purchase/${id}/zugang`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ aktion }) });
      const d = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) setMsg(d?.error ?? "Nicht gespeichert.");
      else router.refresh();
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <span className="tax-zugang-aktion">
      <button className="bst-btn pri" disabled={busy} onClick={() => tue("bestaetigen")}>Echter Wareneingang</button>{" "}
      <button className="bst-btn" disabled={busy} onClick={() => tue("ablehnen")}>Kein Einkauf</button>
      {msg && <small className="tax-msg"> {msg}</small>}
    </span>
  );
}
