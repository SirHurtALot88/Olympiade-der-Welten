"use client";

/**
 * KADER-AUSBLICK im Reiter Verträge (29.12.): zwei Saisons, je eine Spalte mit Marktwert, der gehen kann, und dem naheliegenden Schritt.
 * Nur beim eigenen Team. Rechnung in `lib/foundation/kader-ausblick.ts`, Knopf-Stati wie in der Vertragsliste.
 */
import { useMemo, type ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { BcPanel, NamenLink, SpielerLink } from "@/components/foundation/broadcast";
import { karriereEndeAktivFuer } from "@/lib/resolve/karriere-ende";
import { istLetzteSaison } from "@/lib/alter/karriere-ende";
import { alterVonSpieler, volkWerteFuer } from "@/lib/alter/lebenslauf";
import { altersStufe, KADER_AUSBLICK, kaderAusblick } from "@/lib/contracts/kader-ausblick";
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { ersteGedeckteSaisonNummer } from "@/lib/contracts/vertragslaufzeit";
import { istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { baueAusblickSpalten, type AusblickPosten, type AusblickSaison } from "@/lib/foundation/kader-ausblick-spalten";
import type { KnopfStatus } from "@/lib/foundation/team-seite-karten";
import { vormerkAnzeigeFuer, vormerkMarkerNachEintrag, type VormerkMarker } from "@/lib/market/vormerk-anzeige";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";

import { de } from "../transfermarkt-modern/tm-format";
import type { VertragsZeile } from "./TeamVertraege";

type Zeile = VertragsZeile & { angekuendigt: boolean; verlaengert: boolean; marke: VormerkMarker | null; frei: boolean };

export default function KaderAusblick({
  gameState,
  team,
  zeilen,
  umschalter,
  statusVerlaengern,
  statusVerkaufen,
  onVerlaengern,
  onVerkaufen,
  onErsatz,
  onOpenSpieler,
}: {
  gameState: GameState;
  team: Team;
  zeilen: VertragsZeile[];
  umschalter: ReactNode;
  statusVerlaengern: (z: VertragsZeile) => KnopfStatus;
  statusVerkaufen: (z: VertragsZeile) => KnopfStatus;
  onVerlaengern: (z: VertragsZeile) => void;
  onVerkaufen: (z: VertragsZeile) => void;
  onErsatz?: () => void;
  onOpenSpieler: (z: VertragsZeile) => void;
}) {
  // Erste Saison des Ausblicks = erste, die der Countdown der Restlaufzeit noch deckt.
  const jetzt = getCurrentSeasonNumber(gameState);
  const basis = hasSeasonEndContractTickApplied(gameState) ? ersteGedeckteSaisonNummer(gameState) : jetzt;
  const mitAlter = karriereEndeAktivFuer(gameState as never);

  const { saisons, sicher, kaderMw } = useMemo(() => {
    const marken = vormerkMarkerNachEintrag(vormerkAnzeigeFuer(gameState, team.teamId), gameState);
    const eingaben: Zeile[] = zeilen.map((z) => {
      const marke = marken.get(z.entryId) ?? null;
      return {
        ...z,
        angekuendigt: istLetzteSaison(gameState, z.playerId, team.teamId),
        verlaengert: marke?.art === "verlaengert",
        marke,
        frei: istFreigegeben(gameState, gameState.rosters.find((r) => r.id === z.entryId)),
      };
    });
    // Ohne Karriereende im Spielstand zählt nur der Vertrag.
    return baueAusblickSpalten(eingaben, kaderAusblick(gameState, team.teamId).zeilen, (z) => {
      if (!mitAlter) return ["niedrig", "niedrig"] as const;
      const alter = alterVonSpieler(gameState, z.playerId);
      const volk = volkWerteFuer(gameState, z.playerId).start;
      return [altersStufe(alter, volk), altersStufe(alter == null ? null : alter + 1, volk)] as const;
    });
  }, [gameState, team.teamId, zeilen, mitAlter]);

  const saisonName = (i: number) => (basis != null ? `Ende Saison ${basis + i}` : i === 0 ? "Ende dieser Saison" : "Ende der Saison danach");

  const posten = (p: AusblickPosten<Zeile>, i: number) => {
    const z = p.zeile;
    const verl = statusVerlaengern(z);
    const verk = statusVerkaufen(z);
    const knopf = (art: "verlaengern" | "verkaufen" | "ersatz", haupt: boolean) => {
      if (art === "ersatz") {
        return onErsatz ? (
          <button key={art} type="button" className={`tsm-knopf${haupt ? " haupt" : ""}`} title="Ersatz auf dem Transfermarkt suchen" onClick={onErsatz} data-testid="ausblick-ersatz">
            Ersatz suchen
          </button>
        ) : null;
      }
      const verlaengern = art === "verlaengern";
      const st = verlaengern ? verl : verk;
      const aktiv = st.aktiv && !(verlaengern && z.frei);
      return (
        <span key={art} className="kab-knopf">
          <button
            type="button"
            className={`tsm-knopf${haupt ? " haupt" : ""}`}
            disabled={!aktiv}
            title={verlaengern && z.frei ? "Freigegeben: erst in der Vertragsliste zurücknehmen" : st.titel}
            onClick={() => (verlaengern ? onVerlaengern(z) : onVerkaufen(z))}
            data-testid={`ausblick-${art}`}
          >
            {verlaengern ? "Verlängern" : "Verkaufen"}
          </button>
          {!aktiv ? <small>{verlaengern && z.frei ? "Freigegeben" : st.titel}</small> : null}
        </span>
      );
    };
    // Naheliegend zuerst: auslaufender Vertrag verlaengern, ausser er ist schon alt; bei hohem Alters-Risiko verkaufen, sonst Nachfolger suchen.
    const knoepfe: Array<"verlaengern" | "verkaufen" | "ersatz"> =
      p.art === "karriereende" ? ["ersatz"] : p.art === "vertrag" && p.risiko !== "hoch" && !z.frei ? ["verlaengern", "verkaufen"] : p.risiko === "mittel" ? ["ersatz", "verkaufen"] : ["verkaufen", "ersatz"];
    return (
      <div key={z.id} className="kab-z" data-testid="ausblick-zeile" data-player-id={z.playerId} data-art={p.art} data-saison={i}>
        <span className="kab-pt">
          <SpielerBildLink id={z.playerId}>{z.portrait.src ? <OptimizedMediaImage src={z.portrait.src} alt="" className="" loading="eager" fallback={<></>} /> : <i>{z.portrait.initials}</i>}</SpielerBildLink>
        </span>
        <div className="kab-nm">
          <b>
            <NamenLink onOpen={() => onOpenSpieler(z)} titel={`${z.name} · Spielerprofil öffnen`} testId="ausblick-name">
              {z.name}
            </NamenLink>
          </b>
          <small>
            {[z.className, z.race, z.alter != null ? (i === 0 ? `${z.alter} J.` : `dann ${z.alter + 1} J.`) : null].filter(Boolean).join(" · ")}
          </small>
          <span className="kab-marken">
            {p.art === "karriereende" ? <span className="tsm-tag w">Karriereende angekündigt</span> : null}
            {p.risiko !== "niedrig" && p.art !== "karriereende" ? <span className={`tsm-tag ${p.risiko === "hoch" ? "w" : "kab-mittel"}`}>Alters-Risiko {p.risiko}</span> : null}
            <span className={`tsm-tag${p.art === "vertrag" ? " a" : ""}`} title={z.vertragBis != null ? `Letzte Vertragssaison: S${z.vertragBis}` : undefined}>
              {p.art === "vertrag" ? "Vertrag endet" : "Vertrag bis"} {z.vertragBis != null ? `S${z.vertragBis}` : ""}
            </span>
            {z.marke ? <span className={`tsm-tag ${z.marke.art === "verlaengert" ? "g" : "a"}`} title={z.marke.titel}>{z.marke.text}</span> : null}
            {z.frei ? <span className="tsm-tag a">Wird nicht verlängert</span> : null}
          </span>
        </div>
        <div className="kab-mw">
          <b className="bc-t">{z.mw != null ? de(z.mw) : "—"} C</b>
          <small>MW{z.gehalt != null ? ` · Gehalt ${de(z.gehalt)}` : ""}</small>
        </div>
        <div className="kab-akt">{knoepfe.map((k, n) => knopf(k, n === 0))}</div>
      </div>
    );
  };

  const spalte = (s: AusblickSaison<Zeile>, i: number) => {
    const teil = (v: number) => (kaderMw > 0 ? (v / kaderMw) * 100 : 0);
    return (
      <BcPanel key={i} className="kab-sp" titel={saisonName(i)} aktionen={<span className="tsm-u">{i === 0 ? "zuerst dran" : "danach"}</span>}>
        <div className="kab-kopf" data-testid="ausblick-summe" data-saison={i}>
          <div className="kab-gross">
            <strong>{de(s.summeMw)} C</strong>
            <span>Marktwert kann gehen · {de(s.anteil, 0)} % des Kaders</span>
          </div>
          <div className="kab-balken" title="Der Strich ist ein Drittel des Kaderwerts">
            <i className="v" style={{ width: `${teil(s.vertragMw)}%` }} />
            <i className="a" style={{ width: `${teil(s.alterMw)}%` }} />
            <em />
          </div>
          <p>
            <b className="v">■</b> Vertragsende {de(s.vertragMw)} C <b className="a">■</b> Alter {de(s.alterMw)} C
            {s.anteil > 100 / 3 ? <span className="kab-warn">über ein Drittel in einer Saison</span> : null}
          </p>
        </div>
        <div className="kab-liste">
          {s.posten.length === 0 ? <p className="kab-leer">Niemand in Gefahr.</p> : null}
          {s.posten.map((p, n) => (
            <div key={p.zeile.id}>
              {p.art !== s.posten[n - 1]?.art ? (
                <h4>{p.art === "karriereende" ? "Hört sicher auf" : p.art === "vertrag" ? "Vertrag läuft aus · sonst ablösefrei weg" : "Alter · Karriereende möglich, sicher ist nichts"}</h4>
              ) : null}
              {posten(p, i)}
            </div>
          ))}
        </div>
      </BcPanel>
    );
  };

  return (
    <div className="kab" data-testid="kader-ausblick">
      <div className="kab-leiste">
        {umschalter}
        <span>Wen ihr in den nächsten zwei Saisons verlieren könnt. Jeder steht nur einmal, in der ersten Saison, die ihn treffen kann.</span>
      </div>
      <div className="kab-raster">
        {saisons.map(spalte)}
        <BcPanel className="kab-seite" titel="Danach noch da">
          <div className="kab-liste">
            <p className="kab-leise">Vertrag über die zweite Saison hinaus und kein hohes Alters-Risiko.</p>
            {sicher.map((p) => (
              <div key={p.zeile.id} className="kab-s">
                <span>
                  <SpielerLink id={p.zeile.playerId}>{p.zeile.name}</SpielerLink>
                  {p.zeile.vertragBis != null ? ` · bis S${p.zeile.vertragBis}` : ""}
                  {p.zeile.verlaengert ? " · Verlängerung zugesagt" : ""}
                  {p.risiko === "mittel" ? <span className="tsm-tag kab-mittel">Alters-Risiko mittel</span> : null}
                </span>
                <b className="bc-t">{p.zeile.mw != null ? de(p.zeile.mw) : "—"}</b>
              </div>
            ))}
            <div className="kab-s summe">
              <span>Zusammen</span>
              <b className="bc-t">{de(sicher.reduce((sum, p) => sum + (p.zeile.mw ?? 0), 0))} C</b>
            </div>
            <h4
              title={
                mitAlter
                  ? `Ob und wann jemand aufhört, bleibt geheim. Die Stufe folgt nur aus Alter und Volk: manche Völker halten länger, andere kürzer. „Hoch“ heißt bei einem Menschen ab ${KADER_AUSBLICK.RISIKO_HOCH_AB} Jahren, „mittel“ ab ${KADER_AUSBLICK.RISIKO_MITTEL_AB}. Ein angekündigtes Karriereende steht als feste Tatsache da.`
                  : "In diesem Spielstand gibt es kein Karriereende."
              }
            >
              Alters-Risiko ⓘ
            </h4>
            <p className="kab-leise">{mitAlter ? "Nach Alter und Volk." : "Hier zählt nur der Vertrag."}</p>
          </div>
        </BcPanel>
      </div>
    </div>
  );
}
