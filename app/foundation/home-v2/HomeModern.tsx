"use client";

/**
 * STARTSEITE MODERN (18.11.) — die neue Home-Ansicht der Foundation, Vorlage
 * public/mockups/oly-start-modern-18-11.html, Doku docs/design/oly-start-modern-18-11.md.
 * Abgleich Mockup | App: docs/design/startseite-neu-abgleich-18-11.md.
 *
 * Alles kommt aus echten Daten: `HomeV2ClientProps` (Kopf, Entscheidungen, Kader, Kasse) und
 * `props.startseite` (Liga-Tabelle, Spieltag-Karte, Disziplinen, Meldungsband; gebaut von
 * `baueStartseiteModern`). Was es nicht gibt (Kassenkurve je Spieltag, Apron-Abstand, Einsatzliste je
 * Disziplin, Spieler des Tages), wird weggelassen oder klar leer gezeigt — nichts erfunden.
 * 3P-2P-U-N zählt Disziplin-Duelle, nie „Spiele".
 */
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { BcFormPfeil, BcMoralGesicht } from "@/components/foundation/broadcast";
import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { stufeFuer } from "@/lib/foundation/stufen-farbe";
import FoundationSeitenKennzahlen from "@/app/foundation/shell/FoundationSeitenKennzahlen";
import { FormMoralMarke } from "@/app/foundation/legacy-lineup-lab/FormMoralBausteine";
import type { HomeV2ClientProps, HomeV2InboxItem } from "@/app/foundation/home-v2/home-v2-types";
import {
  duelleText,
  sunText,
  type DisziplinKachel,
  type LetzteMeldung,
  type LigaZeile,
  type SpieltagsKarte,
  type StartseiteDaten,
} from "@/lib/foundation/startseite-modern";
import { inboxEintragIstDoppelt } from "@/lib/foundation/startseite-modern-zustand";
import { formatNlCoins } from "@/components/foundation/new-look/nl-format";
import { formatPunkte } from "@/lib/standings/punkte-format";
import { aufAbGrenzen } from "@/lib/season/auf-abstieg";
import "./home-modern.css";
import { PassendText } from "@/components/foundation/PassendText";
import { NamenLink } from "@/components/foundation/broadcast/NamenLink";
import { getClassIconSrc } from "@/app/foundation/classVisuals";
import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { siegRegelKurz } from "@/lib/resolve/drei-punkte";
import { saisonAnzeige } from "@/lib/season/season-label";
import { bisEinschlText } from "@/lib/contracts/vertragsende";

