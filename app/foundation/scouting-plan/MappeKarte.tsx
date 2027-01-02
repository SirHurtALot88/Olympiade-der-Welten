"use client";

/** Rechte Spalte der Scout-Mappe (Skizze 10): der gewählte Spieler mit Note, Urteil, Werten, Kosten und den drei Wegen. Nur Spannen. */
import type { ReactNode } from "react";

import { BcIcon } from "@/components/foundation/broadcast";
import type { ScoutPlanSpieler, ScoutPlanWert } from "@/lib/scouting/scout-plan-ansicht";

import SpielerFoto from "./SpielerFoto";
import { NoteHover } from "./NoteHover";
import { Klasse, Ring, spanneText } from "./Werte";
import { urteilZeilen } from "./urteil-zeilen";
import { geldText, AchsenWert } from "./mappe-zellen";

function Zeile({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="spk-zeile">
      <span>{name}</span>
      {children}
    </div>
  );
}

const wertText = (w: ScoutPlanWert) => (w ? spanneText(w) : "?");

const Herz = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
    <path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0112 7.5 4.2 4.2 0 0119.5 10c0 5.4-7.5 10-7.5 10z" />
  </svg>
);

type Props = {
  s: ScoutPlanSpieler;
  onBericht: () => void;
  onProfil: () => void;
  onMarkt: (() => void) | null;
};

export default function MappeKarte({ s, onBericht, onProfil, onMarkt }: Props) {
  const zitat = s.meinung.rat === "Vergeben." ? `${s.meinung.rat} ${s.meinung.kurz}` : s.note?.grund ?? urteilZeilen(s.meinung).haupt;
  const verein = s.verein ?? "vereinslos";
  return (
    <>
      <div className="spk-koerper">
        <div className="spk-kopf">
          <SpielerFoto s={s} className="spk-bild sp-link" title="Profil öffnen" onClick={onProfil} />
          <div className="spk-wer">
            <button type="button" className="spk-name sp-link" title={`${s.name}: Profil öffnen`} onClick={onProfil}>{s.name}</button>
            <p>
              <Klasse klasse={s.klasse} />
              {s.alter != null ? `${s.alter} Jahre` : ""}
            </p>
            <p title={`${s.rasse} · ${verein}`}>{s.rasse} · {verein}{s.weltstar ? " · Weltstar" : ""}</p>
            <div className="spk-note">
              <NoteHover s={s} onOpen={onBericht} />
              <span title={`${s.wissen} % über ihn bekannt`}><Ring prozent={s.wissen} klein /></span>
            </div>
          </div>
        </div>
        <p className="spk-zitat" data-testid="scout-mappe-meinung">„{zitat}“</p>
        <div className="spk-achsen">
          {(["pow", "spe", "men", "soc"] as const).map((a) => (
            <div key={a} className={a}>
              <small>{a.toUpperCase()}</small>
              <AchsenWert wert={s.achsen[a]} />
            </div>
          ))}
        </div>
        <h3>Kosten</h3>
        <Zeile name="Marktwert"><b>{geldText(s.marktwert)} C</b></Zeile>
        <Zeile name="Gehalt">
          <b className={s.note ? `spk-urteil wk-${s.note.preis.farbe}` : undefined} title={s.note?.preis.text}>{geldText(s.gehalt)} C</b>
        </Zeile>
        {s.zuZahlen ? <Zeile name="Zu zahlen"><b title={s.zuZahlen.hover}>{s.zuZahlen.text}</b></Zeile> : null}
        <Zeile name="bezahlbar">
          <b className={s.bezahlbar ? "spk-ja" : "spk-nein"} title={s.bezahlbar ? "Gehalt und Ablöse passen heute in dein Geld." : "Gehalt oder Ablöse passen heute nicht in dein Geld."}>
            {s.bezahlbar ? "✓ ja" : "✕ noch nicht"}
          </b>
        </Zeile>
        <h3>Heute und morgen</h3>
        <Zeile name="Stärke heute"><b className="spk-heute">{wertText(s.staerke)}</b></Zeile>
        <Zeile name="kann werden"><b className="spk-morgen">{wertText(s.potenzial)}</b></Zeile>
        <h3>Passt er zu uns?</h3>
        <div className="spk-zeile spk-chemie">
          <Herz />
          <span>Chemie</span>
          {s.soeldner ? (
            <b title="Söldner: kommt für Geld auch in ein Team, das nicht zu ihm passt.">Söldner</b>
          ) : s.fit == null ? (
            <b>?</b>
          ) : (
            <b className={s.fit < 0 ? "spk-nein" : "spk-heute"} title="Wie gut er in unsere Kabine passt.">{Math.round(s.fit) > 0 ? "+" : ""}{Math.round(s.fit)}</b>
          )}
        </div>
      </div>
      <div className="spk-knoepfe">
        <button type="button" className="spk-gross" onClick={onBericht} data-testid="scout-mappe-ganzer-bericht"><BcIcon name="liste" />Ganzer Bericht</button>
        <button type="button" onClick={onProfil} data-testid="scout-mappe-zum-profil"><BcIcon name="team" />Profil</button>
        <button type="button" onClick={onMarkt ?? undefined} disabled={!onMarkt} title={onMarkt ? "Im Transfermarkt ansehen" : "Steht nicht im Transfermarkt: sein Klub bietet ihn gerade nicht an."} data-testid="scout-mappe-markt"><BcIcon name="fluss" />Markt</button>
      </div>
    </>
  );
}
