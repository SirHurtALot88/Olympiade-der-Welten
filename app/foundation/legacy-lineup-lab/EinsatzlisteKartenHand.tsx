"use client";

/**
 * FORMKARTEN-HAND der Einsatzliste (Optik-Runde 18.11., Mockup `form-moral-modern-17-11.html`, `.hand`/`.hka`):
 * die ganze Karten-Hand als Kacheln statt zweier Dropdowns. Ein Klick legt die Karte (erst Primär, dann
 * Sekundär mit halbem Wert), ein Klick auf eine gelegte Karte nimmt sie zurück.
 *
 * Die Kacheln stammen aus `berechneKartenWirkung(...).vergleich` (dieselbe Rechnung wie die Wertung, „gezeigt =
 * gebucht“); gelegt wird über denselben Weg wie vorher die Dropdowns (`onWahl` → Formplan-Speicherung).
 * Es wird nichts neu gerechnet.
 */
import { PassendText } from "@/components/foundation/PassendText";
import { formkartenReihen } from "@/lib/lineups/einsatzliste-platzkarte";
import type { KartenWirkung } from "@/lib/lineups/formkarten-wirkung";
import { FARB_NAME } from "@/app/foundation/legacy-lineup-lab/FormMoralBausteine";

export const FORM_HEX: Record<string, string> = { red: "#ff8b86", green: "#a8e7aa", blue: "#a9ccff", yellow: "#ffd987" };
const vz = (x: number, nk = 0) => {
  const t = new Intl.NumberFormat("de-DE", { minimumFractionDigits: nk, maximumFractionDigits: nk }).format(Math.abs(x));
  return `${x > 0.0001 ? "+" : x < -0.0001 ? "−" : "±"}${t}`;
};

/** Kurzer Name für die kleine Kachel (Seiten-Wächter 18.12.: lange Namen wurden dort gekappt): bis 12 Zeichen ganz, sonst das erste Wort; der volle Name steht im Hover (`title`). */
const kachelName = (name: string) => {
  const n = name.trim();
  return n.length <= 12 ? n : n.split(/\s+/)[0];
};

/** Warum aus dem Kartenwert die Team-Zahl wird: je Posten „Spieler × Wert“, in Klartext. */
export function karteRechnung(k: KartenWirkung["vergleich"][number]): string {
  const t = k.teile;
  const teile = [`${t.spieler} Spieler${t.spieler ? ` × ${vz(t.alle / t.spieler, 1)}` : ""} (${k.passt ? "Farbe passt: voller Wert" : "fremde Farbe: halber Wert"}) = ${vz(t.alle, 1)}`];
  if (t.farbSpieler > 0) teile.push(`${t.farbSpieler} mit Klasse in ${FARB_NAME[k.farbe] ?? k.farbe} zusätzlich ${vz(t.farbe, 1)}`);
  if (t.gegenSpieler > 0) teile.push(`${t.gegenSpieler} in der Gegenfarbe ${vz(t.gegen, 1)}`);
  return `Fürs Team ${vz(k.teamSumme, 1)}: ${teile.join(", ")}.`;
}

export type KartenHandProps = {
  w: KartenWirkung;
  colorLabel: string | null;
  /** Minuskarten-Frist (22.12.): ruhiger Zähler, erst bei Zwang in Warnfarbe. */
  minuskarten?: { hinweis: string; pflicht: boolean } | null;
  primaryId: string | null;
  secondaryId: string | null;
  /** Ids, die als Primär bzw. Sekundär noch frei wählbar sind (aus den bisherigen Dropdown-Listen). */
  primaryFrei: ReadonlySet<string>;
  secondaryFrei: ReadonlySet<string>;
  gesperrt: boolean;
  wartet: boolean;
  onWahl: (art: "primary" | "secondary", id: string | null) => void;
};

