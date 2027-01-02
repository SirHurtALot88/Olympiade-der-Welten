"use client";

/**
 * REITER „FINANZEN UND TRANSFERS“ FÜR FREMDE TEAMS (19.12., Scheibe F4; Mockup `schatten-ligen-teamprofil-19-12.html`, `#team/…/finanzen`).
 * Vermögen, Einnahmen und Ausgaben je abgeschlossener Saison (exakt), die laufende Saison im Nebel (Kasse als Bereich, Quellen nur mit den
 * öffentlichen Ablösen), Transferchronik, Transfersaldo, Arena und Hauptsponsor. Zahlen aus `lib/foundation/team-reiter-modell.ts`.
 */
import { marktwertAnzeigeText } from "@/lib/marktwert/marktwert-anzeige";
import { de } from "@/app/foundation/transfermarkt-modern/tm-format";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { BcPanel } from "@/components/foundation/broadcast";
import type {
  FinQuelle,
  TeamFinanzen,
  TeamVerlauf,
} from "@/lib/foundation/team-reiter-modell";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";

import TeamFinanzKopf from "./TeamFinanzKopf";
import { VermoegenBalken, VermoegenKopf } from "./TeamVerlauf";
import { f1, mitVorzeichen, Portrait } from "./tue-bausteine";

function EinAus({
  fin,
  laufendNr,
}: {
  fin: TeamFinanzen;
  laufendNr: number | null;
}) {
  const max = Math.max(1, ...fin.saisons.flatMap((s) => [s.ein, s.aus]));
  const spalten =
    fin.saisons.length + (laufendNr != null && fin.quellenNebel ? 1 : 0);
  if (fin.saisons.length === 0) {
    return (
      <p className="tue-leer">
        Noch keine Zahlen (siehe Kontostand oben).
      </p>
    );
  }
  return (
    <div
      className="tue-ea"
      style={{ gridTemplateColumns: `repeat(${spalten}, minmax(0, 1fr))` }}
      data-testid="tue-einaus"
    >
      {fin.saisons.map((s) => (
        <div
          key={s.seasonId}
          className="tue-ea__s"
          title={`S${s.nr}: Einnahmen ${f1(s.ein)} C, Ausgaben ${f1(s.aus)} C, Ergebnis ${mitVorzeichen(s.ergebnis)} C`}
        >
          <div className="tue-ea__paar">
            <span
              className="tue-ea__bal ein"
              style={{ height: `${(s.ein / max) * 100}%` }}
            >
              <b className="bc-t">{de(Math.round(s.ein), 0)}</b>
            </span>
            <span
              className="tue-ea__bal aus"
              style={{ height: `${(s.aus / max) * 100}%` }}
            >
              <b className="bc-t">{de(Math.round(s.aus), 0)}</b>
            </span>
          </div>
          <em className={`bc-t ${s.ergebnis >= 0 ? "plus" : "minus"}`}>
            {mitVorzeichen(s.ergebnis)}
          </em>
          <small>S{s.nr}</small>
        </div>
      ))}
      {laufendNr != null && fin.quellenNebel ? (
        <div
          className="tue-ea__s nebel"
          title="Die laufende Saison eines fremden Teams liegt im Scouting-Nebel: Einnahmen und Ausgaben stehen erst nach dem Saisonende da."
        >
          <div className="tue-ea__paar">
            <span className="tue-ea__bal nebel" style={{ height: "55%" }} />
            <span className="tue-ea__bal nebel" style={{ height: "50%" }} />
          </div>
          <em className="bc-t">im Nebel</em>
          <small className="jetzt">S{laufendNr} läuft</small>
        </div>
      ) : null}
    </div>
  );
}

