"use client";

/**
 * SPIELER-TIPP im Postfach (02.01., Skizze `plan/welt-lebt-02-01`): Tippgeber, sein Satz, der Bekannte, drei Zahlen mit Hover und die Antworten.
 * Gezeigt wird nur der Stand aus dem Brief (`eintrag.tipp`, gerechnet mit dem Wissen des Klubs), nichts wird hier neu gerechnet.
 */
import type React from "react";
import { HoverKarte, NamenLink } from "@/components/foundation/broadcast";
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { EreignisEintrag, TippTyp } from "@/lib/ereignisse/typen";
import { pronomen } from "@/lib/text/pronomen";

import "./tipp-brief.css";

const TYP: Record<TippTyp, { name: string; satz: string }> = {
  ehrlich: { name: "Ehrlich", satz: "sagt, wie es ist" },
  schwaermer: { name: "Schwärmer", satz: "übertreibt gern" },
  eigennuetzig: { name: "Eigennützig", satz: "denkt an sich" },
  still: { name: "Still", satz: "redet nur über den besten Freund" },
};

/** Die Hover-Karte liefert Griffe für ein beliebiges Element; hier hängt sie an einem Feld statt an einem Knopf. */
type HoverKartenDivProps = React.HTMLAttributes<HTMLDivElement> & { ref: React.Ref<HTMLDivElement> };

const zahl = (x: number) => x.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const spanne = (von: number, bis: number) => (von === bis ? zahl(von) : `${zahl(von)} bis ${zahl(bis)}`);

/** Auge und Herz auf den Antworten, wie in der Skizze. */
function KnopfZeichen({ art }: { art: "auge" | "herz" }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {art === "auge" ? (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </>
      ) : (
        <path d="M12 20s-8-4.9-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 6.1-8 11-8 11z" />
      )}
    </svg>
  );
}