export function EinsatzlisteKartenHand({ w, colorLabel, minuskarten, primaryId, secondaryId, primaryFrei, secondaryFrei, gesperrt, wartet, onWahl }: KartenHandProps) {
  const gelegt = (primaryId ? 1 : 0) + (secondaryId ? 1 : 0);
  const klick = (id: string, wert: number) => {
    if (gesperrt || wartet) return;
    if (id === primaryId) return onWahl("primary", null);
    if (id === secondaryId) return onWahl("secondary", null);
    if (!primaryId && primaryFrei.has(id)) return onWahl("primary", id);
    if (!secondaryId && wert > 0 && secondaryFrei.has(id)) return onWahl("secondary", id);
    if (primaryFrei.has(id)) return onWahl("primary", id);
  };
  const reihen = formkartenReihen(w.vergleich);
  const alle = w.spieler.reduce((x, s) => x + s.zerlegung.alle, 0);
  const farbe = w.spieler.reduce((x, s) => x + s.zerlegung.traeger, 0);
  const form = w.spieler.reduce((x, s) => x + s.zerlegung.form, 0);
  const gegen = w.spieler.reduce((x, s) => x + (s.zerlegung.gegen ?? 0), 0);

  return (
    <div className="elm-hand" data-testid="elm-kartenhand">
      <div className="elm-hand__kopf bc-gk">
        <span>Formkarten · {gelegt} von 2 gelegt{colorLabel ? <> · Disziplin-Farbe <b>{colorLabel}</b></> : null}{wartet ? " · speichert…" : ""}</span>
        {minuskarten ? (
          <span
            className={`elm-hand__frist${minuskarten.pflicht ? " is-pflicht" : ""}`}
            data-testid="elm-minus-frist"
            title="Alle Minuskarten müssen bis Saisonende gelegt sein, sonst gibt es Strafpunkte. Je Spieltag passt eine in jede Disziplin."
          >
            Minus: {minuskarten.hinweis}
          </span>
        ) : null}
        {w.buchung.gebucht ? (
          <span
            className="elm-hand__summe"
            data-testid="fm-leiste-team"
            title={`Summe der gelegten Karten fürs Team in dieser Wertung: alle ${vz(alle, 1)} · Farbe ${vz(farbe, 1)} · Form ${vz(form, 1)}${gegen !== 0 ? ` · Gegenfarbe ${vz(gegen, 1)}` : ""} · plus Tagesform ±${w.tagesformSpanne} je Spieler.${w.farbHinweis ? ` ${w.farbHinweis}` : ""}`}
          >
            Karten fürs Team <strong className="bc-t">{vz(w.teamSumme, 1)}</strong>
          </span>
        ) : (
          <span className="elm-hand__summe" data-testid="fm-leiste-team" title={w.buchung.grund ?? undefined}>
            <small className="elm-hand__warn">zählt hier noch nicht · in dieser Disziplin wird eine Ersatzkarte gewertet</small>
          </span>
        )}
      </div>
      {w.vergleich.length === 0 ? <span className="fm-leise">Keine Formkarte mehr verfügbar — alle Karten dieser Saison sind gespielt.</span> : null}
      {/* Zwei Reihen (Chris 18.11./21.12.): oben Plus-, unten Minuskarten, Disziplinfarbe vorne bzw. ganz hinten. */}
      {([["plus", "Pluskarten", reihen.plus], ["minus", "Minuskarten", reihen.minus]] as const).map(([art, titel, karten]) =>
        karten.length === 0 ? null : (
          <div className="elm-hand__zeile" key={art}>
            <span className={`elm-hand__reihe is-${art}`}>{titel}</span>
            <div className="elm-hand__karten" role="group" aria-label={titel}>
              {karten.map((k) => {
                const nr = k.id === primaryId ? "1" : k.id === secondaryId ? "2" : null;
                const waehlbar = nr != null || primaryFrei.has(k.id) || (k.wert > 0 && secondaryFrei.has(k.id));
                const zeigtTeam = w.buchung.gebucht && k.teile.spieler > 0;
                const tipp = `${FARB_NAME[k.farbe] ?? k.farbe} ${vz(k.wert)} von ${k.spielerName}${nr === "1" ? " (gelegt als 1.)" : nr === "2" ? " (gelegt als 2.)" : ""}. ${zeigtTeam ? `${karteRechnung(k)} ` : ""}Klick legt oder nimmt zurück.`;
                return (
                  <button
                    key={k.id}
                    type="button"
                    className={`elm-hka${nr ? " is-gew" : ""}${k.passt ? " is-passt" : ""}${k.wert < 0 ? " is-neg" : ""}${waehlbar ? "" : " is-weg"}`}
                    style={{ "--kf": FORM_HEX[k.farbe] ?? "#9aa7ba" } as React.CSSProperties}
                    disabled={gesperrt || wartet || !waehlbar}
                    aria-pressed={nr != null}
                    data-testid={`elm-hka-${k.id}`}
                    title={tipp}
                    onClick={() => klick(k.id, k.wert)}
                  >
                    <strong className="bc-t">{vz(k.wert)}</strong>
                    <PassendText className="elm-hka__vo" mindest={0.55} title={tipp}>{kachelName(k.spielerName)}</PassendText>
                    {zeigtTeam ? (
                      <small className={`elm-hka__team${k.teamSumme < 0 ? " is-neg" : k.teamSumme > 0 ? " is-pos" : ""}`} data-testid={`elm-hka-team-${k.id}`}>
                        Team {vz(k.teamSumme)}
                      </small>
                    ) : null}
                    {nr ? <i className="elm-hka__nr">{nr}</i> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ),
      )}
    </div>
  );
}
