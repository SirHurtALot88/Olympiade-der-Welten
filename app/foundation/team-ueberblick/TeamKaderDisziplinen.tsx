"use client";

/**
 * REITER „KADER UND DISZIPLINEN“ FÜR FREMDE TEAMS (19.12., Scheibe F3; Mockup `schatten-ligen-teamprofil-19-12.html`, `#team/…/kader`).
 * „Wer holt wo die Punkte“: PP je Spieler und Disziplin der laufenden Saison (öffentliche Wertung, exakt), dazu Verträge nach Restlaufzeit und die
 * gebundene Gehaltslast der nächsten Saisons (Gehälter fremder Teams nur in 10er-Schritten). Zahlen aus `lib/foundation/team-reiter-modell.ts`.
 */
import type { CSSProperties } from "react";

import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { BcPanel } from "@/components/foundation/broadcast";
import type { TeamAchse } from "@/lib/foundation/team-seite-modell";
import type { TeamKaderDisziplinen } from "@/lib/foundation/team-reiter-modell";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";

import { f1, OvrWert, Portrait } from "./tue-bausteine";
import { bisEinschlText } from "@/lib/contracts/vertragsende";

const ACHSEN: ReadonlyArray<{ id: TeamAchse; kuerzel: string; name: string }> =
  [
    { id: "pow", kuerzel: "POW", name: "Power" },
    { id: "spe", kuerzel: "SPE", name: "Speed" },
    { id: "men", kuerzel: "MEN", name: "Mental" },
    { id: "soc", kuerzel: "SOC", name: "Social" },
  ];

const pp = (x: number | undefined) => (x == null ? "" : f1(x));

