"use client";

import { pronomen } from "@/lib/text/pronomen";
import { AwardEmblem, StufenZaehler } from "@/components/foundation/awards/AwardEmblem";
import HistorieStapel from "@/components/foundation/historie/HistorieStapel";
import { SPIELER_AWARDS, STUFEN_NAME } from "@/lib/awards/awards-katalog";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { Tafel, zahl } from "./bausteine";

const FARBEN = [
  { key: "pow", name: "Power", farbe: "#e8695c" },
  { key: "spe", name: "Speed", farbe: "#5fcf8f" },
  { key: "men", name: "Mental", farbe: "#6aa9ff" },
  { key: "soc", name: "Social", farbe: "#f0c35a" },
] as const;

/**
 * AWARDS IM SPIELERPROFIL (29.11., Mockup awards-historie-24-11.html „achievements“; Konzept 11.1 Nr. 9): EINE Ansicht je Spieler.
 * Links grosse Karten je Award und Stufe mit Zaehler, darunter die Leiste (Tagesbester, Teambester, Mit dem Team); rechts Laufbahn je Saison
 * und PP je Saison nach Farbe. Gezeigt = vergeben: gelesen wird nur das Archiv (`awardsVergabe` je Saison, Spieler-Schnappschuss).
 */
export function TabAchievements({ data }: { data: PlayerDetailDrawerData }) {
  const a = data.achievements;
  const gewonnen = new Set((a?.gruppen ?? []).map((g) => g.awardId));
  const gesamt = (a?.gesamt.gold ?? 0) + (a?.gesamt.silber ?? 0) + (a?.gesamt.bronze ?? 0);
  const chronologisch = [...(a?.laufbahn ?? [])].reverse();
  const stapel = chronologisch.map((z) => ({
    label: z.saison,
    teile: z.farben ? FARBEN.map((f) => ({ name: f.name, wert: z.farben![f.key], farbe: f.farbe })) : [],
  }));
  return (
    <div className="spr-tab awd-t" data-testid="spielerprofil-tab-achievements">
      <Tafel titel="Awards" klein={a?.hatVergabe ? `${gesamt} gewonnen · Gold zuerst · alles öffentlich` : "vergeben am Saisonende"} testId="spielerprofil-awards" koerperClass="awd-koerper" rechts={a ? <StufenZaehler gold={a.gesamt.gold} silber={a.gesamt.silber} bronze={a.gesamt.bronze} /> : null}>
        {!a?.hatVergabe ? (
          <div className="awd-leer" data-testid="achievements-leer">
            <b>Noch keine Vergabe</b>
            Spieler-Awards werden am Saisonende vergeben, in Gold, Silber und Bronze. Bis dahin steht hier der Katalog; nichts ist vorläufig gebucht.
          </div>
        ) : null}
        <div className="awd-gross" data-testid="achievements-schrank">
          {(a?.karten ?? []).map((k) => (
            <div key={`${k.awardId}-${k.stufe}`} className={`awd-gk s${k.stufe}`} data-testid={`achievement-${k.awardId}`} title={`${k.label} · ${STUFEN_NAME[k.stufe]} · ${k.text}`}>
              {k.n > 1 ? <i className="awd-n">×{k.n}</i> : null}
              <AwardEmblem emblem={k.emblem} stufe={k.stufe} label={k.label} groesse={6.2} />
              <h3>{k.label}</h3>
              <b className="awd-st">{STUFEN_NAME[k.stufe]} · {k.saisons.join(" ")}</b>
              <small>{k.text}</small>
            </div>
          ))}
        </div>
        <div className="awd-katalog" data-testid="achievements-katalog">
          <span className="awd-kt">Katalog, noch nicht gewonnen</span>
          {SPIELER_AWARDS.filter((d) => !gewonnen.has(d.id)).map((d) => (
            <span key={d.id} className="awd-kk" title={`${d.label}: ${d.vergeben ? d.kriterium : "Noch nicht vergeben, Datenquelle fehlt"}`} data-testid={`achievement-offen-${d.id}`}>
              <AwardEmblem emblem={d.emblem} stufe={1} label={d.label} groesse={1.9} aus />
              {d.label}
            </span>
          ))}
        </div>
        <div className="awd-leiste" data-testid="achievements-leiste">
          <div title={`Spieltage, an denen ${pronomen(data.gender).er} die meisten PP beider Ligen hatte (Gleiche zählen alle)`}>
            <strong>{a?.tagesbester ?? 0}×</strong>
            <span><b>Tagesbester</b><small>Bester eines Spieltags</small></span>
          </div>
          <div title={`Spieltage, an denen ${pronomen(data.gender).er} die meisten PP ${pronomen(data.gender).sein("es")} Teams hatte`}>
            <strong>{a?.teambester ?? 0}×</strong>
            <span><b>Teambester</b><small>Bester im eigenen Team</small></span>
          </div>
          <div data-testid="achievements-mit-dem-team">
            <AwardEmblem emblem="meister" stufe={1} label="Meisterschale" groesse={2.6} aus={!a?.mitDemTeam.meister} />
            <span><b>Mit dem Team</b><small>Meisterschalen in {pronomen(data.gender).sein("en")} Vertragsjahren</small></span>
            <strong>{a?.mitDemTeam.meister ?? 0}</strong>
          </div>
          <div>
            <AwardEmblem emblem="medaille" stufe={1} label="Disziplin-Medaille" groesse={2.6} aus={!(a?.mitDemTeam.gold || a?.mitDemTeam.silber || a?.mitDemTeam.bronze)} />
            <span><b>Mit dem Team</b><small>Disziplin-Medaillen</small></span>
            <StufenZaehler gold={a?.mitDemTeam.gold ?? 0} silber={a?.mitDemTeam.silber ?? 0} bronze={a?.mitDemTeam.bronze ?? 0} />
          </div>
        </div>
      </Tafel>
      <div className="awd-rechts">
        <Tafel titel="Laufbahn" klein="je Saison" testId="achievements-laufbahn" koerperClass="awd-lb">
          <div className="awd-lauf is-kopf">
            <span>Saison</span>
            <span>Team</span>
            <span>Eins.</span>
            <span>PP</span>
            <span>Tag · Team</span>
            <span>OVR</span>
            <span>Awards</span>
          </div>
          {(a?.laufbahn ?? []).map((z) => (
            <div key={z.seasonId} className="awd-lauf">
              <span>{z.saison}</span>
              <span>{z.teamName ?? "—"}</span>
              <span>{z.einsaetze ?? "—"}</span>
              <span>{zahl(z.pp, 1)}</span>
              <span>{z.tag} · {z.team}</span>
              <span>{z.ovr != null ? zahl(z.ovr, 0) : "—"}{z.ovrAenderung != null ? <small className={z.ovrAenderung >= 0 ? "plus" : "minus"}>{z.ovrAenderung >= 0 ? "+" : "−"}{Math.abs(z.ovrAenderung).toLocaleString("de-DE")}</small> : null}</span>
              <span className="awd-ic">
                {z.icons.slice(0, 4).map((ic, i) => (
                  <AwardEmblem key={i} emblem={ic.emblem} stufe={ic.stufe} label={ic.label} groesse={1.5} />
                ))}
                {z.icons.length > 4 ? <small>+{z.icons.length - 4}</small> : null}
                {z.icons.length === 0 ? "–" : null}
              </span>
            </div>
          ))}
          {(a?.laufbahn ?? []).length === 0 ? <div className="spr-leer">Noch keine abgeschlossene Saison.</div> : null}
        </Tafel>
        <Tafel titel="PP je Saison" klein="nach Farbe der Disziplinen" testId="achievements-pp-farbe" rechts={<span className="awd-leg">{FARBEN.map((f) => (<span key={f.key}><i style={{ background: f.farbe }} />{f.name}</span>))}</span>}>
          <div className="awd-stapel">
            {stapel.length > 0 ? <HistorieStapel spalten={stapel} hoehe={190} /> : <div className="spr-leer">Noch keine abgeschlossene Saison.</div>}
          </div>
        </Tafel>
      </div>
    </div>
  );
}
