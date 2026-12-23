"use client";

import { useMemo } from "react";

import { Tafel } from "@/app/foundation/spielerprofil/bausteine";
import { useAwardsReiter } from "@/app/foundation/spielerprofil/awards/use-awards-reiter";
import { AwardEmblem } from "@/components/foundation/awards/AwardEmblem";
import { awardKarten, STUFE_WORT, type AwardKarte } from "@/lib/foundation/spielerprofil-karriere-awards";
import { zahlText, type AwardsReiterModell, type Rekord } from "@/lib/foundation/spielerprofil-awards-modell";
import { pronomen, type Pronomen } from "@/lib/text/pronomen";
import { Liste, Tipp, type Eintrag } from "./teile";

/**
 * AWARD-TAFEL (23.12.): eine Karte je Auszeichnung, ersetzt den Reiter „Awards“. Gewonnen (farbig, mit Saison und Stufe) und
 * laufendes Rennen (nur unter den besten zehn, in Worten) stehen nie im selben Zeichen.
 */
export function AwardsTafel({
  playerId,
  name,
  geschlecht,
  sds,
  vorgabe,
  zeilen: reihen = 3,
}: {
  playerId: string;
  name: string;
  geschlecht?: string | null;
  /** Wie oft er „Spieler des Spiels“ war (die meisten PP im Duell); `null` = nicht gespeichert. */
  sds: number | null;
  /** Fertiges Modell statt Abruf (Tests, Aufnahmen). */
  vorgabe?: AwardsReiterModell | null;
  /** Kartenreihen: zwei, wenn die Tafel breit liegt (bis drei Saisons), sonst drei. */
  zeilen?: number;
}) {
  const { modell, fehler } = useAwardsReiter(playerId, vorgabe);
  const karten = useMemo(() => (modell ? awardKarten(modell) : []), [modell]);
  const wie = pronomen(geschlecht);
  const spalten = Math.max(1, Math.ceil((karten.length + 1) / reihen));
  return (
    <Tafel
      titel="Awards"
      klein={modell ? "farbig = gewonnen" : undefined}
      testId="spielerprofil-karriere-awards"
      className="kr-awards"
      rechts={modell ? <Marken modell={modell} wie={wie} /> : null}
    >
      {modell ? (
        <div className="kr-aw" style={{ gridTemplateRows: `repeat(${reihen}, minmax(0, 1fr))`, gridTemplateColumns: `repeat(${spalten}, minmax(0, 1fr))` }}>
          <SdsKarte anzahl={sds} wie={wie} />
          {karten.map((k) => (
            <Karte key={k.id} karte={k} modell={modell} name={name} />
          ))}
        </div>
      ) : (
        <div className="kr-leer" role="status">
          {fehler ? "Die Awards konnten nicht geladen werden." : "Awards werden gerechnet …"}
        </div>
      )}
    </Tafel>
  );
}

/** Platzhalter, bis „Spieler des Spiels“ ein eigenes Zeichen hat (nichts bestellt). */
function Stern() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="#3b2c0c" stroke="#f2c94c" strokeWidth="3" />
      <circle cx="24" cy="24" r="16.5" fill="none" stroke="rgba(242,201,76,.45)" strokeWidth="1.5" />
      <path d="M24 9.5l4.3 9.2 10 1.2-7.4 6.8 1.9 9.9L24 31.6l-8.8 5 1.9-9.9-7.4-6.8 10-1.2z" fill="#f2c94c" stroke="#8a6a12" strokeWidth="1.2" />
    </svg>
  );
}

function SdsKarte({ anzahl, wie }: { anzahl: number | null; wie: Pronomen }) {
  const da = (anzahl ?? 0) > 0;
  return (
    <Tipp
      ausrichtung="links"
      klasse={`kr-ak${da ? " is-da" : " is-offen"}`}
      inhalt={<Liste titel="Spieler des Spiels" hinweis={anzahl == null ? "Nicht gespeichert." : `So oft hatte ${wie.er} in einem Duell die meisten PP beider Teams.`} />}
    >
      <Stern />
      <span className="kr-ak__n">Spieler des Spiels</span>
      <span className="kr-ak__s">{da ? <b className="is-1">{anzahl}×</b> : null}</span>
    </Tipp>
  );
}

function Karte({ karte, modell, name }: { karte: AwardKarte; modell: AwardsReiterModell; name: string }) {
  const da = karte.siege.length > 0;
  return (
    <Tipp klasse={`kr-ak${da ? " is-da" : " is-offen"}`} inhalt={<KartenHover karte={karte} modell={modell} name={name} />}>
      <AwardEmblem emblem={karte.emblem} stufe={karte.stufe ?? 1} label={karte.label} groesse={2.5} aus={!da} ohneTitel />
      <span className="kr-ak__n">{karte.label}</span>
      <span className="kr-ak__s" data-testid={`karriere-award-${karte.id}`}>
        {karte.siegZeilen.map((z) => (
          <b key={z.stufe} className={`is-${z.stufe}`}>
            {z.text}
          </b>
        ))}
        {karte.imRennen != null ? <em>Im Rennen: Platz {karte.imRennen}</em> : null}
      </span>
    </Tipp>
  );
}

