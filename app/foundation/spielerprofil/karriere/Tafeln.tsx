"use client";

import { Tafel } from "@/app/foundation/spielerprofil/bausteine";
import { AwardZeichen, DraftZeichen, MedailleZeichen, VertragZeichen } from "@/app/foundation/spielerprofil/start/Zeichen";
import { BcIcon } from "@/components/foundation/broadcast";
import { PassendText } from "@/components/foundation/PassendText";
import { platzStufe, summe } from "@/lib/foundation/spielerprofil-karriere-anzeige";
import { kaestchenKlasse } from "@/lib/foundation/stufen-farbe";
import type { KarriereDaten, KarriereStationZeile } from "@/lib/foundation/spielerprofil-karriere-typen";
import { summeKarten } from "./SaisonTabelle";
import type { SichtZeile } from "./sicht";
import { de, DiszZeichen, Liste, Nix, SCHWERE, Tipp } from "./teile";

/* ------------------------------------------------------------------ Verletzungen, Karten, Support */

export function VerletzungenTafel({ daten, zeilen }: { daten: KarriereDaten; zeilen: SichtZeile[] }) {
  const verpasst = summe(zeilen, (z) => z.verpasst);
  const karten = daten.karten?.karriere ?? summeKarten(zeilen);
  return (
    <Tafel
      titel="Verletzungen, Karten"
      klein={verpasst.wert == null ? undefined : verpasst.wert > 0 ? `${verpasst.wert} ${verpasst.wert === 1 ? "Spieltag" : "Spieltage"} verpasst` : "bisher ohne Ausfall"}
      testId="spielerprofil-karriere-verletzungen"
      className="kr-verl"
      koerperClass="kr-spalte"
    >
      <div className="kr-scroll kr-vl" data-testid="karriere-verletzungsliste">
        {daten.verletzungen.map((v) => {
          const disziplin = v.disziplinId ? daten.disziplinen[v.disziplinId] : null;
          return (
            <div key={v.id} className="kr-vz">
              <span className="kr-vz__wann">
                S{v.saisonNr}
                {v.spieltag != null ? ` · ST ${v.spieltag}` : ""}
              </span>
              <span className="kr-vz__was">
                <b>{v.diagnose ?? "Verletzung"}</b>
                {v.schwere ? <i className={`kr-sw is-${v.schwere}`}>{SCHWERE[v.schwere]}</i> : null}
                <small>
                  {disziplin && v.disziplinId ? (
                    <>
                      <DiszZeichen id={v.disziplinId} label={disziplin.label} />
                      {disziplin.label}
                    </>
                  ) : v.ausland ? (
                    "im Ausland"
                  ) : (
                    "Disziplin nicht gespeichert"
                  )}
                </small>
              </span>
              <span className="kr-vz__aus">
                {v.dauer} {v.dauer === 1 ? "Spieltag" : "Spieltage"}
              </span>
            </div>
          );
        })}
        {daten.verletzungen.length === 0 ? <div className="kr-leer">Keine Verletzung in der Laufbahn gespeichert.</div> : null}
      </div>
      <div className="kr-zwei">
        <Tipp
          klasse="kr-mini"
          ausrichtung="links"
          inhalt={
            <Liste
              titel="Karten der Laufbahn"
              eintraege={zeilen.filter((z) => z.karten && z.karten.gelb + z.karten.zeit + z.karten.rot > 0).map((z) => ({ vor: `S${z.saisonNr}`, text: `Gelb ${z.karten!.gelb} · Zeitstrafe ${z.karten!.zeit} · Rot ${z.karten!.rot}` }))}
              hinweis={daten.karten ? `${daten.karten.sperren} Sperren · offene Gelbe ${daten.karten.gelbOffen} von 5. Rot oder 5 Gelbe (Zeitstrafen zählen mit) sperren für einen Spieltag.` : "In diesem Spiel gab es noch keine Schiedsrichter-Wertung."}
            />
          }
        >
          <span className="kr-ul">Karten der Laufbahn</span>
          <span className="kr-mini__zahlen" data-testid="karriere-karten">
            {karten ? (
              <>
                <span>
                  <i className="kr-kt g" />
                  {karten.gelb}
                </span>
                <span>
                  <i className="kr-kt z" />
                  {karten.zeit}
                </span>
                <span>
                  <i className="kr-kt r" />
                  {karten.rot}
                </span>
                {daten.karten ? (
                  <small>
                    {daten.karten.sperren} Sperren · offen {daten.karten.gelbOffen}/5
                  </small>
                ) : null}
              </>
            ) : (
              <Nix />
            )}
          </span>
        </Tipp>
        <Tipp klasse="kr-mini" ausrichtung="rechts" inhalt={<Liste titel="Support" hinweis={daten.support ? "Hilfen für Mitspieler: am Seil gezogen oder geschoben, geheilt, Treffer abgefangen. „Bekommen“: so oft wurde ihm geholfen." : "Noch keine Hilfen erfasst."} />}>
          <span className="kr-ul">Support</span>
          <span className="kr-mini__zahlen">
            {daten.support ? (
              <>
                <span>
                  {daten.support.hilfen}
                  <small> Hilfen</small>
                </span>
                <span>
                  {daten.support.bekommen}
                  <small> bekommen</small>
                </span>
              </>
            ) : (
              <Nix />
            )}
          </span>
        </Tipp>
      </div>
    </Tafel>
  );
}

