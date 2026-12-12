'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');
const Ruins=require('../prototypes/ruines/ruins.js');
const root=path.join(__dirname,'../prototypes/ruines');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');

function start({rejectCapture=false}={}){
 const handlers=new Map(),documentHandlers=new Map(),elements=new Map(),media=[],frames=[],inputs=[];
 const element=id=>{
  if(elements.has(id))return elements.get(id);
  const el={style:new Map(),events:new Map(),captured:new Set(),dataset:{},classList:{toggle(){}},hidden:id==='result',open:false,
   addEventListener(name,fn){this.events.set(name,fn);},getContext(){return {};},focus(){},blur(){},
   showModal(){this.open=true;},close(){this.open=false;this.events.get('close')?.();},
   getBoundingClientRect(){return {left:0,top:0};},
   setPointerCapture(id){if(rejectCapture)throw new Error('Already interrupted');this.captured.add(id);},
   hasPointerCapture(id){return this.captured.has(id);},releasePointerCapture(id){this.captured.delete(id);}
  };
  el.style.setProperty=(k,v)=>el.style.set(k,v);
  el.style.removeProperty=k=>el.style.delete(k);
  elements.set(id,el);return el;
 };
 const document={hidden:false,getElementById:element,addEventListener:(name,fn)=>documentHandlers.set(name,fn)};
 const window={addEventListener:(name,fn)=>handlers.set(name,fn)};
 vm.runInNewContext(read('play.js'),{document,window,HTMLButtonElement:class{},
  Ruins:{...Ruins,tick:(s,a,d)=>{inputs.push(a);return Ruins.tick(s,a,d);}},RuinsArt:{render(){}},
  matchMedia:()=>{const m={matches:false,addEventListener:(name,fn)=>{m[name]=fn;}};media.push(m);return m;},
  requestAnimationFrame:fn=>frames.push(fn)
 });
 const event=(id,x=36,y=80)=>({pointerId:id,clientX:x,clientY:y,pointerType:'touch',button:0,preventDefault(){}});
 element('start').onclick();
 let clock=100;
 const frame=()=>{frames.shift()(clock);clock+=21;return inputs.at(-1);};
 frame();
 return {element,handlers,documentHandlers,document,media,inputs,frame,event};
}

test('Anti-sélection iOS limitée à la surface de jeu, les textes du plan restent sélectionnables',()=>{
 const css=read('style.css');
 assert.match(css,/#world,#hud,#hint,#touch\{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none\}/);
 assert.doesNotMatch(css,/dialog[^{}]*\{[^}]*user-select:none/);
 const {element}=start(),stage=element('stage');
 for(const name of ['selectstart','dragstart','contextmenu']){
  let prevented=false;
  const e=inside=>({target:{closest:()=>inside?{}:null},cancelable:true,preventDefault:()=>{prevented=true;}});
  stage.events.get(name)(e(false));assert.equal(prevented,false);
  stage.events.get(name)(e(true));assert.equal(prevented,true);
  prevented=false;element('openMap').onclick();
  stage.events.get(name)(e(true));assert.equal(prevented,false);
  element('closeMap').onclick();
 }
});

test('Le joystick suit le doigt hors de sa zone même sans capture et reprend après annulation',()=>{
 const {element,handlers,frame,event}=start({rejectCapture:true});
 const joy=element('joy');
 joy.onpointerdown(event(1));handlers.get('pointermove')(event(1,140,80));
 assert.ok(frame().x>.95);
 handlers.get('pointercancel')(event(1));assert.equal(frame().x,0);assert.equal(joy.style.size,0);
 joy.onpointerdown(event(3));handlers.get('pointermove')(event(3,-40,80));
 assert.ok(frame().x<-.95);
 handlers.get('pointerup')(event(3));assert.equal(frame().x,0);
});

test('La perte de capture, la mise en arrière-plan et la rotation ramènent le joystick au neutre',()=>{
 const h=start(),{element,handlers,documentHandlers,document,media,frame,event}=h;
 const joy=element('joy');
 const drive=id=>{joy.onpointerdown(event(id));handlers.get('pointermove')(event(id,140,80));assert.ok(frame().x>.95);};
 drive(1);joy.onlostpointercapture(event(1));assert.equal(frame().x,0);
 drive(2);handlers.get('blur')();assert.equal(frame().x,0);
 drive(3);handlers.get('pagehide')();assert.equal(frame().x,0);
 drive(4);document.hidden=true;documentHandlers.get('visibilitychange')();document.hidden=false;assert.equal(frame().x,0);
 drive(5);media[1].matches=true;media[1].change();media[1].matches=false;assert.equal(frame().x,0);
 drive(6);assert.ok(joy.captured.has(6));
});

test('Annuler le doigt du joystick n’annule pas le coup préparé par l’autre doigt',()=>{
 const {element,handlers,frame,event}=start(),joy=element('joy'),attack=element('attack');
 joy.onpointerdown(event(9));handlers.get('pointermove')(event(9,150,80));
 attack.onpointerdown(event(10));
 assert.equal(frame().hold,true);
 handlers.get('pointercancel')(event(9));
 let a=frame();assert.equal(a.x,0);assert.equal(a.hold,true);assert.equal(a.attack,false);
 handlers.get('pointerup')(event(10));
 a=frame();assert.equal(a.hold,false);assert.equal(a.attack,true);
 a=frame();assert.equal(a.attack,false);
});

test('Une attaque annulée par le système ne lance aucun coup fantôme',()=>{
 const {element,handlers,frame,event}=start(),attack=element('attack');
 attack.onpointerdown(event(1));assert.equal(frame().hold,true);
 handlers.get('pointercancel')(event(1));
 let a=frame();assert.equal(a.hold,false);assert.equal(a.attack,false);
 handlers.get('pointerup')(event(1));
 a=frame();assert.equal(a.hold,false);assert.equal(a.attack,false);
});
