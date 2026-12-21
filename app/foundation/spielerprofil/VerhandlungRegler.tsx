"use client";

/**
 * REGLER FUER DIE VERHANDLUNG (Chris 21.12.): Ablöse, Sofortbetrag und Boni in 0,5er-Schritten, Ratenzahl 0 bis 5, damit niemand Zahlen tippen muss. Dazu die Geduld des
 * Verkaeufers als fuenf Punkte in Stufenfarbe. Reine Anzeige, die Zahlen kommen vom Aufrufer (`AngebotMachen.tsx`).
 */

export function ReglerZeile({
  label,
  wert,
  min,
  max,
  schritt,
  anzeige,
  onChange,
  disabled,
  testId,
  hinweis,
}: {
  label: string;
  wert: number;
  min: number;
  max: number;
  schritt: number;
  anzeige: string;
  onChange: (neu: number) => void;
  disabled?: boolean;
  testId: string;
  hinweis?: string;
}) {
  const begrenzt = (zahl: number) => Math.min(max, Math.max(min, Math.round(zahl / schritt) * schritt));
  return (
    <div className={`spr-regler${disabled ? " is-zu" : ""}`} data-testid={testId} title={hinweis}>
      <span className="spr-regler-name">{label}</span>
      <button type="button" className="spr-regler-knopf" disabled={disabled || wert <= min} onClick={() => onChange(begrenzt(wert - schritt))} aria-label={`${label} verringern`}>
        −
      </button>
      <input
        type="range"
        min={min}
        max={max}
        step={schritt}
        value={Math.min(max, Math.max(min, wert))}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange(begrenzt(Number(e.target.value)))}
      />
      <button type="button" className="spr-regler-knopf" disabled={disabled || wert >= max} onClick={() => onChange(begrenzt(wert + schritt))} aria-label={`${label} erhöhen`}>
        +
      </button>
      <b className="spr-regler-wert" data-testid={`${testId}-wert`}>{anzeige}</b>
    </div>
  );
}

/** Geduld des Verkaeufers (0 bis 100) als fuenf Punkte; Farbe nach Stufe (gruen, gelb, rot). */
export function GeduldPunkte({ geduld }: { geduld: number }) {
  const punkte = Math.max(0, Math.min(5, Math.ceil(geduld / 20)));
  const farbe = geduld > 60 ? "sf-gruen" : geduld > 30 ? "sf-gelb" : "sf-rot";
  return (
    <span className={`spr-geduld ${farbe}`} data-testid="spielerprofil-angebot-geduld" title={`Geduld des Teams: ${Math.round(geduld)} von 100. Große Abweichungen kosten Geduld, sie kehrt mit jedem Spieltag zurück.`}>
      {Array.from({ length: 5 }, (_, i) => (
        <i key={i} className={i < punkte ? "ist-voll" : ""} />
      ))}
    </span>
  );
}
