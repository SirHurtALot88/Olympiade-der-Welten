// Filmt die Uebungsszene (hof.js) mit dem echten Baustein. Aufruf: node scripts/dirty-sport-uebung/film.mjs <zielordner> [saat] [sekunden]
// Reine Pruefhilfe: nichts davon gehoert zum Spiel.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NAMEN, kernQuelle } from "./kern-laden.mjs";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.join(HIER, "..", "..");
const ziel = process.argv[2];
if (!ziel) {
  console.error("Aufruf: node scripts/dirty-sport-uebung/film.mjs <zielordner> [saat] [sekunden]");
  process.exit(2);
}
const saat = Number(process.argv[3] ?? 89);
const sekunden = Number(process.argv[4] ?? 48);
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const b64 = (datei) => readFileSync(path.join(REPO, "public", datei)).toString("base64");
const hofQuelle = readFileSync(path.join(HIER, "hof.js"), "utf8");
const figuren = [...hofQuelle.matchAll(/F\("([a-z-]+)",/g)].map((m) => m[1]);
const bilder = {};
for (const f of figuren)
  for (const art of ["east", "walk-east", "angriff-east", "treffer-east", "tod-east"]) bilder[`${f}/${art}`] = `data:image/png;base64,${b64(`sprites/figuren/${f}/${art}.png`)}`;

for (const art of ["east", "north", "walk-east", "pfiff-east"]) bilder[`__schiri/${art}`] = `data:image/png;base64,${b64(`sprites/figuren/__schiri/${art}.png`)}`;
for (const k of ["gelb", "rot"]) bilder[`karte/${k}`] = `data:image/png;base64,${b64(`sprites/dirty-sport/karte-${k}.png`)}`;
// Figuren, deren Liege-Bilder eingebackenes Blut haben. Eine Richtung reicht: die Liste nennt nicht jede.
const blutig = [...new Set(JSON.parse(readFileSync(path.join(REPO, "data", "generated", "figuren-eingebackenes-blut.json"), "utf8")).eintraege
  .filter((e) => e.animation === "tod").map((e) => e.slug))].filter((s) => figuren.includes(s));

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:RaniraSeason;src:url(data:font/otf;base64,${b64("fonts/ranira-bold-italic.otf")})}
@font-face{font-family:'Barlow Condensed';font-weight:700;src:url(data:font/woff2;base64,${b64("fonts/barlow-condensed-latin-700-normal.woff2")})}
html,body{margin:0;background:#07080d}</style><canvas id="c" width="1920" height="1080"></canvas><script>
${kernQuelle()}
const K={${NAMEN.join(",")}};
${hofQuelle}
const BILDER=${JSON.stringify(bilder)};
const g=document.getElementById("c").getContext("2d");
const IM={}, FUSS={};
const FARBE={gold:"#f0a030",tuerkis:"#4fc3d9"};
const KM=100, FS=2.6, OX=960-(HOF.breite-HOF.tiefe)/2*KM, OY=20;
const iso=(x,y)=>({x:OX+(x-y)*KM, y:OY+(x+y)*KM*0.5});
const TYP={streithahn:"Streithahn",dreckskerl:"Dreckskerl",raubein:"Raubein",schlitzohr:"Schlitzohr",sportsmann:"Sportsmann",beschuetzer:"Beschützer",sportler:"Ruhiger",ausweicher:"Ausweicher",gelegenheit:"Opportunist"};
let H, kam={x:960,y:540,zoom:1}, pose=new Map(), zuletzt=[];
const schirmRoh=(x,y)=>{ const p=iso(x,y); return {x:960+(p.x-kam.x)*kam.zoom, y:540+(p.y-kam.y)*kam.zoom}; };
function fussVon(im){ const c=document.createElement("canvas"); c.width=im.height; c.height=im.height; const q=c.getContext("2d"); q.drawImage(im,0,0);
  const d=q.getImageData(0,0,im.height,im.height).data; for(let y=im.height-1;y>0;y--)for(let x=0;x<im.height;x++)if(d[(y*im.height+x)*4+3]>40)return y+1; return im.height; }
function figurBild(f){
  const P=K.dsPose(H.d,f); let art="east", bild=0;
  const alt=pose.get(f); let seit=0;
  let name=P?P.pose:f.geht?"walk":f.arbeitet?"arbeit":"steh";
  if(name==="walk"&&!f.geht)name="steh";
  if(!alt||alt.name!==name){ pose.set(f,{name,ab:H.d.t}); } else seit=H.d.t-alt.ab;
  if(name==="walk"){ art="walk-east"; bild=Math.floor(H.d.t*14); }
  else if(name==="angriff"){ art="angriff-east"; bild=Math.floor(seit*14); }
  else if(name==="treffer"){ art="treffer-east"; bild=Math.floor(seit*10); }
  else if(name==="tod"){ art="tod-east"; bild=Math.floor(seit*16); }
  else if(name==="arbeit"){ art="angriff-east"; bild=Math.floor(H.d.t*7); }
  const im=IM[f.bild+"/"+art], n=Math.max(1,Math.round(im.width/im.height));
  const haelt=name==="tod"||name==="treffer"||(name==="angriff"&&P&&P.zittern===0);
  const i=P&&P.prog!=null?Math.min(n-1,Math.floor(P.prog*n)):haelt?Math.min(n-1,bild):bild%n;
  return {im, i, zittern:P?P.zittern:0, fuss:FUSS[f.bild+"/"+art], vor:P&&P.vor||0, zu:P?P.zu:null};
}
function schiriZeichnen(R,z){
  const art=R.pose==="walk"?"walk-east":R.pose==="karte"||R.pose==="pfiff"?"pfiff-east":R.pose==="wegschauen"?"north":"east";
  const im=IM["__schiri/"+art], h=im.height, n=Math.max(1,Math.round(im.width/h));
  const i=art==="pfiff-east"?Math.min(n-1,Math.floor(R.prog*(n-1)+0.5)):art==="walk-east"?Math.floor(H.d.t*14)%n:0;
  const p=schirmRoh(R.x,R.y), s=FS*z, links=R.blick&&(R.blick.x-R.blick.y)<(R.x-R.y);
  g.fillStyle="rgba(0,0,0,.4)"; g.strokeStyle="#e9e9e9"; g.lineWidth=2.5*z; g.beginPath(); g.ellipse(p.x,p.y,26*z,11*z,0,0,7); g.fill(); g.stroke();
  g.save(); g.translate(p.x,p.y); if(links&&art!=="north")g.scale(-1,1); g.imageSmoothingEnabled=false;
  g.drawImage(im,i*h,0,h,h,-h*s/2,-FUSS["__schiri/"+art]*s,h*s,h*s); g.restore();
}
function boden(){
  g.setTransform(1,0,0,1,0,0); g.fillStyle="#07080d"; g.fillRect(0,0,1920,1080);
  for(let x=0;x<HOF.breite;x++)for(let y=0;y<HOF.tiefe;y++){
    const e=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(([a,b])=>schirmRoh(a,b));
    g.beginPath(); e.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y)); g.closePath();
    g.fillStyle=(x+y)%2?"#3b3040":"#41354a"; g.fill(); g.strokeStyle="rgba(0,0,0,.25)"; g.lineWidth=1; g.stroke();
  }
}
function zeichne(){
  const m=K.dsKamera(H.d); let zx=960, zy=540, z=1;
  if(m){ const p=iso(m.x,m.y); zx=960+(p.x-960)*m.mix; zy=540+(p.y-40-540)*m.mix; z=1+(m.zoom-1)*m.mix; }
  kam={x:zx,y:zy,zoom:z};
  boden();
  const dinge=[];
  for(const f of H.kader){
    dinge.push({tiefe:f.post.x+f.post.y-0.3, z(){
      const p=schirmRoh(f.post.x+(f.seite==="gold"?0.75:-0.75)*0.6, f.post.y-(f.seite==="gold"?0.75:-0.75)*0.6), s=z;
      g.fillStyle="rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(p.x,p.y,18*s,7*s,0,0,7); g.fill();
      g.fillStyle="#6b4a2f"; g.fillRect(p.x-7*s,p.y-62*s,14*s,62*s); g.fillStyle="#8a6440"; g.fillRect(p.x-11*s,p.y-68*s,22*s,9*s);
      g.fillStyle="#0c0e15"; g.fillRect(p.x-26*s,p.y+8*s,52*s,7*s); g.fillStyle=FARBE[f.seite]; g.fillRect(p.x-25*s,p.y+9*s,50*s*f.werk,5*s);
    }});
    dinge.push({tiefe:f.x+f.y, z(){
      const B=figurBild(f), h=B.im.height, s=FS*z, zit=B.zittern?Math.sin(H.d.t*45+f.x*7)*2.5*B.zittern:0;
      // Ausfallschritt und Zurueckweichen sind nur Bild: ein Versatz Richtung Gegner.
      let vx=0, vy=0; if(B.vor&&B.zu){ const dx=B.zu.x-f.x, dy=B.zu.y-f.y, l=Math.hypot(dx,dy)||1; vx=dx/l*B.vor; vy=dy/l*B.vor; }
      const p=schirmRoh(f.x+vx,f.y+vy);
      g.fillStyle="rgba(0,0,0,.4)"; g.strokeStyle=FARBE[f.seite]; g.lineWidth=2.5*z; g.beginPath(); g.ellipse(p.x,p.y,26*z,11*z,0,0,7); g.fill(); g.stroke();
      g.save(); g.translate(p.x+zit,p.y); if(f.blick<0)g.scale(-1,1); g.imageSmoothingEnabled=false;
      g.drawImage(B.im,B.i*h,0,h,h,-h*s/2,-B.fuss*s,h*s,h*s); g.restore();
    }});
  }
  const R=K.dsSchiri(H.d);
  if(R)dinge.push({tiefe:R.x+R.y, z(){ schiriZeichnen(R,z); }});
  dinge.sort((a,b)=>a.tiefe-b.tiefe).forEach(o=>o.z());
  for(const f of H.kader){
    const p=schirmRoh(f.x,f.y), name=f.name+" · "+TYP[K.dsTyp(H.d,f)];
    g.font="700 19px 'Barlow Condensed'"; const w=g.measureText(name).width+16;
    g.fillStyle="rgba(9,11,18,.9)"; g.beginPath(); g.roundRect(p.x-w/2,p.y+14*z,w,25,6); g.fill(); g.strokeStyle=FARBE[f.seite]; g.lineWidth=1.5; g.stroke();
    g.fillStyle="#fff"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(name,p.x,p.y+14*z+13);
  }
  if(R){ const p=schirmRoh(R.x,R.y); g.font="700 17px 'Barlow Condensed'"; g.textAlign="center"; g.textBaseline="middle"; g.fillStyle="rgba(9,11,18,.9)"; g.beginPath(); g.roundRect(p.x-30,p.y+14*z,60,22,6); g.fill(); g.fillStyle="#fff"; g.fillText("Schiri",p.x,p.y+14*z+12); }
  K.dsZeichne(g,H.d,{w:1920,h:1080,oben:22,karten:{gelb:IM["karte/gelb"],rot:IM["karte/rot"]},farbe:(u)=>FARBE[u.seite],schirm:(u)=>{ const p=schirmRoh(u.x,u.y); return {x:p.x,y:p.y,h:135*z}; }});
  // Kopf und Untertitel der Uebungsszene
  g.textAlign="left"; g.textBaseline="middle";
  g.fillStyle="rgba(9,11,18,.92)"; g.beginPath(); g.roundRect(28,28,430,120,12); g.fill();
  g.fillStyle="#e9dfc8"; g.font="24px RaniraSeason"; g.fillText("Übungshof (Testszene)",48,56);
  g.font="700 22px 'Barlow Condensed'"; g.fillStyle="#bfc4d6"; g.fillText("Geschaffte Arbeit: wer streitet oder wegläuft, arbeitet nicht",48,88,400);
  g.font="34px RaniraSeason"; g.fillStyle=FARBE.gold; g.fillText("Gold "+H.punkte.gold,48,124); g.fillStyle=FARBE.tuerkis; g.fillText("Türkis "+H.punkte.tuerkis,230,124);
  const zeilen=zuletzt.slice(-2);
  zeilen.forEach((e,i)=>{ const y=1016-(zeilen.length-1-i)*46; g.font="700 30px 'Barlow Condensed'"; const w=g.measureText(e.text).width+44;
    g.fillStyle="rgba(9,11,18,"+(i===zeilen.length-1?0.93:0.6)+")"; g.beginPath(); g.roundRect(960-w/2,y-20,w,40,10); g.fill();
    g.fillStyle=e.gross?"#ffd34d":"#fff"; g.textAlign="center"; g.fillText(e.text,960,y); });
}
let gesehen=0;
window.weiter=(n)=>{ for(let i=0;i<n;i++)H.schritt(1/30); for(;gesehen<H.rufe.length;gesehen++)zuletzt.push(H.rufe[gesehen]); zuletzt=zuletzt.filter(e=>H.d.t-e.t<4.5); zeichne(); return document.getElementById("c").toDataURL("image/jpeg",0.9); };
window.bereit=(async()=>{
  await Promise.all(Object.entries(BILDER).map(([k,src])=>new Promise((ok,nein)=>{ const im=new Image(); im.onload=()=>{IM[k]=im; FUSS[k]=fussVon(im); ok();}; im.onerror=nein; im.src=src; })));
  await Promise.all([document.fonts.load("24px RaniraSeason"),document.fonts.load("700 20px 'Barlow Condensed'")]);
  const BLUTIG=new Set(${JSON.stringify(blutig)});
  H=bauHof(K,${saat},{blutig:(u)=>BLUTIG.has(u.bild)}); zeichne(); return true; })();
</script>`;

const tmp = mkdtempSync(path.join(os.tmpdir(), "dirty-sport-"));
const seite = path.join(tmp, "uebung.html");
writeFileSync(seite, html);
const browser = await chromium.launch(existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {});
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const fehler = [];
  page.on("pageerror", (e) => fehler.push(e.message));
  await page.goto(`file://${seite}`);
  await page.evaluate(() => window.bereit);
  for (let i = 0; i < sekunden * 30; i++) {
    const url = await page.evaluate(() => window.weiter(1));
    writeFileSync(path.join(tmp, `b${String(i).padStart(5, "0")}.jpg`), Buffer.from(url.split(",")[1], "base64"));
  }
  if (fehler.length) throw new Error(fehler.join("\n"));
  mkdirSync(ziel, { recursive: true });
  const film = path.join(ziel, "uebungsszene.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "30", "-i", path.join(tmp, "b%05d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "21", "-movflags", "+faststart", film]);
  console.log(film);
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