/** Alles, was nicht auf der Karte steht: Siege mit Wert, Stand der laufenden Saison, Abstand, wer führt. */
function KartenHover({ karte, modell, name }: { karte: AwardKarte; modell: AwardsReiterModell; name: string }) {
  const z = karte.zeile;
  const j = z.jetzt;
  const n = modell.aktuell.nummer;
  const fmt = (v: number) => (z.id === "mip" ? `+${zahlText(v, z.stellen)}` : `${zahlText(v, z.stellen)}${z.einheit}`);
  const eintraege: Eintrag[] = [
    ...karte.siege.map((s) => ({ vor: s.kurz, text: `gewonnen: ${STUFE_WORT[s.stufe]}${s.team ? ` · ${s.team}` : ""}`, rechts: s.wertText ?? undefined })),
    {
      text: <b>{`Laufende Saison ${n}`}</b>,
      rechts:
        j.gebucht ? "vergeben" : j.art === "verdeckt" ? "verdeckt" : j.rang == null || (z.id === "meister" && j.grund) ? "nicht im Rennen" : `Platz ${j.rang}${j.von ? ` von ${j.von}` : ""}`,
    },
  ];
  const offen = j.art === "rang" && !j.gebucht && !(z.id === "meister" && j.grund);
  if (offen && j.wertText) eintraege.push({ text: name, rechts: j.wertText });
  if (offen && j.fuehrt) eintraege.push({ text: `Es führt: ${j.fuehrt.name}${j.fuehrt.team ? ` (${j.fuehrt.team})` : ""}`, rechts: j.fuehrt.wertText ?? undefined });
  if (offen && !j.drin && j.fehlt != null) eintraege.push({ text: `Fehlt bis Platz ${j.plaetze}`, rechts: j.fehlt > 0 ? fmt(j.fehlt) : "gleichauf" });
  if (offen && !j.drin && j.grenzeVerdeckt) eintraege.push({ text: `Abstand bis Platz ${j.plaetze}`, rechts: "verdeckt" });
  if (offen && j.drin && j.vorsprung != null) eintraege.push({ text: `Vorsprung auf Platz ${j.plaetze + 1}`, rechts: `+${fmt(j.vorsprung).replace(/^\+/, "")}` });
  const stand = offen ? `Stand nach ${modell.gespielteSpieltage} von ${modell.spieltageGesamt} Spieltagen.` : j.art !== "rang" || (z.id === "meister" && j.grund) ? (j.grund ?? "") : "";
  return <Liste titel={karte.label} schild={karte.siege.length ? `${karte.siege.length}× gewonnen` : undefined} eintraege={eintraege} hinweis={`Gemessen wird: ${z.misst}. ${stand}`.trim()} />;
}

/** Rekorde, Moral und Werbewert als kleine Marken im Tafelkopf; die Liste steht im Hover. */
function Marken({ modell, wie }: { modell: AwardsReiterModell; wie: Pronomen }) {
  const s = modell.spieltag;
  const med = modell.medaillenMitTeam;
  const gehalten: Rekord[] = modell.rekorde.filter((r) => r.haelt);
  const rekorde: Eintrag[] = [
    ...gehalten.map((r) => ({ text: r.label, rechts: r.wert })),
    { text: "Spieler des Spieltags", rechts: `${s.laufbahn}×` },
    { text: `Meiste PP ${wie.sein("es")} Teams an einem Spieltag`, rechts: `${s.teambester}×` },
    { text: "Disziplin-Medaillen mit dem Team", rechts: `${med.gold} G · ${med.silber} S · ${med.bronze} B` },
  ];
  const w = modell.wirkung;
  return (
    <span className="kr-marken">
      <Tipp ausrichtung="rechts" klasse="kr-marke" inhalt={<Liste titel="Rekorde und Zähler" eintraege={rekorde} hinweis={gehalten.length ? undefined : "Hält keinen Rekord aus dem Rekordbuch."} />}>
        Rekorde <b>{gehalten.length}</b>
      </Tipp>
      {w.moral ? (
        <Tipp
          ausrichtung="rechts"
          klasse="kr-marke"
          inhalt={<Liste titel="Moral aus Awards" eintraege={w.eintraege.filter((e) => e.moral).map((e) => ({ vor: e.kurz, text: "Moral", rechts: `+${zahlText(e.moral, 0)}` }))} />}
        >
          Moral <b>+{zahlText(w.moral, 0)}</b>
        </Tipp>
      ) : null}
      {w.werbewert ? (
        <Tipp
          ausrichtung="rechts"
          klasse="kr-marke"
          inhalt={<Liste titel="Werbewert aus Awards" eintraege={w.eintraege.filter((e) => e.werbewert).map((e) => ({ vor: e.kurz, text: "Werbewert", rechts: `+${zahlText(e.werbewert, 1)}` }))} />}
        >
          Werbewert <b>+{zahlText(w.werbewert, 1)}</b>
        </Tipp>
      ) : null}
    </span>
  );
}
