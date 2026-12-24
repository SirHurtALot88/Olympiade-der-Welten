"use client";

/**
 * DIE NOTE MIT BEGRÜNDUNG BEIM ÜBERFAHREN (24.12.): Note, Rat, Kurzmeinung, Punkte je Teil und die Summe. Ein Klick öffnet den Reiter „Bericht“.
 * Die Karte hängt über `HoverKarte` an der Seitenwurzel und wird darum von der Tabelle nie abgeschnitten; unten klappt sie nach oben.
 */
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import type { ScoutPlanSpieler } from "@/lib/scouting/scout-plan-ansicht";
import { scoutNoteFarbe, type ScoutNoteTeilId } from "@/lib/scouting/scout-plan-note";

import { Note } from "./Werte";
import "./note-hover.css";

const TEIL: Record<ScoutNoteTeilId, string> = { staerke: "Stärke", preis: "Preis", team: "Team", zukunft: "Zukunft", alter: "Alter" };

function Karte({ s }: { s: ScoutPlanSpieler }) {
  const note = s.note;
  const farbe = scoutNoteFarbe(note?.stufe);
  const z = note?.zerlegung;
  return (
    <div className="sbh-innen">
      <div className="sbh-kopf">
        <b className={`sbh-note${farbe ? ` sbh-n-${farbe}` : ""}`}>{note?.text ?? "?"}</b>
        <div>
          <strong>{s.meinung.rat}</strong>
          <p>{s.meinung.kurz}</p>
        </div>
      </div>
      {z ? (
        <>
          <div className="sbh-teile">
            {z.teile.map((t) => (
              <span key={t.id}>
                {TEIL[t.id]}
                <em className={t.punkte > 0 ? "sbh-auf" : t.punkte < 0 ? "sbh-ab" : "sbh-null"}>{t.punkte > 0 ? `▲ +${t.punkte}` : t.punkte < 0 ? `▼ −${-t.punkte}` : "± 0"}</em>
              </span>
            ))}
          </div>
          <div className="sbh-fuss">
            <span>
              50 zum Start, zusammen <b>{z.summe} Punkte{z.kappung ? "" : ` = ${note.text}`}</b>
              {z.kappung ? `, gekappt auf ${z.kappung.auf}: ${z.kappung.grund} = ${note.text}` : ""}
            </span>
            <i>Klick: ganzer Bericht ›</i>
          </div>
        </>
      ) : (
        <div className="sbh-fuss">
          <span>Zu wenig gesehen für eine Note.</span>
          <i>Klick: ganzer Bericht ›</i>
        </div>
      )}
    </div>
  );
}

export function NoteHover({ s, gross, onOpen }: { s: ScoutPlanSpieler; gross?: boolean; onOpen: () => void }) {
  return (
    <HoverKarte<HTMLButtonElement> inhalt={<Karte s={s} />} klasse="sbh" ausrichtung="rechts">
      {(p) => (
        <button
          type="button"
          {...p}
          className="sp-notenknopf"
          aria-label={`Scout-Note ${s.note?.text ?? "keine"}: ganzen Bericht öffnen`}
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
          data-testid="scout-note-knopf"
        >
          <Note note={s.note} gross={gross} hinweis={false} />
        </button>
      )}
    </HoverKarte>
  );
}
