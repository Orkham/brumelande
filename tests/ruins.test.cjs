const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const R=require('../prototypes/ruines/ruins.js');
const center=(x,y)=>[(x+.5)*R.T,(y+.5)*R.T];
const dt=1/60;
function go(s,x,y,tolerance=2){
 for(let f=0;f<1200;f++){
  const dx=x-s.player.x,dy=y-s.player.y,d=Math.hypot(dx,dy);
  if(d<tolerance)return;
  R.tick(s,{x:dx/Math.max(3,d),y:dy/Math.max(3,d)},dt);
 }
 assert.fail('Cible non atteinte : '+[x,y]+' ; position : '+[s.player.x,s.player.y]+' ; PV : '+s.player.hp);
}
function tick(s,n,options={}){for(let i=0;i<n;i++)R.tick(s,options,dt);}
function firstHall(s){go(s,...center(18,20));go(s,...center(21,19));}
function fight(s){go(s,...center(36,19));go(s,...center(39,19));tick(s,270);}
test('Le parcours dépasse le cadre 384 × 216 et la caméra est bornée',()=>{
 assert.ok(R.W*R.T>R.VW*2);assert.ok(R.H*R.T>R.VH*2);
 assert.deepEqual(R.camera(0,0),{x:0,y:0});
 assert.deepEqual(R.camera(1e6,1e6),{x:R.W*R.T-R.VW,y:R.H*R.T-R.VH});
 assert.ok(R.camera(21*16,9*16).y<R.camera(21*16,22*16).y);
});
test('Le Seuil et la Galerie communiquent dans les deux sens sans commande spéciale',()=>{
 const s=R.make();firstHall(s);assert.equal(s.seen.mosa,true);
 go(s,...center(12,20));go(s,...center(7,20));assert.equal(R.roomAt(s.player.x,s.player.y).id,'seuil');
 assert.equal(s.attacks,0);
});
test('Le détour de la Citerne rejoint la Sentinelle par le nord',()=>{
 const s=R.make();firstHall(s);go(s,...center(21,6));go(s,...center(40,6));go(s,...center(40,16));
 assert.equal(s.visitedCistern,true);assert.equal(s.seen.sentinelle,true);
});
test('La boucle est entièrement facultative et le Belvédère accessible sur le trajet direct',()=>{
 const s=R.make();firstHall(s);go(s,...center(30,19));fight(s);
 assert.equal(s.cleared,true);assert.equal(s.visitedCistern,false);
 go(s,...center(45,19));go(s,...center(54,19));
 assert.equal(s.finished,true);assert.ok(s.player.hp>0);
 go(s,...center(45,19));assert.equal(R.roomAt(s.player.x,s.player.y).id,'sentinelle');
});
test('Murs, piliers, bassin et grille ont des collisions',()=>{
 const s=R.make();tick(s,120,{x:-1});assert.equal(R.roomAt(s.player.x,s.player.y).id,'seuil');
 for(const [x,y] of [[16,16],[29,10],[47,20],[10,15]])assert.equal(R.canStand(...center(x,y)),false);
 assert.equal(R.canStand(...center(47,20),true),true);
 assert.equal(R.canStand(...center(47,17),true),false);
});
test('La roulade ne permet pas de franchir la grille fermée',()=>{
 const s=R.make();Object.assign(s.player,{x:46.5*16,y:20*16,facing:0});
 s.enemy.hp=0;tick(s,35,{x:1,dodge:true});
 assert.ok(s.player.x<=47*16-4);assert.equal(s.finished,false);
});
test('Attaque auto : portée, pleine charge, pas d’attaque murale',()=>{
 const s=R.make();s.enemy.active=true;
 Object.assign(s.player,{x:s.enemy.x-45,y:s.enemy.y});R.tick(s,{},dt);assert.equal(s.attacks,0);
 s.player.x=s.enemy.x-24;s.charge=85;R.tick(s,{},dt);assert.equal(s.attacks,0);
 s.charge=100;R.tick(s,{},dt);assert.equal(s.attacks,1);assert.equal(s.enemy.hp,16);assert.equal(s.charge,0);
 let a=R.make();a.enemy.hp=24;a.enemy.active=true;
 Object.assign(a.player,{x:46.55*16,y:20*16});Object.assign(a.enemy,{x:48.2*16,y:20*16});
 R.tick(a,{},dt);assert.equal(a.enemy.hp,24);assert.equal(a.attacks,0);
});
test('Maintenir le bouton réserve le coup chargé, qui peut dépasser la portée auto',()=>{
 const s=R.make();s.enemy.active=true;Object.assign(s.player,{x:s.enemy.x-34,y:s.enemy.y});
 R.tick(s,{hold:true},dt);assert.equal(s.attacks,0);
 R.tick(s,{attack:true,held:.7},dt);assert.equal(s.player.heavy,true);assert.equal(s.enemy.hp,9);
});
test('L’esquive protège contre l’attaque annoncée, la récupération interdit le spam',()=>{
 let a=R.make(),b=R.make();
 for(const s of [a,b]){s.charge=0;s.enemy.active=true;s.enemy.tell=.01;Object.assign(s.player,{x:s.enemy.x-20,y:s.enemy.y});}
 R.tick(a,{},dt);R.tick(b,{dodge:true},dt);
 assert.equal(a.player.hp,24);assert.equal(b.player.hp,30);assert.ok(b.player.cool>.58);
 const c=b.player.cool;R.tick(b,{dodge:true},dt);assert.ok(b.player.cool<c);
});
test('Recommencer remet exclusivement la maquette à zéro',()=>{
 const s=R.make();firstHall(s);go(s,...center(30,19));fight(s);
 const reset=R.make();assert.equal(reset.cleared,false);assert.equal(reset.player.hp,30);
 assert.equal(reset.charge,100);assert.deepEqual(reset.seen,{seuil:true});
});
test('Le prototype est statique, sans service worker, stockage ni requête tierce',()=>{
 const d=path.join(__dirname,'../prototypes/ruines');
 for(const file of ['index.html','ruins.js','art.js','play.js','style.css']){
  const src=fs.readFileSync(path.join(d,file),'utf8');
  assert.doesNotMatch(src,/\b(localStorage|sessionStorage|indexedDB|serviceWorker|XMLHttpRequest)\b|\bfetch\s*\(/);
  if(file==='index.html'){for(const item of src.matchAll(/\b(?:src|href)="([^"]+)"/g))assert.ok(fs.existsSync(path.join(d,item[1].split('?',1)[0])));}
 }
});
