// SEITE DES ARENA-HUD-NACHBAUS (28.11., s. scripts/arena-hud-nachbau-daten.ts und scripts/arena-hud-nachbau-foto.ts).
// Baut im Browser nach, was FoundationBattleArenaHost + ArenaVollflaecheBuehne in der Spieltags-Arena tun: die Huelle
// battle-mode.html laden, den Kader-Umschlag setzen, den Motor einhaengen, die Leinwand mit DERSELBEN Rechenfunktion
// messen (berechneLeinwandBreite) und darueber das echte HUD (ArenaHudErlebnis) mounten. Gebuendelt mit esbuild.
import { createRoot } from "react-dom/client";

import ArenaHudErlebnis from "@/app/foundation/battle-arena/ArenaHudErlebnis";
import { berechneLeinwandBreite } from "@/app/foundation/battle-arena/ArenaVollflaecheBuehne";
import type { GameState } from "@/lib/data/olyDataTypes";

type Spiel = {
  name: string;
  kader: {
    heim: Array<{ n: string; id: string }>;
    gast: Array<{ n: string; id: string }>;
    seed: number;
    aufstellung: unknown;
    kulisseByDisciplineId: Record<string, string>;
    strategieByDisciplineId?: unknown;
    formatByDisciplineId?: unknown;
  };
  kontext: never;
};

async function start() {
  const q = new URLSearchParams(location.search);
  const disc = q.get("d") ?? "time-trial";
  const daten = (await (await fetch("/nachbau/daten.json")).json()) as {
    matchdayId: string;
    teamId: string;
    heimTeamId: string;
    gastTeamId: string;
    gameState: GameState;
    spiele: Record<string, Spiel>;
  };
  const spiel = daten.spiele[disc]!;
  const html = await (await fetch("/mockups/battle-mode.html")).text();
  const dok = new DOMParser().parseFromString(html, "text/html");
  const basis = new URL("/mockups/battle-mode.html", location.href);
  for (const l of dok.querySelectorAll('link[rel="stylesheet"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL(l.getAttribute("href")!, basis).toString();
    document.head.appendChild(link);
  }
  const buehne = document.getElementById("buehne")!;
  const container = document.getElementById("container")!;
  container.innerHTML = dok.querySelector(".oly-battle-arena")!.outerHTML;
  const wurzel = container.querySelector<HTMLElement>(".oly-battle-arena")!;
  wurzel.setAttribute("data-theme", "dark");
  wurzel.classList.add("im-spiel", "im-spieltag");
  const team = (id: string) => daten.gameState.teams.find((t) => t.teamId === id);
  (window as unknown as { __olyArenaKader: unknown }).__olyArenaKader = {
    heim: spiel.kader.heim,
    gast: spiel.kader.gast,
    aufstellung: spiel.kader.aufstellung,
    seedByDisciplineId: { [disc]: spiel.kader.seed },
    kulisseByDisciplineId: spiel.kader.kulisseByDisciplineId,
    ...(spiel.kader.strategieByDisciplineId ? { strategieByDisciplineId: spiel.kader.strategieByDisciplineId } : {}),
    ...(spiel.kader.formatByDisciplineId ? { formatByDisciplineId: spiel.kader.formatByDisciplineId } : {}),
    mutatorenByDisciplineId: {},
    nurZuschauen: true,
    meta: {
      heimTeamId: daten.heimTeamId,
      gastTeamId: daten.gastTeamId,
      heimName: team(daten.heimTeamId)?.name,
      gastName: team(daten.gastTeamId)?.name,
      heimKurz: team(daten.heimTeamId)?.shortCode,
      gastKurz: team(daten.gastTeamId)?.shortCode,
      spieltag: daten.gameState.season.currentMatchday,
    },
  };
  for (const s of dok.querySelectorAll("script[src]")) {
    const el = document.createElement("script");
    el.src = new URL(s.getAttribute("src")!, basis).toString();
    el.async = false;
    container.appendChild(el);
  }
  const fenster = window as unknown as { __arena?: { setDisc?: (d: string) => void } };
  for (let i = 0; i < 400 && !fenster.__arena; i += 1) await new Promise((r) => setTimeout(r, 30));
  container.querySelector<HTMLElement>("#t2")?.click();
  fenster.__arena?.setDisc?.(disc);
  document.getElementById("titel")!.textContent = `Battle Arena · ${spiel.name}`;

  // Messschleife wie ArenaVollflaecheBuehne.messen(): dieselbe Rechenfunktion fuer die Leinwandbreite.
  const messen = () => {
    const rahmen = wurzel.querySelector<HTMLElement>("#p2 .frame");
    const haupt = rahmen?.querySelector<HTMLElement>(":scope > .arenaHaupt");
    const raum = haupt?.querySelector<HTMLElement>(":scope > .arenaraum");
    if (!rahmen || !haupt || !raum || raum.offsetHeight === 0) return;
    const unten = rahmen.querySelector<HTMLElement>(":scope > .untenraum");
    const breite = berechneLeinwandBreite({
      hauptBreite: haupt.clientWidth,
      rahmenHoehe: rahmen.clientHeight,
      andereZeilenHoehe: haupt.offsetHeight - raum.offsetHeight,
      untenMin: unten && unten.offsetParent !== null ? 130 : 0,
    });
    if (wurzel.style.getPropertyValue("--arena-cv-breite") !== `${breite}px`) wurzel.style.setProperty("--arena-cv-breite", `${breite}px`);
    wurzel.style.setProperty("--arena-dock-max", `${Math.round(Math.min(340, Math.max(150, rahmen.clientHeight * 0.24)))}px`);
  };
  window.setInterval(messen, 150);
  buehne.setAttribute("data-voll", "1");

  const ziel = document.createElement("div");
  document.body.appendChild(ziel);
  createRoot(ziel).render(
    <ArenaHudErlebnis
      container={container}
      gameState={daten.gameState}
      disciplineId={disc}
      matchdayId={daten.matchdayId}
      heimTeamId={daten.heimTeamId}
      gastTeamId={daten.gastTeamId}
      ownTeamId={daten.teamId}
      heimKader={spiel.kader.heim}
      gastKader={spiel.kader.gast}
      kontext={spiel.kontext}
      disziplinName={spiel.name}
    />,
  );
  (window as unknown as { __nachbauBereit?: boolean }).__nachbauBereit = true;
}

void start();
