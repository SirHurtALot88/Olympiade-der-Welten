"use client";

import { useState } from "react";

import { AwardEmblem } from "@/components/foundation/awards/AwardEmblem";
import { awardDef } from "@/lib/awards/awards-katalog";
import {
  IN_REICHWEITE_BIS,
  vitrine,
  zahlText,
  type AwardsReiterModell,
  type AwardsZusammenfassung,
  type AwardZeile,
  type Rekord,
} from "@/lib/foundation/spielerprofil-awards-modell";
import type { Pronomen } from "@/lib/text/pronomen";
import { Abstand, Bahn, RangKaestchen, tipJetzt, type AwardsHoverKontext } from "./AwardTabelle";
import { AWARD_EMBLEM } from "./emblem-zuordnung";
import { STUFEN_WORT, Tip } from "./hover";

/** So viele Awards zeigt „Im Rennen“ hoechstens, damit die Vitrine ihren Platz behaelt. */
const RENNEN_ZEILEN = 6;

type Richtung<K> = { k: K; umgekehrt: boolean } | null;
const sortKlasse = <K,>(s: Richtung<K>, k: K, basis = "") => [basis, s?.k === k ? `is-sort${s.umgekehrt ? " is-hoch" : ""}` : ""].filter(Boolean).join(" ") || undefined;
const umschalten = <K,>(s: Richtung<K>, k: K): Richtung<K> => ({ k, umgekehrt: s?.k === k ? !s.umgekehrt : false });

export function RennenTafel({ kontext, zusammenfassung }: { kontext: AwardsHoverKontext; zusammenfassung: AwardsZusammenfassung }) {
  const m = kontext.modell;
  const [sort, setSort] = useState<Richtung<"award" | "rang" | "wert">>(null);
  const nah = [...zusammenfassung.drin, ...zusammenfassung.inReichweite];
  // Niemand unter den ersten zwoelf: die naechstliegenden zeigen, klar benannt.
  const ohneNahe = nah.length === 0;
  const alle = ohneNahe
    ? m.zeilen.filter((z) => z.gruppe === "liga" && z.jetzt.art === "rang").sort((a, b) => a.jetzt.rang! - b.jetzt.rang!)
    : nah;
  let liste: AwardZeile[] = alle.slice(0, RENNEN_ZEILEN);
  const mehr = alle.slice(RENNEN_ZEILEN);
  if (sort) {
    const d = sort.umgekehrt ? -1 : 1;
    liste = [...liste].sort((a, b) =>
      d * (sort.k === "award" ? a.label.localeCompare(b.label, "de") : sort.k === "rang" ? a.jetzt.rang! - b.jetzt.rang! : (b.jetzt.wert ?? 0) - (a.jetzt.wert ?? 0)),
    );
  }
  const rest = m.spieltageGesamt - m.gespielteSpieltage;
  return (
    <section className="spa-tafel" data-testid="awards-rennen">
      <header>
        <h2>Im Rennen</h2>
        <small>
          Saison {m.aktuell.nummer} · {m.gebucht ? "vergeben" : `noch ${rest} ${rest === 1 ? "Spieltag" : "Spieltage"}`}
        </small>
        <span className="spa-leg">
          <span><i className="is-bronze" />Platz 3</span>
          <span><i className="is-gold" />Platz 1</span>
        </span>
      </header>
      {ohneNahe && liste.length ? <p className="spa-hinweis">Nirgends unter den ersten {IN_REICHWEITE_BIS}. Am nächsten dran:</p> : null}
      {liste.length ? (
        <div className="spa-dt spa-rn">
          <div className="spa-kp">
            <button type="button" className={sortKlasse(sort, "award", "li")} onClick={() => setSort(umschalten(sort, "award"))}>Award</button>
            <button type="button" className={sortKlasse(sort, "rang")} onClick={() => setSort(umschalten(sort, "rang"))}>Rang</button>
            <button type="button" className={sortKlasse(sort, "wert")} onClick={() => setSort(umschalten(sort, "wert"))}>Wert</button>
            <span className="li">Stand</span>
            <span>bis Platz 3</span>
          </div>
          {liste.map((z) => (
            <Tip key={z.id} className="spa-z" inhalt={tipJetzt(kontext, z)} testId={`awards-rennen-${z.id}`}>
              <span className="li">{z.label}</span>
              <span><RangKaestchen rang={z.jetzt.rang!} feld={m.feld} /></span>
              <span><b>{z.jetzt.wert != null ? zahlText(z.jetzt.wert, z.stellen) : "–"}</b></span>
              <span className="li"><Bahn z={z} /></span>
              <span><Abstand z={z} /></span>
            </Tip>
          ))}
        </div>
      ) : (
        <p className="spa-hinweis">Noch kein Spieltag gewertet.</p>
      )}
      <div className="spa-raus">
        {mehr.length ? (
          <Tip className="spa-chip" inhalt={{ titel: "Außerdem in Reichweite", zeilen: mehr.map((z) => ({ name: z.label, wert: `${z.jetzt.rang}.` })) }}>
            +{mehr.length} weitere
          </Tip>
        ) : null}
        {zusammenfassung.nichtImRennen.length ? <span>Nicht im Rennen</span> : null}
        {zusammenfassung.nichtImRennen.map((z) => (
          <Tip key={z.id} className="spa-chip" inhalt={{ titel: z.label, zeilen: [{ name: "Gemessen wird", wert: z.misst }], fuss: z.jetzt.grund ?? undefined }} testId={`awards-raus-${z.id}`}>
            {z.label}
          </Tip>
        ))}
      </div>
    </section>
  );
}

