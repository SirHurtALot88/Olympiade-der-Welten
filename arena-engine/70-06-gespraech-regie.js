  // GESPRAECHSREGIE (31.12., Chris: "dynamisch, die Kommentatoren gehen auf Dinge und aufeinander ein"). Disziplinfrei: entscheidet, wer wann
  // welchen Satz sagt. Reine Funktionen, reine Anzeige: kein rr(), nichts schreibt an Figuren oder Wertung. Doku: docs/regeln/kommentar-gespraech.md.
  // Ursachlich: zu jedem Zeitpunkt wird nur gelesen, was bis dahin geschehen ist (Ausgang nie verraten); voraus wird nur geschaut, um niemandem
  // ins Wort zu fallen. Kein Zufall: gleiches Spiel, gleicher Text; ueber Spiele hinweg dreht `spielNr` die Fassungen weiter.
  // RG-REIN-ANFANG (Tests und Protokoll-Skript loesen diesen Block heraus)
  const RG_ZAHL=["null","eins","zwei","drei","vier","fünf","sechs","sieben","acht","neun","zehn","elf","zwölf","dreizehn","vierzehn","fünfzehn","sechzehn","siebzehn","achtzehn","neunzehn","zwanzig"];
  const rgZahl=(n)=>Number.isInteger(n)&&n>=0&&n<RG_ZAHL.length?RG_ZAHL[n]:String(n).replace(".",",");
  const rgGross=(s)=>String(s).charAt(0).toUpperCase()+String(s).slice(1);
  const RG_PAUSE=0.2, RG_VERSPAETUNG=2.0;
  const RG_SPRECHER={V:"vex",G:"gorrak",K:"kobold"};
  const rgDauer=(text)=>Math.round((0.55+text.length/15)*100)/100;
  const rgSaetze=(s)=>rgGross(s).replace(/([.!?] )([a-zäöü])/g,(m,p,c)=>p+c.toUpperCase());
  const rgHash=(s)=>{ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; };
  const rgFuelle=(s,w)=>s.replace(/\{(\w+)\}/g,(m,k)=>w[k]!==undefined&&w[k]!==null?String(w[k]):m);

  // Eine Fassung ist ein Array von "Sprecher|Stimmung|Text", wahlweise {z:[...], wenn:(w)=>bool}. Fehlt ein Platzhalter, faellt die Fassung weg.
  function rgZeilen(fassung,w){
    const z=fassung.z||fassung, aus=[];
    for(const roh of z){
      const [s,stimmung,vorlage]=roh.split("|");
      const text=rgFuelle(vorlage,w);
      if(/\{\w+\}/.test(text))return null;
      aus.push({sprecher:RG_SPRECHER[s],stimmung,text:rgSaetze(text),dauer:rgDauer(text)});
    }
    return aus;
  }

  // Die Buehne der Regie: legt Bloecke (ein bis vier Saetze, die aufeinander antworten) auf die Zeitachse.
  function rgNeu(o){
    const bank=o.bank, saat=o.saat>>>0, spielNr=o.spielNr|0;
    const zeilen=[], benutzt=new Set(), weg=new Set(), OFT=(o.oft||[]), jeSchluessel=new Map(), bloecke={n:0};
    let frei=o.start||0;
    const waehle=(key,w)=>{
      const liste=bank[key]; if(!liste)return null;
      const passend=[];
      for(let i=0;i<liste.length;i++){
        const f=liste[i];
        if((weg.has(key+"#"+i)&&!OFT.includes(key))||(f.wenn&&!f.wenn(w)))continue;   // keine Fassung zweimal im selben Spiel (ausser den Alltagsrufen `oft`, deren Namen wechseln)
        const z=rgZeilen(f,w);
        if(z&&!z.some(x=>benutzt.has(x.text)))passend.push({z,id:key+"#"+i});
      }
      if(!passend.length)return null;
      const n=jeSchluessel.get(key)||0;
      // Haeufige Rufe mit langer Liste springen je Spiel um einen ganzen Block weiter, damit der n-te Ruf nicht wiederkehrt
      return passend[(rgHash(key)+spielNr*(passend.length>=7?4:1)+n)%passend.length];
    };
    return {
      zeilen,
      get frei(){ return frei; },
      // Block `key` fruehestens `ab`; spaetestens `bis` (Start des ersten Satzes). `ende` = bis hier muss alles gesagt sein (naechstes wichtiges Ereignis),
      // `kuerzen`: hintere Saetze duerfen wegfallen (nie eine offene Frage). Ergebnis: true, wenn gelegt.
      lege(key,w,{ab,bis,ende,kuerzen=true,figur=null,anlass="bild",quelle="",verfaellt=true}){
        const s=Math.max(ab,frei);
        if(bis!=null&&s>bis+1e-9)return false;
        const wahl=waehle(key,w); if(!wahl)return false;
        let k=wahl.z.length;
        const laenge=(n)=>wahl.z.slice(0,n).reduce((a,z)=>a+z.dauer,0)+RG_PAUSE*(n-1);
        if(ende!=null){
          while(k>0&&s+laenge(k)>ende+1e-9)k--;
          if(!kuerzen&&k<wahl.z.length)return false;
          while(k>0&&/\?$/.test(wahl.z[k-1].text)&&k<wahl.z.length)k--;
          if(!k)return false;
        }
        let t=s; const blockNr=bloecke.n++; weg.add(wahl.id);
        for(const z of wahl.z.slice(0,k)){
          benutzt.add(z.text);
          zeilen.push({id:wahl.id+"."+zeilen.length, t:Math.round(t*100)/100, sprecher:z.sprecher, stimmung:z.stimmung, text:z.text, dauer:z.dauer,
            figur, anlass, quelle, verfaellt, block:blockNr, art:key});
          t+=z.dauer+RG_PAUSE;
        }
        frei=t; jeSchluessel.set(key,(jeSchluessel.get(key)||0)+1);
        return true;
      }
    };
  }
  // RG-REIN-ENDE
