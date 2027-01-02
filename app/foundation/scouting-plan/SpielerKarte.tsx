"use client";

/** Der Spielerbericht: was das Team heute weiß (Attribute „?“, dann Spanne, dann Zahl; Farbe nach der Mitte der Spanne). */
import { bereichFarbTip } from "@/lib/foundation/bereich-relativ";
import type { ScoutPlanBericht, ScoutPlanSpieler } from "@/lib/scouting/scout-plan-ansicht";

import SpielerFoto from "./SpielerFoto";
import { urteilZeilen } from "./urteil-zeilen";
import { NoteHover } from "./NoteHover";
import { Fit, Geld, Klasse, Ring, Wert, type GeldMax } from "./Werte";

/** `*Wort*` in den Sätzen ist fett. */
function Fett({ text }: { text: string }) {
  return <>{text.split(/\*([^*]+)\*/g).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))}</>;
}

const KURZ: Record<string, string> = {
  power: "POW", health: "HEA", stamina: "STA", intelligence: "INT", awareness: "AWA", determination: "DET",
  speed: "SPD", dexterity: "DEX", charisma: "CHA", will: "WIL", spirit: "SPI", torment: "TOR",
};
const BEREICH: Record<string, string> = { power: "pow", speed: "spe", mental: "men", social: "soc" };

/** `spieler` ist die Zeile aus der Liste: sie steht sofort da, `bericht` (Attribute, Disziplinen) folgt, sobald die Akte da ist. */
export default function SpielerKarte({ spieler, bericht, onOpenPlayer, urteil, geldMax }: { spieler: ScoutPlanSpieler; bericht: ScoutPlanBericht | null; onOpenPlayer: (id: string) => void; urteil?: boolean; geldMax: GeldMax }) {
  const s = bericht?.spieler ?? spieler;
  return (
    <>
      <div className="sp-kopf">
        <SpielerFoto s={s} className="sp-link" title="Profil öffnen" onClick={() => onOpenPlayer(s.id)} />
        <div>
          <button type="button" className="sp-name sp-link" title="Profil öffnen" onClick={() => onOpenPlayer(s.id)}>{s.name}</button>
          <p>
            <Klasse klasse={s.klasse} />
            {s.rasse}
            {s.alter != null ? ` · ${s.alter} Jahre` : ""}
          </p>
          <p><Fit s={s} wort />{s.weltstar ? " · Weltstar" : ""}</p>
        </div>
        <Ring prozent={s.wissen} />
      </div>
      {urteil ? (
        <>
          <div className="sp-zeugnis">
            <div><span className="sp-gk">Scout-Note</span><NoteHover s={s} gross onOpen={() => onOpenPlayer(s.id)} /></div>
            <div className="sp-urteil">
              <b>{urteilZeilen(s.meinung).haupt}</b>
              {urteilZeilen(s.meinung).haupt !== s.meinung.rat ? <span>{s.meinung.rat}</span> : null}
              {s.note ? <span>{s.note.grund}</span> : bericht?.begruendung.verstaerkung.some((d) => d.hilft != null) ? <span>Verstärkt uns in {bericht.begruendung.verstaerkung.filter((d) => d.hilft).length} Disziplinen</span> : null}
            </div>
          </div>
          <div className="sp-meinung" data-testid="scout-mappe-meinung">
            {s.meinung.absaetze.map((t) => (
              <p key={t}>
                <Fett text={t} />
              </p>
            ))}
          </div>
          <button type="button" className="sp-ganz" onClick={() => onOpenPlayer(s.id)} data-testid="scout-mappe-ganzer-bericht">Ganzer Bericht ›</button>
        </>
      ) : null}
      <div className="sp-werte">
        <div><span className="sp-gk">Stärke</span><Wert wert={s.staerke} /></div>
        <div><span className="sp-gk">Potenzial</span><Wert wert={s.potenzial} /></div>
        <div><span className="sp-gk">Marktwert C</span><Geld wert={s.marktwert} max={geldMax.marktwert} /></div>
        <div><span className="sp-gk">Gehalt C</span><Geld wert={s.gehalt} max={geldMax.gehalt} urteil={s.note?.preis} /></div>
        {(["pow", "spe", "men", "soc"] as const).map((a) => (
          <div key={a}><span className={`sp-gk kf ${a}`}>{a.toUpperCase()}</span><Wert wert={s.achsen[a]} tip={bereichFarbTip()} /></div>
        ))}
      </div>
      {bericht ? null : <p className="sp-leer">Der Scout holt die Akte …</p>}
      <div className="sp-attr">
        {bericht?.attribute.map((x) => (
          <div key={x.key}><small>{KURZ[x.key] ?? x.key}</small><Wert wert={x.wert} /></div>
        ))}
      </div>
      <div className="sp-dis">
        {bericht?.disziplinen.map((d) => (
          <div key={d.id} className={BEREICH[d.kategorie] ?? ""} title={d.name}><small>{d.name}</small><Wert wert={d.wert} /></div>
        ))}
      </div>
      <p className="sp-hinweis">Ein Wert geht von <b>„?“</b> über eine Spanne (gestrichelt) zur genauen Zahl. Die Farbe folgt der Mitte, der wahre Wert kann überall darin liegen.</p>
    </>
  );
}