/** Bis acht Stuecke wie im Mockup (Name, Saisons, Wert); darueber kompakt, die Saisons stehen dann im Hover. */
export function VitrineTafel({ modell, pronomen }: { modell: AwardsReiterModell; pronomen: Pronomen }) {
  const stuecke = vitrine(modell);
  return (
    <section className="spa-tafel spa-vitrine" data-testid="awards-vitrine">
      <header>
        <h2>Vitrine</h2>
        <small>{stuecke.length ? "alle ersten Plätze, Kronen und Titel" : `${pronomen.er === "es" ? "Es" : pronomen.Er} hat noch nichts gewonnen`}</small>
      </header>
      {stuecke.length ? (
        <div className={`spa-vit${stuecke.length > 8 ? " is-voll" : ""}${stuecke.length > 12 ? " is-eng" : ""}`}>
          {stuecke.map((p) => (
            <Tip
              key={p.id}
              className="spa-pl"
              testId={`awards-pokal-${p.id}`}
              inhalt={{
                titel: `${p.label}${p.saisons.length > 1 ? ` · ${p.saisons.length} ×` : ""}`,
                zeilen: [
                  ...p.eintraege.map((e) => ({
                    name: `${e.kurz}${e.team ? ` · ${e.team}` : ""}`,
                    wert: e.wert ?? (p.art === "stern" ? "im Team" : "Sieger"),
                  })),
                  ...(p.art === "stern" ? [{ name: "Bestes Team", wert: `${STUFEN_WORT[p.stufe]}` }] : []),
                  { name: "Gemessen wird", wert: p.misst },
                ],
                fuss: p.begruendung ?? undefined,
              }}
            >
              <AwardEmblem emblem={AWARD_EMBLEM[p.id] ?? "medaille"} stufe={p.stufe} label={p.label} groesse={2.3} />
              <b>{p.label}</b>
              {stuecke.length > 8 ? (
                <span className="spa-wt">
                  {p.saisons.length > 1 ? `${p.saisons.length} ×` : p.saisons[0]}
                  {stuecke.length <= 12 && p.wert ? <em>{p.wert}</em> : null}
                </span>
              ) : (
                <>
                  <small>
                    {p.saisons.length > 1 ? `${p.saisons.length} × · ` : ""}
                    {p.saisons.length > 4 ? `${p.saisons.slice(0, 3).join(", ")} …` : p.saisons.join(", ")}
                  </small>
                  <span className="spa-wt">
                    {p.wert ?? ""}
                    {/* „Bestwert“ nur bei Zahlen: der Saisonrueckblick speichert keine, dort steht das Team. */}
                    {p.saisons.length > 1 && p.eintraege.some((e) => e.kurz === p.bestSaison && e.wert) ? <em>Bestwert {p.bestSaison}</em> : null}
                  </span>
                </>
              )}
            </Tip>
          ))}
        </div>
      ) : (
        <div className="spa-vit spa-vit--leer">
          {modell.zeilen.map((z) => (
            <Tip
              key={z.id}
              className="spa-platz"
              inhalt={{ titel: `${z.label}: noch nicht gewonnen`, fuss: awardDef(z.id)?.kriterium ?? `Gemessen wird: ${z.misst}.` }}
            >
              <AwardEmblem emblem={AWARD_EMBLEM[z.id] ?? "medaille"} stufe={1} label={z.label} groesse={2.1} aus />
              <small>{z.label}</small>
            </Tip>
          ))}
        </div>
      )}
    </section>
  );
}

