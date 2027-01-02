"use client";

/**
 * REITER „FINANZEN“ EINES AUSLANDSKLUBS (2.1.27, Chris: Marktwert- und Gehaltsentwicklung samt aktuellem Stand, übersichtlich).
 * Oben Kaderwert, Gehälter und Kasse je als heutiger Stand plus Balken je abgeschlossener Saison; darunter die Saisonbilanz und die
 * teuersten Verträge. Vergangene Saisons exakt, heute wie im Kopf der Seite (Spannen bleiben Spannen).
 */
import { de } from "@/app/foundation/transfermarkt-modern/tm-format";
import { BcPanel } from "@/components/foundation/broadcast";
import type { AuslandFinanzen, AuslandFinanzSaison } from "@/lib/foundation/team-ausland-modell";
import type { TeamUeberblickModell } from "@/lib/foundation/team-ueberblick-modell";

import { mitVorzeichen, Portrait } from "./tue-bausteine";

type Heute = { text: string; von: number; bis: number };

function heuteAus(text: string | null, wert: number | null): Heute | null {
  if (text) {
    const zahlen = (text.match(/-?\d+(?:\.\d{3})*(?:,\d+)?/g) ?? []).map((z) => Number(z.replace(/\./g, "").replace(",", ".")));
    // „185–195“: der Bindestrich zwischen zwei Zahlen ist kein Minus.
    const werte = /\d\s*[–-]\s*\d/.test(text) ? zahlen.map(Math.abs) : zahlen;
    if (werte.length) return { text: text.replace(/\s*C$/, ""), von: Math.min(...werte), bis: Math.max(...werte) };
  }
  return wert != null ? { text: de(wert), von: wert, bis: wert } : null;
}

function Verlauf({ titel, note, art, heute, saisons, wert, saisonNr, testid }: {
  titel: string;
  note: string;
  art: "wert" | "gehalt" | "kasse";
  heute: Heute | null;
  saisons: AuslandFinanzSaison[];
  wert: (s: AuslandFinanzSaison) => number;
  saisonNr: number;
  testid: string;
}) {
  const max = Math.max(1, heute?.bis ?? 0, ...saisons.map((s) => Math.abs(wert(s))));
  const letzte = saisons[saisons.length - 1];
  const diff = letzte && heute && heute.von === heute.bis ? heute.von - wert(letzte) : null;
  const hoehe = (x: number) => `${Math.max(1, (Math.abs(x) / max) * 100)}%`;
  return (
    <BcPanel className={`tue-fp tue-af ${art}`} titel={titel} kopfInhalt={<span className="tue-hinweis">{note}</span>} data-testid={testid}>
      <div className="tue-af__innen">
        <div className="tue-af__jetzt">
          <strong className="bc-t">{heute ? `${heute.text} C` : "—"}</strong>
          <span>
            heute{diff != null && Math.abs(diff) >= 0.05 ? <b className={`bc-t ${diff >= 0 ? "plus" : "minus"}`}> {mitVorzeichen(diff)} seit S{letzte!.saison}</b> : null}
          </span>
        </div>
        <div className="tue-af__balken" style={{ gridTemplateColumns: `repeat(${Math.max(4, saisons.length + 1)}, minmax(0, 1fr))` }}>
          {saisons.map((s) => (
            <div key={s.saison} className="tue-af__s" title={`Ende Saison ${s.saison}: ${de(wert(s))} C`}>
              <div>
                <i className={wert(s) < 0 ? "minus" : undefined} style={{ height: hoehe(wert(s)) }} />
              </div>
              <b className="bc-t">{de(Math.round(wert(s)), 0)}</b>
              <small>Ende S{s.saison}</small>
            </div>
          ))}
          <div className="tue-af__s jetzt" title={heute && heute.von !== heute.bis ? "Heute: nur als Bereich bekannt, schraffiert ist der unsichere Teil" : "Heute"}>
            <div>
              {heute ? (
                <>
                  <i className="nebel" style={{ height: hoehe(heute.bis) }} />
                  <i style={{ height: hoehe(heute.von) }} />
                </>
              ) : null}
            </div>
            <b className="bc-t">{heute ? heute.text : "—"}</b>
            <small>Heute (S{saisonNr})</small>
          </div>
          {Array.from({ length: Math.max(0, 3 - saisons.length) }, (_, i) => (
            <div key={`offen-${i}`} className="tue-af__s offen">
              <div />
              <b className="bc-t">&nbsp;</b>
              <small>nach S{saisonNr + i}</small>
            </div>
          ))}
        </div>
      </div>
    </BcPanel>
  );
}