/* ------------------------------------------------------------------ Stationen und Awards */

function StationZeichen({ s }: { s: KarriereStationZeile }) {
  if (s.art === "award") return <AwardZeichen />;
  if (s.art === "titel") return <BcIcon name="krone" className="kr-krone" />;
  if (s.art === "medaille") return <MedailleZeichen stufe={s.stufe === 1 ? "gold" : s.stufe === 2 ? "silber" : "bronze"} />;
  if (s.draft) return <DraftZeichen />;
  if (s.art === "wechsel") return <BcIcon name="rechts" className="kr-pfeil" />;
  return <VertragZeichen />;
}

/** In der ersten Saison stehen auch die Medaillen als Stationen da (mit Spieltag); später zählt sie die Tabelle. */
export function medaillenStationen(daten: KarriereDaten): KarriereStationZeile[] {
  return daten.zeilen.flatMap((z) =>
    z.disziplinen.flatMap((d) =>
      d.tage
        .filter((t) => t.platz <= 3)
        .map((t) => ({
          id: `medaille-${z.saisonNr}-${d.id}-${t.spieltag}`,
          art: "medaille" as const,
          stufe: t.platz as 1 | 2 | 3,
          titel: t.platz === 1 ? "Gold" : t.platz === 2 ? "Silber" : "Bronze",
          zusatz: daten.disziplinen[d.id]?.label ?? d.id,
          saisonNr: z.saisonNr,
          spieltag: t.spieltag,
          draft: false,
          sortierung: z.saisonNr * 1000 + t.spieltag + 0.5,
        })),
    ),
  );
}

export function StationenTafel({ daten, mitMedaillen }: { daten: KarriereDaten; mitMedaillen: boolean }) {
  const liste = (mitMedaillen ? [...daten.stationen, ...medaillenStationen(daten)] : [...daten.stationen]).sort((a, b) => b.sortierung - a.sortierung);
  const awards = daten.stationen.filter((s) => s.art === "award").length;
  const wechsel = daten.stationen.filter((s) => s.art === "wechsel").length;
  return (
    <Tafel
      titel="Stationen und Awards"
      klein={mitMedaillen ? undefined : `${awards} ${awards === 1 ? "Award" : "Awards"} · ${wechsel} Wechsel`}
      testId="spielerprofil-karriere-stationen"
      className="kr-stat"
      koerperClass="kr-scroll"
    >
      <div className="kr-pl">
        {liste.map((s) => {
          const wann = `S${s.saisonNr}${s.spieltag != null && !s.draft ? ` · ST ${s.spieltag}` : ""}`;
          return (
            <Tipp
              key={s.id}
              ausrichtung="rechts"
              klasse={`kr-pz${s.art === "award" || s.art === "titel" ? " is-gold" : ""}`}
              inhalt={<Liste titel={s.titel} schild={wann} hinweis={[s.zusatz, s.draft ? "Im Draft geholt." : null, s.art === "award" && s.stufe ? `Stufe ${s.stufe === 1 ? "Gold" : s.stufe === 2 ? "Silber" : "Bronze"}` : null].filter(Boolean).join(" · ") || "Auszeichnung am Saisonende."} />}
            >
              <span className="kr-pz__z">
                <StationZeichen s={s} />
              </span>
              <PassendText as="span" mindest={0.75} className="kr-pz__t">
                <b>{s.titel}</b>
                {s.zusatz ? <small>{s.zusatz}</small> : null}
              </PassendText>
              <em>{s.draft ? `Draft · S${s.saisonNr}` : wann}</em>
            </Tipp>
          );
        })}
        {liste.length === 0 ? <div className="kr-leer">Noch keine Station.</div> : null}
      </div>
    </Tafel>
  );
}

