'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');
const Ruins=require('../prototypes/ruines/ruins.js');
const folder=path.join(__dirname,'../prototypes/galerie-peinte');
const read=name=>fs.readFileSync(path.join(folder,name),'utf8');

function canvasHarness(){
 const seen=[];
 class Image {
  complete=false; naturalWidth=0;
  addEventListener(_type,fn){this.loaded=fn;}
  set src(src){this.path=src; this.complete=true;this.naturalWidth=512;}
 }
 const canvas=(w=0,h=0)=>{
  const element={width:w,height:h,getContext(){return c}};
  const c=new Proxy({canvas:element},{get(obj,k){if(k in obj)return obj[k];
   if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}});
   return (...args)=>{if(['drawImage','scale','setTransform'].includes(k))seen.push([k,...args]);};
  }});
  return element;
 };
 const window={};
 const box={Ruins,window,Image,document:{createElement:()=>canvas()}};
 vm.createContext(box);
 vm.runInContext(read('galerie.js'),box);
 box.GalleryPaint=window.GalleryPaint;
 vm.runInContext(read('art.js'),box);
 return {window,seen,canvas};
}

test('La Galerie peinte réutilise la simulation, la caméra et les entrées de la maquette',()=>{
 const html=read('index.html');
 const scripts=Array.from(html.matchAll(/<script defer src="([^"]+)"><\/script>/g),w=>w[1]);
 assert.deepEqual(scripts,['../ruines/ruins.js','galerie.js?v=ivoire-2','art.js?v=ivoire-2','../ruines/play.js?v=joystick-ios-1']);
 for(const src of [...scripts, ...Array.from(html.matchAll(/<(?:img|link) [^>]*(?:src|href)="([^"]+)"/g),w=>w[1])]){
  assert.ok(fs.existsSync(path.resolve(folder,src.split('?',1)[0])),src);
 }
 assert.equal(fs.existsSync(path.join(folder,'ruins.js')),false);
 assert.equal(fs.existsSync(path.join(folder,'sw.js')),false);
 assert.doesNotMatch(html+read('galerie.js')+read('art.js'),/localStorage|sessionStorage|indexedDB|serviceWorker/);
});

test('Le décor peint reprend exactement les quatre piliers de la carte, aucun autre',()=>{
 const {window}=canvasHarness();
 const box=Ruins.rooms.find(r=>r.id==='mosa').box;
 assert.ok(box);
 const real=new Set(Ruins.pillars.map(([x,y])=>x+','+y));
 let count=0;
 for(let y=0;y<Ruins.H;y++)for(let x=0;x<Ruins.W;x++){
  const hits=window.GalleryPaint.isPillar((x+.5)*Ruins.T,(y+.65)*Ruins.T);
  const expected=x>=box[0]&&x<=box[2]&&y>=box[1]&&y<=box[3]&&real.has(x+','+y);
  assert.equal(hits,expected);
  if(hits){count++;assert.equal(Ruins.solid(x,y),true);}
 }
 assert.equal(count,4);
});

test('Les calques à 3× ne déplacent ni le héros ni les collisions et gardent le cadrage',()=>{
 const {window,seen,canvas}=canvasHarness();
 const html=read('index.html');
 assert.match(html,/width="1152" height="648" id="world"/);
 const s=Ruins.make();Object.assign(s.player,{x:349,y:319});s.enemy.active=true;
 const before=JSON.stringify(s),cam=Ruins.camera(s.player.x,s.player.y);
 window.RuinsArt.render(canvas(1152,648).getContext('2d'),s,true);
 assert.equal(JSON.stringify(s),before);
 assert.ok(seen.some(a=>a[0]==='scale'&&a[1]===3&&a[2]===3));
 assert.ok(seen.some(a=>a[0]==='drawImage'&&a[2]===cam.x*2&&a[3]===cam.y*2&&a[4]===Ruins.VW*2&&a[5]===Ruins.VH*2));
});

test('Les pictos n’ajoutent aucun bouton et les boutons de combat gardent leurs noms',()=>{
 const before=fs.readFileSync(path.join(folder,'../ruines/index.html'),'utf8'),after=read('index.html');
 const ids=html=>Array.from(html.matchAll(/<button id="([^"]+)"/g),m=>m[1]);
 assert.deepEqual(ids(before),ids(after));
 for (const id of ['attack','dodge','openMap'])assert.match(after,new RegExp('<button id="'+id+'"[^>]*>[^\n]*<svg class="sigil" aria-hidden="true"'));
 assert.match(after,/aria-label="Esquive"/);
 assert.match(after,/>Attaque<\/button>/);
});

test('Les pictos principaux dépassent 3:1 même sur un fond de scène blanc',()=>{
 const rgb=h=>[0,2,4,6].slice(0,h.length/2).map(i=>parseInt(h.slice(i,i+2),16)/255);
 const onWhite=(h)=>{const [r,g,b,a]=rgb(h);return [r,g,b].map(n=>n*a+1-a);};
 const Y=a=>a.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 const actual=read('ivoire.css');
 for(const [icon,back] of [['c1dfd2','16272bee'],['f5e7c8','463c2eea'],['a7d6a8','16272bee'],['c3c4b8','242d2deb']]){
  assert.ok(actual.includes('#'+icon)&&actual.includes('#'+back));
  assert.ok((Y(rgb(icon))+.05)/(Y(onWhite(back))+.05)>3);
 }
});

test('Le même calque peint suit la caméra dans les cinq zones des Ruines',()=>{
 const {window,seen,canvas}=canvasHarness();
 for(const pt of Object.values(Ruins.checkpoints)){
  const s=Ruins.make();[s.player.x,s.player.y]=pt.map(x=>x*Ruins.T);
  const cam=Ruins.camera(s.player.x,s.player.y),before=JSON.stringify(s);
  seen.length=0;window.RuinsArt.render(canvas(1152,648).getContext('2d'),s,true);
  const cut=seen.find(a=>a[0]==='drawImage'&&a[1].width===Ruins.W*Ruins.T*2);
  assert.deepEqual(cut.slice(2),[cam.x*2,cam.y*2,768,432,0,0,384,216]);
  assert.equal(JSON.stringify(s),before);
 }
});
