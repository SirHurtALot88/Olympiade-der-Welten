import type { ReactElement } from "react";
import type { WidgetAntwort } from "./widget";

/**
 * Zeichnet das Handy-Widget als Bild (ImageResponse/satori: nur Flexbox, jedes div mit mehreren Kindern braucht display:flex).
 * Aufbau und Farben nach dem freigegebenen Mockup; alle Maße in „Einheiten“ u, die aus Breite und Höhe abgeleitet werden.
 */

export const STANDARD_BREITE = 1080;
export const STANDARD_HOEHE = 1700;
export const MIN_MASS = 300;
export const MAX_MASS = 2000;
/** Das Mockup ist 380 Einheiten breit und etwa 600 hoch; daraus folgt die Einheit u. */
const MOCKUP_BREITE = 380;
const MOCKUP_HOEHE = 650;
/** Zusätzliche Höhe je Listenzeile über die drei Zeilen des Mockups hinaus. */
const ZEILE_HOEHE = 19;

/** Maß aus einem Abfrageparameter: ganze Zahl, auf 300 bis 2000 begrenzt; ungültig oder leer gibt den Standard. */
export function masseAusParameter(wert: string | null | undefined, standard: number): number {
  if (wert === null || wert === undefined || wert.trim() === "") return standard;
  const n = Math.round(Number(wert));
  if (!Number.isFinite(n)) return standard;
  return Math.min(MAX_MASS, Math.max(MIN_MASS, n));
}

/** Einheit u: passt das Mockup in Breite und Höhe, damit bei anderen Maßen nichts abgeschnitten wird. */
export function einheit(breite: number, hoehe: number, extraZeilen = 0): number {
  return Math.min(breite / MOCKUP_BREITE, hoehe / (MOCKUP_HOEHE + ZEILE_HOEHE * Math.max(0, extraZeilen)));
}

/** Kürzt einen Namen auf höchstens `max` Zeichen mit „…“ am Ende. */
export function kuerze(name: string, max: number): string {
  const t = name.trim();
  if (max < 2 || t.length <= max) return t;
  return `${t.slice(0, max - 1).trimEnd()}…`;
}

/** Prozent auf 0 bis 100 begrenzt; ungültig gibt 0. */
export function begrenzeProzent(p: number | null | undefined): number {
  if (typeof p !== "number" || !Number.isFinite(p)) return 0;
  return Math.min(100, Math.max(0, p));
}

/** Höhe eines Tagesbalkens in Pixeln: mindestens 2 % der Fläche, damit leere Tage als Strich sichtbar bleiben. */
export function balkenHoehe(prozent: number, flaeche: number): number {
  return Math.max(Math.round(flaeche * 0.04), Math.round((flaeche * begrenzeProzent(prozent)) / 100));
}

/** Lage des Strichs „heute laut Plan“ in Prozent der Balkenbreite (Tag ÷ Tage im Monat). */
export function heuteMarke(tag: number, tageImMonat: number): number {
  return tageImMonat > 0 ? begrenzeProzent((tag / tageImMonat) * 100) : 0;
}

const C = {
  bg: "#1b1524",
  ink: "#ece7f3",
  muted: "#a79eb7",
  box: "#231b2f",
  track: "#342a44",
  gold: "#d9a640",
  goldLine: "#e6b94f",
  gruen: "#3fc488",
  rot: "#ef6b6b",
  orange: "#e0a84a",
  violett: "#8f78e0",
  zukunft: "#2c2338",
} as const;

const SANS = "Widget Sans";
const MONO = "Widget Mono";

const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

/** Monatsname und Uhrzeit aus dem Antwort-Zeitstempel (Berliner Zeit). */
function monatName(stand: string): string {
  const m = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", month: "numeric" }).format(new Date(stand));
  return MONATE[Number(m) - 1] ?? "Monat";
}
function uhrzeit(standText: string): string {
  return standText.split(" ")[1] ?? standText;
}

