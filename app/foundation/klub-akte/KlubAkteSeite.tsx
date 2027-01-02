"use client";

/**
 * KLUB-AKTE (27.12., Paket KM1). Vorlage: Mockup `5-klub-akte` / `5b-feind` (Transfermarkt und Klubbeziehungen).
 * Links „Wie wir stehen“, in der Mitte der Manager und was bei ihm hängen geblieben ist, rechts was das heute bewirkt.
 * Reine Leseseite, alles aus `lib/klub/klub-akte-modell.ts`; es steht nur, was wirklich passiert ist.
 */
import { gewuenschteKlubAkteWahl, merkeKlubAkteWahl } from "@/lib/foundation/klub-akte-ruf";
import { useEffect, useMemo, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { baueKlubAkte, baueKlubAkteDetail, kurzeKlubListe, type KlubAkteDetail, type KlubAkteZeile } from "@/lib/klub/klub-akte-modell";
import type { KlubStufe } from "@/lib/klub/klub-beziehung";
import { oeffneKlubGespraech } from "@/lib/foundation/klub-gespraech-ruf";
import { oeffneLeihe } from "@/lib/foundation/leihe-ruf";
import { angebotsTischMoeglich, oeffneAngebotsTisch } from "@/lib/foundation/angebots-tisch-ruf";
import { oeffneSpielerProfil } from "@/lib/foundation/profil-ruf";
import { SpielerBildLink, TeamBildLink } from "@/app/foundation/shared/ProfilBild";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

import "@/components/foundation/broadcast/broadcast.css";
import "./klub-akte.css";

export type KlubAkteSeiteProps = {
  gameState: GameState;
  meinTeamId: string | null | undefined;
  onOpenTeam: (teamId: string) => void;
  onOpenMarkt: () => void;
  /** Antwort auf einen Anruf; gibt den Grund zurück, wenn es nicht geht. */
  onAntwort: (gegenTeamId: string, anrufId: string, ja: boolean) => Promise<string | null>;
};

const STUFEN_KLASSE: Record<KlubStufe, string> = {
  befreundet: "freund",
  "gut bekannt": "bekannt",
  neutral: "neutral",
  angespannt: "angespannt",
  verfeindet: "feind",
};

function Wappen({ logo, name }: { logo: KlubAkteZeile["logo"]; name: string }) {
  return <OptimizedMediaImage src={logo.src} alt="" className="kakte-wappen" onErrorClassName="kakte-wappen kakte-initialen" fallbackLabel={logo.initials} title={name} />;
}

function Klubzeile({ klub, aktiv, onWaehle }: { klub: KlubAkteZeile; aktiv: boolean; onWaehle: () => void }) {
  return (
    <button type="button" className={`kakte-zeile${aktiv ? " an" : ""}${klub.mitspieler ? " mensch" : ""}`} onClick={onWaehle} aria-pressed={aktiv}>
      <Wappen logo={klub.logo} name={klub.name} />
      <span className="kakte-zeile-text">
        <b>{klub.name}</b>
        <span>{klub.manager}</span>
      </span>
      {klub.anruft ? <i className="kakte-klingelt">ruft an</i> : null}
      <em className={klub.mitspieler ? "neutral" : STUFEN_KLASSE[klub.stufe]}>{klub.mitspieler ? "Mitspieler" : klub.stufe}</em>
    </button>
  );
}

function Manager({ detail }: { detail: KlubAkteDetail }) {
  return (
    <section className="kakte-mitte" aria-label={detail.manager}>
      <div className={`kakte-bild${detail.portraet ? "" : " ohne"}`}>
        {detail.portraet ? (
          <OptimizedMediaImage src={detail.portraet} alt="" className="kakte-portraet" loading="eager" fetchPriority="high" fallback={<Wappen logo={detail.logo} name={detail.name} />} />
        ) : (
          <Wappen logo={detail.logo} name={detail.name} />
        )}
        <div className="kakte-namen">
          <h2>{detail.manager}</h2>
          {detail.charakterSatz ? <p>{detail.charakterSatz}</p> : null}
          <span>{detail.stationSatz}</span>
        </div>
      </div>
      <div className="kakte-unten">
        {detail.zitat ? <blockquote>„{detail.zitat}“</blockquote> : null}
        <h3>Das ist hängen geblieben</h3>
        {detail.mitspieler ? (
          <p className="kakte-leer">Mit Menschen redet man selbst. Hier merkt sich nur die KI etwas.</p>
        ) : detail.erinnerungen.length === 0 ? (
          <p className="kakte-leer">Noch nichts. Ihr habt bisher nichts miteinander ausgemacht.</p>
        ) : (
          <ul>
            {detail.erinnerungen.map((e) => (
              <li key={e.id} className={e.gut ? "gut" : "schlecht"}>
                <b>{e.text}</b>
                <span>{e.wann}</span>
              </li>
            ))}
          </ul>
        )}
        {detail.mitspieler ? null : <p className="kakte-fuss">Wechselt ein Manager den Klub, nimmt er seine Erinnerungen mit.</p>}
      </div>
    </section>
  );
}

export default function KlubAkteSeite({ gameState, meinTeamId, onOpenTeam, onOpenMarkt, onAntwort }: KlubAkteSeiteProps) {
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [wahl, setWahl] = useSeitenStand<string | null>("klubAkte:wahl", gewuenschteKlubAkteWahl);
  useEffect(() => merkeKlubAkteWahl(null), []);
  const [alle, setAlle] = useState(false);
  const modell = useMemo(() => (meinTeamId ? baueKlubAkte(gameState, meinTeamId) : null), [gameState, meinTeamId]);
  const liste = useMemo(() => (modell ? (alle ? modell.klubs : kurzeKlubListe(modell.klubs)) : []), [modell, alle]);
  const gewaehlt = modell?.klubs.some((k) => k.teamId === wahl) ? wahl! : (liste[0]?.teamId ?? null);
  const detail = useMemo(
    () => (meinTeamId && gewaehlt ? baueKlubAkteDetail(gameState, meinTeamId, gewaehlt) : null),
    [gameState, meinTeamId, gewaehlt],
  );

  if (!modell || !detail) {
    return <p className="kakte-kein">Ohne eigenes Team gibt es keine Klub-Akte.</p>;
  }

  const ki = liste.filter((k) => !k.mitspieler);
  const menschen = liste.filter((k) => k.mitspieler);

  const antworte = async (anrufId: string, ja: boolean) => {
    if (laeuft) return;
    setLaeuft(true);
    setFehler(await onAntwort(detail.teamId, anrufId, ja));
    setLaeuft(false);
  };
  // „Anfragen“: ins Angebotsgespräch zu genau diesem Spieler; geht das (noch) nicht, zum Klubgespräch, sonst auf sein Profil.
  const anfragen = (playerId: string) => {
    if (angebotsTischMoeglich(gameState, { playerId }, meinTeamId ?? null)) oeffneAngebotsTisch({ playerId });
    else if (detail.handel) oeffneKlubGespraech(detail.teamId);
    else oeffneSpielerProfil(playerId);
  };
  const vorname = detail.mitspieler ? detail.manager : detail.manager.split(" ")[0];

  return (
    <div className="bc kakte" data-testid="klub-akte">
      {modell.aktiv ? null : <p className="kakte-hinweis">In diesem Spielstand merken sich Klubs noch nichts. Das gibt es in neuen Spielen.</p>}

      <section className="kakte-links" aria-label="Wie wir stehen">
        <h2>Wie wir stehen</h2>
        <div className="kakte-liste">
          {ki.map((k) => (
            <Klubzeile key={k.teamId} klub={k} aktiv={k.teamId === gewaehlt} onWaehle={() => setWahl(k.teamId)} />
          ))}
          {menschen.length ? <hr /> : null}
          {menschen.map((k) => (
            <Klubzeile key={k.teamId} klub={k} aktiv={k.teamId === gewaehlt} onWaehle={() => setWahl(k.teamId)} />
          ))}
        </div>
        <button type="button" className="kakte-knopf" onClick={() => setAlle((v) => !v)}>
          {alle ? "Nur die wichtigsten" : `Alle ${modell.klubs.length + 1} Klubs`}
        </button>
      </section>

      <Manager detail={detail} />

      <aside className="kakte-rechts">
        <div className={`kakte-stand ${detail.mitspieler ? "neutral" : STUFEN_KLASSE[detail.stufe]}`}>
          <TeamBildLink id={meinTeamId}>
            <Wappen logo={modell.meinTeam.logo} name={modell.meinTeam.name} />
          </TeamBildLink>
          <div>
            <span>
              <TeamLink id={detail.teamId}>{detail.name}</TeamLink>
            </span>
            <b>{detail.mitspieler ? "Mitspieler" : detail.stufe}</b>
            {detail.schonImmer ? <small>war schon immer so</small> : !detail.mitspieler && detail.vonHausAus !== detail.stufe ? <small>von Haus aus {detail.vonHausAus}</small> : null}
          </div>
          <TeamBildLink id={detail.teamId}>
            <Wappen logo={detail.logo} name={detail.name} />
          </TeamBildLink>
        </div>

        {detail.mitspieler ? null : (
          <div className={`kakte-skala ${STUFEN_KLASSE[detail.stufe]}`}>
            <div className="kakte-skala-bahn">
              <i style={{ left: `${Math.max(2, Math.min(98, 50 + detail.wert * 10))}%` }} />
            </div>
            <div className="kakte-skala-enden">
              <span>verfeindet</span>
              <span>neutral</span>
              <span>befreundet</span>
            </div>
          </div>
        )}

        {detail.handel?.anrufe.map((a) => (
          <div className="kakte-anruf" key={a.id}>
            <b>„{a.satz}“</b>
            <span>Du gibst: {a.gebe.join(", ")}</span>
            <span>Du bekommst: {a.bekomme.join(", ")}</span>
            {a.hindernis ? <span className="kakte-fehler" data-testid="kakte-anruf-hindernis">Das gilt gerade nicht: {a.hindernis}</span> : null}
            <div>
              {a.hindernis ? null : <button type="button" className="kakte-knopf gold" disabled={laeuft} onClick={() => void antworte(a.id, true)}>Annehmen</button>}
              <button type="button" className="kakte-knopf" disabled={laeuft} onClick={() => void antworte(a.id, false)}>{a.hindernis ? "Weglegen" : "Ablehnen"}</button>
            </div>
          </div>
        ))}
        {fehler ? <p className="kakte-fehler" role="alert">{fehler}</p> : null}

        {detail.handel ? (
          <>
            <h3>Abmachungen</h3>
            {detail.handel.abmachungen.length ? (
              detail.handel.abmachungen.map((a) => (
                <p className="kakte-abmachung" key={a.id}>
                  <b>{a.titel}</b>
                  <span>{a.text}</span>
                </p>
              ))
            ) : (
              <p className="kakte-leer">Keine laufende Abmachung.</p>
            )}
            {detail.handel.brueche.map((satz, i) => (
              <p className="kakte-fehler" key={i}>{satz}</p>
            ))}
            {detail.mitspieler ? null : (
              <>
                <h3>Gefallen</h3>
                <div className="kakte-gefallen">
                  <div className={detail.handel.gut ? "an" : ""}>
                    <b>{detail.handel.gut || "Keinen"}</b>
                    <span>hast du gut</span>
                  </div>
                  <div className={detail.handel.schuldig ? "an" : ""}>
                    <b>{detail.handel.schuldig || "Keinen"}</b>
                    <span>schuldest du</span>
                  </div>
                </div>
              </>
            )}
          </>
        ) : null}

        <h3>Was das bedeutet</h3>
        <ul className="kakte-wirkung">
          {detail.wirkung.map((w) => (
            <li key={w.text} className={w.art}>
              {w.text}
            </li>
          ))}
        </ul>

        {detail.tickt ? (
          <>
            <h3>So tickt {detail.manager.split(" ")[0]}</h3>
            <dl className="kakte-tickt">
              <dt>Kauf</dt>
              <dd>{detail.tickt.kauf}</dd>
              <dt>Aufstellung</dt>
              <dd>{detail.tickt.aufstellung}</dd>
            </dl>
          </>
        ) : null}

        {detail.abzugeben.length ? (
          <>
            <h3>Will abgeben</h3>
            <ul className="kakte-abgeben">
              {detail.abzugeben.map((s) => (
                <li key={s.playerId}>
                  <SpielerBildLink id={s.playerId}>
                    <OptimizedMediaImage src={s.portraet} alt="" className="kakte-gesicht" onErrorClassName="kakte-gesicht kakte-initialen" fallbackLabel={s.name.slice(0, 2)} />
                  </SpielerBildLink>
                  <div className="kakte-wer">
                    <b>
                      <SpielerLink id={s.playerId}>{s.name}</SpielerLink>
                    </b>
                    <small className="kakte-achsen">
                      {s.achsen.map((x) => (
                        <span key={x.label}>
                          {x.label} <i>{x.text}</i>
                        </span>
                      ))}
                    </small>
                  </div>
                  <span className="kakte-preis">
                    {s.preis}
                    <small>{s.wunsch ? "Wunschpreis" : "geschätzt"}</small>
                  </span>
                  <button type="button" className="kakte-knopf klein" data-testid="klub-abgabe-anfragen" onClick={() => anfragen(s.playerId)}>
                    Anfragen
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        {detail.stationen.length ? (
          <>
            <h3>Wechsel auf der Bank</h3>
            {detail.stationen.map((s) => (
              <p key={s} className="kakte-station">
                {s}
              </p>
            ))}
          </>
        ) : null}

        {detail.arena ? (
          <>
            <h3>Eure Duelle diese Saison</h3>
            <div className="kakte-duell">
              <div>
                <b>{detail.arena.vorn}</b>
                <span>Disziplinen an dich</span>
              </div>
              <div>
                <b>{detail.arena.hinten}</b>
                <span>an sie</span>
              </div>
            </div>
          </>
        ) : null}

        {detail.geschaefte.length ? (
          <>
            <h3>Geschäfte miteinander</h3>
            <ul className="kakte-geschaefte">
              {detail.geschaefte.map((g) => (
                <li key={g.id}>
                  <b>{g.text}</b>
                  <span>{g.wann}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        {detail.kredite.length ? (
          <>
            <h3>Geld zwischen euch</h3>
            {detail.kredite.map((k) => (
              <p key={k} className="kakte-kredit">
                {k}
              </p>
            ))}
          </>
        ) : null}

        <div className="kakte-tasten">
          <button type="button" className="kakte-knopf" onClick={() => onOpenTeam(detail.teamId)}>
            Kader ansehen
          </button>
          <button type="button" className={`kakte-knopf${detail.handel ? "" : " gold"}`} onClick={onOpenMarkt}>
            Zum Transfermarkt
          </button>
          {detail.leihe ? (
            <button type="button" className="kakte-knopf" data-testid="klub-leihe" onClick={() => oeffneLeihe(detail.teamId)}>
              Leihe
            </button>
          ) : null}
          {detail.handel ? (
            <button type="button" className="kakte-knopf gold" data-testid="klub-anrufen" onClick={() => oeffneKlubGespraech(detail.teamId)}>
              {detail.mitspieler ? `${detail.name} etwas vorschlagen` : `${vorname} anrufen`}
            </button>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