type RekordSort = "label" | "wert" | "stand";

export function RekordTafel({ modell, zusammenfassung, pronomen }: { modell: AwardsReiterModell; zusammenfassung: AwardsZusammenfassung; pronomen: Pronomen }) {
  const [sort, setSort] = useState<Richtung<RekordSort>>(null);
  const s = modell.spieltag;
  const med = modell.medaillenMitTeam;
  const zaehler: Rekord[] = [
    {
      id: "z-spieltag",
      label: "Spieler des Spieltags",
      wert: `${s.laufbahn} ×`,
      wann: "Laufbahn",
      stand: s.zuletzt ? `zuletzt ${s.zuletzt}` : "noch nie Tagesbester",
      haelt: false,
      details: s.jeSaison.map((x) => ({ name: x.kurz, wert: `${x.tage} ×` })),
    },
    {
      id: "z-teambester",
      label: "Beste Leistung im eigenen Team",
      wert: `${s.teambester} ×`,
      wann: "Laufbahn",
      stand: `an ${s.teambester} ${s.teambester === 1 ? "Spieltag" : "Spieltagen"}`,
      haelt: false,
      details: [{ name: "Gemessen wird", wert: `meiste PP ${pronomen.sein("es")} Teams an einem Spieltag` }],
    },
    ...(modell.saisons.length
      ? [{
          id: "z-medaillen",
          label: "Disziplin-Medaillen mit dem Team",
          wert: String(med.gold + med.silber + med.bronze),
          wann: "Laufbahn",
          stand: `${med.gold} Gold · ${med.silber} Silber · ${med.bronze} Bronze`,
          haelt: false,
          details: [{ name: "Gold", wert: String(med.gold) }, { name: "Silber", wert: String(med.silber) }, { name: "Bronze", wert: String(med.bronze) }],
        }]
      : []),
  ];
  // Zuerst, was der Spieler haelt, dann die Zaehler, dann die Rekorde anderer.
  let zeilen = [...modell.rekorde.filter((r) => r.haelt), ...zaehler, ...modell.rekorde.filter((r) => !r.haelt)];
  if (sort) {
    const d = sort.umgekehrt ? -1 : 1;
    const zahl = (r: Rekord) => Number.parseFloat(r.wert.replace(/\./g, "").replace(",", ".")) || 0;
    zeilen = [...zeilen].sort((a, b) => d * (sort.k === "label" ? a.label.localeCompare(b.label, "de") : sort.k === "wert" ? zahl(b) - zahl(a) : a.stand.localeCompare(b.stand, "de")));
  }
  const gehalten = zusammenfassung.rekordeGehalten.length;
  return (
    <section className="spa-tafel" data-testid="awards-rekorde">
      <header>
        <h2>Rekorde und Zähler</h2>
        <small>{gehalten ? `${pronomen.er} hält ${gehalten} aus dem Rekordbuch` : "Rekordbuch dieser Saison"}</small>
      </header>
      <div className="spa-rolle">
        <div className="spa-dt spa-rk">
          <div className="spa-kp">
            <button type="button" className={sortKlasse(sort, "label", "li")} onClick={() => setSort(umschalten(sort, "label"))}>Rekord</button>
            <button type="button" className={sortKlasse(sort, "wert")} onClick={() => setSort(umschalten(sort, "wert"))}>Wert</button>
            <span>Wann</span>
            <button type="button" className={sortKlasse(sort, "stand", "li")} onClick={() => setSort(umschalten(sort, "stand"))}>Stand</button>
          </div>
          {zeilen.map((r) => (
            <Tip key={r.id} className="spa-z" inhalt={{ titel: r.label, zeilen: r.details.map((x) => ({ name: x.name, wert: x.wert })) }} testId={`awards-rekord-${r.id}`}>
              <span className="li">{r.label}</span>
              <span><b>{r.wert}</b></span>
              <span>{r.wann}</span>
              <span className={`li ${r.haelt ? "spa-haelt" : "spa-weg"}`}><span className="spa-kurz">{r.stand}</span></span>
            </Tip>
          ))}
        </div>
      </div>
    </section>
  );
}
