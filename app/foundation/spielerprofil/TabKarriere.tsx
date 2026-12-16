"use client";

import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import { formatLeagueTierShortLabel } from "@/lib/season/league-history";
import { Tafel, geld, zahl } from "./bausteine";
import type { SupportZeile } from "@/lib/season/player-support";

const zahlText = (x: number) => x.toFixed(1).replace(".", ",");

type SupportSpalte = { id: string; kopf: string; titel: string; wert: (z: SupportZeile) => string; klein: (z: SupportZeile) => string };

/** Spalten der Support-Tafel; eine Spalte erscheint nur, wenn es dazu in der Karriere Daten gibt (nie eine Spalte voller Nullen). */
const SUPPORT_SPALTEN: SupportSpalte[] = [
  { id: "geheilt", kopf: "Geheilt", titel: "TDM: wie viele Mitspieler er geheilt hat, darunter die geheilten Lebenspunkte", wert: (z) => String(z.heilungen), klein: (z) => `${zahlText(z.geheilt)} Leben` },
  { id: "abgefangen", kopf: "Abgefangen", titel: "TDM: wie viele Treffer er für einen Mitspieler abgefangen hat, darunter der abgefangene Schaden", wert: (z) => String(z.abgefangen), klein: (z) => `${zahlText(z.abgefangenSchaden)} Schaden` },
  { id: "seil", kopf: "Am Seil", titel: "Climbing: hochgezogen und angeschoben, darunter die Zeit, die der Helfer dafür still stand", wert: (z) => String(z.hochgezogen + z.angeschoben), klein: (z) => (z.opferSek >= 0.05 ? `${zahlText(z.opferSek)} s geopfert` : `${z.hochgezogen} hoch, ${z.angeschoben} an`) },
];

function SupportTafel({ support }: { support: NonNullable<PlayerDetailDrawerData["support"]> }) {
  const k = support.karriere;
  const spalten = SUPPORT_SPALTEN.filter((sp) => (sp.id === "geheilt" ? k.heilungen > 0 : sp.id === "abgefangen" ? k.abgefangen > 0 : k.hochgezogen + k.angeschoben > 0));
  const zeilen: Array<{ id: string; label: string; z: SupportZeile }> = [];
  if (support.saison) zeilen.push({ id: "saison", label: "Saison", z: support.saison });
  zeilen.push({ id: "karriere", label: "Karriere", z: k });
  const gitter = `minmax(0, 1.3fr) repeat(${spalten.length + 2}, minmax(0, 1fr))`;
  return (
    <Tafel titel="Support" klein="Hilfen für Mitspieler" testId="spielerprofil-support">
      <div style={{ display: "grid", gridTemplateColumns: gitter, gap: "0.2em 0.4em", alignItems: "baseline", fontSize: "0.95em" }}>
        <span />
        <small style={{ color: "var(--bc-leise)", textAlign: "right" }} title="Alle Hilfen zusammen: Seilhilfen, geheilte Mitspieler und abgefangene Treffer">Hilfen</small>
        {spalten.map((sp) => (
          <small key={sp.id} style={{ color: "var(--bc-leise)", textAlign: "right" }} title={sp.titel}>{sp.kopf}</small>
        ))}
        <small style={{ color: "var(--bc-leise)", textAlign: "right" }} title="Wie oft ihm selbst geholfen wurde">Bekommen</small>
        {zeilen.map(({ id, label, z }) => (
          <div key={id} style={{ display: "contents" }} data-testid={`spielerprofil-support-${id}`}>
            <span style={{ borderTop: "1px solid rgba(244, 230, 196, 0.07)", paddingTop: "0.3em" }}>{label}</span>
            <strong className="spr-t" style={{ textAlign: "right", borderTop: "1px solid rgba(244, 230, 196, 0.07)", paddingTop: "0.3em" }}>{z.hilfen}</strong>
            {spalten.map((sp) => (
              <span key={sp.id} className="spr-t" style={{ textAlign: "right", borderTop: "1px solid rgba(244, 230, 196, 0.07)", paddingTop: "0.3em", lineHeight: 1.15 }}>
                {sp.wert(z) === "0" ? "–" : sp.wert(z)}
                {sp.wert(z) === "0" ? null : <small style={{ display: "block", color: "var(--bc-leise)", fontSize: "0.72em", whiteSpace: "normal" }}>{sp.klein(z)}</small>}
              </span>
            ))}
            <span className="spr-t" style={{ textAlign: "right", borderTop: "1px solid rgba(244, 230, 196, 0.07)", paddingTop: "0.3em" }}>{z.hilfenBekommen}</span>
          </div>
        ))}
      </div>
    </Tafel>
  );
}

