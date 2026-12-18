# KI-Teams fragen beim Spieler Kredite an (18.12.)

Anlass, Chris am 17.12.: „und andere teams können ja auch beim spieler kredite anfordern, wenn er ablehnt nehmen sie ihn woanders auf -> natürlich nur wenn es sich für das team lohnt und der spieler das cash dafür hat“.

## Was passiert

1. Ein KI-Team entscheidet sich für einen Kredit (`resolveAiLoanDecision`) und holt die Angebotsliste (`buildLoanOffers`). Vor dem Buchen fragt die Stelle `pruefeKiKreditAnfrage` (vier Stellen: Fenster-Sitzung, Pick-Lauf, Preseason-Hintergrund; der Kassensturz bei negativer Kasse bleibt ohne Anfrage).
2. Gibt es ein menschliches Team, das billiger wäre als das beste Angebot und genug Cash hat, steht eine Anfrage im Spielstand (`seasonState.kiKreditAnfragen`) und im Postfach des Menschen (Quelle `ki_kredit_anfrage`, Absender „Markt & Scouting“). Das KI-Team bucht in diesem Durchlauf nichts.
3. **Annehmen:** Kredit zu den gezeigten Bedingungen (Satz wie im normalen Team-Angebot, `originateLoan` mit `geberZugestimmt`: es zählt nur Kasse minus Puffer, nicht der Angebotsanteil und nicht das freigegebene `lendingBudget`). Geht es nicht mehr (Kasse gesunken), gilt die Anfrage als verfallen, der Mensch bekommt einen Hinweis, das KI-Team geht woanders hin.
4. **Ablehnen oder Verfall:** das KI-Team entscheidet neu (`resolveAiLoanDecision`) und nimmt, wenn der Bedarf noch besteht, das nächstbeste Angebot ohne diesen Geber (Bank oder anderes Team, höchstens der angefragte Betrag). Verfall: mit dem Abschluss des Spieltags, an dem die Anfrage gestellt wurde (`verfalleKiKreditAnfragen`), oder beim Saisonwechsel.

## Zahlen (Startwerte, ohne Messlauf)

| Größe | Wert |
|---|---|
| Mindest-Ersparnis beim Satz | 0,5 Prozentpunkte unter dem besten anderen Angebot |
| Mindest-Ersparnis bei den Gesamtzinsen | 0,3 C |
| Offene Anfragen je Geber | höchstens 2 (die Kasse wird dafür reserviert) |
| Anfragen je KI-Team und Saison | 1 |

Der Satz selbst kommt aus `computeTeamLoanRate` (Bank − 1 Punkt, dazu Beziehung und Finanzstärke des Gebers, nie unter dessen eigenem Schuldzins), also immer mindestens einen Punkt unter der Bank.

## Grenzen

- Kein Notfall-Kredit (negative Kasse), dort darf das KI-Team nicht warten.
- Teams mit delegierten Transfers (Voll KI) werden nicht gefragt, ein Spieltag wartet nie auf einen Menschen.
- Wer ein Kreditbudget (`lendingBudget`) freigegeben hat, steht weiter im normalen Angebot und braucht keine Anfrage.
- Feindliche Beziehungen (Rivalen) verleihen nicht, das prüft `originateLoan`.

## Stempel und Rückweg

`seasonState.kiKreditAnfrage` (Resolver `lib/resolve/ki-kredit-anfrage.ts`), Server-Schalter `OLY_KI_KREDIT_ANFRAGE=alt`. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel (`neuErstAbSaisonwechsel`). Offene Anfragen bleiben bei einem Rückweg im Spielstand und verfallen wie sonst.

## Anzeige

Postfach-Brief mit drei Kacheln (Betrag, Zins bei dir, Zinsen für dich) und den Knöpfen „X C verleihen“ und „Ablehnen“. Erklärungen stehen nur im Hover (Kacheln und Knöpfe). Schreibweg `POST /api/finance/ki-kredit-anfrage` (Besitz über `authorizeServerRoomWrite`, Bedingungen immer aus dem Spielstand).

## Nicht gemessen

Keine Messläufe (Chris-Regel). Folge-Messung auf Wunsch: wie viele Anfragen je Saison entstehen und wie oft sie angenommen werden.