export function WidgetBild({ w, breite, hoehe }: { w: WidgetAntwort; breite: number; hoehe: number }): ReactElement {
  const extra = Math.max(0, (w.renner?.top.length ?? 0) - 3) + Math.max(0, (w.topSeller?.length ?? 0) - 3);
  const u = einheit(breite, hoehe, extra);
  const px = (n: number) => Math.round(n * u * 100) / 100;
  const k = { color: C.muted, fontSize: px(11) };
  const mono = { fontFamily: MONO, fontWeight: 700 };
  const box = { display: "flex", flexDirection: "column" as const, flexShrink: 0, minWidth: 0, background: C.box, borderRadius: px(14), padding: `${px(8)}px ${px(10)}px` };
  const platzhalter = (t = "keine Daten") => <div style={{ display: "flex", color: C.muted, fontSize: px(12), padding: `${px(2)}px 0` }}>{t}</div>;
  const zeile = (name: string, wert: string, i: number) => (
    <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: `${px(2)}px 0`, fontSize: px(13) }}>
      <div style={{ display: "flex", flex: 1, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", paddingRight: px(8) }}>{kuerze(name, 34)}</div>
      <div style={{ display: "flex", whiteSpace: "nowrap", ...mono }}>{wert}</div>
    </div>
  );

  const pl = w.monatGegenPlan;
  const monat = w.monat;
  const abwFarbe = pl && pl.abweichungProzent !== null && pl.abweichungProzent < 0 ? C.rot : C.gruen;
  const mName = monatName(w.stand);

  const kopf = (
    <div style={{ display: "flex", flexShrink: 0, justifyContent: "space-between", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "center", fontWeight: 700, fontSize: px(13) }}>
        <div style={{ display: "flex", background: C.gold, color: "#241a05", borderRadius: px(6), padding: `0 ${px(5)}px`, fontSize: px(11), fontWeight: 700, marginRight: px(7) }}>LE</div>
        <div style={{ display: "flex" }}>Lord Enterich Cards</div>
      </div>
      <div style={{ display: "flex", ...k }}>{`Stand ${uhrzeit(w.standText)}`}</div>
    </div>
  );

  const monatBlock = (
    <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
      <div style={{ display: "flex", ...k }}>{pl ? `${mName} bis heute · Plan bis heute ${pl.planBisHeuteText}` : `${mName} bis heute`}</div>
      <div style={{ display: "flex", alignItems: "baseline", ...mono, fontSize: px(30), lineHeight: 1.05, marginTop: px(2) }}>
        {monat ? (
          <>
            <div style={{ display: "flex" }}>{monat.umsatzText}</div>
            {pl && pl.abweichungProzent !== null ? <div style={{ display: "flex", color: abwFarbe, fontSize: px(16), marginLeft: px(8) }}>{pl.abweichungText}</div> : null}
          </>
        ) : (
          <div style={{ display: "flex", fontFamily: SANS, fontWeight: 400, fontSize: px(16), color: C.muted }}>keine Daten</div>
        )}
      </div>
      {pl ? (
        <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
          <div style={{ display: "flex", position: "relative", flexShrink: 0, width: "100%", height: px(7), borderRadius: px(4), background: C.track, marginTop: px(8) }}>
            <div style={{ display: "flex", position: "absolute", left: 0, top: 0, bottom: 0, width: `${begrenzeProzent(pl.anteilErreichtProzent)}%`, borderRadius: px(4), background: C.gruen }} />
            <div style={{ display: "flex", position: "absolute", top: -px(3), bottom: -px(3), width: px(2), left: `${heuteMarke(pl.tag, pl.tageImMonat)}%`, background: C.ink }} />
          </div>
          <div style={{ display: "flex", ...k, marginTop: px(5) }}>{`${pl.anteilErreichtText} vom Monatsplan ${pl.planMonatText} · Strich = heute laut Plan`}</div>
        </div>
      ) : (
        <div style={{ display: "flex", ...k, marginTop: px(6) }}>Kein Monatsplan hinterlegt</div>
      )}
    </div>
  );

  const flaeche = Math.round(px(46));
  const t = w.tage;
  const tageBlock = (
    <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
      <div style={{ display: "flex", ...k }}>{`Umsatz je Tag im ${mName} · gestrichelt = Plan je Tag`}</div>
      {t ? (
        <div style={{ display: "flex", position: "relative", flexShrink: 0, width: "100%", alignItems: "flex-end", height: flaeche, marginTop: px(3) }}>
          {t.werte.map((d, i) => (
            <div
              key={d.tag}
              style={{
                display: "flex",
                flex: 1,
                height: d.zukunft ? Math.round(flaeche * 0.04) : balkenHoehe(t.balken[i] ?? 0, flaeche),
                background: d.zukunft ? C.zukunft : C.violett,
                borderRadius: `${px(2)}px ${px(2)}px 0 0`,
                marginLeft: i === 0 ? 0 : px(2),
              }}
            />
          ))}
          {t.planProzent !== null ? (
            <div style={{ display: "flex", position: "absolute", left: 0, right: 0, bottom: Math.round((flaeche * begrenzeProzent(t.planProzent)) / 100), borderTop: `${Math.max(1, Math.round(px(1)))}px dashed ${C.goldLine}` }} />
          ) : null}
        </div>
      ) : (
        <div style={{ display: "flex", marginTop: px(3) }}>{platzhalter()}</div>
      )}
    </div>
  );

  const tabellenZeile = (name: string, p: typeof w.heute) => (
    <div key={name} style={{ display: "flex", padding: `${px(1.5)}px 0`, fontSize: px(13) }}>
      <div style={{ display: "flex", width: px(60), color: C.muted, fontSize: px(11), alignItems: "center" }}>{name}</div>
      {[p ? p.umsatzText : "–", p ? p.db2Text : "–", p ? p.quoteText : "–"].map((x, i) => (
        <div key={i} style={{ display: "flex", flex: 1, justifyContent: "flex-end", ...mono }}>
          {x}
        </div>
      ))}
    </div>
  );
  const tabelle = (
    <div style={box}>
      <div style={{ display: "flex", padding: `${px(1.5)}px 0`, color: C.muted, fontSize: px(11) }}>
        <div style={{ display: "flex", width: px(60) }} />
        {["Umsatz", "DB II", "Quote"].map((x) => (
          <div key={x} style={{ display: "flex", flex: 1, justifyContent: "flex-end" }}>{x}</div>
        ))}
      </div>
      {tabellenZeile("Heute", w.heute)}
      {tabellenZeile("Woche", w.woche)}
      {tabellenZeile("Monat", w.monat)}
    </div>
  );

  const v = w.versand;
  const r = w.renner;
  const zwei = (
    <div style={{ display: "flex", flexShrink: 0 }}>
      <div style={{ ...box, flex: 1, marginRight: px(8) }}>
        <div style={{ display: "flex", ...k }}>Zu verschicken</div>
        {v ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", ...mono, color: C.orange, fontSize: px(24), lineHeight: 1.1 }}>{String(v.offen)}</div>
            <div style={{ display: "flex", ...k }}>{v.offen > 0 ? `älteste ${v.aeltesteText}` : "nichts offen"}</div>
          </div>
        ) : (
          platzhalter()
        )}
      </div>
      <div style={{ ...box, flex: 1 }}>
        <div style={{ display: "flex", ...k }}>Renner</div>
        {r ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "baseline", ...mono, color: C.rot, fontSize: px(24), lineHeight: 1.1 }}>
              <div style={{ display: "flex" }}>{String(r.leer)}</div>
              <div style={{ display: "flex", fontSize: px(13), marginLeft: px(5) }}>leer</div>
            </div>
            <div style={{ display: "flex", ...k }}>{`entgeht ${r.entgehtWocheText}/Woche`}</div>
            <div style={{ display: "flex", ...k }}>{`${r.baldLeer} bald leer`}</div>
          </div>
        ) : (
          platzhalter()
        )}
      </div>
    </div>
  );

  const rennerListe = (
    <div style={box}>
      <div style={{ display: "flex", ...k }}>Renner leer, entgeht je Woche</div>
      {r ? (r.top.length > 0 ? r.top.slice(0, 5).map((z, i) => zeile(z.name, z.entgehtWocheText, i)) : platzhalter("Kein Renner leer.")) : platzhalter()}
    </div>
  );

  const ts = w.topSeller;
  const topListe = (
    <div style={box}>
      <div style={{ display: "flex", ...k }}>Top-Seller diese Woche</div>
      {ts ? (ts.length > 0 ? ts.slice(0, 3).map((z, i) => zeile(z.name, z.stueckText, i)) : platzhalter("Noch keine Verkäufe diese Woche.")) : platzhalter()}
    </div>
  );

  return (
    <div style={{ display: "flex", width: breite, height: hoehe, background: "transparent" }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          background: C.bg,
          color: C.ink,
          borderRadius: px(26),
          padding: `${px(14)}px ${px(14)}px ${px(10)}px`,
          fontFamily: SANS,
          fontSize: px(13),
          overflow: "hidden",
        }}
      >
        {kopf}
        {monatBlock}
        {tageBlock}
        {tabelle}
        {zwei}
        {rennerListe}
        {topListe}
      </div>
    </div>
  );
}
