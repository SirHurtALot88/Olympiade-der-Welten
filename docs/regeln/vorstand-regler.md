# Vorstand-Regler: Draft 100 %, Umschichten 2:1 (Chris, 21.12.)

Stempel `seasonState.vorstandRegler` (Modul `lib/resolve/vorstand-regler.ts`, Abfrage nur `vorstandReglerAktivFuer(gameState)`), **nur neue Spiele**, Rückweg `OLY_VORSTAND_REGLER=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.

## Chris' Wortlaut (21.12.)

- „Beim Draft bitte immer 100 % freigeben, egal was danach ist … sonst wird es doppelt quasi abgezogen.“ (Kasse 358, Rücklage-Ziel ~30, dann noch einmal × 90 %.)
- „Mach mal nicht Gehalt je Spieltag, mach Gehalt pro Saison … und da wollten wir ein anderes Verhältnis haben … vielleicht 2:1 … und ein Bestätigungsbutton, … Budget angleichen.“
- „Gehalt in den Transfertopf schieben geht nur im Transferfenster. Das ist absoluter Bullshit, weil das kann man ja immer machen.“

## Was die Regel tut

1. **Draft 100 %:** Solange `seasonState.ligaDraft.status !== "fertig"`, setzt `berechneVorstandBudgetStand` die Transferquote auf 1 (nur der Transfertopf; der Gehaltstopf rechnet mit der Vertrauensstufe wie bisher). Das Rücklage-Ziel bleibt, nur die zweite Kürzung (× Freigabe) entfällt. Danach gilt die Stufe wie bisher.
2. **Umschichten 2:1:** `UMSCHICHT_VERHAELTNIS_NEU = 2` (C Transfer je 1 C Jahresgehalt). `zustand.umschichtung` bleibt in C Gehalt je Saison; der Transfertopf sinkt um `2 × umschichtung`. Die Grenze (Anteil × Gehaltsbudget, 20 % bei 90 %) gilt wie bisher in C Transfer, im Gehalt ist sie halb so groß (`umschichten.grenze / verhaeltnis`). `VorstandUmschichten.verhaeltnis` trägt den Faktor in alle Anzeigen.
3. **Gehalt → Transfer jederzeit** (`setzeUmschichtung`, Fehler `nur_im_fenster` entfällt unter der Regel). Mensch und KI rufen dieselbe Funktion; die KI-Maßnahme „Transfer → Gehalt“ rechnet ihre Obergrenze mit dem Verhältnis.
4. **Bestätigungsknopf:** Finanzen · Budgets (`fin-umschicht-angleichen`), Draft (`draft-budget-angleichen`) und Transfermarkt (`tm-regler-angleichen`): der Schieber setzt nur einen Entwurf, gebucht wird erst mit „Budget angleichen“. Anzeige „X C Transfer → Y C Gehalt je Saison“. Ohne Regel (alt) bleibt das Verhalten (Schieber bucht beim Loslassen).
5. Der Kaufplaner im Transfermarkt (`plane` in `transfermarkt-geld-freigabe.ts`) teilt den Transfer-Fehlbetrag durch das Verhältnis.

## Nicht gemessen

Kein Messlauf (Chris' Ja nötig). Erwartung: im Draft rund 10 % mehr Transfertopf je Team, Umschichten wirkt halb so stark auf den Transfertopf je C Gehalt.

## Tutorial-Satz

Kein Tour-Schritt genannt. Geprüft: Seiteninfo `lib/foundation/seiten-info.ts` (der Text nennt kein Verhältnis, nichts zu ändern).

## Höheres Ziel auch ohne Mehrgeld (Chris, 24.12.)

Stempel `seasonState.vorstandZielZusage` (Modul `lib/resolve/vorstand-ziel-zusage.ts`, Abfrage nur `vorstandZielZusageAktivFuer(gameState)`). Neues Spiel ab Saison 1, laufende Stände ab dem nächsten noch nicht gewerteten Spieltag. Rückweg `OLY_VORSTAND_ZIEL_ZUSAGE=alt`, Notbremse `alt-sofort`.

- Chris: „wieso kann ich kein höheres ziel anbieten wenn er der antreiber ist? dann müsste es ja 110% oder 120% geben?“
- „Ehrgeizig“ und „Angriff“ im Budget-Gespräch sind wählbar, auch wenn die Freigabe nicht (so weit) steigen kann. Die Zusage wiegt wie bisher (1 Platz 8 / 5 / 2, 2 Plätze 14 / 9 / 4 für Antreiber / Kaufmann / Kassenwart), Folge wie bisher (±0,5 bzw. ±0,6 Vertrauen). Bezahlt wird nur das Geld, das es wirklich gibt. Mehr als 100 % weiter erst ab Saison 3, höchstens 110 %.
- Die KI nutzt dieselbe Funktion und verspricht ein Ziel ohne Mehrgeld nur, wenn der Vorstand sonst nicht zusagt.
- Kein Messlauf (Chris' Ja nötig).
