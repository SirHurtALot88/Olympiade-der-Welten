"use client";

import { AwardEmblem, StufenZaehler } from "@/components/foundation/awards/AwardEmblem";
import { SPIELER_AWARDS } from "@/lib/awards/awards-katalog";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { Tafel, zahl } from "./bausteine";

/**
 * ACHIEVEMENTS (29.11., Mockup awards-historie-24-11.html „achievements"; Konzept 11.1 Nr. 9): EINE Ansicht je Spieler, keine Unterreiter.
 * Alle Awards der Laufbahn mit Stufen, die zwei Zaehler (Tagesbester, Teambester), „Mit dem Team“ und die Laufbahn je Saison.
 * Gezeigt = vergeben: gelesen wird nur das Archiv (`awardsVergabe` je Saison); die laufende Saison hat noch keine Awards.
 */
export function TabAchievements({ data }: { data: PlayerDetailDrawerData }) {
  const a = data.achievements;
  const gewonnen = new Set((a?.gruppen ?? []).map((g) => g.awardId));
  const gesamt = (a?.gesamt.gold ?? 0) + (a?.gesamt.silber ?? 0) + (a?.gesamt.bronze ?? 0);
  return (
    <div className="spr-tab awd-t" data-testid="spielerprofil-tab-achievements">
      <Tafel titel="Awards" klein={a?.hatVergabe ? `${gesamt} gewonnen · alles öffentlich` : "vergeben am Saisonende"} testId="spielerprofil-awards" rechts={a ? <StufenZaehler gold={a.gesamt.gold} silber={a.gesamt.silber} bronze={a.gesamt.bronze} /> : null}>
        {!a?.hatVergabe ? (
          <div className="awd-leer" data-testid="achievements-leer">
            <b>Noch keine Vergabe</b>
            Spieler-Awards werden am Saisonende vergeben, in Gold, Silber und Bronze. Bis dahin steht hier der Katalog; nichts ist vorläufig gebucht.
          </div>
        ) : null}
        <div className="awd-schrank" data-testid="achievements-schrank">
          {(a?.gruppen ?? []).map((g) => (
            <div key={g.awardId} className="awd-karte" data-testid={`achievement-${g.awardId}`}>
              <AwardEmblem emblem={g.emblem} stufe={g.besteStufe} label={g.label} groesse={3.4} />
              <h3>{g.label}</h3>
              <StufenZaehler gold={g.gold} silber={g.silber} bronze={g.bronze} klein />
              <span className="awd-saisons" title={g.eintraege.map((e) => `${e.saison}: ${e.text}`).join("\n")}>
                {g.eintraege.map((e) => e.saison).join(" · ")}
              </span>
            </div>
          ))}
          {SPIELER_AWARDS.filter((d) => !gewonnen.has(d.id)).map((d) => (
            <div key={d.id} className="awd-karte is-aus" title={d.kriterium} data-testid={`achievement-offen-${d.id}`}>
              <AwardEmblem emblem={d.emblem} stufe={1} label={d.label} groesse={3.4} aus />
              <h3>{d.label}</h3>
              <small>{d.vergeben ? d.kriterium : "Noch nicht vergeben: Datenquelle fehlt"}</small>
            </div>
          ))}
        </div>
      </Tafel>
      <div style={{ display: "grid", gridTemplateRows: "auto auto minmax(0, 1fr)", gap: "0.72em", minHeight: 0 }}>
        <div className="awd-zwei">
          <div className="awd-zahl" title="Spieltage, an denen er die meisten PP beider Ligen hatte (Gleiche zählen alle)">
            <small>Tagesbester</small>
            <strong>{a?.tagesbester ?? 0}</strong>
          </div>
          <div className="awd-zahl" title="Spieltage, an denen er die meisten PP seines Teams hatte">
            <small>Teambester</small>
            <strong>{a?.teambester ?? 0}</strong>
          </div>
        </div>
        <Tafel titel="Mit dem Team" klein="in seinen Vertragsjahren" testId="achievements-mit-dem-team">
          <div className="awd-zeile-team" style={{ display: "flex", alignItems: "center", gap: "0.8em" }}>
            <AwardEmblem emblem="meister" stufe={1} label="Meisterschale" groesse={2.4} aus={!a?.mitDemTeam.meister} />
            <b className="spr-t" style={{ fontSize: "1.4em" }}>{a?.mitDemTeam.meister ?? 0}</b>
            <span style={{ color: "var(--bc-leise)", fontSize: "0.85em" }}>Meisterschalen</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.8em" }}>
            <AwardEmblem emblem="medaille" stufe={1} label="Disziplin-Medaille" groesse={2.4} aus={!(a?.mitDemTeam.gold || a?.mitDemTeam.silber || a?.mitDemTeam.bronze)} />
            <StufenZaehler gold={a?.mitDemTeam.gold ?? 0} silber={a?.mitDemTeam.silber ?? 0} bronze={a?.mitDemTeam.bronze ?? 0} />
            <span style={{ color: "var(--bc-leise)", fontSize: "0.85em" }}>Disziplin-Medaillen</span>
          </div>
        </Tafel>
        <Tafel titel="Laufbahn" klein="Saison für Saison" testId="achievements-laufbahn">
          <div className="awd-lauf is-kopf">
            <span>Saison</span>
            <span>Team</span>
            <span>PP</span>
            <span>Tag · Team</span>
            <span>Awards</span>
          </div>
          {(a?.laufbahn ?? []).map((z) => (
            <div key={z.seasonId} className="awd-lauf">
              <span>{z.saison}</span>
              <span>{z.teamName ?? "—"}</span>
              <span>{zahl(z.pp, 1)}</span>
              <span>{z.tag} · {z.team}</span>
              <span>{z.awards > 0 ? z.awards : "–"}</span>
            </div>
          ))}
          {(a?.laufbahn ?? []).length === 0 ? <div className="spr-leer">Noch keine abgeschlossene Saison.</div> : null}
        </Tafel>
      </div>
    </div>
  );
}
