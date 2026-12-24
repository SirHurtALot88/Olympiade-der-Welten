"use client";

/** Der Spielerbericht: was das Team heute weiß (Attribute „?“, dann Spanne, dann Zahl; Farbe nach der Mitte der Spanne). */
import type { ScoutPlanBericht } from "@/lib/scouting/scout-plan-ansicht";

import { spielerBild } from "./ScoutPlanSeite";
import { Fit, Geld, Klasse, Note, Ring, Wert, type GeldMax } from "./Werte";

const KURZ: Record<string, string> = {
  power: "POW", health: "HEA", stamina: "STA", intelligence: "INT", awareness: "AWA", determination: "DET",
  speed: "SPD", dexterity: "DEX", charisma: "CHA", will: "WIL", spirit: "SPI", torment: "TOR",
};
const BEREICH: Record<string, string> = { power: "pow", speed: "spe", mental: "men", social: "soc" };

export default function SpielerKarte({ bericht, onOpenPlayer, urteil, geldMax }: { bericht: ScoutPlanBericht; onOpenPlayer: (id: string) => void; urteil?: boolean; geldMax: GeldMax }) {
  const s = bericht.spieler;
  return (
    <>
      <div className="sp-kopf">
        <img src={spielerBild(s)} alt="" className="sp-link" title="Profil öffnen" onClick={() => onOpenPlayer(s.id)} />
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
        <div className="sp-zeugnis">
          <div><span className="sp-gk">Scout-Note</span><Note note={s.note} gross /></div>
          <div className={`sp-urteil ${s.urteil.ton}`}>
            <b>{s.urteil.wort}</b>
            {s.note && (s.note.hebt.length > 0 || s.note.drueckt.length > 0) ? null : <span>{s.urteil.satz}</span>}
            {s.note?.hebt.length ? <small className="hebt">▲ {s.note.hebt.join(", ")}</small> : null}
            {s.note?.drueckt.length ? <small className="drueckt">▼ {s.note.drueckt.join(", ")}</small> : null}
          </div>
        </div>
      ) : null}
      <div className="sp-werte">
        <div><span className="sp-gk">Stärke</span><Wert wert={s.staerke} /></div>
        <div><span className="sp-gk">Potenzial</span><Wert wert={s.potenzial} /></div>
        <div><span className="sp-gk">Marktwert C</span><Geld wert={s.marktwert} max={geldMax.marktwert} /></div>
        <div><span className="sp-gk">Gehalt C</span><Geld wert={s.gehalt} max={geldMax.gehalt} urteil={s.note?.preis} /></div>
        {(["pow", "spe", "men", "soc"] as const).map((a) => (
          <div key={a}><span className={`sp-gk kf ${a}`}>{a.toUpperCase()}</span><Wert wert={s.achsen[a]} /></div>
        ))}
      </div>
      <div className="sp-attr">
        {bericht.attribute.map((x) => (
          <div key={x.key}><small>{KURZ[x.key] ?? x.key}</small><Wert wert={x.wert} /></div>
        ))}
      </div>
      <div className="sp-dis">
        {bericht.disziplinen.map((d) => (
          <div key={d.id} className={BEREICH[d.kategorie] ?? ""} title={d.name}><small>{d.name}</small><Wert wert={d.wert} /></div>
        ))}
      </div>
      <p className="sp-hinweis">Ein Wert geht von <b>„?“</b> über eine Spanne (gestrichelt) zur genauen Zahl. Die Farbe folgt der Mitte, der wahre Wert kann überall darin liegen.</p>
    </>
  );
}
