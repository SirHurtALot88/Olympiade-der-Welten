import { createServer } from "node:http";
import next from "next";

import { mitApiKompression } from "@/lib/server/api-kompression";
import { ensureSocketServer } from "@/lib/socket/server";
import { getDatabase } from "@/lib/persistence/sqlite";
import { ladeSpielerOptikInDb } from "@/lib/persistence/spieler-optik-db";
import { startOnlineSaveAutoExport } from "@/lib/persistence/online-save-auto-export";
import { rehydrateRuntimeRoomsFromPersistence } from "@/lib/room/room-store";
import { holeOffeneWechselLaeufeNach } from "@/lib/season/wechsel-fenster-lauf";
import { holeOffeneWinterDurchgaengeNach } from "@/lib/season/winterpause-wirkung";
import { holeOffeneMittelRundenNach } from "@/lib/ai/ki-mittelrunde-nachholen";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { halteSpeicherFrei } from "@/lib/persistence/speicher-frei-geben";

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = Number(process.env.PORT ?? 3000);

const app = next({
  dev,
  hostname,
  port,
  turbo: false,
  turbopack: false,
});
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    // Stufe 0.1 (docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md, Befund B1): VOR ensureSocketServer, damit
    // Raeume aus der Ablage schon im Speicher stehen, bevor der erste Client verbindet — sonst
    // faende ein rejoinRoom() in der ersten Sekunde nach dem Neustart nichts.
    const { restored, alreadyPresent } = rehydrateRuntimeRoomsFromPersistence();
    console.log(`Room-Rehydrierung: ${restored} Raum/Raeume aus der Ablage geladen, ${alreadyPresent} bereits im Speicher.`);

    // Bildbeschreibungen der Spieler in die Datenbank (Tabelle player_optik, global, nur bei geaenderter Datei).
    try {
      const optik = ladeSpielerOptikInDb(getDatabase());
      console.log(`Spieler-Optik: ${optik.status} (${optik.anzahl} Spieler).`);
    } catch (fehler) {
      console.error("Spieler-Optik konnte nicht in die Datenbank geladen werden", fehler);
    }

    // API-JSON gzip (07.12.): Nexts `compress` greift im eigenen Server nur fuer Seiten, nicht fuer App-Routen (lib/server/api-kompression.ts).
    const httpServer = createServer(mitApiKompression(handle));
    ensureSocketServer(httpServer);
    httpServer.listen(port, hostname, () => {
      console.log(`Oly Room laeuft auf http://localhost:${port}`);
      // Hält data/online-saves/ im Hintergrund aktuell (und pusht optional nach GitHub),
      // damit die Saves "online" und überall zugänglich bleiben. Env-gesteuert, siehe Modul.
      startOnlineSaveAutoExport();
      // Liegengebliebenen Abfall zurueckgeben, bevor er die Vorrechnungen ausbremst (lib/persistence/speicher-frei-geben.ts).
      halteSpeicherFrei();
      // Ein beim Neustart abgebrochenes „Transferfenster öffnen“ rechnet neu (nichts davon war gebucht).
      holeOffeneWechselLaeufeNach();
      // Winterwoche zugemacht, aber der Neustart kam vor dem Durchgang der Klubs: genau einmal nachholen. Kurz nach dem Healthcheck.
      setTimeout(() => holeOffeneWinterDurchgaengeNach(createPersistenceService()), 5_000);
      // KI-Einkaufsrunde zur Saisonmitte, die der letzte Neustart abgebrochen hat, nachholen (lib/ai/ki-mittelrunde.ts).
      // Kurz verzoegert, damit Healthcheck und erste Anfragen nicht darauf warten.
      setTimeout(() => {
        void holeOffeneMittelRundenNach(createPersistenceService()).catch((error) => console.error("Nachholen der KI-Einkaufsrunde fehlgeschlagen", error));
      }, 20_000);
    });
  })
  .catch((error) => {
    console.error("Serverstart fehlgeschlagen", error);
    process.exit(1);
  });