/** KARTEN (16.12., lib/resolve/schiri-karten.ts): Gelb, Zeitstrafe, Rot der Schiedsrichter, Saison und Karriere, dazu offene Gelbe und Sperren. Nur sichtbar, wenn er je eine Karte hatte. */
function KartenTafel({ karten }: { karten: NonNullable<PlayerDetailDrawerData["karten"]> }) {
  const zeilen: Array<{ id: string; label: string; z: { gelb: number; zeit: number; rot: number } }> = [];
  if (karten.saison) zeilen.push({ id: "saison", label: "Saison", z: karten.saison });
  zeilen.push({ id: "karriere", label: "Karriere", z: karten.karriere });
  const gitter = "minmax(0, 1.3fr) repeat(3, minmax(0, 1fr))";
  const zelle = { textAlign: "right" as const, borderTop: "1px solid rgba(244, 230, 196, 0.07)", paddingTop: "0.3em" };
  return (
    <Tafel titel="Karten" klein="Schiedsrichter, Rot oder 5 Gelbe = 1 Spieltag Sperre" testId="spielerprofil-karten">
      <div style={{ display: "grid", gridTemplateColumns: gitter, gap: "0.2em 0.4em", alignItems: "baseline", fontSize: "0.95em" }}>
        <span />
        <small style={{ color: "#e8c547", textAlign: "right" }} title="Verwarnung">Gelb</small>
        <small style={{ color: "#e8913b", textAlign: "right" }} title="Zeitstrafe, zählt für die 5-Gelbe-Regel wie eine Gelbe">Zeitstrafe</small>
        <small style={{ color: "#e5604d", textAlign: "right" }} title="Platzverweis, sperrt für einen Spieltag">Rot</small>
        {zeilen.map(({ id, label, z }) => (
          <div key={id} style={{ display: "contents" }} data-testid={`spielerprofil-karten-${id}`}>
            <span style={{ ...zelle, textAlign: "left" }}>{label}</span>
            <span className="spr-t" style={zelle}>{z.gelb || "–"}</span>
            <span className="spr-t" style={zelle}>{z.zeit || "–"}</span>
            <span className="spr-t" style={zelle}>{z.rot || "–"}</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: "0.45em", color: "var(--bc-leise)", fontSize: "0.85em", lineHeight: 1.25 }} data-testid="spielerprofil-karten-sperre">
        {karten.gesperrtNaechster ? <strong style={{ color: "#e5604d" }}>Nächster Spieltag gesperrt. </strong> : null}
        Offene Gelbe: {karten.gelbOffen} von 5 · Sperren bisher: {karten.sperren}
      </div>
    </Tafel>
  );
}

const WECHSEL: Record<string, string> = { buy: "Kauf", sell: "Verkauf", contract_exit: "Verkauf (Vertragsende)" };

export function TabKarriere({ data }: { data: PlayerDetailDrawerData }) {
  const zeilen = [...data.historyRows].reverse();
  return (
    <div className="spr-tab spr-t-karriere" data-testid="spielerprofil-tab-karriere">
      <Tafel titel="Saison für Saison" klein="eine Zeile je Saison, mit Liga" koerperClass="spr-kt-huelle" testId="spielerprofil-karriere-tabelle">
        <div className="spr-kt">
          <div className="spr-kz is-kopf">
            <span>Saison</span>
            <span>Team</span>
            <span>Liga</span>
            <span>Einsätze</span>
            <span>PP</span>
            <span>PP-Rang</span>
            <span>Marktwert</span>
            <span>Gehalt je Saison</span>
          </div>
          {zeilen.map((zeile) => (
            <div key={`${zeile.seasonId ?? zeile.seasonName}-${zeile.teamCode ?? ""}`} className={`spr-kz${zeile.isActiveSeason ? " is-aktiv" : ""}`}>
              <span>
                {zeile.seasonName}
                {zeile.isActiveSeason ? <small style={{ color: "var(--bc-gold)", marginLeft: "0.3em" }}>läuft</small> : null}
              </span>
              <span>{zeile.teamName ?? zeile.teamCode ?? "—"}</span>
              <span>{formatLeagueTierShortLabel(zeile.leagueTier) ?? "—"}</span>
              <span className="spr-t">{zahl(zeile.appearances, 0)}</span>
              <span className="spr-t">{zahl(zeile.pps ?? zeile.totalPoints, 1)}</span>
              <span className="spr-t">{zeile.ppsRank != null ? `#${zeile.ppsRank}` : "—"}</span>
              <span className="spr-t">{geld(zeile.marketValue, 1)}</span>
              <span className="spr-t" title="Gehalt je Saison · je Spieltag">
                {geld(zeile.salary, 1)} <small style={{ color: "var(--bc-leise)" }}>{geld(gehaltJeSpieltag(zeile.salary), 2)}/Spieltag</small>
              </span>
            </div>
          ))}
          {zeilen.length === 0 ? <div className="spr-leer" style={{ padding: "0.8em 0.9em" }}>Noch keine abgeschlossene Saison.</div> : null}
        </div>
      </Tafel>
      <div style={{ display: "grid", gridTemplateRows: `minmax(0, 1fr) auto${data.support ? " auto" : ""}${data.karten ? " auto" : ""} minmax(0, 1fr)`, gap: "0.72em", minHeight: 0 }}>
        <Tafel titel="Geschichte" testId="spielerprofil-geschichte">
          <div className="spr-story">{data.flavorDe ?? "Zu diesem Spieler ist keine Geschichte hinterlegt."}</div>
        </Tafel>
        <Tafel titel="Auszeichnungen" klein={`${data.seasonAwards.length}`} testId="spielerprofil-auszeichnungen">
          {data.seasonAwards.length > 0 ? (
            data.seasonAwards.slice(-5).reverse().map((preis) => (
              <div key={`${preis.seasonId}-${preis.awardId}`} className="spr-zeile">
                <span>
                  {preis.icon} {preis.label}
                  <small>{preis.seasonName}</small>
                </span>
                <strong className="spr-t">{preis.value != null ? String(preis.value) : ""}</strong>
              </div>
            ))
          ) : (
            <div className="spr-leer">Noch keine Auszeichnung.</div>
          )}
        </Tafel>
        {data.support ? <SupportTafel support={data.support} /> : null}
        {data.karten ? <KartenTafel karten={data.karten} /> : null}
        <Tafel titel="Wechsel" klein="Kauf, Verkauf (auch Vertragsende)" testId="spielerprofil-wechsel">
          <div className="spr-th">
            {data.transferHistory.slice(0, 8).map((wechsel) => (
              <div key={wechsel.id} className="spr-zeile">
                <span>
                  {WECHSEL[wechsel.transferType] ?? wechsel.transferType} · {wechsel.seasonLabel}
                  <small>{wechsel.toTeamName ?? wechsel.fromTeamName ?? "—"}</small>
                </span>
                <strong className="spr-t">{geld(wechsel.fee, 1)}</strong>
              </div>
            ))}
            {data.transferHistory.length === 0 ? <div className="spr-leer">Kein Wechsel bisher.</div> : null}
          </div>
        </Tafel>
      </div>
    </div>
  );
}