/* ------------------------------------------------------------------ Erste Saison: Spieltag für Spieltag */

export function SpieltageTafel({ daten }: { daten: KarriereDaten }) {
  const anzahl = Math.max(daten.spieltage, ...daten.tage.map((t) => t.spieltag), 1);
  const max = Math.max(...daten.tage.map((t) => t.pp), 0);
  return (
    <Tafel titel={`Saison ${daten.aktuelleSaisonNr}, Spieltag für Spieltag`} klein="PP, Disziplin und Platz je Einsatz" testId="spielerprofil-karriere-spieltage" className="kr-tage">
      <div className="kr-tg" style={{ gridTemplateColumns: `repeat(${anzahl}, minmax(0, 1fr))` }}>
        {Array.from({ length: anzahl }, (_, i) => i + 1).map((n) => {
          const einsaetze = daten.tage.filter((t) => t.spieltag === n);
          const offen = n > daten.gewerteterSpieltag;
          return (
            <div key={n} className={`kr-tag${offen ? " is-offen" : ""}${n === daten.gewerteterSpieltag ? " is-heute" : ""}`}>
              <span className="kr-tag__nr">ST {n}</span>
              {einsaetze.length > 0 ? (
                <>
                  <span className="kr-tag__raum">
                    {einsaetze.map((t) => (
                      <i key={t.disziplinId} style={{ height: `${max > 0 ? Math.max(3, (t.pp / max) * 100) : 3}%`, background: platzStufe(t.platz, t.von) ? `var(--stufe-${platzStufe(t.platz, t.von)!.farbe})` : "#8f9bb0" }} />
                    ))}
                  </span>
                  {einsaetze.map((t) => {
                    const label = daten.disziplinen[t.disziplinId]?.label ?? t.disziplinId;
                    return (
                      <Tipp key={t.disziplinId} klasse="kr-tag__e" inhalt={<Liste titel={label} schild={`ST ${n}`} eintraege={[{ text: "Player Points", rechts: de(t.pp) }, { text: "Platz", rechts: t.platz == null ? "–" : `${t.platz} von ${t.von}` }]} />}>
                        <span className="kr-tag__pp">{de(t.pp)}</span>
                        <span className="kr-tag__dn">
                          <DiszZeichen id={t.disziplinId} label={label} />
                          <PassendText as="span" mindest={0.6} className="kr-passt">
                            {label}
                          </PassendText>
                        </span>
                        <span className="kr-tag__platz">
                          {t.platz != null && t.platz <= 3 ? <MedailleZeichen stufe={t.platz === 1 ? "gold" : t.platz === 2 ? "silber" : "bronze"} /> : null}
                          {t.platz == null ? <Nix /> : <span className={`wk ${kaestchenKlasse(platzStufe(t.platz, t.von))}`}>{t.platz}</span>}
                        </span>
                      </Tipp>
                    );
                  })}
                </>
              ) : offen ? null : (
                <span className="kr-tag__ohne">ohne Einsatz</span>
              )}
            </div>
          );
        })}
      </div>
    </Tafel>
  );
}