export default function TeamKaderDisziplinen({
  kd,
  saisonNr,
  onOpenPlayer,
  ohneMatrix = false,
}: {
  /** Auslandsklub: dort gibt es keine PP je Disziplin, nur Verträge und Gehaltslast. */
  ohneMatrix?: boolean;
  kd: TeamKaderDisziplinen;
  /** Nummer der laufenden Saison, für die Spaltenköpfe der Verträge („S4“). */
  saisonNr: number;
  onOpenPlayer: (playerId: string, activePlayerId: string) => void;
}) {
  const spaltenSort = {
    name: {
      wert: (z: TeamKaderDisziplinen["zeilen"][number]) => z.name,
      standard: "auf" as const,
    },
    ovr: { wert: (z: TeamKaderDisziplinen["zeilen"][number]) => z.ovrLiga ?? z.ovr },
    summe: { wert: (z: TeamKaderDisziplinen["zeilen"][number]) => z.summe },
  };
  const { sortiert, kopf } = useTabellenSortierung(kd.zeilen, spaltenSort, {
    key: "summe",
    richtung: "ab",
  });
  const th = (
    key: keyof typeof spaltenSort,
    text: string,
    titel: string,
    links?: boolean,
  ) => {
    const k = kopf(key);
    return (
      <button
        type="button"
        className={`tue-th${links ? " l" : ""}${k.aktiv ? " an" : ""}`}
        title={titel}
        onClick={k.onKlick}
      >
        {text}
        {k.pfeil}
      </button>
    );
  };
  const gruppen = ACHSEN.map((a) => ({
    ...a,
    spalten: kd.spalten.filter((s) => s.achse === a.id),
  })).filter((g) => g.spalten.length > 0);
  const rasterSpalten = `calc(16 * var(--tsu)) repeat(${kd.spalten.length}, minmax(0, 1fr)) calc(3.6 * var(--tsu))`;
  const maxLast = Math.max(1, ...kd.gehaltslast.map((g) => g.wert));
  const jahre = kd.jahre;
  // Legende zur Warnfarbe: die Saison, mit der die „bald“-Verträge enden.
  const bald = kd.vertraege.find((v) => v.restSaisons === 2)?.vertragBis ?? null;

  return (
    <div
      className={`tue-koerper tue-koerper--kd${ohneMatrix ? " tue-koerper--ohne-matrix" : ""}`}
      data-testid="team-kader-disziplinen"
    >
      {ohneMatrix ? null : (
      <BcPanel
        className="tue-kader tue-kdp"
        titel="Wer holt wo die Punkte"
        kopfInhalt={
          <>
            <span
              className="tue-hinweis"
              title="PP der laufenden Saison je Spieler und Disziplin, aus den gewerteten Spieltagen. Umrandet: der Spieler im Team mit den meisten PP in dieser Disziplin."
            >
              PP je Spieler und Disziplin, laufende Saison
            </span>
            <span className="tue-legende">
              {gruppen.map((g) => (
                <span
                  key={g.id}
                  className="tue-achsen"
                  style={{ "--c": `var(--bereich-${g.id})` } as CSSProperties}
                >
                  <i />
                  {g.kuerzel}
                </span>
              ))}
            </span>
          </>
        }
      >
        <div
          className="tue-kd"
          role="table"
          style={{ "--kd-spalten": rasterSpalten } as CSSProperties}
        >
          <div className="tue-kd__kopf" role="row">
            <span className="tue-kd__links">
              {th("name", "Spieler", "Name", true)}
              {kd.zeilen.some((z) => z.ovrText != null)
                ? th("ovr", "Stärke", "Stärke aus deinem Scouting als Spanne, sortiert nach der Mitte")
                : th(
                    "ovr",
                    "OVR Liga",
                    "OVR Liga: Gesamtwert gemessen an der eigenen Liga (bester Stammspieler = 100), Farbe = Stufe in der Liga.",
                  )}
            </span>
            {gruppen.flatMap((g) =>
              g.spalten.map((s) => {
                const ik = getDisciplineIconSrc(s.id, s.name);
                return (
                  <span
                    key={s.id}
                    className="tue-kd__dz"
                    style={{ "--c": `var(--bereich-${g.id})` } as CSSProperties}
                    title={`${s.name} · ${g.kuerzel} ${g.name}`}
                  >
                    {ik ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={ik}
                        alt=""
                        width={18}
                        height={18}
                        loading="lazy"
                      />
                    ) : null}
                    <small>{s.name}</small>
                  </span>
                );
              }),
            )}
            <span className="tue-kd__pp">
              {th("summe", "PP", "PP der Saison, Summe über alle Disziplinen")}
            </span>
          </div>
          <div className="tue-kd__zeilen">
            {sortiert.map((z) => (
              <button
                type="button"
                key={z.playerId}
                role="row"
                className="tue-kd__zeile"
                onClick={() => onOpenPlayer(z.playerId, z.activePlayerId)}
                data-testid="kd-zeile"
                title={`${z.name}: ${f1(z.summe)} PP in dieser Saison. Klick öffnet das Profil.`}
              >
                <span className="tue-kd__wer">
                  <Portrait
                    src={z.portraitUrl}
                    initials={z.portraitInitials}
                    name={z.name}
                    klasse={z.className}
                  />
                  <b>{z.name}</b>
<OvrWert ovr={z.ovr} ovrLiga={z.ovrLiga} sicht={kd.ovrSicht} text={z.ovrText} />
                </span>
                {kd.spalten.map((s) => {
                  const w = z.pp[s.id];
                  return (
                    <span
                      key={s.id}
                      className={`tue-kd__z${w != null ? " hat" : ""}${z.fuehrt.includes(s.id) ? " fuehrt" : ""}`}
                      title={
                        w != null
                          ? `${z.name} in ${s.name}: ${f1(w)} PP`
                          : undefined
                      }
                    >
                      <b className="bc-t">{pp(w)}</b>
                    </span>
                  );
                })}
                <span className="tue-kd__summe bc-t">{f1(z.summe)}</span>
              </button>
            ))}
          </div>
          <div className="tue-kd__fuss" role="row">
            <span title="Summe der PP des aktuellen Kaders in jeder Disziplin">
              Team-PP
            </span>
            {kd.spalten.map((s) => (
              <b key={s.id} className="bc-t">
                {s.teamPp > 0 ? f1(s.teamPp) : "—"}
              </b>
            ))}
            <b className="bc-t tue-kd__summe">{f1(kd.teamSumme)}</b>
          </div>
          <div className="tue-kd__fuss tue-kd__fuss--rang" role="row">
            <span title="Rang des Kaders in der eigenen Liga nach PP in dieser Disziplin (Rang 1 ist der beste)">
              Rang in der Liga
            </span>
            {kd.spalten.map((s) => (
              <b key={s.id} className={`bc-t ${s.rangKlasse}`}>
                {s.rang != null ? `${s.rang}.` : "—"}
              </b>
            ))}
            <span />
          </div>
        </div>
      </BcPanel>
      )}

      <div className="tue-rechts">
        <BcPanel
          className="tue-vtr"
          titel="Verträge"
          kopfInhalt={
            <>
              <span className="tue-hinweis">Vertragsende und Gehalt</span>
              <span className="tue-legende">
                <i className="rot" />
                läuft aus <i className="gold" />
                {bald != null ? bisEinschlText(bald) : "bald"}
              </span>
            </>
          }
          data-testid="team-kd-vertraege"
        >
          <div className="tue-vt2">
            <div className="tue-vt2__kopf">
              <span>Spieler</span>
              <span
                className="tue-vt2__s"
                style={{
                  gridTemplateColumns: `repeat(${jahre.length}, minmax(0, 1fr))`,
                }}
              >
                {jahre.map((n) => (
                  <i key={n}>S{saisonNr + n - 1}</i>
                ))}
              </span>
              <span className="r">Gehalt</span>
            </div>
            {kd.vertraege.map((v) => {
              const rest = Math.max(
                0,
                Math.min(jahre.length, Math.round(v.restSaisons ?? 0)),
              );
              // Der Balken reicht bis zur letzten Vertragssaison (nach der Saisonende-Alterung ist das eine Spalte mehr als der Countdown).
              const spalten = v.vertragBis != null ? Math.min(jahre.length, v.vertragBis - saisonNr + 1) : rest;
              const art = rest <= 1 ? "aus" : rest === 2 ? "bald" : "lang";
              return (
                <button
                  type="button"
                  key={v.playerId}
                  className="tue-vt2__zeile"
                  onClick={() => onOpenPlayer(v.playerId, v.playerId)}
                  title={v.vertragBis != null ? `${v.name}: Vertrag ${bisEinschlText(v.vertragBis)}` : v.name}
                >
                  <b>{v.name}</b>
                  <span
                    className="tue-vt2__bahn"
                    style={{
                      gridTemplateColumns: `repeat(${jahre.length}, minmax(0, 1fr))`,
                    }}
                  >
                    <i
                      className={art}
                      style={{ gridColumn: `1 / span ${Math.max(1, spalten)}` }}
                    />
                  </span>
                  <span className="bc-t r">{v.gehaltText ?? "—"}</span>
                </button>
              );
            })}
          </div>
        </BcPanel>

        <BcPanel
          className="tue-gl"
          titel="Gehaltslast"
          kopfInhalt={
            <span className="tue-hinweis">
              {kd.auslaufend}{" "}
              {kd.auslaufend === 1 ? "Vertrag läuft" : "Verträge laufen"} aus
            </span>
          }
          data-testid="team-kd-gehaltslast"
        >
          <div
            className="tue-gl__bal"
            style={{
              gridTemplateColumns: `repeat(${jahre.length}, minmax(0, 1fr))`,
            }}
          >
            {kd.gehaltslast.map((g) => (
              <div
                key={g.nr}
                className="tue-gl__s"
                title={`Saison ${saisonNr + g.nr - 1}: ${g.text} C Gehalt für ${g.spieler} Spieler gebunden${g.exakt ? "" : " (fremde Gehälter in 10er-Schritten)"}`}
              >
                <span className="tue-gl__z bc-t">
                  {g.text === "—" ? "" : `${g.text} C`}
                </span>
                <div className="tue-gl__bahn">
                  <i style={{ height: `${(g.wert / maxLast) * 100}%` }}>
                    <small className="bc-t">
                      {g.spieler > 0 ? `${g.spieler} Sp.` : ""}
                    </small>
                  </i>
                </div>
                <span className="tue-gl__x">S{saisonNr + g.nr - 1}</span>
              </div>
            ))}
          </div>
        </BcPanel>
      </div>
    </div>
  );
}