function QuellenZeilen({
  quellen,
  art,
  max,
}: {
  quellen: FinQuelle[];
  art: "ein" | "aus";
  max: number;
}) {
  return (
    <>
      {quellen.map((q) => (
        <div key={q.id} className={`tue-qz ${art}`} title={q.hover}>
          <span>{q.label}</span>
          <i>
            <b
              style={{
                width: `${Math.max(2, (Math.abs(q.wert) / max) * 100)}%`,
              }}
            />
          </i>
          <em className="bc-t">{f1(q.wert)}</em>
        </div>
      ))}
    </>
  );
}

type ChronikZeile = TeamFinanzen["transfers"][number];

/** Eine Hälfte der Transferchronik: nur Zugänge oder nur Abgänge, je mit eigener Sortierung und Summe. */
function ChronikTabelle({
  zugang,
  zeilen,
  onOpenPlayer,
  onOpenTeam,
  logoVon,
  portraitVon,
}: {
  zugang: boolean;
  zeilen: ChronikZeile[];
  onOpenPlayer: (playerId: string, activePlayerId: string) => void;
  onOpenTeam?: (teamId: string) => void;
  logoVon: (teamId: string) => { src: string | null; initials: string };
  portraitVon: (
    playerId: string,
  ) => { src: string | null; initials: string } | null;
}) {
  const spalten = {
    // Innerhalb einer Saison nach Zeitpunkt: vor der Saison, Spieltage, Saisonmitte, nach der Saison.
    saison: { wert: (z: ChronikZeile) => z.saisonNr * 1000 + (z.wann === "Vor Saison" ? 0 : z.wann === "Nach Saison" ? 999 : z.wann === "Saisonmitte" ? 500 : Number(z.wann.replace(/\D/g, "")) * 40), standard: "ab" as const },
    name: { wert: (z: ChronikZeile) => z.name, standard: "auf" as const },
    mw: { wert: (z: ChronikZeile) => z.mwDamals },
    betrag: { wert: (z: ChronikZeile) => z.betrag },
  };
  const { sortiert, kopf } = useTabellenSortierung(zeilen, spalten, {
    key: "saison",
    richtung: "ab",
  });
  const th = (
    key: keyof typeof spalten,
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
  const echte = zeilen.filter((t) => t.art !== "Draft");
  const summe = echte.reduce((a, t) => a + t.betrag, 0);
  return (
    <BcPanel
      className="tue-fp tue-chronik"
      titel={zugang ? "Zugänge" : "Abgänge"}
      kopfInhalt={
        <>
          <span className="tue-hinweis">
            {echte.length} {zugang ? "Zugänge" : "Abgänge"}, Draft und
            Startkader nicht gezählt
          </span>
          <span className="tue-hinweis">Zahlen in C</span>
        </>
      }
      data-testid={zugang ? "tue-chronik-zugaenge" : "tue-chronik-abgaenge"}
    >
      <div className="tue-ch">
        <div className="tue-ch__zeile tue-ch__kopf">
          {th("saison", "Wann", "Saison und Zeitpunkt des Wechsels", true)}
          {th("name", "Spieler", "Name", true)}
          <span className="tue-th l">{zugang ? "Von" : "An"}</span>
          {th("mw", "MW", "Marktwert zum Zeitpunkt des Wechsels")}
          {th(
            "betrag",
            zugang ? "Ablöse" : "Erlös",
            zugang
              ? "Gezahlte Ablöse (negativ)"
              : "Erhaltene Ablöse (positiv)",
          )}
        </div>
        <div className="tue-ch__liste">
          {sortiert.length === 0 ? (
            <p className="tue-leer">
              {zugang ? "Noch keine Zugänge." : "Noch keine Abgänge."}
            </p>
          ) : null}
          {sortiert.map((t) => {
            const p = portraitVon(t.playerId);
            const lg = t.gegenueberId ? logoVon(t.gegenueberId) : null;
            return (
              <div
                key={t.id}
                className="tue-ch__zeile"
                data-testid="tue-chronikzeile"
              >
                <span className="tue-ch__wann">
                  <b className="bc-t">S{t.saisonNr}</b>
                  <small>{t.wann}</small>
                </span>
                <button
                  type="button"
                  className="tue-ch__sp"
                  onClick={() => onOpenPlayer(t.playerId, t.playerId)}
                  title={`${t.art} in Saison ${t.saisonNr}`}
                >
                  <Portrait
                    src={p?.src ?? null}
                    initials={p?.initials ?? t.name.slice(0, 2)}
                    name={t.name}
                  />
                  <b>{t.name}</b>
                  <small>{t.art}</small>
                </button>
                <button
                  type="button"
                  className="tue-ch__vr"
                  disabled={!t.gegenueberId || !onOpenTeam}
                  onClick={() => t.gegenueberId && onOpenTeam?.(t.gegenueberId)}
                >
                  {lg ? (
                    <OptimizedMediaImage
                      src={lg.src}
                      alt=""
                      className="tue-nr__logo"
                      width={28}
                      height={28}
                      loading="lazy"
                      fallbackLabel={lg.initials}
                    />
                  ) : (
                    <span className="tue-nr__logo" />
                  )}
                  <span>{t.gegenueber}</span>
                </button>
                <span className="bc-t r">{f1(t.mwDamals)}</span>
                <span className={`bc-t r ${t.betrag >= 0 ? "plus" : "minus"}`}>
                  {t.betrag === 0 ? "0,0" : mitVorzeichen(t.betrag)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div
        className="tue-fuss"
        title={
          zugang
            ? "Summe der gezahlten Ablösen aller Zugänge ohne Draft und Startkader"
            : "Summe der erhaltenen Ablösen aller Abgänge ohne Draft und Startkader"
        }
      >
        {zugang ? "Summe Ablösen" : "Summe Erlöse"}{" "}
        <b className="bc-t">{`${mitVorzeichen(summe)} C`}</b>
      </div>
    </BcPanel>
  );
}

function SaldoTafel({ fin }: { fin: Pick<TeamFinanzen, "saldoJeSaison" | "saldoGesamt"> }) {
  const maxSaldo = Math.max(
    1,
    ...fin.saldoJeSaison.map((s) => Math.abs(s.saldo)),
  );
  const ersteEchte = fin.saldoJeSaison[0]?.nr ?? null;
  return (
      <BcPanel
        className="tue-fp tue-saldo"
        titel="Transfersaldo"
        kopfInhalt={
          <span
            className="tue-hinweis"
            title="Erlöse minus Ablösen aller Wechsel dieses Teams ohne Draft und Startkader"
          >
            Erlöse minus Ausgaben
            {ersteEchte != null ? ` seit Saison ${ersteEchte}` : ""}
            {fin.saldoGesamt != null
              ? `: ${mitVorzeichen(fin.saldoGesamt)} C`
              : ""}
          </span>
        }
        data-testid="tue-saldo"
      >
        <div className="tue-fp__innen">
          {fin.saldoJeSaison.length === 0 ? (
            <p className="tue-leer">
              Noch kein Transfer außerhalb von Draft und Startkader.
            </p>
          ) : (
            <div
              className="tue-sd"
              style={{
                gridTemplateColumns: `repeat(${fin.saldoJeSaison.length}, minmax(0, 1fr))`,
              }}
            >
              {fin.saldoJeSaison.map((s) => (
                <div
                  key={s.nr}
                  className="tue-sd__s"
                  title={`S${s.nr}: Saldo ${mitVorzeichen(s.saldo)} C`}
                >
                  <div className="tue-sd__oben">
                    {s.saldo >= 0 ? (
                      <i
                        className="plus"
                        style={{
                          height: `${(Math.abs(s.saldo) / maxSaldo) * 100}%`,
                        }}
                      />
                    ) : null}
                  </div>
                  <b className={`bc-t ${s.saldo >= 0 ? "plus" : "minus"}`}>
                    {mitVorzeichen(s.saldo)}
                  </b>
                  <div className="tue-sd__unten">
                    {s.saldo < 0 ? (
                      <i
                        className="minus"
                        style={{
                          height: `${(Math.abs(s.saldo) / maxSaldo) * 100}%`,
                        }}
                      />
                    ) : null}
                  </div>
                  <small className={s.laufend ? "jetzt" : undefined}>
                    {s.laufend ? `S${s.nr} läuft` : `S${s.nr}`}
                  </small>
                </div>
              ))}
            </div>
          )}
        </div>
      </BcPanel>
  );
}

/** Reiter „Transfers“ der Auslandsklubs: Chronik und Saldo; Einnahmen, Ausgaben, Arena und Sponsor gibt es dort nicht. */
export function TeamNurTransfers({
  fin,
  onOpenPlayer,
  onOpenTeam,
  logoVon,
  portraitVon,
}: {
  fin: Pick<TeamFinanzen, "transfers" | "saldoJeSaison" | "saldoGesamt">;
  onOpenPlayer: (playerId: string, activePlayerId: string) => void;
  onOpenTeam?: (teamId: string) => void;
  logoVon: (teamId: string) => { src: string | null; initials: string };
  portraitVon: (playerId: string) => { src: string | null; initials: string } | null;
}) {
  const chronik = { onOpenPlayer, onOpenTeam, logoVon, portraitVon };
  return (
    <div className="tue-fkoerper tue-fkoerper--nur-transfers" data-testid="team-ausland-transfers">
      <div className="tue-fzeile2">
        <ChronikTabelle zugang zeilen={fin.transfers.filter((t) => t.zugang)} {...chronik} />
        <ChronikTabelle zugang={false} zeilen={fin.transfers.filter((t) => !t.zugang)} {...chronik} />
        <div className="tue-fz2r">
          <SaldoTafel fin={fin} />
        </div>
      </div>
    </div>
  );
}

export default function TeamFinanzenTransfers({
  fin,
  verlauf,
  onOpenPlayer,
  onOpenTeam,
  logoVon,
  portraitVon,
}: {
  fin: TeamFinanzen;
  verlauf: TeamVerlauf;
  onOpenPlayer: (playerId: string, activePlayerId: string) => void;
  onOpenTeam?: (teamId: string) => void;
  logoVon: (teamId: string) => { src: string | null; initials: string };
  portraitVon: (
    playerId: string,
  ) => { src: string | null; initials: string } | null;
}) {
  const maxQ = Math.max(
    1,
    ...[...fin.quellenEin, ...fin.quellenAus].map((q) => Math.abs(q.wert)),
  );
  const laufend = verlauf.saisons.find((s) => s.laufend) ?? null;
  const laufendNr = laufend?.nr ?? fin.laufendNr;

  return (
    <div className="tue-fkoerper" data-testid="team-finanzen-transfers">
      <TeamFinanzKopf kopf={fin.kopf} />
      <div className="tue-fzeile1">
        <BcPanel
          className="tue-fp"
          titel="Vermögen"
          kopfInhalt={<VermoegenKopf verlauf={verlauf} />}
        >
          <div className="tue-fp__innen">
            <VermoegenBalken saisons={verlauf.saisons} />
            <div
              className="tue-achse"
              style={{
                gridTemplateColumns: `repeat(${verlauf.saisons.length}, minmax(0, 1fr))`,
              }}
            >
              {verlauf.saisons.map((s) => (
                <span
                  key={s.seasonId}
                  className={s.laufend ? "jetzt" : undefined}
                >
                  {s.laufend ? `S${s.nr} läuft` : `S${s.nr}`}
                </span>
              ))}
            </div>
          </div>
        </BcPanel>

        <BcPanel
          className="tue-fp"
          titel="Einnahmen und Ausgaben"
          kopfInhalt={
            <>
              <span className="tue-hinweis">je Saison</span>
              <span className="tue-legende">
                <i className="gruen" />
                Ein <i className="rot" />
                Aus
              </span>
            </>
          }
        >
          <div className="tue-fp__innen">
            <EinAus fin={fin} laufendNr={laufendNr} />
          </div>
        </BcPanel>

        <BcPanel
          className="tue-fp tue-fq"
          titel={
            laufendNr != null ? `Saison ${laufendNr} bisher` : "Laufende Saison"
          }
          kopfInhalt={
            <span className="tue-hinweis">
              woher das Geld kommt, wohin es geht
            </span>
          }
          data-testid="tue-quellen"
        >
          <div className="tue-fp__innen tue-fq__innen">
            {fin.quellenEin.length > 0 ? <h3>Einnahmen</h3> : null}
            <QuellenZeilen quellen={fin.quellenEin} art="ein" max={maxQ} />
            {fin.quellenAus.length > 0 ? <h3>Ausgaben</h3> : null}
            <QuellenZeilen quellen={fin.quellenAus} art="aus" max={maxQ} />
            {fin.quellenNebel ? (
              <p
                className="tue-nebelhinweis"
                title="Sponsoren, Arena, Marketing, Prämien und Gehälter eines fremden Teams siehst du erst, wenn die Saison abgeschlossen ist. Öffentlich sind nur die Ablösen."
              >
                Sponsoren, Arena, Gehälter und mehr: im Nebel bis zum Saisonende
              </p>
            ) : fin.ergebnisBisher != null ? (
              <div className="tue-qz erg">
                <span>Ergebnis bisher</span>
                <i />
                <em className="bc-t">{mitVorzeichen(fin.ergebnisBisher)}</em>
              </div>
            ) : null}
            <div className="tue-qz erg" title={fin.kaderwertSpanne ? "Summe der Marktwert-Spannen aus deinem Scouting" : "Summe der Marktwerte des Kaders (für alle Teams exakt sichtbar)"}>
              <span>Kaderwert</span>
              <i />
              <em className="bc-t">{fin.kaderwertSpanne ? marktwertAnzeigeText({ ...fin.kaderwertSpanne, exakt: false }, 0) : f1(fin.kaderwert)} C</em>
            </div>
          </div>
        </BcPanel>
      </div>

      <div className="tue-fzeile2">
        <ChronikTabelle
          zugang
          zeilen={fin.transfers.filter((t) => t.zugang)}
          onOpenPlayer={onOpenPlayer}
          onOpenTeam={onOpenTeam}
          logoVon={logoVon}
          portraitVon={portraitVon}
        />
        <ChronikTabelle
          zugang={false}
          zeilen={fin.transfers.filter((t) => !t.zugang)}
          onOpenPlayer={onOpenPlayer}
          onOpenTeam={onOpenTeam}
          logoVon={logoVon}
          portraitVon={portraitVon}
        />

        <div className="tue-fz2r">
          <SaldoTafel fin={fin} />
          <div className="tue-kacheln2">
            <div
              className="tue-k2"
              title="Plätze der Arena und durchschnittliche Auslastung der Heimspiele dieser Saison"
              data-testid="tue-arena"
            >
              <small>Arena</small>
              <strong>
                {fin.arena ? `${de(fin.arena.plaetze, 0)} Plätze` : "—"}
              </strong>
              <span>
                {fin.arena?.auslastung != null
                  ? `Auslastung ${Math.round(fin.arena.auslastung * 100)} %`
                  : "noch kein Heimspiel"}
              </span>
            </div>
            <div
              className="tue-k2"
              title="Hauptsponsor der laufenden Saison"
              data-testid="tue-sponsor"
            >
              <small>Hauptsponsor</small>
              <strong>{fin.sponsor?.name ?? "—"}</strong>
              <span>
                {fin.sponsor?.laufzeit != null
                  ? `noch ${fin.sponsor.laufzeit} ${fin.sponsor.laufzeit === 1 ? "Saison" : "Saisons"}`
                  : " "}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
