# Schiri-Kern (Baustein B3, 15.12.)

Modul `lib/resolve/schiri-kern.ts`, Stempel `lib/resolve/schiri-regel.ts` (`seasonState.schiriRegel`, Abfrage `schiriAktivFuer(gs, md)`).
**Wertungsneutral:** kein Arena-Modul liest den Kern, der Fingerabdruck bewegt sich nicht. Standard aus; `OLY_SCHIRI=an` schaltet frei
(neue Spiele ab Saison 1, laufende ab dem nächsten Saisonwechsel), Rückweg leer oder `alt`.

## Regeln (Chris 09.12., 13.12., 15.12.)
- **Charaktere:** streng (pfeift früher, sieht gut), blind (sieht wenig, uebersieht oft), bestechlich (Bestechung senkt seine Wahrnehmung gegen den Zahlenden), dazu „ausgewogen“ als Normalfall. Vorbereitete Auswahl `SCHIRI_POOL` (9 Namen, davon Okto Binde und Brando Bizeps mit eigener Figur), `waehleSchiri` zieht deterministisch je Saat/Disziplin/Spieltag (Einsatzliste).

- **Strafen:** Verwarnung, Zeitstrafe (Standard 30 s, vom Aufrufer überschreibbar), höchstens Platzverweis. Wiederholung eskaliert eine Stufe. **Nie Punktabzug** (`punktabzug` ist immer `0`).
- **Foul nur aus echter Interaktion:** Abstand höchstens 1,4 m im Zeitfahren, sonst 2,0 m, beide Figuren in Rechnung UND Bild. Sonst `keine-interaktion` (nur protokolliert, mit Grund).
- **Wahrnehmung:** Sehschärfe × Abstand des Schiris (bis 5 m voll, bei 40 m 0,2) × freie Sicht. Übersehenes Foul bleibt `foul: true` (für Revanche/Kommentar), es gibt nur keine Strafe.
- **Foul-Neigung (Aufschlag auf die Schwere):** Persönlichkeit (Draufgänger +0,10 … Bollwerk −0,06), Disziplin-Regler (±0,06), Rivale bis +0,08, Freund bis −0,03. Verhalten, nicht Stärke.
- **Schwere** = Härte der Aktion (0..1, Standard 0,4) + Neigung. Schwellen 0,30 / 0,55 / 0,92 (verschoben um die Strenge des Schiris).
- **Ereignisprotokoll:** je Urteil ein Eintrag (Akteur, Ziel, Abstand, Schiri, Urteil, Schwere, Wahrnehmung, Grund) in `zustand.protokoll`.
- **Zahlen sind Startwerte**, nicht gemessen (Messläufe nur nach Chris' Ja).

## Schnittstelle
```ts
const schiri = waehleSchiri({ saat, disziplinId, spieltagId });
let zustand = neuerSchiriZustand();               // je Spiel, nicht im Spielstand
const r = bewerteInteraktion(schiri, zustand, ereignis, saat);
zustand = r.zustand;
// r.entscheidung, r.foul, r.zeitstrafeS, r.vomPlatz, r.punktabzug (=0), r.anzeige, r.protokoll
```
`ereignis` = `{ art, disziplinId, zeitS, aktor, ziel, abstandM, inRechnung, imBild, haerte?, beziehung?, schiriAbstandM?, sicht?, bestechung?, zeitstrafeS? }`.
`beziehung` = Wert Aktor→Ziel aus dem Beziehungs-System (B1, PR #2339; −100 Rivale … +100 Freund), `aktor.persoenlichkeit` = `persOf[...]` des Motors, `aktor.disziplin` = Kontakt-Regler `di`.
`r.anzeige` ist ein Einblender samt Kamera-Auftrag (`kameraZeigt: [aktorId, zielId]`, `kameraHaltS`): Akteur und Ziel zusammen im Bild, kurz drauf halten (Chris-Regel 13.12.).

## Andocken (kleine Schritte, je ein PR)
**Zeitfahren (angedockt 15.12., siehe `docs/design/schiri-zeitfahren-15-12.md`; Feld/Windschatten-Kontakte, Module 61-xx/64-xx):** 1. Beim Kontakt (Rempler, Tackle, Windschatten-Drängeln) an der Stelle, wo die Mechanik schon `inRechnung` und Bild-Nähe prüft, ein `SchiriEreignis` bauen (Abstand aus der Streckenposition, Haerte aus der Tackle-Formel). 2. Nur wenn `schiriAktivFuer` (über den Kader-Umschlag in den Motor gereicht wie `bahnKontakt`), `bewerteInteraktion` rufen. 3. `zeitstrafeS` als Zeitaufschlag auf die Fahrzeit bzw. Pause im Feld, `vomPlatz` als Ausscheiden, `anzeige` an den Einblender-Pfad (70-xx) und die Regie (Kamera hält auf Akteur und Ziel). 4. Kein Punktabzug, nur Zeit im Rennen.
**TDM (82-xx, Respawn-Format; Umbau 15.12. abends: nur echter Dreck, siehe `docs/design/schiri-tdm-15-12.md`):** 1. ~~Rempler, Block und Schuss-Treffer melden~~ (gestrichen: Kämpfen wird nie bestraft); gemeldet wird nur Dreck (Spawn-Camping, Heiler von hinten, Gegner in die Falle stoßen) bei Nähe ≤ 2,0 m. 2. Zeitstrafe = verlängerte Rückkehr bzw. Pause ohne Wertung, Platzverweis = nicht zurück ins Spiel (Ausschaltungen bleiben stehen). 3. Heilung/Support ist kein Foul. 4. Schiri kommt in die Einsatzliste (`waehleSchiri` mit Spieltag).
**Gemeinsam:** Schiri-Bild (Figur) kommt aus dem Asset-Thread (#2350: Okto Binde und Brando Bizeps stehen seit dem Andocken im Zeitfahren im Pool), nicht aus diesem Kern; Sicht-Wächter (`tests/arena-sicht-waechter.test.ts`) um „Foul ohne Nähe“ erweitern; dann `OLY_SCHIRI=an`, Fingerabdruck und Dauer neu abnehmen.

## Nicht in diesem Baustein
Liga-Strafen (Geld, Sperren), Doping, Bestechung als Spielzug des Managers (der Kern kennt nur den Wirkungsgrad `bestechung`), Revanche-Reaktion, Schiri-Anzeige in der Einsatzliste, Figur/Pose.

## Stand Andocken (15.12.)

Zeitfahren (`docs/design/schiri-zeitfahren-15-12.md`) und TDM (Baustein P10, `docs/design/schiri-tdm-15-12.md`) sind angedockt. Mini-DM und Einsatzlisten-Anzeige stehen noch aus.
