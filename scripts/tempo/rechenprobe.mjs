// Feste Rechenaufgabe; gibt die gebrauchten Millisekunden aus (Beleg für die Drosselung).
const start = performance.now();
let x = 0;
for (let i = 0; i < 1_500_000_000; i += 1) x = (x + i) % 1000003;
console.log(Math.round(performance.now() - start), x > -1 ? "" : "?");