export default function TeamAuslandFinanzen({ modell, fin, saisonNr, onOpenPlayer }: {
  modell: TeamUeberblickModell;
  fin: AuslandFinanzen;
  saisonNr: number;
  onOpenPlayer: (playerId: string, activePlayerId: string) => void;
}) {
  const kaderwert = heuteAus(modell.kaderwertText, modell.kaderwert);
  const gehalt = heuteAus(modell.gehalt.exakt ? null : modell.gehalt.text, modell.gehalt.wert);
  const kasse = heuteAus(modell.kasse.exakt ? null : modell.kasse.text, modell.kasse.wert);
  const maxGehalt = Math.max(1, ...fin.gehaelter.map((g) => g.bis));
  return (
    <div className="tue-afk" data-testid="team-ausland-finanzen">
      <div className="tue-afk__oben">
        <Verlauf testid="tue-af-kaderwert" titel="Kaderwert" note={modell.kaderwertRang != null ? `Rang ${modell.kaderwertRang} der Liga` : "Marktwert aller Spieler"} art="wert" heute={kaderwert} saisons={fin.saisons} wert={(s) => s.kaderwert} saisonNr={saisonNr} />
        <Verlauf testid="tue-af-gehaelter" titel="Gehälter" note={`je Saison · ${modell.spielerZahl} Spieler`} art="gehalt" heute={gehalt} saisons={fin.saisons} wert={(s) => s.gehaelter} saisonNr={saisonNr} />
        <Verlauf testid="tue-af-kasse" titel="Kasse" note="Kontostand" art="kasse" heute={kasse} saisons={fin.saisons} wert={(s) => s.kasse} saisonNr={saisonNr} />
      </div>
      <div className="tue-afk__unten">
        <BcPanel className="tue-fp" titel="Saisonbilanz" kopfInhalt={<span className="tue-hinweis">abgeschlossene Saisons · Zahlen in C</span>} data-testid="tue-af-bilanz">
          {fin.saisons.length === 0 ? (
            <p className="tue-leer">
              Noch keine abgeschlossene Saison mitgeschrieben. Am Ende von Saison {saisonNr} stehen hier Einnahmen, Gehälter und Ablösen.
            </p>
          ) : (
            <table className="tue-af__tab">
              <thead>
                <tr>
                  <th>Saison</th>
                  <th>Einnahmen</th>
                  <th>Gehälter gezahlt</th>
                  <th>Ablösen erhalten</th>
                  <th>Ablösen gezahlt</th>
                  <th>Kasse am Ende</th>
                </tr>
              </thead>
              <tbody>
                {[...fin.saisons].reverse().map((s) => (
                  <tr key={s.saison}>
                    <td>S{s.saison}</td>
                    <td className="bc-t plus">{de(s.einnahmen)}</td>
                    <td className="bc-t minus">{de(s.gehaltGezahlt)}</td>
                    <td className="bc-t plus">{s.abloeseEin == null ? "—" : de(s.abloeseEin)}</td>
                    <td className="bc-t minus">{s.abloeseAus == null ? "—" : de(s.abloeseAus)}</td>
                    <td className="bc-t">{de(s.kasse)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </BcPanel>
        <BcPanel className="tue-fp" titel="Wohin das Gehalt geht" kopfInhalt={<span className="tue-hinweis">je Saison, teuerste zuerst</span>} data-testid="tue-af-teuerste">
          <div className="tue-af__liste">
            {fin.gehaelter.map((g) => (
              <button type="button" key={g.playerId} onClick={() => onOpenPlayer(g.playerId, g.activePlayerId)}>
                <Portrait src={g.portraitUrl} initials={g.portraitInitials} name={g.name} />
                <span>{g.name}</span>
                <i>
                  <b style={{ width: `${(g.bis / maxGehalt) * 100}%` }} />
                </i>
                <em className="bc-t">{g.text}</em>
              </button>
            ))}
          </div>
        </BcPanel>
      </div>
    </div>
  );
}