const ZAHL = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const de = (x: number, nk = 1) => new Intl.NumberFormat("de-DE", { minimumFractionDigits: nk, maximumFractionDigits: nk }).format(x);
const vz = (x: number, nk = 1) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${de(Math.abs(x), nk)}`;
const ton = (x: number | null | undefined) => (x == null || x === 0 ? "hm-null" : x > 0 ? "hm-plus" : "hm-minus");
const coins = formatNlCoins;

function Wappen({ url, initials, alt = "" }: { url: string | null; initials: string; alt?: string }) {
  // Wappen sind Bilder mit Initialen-Rückfall: ohne URL oder bei einem Ladefehler ein neutraler Kasten.
  // Zentraler Bild-Baustein (Ladefehler wird je Quelle neu bewertet, nicht für immer gemerkt).
  const leer = (
    <span aria-hidden="true" className="hm-wappen-leer">
      {initials}
    </span>
  );
  return url ? <OptimizedMediaImage src={url} alt={alt} className="" loading="eager" fallback={leer} /> : leer;
}

function FormKaestchen({ form, anzahl = 5 }: { form: readonly string[]; anzahl?: number }) {
  return (
    <span className="hm-fm" aria-label={form.length ? `Form: ${form.join(", ")}` : "noch kein Spieltag"}>
      {Array.from({ length: anzahl }, (_, i) => {
        const c = form[i];
        return <i key={i} className={c === "s" ? "" : c === "u" ? "hm-u" : c === "n" ? "hm-n" : "hm-x"} />;
      })}
    </span>
  );
}

/**
 * Teamname als Link ins Teamprofil (Chris, 21.12.). `span`: der Name steckt schon in einem Knopf (Tabellenzeile, Karte).
 * Ohne Öffner oder ohne Team-Kennung bleibt es reiner Text.
 */
function TeamName({ p, teamId, span, className, children }: { p: HomeV2ClientProps; teamId: string | null | undefined; span?: boolean; className?: string; children: ReactNode }) {
  const oeffne = p.onOpenTeam;
  if (!oeffne || !teamId) return <span className={className}>{children}</span>;
  return (
    <NamenLink onOpen={() => oeffne(teamId)} titel="Teamprofil öffnen" als={span ? "span" : "knopf"} className={className}>
      {children}
    </NamenLink>
  );
}

/* ------------------------------------------------------------------------------------- Kopf */

/* Band-Kacheln: Rang, Punkte, Ergebnisse, Form · Moral stehen als offizielle Kennzahl-Kacheln in der zweiten Kopfzeile, nicht im Startseiten-Kopf. */
function BandKacheln({ p, sd }: { p: HomeV2ClientProps; sd: StartseiteDaten | null }) {
  const eigene = sd?.eigene ?? null;
  const roster = sd ? Object.values(sd.formMoral) : [];
  const mitForm = roster.filter((a) => a.formVerfuegbar);
  const mitMoral = roster.filter((a) => a.moral != null);
  const moralSchnitt = mitMoral.length ? mitMoral.reduce((x, a) => x + (a.moral ?? 0), 0) / mitMoral.length : null;
  const zaehler = [2, 1, 0, -1, -2].map((s) => mitForm.filter((a) => a.formStufe === s).length);
  const tief = zaehler[3] + zaehler[4];
  const dominant = zaehler.indexOf(Math.max(...zaehler));
  const kopfStufe = mitForm.length === 0 ? null : dominant < 2 ? 1 : dominant > 2 ? -1 : 0;
  const zone = eigene?.zone === "aufstieg" || eigene?.zone === "titel";
  const hatWertung = sd?.hatWertung ?? false;
  const punkte = hatWertung ? formatPunkte(eigene?.punkte ?? p.points ?? 0) : "0";
  const bilanz = eigene?.bilanz ?? null;
  const bewegung = eigene?.bewegung ?? 0;
  // Die vier Werte stehen als offizielle Kacheln im Regieband (Chris 22.12.: ein Layout für alle Kacheln oben).
  return (
    <FoundationSeitenKennzahlen
      testId="start-kennzahlen"
      kacheln={[
        {
          id: "rang",
          label: "Rang",
          gross: <span className="hm-t">{eigene?.rang != null ? `${eigene.rang}.` : "–"}</span>,
          klein: (
            <span className="hm-bandwert">
              in {sd?.ligaName ?? "der Liga"}
              {bewegung ? <> · <span className={ton(bewegung)}>{bewegung > 0 ? "▲" : "▼"}{Math.abs(bewegung)}</span></> : null}
            </span>
          ),
          titel: `Tabellenplatz in ${sd?.ligaName ?? "der Liga"}${bewegung ? `, ${Math.abs(bewegung)} Plätze ${bewegung > 0 ? "gewonnen" : "verloren"} seit dem letzten Spieltag` : ""}.`,
          gut: zone,
          testId: "start-kachel-rang",
        },
        {
          id: "punkte",
          label: "Punkte",
          gross: <span className="hm-t">{punkte}</span>,
          klein: (
            <span className="hm-bandwert">
              {bilanz ? (
                <>
                  {sunText(bilanz)}
                  {eigene?.verhaeltnis != null ? <> · Verh. <span className={ton(eigene.verhaeltnis)}>{vz(eigene.verhaeltnis)}</span></> : null}
                </>
              ) : (
                "noch kein Duell"
              )}
            </span>
          ),
          titel: "3P-2P-U-N zählt Disziplin-Duelle: Siege mit 3 Punkten (Disziplin mit 5 oder 6 Slots), Siege mit 2 Punkten, Unentschieden, Niederlagen.",
          tipp: `${bilanz ? `${sunText(bilanz)} · ${duelleText(bilanz)}\n` : ""}3P-2P-U-N zählt Disziplin-Duelle: Siege mit 3 Punkten (Disziplin mit 5 oder 6 Slots), Siege mit 2 Punkten, Unentschieden, Niederlagen.`,
          testId: "start-kachel-punkte",
        },
        {
          id: "ergebnisse",
          label: "Ergebnisse",
          gross: (
            <span className="hm-bandwert">
              <FormKaestchen form={eigene?.form ?? []} />
            </span>
          ),
          klein: eigene && eigene.form.length > 0 ? `letzte ${eigene.form.length} Spieltage` : "noch kein Spieltag",
          titel: "Die letzten Spieltage: grün gewonnen, grau unentschieden, rot verloren.",
          testId: "start-kachel-ergebnisse",
        },
        {
          id: "form-moral",
          label: "Form · Moral",
          gross: (
            <span className="hm-bandwert hm-bandwert--fm">
              {kopfStufe == null ? <span className="hm-null">–</span> : <BcFormPfeil stufe={kopfStufe} />}
              {moralSchnitt != null ? <BcMoralGesicht wert={moralSchnitt} groesse={22} /> : null}
            </span>
          ),
          klein: <span className="hm-t">{mitForm.length > 0 ? `${zaehler[0]}×▲▲ ${zaehler[1]}×▲ · ${tief} im Tief` : "noch keine Form"}</span>,
          titel: "Form und Moral des Kaders: der häufigste Formpfeil und die mittlere Moral.",
          tipp: mitForm.length > 0 ? `Form des Kaders: ${zaehler[0]}× stark steigend, ${zaehler[1]}× steigend, ${zaehler[2]}× normal, ${tief}× im Tief.\nMoral im Mittel: ${moralSchnitt != null ? de(moralSchnitt, 0) : "noch keine"}.` : "Noch keine Form: sie entsteht mit den ersten Spieltagen.",
          testId: "start-kachel-form",
        },
      ]}
    />
  );
}

function Kopf({ p, sd }: { p: HomeV2ClientProps; sd: StartseiteDaten | null }) {
  const eigene = sd?.eigene ?? null;
  const kicker = [
    saisonAnzeige(p.seasonName),
    sd ? (sd.saisonEnde ? `nach Spieltag ${sd.gesamtSpieltage} von ${sd.gesamtSpieltage}` : sd.spieltagKurz) : p.matchdayLabel,
    sd?.ligaName,
  ]
    .filter(Boolean)
    .join(" · ");
  const bilder = sd?.kopfBilder ?? [];
  const lage = sd?.lage ?? "";
  return (
    <header className="hm-hero" data-testid="hm-hero">
      {bilder.length > 0 ? (
        <div className={`hm-kul${bilder.length === 1 ? " hm-eins" : ""}`} aria-hidden="true">
          {bilder.slice(0, 2).map((b) => (
            <i key={b} style={{ backgroundImage: `url("${b}")` }} />
          ))}
        </div>
      ) : null}
      <div className="hm-hk">
        <span className="hm-crest">
          <Wappen url={p.teamLogoUrl} initials={p.teamLogoInitials} alt={p.teamName} />
        </span>
        <div style={{ minWidth: 0 }}>
          <em>{kicker}</em>
          <PassendText as="h2" className="hm-name" mindest={0.6}>{p.teamName}</PassendText>
          <span className="hm-lage">
            {eigene && eigene.rang != null ? <b>{eigene.rang}. in {sd?.ligaName}</b> : <b>{sd?.ligaName ?? "Liga"}</b>}
            {lage ? <> · {lage}</> : null}
          </span>
        </div>
      </div>
      {/* Board-Ziel-Satz steht im Kopf nicht mehr (Chris-Liste 16.12., Paket 7); die Entscheidungen zeigen den Hinweis weiter. */}
      {p.nextStepDetail && !p.nextStepDetail.startsWith("Mindestens ein Board-Ziel ist gefährdet") ? <small className="hm-hinweis" data-testid="hm-hinweis">{p.nextStepDetail}</small> : null}
    </header>
  );
}

/* ------------------------------------------------------------------------------------- Spieltag-Karte */

function KarteDuell({ p, k, ligaName, onOpen }: { p: HomeV2ClientProps; k: SpieltagsKarte; ligaName: string; onOpen: () => void }) {
  const bildStil = k.bild ? ({ "--bild": `url("${k.bild}")` } as CSSProperties) : undefined;
  const vierer = k.art === "vierer";
  const mx = Math.max(1, ...k.gruppe.map((g) => g.staerke));
  const art = vierer ? `Vierergruppe · ${k.siegPunkte}-1-0-0` : `Duell · ${k.siegPunkte}/1/0`;
  const kopfAnzeige = `${art}${k.kulisse ? ` · Kulisse ${k.kulisse}` : ""}${k.durchgang ? ` · ${k.durchgang}. Durchgang` : ""}`;
  const kopfText = `${kopfAnzeige}${k.siegPunkte >= 3 ? " · 5 oder 6 Plätze: Sieg = 3 Punkte" : ""}`;
  return (
    <button type="button" className={`hm-dz${vierer ? " hm-vierer" : ""}`} style={bildStil} onClick={onOpen}>
      <div className="hm-kopf">
        <b><DiszIkon id={k.disciplineId} name={k.name} />{k.name}</b>
        <small title={kopfText}>
          <span className={k.siegPunkte >= 3 || (k.plaetze ?? 0) >= 5 ? "hm-gross" : undefined} data-testid={(k.plaetze ?? 0) >= 5 ? "hm-karte-gross" : undefined}>{kopfAnzeige}</span>
        </small>
      </div>
      {vierer ? (
        <>
          <div className="hm-lab">
            <span>Kaderstärke der Vierergruppe</span>
            {k.papier ? <span className="hm-pf"><b className={`hm-${k.papier.ton}`}>{k.papier.wort}</b></span> : null}
            <span>Rang in {ligaName}</span>
          </div>
          <div className="hm-pod">
            {k.gruppe.map((g) => (
              <div key={g.teamId} className={g.istEigen ? "hm-wir" : ""}>
                <Wappen url={g.logoUrl} initials={g.logoInitials} />
                <span className="hm-pn"><TeamName p={p} teamId={g.teamId} span>{g.name}</TeamName></span>
                <span className="hm-bn"><i style={{ width: `${((g.staerke / mx) * 100).toFixed(0)}%` }} /></span>
                <b className="hm-t">{g.rang ? `#${g.rang}` : "–"}</b>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="hm-lab">
            <span className="hm-pf" data-bc-tip="Papierform aus der Kaderstärke">
              Kaderstärke {k.papier ? <b className={`hm-${k.papier.ton}`}>{k.papier.wort}</b> : null}
            </span>
            <span className="hm-t">{k.anteil != null ? `Anteil ${de(k.anteil, 0)} %` : "–"}</span>
          </div>
          <div className="hm-lab">
            <b className="hm-h hm-t">{k.rangEigen ? `#${k.rangEigen}` : "–"}</b>
            <span>Rang in {ligaName}</span>
            <b className="hm-g hm-t">{k.rangGegner ? `#${k.rangGegner}` : "–"}</b>
          </div>
          <div className="hm-wb"><i style={{ width: `${(k.anteil ?? 50).toFixed(1)}%` }} /></div>
        </>
      )}
      {k.einsatz ? (
        <div className="hm-st" data-testid="hm-einsatz">
          <span>
            Taktik
            <span className="hm-pp" aria-hidden="true">
              {Array.from({ length: Math.min(k.einsatz.benoetigt, 12) }, (_, i) => (
                <i key={i} className={i < k.einsatz!.gesetzt ? "" : "hm-o"} />
              ))}
            </span>
            <em className={`hm-t ${k.einsatz.gesetzt < k.einsatz.benoetigt ? "hm-minus" : "hm-plus"}`}>
              {k.einsatz.gesetzt} von {k.einsatz.benoetigt}
            </em>
          </span>
          {k.hatFormkartenPool ? (
            <span>
              <svg className="hm-i" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="2" /><path d="M12 8v8M8 12h8" /></svg>
              Formkarte
              <em className={k.einsatz.formkarten.length ? "hm-plus" : "hm-null"}>{k.einsatz.formkarten.length ? `${k.einsatz.formkarten.join(" + ")} gelegt` : "keine gelegt"}</em>
            </span>
          ) : null}
        </div>
      ) : null}
    </button>
  );
}

