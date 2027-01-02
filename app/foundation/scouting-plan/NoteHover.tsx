"use client";

/**
 * DIE NOTE MIT BEGRÜNDUNG BEIM ÜBERFAHREN (24.12.): Note, Rat, Kurzmeinung, Punkte je Teil und die Summe. Auf der Karte öffnet ein Klick den Reiter „Bericht“.
 * Die Karte hängt über `HoverKarte` an der Seitenwurzel und wird darum von der Tabelle nie abgeschnitten; unten klappt sie nach oben.
 */
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import type { ScoutPlanSpieler } from "@/lib/scouting/scout-plan-ansicht";
import { SCOUT_NOTE_MAX, scoutNoteFarbe, type ScoutNoteTeilId } from "@/lib/scouting/scout-plan-note";

import { Note } from "./Werte";
import "./note-hover.css";

const TEIL: Record<ScoutNoteTeilId, string> = { staerke: "Stärke", team: "Bringt uns", kabine: "Kabine", zukunft: "Zukunft", alter: "Alter" };

function Karte({ s, klickt }: { s: ScoutPlanSpieler; klickt: boolean }) {
  const note = s.note;
  const farbe = scoutNoteFarbe(note?.stufe);
  const z = note?.zerlegung;
  return (
    <div className="sbh-innen">
      <div className="sbh-kopf">
        <b className={`sbh-note${farbe ? ` sbh-n-${farbe}` : ""}`}>{note?.text ?? "?"}</b>
        <div>
          <strong>{s.meinung.rat}</strong>
          {note ? <p>{note.grund}</p> : null}
          <p>{s.meinung.kurz}</p>
        </div>
      </div>
      {z ? (
        <>
          <div className="sbh-teile">
            {z.teile.map((t) => (
              <span key={t.id}>
                {TEIL[t.id]}
                <em className={t.punkte < 0 ? "sbh-ab" : "sbh-null"}>{t.id === "alter" ? `−${-t.punkte}` : `${t.punkte} von ${SCOUT_NOTE_MAX[t.id]}`}</em>
              </span>
            ))}
          </div>
          <div className="sbh-fuss">
            <span>
              Zusammen <b>{z.summe} Punkte{z.kappung ? "" : ` = ${note.text}`}</b>
              {z.kappung ? `, gekappt auf ${z.kappung.auf}: ${z.kappung.grund} = ${note.text}` : ""}
            </span>
            {klickt ? <i>Klick: ganzer Bericht ›</i> : null}
          </div>
        </>
      ) : (
        <div className="sbh-fuss">
          <span>Zu wenig gesehen für eine Note.</span>
          {klickt ? <i>Klick: ganzer Bericht ›</i> : null}
        </div>
      )}
    </div>
  );
}

/** Ohne `onOpen` (in Listenzeilen) zeigt die Note nur ihre Aufschlüsselung; der Klick gehört der Zeile und wählt aus. */
export function NoteHover({ s, gross, onOpen }: { s: ScoutPlanSpieler; gross?: boolean; onOpen?: () => void }) {
  return (
    <HoverKarte<HTMLButtonElement> inhalt={<Karte s={s} klickt={Boolean(onOpen)} />} klasse="sbh" ausrichtung="rechts">
      {(p) => (
        <button
          type="button"
          {...p}
          className="sp-notenknopf"
          aria-label={`Scout-Note ${s.note?.text ?? "keine"}${onOpen ? ": ganzen Bericht öffnen" : ""}`}
          onClick={
            onOpen
              ? (e) => {
                  e.stopPropagation();
                  onOpen();
                }
              : undefined
          }
          data-testid="scout-note-knopf"
        >
          <Note note={s.note} gross={gross} hinweis={false} />
        </button>
      )}
    </HoverKarte>
  );
}