export default function TippBrief({
  eintrag,
  gameState,
  offen,
  schreibgeschuetzt,
  onAntwort,
  onOpenPlayer,
}: {
  eintrag: EreignisEintrag;
  gameState: GameState;
  offen: boolean;
  schreibgeschuetzt: boolean;
  onAntwort: (eintragId: string, optionId: string) => unknown;
  onOpenPlayer?: (playerId: string) => void;
}) {
  const tipp = eintrag.tipp!;
  const spielerVon = (id: string | null | undefined) => gameState.players.find((p) => p.id === id) ?? null;
  const geber = spielerVon(eintrag.spielerId);
  const freund = spielerVon(eintrag.partnerId);
  const bild = (p: typeof geber) => (p ? getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath) : null);
  const name = (p: typeof geber) =>
    p && onOpenPlayer ? (
      <NamenLink onOpen={() => onOpenPlayer(p.id)} titel={`${p.name} · Spielerprofil öffnen`}>
        {p.name}
      </NamenLink>
    ) : (
      (p?.name ?? "–")
    );
  const hoch = Math.max(1, ...tipp.ppJe.map((z) => z.pp));
  // Platz 1 links, letzter Platz rechts.
  const ort = (rang: number) => `${((rang - 1) / Math.max(1, tipp.ligaGroesse - 1)) * 100}%`;
  const person = (p: typeof geber, klasse: string, zeile: string) => (
    <figure className={`tpb-person ${klasse}`}>
      <button type="button" className="tpb-bild" disabled={!p || !onOpenPlayer} onClick={() => p && onOpenPlayer?.(p.id)} aria-label={p ? `${p.name} · Spielerprofil öffnen` : undefined}>
        <OptimizedMediaImage src={bild(p)} alt="" className="tpb-foto" fallback={<span />} />
      </button>
      <figcaption>
        <b>{name(p)}</b>
        <span>{zeile}</span>
      </figcaption>
    </figure>
  );
  const satz = eintrag.text?.[0] ?? "";

  return (
    <div className="tpb" data-testid="tipp-brief">
      <div className="tpb-kopf">
        <div className="tpb-geber">
          {person(geber, "tpb-mein", tipp.bilanz?.tipps ? `${tipp.bilanz.tipps} ${tipp.bilanz.tipps === 1 ? "Tipp" : "Tipps"}, ${tipp.bilanz.gut} gut` : "dein Spieler")}
          <HoverKarte
            ausrichtung="links"
            inhalt={
              <>
                <div className="bc-hk__kopf">{TYP[tipp.typ].name}</div>
                <div className="bc-hk__zeile">{TYP[tipp.typ].satz}</div>
              </>
            }
          >
            {(p) => (
              <span {...p} className="tpb-typ" tabIndex={0} data-testid="tipp-typ">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/tipp-icons/${tipp.typ}.png`} alt={TYP[tipp.typ].name} />
              </span>
            )}
          </HoverKarte>
        </div>
        <blockquote className="tpb-satz">
          <p data-testid="postfach-brief-text">{satz}</p>
          {tipp.anlass ? <small>{tipp.anlass}</small> : null}
        </blockquote>
        {person(freund, "tpb-sein", tipp.klub ? `${tipp.klub}${tipp.ausland ? ", Ausland" : ""}` : "vertragslos")}
      </div>

      <div className="tpb-zahlen">
        <HoverKarte
          breite={360}
          klasse="tpb-hk"
          inhalt={
            <>
              <div className="bc-hk__kopf">
                <DisziplinIkon disciplineId={tipp.disziplinId} label={tipp.disziplinName} />
                {tipp.disziplinName} mit {freund?.name}
              </div>
              <div className="tpb-vorher">
                <span>Platz in der Liga</span>
                <b>
                  {tipp.rang} › <em>{spanne(tipp.rangVon, tipp.rangBis)}</em>
                </b>
                <span>Kaderstärke</span>
                <b>
                  {zahl(tipp.staerke)} › <em>{spanne(tipp.staerkeVon, tipp.staerkeBis)}</em>
                </b>
              </div>
              <div className="tpb-leiste">
                <i className="tpb-bereich" style={{ left: ort(tipp.rangVon), width: `calc(${ort(tipp.rangBis)} - ${ort(tipp.rangVon)})` }} />
                <i className="tpb-jetzt" style={{ left: ort(tipp.rang) }} />
              </div>
              <div className="tpb-skala">
                <span>Platz 1</span>
                <span>
                  <u className="tpb-punkt" /> heute {tipp.rang} · <u className="tpb-punkt tpb-mit" /> mit {freund?.name} {spanne(tipp.rangVon, tipp.rangBis)}
                </span>
                <span>{tipp.ligaGroesse}</span>
              </div>
            </>
          }
        >
          {(p) => (
            <div {...(p as unknown as HoverKartenDivProps)} className="tpb-chip" tabIndex={0} data-testid="tipp-liga">
              <DisziplinIkon disciplineId={tipp.disziplinId} label={tipp.disziplinName} size="2.1em" rand="0" />
              <div>
                <b>{tipp.rangVon === tipp.rang && tipp.rangBis === tipp.rang ? `bleibt Platz ${tipp.rang}` : `von ${tipp.rang} auf ${spanne(tipp.rangVon, tipp.rangBis)}`}</b>
                <span>Liga-Platz mit {freund?.name}</span>
              </div>
            </div>
          )}
        </HoverKarte>
        <HoverKarte
          breite={340}
          klasse="tpb-hk"
          ausrichtung="mitte"
          inhalt={
            <>
              <div className="bc-hk__kopf">
                {zahl(tipp.pp)} PP in {tipp.einsaetze} {tipp.einsaetze === 1 ? "Spiel" : "Spielen"}
              </div>
              {tipp.ppJe.length ? (
                <div className="tpb-pp">
                  {tipp.ppJe.map((z) => (
                    <div key={z.id} className={z.id === tipp.disziplinId ? "tpb-passt" : undefined}>
                      <span>
                        <DisziplinIkon disciplineId={z.id} label={z.name} />
                        {z.name}
                      </span>
                      <i>
                        <u style={{ width: `${(z.pp / hoch) * 100}%` }} />
                      </i>
                      <b>{zahl(z.pp)}</b>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bc-hk__zeile">{tipp.einsaetze ? "Keine Aufteilung gespeichert." : "Noch kein Einsatz."}</div>
              )}
            </>
          }
        >
          {(p) => (
            <div {...(p as unknown as HoverKartenDivProps)} className="tpb-chip" tabIndex={0} data-testid="tipp-pp">
              <span className="tpb-zeichen" aria-hidden="true">
                🏆
              </span>
              <div>
                <b>
                  {zahl(tipp.pp)} PP in {tipp.einsaetze} {tipp.einsaetze === 1 ? "Spiel" : "Spielen"}
                </b>
                <span>diese Saison</span>
              </div>
            </div>
          )}
        </HoverKarte>
        <div className="tpb-chip" data-testid="tipp-preis">
          <span className="tpb-zeichen tpb-muenze" aria-hidden="true">
            C
          </span>
          <div>
            <b>{tipp.preis ? `${spanne(tipp.preis.von, tipp.preis.bis)} C` : "ablösefrei"}</b>
            <span>passt ins Budget</span>
          </div>
        </div>
      </div>

      {offen ? (
        <>
          <div className="tpb-knoepfe">
            {(eintrag.optionen ?? []).map((o) => (
              <button key={o.id} type="button" className="tpb-knopf" title={o.detail} disabled={schreibgeschuetzt} onClick={() => onAntwort(eintrag.id, o.id)} data-testid={`ereignis-option-${o.id}`}>
                {o.id === "scout" ? <KnopfZeichen art="auge" /> : o.id === "zusagen" ? <KnopfZeichen art="herz" /> : null}
                {o.label}
              </button>
            ))}
          </div>
          {eintrag.fristSpieltage != null ? (
            <p className="tpb-frist">
              Ohne Antwort in {eintrag.fristSpieltage} {eintrag.fristSpieltage === 1 ? "Spieltag" : "Spieltagen"}: {pronomen(geber).er} hört „Nein danke“.
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