function SpieltagKarte({ p, sd }: { p: HomeV2ClientProps; sd: StartseiteDaten }) {
  if (sd.saisonEnde && sd.bilanzEnde) {
    const b = sd.bilanzEnde;
    return (
      <section className="hm-pan hm-p-tag" data-testid="hm-saisonbilanz">
        <div className="hm-pk">
          <h2>Saisonbilanz</h2>
          <span className="hm-sp" />
          <button type="button" onClick={p.onOpenSeason} className="hm-mehr">Saisonstand <span aria-hidden="true">›</span></button>
        </div>
        <div className="hm-pb">
          <div className="hm-bil">
            <div className="hm-gross">
              <strong className="hm-t">{b.rang != null ? `${b.rang}.` : "–"}</strong>
              <span>{b.wort ?? sd.ligaName}</span>
              <small className="hm-t">
                {formatPunkte(b.punkte)} Pkt{b.bilanz ? ` · ${sunText(b.bilanz)} · ${duelleText(b.bilanz)}` : ""}
                {b.verhaeltnis != null ? ` · Verh. ${vz(b.verhaeltnis)}` : ""}
              </small>
            </div>
            <div>
              {b.zeilen.map((z) => (
                <div key={z.label} className="hm-zeile" style={{ padding: ".5rem 0" }}>
                  <span>{z.label}</span>
                  <strong style={{ fontSize: "1rem", fontWeight: 600 }}>{z.wert}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }
  const n = sd.naechster;
  const g = n?.gegner ?? null;
  const eigen = sd.eigene;
  const unterEigen = eigen && eigen.rang != null && sd.hatWertung ? `${eigen.rang}. · ${formatPunkte(eigen.punkte)} Pkt${eigen.bilanz ? ` · ${sunText(eigen.bilanz)}` : ""}` : `${sd.ligaName} · Saisonstart`;
  const unterGegner = g ? (g.rang != null && g.punkte != null ? `${g.rang}. · ${formatPunkte(g.punkte)} Pkt${g.bilanz ? ` · ${sunText(g.bilanz)}` : ""}` : `${sd.ligaName} · Saisonstart`) : "";
  const verbleibend = sd.gesamtSpieltage - sd.gespielteSpieltage;
  return (
    <section className="hm-pan hm-p-tag" data-testid="hm-spieltag">
      <div className="hm-pk">
        <h2>{sd.spieltagLaeuft != null && (n?.nummer ?? sd.gespielteSpieltage + 1) !== sd.spieltagLaeuft ? "Nächster Spieltag" : "Spieltag"} {n?.nummer ?? sd.gespielteSpieltage + 1}</h2>
        {n?.heim != null ? <span className={`hm-marke${n.heim ? "" : " hm-g"}`}>{n.heim ? "Heimspiel" : "Auswärts"}</span> : null}
        <span className="hm-sp" />
        <button type="button" className="hm-mehr" onClick={p.onOpenLineup}>Zur Taktik <span aria-hidden="true">›</span></button>
      </div>
      <div className="hm-pb">
        {g ? (
          <div className="hm-match">
            <div className="hm-s">
              <Wappen url={p.teamLogoUrl} initials={p.teamLogoInitials} />
              <div><b><TeamName p={p} teamId={eigen?.teamId}>{p.teamName}</TeamName></b><small className="hm-t">{unterEigen}</small></div>
            </div>
            <span className="hm-vs">vs</span>
            <div className="hm-s hm-g">
              <Wappen url={g.logoUrl} initials={g.logoInitials} />
              <div><b><TeamName p={p} teamId={g.teamId}>{g.name}</TeamName></b><small className="hm-t">{unterGegner}</small></div>
            </div>
          </div>
        ) : (
          <p className="hm-leer">Für diesen Spieltag ist noch keine Paarung bekannt.</p>
        )}
        {n && n.karten.length > 0 ? (
          <div className="hm-dzs">
            {n.karten.map((k) => (
              <KarteDuell key={k.disciplineId} p={p} k={k} ligaName={sd.ligaName} onOpen={p.onOpenLineup} />
            ))}
          </div>
        ) : (
          <div className="hm-sp" />
        )}
        <div className="hm-spiel">
          <span className="hm-gk">Auf dem Spiel</span>
          {sd.punkteHeuteMax != null ? <span>Punkte heute<b className="hm-t">bis {formatPunkte(sd.punkteHeuteMax)}</b></span> : null}
          {sd.aufDemSpiel.filter((a) => a.id !== "rest").map((a) => (
            <span key={a.id}>{a.label}<b className="hm-t">{a.wert}</b></span>
          ))}
          <span>Noch {verbleibend} {verbleibend === 1 ? "Spieltag" : "Spieltage"}<b className="hm-t">bis {formatPunkte(sd.punkteRestMax)} Pkt</b></span>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------- Tabelle */

function TabellenZeile({ p, z, index }: { p: HomeV2ClientProps; z: LigaZeile; index: number }) {
  const r = z.rang ?? index + 1;
  const auf = z.rang != null && (z.zone === "aufstieg" || z.zone === "titel");
  const ab = z.rang != null && z.zone === "abstieg";
  const playoff = z.rang != null && z.zone === "playoff";
  const klassen = ["hm-tz", auf ? "hm-auf" : "", ab ? "hm-ab" : "", playoff ? "hm-playoff" : "", z.istEigen ? "hm-wir" : ""].filter(Boolean).join(" ");
  const bew = z.bewegung;
  return (
    <button type="button" className={klassen} onClick={p.onOpenSeason} data-rang={r}>
      <span>{z.rang != null ? `${z.rang}.` : "–"}</span>
      <span className={ton(bew)}>{bew ? `${bew > 0 ? "▲" : "▼"}${Math.abs(bew)}` : "–"}</span>
      <span className="hm-tm">
        <Wappen url={z.logoUrl} initials={z.logoInitials} />
        <TeamName p={p} teamId={z.teamId} span>{z.name}</TeamName>
        {z.istEigen ? <span className="hm-du">DU</span> : z.istGegner ? <span className="hm-gg">GEGNER</span> : null}
      </span>
      <span data-bc-tip="Siege mit 3 Punkten – Siege mit 2 Punkten – Unentschieden – Niederlagen in Disziplin-Duellen">{z.bilanz ? sunText(z.bilanz) : "0-0-0-0"}</span>
      <span className={ton(z.verhaeltnis)}>{z.rang != null && z.verhaeltnis != null ? vz(z.verhaeltnis) : "–"}</span>
      <span><FormKaestchen form={z.form} /></span>
      <strong>{formatPunkte(z.punkte)}</strong>
    </button>
  );
}

function Tabelle({ p, sd }: { p: HomeV2ClientProps; sd: StartseiteDaten }) {
  const n = sd.zeilen.length;
  const grenzen = aufAbGrenzen(n, sd.mitPlayoff);
  return (
    <section className="hm-pan hm-p-tab" data-testid="hm-tabelle">
      <div className="hm-pk">
        <h2>{sd.ligaName} · Tabelle</h2>
        <span className="hm-sp" />
        <button type="button" className="hm-mehr" onClick={p.onOpenSeason}>Saisonstand <span aria-hidden="true">›</span></button>
      </div>
      <div className="hm-tab hm-t" style={{ gridTemplateRows: `1.7rem repeat(${Math.max(1, n)}, minmax(0, 1fr))` }}>
        <div className="hm-tz hm-kopf">
          <span>#</span><span>±</span><span>Team</span><span data-bc-tip="Siege mit 3 Punkten – Siege mit 2 Punkten – Unentschieden – Niederlagen, gezählt in Disziplin-Duellen">3P-2P-U-N</span><span>Verh.</span><span>Form</span><span>Pkt</span>
        </div>
        {sd.zeilen.map((z, i) => (
          <TabellenZeile key={z.teamId} p={p} z={z} index={i} />
        ))}
      </div>
      <div className="hm-tfuss">
        {sd.ligaTier === "liga2" ? <span><i style={{ background: "var(--gut)" }} />Aufstieg 1–{grenzen.aufstiegBis}</span> : null}
        {sd.ligaTier === "liga1" ? <span><i style={{ background: "var(--gut)" }} />Meister</span> : null}
        {sd.mitPlayoff && sd.ligaTier ? (
          <span>
            <i style={{ background: "var(--playoff)" }} />
            Playoff {sd.ligaTier === "liga2" ? `${grenzen.aufstiegBis + 1}–${grenzen.aufstiegChanceBis}` : `${grenzen.gefahrVon}–${grenzen.abstiegVon - 1}`}
          </span>
        ) : null}
        {sd.ligaTier === "liga1" ? <span><i style={{ background: "var(--warn)" }} />Abstieg {grenzen.abstiegVon}–{n}</span> : null}
        <span className="hm-sp" />
        <span className="hm-weg">3P-2P-U-N · Sieg 3 (5/6 Slots) oder 2 · Remis 1 · Nied. 0 · Gleichstand: Verhältnis</span>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------- Entscheidungen */

function Entscheidungen({ p, sd }: { p: HomeV2ClientProps; sd: StartseiteDaten | null }) {
  type Zeile = { id: string; klasse: string; icon: string; titel: string; detail: string; ziel: string; oeffne: () => void };
  const abgeleitet: Zeile[] = (sd?.entscheidungen ?? []).map((e) => ({
    id: e.id,
    klasse: e.ton === "rot" ? "" : e.ton === "gelb" ? "hm-w" : "hm-h",
    icon: e.ton === "grau" ? "i" : "!",
    titel: e.titel,
    detail: e.detail,
    ziel: e.zielText,
    oeffne:
      e.ziel.art === "einsatzliste"
        ? p.onOpenLineup
        : e.ziel.art === "kader"
          ? p.onOpenTeams
          : e.ziel.art === "spieler"
            ? (() => {
                const id = e.ziel.playerId;
                return () => p.onOpenPlayer(id);
              })()
            : p.onOpenInbox,
  }));
  const ausInbox: Zeile[] = p.inboxItems.map((i: HomeV2InboxItem) => ({
    id: `inbox-${i.id}`,
    klasse: i.severity === "critical" ? "" : i.severity === "warning" ? "hm-w" : "hm-h",
    icon: i.severity === "info" ? "i" : "!",
    titel: i.title,
    detail: i.detail,
    ziel: "öffnen ›",
    oeffne: p.onOpenInbox,
  }));
  // Abgeleitete Zeilen zuerst (aus dem echten Zustand), dann die Inbox; Einträge der Inbox, die dasselbe sagen, entfallen.
  const items = [...abgeleitet, ...ausInbox.filter((z) => !inboxEintragIstDoppelt(z.titel, abgeleitet))].slice(0, 5);
  if (items.length < 5) {
    const z = p.boardObjectives[0];
    if (z) {
      items.push({ id: `board-${z.objectiveId}`, klasse: "hm-h", icon: "i", titel: "Vorstandsziel", detail: z.label, ziel: "lesen ›", oeffne: p.onOpenBoardObjectives ?? p.onOpenInbox });
    }
  }
  return (
    <section className="hm-pan hm-p-ent" data-testid="hm-entscheidungen">
      <div className="hm-pk">
        <h2>Entscheidungen</h2>
        <span className="hm-sp" />
        <button type="button" className="hm-mehr" onClick={p.onOpenInbox}>Inbox{p.inboxOpenCount > 0 ? ` (${p.inboxOpenCount})` : ""} <span aria-hidden="true">›</span></button>
      </div>
      <div className="hm-ents">
        {items.length === 0 ? (
          <p className="hm-leer" style={{ padding: ".8rem .6rem" }}>Nichts offen. Alles erledigt.</p>
        ) : (
          items.map((e) => (
            <button key={e.id} type="button" className={`hm-ent ${e.klasse}`} onClick={e.oeffne}>
              <span className="hm-ik">{e.icon}</span>
              <span className="hm-tx">{e.titel}<PassendText as="small" mindest={0.8}>{e.detail}</PassendText></span>
              <span className="hm-go">{e.ziel}</span>
            </button>
          ))
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------- Kader */

function Kader({ p, sd }: { p: HomeV2ClientProps; sd: StartseiteDaten | null }) {
  const roster = sd ? Object.values(sd.formMoral) : [];
  const mitForm = roster.filter((a) => a.formVerfuegbar);
  const mitMoral = roster.filter((a) => a.moral != null);
  const schnitt = mitMoral.length ? mitMoral.reduce((x, a) => x + (a.moral ?? 0), 0) / mitMoral.length : null;
  return (
    <section className="hm-pan hm-p-kad" data-testid="hm-kader">
      <div className="hm-pk">
        <h2>Kader · Form &amp; Moral</h2>
        <span className="hm-zusatz">Die besten sechs nach Gesamtwert</span>
        <span className="hm-sp" />
        <button type="button" className="hm-mehr" onClick={p.onOpenTeams}>Ganzer Kader ({p.rosterCount}) <span aria-hidden="true">›</span></button>
      </div>
      <div className="hm-pb">
        <div className="hm-tfk">
          {mitForm.length > 0 || schnitt != null ? (
            <>
              <span className="hm-gk">Kader · Form</span>
              <span className="hm-zz">
                {[2, 1, 0, -1, -2].map((s) => (
                  <span key={s}><BcFormPfeil stufe={s} /><b className="hm-t">{mitForm.filter((a) => a.formStufe === s).length}</b></span>
                ))}
              </span>
              {schnitt != null ? (
                <>
                  <span className="hm-gk">Kader · Moral Ø</span>
                  <span className="hm-zz" style={{ gap: ".35rem" }}><BcMoralGesicht wert={schnitt} groesse={20} /></span>
                </>
              ) : null}
            </>
          ) : (
            <span className="hm-gk">Form und Moral entstehen nach dem ersten Spieltag</span>
          )}
        </div>
        <div className="hm-kk">
          {p.topPlayers.slice(0, 6).map((pl, i) => {
            const a = sd?.formMoral[pl.playerId];
            return (
              <button key={pl.playerId} type="button" className="hm-sk" onClick={() => p.onOpenPlayer(pl.playerId)}>
                {pl.portraitUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pl.portraitUrl} alt="" loading="lazy" decoding="async" />
                ) : null}
                <span className="hm-rg hm-t">{i + 1}</span>
                <span className="hm-un">
                  <PassendText as="b" mindest={0.62}><NamenLink als="span" titel="Spielerprofil öffnen" onOpen={() => p.onOpenPlayer(pl.playerId)}>{pl.name}</NamenLink></PassendText>
                  <small>{pl.className || pl.race ? <><KlassenIkon klasse={pl.className} />{[pl.className, pl.race].filter(Boolean).join(" · ")}</> : pl.contractLength != null ? `Vertrag ${bisEinschlText(pl.vertragBisSaison)}` : "\u00a0"}</small>
                  <span className="hm-ov hm-t">
                    <strong>{pl.playerOvr != null ? ZAHL.format(pl.playerOvr) : "–"}</strong>
                    {a ? <FormMoralMarke a={a} /> : null}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------- Finanzen (früher „Kasse“) */

function FinanzenKachel({ p, sd }: { p: HomeV2ClientProps; sd: StartseiteDaten | null }) {
  const kredit = (p.loanInstallment ?? 0) > 0 || (p.outstandingDebt ?? 0) > 0;
  // Gehalt nach der Regel von Chris: groß je Saison, klein je Spieltag.
  const spieltage = sd?.gesamtSpieltage && sd.gesamtSpieltage > 0 ? sd.gesamtSpieltage : null;
  const jeSpieltag = p.salaryTotal != null && spieltage ? p.salaryTotal / spieltage : null;
  return (
    <section className="hm-pan hm-p-fin" data-testid="hm-kasse">
      <div className="hm-pk">
        <h2>Finanzen</h2>
        <span className="hm-sp" />
        <button type="button" className="hm-mehr" onClick={p.onOpenFinances ?? p.onOpenTeams}>Finanzen <span aria-hidden="true">›</span></button>
      </div>
      <div className="hm-pb">
        <div className="hm-zeile hm-gross">
          <span>Gehälter <small>Saison</small></span>
          <strong className="hm-t">
            {coins(p.salaryTotal)}
            {jeSpieltag != null ? <small className="hm-klein">{coins(jeSpieltag)} je Spieltag</small> : null}
          </strong>
        </div>
        <div className="hm-zeile"><span>Saisonergebnis <small>GuV, ganze Saison</small></span><strong className={`hm-t ${ton(p.guv)}`}>{p.guv == null ? "—" : `${vz(p.guv)} C`}</strong></div>
        {kredit ? (
          <div className="hm-zeile"><span>Kredit <small>Rate je Saison {coins(p.loanInstallment)}</small></span><strong className="hm-t hm-minus">{coins(p.outstandingDebt)}</strong></div>
        ) : null}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------- Disziplinen */

/** Disziplin-Icon vor dem Namen (gemeinsame Quelle `getDisciplineIconSrc`); ohne Icon-Datei bleibt nur der Text. */
function DiszIkon({ id, name }: { id?: string | null; name: string }) {
  const src = getDisciplineIconSrc(id ?? null, name);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="hm-dik" src={src} alt="" aria-hidden="true" width={16} height={16} loading="lazy" decoding="async" /> : null;
}

function KlassenIkon({ klasse }: { klasse: string | null | undefined }) {
  const src = getClassIconSrc(klasse);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="hm-kik" src={src} alt="" aria-hidden="true" width={14} height={14} loading="lazy" decoding="async" /> : null;
}

function Kachel({ d, ligaFeld, ligaName }: { d: DisziplinKachel; ligaFeld: readonly number[]; ligaName: string }) {
  const stil = d.bild ? ({ "--bild": `url("${d.bild}")` } as CSSProperties) : undefined;
  // Farbkonzept (Chris, 19.12.): Rang 1 ist der Beste, Stufe aus dem Platz in der Liga (Skala Liga, weniger ist besser),
  // nie feste Rang-Grenzen. Die Mitte (Stufe 4, nur Zahl) bleibt ruhig, der Rand links sagt nur bei Stärke oder Schwäche etwas.
  const erg = d.rang ? stufeFuer({ wert: d.rang, skala: "liga", feld: ligaFeld, wenigerIstBesser: true }) : null;
  const randFarbe = erg && erg.stufe !== 4 ? ` sf-${erg.farbe}` : "";
  return (
    <div className={`hm-dk${randFarbe}${d.heute ? " hm-h" : ""}${d.gross ? " hm-gross" : ""}`} style={stil} data-bc-tip={`${d.name}: Kaderstärke-Rang ${d.rang ?? "–"}${d.gross ? " · Auftritt mit 5 oder 6 Plätzen: Sieg bringt 3 Punkte" : ""}`}>
      <small>
        <DiszIkon id={d.disciplineId} name={d.name} />
        {d.name}
      </small>
      {d.rang ? (
        <strong className="hm-t hm-rk">
          <WertKaestchen wert={d.rang} skala="liga" feld={ligaFeld} wenigerIstBesser feldName={ligaName} text={`${d.rang}.`} tip={`Kaderstärke-Rang in ${d.name}`} />
        </strong>
      ) : (
        <strong className="hm-t">–</strong>
      )}
      <em className="hm-t">{d.moeglich > 0 ? `${formatPunkte(d.punkte)} / ${formatPunkte(d.moeglich)} Pkt` : "noch offen"}</em>
    </div>
  );
}

function Disziplinen({ sd }: { sd: StartseiteDaten }) {
  // Vergleichsfeld der Rang-Skala: die Plätze 1 bis Ligagröße (Rang 1 und 2 blau, 19 und 20 rot bei 20 Teams).
  const ligaFeld = Array.from({ length: Math.max(sd.zeilen.length, 0) }, (_, i) => i + 1);
  return (
    <section className="hm-pan hm-p-dis" data-testid="hm-disziplinen">
      <div className="hm-pk">
        <h2>Disziplinen · Kaderstärke-Rang in {sd.ligaName}</h2>
        <span className="hm-sp" />
        <span className="hm-leg">
          <span><i style={{ outline: "2px solid var(--gold)", background: "none" }} />an diesem Spieltag</span>
          <span>klein: Duellpunkte bisher</span>
          <SkalaSchild skala="liga" name={sd.ligaName} />
        </span>
      </div>
      <div className="hm-dr">
        {sd.disziplinen.map((d) => (
          <Kachel key={d.disciplineId} d={d} ligaFeld={ligaFeld} ligaName={sd.ligaName} />
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------- Meldungsband */

function Band({ p, sd }: { p: HomeV2ClientProps; sd: StartseiteDaten }) {
  const l = sd.letzterSpieltag;
  const teile: ReactNode[] = [];
  if (l) {
    for (const m of l.meldungen as LetzteMeldung[]) {
      teile.push(
        <span key={m.id}>
          <b>{m.disziplin}</b> {m.text}
          {m.ergebnis ? ` ${m.ergebnis}` : ""} · <b className={m.ton === "plus" ? "hm-plus" : m.ton === "acht" ? "hm-acht" : "hm-null"}>{m.punkte > 0 ? `+${formatPunkte(m.punkte)}` : "0"}</b>
        </span>,
      );
    }
  }
  if (sd.besterDuellsieg || sd.spielerDesTages) {
    // "Das Beste des Spieltags": nur aus echten Daten (höchster Duellsieg, bester Spieler des Teams), sonst fehlt der Teil.
    teile.unshift(
      <span key="beste" data-testid="hm-beste">
        <b className="hm-plus">Das Beste des Spieltags</b>
        {sd.besterDuellsieg ? (
          <>
            {" "}· Höchster Sieg: <b>{sd.besterDuellsieg.disziplin}</b> {sd.besterDuellsieg.ergebnis}
          </>
        ) : null}
        {sd.spielerDesTages ? (
          <>
            {" "}· <span title="Bester Spieler deines Teams am letzten gewerteten Spieltag. Der Liga-MVP je Spieltag steht in der Bestenliste.">Dein Spieler des Tages</span>: <b><NamenLink titel="Spielerprofil öffnen" onOpen={() => p.onOpenPlayer(sd.spielerDesTages!.playerId)}>{sd.spielerDesTages.name}</NamenLink></b> {sd.spielerDesTages.formStufe != null ? <BcFormPfeil stufe={sd.spielerDesTages.formStufe} /> : null}
          </>
        ) : null}
      </span>,
    );
  }
  if (sd.tabellenfuehrer && sd.eigene) {
    teile.push(
      sd.tabellenfuehrer.name !== sd.eigene.name ? (
        <span key="fuehrer"><TeamName p={p} teamId={sd.tabellenfuehrer.teamId}>{sd.tabellenfuehrer.name}</TeamName> führt mit <b>{formatPunkte(sd.tabellenfuehrer.punkte)} Pkt</b></span>
      ) : (
        <span key="fuehrer">Du führst mit <b>{formatPunkte(sd.tabellenfuehrer.punkte)} Pkt</b></span>
      ),
    );
  }
  if (teile.length === 0) {
    teile.push(<span key="start">{sd.ligaName} · {sd.zeilen.length} Teams · {sd.gesamtSpieltage} Spieltage · je Spieltag <b>2 Disziplinen</b> · {siegRegelKurz()}, Remis 1, Niederlage 0</span>);
  }
  return (
    <div className="hm-ticker" data-testid="hm-band">
      <b className="hm-gk">{l ? `Spieltag ${l.nummer} · ${formatPunkte(l.punkte)} von ${formatPunkte(l.moeglich)} Pkt` : "Saisonauftakt"}</b>
      {teile}
    </div>
  );
}

/* ------------------------------------------------------------------------------------- Seite */

/** Entwurfsmaß der Seite in rem (Mockup: 1920x1080 bei 16 px, abzüglich 4 rem Icon-Schiene). */
const ENTWURF_BREITE_REM = 116;
const ENTWURF_HOEHE_REM = 67.5;

/**
 * Volle Fläche: Die Wurzelgröße der Seite (`--hm-u`) und ihre Höhe (`--hm-h`) richten sich nach dem, was die
 * Shell tatsächlich übrig lässt (Breite des Elternelements, Fensterhöhe abzüglich Oberkante) — nicht nach dem
 * Fenster allein. Ohne Messung (erste Zeichnung, Druckansicht) greifen die Rückfallwerte der CSS.
 */
function useVolleFlaeche(ref: React.RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const messe = () => {
      if (window.matchMedia("(max-width: 760px)").matches) {
        el.style.removeProperty("--hm-u");
        el.style.removeProperty("--hm-h");
        return;
      }
      const breite = el.parentElement?.clientWidth ?? window.innerWidth;
      const oben = el.getBoundingClientRect().top;
      const hoehe = Math.max(480, window.innerHeight - oben - 4);
      const u = Math.min(34, Math.max(12.5, Math.min(breite / ENTWURF_BREITE_REM, hoehe / ENTWURF_HOEHE_REM)));
      el.style.setProperty("--hm-u", `${u.toFixed(2)}px`);
      el.style.setProperty("--hm-h", `${Math.floor(hoehe)}px`);
      // Lässt die Shell unten noch Rand oder Fuß, scrollt die Seite: genau diesen Überstand abziehen.
      const ueber = document.documentElement.scrollHeight - window.innerHeight;
      if (ueber > 0) el.style.setProperty("--hm-h", `${Math.max(480, Math.floor(hoehe - ueber))}px`);
    };
    messe();
    const beobachter = new ResizeObserver(messe);
    if (el.parentElement) beobachter.observe(el.parentElement);
    window.addEventListener("resize", messe);
    return () => {
      beobachter.disconnect();
      window.removeEventListener("resize", messe);
    };
  }, [ref]);
}

export default function HomeModern(props: HomeV2ClientProps) {
  const sd = props.startseite ?? null;
  const wurzel = useRef<HTMLDivElement>(null);
  useVolleFlaeche(wurzel);
  return (
    <div className="hm bc" data-testid="home-modern" ref={wurzel}>
      <Kopf p={props} sd={sd} />
      <BandKacheln p={props} sd={sd} />
      {sd ? (
        <div className="hm-raster">
          <SpieltagKarte p={props} sd={sd} />
          <Tabelle p={props} sd={sd} />
          <Entscheidungen p={props} sd={sd} />
          <Kader p={props} sd={sd} />
          <FinanzenKachel p={props} sd={sd} />
          <Disziplinen sd={sd} />
          <Band p={props} sd={sd} />
        </div>
      ) : (
        <div className="hm-raster">
          <p className="hm-leer" style={{ gridColumn: "1 / 13" }}>Keine aktive Mannschaft: Wähle ein Team, dann füllt sich die Startseite.</p>
        </div>
      )}
    </div>
  );
}
