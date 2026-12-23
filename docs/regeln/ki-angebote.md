# KI-Angebote zwischen Teams (V3, Chris 21.12.)

**Chris, wörtlich (21.12.):** „Wenn alles über einen freien Markt läuft, dann läuft ja irgendwas falsch. Weil es muss ja einen direkten Handel zwischen den Teams geben … dass der direkt vom anderen Team rüber wechselt.“ Vorlage: Chris 19.12. „KI kann auch immer Angebote machen und erhalten und annehmen … GENAU wie der Spieler“ (`docs/regeln/angebote.md`).

## Ursache in einfachen Worten
Die KI-Teams rechneten seit dem 19.12. ihre Gebote auf Spieler anderer Teams aus (`seasonState.kiGebote`, `docs/regeln/kaeufer-gebot.md`), aber **nichts hat diese Gebote je gebucht**: der Angebots-Vorgang (V1) kannte nur den Menschen als Käufer, V3 fehlte. Die KI hat deshalb nur am freien Markt gekauft (Kauf der Freien, Vormerken freier Wunschziele), und ihre Abgaben gingen an den freien Markt (Vermittler, Verkaufswunsch). Im Ein-Saison-Test stand der Verhandlungszähler bei 0; direkte Wechsel gab es nur über den Spielervermittler (13 + 2 + 1 gegenüber über 250 Wechseln über den freien Markt).

