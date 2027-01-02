"use client";

/**
 * „Deine Ansage“ (27.12., P8; Saison-Mockup Ansicht 3, linke Spalte). Zeigt nur, was der Hook rechnet; die Folgen stehen vor
 * dem Klick an jedem Vorschlag, gebucht wird genau das (lib/ansage/ansage.ts).
 */
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { ANSAGE_EINSATZ, type AnsageVorschlag } from "@/lib/ansage/ansage";
import { SpielerLink } from "@/components/foundation/broadcast";

export type AnsageAnzeige = {
  vorschlaege: Array<AnsageVorschlag & { bild: string | null }>;
  /** Schlüssel der Wahl („disziplin:…“, „spieler:…“, „nichts“), `null` = noch nichts gewählt. */
  gewaehlt: string | null;
  offen: boolean;
  mitFans: boolean;
  /** Die Ansage des Gegners (nur KI), eine Zeile. */
  gegner: string | null;
  /** Ausgang der Ansage vom letzten Spieltag. */
  letzte: { spieltag: number; geklappt: boolean | null; titel: string; text: string; fans: number; team: number } | null;
  onWahl: (schluessel: string) => void;
};

const zahl = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "±0");

function folgeText(fans: number, team: number, mitFans: boolean): string {
  const teile = [mitFans ? `Fans ${zahl(fans)}` : null, team !== 0 ? `Team ${zahl(team)}` : null].filter(Boolean);
  return teile.length ? teile.join(", ") : "nichts";
}

function Laune({ wer, wort, wert }: { wer: string; wort: string; wert: number }) {
  return (
    <p className={wert > 0 ? "is-gut" : "is-schlecht"}>
      <span>{wer}</span>
      <b>
        {wort} {zahl(wert)}
      </b>
    </p>
  );
}

export function AnsageListe({ a }: { a: AnsageAnzeige }) {
  const gesperrt = !a.offen;
  return (
    <>
      {a.gegner ? <p className="skal-gegneransage">{a.gegner}</p> : null}
      <div className={`skal-ansagen${a.gewaehlt ? " is-gewaehlt" : ""}`} role="group" aria-label="Drei Ansagen">
        {a.vorschlaege.map((v) => {
          const e = ANSAGE_EINSATZ[v.mut];
          return (
            <button
              type="button"
              key={v.schluessel}
              className={`skal-ansage is-mut-${v.mut}`}
              aria-pressed={a.gewaehlt === v.schluessel}
              disabled={gesperrt && a.gewaehlt !== v.schluessel}
              data-testid={`ansage-${v.art}`}
              onClick={() => !gesperrt && a.onWahl(v.schluessel)}
            >
              <span className="skal-ansagebild">
                {v.art === "disziplin" ? (
                  <DisziplinIkon disciplineId={v.disciplineId} label={v.titel} size="3.6em" rand="0" />
                ) : v.bild ? (
                  <SpielerLink id={v.playerId} als="span" className="skal-bildlink">
                    <OptimizedMediaImage src={v.bild} alt="" className="skal-ansageportrait" loading="eager" fallback={<span className="skal-ansageportrait skal-leer">?</span>} />
                  </SpielerLink>
                ) : (
                  <span className="skal-ansageportrait skal-leer">?</span>
                )}
              </span>
              <span className="skal-ansagetext">
                <b>{v.titel}</b>
                <small>
                  {v.unter} <i>{v.mutWort}</i>
                </small>
                <small className="skal-ansagefolge">
                  <span className="is-gut">Klappt: {folgeText(e.fans, e.team, a.mitFans)}</span>
                  <span className="is-schlecht">Schief: {folgeText(e.fansSchief, e.teamSchief, a.mitFans)}</span>
                </small>
              </span>
            </button>
          );
        })}
        <button
          type="button"
          className="skal-ansage is-still"
          aria-pressed={a.gewaehlt === "nichts"}
          disabled={gesperrt && a.gewaehlt !== "nichts"}
          data-testid="ansage-nichts"
          onClick={() => !gesperrt && a.onWahl("nichts")}
        >
          Heute sage ich nichts
        </button>
      </div>
      <p className="skal-ansagehinweis" data-testid="ansage-hinweis">
        {!a.offen
          ? "Die Ansage für heute ist zu."
          : a.gewaehlt === "nichts"
            ? "Auch gut. Dann redet heute nur die Arena."
            : a.gewaehlt
              ? "Steht. Bis du in die Arena gehst, kannst du noch wechseln."
              : "Klappt es, feiern dich alle. Geht es schief, steht es in der Zeitung. Punkte gibt es dafür nie."}
      </p>
      {a.letzte ? (
        <div className="skal-blatt" data-testid="ansage-letzte">
          <span>Der Arenabote nach Spieltag {a.letzte.spieltag}</span>
          <b>{a.letzte.titel}</b>
          <p>{a.letzte.text}</p>
        </div>
      ) : null}
      {a.letzte && a.letzte.geklappt != null ? (
        <div className="skal-launen" data-testid="ansage-launen">
          {a.mitFans && a.letzte.fans !== 0 ? <Laune wer="Fans" wort={a.letzte.fans > 0 ? "froh" : "sauer"} wert={a.letzte.fans} /> : null}
          {a.letzte.team !== 0 ? <Laune wer="Team" wort={a.letzte.team > 0 ? "stolz" : "geknickt"} wert={a.letzte.team} /> : null}
        </div>
      ) : null}
    </>
  );
}
