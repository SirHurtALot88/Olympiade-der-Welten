"use client";

/**
 * STECKBRIEF AM DRAFT-TISCH (24.12.): im Startdraft gibt es keine Vorsaison, deshalb steht statt „Leistung je Saison“, was das Team über den
 * Spieler weiß: Scout-Note, Alter, Stärke, Potenzial und seine besten Disziplinen mit dem Platz im eigenen Kader. Nur Bekanntes; im Nebel Spannen.
 */
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { kaestchenKlasseFuerStufe, type Stufe7 } from "@/lib/foundation/stufen-farbe";
import type { DraftSteckbrief } from "@/lib/market/transfermarkt-buy-service";
import type { SpielerSicht } from "@/lib/market/transfermarkt-sicht";
import type { TeamVorbereitung } from "@/lib/market/transfermarkt-kaderstaerke";
import { scoutNoteHinweis } from "@/lib/scouting/scout-plan-note";
import type { DraftScoutNote } from "./draft-scout-noten";

const BESTE_ANZAHL = 6;

type Spanne = { von: number; bis: number; exakt: boolean };

const spanneText = (s: { von: number; bis: number }) => (s.von === s.bis ? String(s.von) : `${s.von}–${s.bis}`);

/** Wert-Kästchen wie in der Scout-Mappe: Stufe nach der Mitte, im Nebel gestrichelt. */
function Wert({ wert, grenzen }: { wert: Spanne | null | undefined; grenzen: number[] | null | undefined }) {
  if (!wert) return <span className="wk wk-leer">?</span>;
  return <WertKaestchen wert={(wert.von + wert.bis) / 2} text={spanneText(wert)} nebel={!wert.exakt} skala="absolut" grenzen={grenzen ?? undefined} ohneHover />;
}

/** Note 1 blau, 2 grün, 3 gelb, 4 orange, 5 und 6 rot (dieselbe Zuordnung wie in PR #3225, `scoutNoteFarbe`). */
const NOTEN_STUFE: readonly Stufe7[] = [1, 3, 4, 5, 7, 7];

/** Platz im eigenen Kader, wenn er dazukäme: aus dem gezeigten Bereich, also bei Unschärfe „2.–3.“. */
export function platzImKader(eigene: readonly number[], von: number, bis: number): { text: string; von: number; bis: number; gesamt: number } {
  const best = 1 + eigene.filter((w) => w > bis).length;
  const schlecht = 1 + eigene.filter((w) => w > von).length;
  return { text: best === schlecht ? `${best}.` : `${best}.–${schlecht}.`, von: best, bis: schlecht, gesamt: eigene.length + 1 };
}

export function DraftSteckbriefSpalte({
  steckbrief,
  note,
  sicht,
  vorbereitung,
  disziplinNamen,
}: {
  steckbrief: DraftSteckbrief | null;
  note: DraftScoutNote | undefined;
  sicht: SpielerSicht;
  vorbereitung: TeamVorbereitung | null;
  disziplinNamen: Record<string, string>;
}) {
  const beste = Object.entries(sicht.disziplinen)
    .filter(([, w]) => w.schaetzung != null && w.von != null && w.bis != null)
    .sort((a, b) => (b[1].schaetzung as number) - (a[1].schaetzung as number))
    .slice(0, BESTE_ANZAHL);
  return (
    <div className="tisch-leistung" data-testid="tisch-steckbrief">
      <div className="dsp">
        <h4>Steckbrief</h4>
        {note ? (
          <div className="gz" data-testid="steckbrief-scout" title={note.note ? scoutNoteHinweis(note.note) : "Zu wenig gesehen für eine Note."}>
            <span>Scout: {note.urteil.wort}</span>
            <b className="t">
              <span className={`wk ${note.note ? kaestchenKlasseFuerStufe(NOTEN_STUFE[note.note.stufe - 1] ?? 7) : "wk-leer"}`}>{note.note?.text ?? "?"}</span>
              {note.note ? <small>{note.note.sicher}</small> : null}
            </b>
          </div>
        ) : null}
        {note ? <p className="hin">{note.urteil.satz}</p> : null}
        <div className="gz" data-testid="steckbrief-alter">
          <span>Alter</span>
          <b className="t">
            {steckbrief?.alter ?? "?"}
            {steckbrief?.alterWort ? <small>{steckbrief.alterWort}</small> : null}
          </b>
        </div>
        <div className="gz" data-testid="steckbrief-staerke">
          <span>Stärke heute</span>
          <b className="t">
            <Wert wert={steckbrief?.staerke} grenzen={steckbrief?.grenzen.staerke} />
          </b>
        </div>
        <div className="gz" data-testid="steckbrief-potenzial">
          <span>Potenzial</span>
          <b className="t">
            <Wert wert={steckbrief?.potenzial} grenzen={steckbrief?.grenzen.potenzial} />
          </b>
        </div>
        <h4>Beste Disziplinen</h4>
        <table className="lt" data-testid="steckbrief-disziplinen">
          <thead>
            <tr>
              <th>Disziplin</th>
              <th>Eignung</th>
              <th title="Platz unter deinen Spielern in dieser Disziplin, wenn er dazukommt">Platz bei dir</th>
            </tr>
          </thead>
          <tbody>
            {beste.map(([id, w]) => {
              const platz = vorbereitung ? platzImKader(vorbereitung.werte[id] ?? [], w.von as number, w.bis as number) : null;
              return (
                <tr key={id}>
                  <td>{disziplinNamen[id] ?? id}</td>
                  <td className="t">
                    <Wert wert={{ von: w.von as number, bis: w.bis as number, exakt: w.von === w.bis }} grenzen={steckbrief?.grenzen.disziplin} />
                  </td>
                  <td className="t" style={platz && platz.von <= 6 ? { color: "var(--gut)" } : undefined}>
                    {platz ? platz.text : "—"}
                    {platz ? <small>/{platz.gesamt}</small> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