## Regel
Stempel `seasonState.kiAngebote` (`lib/resolve/ki-angebote.ts`, `kiAngeboteAktivFuer(gameState)`), **nur neue Spiele** (nur der Weg „neues Spiel“ stempelt `neu`, Laden und Saisonwechsel schalten nie von `alt` auf `neu`), Rückweg `OLY_KI_ANGEBOTE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Wirkt nur, wenn `angebotVorgang` (und damit `verhandlungRegel` „neu“ und `transferImmer`) gilt und die Gebote gerechnet werden (`kaeuferGebot`).
- **Anlegen** (`lib/market/ki-angebote.ts`, `fuehreKiAngeboteAus`, Hook im Spieltagsabschluss VOR `fuehreAngeboteAus`): aus den geltenden Geboten (`kiGebote`, nur die des laufenden Spieltags, also nach dem mittleren und dem letzten Spieltag) legt jedes KI-Team echte Angebote an (`legeAngebotAn`, `anbieterart: "ki"`, Betrag = Gebot). Überspringen: nicht zu haben, Kader voll, schon heute angeboten, Gebot über dem Ausgebbaren (dieselbe Liquiditätsreserve wie beim Kauf im Fenster, `resolveTransferBuyAffordabilityCash` minus Reserviertes), sonst der Grund aus `legeAngebotAn` (3 offene je Käufer, Vorstandsrahmen, Verkaufssperre). Menschen-Teams als Käufer nie.
- **Antworten:** der Verkäufer antwortet wie in V1 (KI sofort ohne Würfel, Mensch im Postfach, Frist 2 Abschlüsse; delegierte Menschen: die KI). Eine **Gegenforderung an einen KI-Käufer** beantwortet er im selben Durchgang: annehmen bis zu seiner Zahlungsbereitschaft (`kiGrenze` = Zahlungsbereitschaft aus dem Gebot), sonst ablehnen; reicht die Kasse nicht, verfällt der Vorgang mit Grund.
- **Ausführen:** unverändert V1: nur im offenen Fenster, Höchstgebot zuerst, zwei echte Buchungen, Rückgabe per Snapshot.
- **An Menschen:** ein Gebot auf einen Spieler eines Menschen-Teams wird ein Angebot in dessen Postfach (Annehmen, Gegenfordern, Ablehnen).

## Zusammen mit `kiKaeufer` (S6, `ki-kaeufer.md`)
Beide Regeln machen KI-Angebote aus denselben Geboten, deshalb liegt S6 darüber, nie beides:
- **beide neu** (neues Spiel): der Klub verhandelt wie in S6, der Weg oben legt nichts an.
- **`OLY_KI_KAEUFER=alt`:** zurück auf den einfachen Weg oben (Gebot, ja oder nein).
- **`OLY_KI_ANGEBOTE=alt`:** kein KI-Klub bietet auf Spieler anderer Teams, auf keinem der beiden Wege.

## Probe 21.12. (Kopie des Live-Abbilds, Spieltag 10, `scripts/probe-ki-angebote.ts`, keine Messung)
11 Gebote von 11 Teams, alle 11 als Angebot angelegt. Nach Antwort und Fenster: 8 Wechsel direkt von Team zu Team ausgeführt, 2 gescheitert am Gehaltsbudget des Vorstands (`vorstand_gehalt`, das Gehalt wird erst beim Wechsel geprüft), 1 an einen Menschen offen im Postfach. Summe aller Kassen −36,5 C durch Restgehalt-Abzug beim Verkauf (die bekannte Senke), sonst nichts aus dem Nichts.

## Noch nicht gebaut / offen
- Ohne `kiKaeufer` verhandelt der KI-Käufer nicht nach: Gegenforderung ≤ Grenze annehmen, sonst Absage.
- Gehaltsbudget des Vorstands vor dem Anlegen prüfen (der Versuch über `angebotPaketFuer` traf die Fälle nicht, die Ursache liegt im Zeitpunkt der Prüfung).
- Die KI verkauft weiter auch an den freien Markt (Vermittler, Verkaufswunsch); wie stark der direkte Handel den freien Markt ersetzt, zeigt erst ein Ein-Saison-Test nach Chris' Ja (Zähler `seasonState.verhandlungsZaehler`, Wechselquellen `angebot_vorgang` in der Transferhistorie).
- Tutorial-Satz: kein Tutorial-Satz betroffen.

## Kein Tausch: verkaufen und kaufen (Chris 22.12.)

**Chris, wörtlich (22.12.):** „TAUSCHEN kann keiner, also es wird nicht spieler a mit spieler b getauscht. Aber verkauf von KI an mensch und umgekehrt geht die Teams sollen alle 200 untereinander handeln!“

Stempel `seasonState.kiOhneTausch` (`lib/resolve/ki-ohne-tausch.ts`, `kiOhneTauschAktivFuer`), **nur neue Spiele**, Rückweg `OLY_KI_TAUSCH=alt`. Vorher war der „KI-Tausch“ ein echtes Geschäft Spieler gegen Spieler: der Verkäufer bekam neben dem Geld den abgehenden Spieler des Käufers (zum Marktwert), ersatzweise ging dieser an den freien Markt.

Mit dem Stempel:
- Muss ein KI-Klub für einen Kauf Gehalt oder Kaderplatz freimachen, **verkauft er den abgehenden Spieler normal an einen dritten KI-Klub mit Ablöse** (nie an den Verkäufer des Ziels, nie an den freien Markt). Will ihn keiner, sind bis zu vier weitere eigene Ergänzungsspieler dran, die mindestens so viel Gehalt freimachen.
- Verkauf und Kauf werden zusammen gebucht: findet sich kein Abnehmer, fällt auch der Kauf weg (Grund „kein Abnehmer“).
- Kein KI-Klub gibt jemanden ab, wenn er dadurch unter 12 Spieler fällt.
- Zwei KI-Klubs kaufen nicht im selben Fenster gegenseitig voneinander.
- Der Verkaufspreis liegt zwischen 55 % und 100 % des Marktwerts, je nachdem, was der Abnehmer zahlen will (`MW_PARAMETER.drittPreisMin`).

## Gehalt beim Wechsel (Chris 22.12.)

**Chris, wörtlich:** „er würde nur wechseln wenn er deutlich mehr verdient, und bei dem niveau müsste er das ja auch locker bekommen“.

Stempel `seasonState.wechselGehalt` (`lib/resolve/wechsel-gehalt.ts`), **nur neue Spiele**, Rückweg `OLY_WECHSEL_GEHALT=alt`. Die Regel selbst steht einmal in `lib/market/spieler-zustimmung.ts` (auch das Ausland nutzt sie): neues Gehalt mindestens 15 % über dem heutigen; Ausnahmen (Moral unter 40, Einsätze unter 20 % ab 5 Spieltagen, Gehalt über 0,4 × Marktwert). Angeschlossen für KI und Mensch in `lib/market/wechsel-gehalt.ts`: Gebote der KI rechnen mit diesem Gehalt, beim Vollzug legt der Käufer mindestens so viel vor (Vorstand und Kasse prüfen wie immer), im Spielergespräch ist es die Untergrenze seiner Forderung.

