'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i)?.[1];

function boot(storage = new Map(), SpriteImage, motionMedia, startInVillage = false, search = '') {
  const drawCalls=[];
  assert.ok(script, 'Le jeu doit contenir son script principal');
  const elements = new Map();
  let activeElement;
  function makeNode(id) {
    return {
      id, style: {setProperty() {}}, children: [], attrs: {}, clientWidth: 100, scrollTop:0,
      set textContent(value) { this._text=value;this.children.length=0; },
      get textContent() {return (this._text||'')+this.children.map(n=>n.textContent).join('');},
      appendChild(child) {this.children.push(child);return child;},
      setAttribute(k,v) {this.attrs[k]=v;},
      focus() {activeElement=this;},
      setPointerCapture() {}, hasPointerCapture() { return true; },
      getBoundingClientRect() { return { left:0, top:0, width:100, height:100 }; },
      getContext() { return graphics; }
    };
  }
  function element(id) {
    if(!elements.has(id))elements.set(id,makeNode(id));
    return elements.get(id);
  }
  const mockGradient=()=>({addColorStop(){}});
  const graphics = new Proxy({drawImage: (...args)=>drawCalls.push(args),
    createRadialGradient:mockGradient,createLinearGradient:mockGradient}, {
    get(target, key) {
      if (key in target) return target[key];
      return () => {};
    },
    set(target, key, val) { target[key] = val; return true; }
  });
  const doc = {
  hidden: false,
  body: {classList: new class {
   values=new Set();
   contains(key){return this.values.has(key);}
   remove(key){this.values.delete(key);}
   toggle(key,next=!this.values.has(key)){if(next)this.values.add(key);else this.values.delete(key);return next;}
  }},
  createElement: tag => makeNode(tag),
    get activeElement() {return activeElement;},
    getElementById: element,
    addEventListener() {},
    documentElement: { requestFullscreen: async () => {} }
  };
  const ctx = vm.createContext({
    document: doc,
    location: {search}, URLSearchParams,
    Image: SpriteImage,
    matchMedia: motionMedia,
    localStorage: {getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    innerHeight: 360, innerWidth: 640,
    performance: { now: () => 0 },
    requestAnimationFrame() {},
    Math, console, alert() {}
  });
  vm.runInContext(script, ctx, { filename: 'index.html', timeout: 2000 });
  if(!startInVillage)vm.runInContext('enterArena()',ctx);
  const run = (expression) => vm.runInContext(expression, ctx, { timeout: 2000 });
  return { run, element, ctx, drawCalls, worldDraws:()=>drawCalls.filter(a=>!(a.length===9&&a[3]===34&&a[4]===26)) };
}

test('La page est une application HTML autonome', () => {
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /<canvas id="c"/);
  for (const id of ['joy','knob','attack','dodge','swap','pause','full','restart','portrait']) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.doesNotMatch(html, /<script[^>]+src=/i, 'Le prototype ne doit pas nécessiter de JS distant');
});

test('Le jeu démarre, se met à jour et se dessine sans erreur JavaScript', () => {
  const { run } = boot();
  assert.equal(run('p.hp'), 100);
  assert.equal(run('wave'), 1);
  assert.equal(run('es.length'), 2);
  assert.doesNotThrow(() => run('update(0.016); draw()'));
});

test('Épée et hache ont des dégâts et des délais de recharge distincts', () => {
  const { run } = boot();
  assert.equal(run('ws[0].d'), 20);
  assert.equal(run('ws[1].d'), 36);
  assert.ok(run('ws[0].t < ws[1].t'));
});

test('Une attaque avec la jauge pleine inflige les dégâts de l’épée', () => {
  const { run } = boot();
  run('p.x=320;p.y=230;p.a=0;es=[{x:350,y:230,hp:100,max:100,wind:0,cd:5,k:0}];charge=100;hold=0;attack()');
  assert.equal(run('es[0].hp'), 80);
  assert.equal(run('charge'), 0);
});

test('Une attaque prématurée est moins puissante', () => {
  const { run } = boot();
  run('p.x=320;p.y=230;p.a=0;es=[{x:350,y:230,hp:100,max:100,wind:0,cd:5,k:0}];charge=25;hold=0;attack()');
  assert.ok(run('es[0].hp > 80'));
});

test('Une attaque chargée inflige davantage de dégâts', () => {
  const { run } = boot();
  run('p.x=320;p.y=230;p.a=0;es=[{x:350,y:230,hp:100,max:100,wind:0,cd:5,k:0}];charge=100;hold=0.8;attack()');
  assert.equal(run('es[0].hp'), 64);
});

test('La puissance se recharge avec le temps', () => {
  const { run } = boot();
  run('charge=0;es=[];update(0.5)');
  assert.equal(run('charge'), 50);
  run('update(2)');
  assert.equal(run('charge'), 100);
});

test('Éliminer les ennemis fait progresser la vague puis permet de gagner', () => {
  const { run } = boot();
  for (let n=1;n<=3;n++) {
    run('p.x=320;p.y=230;p.a=0;es=[{x:350,y:230,hp:1,max:1,wind:0,cd:5,k:0}];charge=100;slash=0;hold=0;attack()');
    assert.equal(run('wave'), Math.min(n+1, 3));
  }
  assert.equal(run('ended'), 'Victoire !');
});

test('La défaite retourne au village sans supprimer la partie', () => {
  const { run } = boot();
  run('p.hp=0;update(0.016)');
  assert.match(run('ended'), /Retour au village/);
  run('reset()');
  assert.equal(run('p.hp'), 100);
  assert.equal(run('ended'), '');
});

test('Le jeu se fige pendant une pause', () => {
  const { run } = boot();
  run('paused=true;charge=0;update(1)');
  assert.equal(run('charge'), 0);
});

test('Les commandes principales sont connectées', () => {
  const { run, element } = boot();
  element('swap').onclick();
  assert.equal(run('weapon'), 1);
  element('dodge').onpointerdown();
  assert.ok(run('roll > 0'));
  element('restart').onclick();
  assert.equal(run('p.hp'), 100);
});


test('Le générateur crée entre 7 et 9 salles avec un boss final', () => {
  const { run } = boot();
  const data = JSON.parse(run('JSON.stringify(dungeonGenerator(12345))'));
  assert.ok(data.length>=7&&data.length<=9);
  assert.equal(data[0].type,'entrance');
  assert.equal(data.at(-1).type,'boss');
  assert.equal(data.filter(r=>r.type==='treasure').length,1);
});

test('Le générateur est déterministe pour une même graine', () => {
  const { run } = boot();
  assert.equal(run('JSON.stringify(dungeonGenerator(19))'),run('JSON.stringify(dungeonGenerator(19))'));
});

test('500 graines produisent une carte connectée et orthogonale avec deux chemins distincts', () => {
  const { run } = boot();
  const uniqueMaps=new Set();
  for(let seed=1;seed<=500;seed++){
    const rooms=JSON.parse(run('JSON.stringify(dungeonGenerator('+(seed*7919)+'))'));
    assert.equal(new Set(rooms.map(r=>r.x+','+r.y)).size,rooms.length);
    uniqueMaps.add(JSON.stringify(rooms));
    const fork=rooms.find(r=>r.spur!==null);
    assert.ok(fork);
    assert.equal(rooms.filter(r=>r.links.length===3).length,1);
    for(const a of rooms)for(const id of a.links){
      const b=rooms[id];assert.ok(b.links.includes(a.id));
      assert.equal(Math.abs(a.x-b.x)+Math.abs(a.y-b.y),1);
    }
    const main=[];
    for(let id=0;id!==null;id=rooms[id].next){
      assert.ok(!main.includes(id)); main.push(id);
    }
    assert.equal(rooms[main.at(-1)].type,'boss');
    assert.ok(main.every(id=>!rooms[id].detour&&rooms[id].type!=='treasure'));
    const ambush=rooms[fork.spur],chest=rooms[ambush.next];
    assert.ok(ambush.detour&&ambush.enemies>=3);
    assert.ok(rooms.filter(r=>!r.detour&&r.type==='combat').every(r=>r.enemies<ambush.enemies));
    assert.equal(chest.type,'treasure');
    assert.equal(chest.links.length,1);
    assert.equal(main.length+2,rooms.length);
  }
  assert.ok(uniqueMaps.size>20);
});

test('Le donjon démarre à son entrée, vide et accessible', () => {
  const { run } = boot();
  run('enterDungeon(123)');
  assert.equal(run('dungeon.active'),true);
  assert.equal(run('dungeon.index'),0);
  assert.equal(run('dungeon.cleared'),true);
  assert.equal(run('es.length'),0);
});

test('Le raccourci des Ruines trouve deux côtés libres sans modifier le plan principal', () => {
  const {run}=boot();
  assert.ok(run(`(()=>{
    for(let i=1;i<=500;i++){
      const rooms=dungeonGenerator(i*7919,'ruins');
      for(const [a,b] of [[1,3],[3,1]]){
        const edge=ruinsShortcutGeometry(rooms[a],rooms);
        if(!edge||edge.id!==b||rooms[a].links.includes(b)||rooms[a].links.some(id=>{
          const regular=directionTo(rooms[a],rooms[id]);
          return regular.dx===edge.dx&&regular.dy===edge.dy;
        }))return false;
      }
      if(rooms[1].next!==2||rooms[2].next!==3||rooms.at(-1).type!=='boss')return false;
    }
    return true;
  })()`));
  run('enterRootCave(123);loadDungeonRoom(1)');
  assert.equal(run('dungeon.passages.some(d=>d.ruinsShortcut)'),false);
  run('enterWaterSanctuary(123);loadDungeonRoom(1)');
  assert.equal(run('dungeon.passages.some(d=>d.ruinsShortcut)'),false);
});

function placeNearShortcutLatch(game, distance=35, offset=0){
  return game.run(`(()=>{
    const edge=dungeon.passages.find(d=>d.ruinsShortcut);
    const latch=ruinsShortcutLatch(edge);
    p.x=latch.x-edge.dx*${distance}+edge.dy*${offset};
    p.y=latch.y-edge.dy*${distance}-edge.dx*${offset};
    return true;
  })()`);
}
function walkShortcut(game, sign=1, ms=.032, steps=1){
  const [dx,dy]=JSON.parse(game.run('JSON.stringify(dungeon.passages.filter(d=>d.ruinsShortcut).map(({dx,dy})=>[dx,dy])[0])'));
  const joy=game.element('joy');
  const ev={currentTarget:joy,pointerId:72,button:0,clientX:50,clientY:50,preventDefault(){}};
  joy.onpointerdown(ev);
  joy.onpointermove({...ev,clientX:50+dx*40*sign,clientY:50+dy*40*sign});
  game.run(`for(let i=0;i<${steps};i++)update(${ms}); void 0`);
  joy.onpointerup(ev);
}
function clearMosaic(game){
  game.run('enterDungeon(123);dungeonTravel(dungeonRoom().next);es=[];dungeonRoom().cleared=dungeon.cleared=true;secureDungeonCamp();refreshDungeonUI()');
}

test('Le loquet scellé des Ruines ne gêne pas le parcours normal à l’épée',()=>{
  const game=boot();
  clearMosaic(game);
  assert.match(game.element('passageHint').textContent,/Reviens avec la Lance du Scarabée/);
  assert.equal(game.run('dungeonTravel(3)'),false);
  placeNearShortcutLatch(game);
  walkShortcut(game,1,.032,25);
  assert.equal(game.run('dungeon.index'),1);
  assert.equal(game.run('dungeon.shortcutOpen'),false);
  assert.equal(game.run('dungeonTravel(2)'),true);
});

test('Le loquet s’ouvre en avançant au joystick, avec lance, portée et charge',()=>{
  const game=boot();
  game.run('claimScarabSpear()');
  clearMosaic(game);
  assert.match(game.element('passageHint').textContent,/Équipe la Lance/);
  placeNearShortcutLatch(game);
  walkShortcut(game);
  assert.equal(game.run('dungeon.shortcutOpen'),false,'posséder la lance ne suffit pas');
  game.run('equipItem(2)');
  placeNearShortcutLatch(game,95);
  walkShortcut(game);
  assert.equal(game.run('dungeon.shortcutOpen'),false,'trop éloigné');
  placeNearShortcutLatch(game,35,32);
  walkShortcut(game);
  assert.equal(game.run('dungeon.shortcutOpen'),false,'hors de l’axe');
  placeNearShortcutLatch(game);
  walkShortcut(game,-1);
  assert.equal(game.run('dungeon.shortcutOpen'),false,'il faut avancer vers le loquet');
  placeNearShortcutLatch(game);
  game.run('charge=50');
  walkShortcut(game);
  assert.equal(game.run('dungeon.shortcutOpen'),false,'la jauge doit être pleine');
  game.run('charge=100;dungeonRoom().cleared=dungeon.cleared=false');
  walkShortcut(game);
  assert.equal(game.run('dungeon.shortcutOpen'),false,'les sorties du combat restent bloquées');
  game.run('dungeonRoom().cleared=dungeon.cleared=true');
  walkShortcut(game);
  assert.equal(game.run('dungeon.shortcutOpen'),true);
  assert.match(game.element('passageHint').textContent,/Raccourci ouvert/);
});

test('Franchir le raccourci ne donne ni butin ni XP et la reprise conserve le chemin',()=>{
  const storage=new Map(),game=boot(storage);
  game.run('claimScarabSpear();equipItem(2)');
  clearMosaic(game);
  const old=game.run('walletGold+":"+experience+":"+dungeon.coins+":"+ws.length');
  placeNearShortcutLatch(game);walkShortcut(game);
  assert.equal(game.run('currentCamp().c.shortcutOpen'),true);
  game.run('equipItem(0)');
  walkShortcut(game,1,.032,25);
  assert.equal(game.run('dungeon.index'),3);
  assert.equal(game.run('dungeon.rooms[2].visited'),false);
  assert.equal(game.run('walletGold+":"+experience+":"+dungeon.coins+":"+ws.length'),old);
  assert.ok(game.run('!dungeon.cleared&&es.length>0&&currentCamp().c.index===1'));
  game.run('es=[];dungeonRoom().cleared=dungeon.cleared=true;secureDungeonCamp();refreshDungeonUI()');
  assert.equal(game.run('currentCamp().c.from'),1);
  const reopened=boot(storage,undefined,undefined,true);
  assert.equal(resumeViaMenu(reopened),true);
  assert.equal(reopened.run('dungeon.index'),3);
  assert.equal(reopened.run('dungeon.shortcutOpen'),true);
  assert.ok(reopened.run(`(()=>{
    const d=dungeon.passages.find(p=>p.ruinsShortcut);
    return p.x===320+d.dx*205&&p.y===(d.dy<0?107:d.dy>0?265:193);
  })()`));
  let oldCamp=JSON.parse(storage.get(reopened.run('campKey(activeSlot)')));
  delete oldCamp.shortcutOpen;
  reopened.ctx.invalidCamp=JSON.stringify(oldCamp);
  assert.equal(reopened.run('decodeCamp(invalidCamp)'),null,'aucun franchissement virtuel dans un ancien camp fermé');
  placeNearShortcutLatch(reopened);walkShortcut(reopened,1,.032,25);
  assert.ok(reopened.run('dungeon.index===1&&dungeon.cleared&&es.length===0'));
  assert.equal(reopened.run('walletGold+":"+experience+":"+dungeon.coins+":"+ws.length'),old);
  reopened.run('enterDungeon(123)');
  assert.equal(reopened.run('dungeon.shortcutOpen'),false);
});

test('Le raccourci ouvert appartient à une seule save et à une seule expédition',()=>{
  const storage=new Map(),game=boot(storage);
  game.run('claimScarabSpear();equipItem(2)');
  clearMosaic(game);placeNearShortcutLatch(game);walkShortcut(game);
  assert.equal(game.run('currentCamp().c.shortcutOpen'),true);
  const reopened=boot(storage,undefined,undefined,true);
  assert.ok(pickSlot(reopened,2));
  assert.equal(reopened.run('currentCamp()'),null);
  clearMosaic(reopened);
  assert.equal(reopened.run('dungeon.shortcutOpen'),false);
  assert.equal(reopened.run('dungeonTravel(3)'),false);
  reopened.run('enterVillage()');
  assert.ok(pickSlot(reopened,1));
  assert.equal(resumeViaMenu(reopened),true);
  assert.ok(reopened.run('dungeon.index===1&&dungeon.shortcutOpen'));
});

test('Le raccourci ne se débloque pas si la sauvegarde du camp échoue',()=>{
  const game=boot(),{run,ctx}=game;
  run('claimScarabSpear();equipItem(2)');
  clearMosaic(game);placeNearShortcutLatch(game);
  const write=ctx.localStorage.setItem;
  ctx.localStorage.setItem=()=>{throw Error('quota');};
  walkShortcut(game);
  assert.equal(run('dungeon.shortcutOpen'),false);
  assert.equal(run('charge'),100);
  assert.match(game.element('passageHint').textContent,/Sauvegarde indisponible/);
  ctx.localStorage.setItem=write;
  walkShortcut(game);
  assert.equal(run('dungeon.shortcutOpen'),true);
});

test('Une porte ne peut pas être franchie si des ennemis restent vivants', () => {
  const { run } = boot();
  run('enterDungeon(123);dungeonTravel(dungeonRoom().next)');
  assert.equal(run('dungeon.index'),1);
  assert.ok(run('es.length')>0);
  assert.equal(run('dungeonTravel(dungeonRoom().next)'),false);
  assert.equal(run('dungeonTravel(dungeonRoom().back)'),false);
  assert.equal(run('dungeon.index'),1);
});

test('Une salle de combat est terminée lorsque tous les ennemis sont éliminés', () => {
  const { run } = boot();
  run('enterDungeon(123);dungeonTravel(dungeonRoom().next);p.x=320;p.y=230;p.a=0;es=[{x:350,y:230,hp:1,max:1,wind:0,cd:5,k:0}];dungeon.cleared=false;charge=100;slash=0;attack()');
  assert.equal(run('es.length'),0);
  assert.equal(run('dungeon.cleared'),true);
  assert.equal(run('ended'),'');
  assert.equal(run('dungeonTravel(dungeonRoom().next)'),true);
  assert.equal(run('dungeon.index'),2);
});

test('Le coffre est ouvert une seule fois et rapporte de l’or', () => {
  const { run } = boot();
  run('enterDungeon(123);dungeon.index=dungeon.rooms.findIndex(r=>r.type==="treasure");loadDungeonRoom(dungeon.index)');
  assert.equal(run('dungeon.coins'),0);
  assert.equal(run('dungeonDoor()'),true);
  assert.ok(run('dungeon.coins')>0);
  const gold=run('dungeon.coins');
  assert.equal(run('dungeonDoor()'),false);
  assert.equal(run('dungeon.coins'),gold);
});

test('Le boss possède plus de points de vie qu’un ennemi classique', () => {
  const { run } = boot();
  run('enterDungeon(123);loadDungeonRoom(dungeon.rooms.length-1)');
  assert.equal(run('dungeonRoom().type'),'boss');
  assert.equal(run('es[0].k'),2);
  assert.equal(run('es[0].hp'),160);
});

test('La victoire contre le boss permet le retour au village', () => {
  const { run } = boot();
  run('enterDungeon(123);loadDungeonRoom(dungeon.rooms.length-1);es=[];dungeon.cleared=true;dungeonDoor()');
  assert.equal(run('dungeon.active'),false);
  assert.equal(run('dungeon.finished'),true);
  assert.match(run('dungeon.notice'),/Donjon terminé/);
});

test('La défaite dans le donjon renvoie au village sans pénalité', () => {
  const { run } = boot();
  run('enterDungeon(123);p.hp=0;update(0.016)');
  assert.equal(run('dungeon.active'),false);
  assert.equal(run('p.hp'),100);
  assert.match(run('dungeon.notice'),/sans pénalité/);
});

test('Le donjon et son HUD se dessinent sans erreur', () => {
  const { run } = boot();
  run('enterDungeon(456);dungeonTravel(dungeonRoom().next)');
  assert.doesNotThrow(()=>run('update(0.016);draw()'));
  run('loadDungeonRoom(dungeon.rooms.length-1)');
  assert.doesNotThrow(()=>run('draw()'));
});

function joyFixture(width=640) {
  const { run, element, ctx } = boot();
  ctx.innerWidth = width;
  element('joy').getBoundingClientRect = () => ({ left: 20, top: 245, width: 100, height: 100 });
  function fire(id, type, pointerId, clientX=170, clientY=280, button=0) {
    const currentTarget = element(id);
    currentTarget['onpointer'+type]({ currentTarget, pointerId, clientX, clientY, button });
  }
  return { run, element, fire };
}

test('Un toucher hors du cercle démarre le déplacement, depuis le centre visuel habituel', () => {
  const { run, element, fire } = joyFixture();
  let captured;
  element('c').setPointerCapture = id => { captured = id; };
  fire('c','down',1,149,295);
  assert.equal(captured,1);
  assert.equal(run('jx'),1);
  assert.equal(run('jy'),0);
  assert.equal(element('knob').style.transform,'translate(30px,0px)');
  fire('c','move',1,70,275);
  assert.ok(run('jy < 0'));
  fire('c','up',1);
  assert.equal(run('jx'),0);
  assert.equal(run('jy'),0);
});

test('Les touchers ordinaires hors de la zone proche ne prennent pas le joystick', () => {
  const { run, fire } = joyFixture();
  fire('c','down',1,157,295); // au-delà des 36 px à droite
  fire('c','down',2,75,208); // au-delà des 36 px au-dessus
  fire('c','down',3,570,295); // côté attaque
  fire('c','down',4,145,295,2); // clic droit
  assert.equal(run('joyPointer'),null);
  fire('c','down',5,75,218);
  assert.ok(run('jy < 0'));
});

test('Un second doigt peut utiliser les commandes sans reprendre le joystick', () => {
  const { run, element, fire } = joyFixture();
  fire('joy','down',1,101,295);
  fire('c','down',2,70,220);
  fire('c','move',2,70,225);
  fire('c','cancel',2);
  assert.equal(run('joyPointer'),1);
  assert.equal(run('jx'),1);
  fire('attack','down',3);
  assert.equal(run('held'),true);
  fire('attack','up',3);
  assert.equal(run('held'),false);
  assert.ok(run('slash > 0'));
  element('dodge').onpointerdown();
  assert.ok(run('roll > 0'));
  assert.equal(run('jx'),1);
  element('joy').onlostpointercapture({ pointerId: 1 });
  assert.equal(run('jx'),0);
  assert.equal(run('joyPointer'),null);
  fire('c','down',4,140,295);
  fire('c','cancel',4);
  assert.equal(run('joyPointer'),null);
});

test('Le butin possède quatre raretés et des statistiques valides',()=>{
 const {run}=boot();
 for(const roll of [0,.05,.2,.9])assert.equal(run('validLoot(generateLoot(false,()=>'+roll+'))'),true);
 assert.equal(run('generateLoot(true,()=>.9).rarity'),1);
 assert.equal(run('generateLoot(false,()=>0).rarity'),3);
});
test('Le coffre donne une seule arme',()=>{
 const {run}=boot();run('enterDungeon(123);loadDungeonRoom(dungeon.rooms.findIndex(r=>r.type==="treasure"));dungeonDoor()');
 assert.equal(run('ws.length'),3);run('dungeonDoor()');assert.equal(run('ws.length'),3);
});
test('Le boss garantit une arme rare ou supérieure',()=>{
 const {run}=boot();run('enterDungeon(123);loadDungeonRoom(dungeon.rooms.length-1);es=[];dungeon.cleared=true;dungeonDoor()');
 assert.equal(run('ws.length'),3);assert.ok(run('ws[2].rarity>=1'));run('dungeonDoor()');assert.equal(run('ws.length'),3);
});
test('Inventaire et équipement survivent au rechargement',()=>{
 const storage=new Map(),a=boot(storage);a.run('grantLoot(true);equipItem(2)');
 const b=boot(storage);assert.equal(b.run('ws.length'),3);assert.equal(b.run('weapon'),2);
 assert.equal(a.run('JSON.stringify(ws[2])'),b.run('JSON.stringify(ws[2])'));
});
test('Une arme équipée modifie les dégâts réels',()=>{
 const {run}=boot();run('grantLoot(true);equipItem(2);p.x=320;p.y=230;p.a=0;es=[{x:350,y:230,hp:100,max:100,wind:0,cd:5,k:0}];charge=100;attack()');
 assert.equal(run('es[0].hp'),100-run('ws[2].d'));
});
test('Impossible de changer d’arme pendant un combat de donjon',()=>{
 const {run}=boot();run('enterDungeon(123);dungeonTravel(dungeonRoom().next)');assert.equal(run('equipItem(1)'),false);assert.equal(run('openBag()'),false);
});
test('La mort conserve le butin',()=>{
 const {run}=boot();run('grantLoot(true);enterDungeon(123);p.hp=0;update(.016)');assert.equal(run('ws.length'),3);
});
test('Le sac suspend le jeu et restaure la pause précédente',()=>{
 const {run}=boot();run('openBag();charge=0;update(1)');assert.equal(run('charge'),0);run('closeBag()');assert.equal(run('paused'),false);
});
test('Une sauvegarde corrompue ne bloque pas le démarrage',()=>{
 const {run}=boot(new Map([['brumelande.inventory.v1','{'] ]));assert.equal(run('ws.length'),2);assert.equal(run('weapon'),0);
});

test('Le héros utilise huit orientations et symétrise seulement les trois vues gauche', () => {
  const {run}=boot();
  const states=JSON.parse(run('JSON.stringify(Array.from({length:8},(_,i)=>heroMotion(i*Math.PI/4,0,false,0,0,0)))'));
  assert.deepEqual(states.map(s=>s.col),[0,1,2,1,0,4,3,4]);
  assert.deepEqual(states.map(s=>s.flip),[false,false,false,true,true,true,false,false]);
  assert.equal(run('heroDirection(-Math.PI/2)'),6);
  assert.equal(run('heroDirection(-.05)'),0);
});

test('Le héros alterne ses deux pas sans perdre son orientation et revient au repos', () => {
  const {run}=boot();
  assert.equal(run('heroMotion(0, .1, true, 0, 0, 0).row'),1);
  assert.equal(run('heroMotion(0, .32, true, 0, 0, 0).row'),2);
  assert.equal(run('heroMotion(0, .32, false, 0, 0, 0).mode'),'idle');
  assert.equal(run('heroMotion(0, .32, false, 0, 0, 0).row'),0);
});

test('L’épée et la hache ont des poses distinctes et l’esquive garde la priorité visuelle', () => {
  const {run}=boot();
  assert.equal(run('heroMotion(0,0,false,0,.15,0).mode'),'sword');
  assert.equal(run('heroMotion(0,0,false,0,.15,1).mode'),'axe');
  assert.notEqual(run('heroMotion(0,0,false,0,.15,0).row'),run('heroMotion(0,0,false,0,.15,1).row'));
  assert.equal(run('heroMotion(0,0,true,.12,.15,1).mode'),'dodge');
  assert.equal(run('heroMotion(0,0,false,0,0,1).mode'),'idle');
});

test('La planche PNG est intégrée, a le bon format et ne dépend pas du réseau', () => {
  const embedded=html.match(/heroAtlasSource='data:image\/png;base64,([A-Za-z0-9+/=]+)'/);
  assert.ok(embedded);
  const png=Buffer.from(embedded[1],'base64');
  assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16),270);
  assert.equal(png.readUInt32BE(20),224);
});

test('Le rendu affiche la planche dans l’arène et le donjon, sans modifier la position', () => {
  class SpriteImage { constructor(){this.complete=true;this.naturalWidth=270;this.naturalHeight=224;} }
  const {run,worldDraws}=boot(new Map(),SpriteImage);
  run('p.x=300;p.y=200;p.a=0;draw()');
  assert.equal(worldDraws().length,2);
  assert.deepEqual(worldDraws()[1].slice(1),[0,0,54,56,-27,-44,54,56]);
  assert.equal(run('p.x'),300);
  run('enterDungeon(123);draw()');
  assert.equal(worldDraws().length,4);
  assert.equal(worldDraws()[3].length,9);
});

test('Le décor embarqué est un WebP autonome, sans dépendance réseau', () => {
  const match=html.match(/ruinsBackdropSource='data:image\/webp;base64,([A-Za-z0-9+/=]+)'/);
  assert.ok(match);
  const bytes=Buffer.from(match[1],'base64');
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.ok(bytes.length<120000,'taille du décor adaptée au mobile');
});

test('Le décor précède le héros et garde le même système de coordonnées dans le donjon', () => {
  class Artwork {
    set src(value){
      this.complete=true;
      this.naturalWidth=value.startsWith('data:image/webp')?640:270;
      this.naturalHeight=this.naturalWidth===640?320:224;
    }
  }
  const {run,worldDraws}=boot(new Map(),Artwork);
  run('draw()');
  assert.equal(worldDraws().length,2);
  assert.deepEqual(worldDraws()[0].slice(1),[0,40,640,320]);
  assert.equal(worldDraws()[1].length,9);
  run('enterDungeon(347);draw()');
  assert.deepEqual(worldDraws()[2].slice(1),[0,40,640,320]);
  assert.notEqual(worldDraws()[0][0],worldDraws()[2][0]);
  assert.equal(worldDraws()[3].length,9);
  assert.equal(run('dungeon.index'),0);
});

test('L’animation des cascades reste dans les bandes d’eau et dépend de l’horloge du jeu', () => {
  const {run}=boot();
  const tracks=JSON.parse(run('JSON.stringify(ruinsWaterTracks)'));
  assert.ok(tracks.length>=2);
  for(const track of tracks) {
    const [x,y,length]=track;
    const points=JSON.parse(run('JSON.stringify([0,.3,1.3,4,125].map(t=>ruinsWaterStep(t,'+JSON.stringify(track)+')))'));
    assert.ok(x>=0&&x<640&&y>=40&&y+length<=360);
    assert.ok(points.every(p=>p.x===x&&p.y>=y&&p.y<y+length));
    assert.ok(new Set(points.map(p=>p.y)).size>1);
  }
  assert.notEqual(run('ruinsLightPulse(0,1)'),run('ruinsLightPulse(.5,1)'));
});

test('Un échec de décodage du décor rend la scène de secours et ne change pas les déplacements', () => {
  class BrokenBackdrop {
    set src(value){
      this.complete=true;
      this.naturalWidth=value.startsWith('data:image/webp')?0:270;
      this.naturalHeight=this.naturalWidth===0?0:224;
    }
  }
  const {run,worldDraws}=boot(new Map(),BrokenBackdrop,undefined,false,'?rendu=classique');
  assert.equal(run('ruinsArtReady()'),false);
  assert.doesNotThrow(()=>run('draw()'));
  assert.equal(worldDraws().length,2);
  assert.equal(worldDraws()[1].length,9);
  run('p.x=30; p.y=61; jx=-1; jy=-1; update(.1)');
  assert.equal(run('p.x'),24);
  assert.equal(run('p.y'),60);
});

test('Les ambiances distinguent l’entrée, le coffre et le boss sans affecter le donjon procédural', () => {
  const {run}=boot();
  assert.ok(run("ruinsMood('boss')!==ruinsMood('treasure')&&ruinsMood('treasure')!==ruinsMood('entrance')"));
  const before=run('JSON.stringify(dungeonGenerator(73))');
  run("enterDungeon(73);draw();ruinsMood('boss');ruinsMood('entrance')");
  assert.equal(run('JSON.stringify(dungeonGenerator(73))'),before);
});

test('Les trois ennemis utilisent les colonnes attendues sans profondeur ou type nouveau', () => {
  const {run}=boot();
  assert.equal(run('foeKind({k:0})'),0);
  assert.equal(run('foeKind({k:1})'),1);
  assert.equal(run('foeKind({k:2})'),2);
});

test('Les poses de marche, de préparation et de frappe suivent l’état réel du combat', () => {
  const {run}=boot();
  assert.equal(run('foePose(0,false,Infinity,1,1)'),0);
  assert.equal(run('foePose(0,true,Infinity,.15,1)'),1);
  assert.equal(run('foePose(.1,true,0,.15,1)'),2);
  assert.equal(run('foePose(0,true,.08,.15,1)'),3);
  assert.equal(run('foePose(0,false,.21,1,1)'),0);
});

test('Le signal de frappe se déclenche au même instant que le moteur et ne modifie pas les dégâts', () => {
  const {run}=boot();
  run('p.x=300;p.y=200;es=[{x:310,y:200,k:0,hp:40,max:40,wind:.03,cd:0}];update(.016)');
  assert.equal(run('p.hp'),100);
  assert.equal(run('foeVisuals.get(es[0]).lastStrike'),-Infinity);
  run('update(.02)');
  assert.equal(run('p.hp'),90);
  assert.equal(run('es[0].cd'),1.2);
  assert.equal(run('foeVisuals.get(es[0]).lastStrike'),run('v2.clock'));
  run('paused=true;update(.09)');
  assert.equal(run('v2.clock-foeVisuals.get(es[0]).lastStrike'),0);
});

test('Le gardien utilise une seule pose de boss, dans la même couche que les autres personnages', () => {
  class Artwork {
    set src(value){
      this.complete=true;
      this.naturalWidth=value.startsWith('data:image/webp')?640:this._isEnemy(value)?222:270;
      this.naturalHeight=this.naturalWidth===640?320:this.naturalWidth===222?288:224;
    }
    _isEnemy(value){
      const png=Buffer.from(value.split(',')[1],'base64');
      return png.readUInt32BE(16)===222;
    }
  }
  const {run,worldDraws}=boot(new Map(),Artwork);
  run('enterDungeon(347);dungeon.index=dungeon.rooms.length-1;es=createRoomEnemies(dungeonRoom());draw()');
  assert.equal(worldDraws().length,3,'décor peint, gardien et héros');
  assert.equal(worldDraws().filter(a=>a[0].naturalWidth===222).length,1);
  const boss=worldDraws().find(a=>a[0].naturalWidth===222);
  assert.ok(boss);
  assert.deepEqual(boss.slice(1,5),[148,0,74,72]);
  assert.equal(run('es[0].hp'),160);
});

test('La planche PNG des monstres est embarquée au bon format', () => {
  const match=html.match(/foeAtlasSource='data:image\/png;base64,([A-Za-z0-9+/=]+)'/);
  assert.ok(match);
  const bytes=Buffer.from(match[1],'base64');
  assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16),222);
  assert.equal(bytes.readUInt32BE(20),288);
});

test('Le sac identifie la comparaison de la recharge plus courte comme avantage', () => {
 const {run}=boot();
 assert.equal(run('comparisonStat(1,1.8,true).tone'),'better');
 assert.equal(run('comparisonStat(1.8,1,true).tone'),'worse');
 assert.equal(run('comparisonStat(49,44).tone'),'better');
 assert.equal(run('comparisonStat(20,36).tone'),'worse');
 assert.equal(run('comparisonStat(1,1,true).tone'),'same');
});

test('Les cartes présentent l’arme équipée et recalculent les écarts après équipement', () => {
 const {run,element}=boot();
 assert.equal(run('openBag()'),true);
 const list=element('items');
 assert.equal(list.children.length,2);
 assert.equal(list.children[0].disabled,true);
 assert.match(list.children[0].textContent,/Équipée/);
 assert.match(list.children[1].textContent,/Recharge1,8 s↓ \+0,8 s/);
 list.children[1].onclick();
 assert.equal(run('weapon'),1);
 assert.equal(list.children[1].disabled,true);
 assert.match(list.children[0].textContent,/Recharge1 s↑ −0,8 s/);
 assert.match(element('equipped').textContent,/^Hache/);
});

test('Le sac gère le focus, Échap et la remise en service des commandes', () => {
 const {run,element,ctx}=boot();
 run('openBag()');
 assert.equal(ctx.document.activeElement,element('closeBag'));
 assert.equal(element('bag').attrs['aria-expanded'],'true');
 assert.equal(element('actions').inert,true);
 element('inventory').onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});
 assert.equal(run('bagOpen'),false);
 assert.equal(ctx.document.activeElement,element('bag'));
 assert.equal(element('bag').attrs['aria-expanded'],'false');
 assert.equal(element('actions').inert,false);
});

test('Le sac n’active pas un mouvement au clavier et respecte toujours le verrouillage en combat', () => {
 const {run}=boot();
 run('openBag();onkeydown({key:"ArrowRight"});closeBag();');
 assert.equal(run('!!keys.ArrowRight'),false);
 run('enterDungeon(123);dungeonTravel(dungeonRoom().next)');
 assert.equal(run('openBag()'),false);
 assert.equal(run('equipItem(1)'),false);
});

test('Le portrait de la nouvelle interface ne modifie pas les plans de rendu du jeu', () => {
 class Artwork {constructor(){this.complete=true;this.naturalWidth=270;this.naturalHeight=224;}}
 const {run,drawCalls,worldDraws}=boot(new Map(),Artwork);
 run('draw()');
 assert.equal(worldDraws().length,2);
 assert.equal(drawCalls.length,3);
 assert.deepEqual(drawCalls[2].slice(5),[10,7,26,20]);
});

test('Le rendu économise environ la moitié des dessins à 120 Hz, pas des mises à jour du jeu', () => {
 const {run}=boot();
 const result=JSON.parse(run(`JSON.stringify((()=>{
  let renders=0,steps=0,time=0;
  draw=()=>{renders++};update=dt=>{steps++;time+=dt};
  for(let i=1;i<=120;i++)loop(i*1000/120);
  return {renders,steps,time};
 })())`));
 assert.equal(result.steps,120);
 assert.ok(result.renders>=59&&result.renders<=61);
 assert.ok(Math.abs(result.time-1)<.00001);
});

test('Une pause ou le sac ne redessinent qu’au changement d’état, puis le jeu reprend', () => {
 const {run}=boot();
 const result=JSON.parse(run(`JSON.stringify((()=>{
  let renders=0;draw=()=>{renders++};
  loop(17);const first=renders;
  paused=true;loop(34);const stopped=renders;
  loop(51);loop(68);const stable=renders;
  openBag();loop(85);const bag=renders;
  loop(102);const bagStable=renders;
  closeBag();paused=false;loop(119);
  return {first,stopped,stable,bag,bagStable,resumed:renders};
 })())`));
 assert.deepEqual(result,{first:1,stopped:2,stable:2,bag:3,bagStable:3,resumed:4});
});

test('Une page masquée ou le mode portrait ne dessinent pas la partie', () => {
 const {run}=boot();
 const result=JSON.parse(run(`JSON.stringify((()=>{
  let renders=0,steps=0;draw=()=>{renders++};update=()=>{steps++};
  document.hidden=true;loop(17);
  document.hidden=false;innerHeight=700;loop(34);
  innerHeight=350;loop(51);
  return {renders,steps};
 })())`));
 assert.deepEqual(result,{renders:1,steps:1});
});

test('La réduction des animations préserve les signaux d’attaque mais réduit les particules', () => {
 const media={matches:true};
 const {run}=boot(new Map(),undefined,()=>media);
 assert.equal(run('gentleEffects()'),true);
 run("sparkle(40,40,'#fff',21)");
 assert.equal(run('v2.particles.length'),3);
 assert.equal(run('foePose(.4,false,Infinity,0,2)'),2);
 assert.equal(run('foePose(0,false,.03,0,2)'),3);
 media.matches=false;
 for(let i=0;i<8;i++)run("sparkle(40,40,'#fff',99)");
 assert.equal(run('v2.particles.length'),64);
});

test('Les deux planches à palette réduite restent sous le budget mobile', () => {
 for(const [name,max] of [['heroAtlasSource',18000],['foeAtlasSource',14000]]){
  const payload=html.match(new RegExp(name+"='data:image/png;base64,([A-Za-z0-9+/=]+)'"));
  assert.ok(payload);
  const bytes=Buffer.from(payload[1],'base64');
  assert.ok(bytes.length<max);
  assert.equal(bytes[25],3,'PNG à palette indexée');
 }
});

test('Le village est la scène d’accueil réelle et ne peut pas déclencher de combat', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 assert.equal(run('villageState.active'),true);
 assert.equal(run('dungeon.active'),false);
 assert.equal(run('es.length'),0);
 assert.equal(element('dungeon').hidden,true);
 assert.doesNotMatch(html,/id="training"/);
 assert.equal(element('attack').disabled,true);
 run('attack();dodge();update(.1)');
 assert.equal(run('slash'),0);
 assert.equal(run('roll'),0);
 assert.equal(run('p.hp'),100);
});

test('Le joystick déplace le héros dans la place sans dépasser ses bords, le sac arrête la marche', () => {
 const {run}=boot(new Map(),undefined,undefined,true);
 const initial=run('p.x');
 run('jx=1;update(.1)');
 assert.ok(run('p.x')>initial);
 run('p.x=23;p.y=489;jx=-1;jy=0;update(.1);update(.1);update(.1)');
 assert.ok(run('p.x>=12&&p.x<16&&villageState.active'));
 const stopped=run('p.x');
 run('openBag();jx=1;update(.4)');
 assert.equal(run('p.x'),stopped);
});

test('On peut partir en donjon et retourner manuellement au village, y compris depuis l’arène', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 assert.equal(run('enterDungeon(53)'),true);
 assert.equal(run('villageState.active'),false);
 assert.equal(run('dungeon.index'),0);
 assert.equal(element('attack').disabled,false);
 element('village').onclick();
 assert.equal(run('villageState.active'),true);
 walkVillageGate(run,'arena');
 assert.equal(run('villageState.active'),false);
 assert.equal(run('es.length'),2);
 element('village').onclick();
 assert.equal(run('villageState.active'),true);
});

test('Une défaite rentre au village et ne fait perdre ni équipement ni arme sauvegardée', () => {
 const store=new Map();
 const {run,element}=boot(store,undefined,undefined,true);
 run('equipItem(1);grantLoot();enterDungeon(90);dungeonTravel(dungeonRoom().next);p.hp=0;update(.016);');
 assert.equal(run('villageState.active'),true);
 assert.equal(run('es.length'),0);
 assert.equal(run('weapon'),1);
 assert.equal(run('ws.length'),3);
 assert.equal(JSON.parse(store.get('brumelande.inventory.v1')).equipped,1);
 assert.match(element('dungeonInfo').textContent,/sans pénalité/);
});

test('Le retour victorieux au village garde une seule récompense de boss', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 run('enterDungeon(90);loadDungeonRoom(dungeon.rooms.length-1);dungeon.cleared=true;es=[];dungeon.coins=40');
 assert.equal(run('dungeonDoor()'),true);
 assert.equal(run('villageState.active'),true);
 assert.equal(run('dungeon.finished'),true);
 assert.equal(run('ws.length'),3);
 assert.equal(run('dungeonDoor()'),false);
 assert.equal(run('ws.length'),3);
 assert.match(element('dungeonInfo').textContent,/Donjon terminé ! \+40 or/);
});

test('Le décor du village est embarqué et s’affiche derrière le héros en mode accueil', () => {
 const path=html.match(/villageBackdropSource='data:image\/webp;base64,([A-Za-z0-9+/=]+)'/);
 assert.ok(path);
 const data=Buffer.from(path[1],'base64');
 assert.equal(data.toString('ascii',8,12),'WEBP');
 assert.ok(data.length<120000);
 class Artwork {
  set src(value){
   this.complete=true;
   this.naturalWidth=value==='data:image/webp;base64,'+path[1]?940:270;
   this.naturalHeight=this.naturalWidth===940?529:224;
  }
 }
 const {run,worldDraws}=boot(new Map(),Artwork,undefined,true);
 run('draw()');
 const renders=worldDraws().filter(a=>a.length!==9||a[3]!==104);
 assert.equal(renders.length,3);
 assert.deepEqual(renders[0].slice(1),[0,0]);
 assert.deepEqual(renders[1].slice(1),[280,227]);
 assert.equal(renders[2].length,9);
 assert.equal(renders[0][0].naturalWidth,940);
});

test('L’or du coffre est sauvegardé immédiatement, une seule fois, et survit à la défaite et au rechargement', () => {
 const data=new Map(), {run}=boot(data);
 run('enterDungeon(90);loadDungeonRoom(dungeon.rooms.findIndex(r=>r.type==="treasure"));');
 assert.equal(run('dungeonDoor()'),true);
 const earned=run('dungeon.coins');
 assert.ok(earned>=25);
 assert.equal(JSON.parse(data.get('brumelande.inventory.v1')).gold,earned);
 run('dungeonDoor();p.hp=0;update(.016);');
 assert.equal(run('villageState.active'),true);
 assert.equal(run('walletGold'),earned);
 assert.equal(boot(data).run('walletGold'),earned);
});

test('Le boss ne crédite pas de nouveau l’or déjà mis en bourse lors du coffre', () => {
 const {run}=boot();
 run('enterDungeon(90);loadDungeonRoom(dungeon.rooms.findIndex(r=>r.type==="treasure"));dungeonDoor();');
 const earned=run('walletGold');
 run('loadDungeonRoom(dungeon.rooms.length-1);dungeon.cleared=true;es=[];dungeonDoor()');
 assert.equal(run('walletGold'),earned);
 assert.equal(run('villageState.active'),true);
});

test('Le marchand refuse un achat trop cher, puis débite le prix exact et sauvegarde l’arme', () => {
 const data=new Map(),{run}=boot(data,undefined,undefined,true);
 assert.equal(run('openMarket()'),true);
 assert.equal(run('buyMarketItem(0)'), 'poor');
 assert.equal(run('ws.length'),2);
 run('walletGold=40');
 assert.equal(run('buyMarketItem(0)'), 'bought');
 assert.equal(run('walletGold'),10);
 assert.equal(run('ws[2].n'),'Épée de recrue');
 assert.ok(run('marketResale(ws[2])<marketCatalog[0].price'));
 assert.ok(run('ws[2].d < generateLoot(true,()=>0).d'));
 const second=boot(data);
 assert.equal(second.run('walletGold'),10);
 assert.equal(second.run('ws[2].n'),'Épée de recrue');
});

test('Le marchand protège l’arme équipée, revend les autres et ne rétablit pas une arme de départ vendue', () => {
 const data=new Map(),{run}=boot(data,undefined,undefined,true);
 run('openMarket()');
 assert.equal(run('sellMarketItem(0)'),'unavailable');
 assert.equal(run('walletGold'),0);
 assert.equal(run('sellMarketItem(1)'),'sold');
 assert.equal(run('walletGold'),14);
 assert.equal(run('sellMarketItem(1)'),'unavailable');
 const fresh=boot(data);assert.equal(fresh.run('ownedWeapon(1)'),false);
 assert.equal(fresh.run('equipItem(1)'),false);
 assert.equal(fresh.run('weapon'),0);
});

test('Revendre un objet avant l’arme équipée conserve la bonne référence dans la sauvegarde', () => {
 const data=new Map(),{run}=boot(data,undefined,undefined,true);
 run("walletGold=100;openMarket();buyMarketItem(0);buyMarketItem(1);closeMarket();equipItem(3);openMarket()");
 assert.equal(run('sellMarketItem(2)'), 'sold');
 assert.equal(run('weapon'),2);
 assert.equal(run('ws[weapon].n'),'Hache de recrue');
 assert.equal(boot(data).run('ws[weapon].n'),'Hache de recrue');
});

test('Un échec de sauvegarde annule la transaction sans crédit ou débit fantôme', () => {
 const data=new Map(),{run}=boot(data,undefined,undefined,true);
 run('walletGold=40;openMarket()');
 data.set=()=>{throw new Error('test quota')};
 assert.equal(run('buyMarketItem(0)'), 'unsaved');
 assert.equal(run('ws.length'),2);
 assert.equal(run('walletGold'),40);
 assert.equal(run('sellMarketItem(1)'), 'unsaved');
 assert.equal(run('ownedWeapon(1)'),true);
 assert.equal(run('walletGold'),40);
});

test('Les sauvegardes antérieures restent compatibles et le comptoir bloque les transitions en restant ouvert', () => {
 const data=new Map([['brumelande.inventory.v1',JSON.stringify({items:[],equipped:1})]]);
 const {run,element}=boot(data,undefined,undefined,true);
 assert.equal(run('walletGold'),0);
 assert.equal(run('weapon'),1);
 assert.equal(run('openMarket()'),true);
 assert.equal(run('openBag()'),false);
 assert.equal(run('enterDungeon(123)'),false);
 assert.equal(element('market').hidden,false);
 run('closeMarket();enterDungeon(123)');
 assert.equal(run('openMarket()'),false);
 assert.equal(element('merchantButton').hidden,true);
});

test('Le forgeron applique deux rangs fixes à la seule arme équipée et sauvegarde l’or', () => {
 const data=new Map(),{run,element}=boot(data,undefined,undefined,true);
 assert.equal(run('openForge()'),true);
 assert.equal(element('forgeUpgrade').disabled,true);
 assert.match(element('forgePreview').textContent,/20 → 22 dégâts/);
 assert.equal(run('upgradeWeapon(0,0)'),'poor');
 run('walletGold=60;renderForge()');
 const first=element('forgeUpgrade').onclick;
 first();
 assert.equal(run('walletGold'),40);
 assert.equal(run('weaponName(ws[0])'),'Épée +1');
 assert.equal(run('weaponDamage(ws[1])'),36);
 assert.equal(run('upgradeWeapon(0,0)'),'unavailable');
 assert.equal(run('upgradeWeapon(1,1)'),'unavailable');
 assert.match(element('forgeUpgrade').textContent,/\+2 · 40 or/);
 element('forgeUpgrade').onclick();
 assert.equal(run('weaponDamage(ws[0])'),24);
 assert.equal(run('walletGold'),0);
 assert.equal(run('upgradeWeapon(0,2)'),'max');
 assert.equal(element('forgeUpgrade').disabled,true);
 const fresh=boot(data);
 assert.equal(fresh.run('weaponDamage(ws[0])'),24);
 assert.equal(fresh.run('walletGold'),0);
});

test('Les améliorations infligent les dégâts affichés sans changer ni portée, ni recharge, ni génération du butin', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 const baseLoot=run('JSON.stringify(generateLoot(true,()=>0))');
 run('walletGold=60;openForge();upgradeWeapon(0,0);upgradeWeapon(0,1);closeForge();openBag()');
 assert.match(element('equipped').textContent,/Épée \+2 · 24 dégâts · 1 s de recharge · portée 49/);
 assert.equal(run('JSON.stringify(generateLoot(true,()=>0))'),baseLoot);
 run('closeBag();enterArena();p.x=320;p.y=230;p.a=0;es=[{x:350,y:230,hp:100,max:100,wind:0,cd:5,k:0}];charge=100;hold=0;attack()');
 assert.equal(run('es[0].hp'),76);
});

test('Le rang d’une arme achetée suit l’objet lors d’une revente qui décale son index', () => {
 const data=new Map(),{run}=boot(data,undefined,undefined,true);
 run('walletGold=150;openMarket();buyMarketItem(0);buyMarketItem(1);closeMarket();equipItem(3);openForge()');
 assert.equal(run('upgradeWeapon(3,0)'),'upgraded');
 run('closeForge();openMarket()');
 assert.equal(run('sellMarketItem(2)'),'sold');
 const fresh=boot(data);
 assert.equal(fresh.run('weapon'),2);
 assert.equal(fresh.run('weaponName(ws[weapon])'),'Hache de recrue +1');
 assert.equal(fresh.run('weaponDamage(ws[weapon])'),39);
});

test('En cas d’erreur de sauvegarde, le forgeron rend l’or et conserve le niveau précédent', () => {
 const data=new Map(),{run}=boot(data,undefined,undefined,true);
 run('walletGold=60;openForge();upgradeWeapon(0,0)');
 data.set=()=>{throw new Error('test quota')};
 assert.equal(run('upgradeWeapon(0,1)'),'unsaved');
 assert.equal(run('walletGold'),40);
 assert.equal(run('weaponName(ws[0])'),'Épée +1');
 assert.equal(boot(data).run('weaponDamage(ws[0])'),22);
});

test('Le forgeron reste au village et son panneau est exclusif, ferme avec Échap et rend le focus', () => {
 const {run,element,ctx}=boot(new Map(),undefined,undefined,true);
 assert.match(html,/id="forge" role="dialog" aria-modal="true" aria-labelledby="forgeTitle"/);
 assert.equal(element('forgeButton').hidden,false);
 run('openMarket()');
 assert.equal(run('openForge()'),false);
 run('closeMarket();openForge()');
 assert.equal(ctx.document.activeElement.id,'closeForge');
 assert.equal(run('openMarket()'),false);
 assert.equal(run('openBag()'),false);
 assert.equal(run('equipItem(1)'),false);
 assert.equal(run('enterArena()'),false);
 assert.equal(run('enterDungeon(123)'),false);
 element('forge').onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});
 assert.equal(ctx.document.activeElement.id,'forgeButton');
 assert.equal(element('forge').hidden,true);
 run('enterDungeon(123)');
 assert.equal(element('forgeButton').hidden,true);
 assert.equal(run('openForge()'),false);
});

test('Les anciens objets gardent leurs statistiques et les rangs de forge invalides sont ignorés', () => {
 const data=new Map([['brumelande.inventory.v1',JSON.stringify({items:[
  {n:'Épée ancienne',kind:0,rarity:1,d:30,t:1,r:50},
  {n:'Hache ancienne',kind:1,rarity:1,d:40,t:1.5,r:40,forge:99}
 ],equipped:2,gold:24,starterForge:[2.5,-1]})]]);
 const {run}=boot(data);
 assert.equal(run('weaponDamage(ws[0])'),20);
 assert.equal(run('weaponDamage(ws[2])'),30);
 assert.equal(run('weaponDamage(ws[3])'),40);
 assert.equal(run('walletGold'),24);
});

test('Le détour est facultatif : le chemin principal donne accès au boss sans ouvrir le coffre', () => {
 const {run,element}=boot();
 run('enterDungeon(73)');
 assert.equal(run('dungeonTravel(dungeon.rooms.find(r=>r.type==="treasure").id)'),false);
 run('while(dungeonRoom().type!=="boss"){es=[];dungeon.cleared=true;dungeonTravel(dungeonRoom().next)}');
 assert.equal(run('dungeon.rooms.find(r=>r.type==="treasure").visited'),false);
 assert.equal(run('dungeonRoom().type'),'boss');
 assert.equal(run('dungeonDoor()'),false);
 assert.equal(element('dungeonNav').hidden,true);
});

test('Les passages reviennent en arrière sans ennemis, sans soin et sans récompense dupliquée', () => {
 const data=new Map(),{run,element}=boot(data);
 run('enterDungeon(42);while(dungeonRoom().spur===null){es=[];dungeon.cleared=true;dungeonTravel(dungeonRoom().next)};es=[];dungeon.cleared=true;refreshDungeonUI()');
 const exits=element('mapTiles').attrs['aria-label'];
 for(const label of ['Chemin principal','Détour risqué','Retour'])assert.ok(exits.includes(label));
 const fork=run('dungeon.index');
 walkThrough(run,'dungeonRoom().spur',true);
 assert.notEqual(run('dungeon.index'),fork);
 assert.ok(run('es.length')>=3);
 assert.equal(run('dungeonTravel(dungeonRoom().back)'),false);
 run('es=[];dungeon.cleared=true;p.hp=51;dungeonTravel(dungeonRoom().next)');
 assert.equal(run('dungeonRoom().type'),'treasure');
 assert.equal(run('p.hp'),51);
 assert.equal(run('dungeonDoor()'),true);
 const gold=run('walletGold');
 assert.ok(gold>0);
 run('dungeonTravel(dungeonRoom().back)');
 assert.equal(run('es.length'),0);
 assert.equal(run('dungeon.cleared'),true);
 run('dungeonTravel(dungeonRoom().next)');
 assert.equal(run('dungeonRoom().opened'),true);
 assert.equal(run('dungeonDoor()'),false);
 assert.equal(run('walletGold'),gold);
 assert.equal(run('ws.length'),3);
 assert.equal(boot(data).run('walletGold'),gold);
 run('dungeonTravel(dungeonRoom().back);dungeonTravel(dungeonRoom().back)');
 assert.equal(run('dungeon.index'),fork);
 assert.equal(run('es.length'),0);
 assert.equal(run('p.hp'),51);
});

test('La mini-carte n’affiche que les salles découvertes et leurs sorties, et peut être repliée', () => {
 const {run,element}=boot();
 run('enterDungeon(17)');
 assert.equal(element('mapPanel').hidden,false);
 const nodes=()=>element('mapTiles').children.filter(e=>e.className.startsWith('map-node'));
 assert.equal(nodes().length,2);
 assert.equal(nodes().filter(e=>e.className.includes('local')).length,1);
 assert.equal(nodes().filter(e=>e.className.includes('available')).length,1);
 assert.match(element('mapTiles').attrs['aria-label'],/1 salles? visitées?/);
 element('mapToggle').onclick();
 assert.equal(element('mapTiles').hidden,true);
 assert.equal(element('mapToggle').attrs['aria-expanded'],'false');
 run('dungeonTravel(dungeonRoom().next)');
 assert.equal(element('mapTiles').hidden,true);
 element('mapToggle').onclick();
 assert.ok(nodes().length>=3);
 assert.equal(nodes().filter(e=>e.className.includes('available')).length,0);
 assert.match(element('mapTiles').attrs['aria-label'],/Sorties bloquées/);
 run('enterVillage()');
 assert.equal(element('mapPanel').hidden,true);
 assert.equal(element('dungeonNav').hidden,true);
});

test('Une nouvelle expédition remet à zéro le plan et les salles, sans effacer l’or acquis', () => {
 const {run}=boot();
 run('enterDungeon(31);loadDungeonRoom(dungeon.rooms.find(r=>r.type==="treasure").id);dungeonDoor();dungeon.mapOpen=false');
 const gold=run('walletGold');
 assert.ok(gold>0);
 run('enterDungeon(31)');
 assert.equal(run('dungeon.rooms.filter(r=>r.visited).length'),1);
 assert.equal(run('dungeon.rooms.some(r=>r.opened)'),false);
 assert.equal(run('dungeon.coins'),0);
 assert.equal(run('walletGold'),gold);
 assert.equal(run('dungeon.mapOpen'),true);
});

test('Une potion soigne de 30 PV même en plein combat, sans interrompre une attaque en charge', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 assert.equal(element('potion').hidden,true);
 run('enterDungeon(15);dungeonTravel(dungeonRoom().next);p.hp=51;held=true;hold=.4;charge=57;update(0)');
 assert.ok(run('es.length')>=1);
 assert.equal(element('potion').hidden,false);
 assert.equal(element('potion').disabled,false);
 assert.equal(element('potion').onclick(),true);
 assert.equal(run('p.hp'),81);
 assert.equal(run('held'),true);
 assert.equal(run('hold'),.4);
 assert.equal(run('charge'),57);
 assert.equal(element('potionLabel').textContent,'Potion ×0');
 assert.equal(element('potionStatus').textContent,'Tu récupères 30 PV.');
 assert.equal(element('potion').disabled,true);
 assert.equal(element('potion').onclick(),false);
 assert.equal(run('p.hp'),81);
});

test('La potion ne se gaspille pas à pleine vie, et le soin ne dépasse jamais 100 PV', () => {
 const {run,element}=boot();
 run('enterDungeon(25)');
 assert.equal(element('potion').disabled,true);
 assert.equal(run('drinkPotion()'),false);
 assert.equal(run('dungeon.potionReady'),true);
 run('p.hp=93;update(0)');
 assert.equal(element('potion').disabled,false);
 assert.equal(run('drinkPotion()'),true);
 assert.equal(run('p.hp'),100);
 assert.equal(element('potionStatus').textContent,'Tu récupères 7 PV.');
});

test('Le raccourci H est bloqué en pause pendant un menu et ne soigne pas un héros vaincu', () => {
 const {run}=boot();
 run('enterDungeon(26);p.hp=45;paused=true;onkeydown({key:"h"})');
 assert.equal(run('p.hp'),45);
 run('paused=false;openBag();onkeydown({key:"h"})');
 assert.equal(run('p.hp'),45);
 assert.equal(run('drinkPotion()'),false);
 run('closeBag();onkeydown({key:"H",repeat:true})');
 assert.equal(run('p.hp'),45);
 run('p.hp=0;onkeydown({key:"H",repeat:false})');
 assert.equal(run('p.hp'),0);
 assert.equal(run('dungeon.potionReady'),true);
 run('p.hp=45;onkeydown({key:"H",repeat:false})');
 assert.equal(run('p.hp'),75);
});

test('Ni les transitions ni Nouveau ne renouvellent la potion, mais le retour au village oui', () => {
 const {run,element}=boot();
 run('enterDungeon(31);p.hp=50;drinkPotion();dungeonTravel(dungeonRoom().next)');
 assert.equal(run('dungeon.potionReady'),false);
 run('es=[];dungeon.cleared=true;dungeonTravel(dungeonRoom().back);dungeonTravel(dungeonRoom().next)');
 assert.equal(run('dungeon.potionReady'),false);
 element('dungeon').onclick();
 assert.equal(run('dungeon.potionReady'),false);
 assert.equal(element('potionLabel').textContent,'Potion ×0');
 element('village').onclick();
 assert.equal(run('dungeon.potionReady'),true);
 assert.equal(element('potion').hidden,true);
 run('enterArena();p.hp=60;onkeydown({key:"h"});');
 assert.equal(run('p.hp'),60);
 assert.equal(run('dungeon.potionReady'),true);
 run('enterDungeon(32)');
 assert.equal(element('potionLabel').textContent,'Potion ×1');
});

test('Un retour automatique après défaite ou victoire renouvelle la potion et conserve l’or', () => {
 const {run,element}=boot();
 run('enterDungeon(77);walletGold=14;p.hp=45;drinkPotion();p.hp=0;update(.016)');
 assert.equal(run('villageState.active'),true);
 assert.equal(run('dungeon.potionReady'),true);
 assert.equal(run('walletGold'),14);
 run('enterDungeon(77);loadDungeonRoom(dungeon.rooms.find(r=>r.type==="boss").id);p.hp=23;drinkPotion();es=[];dungeon.cleared=true;dungeonDoor()');
 assert.equal(run('villageState.active'),true);
 assert.equal(run('dungeon.potionReady'),true);
 assert.equal(run('walletGold'),14);
 assert.equal(element('potion').hidden,true);
});

function recordSceneFades(element){
 const calls=[];
 element('sceneFade').animate=(frames,options)=>{
  const animation={cancelled:0,cancel(){this.cancelled++;}};
  calls.push({frames,options,animation});return animation;
 };
 return calls;
}

test('Le fondu suit le passage entre village, arène, donjon et salles, sans retarder la navigation', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 const calls=recordSceneFades(element);
 assert.match(html,/<div id="sceneFade" aria-hidden="true"><\/div>/);
 assert.match(html,/#sceneFade\{[^}]*pointer-events:none/);
 assert.equal(run('enterArena()'),true);
 assert.equal(run('villageState.active'),false);
 assert.equal(calls.length,1);
 assert.equal(run('enterDungeon(12)'),true);
 assert.equal(run('dungeon.active'),true);
 assert.equal(calls.length,2);
 assert.equal(calls[0].animation.cancelled,1);
 assert.equal(run('dungeonTravel(dungeonRoom().next)'),true);
 assert.equal(run('dungeon.index'),1);
 assert.equal(calls.length,3);
 assert.equal(calls[2].options.duration,220);
 assert.equal(calls[2].frames.at(-1).opacity,0);
 assert.equal(run('enterVillage()'),true);
 assert.equal(run('villageState.active'),true);
 assert.equal(calls.length,4);
 assert.equal(run('paused'),false);
});

test('Le fondu ne se déclenche ni sur un passage verrouillé ni sur le sac, la carte ou le marchand', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 const calls=recordSceneFades(element);
 run('openMarket();closeMarket();openBag();closeBag()');
 assert.equal(calls.length,0);
 run('enterDungeon(22);dungeonTravel(dungeonRoom().next)');
 assert.equal(run('dungeonTravel(dungeonRoom().back)'),false);
 assert.equal(run('dungeonDoor()'),false);
 element('mapToggle').onclick();
 assert.equal(calls.length,2);
});

test('Le retour automatique après une défaite utilise un seul fondu sans bloquer le village', () => {
 const {run,element}=boot();
 const calls=recordSceneFades(element);
 run('enterDungeon(3);dungeonTravel(dungeonRoom().next);p.hp=0;update(.016);update(.016)');
 assert.equal(calls.length,3);
 assert.equal(run('villageState.active'),true);
 assert.equal(run('p.hp'),100);
 assert.equal(run('openBag()'),true);
});

test('La réduction des animations ignore le fondu et annule une animation déjà démarrée', () => {
 let onChange;
 const setting={matches:false,addEventListener(type,fn){if(type==='change')onChange=fn;}};
 const {run,element}=boot(new Map(),undefined,()=>setting,true);
 const calls=recordSceneFades(element);
 run('enterDungeon(3)');
 assert.equal(calls.length,1);
 setting.matches=true;onChange();
 assert.equal(calls[0].animation.cancelled,1);
 run('dungeonTravel(dungeonRoom().next);enterVillage()');
 assert.equal(calls.length,1);
 assert.equal(run('villageState.active'),true);
});

function walkThrough(run,target,joystick=false,tangent=0){
 run(`{
  const d=dungeon.passages.find(passage=>passage.id===(${target}));
  p.x=d.dx?d.threshold-2*d.dx:d.x+${tangent};
  p.y=d.dy?d.threshold-2*d.dy:d.y+${tangent};
  jx=${joystick}?d.dx:0;jy=${joystick}?d.dy:0;
  keys=${joystick}?{}:{ArrowRight:d.dx>0,ArrowLeft:d.dx<0,ArrowDown:d.dy>0,ArrowUp:d.dy<0};
  update(.04);
 }`);
}

test('Les quatre directions des passages sont franchissables au clavier ou au joystick', () => {
 const {run,element}=boot();
 assert.doesNotMatch(html,/class="room-exit"|id="roomExits"/);
 const tested=new Set();
 for(let seed=1;seed<101&&tested.size<4;seed++){
  run('enterDungeon('+seed*7919+')');
  const direction=run('dungeon.passages[0].name');
  if(tested.has(direction))continue;
  const touch=tested.size%2===1;
  tested.add(direction);
  const target=run('dungeonRoom().next');
  walkThrough(run,'dungeonRoom().next',touch);
  assert.equal(run('dungeon.index'),target);
  assert.equal(run('dungeon.cleared'),false);
  assert.equal(run('dungeon.passages.some(d=>atPassage(d,p.x,p.y))'),false,'Le héros doit apparaître à l’intérieur');
  assert.equal(run(touch?'Math.hypot(jx,jy)===1':'Object.values(keys).some(Boolean)'),true,'Le geste reste actif');
  assert.match(element('mapTiles').attrs['aria-label'],/2 salles visitées/);
 }
 assert.equal(tested.size,4);
});

test('Les portes verrouillées, les murs, la pause et l’absence de mouvement ne changent pas de salle', () => {
 const {run}=boot();
 run('enterDungeon(31)');
 walkThrough(run,'dungeonRoom().next',false,120);
 assert.equal(run('dungeon.index'),0);
 run('paused=true');
 walkThrough(run,'dungeonRoom().next');
 assert.equal(run('dungeon.index'),0);
 run('paused=false;keys={};jx=jy=0;update(.04)');
 assert.equal(run('dungeon.index'),0);
 walkThrough(run,'dungeonRoom().next');
 assert.equal(run('dungeon.index'),1);
 walkThrough(run,'dungeonRoom().back',true);
 assert.equal(run('dungeon.index'),1);
 run('es=[];dungeonRoom().cleared=dungeon.cleared=true');
 walkThrough(run,'dungeonRoom().back',true);
 assert.equal(run('dungeon.index'),0);
 walkThrough(run,'dungeonRoom().next',true);
 assert.equal(run('es.length'),0);
});

test('Le passage du gardien s’ouvre après la victoire et ne donne la récompense qu’une fois', () => {
 const {run,element}=boot();
 run('enterDungeon(53);loadDungeonRoom(dungeon.rooms.find(r=>r.type==="boss").id)');
 walkThrough(run,'null');
 assert.equal(run('dungeon.active'),true);
 assert.equal(run('ws.length'),2);
 run('es=[];dungeonRoom().cleared=dungeon.cleared=true;refreshDungeonUI()');
 assert.match(element('mapTiles').attrs['aria-label'],/Sortie du donjon/);
 assert.equal(element('door').style.display,'none');
 walkThrough(run,'null',true);
 assert.equal(run('villageState.active'),true);
 assert.equal(run('dungeon.finished'),true);
 assert.equal(run('ws.length'),3);
 assert.equal(run('tryDungeonPassage()'),false);
 assert.equal(run('ws.length'),3);
});

test('Le décor distingue les passages éclairés ouverts de la grille fermée', () => {
 const {run}=boot();
 run('enterDungeon(19);globalThis.renderedLabels=[];g.fillText=(label)=>renderedLabels.push(label);drawPassages(dungeon.passages,dungeon.cleared)');
 assert.equal(run('renderedLabels.includes("Chemin principal")'),true);
 run('dungeonTravel(dungeonRoom().next);renderedLabels.length=0;drawPassages(dungeon.passages,dungeon.cleared)');
 assert.equal(run('renderedLabels.length'),0);
});

function walkVillageGate(run,scene,joystick=false,tangent=0){
 stepInto(run,`villagePassages.find(d=>d.scene==="${scene}")`,joystick,tangent);
}

test('Le village mène à l’arène et au donjon en traversant leurs ouvertures', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 assert.equal(run('p.x'),320);
 assert.equal(element('dungeon').hidden,true);
 assert.equal(element('dungeon').onclick(),false);
 walkVillageGate(run,'arena');
 assert.equal(run('villageState.active'),false);
 assert.equal(run('dungeon.active'),false);
 assert.equal(run('es.length'),2);
 assert.equal(element('dungeon').hidden,false);
 element('village').onclick();
 assert.equal(run('p.x'),run('villagePassages[0].spawnX'));
 walkVillageGate(run,'dungeon',true);
 assert.equal(run('dungeon.active'),true);
 assert.equal(run('dungeon.index'),0);
 assert.equal(run('dungeon.potionReady'),true);
 assert.equal(element('dungeon').hidden,false);
 element('village').onclick();
 assert.equal(run('p.x'),run('villagePassages[1].spawnX'));
 assert.equal(run('p.y'),run('villagePassages[1].spawnY'));
});

test('Le retour devant la porte ne renvoie pas dans la même zone sans un nouveau déplacement', () => {
 const {run}=boot(new Map(),undefined,undefined,true);
 walkVillageGate(run,'dungeon',true);
 run('p.hp=0;update(.016);');
 assert.equal(run('villageState.active'),true);
 assert.equal(run('p.x'),run('villagePassages[1].spawnX'));
 assert.equal(run('jx'),0);
 assert.equal(run('Object.keys(keys).length'),0);
 run('update(.5)');
 assert.equal(run('dungeon.active'),false);
 assert.equal(run('p.x'),run('villagePassages[1].spawnX'));
 walkVillageGate(run,'dungeon');
 run('loadDungeonRoom(dungeon.rooms.find(r=>r.type==="boss").id);es=[];dungeonRoom().cleared=dungeon.cleared=true');
 walkThrough(run,'null',true);
 assert.equal(run('villageState.active'),true);
 assert.equal(run('p.x'),run('villagePassages[1].spawnX'));
});

test('Les murs et les menus du village ne déclenchent pas de départ, et les services restent disponibles', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 walkVillageGate(run,'dungeon',false,-91);
 assert.equal(run('villageState.active'),true);
 assert.equal(run('openMarket()'),true);
 walkVillageGate(run,'dungeon',true);
 assert.equal(run('villageState.active'),true);
 run('closeMarket()');
 assert.equal(run('openForge()'),true);
 walkVillageGate(run,'arena');
 assert.equal(run('villageState.active'),true);
 run('closeForge()');
 assert.equal(run('openBag()'),true);
 walkVillageGate(run,'arena',true);
 assert.equal(run('villageState.active'),true);
 run('closeBag()');
 assert.equal(element('merchantButton').hidden,false);
 assert.equal(element('forgeButton').hidden,false);
});

test('Les deux ouvertures du village portent les noms de leurs destinations', () => {
 const {run}=boot(new Map(),undefined,undefined,true);
 run('globalThis.drawn=[];g.fillText=(label)=>drawn.push(label);draw()');
 assert.equal(run('drawn.includes("Arène")&&drawn.includes("Donjon")'),true);
});

function holdTouchJoystick(run,x,y,seconds,id=46){
 run(`{
  const joy=$('joy');
  joy.onpointerdown({button:0,pointerType:'touch',pointerId:${id},clientX:50,clientY:50,currentTarget:joy});
  joy.onpointermove({pointerId:${id},clientX:50+${x},clientY:50+${y}});
  for(let n=0;n<Math.ceil(${seconds}/.02);n++)update(.02);
  joy.onpointerup({pointerId:${id}});
 }`);
}
test('Une légère diagonale au joystick franchit chacune des deux sorties du village', () => {
 const {run}=boot(new Map(),undefined,undefined,true);
 run('p.x=483;p.y=370');
 holdTouchJoystick(run,8,39,.63);
 assert.equal(run('dungeon.active'),true,'Une légère diagonale ne doit pas rater le donjon');
 run('enterVillage();p.x=92;p.y=426');
 holdTouchJoystick(run,-39,8,.75);
 assert.equal(run('villageState.active'),false,'Même tolérance vers l’arène');
 assert.equal(run('dungeon.active'),false);
});

test('Le rayon du héros compte dans la traversée du donjon sans rendre les murs franchissables', () => {
 const {run}=boot();
 run('enterDungeon(88)');
 walkThrough(run,'dungeonRoom().next',true,70);
 assert.equal(run('dungeon.index'),0);
 walkThrough(run,'dungeonRoom().next',true,64);
 assert.equal(run('dungeon.index'),1);
 // A full-size opening remains closed until the guards are defeated.
 walkThrough(run,'dungeonRoom().back',true,0);
 assert.equal(run('dungeon.index'),1);
});

function defeatGuardianForQuest(run,seed=41){
 run(`enterDungeon(${seed});loadDungeonRoom(dungeon.rooms.find(r=>r.type==='boss').id);
 p.x=320;p.y=170;p.a=-Math.PI/2;es[0].hp=1;charge=100;hold=0;attack();`);
}

test('La quête est facultative : aucune récompense de quête sans acceptation', () => {
 const data=new Map(),{run,element}=boot(data,undefined,undefined,true);
 assert.equal(run('guardianQuest'),'offered');
 defeatGuardianForQuest(run);
 assert.equal(run('dungeon.cleared'),true);
 assert.equal(run('guardianQuest'),'offered');
 run('dungeonDoor();openQuest()');
 assert.match(element('questGoal').textContent,/30 pièces d’or/);
 assert.equal(element('questAction').textContent,'Accepter la quête');
 assert.equal(run('walletGold'),0);
});

test('Le chemin doré vers le donjon apparaît à l’acceptation et se suit au joystick',()=>{
 const game=familyGame(new Map()),{run,element}=game;
 run(`globalThis.introPaint=[];g.fillRect=(...args)=>introPaint.push([g.fillStyle,...args]);
  globalThis.routeArrows=()=>{introPaint.length=0;draw();
   return introPaint.filter(([c])=>c==='#ffde87').length>=12;
  };`);
 assert.equal(run('routeArrows()'),false);
 element('questButton').onclick();element('questAction').onclick();element('closeQuest').onclick();
 assert.equal(run('villageRuinsTrail&&routeArrows()'),true);
 assert.match(element('villageGuide').textContent,/flèches dorées/);
 run("forestQuest='active';paintVillageGuide()");
 assert.equal(run('villageRuinsTrail||routeArrows()'),false);
 assert.match(element('villageGuide').textContent,/Forêt : rejoins la Clairière/);
 run("forestQuest='offered';paintVillageGuide()");
 walkVillagePath(run,[[352,324],[406,349],[468,369],[494,411],[494,428]],46);
 assert.equal(run('dungeon.active&&dungeon.region==="ruins"&&dungeon.index===0'),true);
 assert.equal(element('firstCombatHint').hidden,true);
});

test('Le premier combat conseille de s’approcher et ne confirme que l’attaque réellement automatique',()=>{
 const {run,element}=familyGame(new Map()),hint=element('firstCombatHint');
 run('enterDungeon(88);update(.02)');
 assert.equal(hint.hidden,true);
 walkThrough(run,'dungeonRoom().next',true,0);
 run(`performance.now=()=>0;joyStop();p.x=250;p.y=170;p.a=0;es=[{x:380,y:170,hp:100,max:100,wind:0,cd:5,k:0}];charge=100;update(.02)`);
 assert.equal(hint.hidden,false);
 assert.match(hint.textContent,/à portée.*100 %/);
 assert.equal(run('es[0].hp'),100);
 run('p.x=350;charge=60;attack();paintFirstCombatHint()');
 assert.ok(run('es[0].hp')<100);
 assert.match(hint.textContent,/Approche-toi/,'Un coup manuel ne valide pas la leçon');
 run('globalThis.beforeAutoHp=es[0].hp;es[0].x=p.x+20;charge=100;slash=0;update(.02)');
 assert.ok(run('es[0].hp<beforeAutoHp'));
 assert.equal(run('charge'),0);
 assert.match(hint.textContent,/Coup automatique/);
 run('performance.now=()=>2500;update(.02)');
 assert.equal(hint.hidden,true);
 run('enterVillage();update(.02)');
 assert.equal(hint.hidden,true);
});

test('La victoire réelle aux Ruines allume la lanterne même sans quête, sans récompenser celle-ci',()=>{
 const storage=new Map(),game=familyGame(storage),{run}=game;
 assert.equal(run('ruinsLanternLit()'),false);
 run('enterDungeon(88);enterVillage()'); // no combat, never a victory
 assert.equal(run('ruinsLanternLit()'),false);
 defeatGuardianForQuest(run);
 assert.equal(run('dungeon.cleared&&dungeonDoor()&&villageState.active'),true);
 assert.equal(run('guardianQuest'), 'offered');
 assert.equal(run('ruinsLanternLit()'),true);
 run(`globalThis.lanternPixels=[];g.fillRect=(...args)=>lanternPixels.push([g.fillStyle,...args]);draw()`);
 assert.equal(run(`lanternPixels.some(([color,x,y])=>color==='#fff0a8'&&x===531&&y===394)`),true);
 assert.equal(familyGame(storage).run('ruinsLanternLit()'),true);
 assert.equal(pickSlot(game,2),true);
 assert.equal(run('ruinsLanternLit()'),false);
 assert.equal(pickSlot(game,1),true);
 assert.equal(run('ruinsLanternLit()'),true);
 const newGame=familyGame(new Map());
 newGame.ctx.exported=run('createSaveTransfer()');
 assert.equal(newGame.run('restoreSaveTransfer(exported).ok'),true);
 assert.equal(newGame.run('loadInventory();ruinsLanternLit()&&guardianQuest==="offered"'),true);
});

test('Une victoire de quête ancienne suffit à allumer la lanterne, sans changer l’export',()=>{
 const game=familyGame(new Map([[legacyInventoryKey,JSON.stringify({items:[],guardianQuest:'claimed'})]]));
 assert.equal(game.run('ruinsLanternLit()'),true);
 assert.equal(game.run('JSON.parse(createSaveTransfer()).version'),1);
 assert.equal(game.run('Object.hasOwn(JSON.parse(createSaveTransfer()).slots[0],"ruinsVictory")'),false);
});

test('Le parcours de la quête sauvegarde acceptation, victoire et versement unique de 30 pièces', () => {
 const data=new Map();
 let {run,element}=boot(data,undefined,undefined,true);
 assert.equal(element('questButton').onclick(),true);
 element('questAction').onclick();
 assert.equal(run('guardianQuest'),'active');
 assert.equal(element('questAction').hidden,true);
 ({run,element}=boot(data,undefined,undefined,true));
 assert.equal(run('guardianQuest'),'active');
 defeatGuardianForQuest(run);
 assert.equal(run('dungeon.cleared'),true);
 assert.equal(run('guardianQuest'),'ready');
 assert.equal(run('walletGold'),0);
 ({run,element}=boot(data,undefined,undefined,true));
 assert.equal(run('guardianQuest'),'ready');
 assert.match(element('questButton').attrs['aria-label'],/récompense disponible/);
 element('questButton').onclick();element('questAction').onclick();
 assert.equal(run('walletGold'),30);
 assert.equal(run('guardianQuest'),'claimed');
 assert.equal(element('questAction').hidden,true);
 assert.equal(element('questStatus').textContent,'Tu reçois 30 pièces d’or. +8 XP.');
 element('questAction').onclick();
 assert.equal(run('walletGold'),30);
 ({run}=boot(data,undefined,undefined,true));
 assert.equal(run('walletGold'),30);
 assert.equal(run('guardianQuest'),'claimed');
 defeatGuardianForQuest(run,42);
 assert.equal(run('guardianQuest'),'claimed');
 assert.equal(run('walletGold'),30);
});

test('Ni un ennemi classique ni une défaite ne valident la quête du gardien', () => {
 const {run}=boot(new Map(),undefined,undefined,true);
 run('openQuest();advanceGuardianQuest();closeQuest();enterDungeon(53);dungeonTravel(dungeonRoom().next);p.x=320;p.y=230;p.a=0;es=[{x:350,y:230,hp:1,max:1,wind:0,cd:5,k:0}];charge=100;attack()');
 assert.equal(run('dungeon.cleared'),true);
 assert.equal(run('guardianQuest'),'active');
 run('loadDungeonRoom(dungeon.rooms.find(r=>r.type==="boss").id);p.hp=0;update(.016)');
 assert.equal(run('villageState.active'),true);
 assert.equal(run('guardianQuest'),'active');
 assert.equal(run('walletGold'),0);
});

test('Si la sauvegarde échoue, l’acceptation ou la récompense sont annulées sans crédit en double', () => {
 const data=new Map(),{run}=boot(data,undefined,undefined,true);
 const save=Map.prototype.set.bind(data);
 data.set=()=>{throw new Error('test quota');};
 run('openQuest()');
 assert.match(run('advanceGuardianQuest()'),/Sauvegarde indisponible/);
 assert.equal(run('guardianQuest'),'offered');
 data.set=save;
 assert.equal(run('advanceGuardianQuest()'),'Quête acceptée.');
 run('closeQuest()');
 defeatGuardianForQuest(run);
 run('enterVillage();openQuest()');
 data.set=()=>{throw new Error('test quota');};
 assert.match(run('advanceGuardianQuest()'),/Sauvegarde indisponible/);
 assert.equal(run('walletGold'),0);
 assert.equal(run('guardianQuest'),'ready');
 data.set=save;
 assert.match(run('advanceGuardianQuest()'),/Tu reçois 30/);
 assert.equal(boot(data).run('walletGold'),30);
});

test('La bourse pleine garde la récompense à réclamer et les anciennes sauvegardes restent compatibles', () => {
 const data=new Map([['brumelande.inventory.v1',JSON.stringify({items:[],equipped:1,gold:999990})]]);
 const {run}=boot(data,undefined,undefined,true);
 assert.equal(run('guardianQuest'),'offered');
 assert.equal(run('weapon'),1);
 run('openQuest();advanceGuardianQuest();closeQuest()');
 defeatGuardianForQuest(run);
 run('enterVillage();openQuest()');
 assert.match(run('advanceGuardianQuest()'),/bourse est pleine/);
 assert.equal(run('guardianQuest'),'ready');
 assert.equal(run('walletGold'),999990);
});

test('Le dialogue de la doyenne est réservé au village, bloque les autres panneaux et rend le focus', () => {
 const {run,element,ctx}=boot(new Map(),undefined,undefined,true);
 run('openForge()');
 assert.equal(run('openQuest()'),false);
 run('closeForge();openQuest()');
 assert.equal(ctx.document.activeElement.id,'closeQuest');
 assert.equal(element('dungeonPanel').inert,true);
 assert.equal(run('openBag()'),false);
 assert.equal(run('openMarket()'),false);
 assert.equal(run('openForge()'),false);
 assert.equal(run('enterDungeon(5)'),false);
 assert.equal(run('enterArena()'),false);
 element('quest').onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});
 assert.equal(ctx.document.activeElement.id,'questButton');
 assert.equal(element('quest').hidden,true);
 assert.equal(element('dungeonPanel').inert,false);
 run('enterDungeon(5)');
 assert.equal(element('questButton').hidden,true);
 assert.equal(run('openQuest()'),false);
});

function stepInto(run,passageExpression,touch=false,tangent=0){
 run(`{
  const d=${passageExpression};
  p.x=d.dx?d.threshold-2*d.dx:d.x+${tangent};
  p.y=d.dy?d.threshold-2*d.dy:d.y+${tangent};
  jx=${touch}?d.dx:0;jy=${touch}?d.dy:0;
  keys=${touch}?{}:{ArrowRight:d.dx>0,ArrowLeft:d.dx<0,ArrowDown:d.dy>0,ArrowUp:d.dy<0};
  update(.04);
 }`);
}

// Steer with the actual touch handlers, keeping the same pointer until the route finishes.
function walkVillagePath(run,points,id=87){
 run(`{
  const path=${JSON.stringify(points)},joy=$('joy');
  joy.onpointerdown({button:0,pointerType:'touch',pointerId:${id},clientX:50,clientY:50,currentTarget:joy});
  for(const [x,y] of path){
   let frames=0;
   while(villageState.active&&Math.hypot(p.x-x,p.y-y)>2.6&&frames++<130){
    const dx=x-p.x,dy=y-p.y,k=40/Math.hypot(dx,dy);
    joy.onpointermove({pointerId:${id},clientX:50+dx*k,clientY:50+dy*k});update(.02);
   }
   if(frames>=130)throw Error('Trajet bloqué vers '+x+','+y+' depuis '+p.x+','+p.y);
   if(!villageState.active)break;
  }
  joy.onpointerup({pointerId:${id}});
 }`);
}
const mainTrail=[[413,320],[503,292],[576,279],[623,269],[671,254],[718,224],[782,184],[853,170],[903,135],[916,122],[943,122]];
function approachVillageElder(run,viaBridge=false){
 walkVillagePath(run,viaBridge?[[915,122],...mainTrail.slice(0,-2).reverse(),[343,311],[318,295]]:[[425,279],[349,278],[319,289]]);
 assert.equal(run('nearVillageElder()'),true);
}
test('Le sentier franchit le pont au joystick et raccorde la Lisière sans changer d’écran', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 const fades=recordSceneFades(element);
 walkVillagePath(run,mainTrail);
 assert.equal(run('forestState.active&&forestState.index===0&&!villageState.active&&!dungeon.active'),true);
 assert.equal(element('attack').disabled,true);
 assert.equal(element('questButton').hidden,true);
 assert.match(element('forestGuide').textContent,/Village.*Sous-bois/);
 assert.equal(fades.length,0);
});
function crossForestDivide(run,touch=true,south=true){
 run(`{
  p.x=439;p.y=forestMap.divide+${south?-2:2};
  joyStop();jx=0;jy=${touch?(south?1:-1):0};
  keys=${touch?'{}':south?'{ArrowDown:true}':'{ArrowUp:true}'};
  update(.04);
 }`);
}

test('La limite Lisière–Sous-bois se franchit dans les deux sens sans fondu ni remise à zéro', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 const calls=recordSceneFades(element);
 stepInto(run,'villagePassages.find(d=>d.scene==="forest")',true);
 run('p.hp=83;charge=57');
 crossForestDivide(run,true,true);
 assert.equal(run('forestState.index'),1);
 assert.equal(run('p.x'),439);
 assert.equal(run('p.y'),463);
 assert.equal(run('p.hp'),83);
 assert.equal(run('jy'),1);
 assert.ok(run('charge')>57&&run('charge')<100);
 assert.match(element('dungeonInfo').textContent,/Sous-bois/);
 crossForestDivide(run,false,false);
 assert.equal(run('forestState.index'),0);
 assert.equal(run('p.y'),457);
 assert.match(element('dungeonInfo').textContent,/Lisière/);
 assert.equal(calls.length,0);
});

test('Seule la Clairière conserve une transition depuis le grand sentier',()=>{
 const {run,element}=boot(new Map(),undefined,undefined,true);
 const calls=recordSceneFades(element);
 walkToClearing(run);
 assert.equal(run('forestState.index'),2);
 assert.equal(run('p.x'),108);
 stepInto(run,'forestPassages().find(d=>d.to===1)',true);
 assert.equal(run('forestState.index'),1);
 assert.equal(run('p.x'),876);
 assert.equal(run('p.y'),665);
 assert.equal(run('forestPassages().some(d=>atPassage(d,p.x,p.y))'),false);
 stepInto(run,'forestPassages().find(d=>d.to===-1)',true);
 assert.equal(run('forestState.active'),false);
 assert.equal(run('villageState.active'),true);
 assert.equal(run('p.x'),937);
 assert.equal(run('p.y'),122);
 assert.equal(run('jx'),-1);
 assert.equal(run('jy'),0);
 assert.equal(element('forestGuide').hidden,true);
 assert.equal(element('merchantButton').hidden,false);
 assert.equal(calls.length,2);
});

test('En forêt, le sac fonctionne, les murs restent fermés et aucun combat ne commence', () => {
 const {run}=boot(new Map(),undefined,undefined,true);
 run('enterForest();attack();dodge();update(.04)');
 assert.equal(run('es.length'),0);
 assert.equal(run('slash'),0);
 assert.equal(run('roll'),0);
 assert.equal(run('openQuest()'),false);
 assert.equal(run('openBag()'),true);
 crossForestDivide(run);
 assert.equal(run('forestState.index'),0);
 run('closeBag()');
 stepInto(run,'forestPassages().find(d=>d.to===-1)',true,110);
 assert.equal(run('villageState.active'),false);
 run('p.x=300;p.y=170;jx=1;jy=0;update(.05)');
 assert.ok(run('p.x')>300);
});

test('La Lisière et le Sous-bois partagent un décor en cache, la Clairière garde le sien', () => {
 const {run,drawCalls}=boot(new Map(),undefined,undefined,true);
 run('enterForest();draw();draw()');
 const world=drawCalls.find(d=>d[0]?.width===1920&&d[0].height===1920)?.[0];
 assert.ok(world);
 crossForestDivide(run);
 run('draw()');
 assert.equal(run('paintedWoodland.size'),1);
 assert.deepEqual(drawCalls.filter(d=>d[0]===world).at(-1).slice(1),[0,0,960,960]);
 stepInto(run,'forestPassages().find(d=>d.to===2)',true);
 run('draw()');
 assert.equal(run('paintedWoodland.size'),2);
 assert.equal(run('paintedWoodland.get(2).width'),1280);
});

test('La caméra suit les deux axes en pixels entiers, sans sortir du décor',()=>{
 const {run}=boot(new Map(),undefined,undefined,true);
 assert.equal(run('JSON.stringify(overworldCamera(24,60))'),'{"x":0,"y":0}');
 assert.equal(run('JSON.stringify(overworldCamera(419.6,401.3))'),'{"x":170,"y":156}');
 assert.equal(run('JSON.stringify(overworldCamera(1880,957))'),'{"x":1260,"y":604}');
});

test('Les troncs de la grande carte bloquent le héros en coordonnées monde',()=>{
 const {run}=boot(new Map(),undefined,undefined,true);
 run('enterForest();const [tx,ty,tk]=forestMap.trees.find(([x,y])=>x>680&&x<900&&y>500&&y<800);p.x=tx-9*tk-2;p.y=ty;jx=1;jy=0;update(.04)');
 assert.ok(run('tx>640&&p.x===tx-9*tk-2&&blockedByForestTree(tx,ty)'));
});

test('Le sprite de la Doyenne conserve une palette commune avec le portrait et est mis en cache', () => {
 const {run,drawCalls}=boot(new Map(),undefined,undefined,true);
 assert.equal(run('elderSprite'),null);
 run('draw();draw()');
 const sprites=drawCalls.filter(d=>d[0]&&d[0].width===32&&d[0].height===40);
 assert.equal(sprites.length,2);
 assert.equal(sprites[0][0],sprites[1][0]);
 assert.deepEqual(sprites[0].slice(1),[280,227]);
 const paints=JSON.parse(run(`JSON.stringify([paintElderSprite,paintElderPortrait].map(paint=>{
  const colors=[];
  paint({fillRect(){colors.push(this.fillStyle)}});
  return [...new Set(colors)];
 }))`));
 for(const color of ['#ead094','#ebbea0','#e7e5cd','#527f79'])assert.ok(paints.every(p=>p.includes(color)));
 assert.ok(paints.every(p=>p.length>12));
});

test('Le portrait de dialogue est accessible et se dessine une fois, sans modifier la quête', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 assert.match(html,/id="elderPortrait" width="64" height="64" role="img" aria-label="Portrait de la Doyenne"/);
 assert.equal(run('elderPortraitReady'),false);
 assert.equal(run('openQuest()'),true);
 assert.equal(run('elderPortraitReady'),true);
 assert.equal(element('questAction').textContent,'Accepter la quête');
 assert.equal(run('guardianQuest'),'offered');
 run('closeQuest();openQuest()');
 assert.equal(run('elderPortraitReady'),true);
 assert.equal(run('walletGold'),0);
 assert.equal(run('advanceGuardianQuest()'),'Quête acceptée.');
});

function startForestQuest(run, element){
 assert.equal(element('questButton').onclick(),true);
 element('forestQuestAction').onclick();
 assert.equal(element('forestQuestStatus').textContent,'Quête acceptée.');
 element('closeQuest').onclick();
 assert.equal(run('forestQuest'),'active');
}
function walkToClearing(run){
 stepInto(run,'villagePassages.find(d=>d.scene==="forest")',true);
 stepInto(run,'forestPassages().find(d=>d.to===2)',true);
 run('joyStop();keys={}');
 assert.equal(run('forestRoom().name'),'Clairière');
}
function walkHomeFromClearing(run){
 stepInto(run,'forestPassages().find(d=>d.to===1)',true);
 stepInto(run,'forestPassages().find(d=>d.to===-1)',true);
 assert.equal(run('villageState.active'),true);
 approachVillageElder(run,true);
}
function defeatForestGuardian(run,element){
 // Isolate damage and the finishing hit from the attack timing tests.
 for(let i=0;i<8&&run('forestBattle()');i++){
  run('const b'+i+' = forestState.boss;p.x=b'+i+'.x-36;p.y=b'+i+'.y;p.a=0;charge=100;slash=0');
  element('attack').onpointerdown({pointerId:12});element('attack').onpointerup();
 }
 assert.equal(run('forestQuest'),'ready');
}

test('La clairière est paisible avant la quête et le sentier reste toujours paisible', () => {
 const data=new Map([['brumelande.inventory.v1',JSON.stringify({items:[],equipped:0,gold:14,guardianQuest:'claimed'})]]);
 let {run,element}=boot(data,undefined,undefined,true);
 assert.equal(run('forestQuest'),'offered');
 walkToClearing(run);
 assert.equal(run('forestState.boss'),null);
 assert.equal(element('attack').disabled,true);
 walkHomeFromClearing(run);
 startForestQuest(run,element);
 assert.equal(run('guardianQuest'),'claimed');
 ({run,element}=boot(data,undefined,undefined,true));
 assert.equal(run('forestQuest'),'active');
 stepInto(run,'villagePassages.find(d=>d.scene==="forest")',true);
 assert.equal(run('forestState.boss'),null);
 crossForestDivide(run);assert.equal(run('forestRoom().name'),'Sous-bois');
 assert.equal(run('forestState.boss'),null);
 stepInto(run,'forestPassages().find(d=>d.to===2)',true);assert.equal(run('forestRoom().name'),'Clairière');
 assert.ok(run('forestBattle()'));
 assert.equal(element('attack').disabled,false);
 assert.equal(element('dodge').disabled,false);
 assert.equal(element('potion').hidden,true);
 assert.equal(element('restart').onclick(),false);
 assert.equal(run('openBag()'),false);
 assert.match(element('forestGuide').textContent,/Repli.*Sous-bois/);
});

test('Le gardien télégraphie un balayage directionnel puis un coup circulaire, avec une seule touche par frappe', () => {
 const {run,element,ctx}=boot(new Map(),undefined,undefined,true);
 startForestQuest(run,element);walkToClearing(run);
 run('p.x=forestState.boss.x-42;p.y=forestState.boss.y');
 for(let i=0;i<24;i++)run('update(.04)');
 assert.equal(run('forestState.boss.mode'),'wind');
 assert.equal(run('forestState.boss.move'),0);
 assert.equal(run('p.hp'),100);
 for(let i=0;i<6;i++)run('update(.04)');
 assert.equal(run('p.hp'),100);
 run('p.x=forestState.boss.x+41');
 // The locked direction does not follow the player.
 for(let i=0;i<16;i++)run('update(.04)');
 assert.equal(run('forestState.boss.mode'),'strike');
 assert.equal(run('p.hp'),100);
 for(let i=0;i<40;i++)run('update(.04)');
 assert.equal(run('forestState.boss.mode'),'wind');
 assert.equal(run('forestState.boss.move'),1);
 assert.equal(run('p.hp'),100);
 ctx.document.hidden=true;
 for(let i=0;i<30;i++)run('update(.04)');
 assert.equal(run('forestState.boss.mode'),'wind');
 assert.equal(run('p.hp'),100);
 ctx.document.hidden=false;
 for(let i=0;i<30&&run('forestState.boss.mode')==='wind';i++)run('update(.04)');
 assert.equal(run('p.hp'),78);
 assert.equal(run('forestState.boss.mode'),'strike');
 for(let i=0;i<8;i++)run('update(.04)');
 assert.equal(run('p.hp'),78);
});

test('Sortir du cercle ou esquiver évite le coup au sol, avec les commandes mobiles et clavier', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 startForestQuest(run,element);walkToClearing(run);
 run('p.x=forestState.boss.x-82;p.y=forestState.boss.y;Object.assign(forestState.boss,{mode:"wind",move:1,time:.03});update(.04)');
 assert.equal(run('p.hp'),100);
 run('p.x=forestState.boss.x-36;p.a=Math.PI;Object.assign(forestState.boss,{mode:"wind",move:1,time:.05})');
 element('dodge').onpointerdown();
 run('update(.04);update(.04)');
 assert.equal(run('p.hp'),100);
 assert.ok(run('p.x<forestState.boss.x-36'));
 assert.ok(run('cd>0'));
 run('p.a=0;p.x=forestState.boss.x-40;p.y=forestState.boss.y;charge=100');
 run('onkeydown({key:" "});onkeyup({key:" "})');
 assert.equal(run('forestState.boss.hp'),124);
});

test('Le repli par le sous-bois reste ouvert : le gardien revient intact, sans modifier la quête', () => {
 const {run,element}=boot(new Map(),undefined,undefined,true);
 startForestQuest(run,element);walkToClearing(run);
 run('forestState.boss.hp=51;p.hp=76');
 stepInto(run,'forestRoom().exits[0]',true);
 assert.equal(run('forestRoom().name'),'Sous-bois');
 assert.equal(run('p.hp'),76);
 assert.equal(run('forestBattle()'),false);
 assert.equal(element('attack').disabled,true);
 stepInto(run,'forestPassages().find(d=>d.to===2)',true);
 assert.equal(run('forestState.boss.hp'),144);
 assert.equal(run('forestQuest'),'active');
 assert.equal(run('walletGold'),0);
});

test('Une défaite renvoie près du pont du village sans perte d’or, d’arme ni de quête', () => {
 const data=new Map([['brumelande.inventory.v1',JSON.stringify({items:[],equipped:1,gold:65,guardianQuest:'ready',starterForge:[0,1]})]]);
 const {run,element}=boot(data,undefined,undefined,true);
 startForestQuest(run,element);walkToClearing(run);
 run('p.hp=15;p.x=forestState.boss.x-45;p.y=forestState.boss.y;Object.assign(forestState.boss,{mode:"wind",move:0,angle:Math.PI,time:.02});update(.04)');
 assert.equal(run('villageState.active'),true);
 assert.equal(run('forestState.boss'),null);
 assert.equal(run('p.hp'),100);
 assert.equal(run('p.y'),run('villagePassages[2].spawnY'));
 assert.equal(run('weapon'),1);
 assert.equal(run('ws[1].forge'),1);
 assert.equal(run('walletGold'),65);
 assert.equal(run('forestQuest'),'active');
 assert.equal(run('guardianQuest'),'ready');
 assert.match(element('dungeonInfo').textContent,/sans pénalité/);
});

test('La victoire se sauvegarde, laisse la clairière paisible et paie 45 pièces une seule fois chez la Doyenne', () => {
 const data=new Map();
 let {run,element}=boot(data,undefined,undefined,true);
 startForestQuest(run,element);walkToClearing(run);
 run('p.x=forestState.boss.x-32;p.y=forestState.boss.y;p.a=Math.PI;attack()');
 assert.equal(run('forestState.boss.hp'),144,'Une attaque dans le dos du joueur ne touche pas');
 defeatForestGuardian(run,element);
 assert.equal(run('walletGold'),0);
 assert.match(element('forestGuide').textContent,/Retourne voir la Doyenne/);
 assert.equal(element('attack').disabled,true);
 walkHomeFromClearing(run);
 ({run,element}=boot(data,undefined,undefined,true));
 assert.equal(run('forestQuest'),'ready');
 walkToClearing(run);assert.equal(run('forestBattle()'),false);walkHomeFromClearing(run);
 assert.match(element('questButton').attrs['aria-label'],/récompense disponible/);
 element('questButton').onclick();
 assert.equal(element('forestQuestAction').textContent,'Recevoir 45 pièces d’or');
 element('forestQuestAction').onclick();element('forestQuestAction').onclick();
 assert.equal(run('walletGold'),45);
 assert.equal(run('forestQuest'),'claimed');
 assert.equal(run('guardianQuest'),'offered');
 assert.equal(element('forestQuestAction').hidden,true);
 ({run,element}=boot(data,undefined,undefined,true));
 assert.equal(run('walletGold'),45);
 assert.equal(run('forestQuest'),'claimed');
 walkToClearing(run);assert.equal(run('forestBattle()'),false);
});

test('Un échec de sauvegarde ne consomme ni la quête de la forêt ni sa récompense', () => {
 const data=new Map();const {run,element}=boot(data,undefined,undefined,true);
 const save=Map.prototype.set.bind(data);
 data.set=()=>{throw new Error('test quota');};
 run('openQuest()');
 assert.match(run('advanceQuest(true)'),/Sauvegarde indisponible/);
 assert.equal(run('forestQuest'),'offered');
 data.set=save;
 assert.equal(run('advanceQuest(true)'),'Quête acceptée.');
 run('closeQuest()');walkToClearing(run);defeatForestGuardian(run,element);walkHomeFromClearing(run);
 run('openQuest()');
 data.set=()=>{throw new Error('test quota');};
 assert.match(run('advanceQuest(true)'),/Sauvegarde indisponible/);
 assert.equal(run('forestQuest'),'ready');
 assert.equal(run('walletGold'),0);
 data.set=save;
 assert.equal(run('advanceQuest(true)'),'Tu reçois 45 pièces d’or. +12 XP.');
 assert.equal(boot(data).run('walletGold'),45);
});

test('Le gardien possède un sprite pixel art mis en cache et deux annonces graphiques distinctes', () => {
 const {run,element,drawCalls}=boot(new Map(),undefined,undefined,true);
 startForestQuest(run,element);walkToClearing(run);
 run('Object.assign(forestState.boss,{mode:"wind",move:0});draw()');
 run('Object.assign(forestState.boss,{mode:"wind",move:1});draw()');
 const sprites=drawCalls.filter(([c])=>c.width===84&&c.height===72);
 assert.equal(sprites.length,2);
 assert.equal(sprites[0][0],sprites[1][0]);
 assert.ok(run('forestMoves[0].half<Math.PI&&forestMoves[1].half===Math.PI'));
});

function caveSave(forestQuest='ready', extra={}){
 return new Map([['brumelande.inventory.v1',JSON.stringify({items:[],equipped:0,forestQuest,...extra})]]);
}
function walkIntoRootCave(run,touch=true){
 walkToClearing(run);
 stepInto(run,'forestPassages().find(d=>d.scene==="cave")',touch);
 assert.equal(run('inRootCave()'),true);
 assert.equal(run('dungeonRoom().type'),'entrance');
}
function clearCaveCombat(run){
 // Isolate progression from combat balance; use the actual finishing-hit path.
 run('p.x=320;p.y=193;p.a=0;for(const e of es){e.x=350;e.y=193;e.hp=1}charge=100;slash=0;attack();joyStop();keys={}');
 assert.equal(run('dungeon.cleared'),true);
}
function cavePass(run,id,touch=true){
 stepInto(run,'dungeon.passages.find(d=>d.id===('+id+'))',touch);
}

test('À pied vers la grotte : le passage à l’est s’ouvre uniquement après la victoire, avant la récompense', () => {
 const data=caveSave('offered');
 let {run,element}=boot(data,undefined,undefined,true);
 walkToClearing(run);
 assert.equal(run('forestPassages().length'),1);
 assert.equal(run('enterRootCave(34)'),false);
 walkHomeFromClearing(run);
 startForestQuest(run,element);walkToClearing(run);
 stepInto(run,'caveEntrance',true);
 assert.equal(run('forestBattle()'),true);
 assert.equal(run('dungeon.active'),false);
 defeatForestGuardian(run,element);
 assert.match(element('forestGuide').textContent,/Grotte des racines/);
 assert.equal(run('forestQuest'),'ready');
 assert.equal(run('walletGold'),0);
 // Same direction, but outside the marked opening.
 stepInto(run,'caveEntrance',true,-100);
 assert.equal(run('inRootCave()'),false);
 stepInto(run,'caveEntrance',true,20);
 assert.equal(run('inRootCave()'),true);
 assert.equal(run('forestState.active'),false);
 assert.equal(element('restart').disabled,true);
 assert.equal(element('restart').onclick(),false);
 assert.equal(element('village').onclick(),false);
 assert.equal(element('dungeon').hidden,true);
 assert.equal(element('potion').hidden,false);
 assert.equal(run('dungeon.passages.some(d=>atPassage(d,p.x,p.y))'),false);
 assert.match(element('dungeonInfo').textContent,/Grotte · Seuil/);
 ({run}=boot(data,undefined,undefined,true));
 walkIntoRootCave(run,false);
});

test('Les graines produisent une grotte courte connectée avec un détour optionnel et aucun passage ambigu', () => {
 const {run}=boot();
 assert.equal(run(`(()=>{
  const layouts=new Set();
  for(let seed=1;seed<=240;seed++){
   const r=dungeonGenerator(Math.imul(seed,2654435761),'cave');
   layouts.add(caveLayout(r));
   if(r.length<6||r.length>7||new Set(r.map(i=>i.x+','+i.y)).size!==r.length)return 'geometry';
   const visited=new Set(),reach=id=>{
    if(visited.has(id))return;visited.add(id);
    for(const to of r[id].links){
     const n=r[to],cur=r[id];
     if(Math.abs(n.x-cur.x)+Math.abs(n.y-cur.y)!==1||!n.links.includes(id))throw Error('link');
     reach(to);
    }
   };
   reach(0);
   if(visited.size!==r.length||r.filter(x=>x.type==='treasure').length!==1)return 'connected';
   const boss=r.find(x=>x.type==='boss'), chest=r.find(x=>x.type==='treasure');
   if(boss.detour||!chest.detour||!r[chest.back].detour||r[r[chest.back].back].spur!==chest.back)return 'detour';
   if(r.filter(x=>x.type==='boss').length!==1)return 'boss';
   let id=0;
   while(r[id].next!==null){id=r[id].next;if(r[id].detour)return 'main';}
   if(id!==boss.id)return 'boss not reachable by main path';
  }
  return layouts.size>20?'ok':'too repetitive';
 })()`),'ok');
});

test('Une nouvelle expédition change le plan même si le tirage aléatoire se répète', () => {
 const {run}=boot(caveSave('claimed'),undefined,undefined,true);
 walkToClearing(run);
 run('const oldRandomCave=Math.random;Math.random=()=>.27');
 try{
  stepInto(run,'caveEntrance',true);
  const a=run('caveLayout(dungeon.rooms)');
  cavePass(run,'null');
  assert.equal(run('forestState.active'),true);
  stepInto(run,'caveEntrance',true);
  assert.notEqual(run('caveLayout(dungeon.rooms)'),a);
  assert.equal(run('dungeon.rooms.filter(r=>r.visited).length'),1);
 }finally{run('Math.random=oldRandomCave');}
});

test('Le repli reste ouvert depuis un combat, mais pas la suite, et ne restaure ni les PV ni la potion', () => {
 const {run,element}=boot(caveSave(),undefined,undefined,true);
 walkToClearing(run);
 run('p.hp=64');
 stepInto(run,'caveEntrance',true);
 assert.equal(run('p.hp'),64);
 cavePass(run,'dungeonRoom().next');
 assert.equal(run('dungeon.cleared'),false);
 const first=run('dungeon.index');
 assert.match(element('passageHint').textContent,/retour reste ouvert/);
 assert.match(element('mapTiles').attrs['aria-label'],/Passages ouverts.*Retour/);
 cavePass(run,'dungeonRoom().next');
 assert.equal(run('dungeon.index'),first);
 run('joyStop();keys={};p.hp=54');
 assert.equal(run('drinkPotion()'),true);
 run('p.hp=69');cavePass(run,'dungeonRoom().back',false);
 assert.equal(run('dungeon.index'),0);
 assert.equal(run('dungeon.rooms['+first+'].cleared'),false);
 cavePass(run,'null');
 assert.equal(run('forestState.active'),true);
 assert.equal(run('forestState.index'),2);
 assert.equal(run('dungeon.active'),false);
 assert.equal(run('p.x'),532);
 assert.equal(run('p.hp'),69);
 assert.equal(run('dungeon.potionReady'),false);
 assert.equal(element('potion').hidden,true);
 stepInto(run,'caveEntrance',false);
 assert.equal(run('dungeon.potionReady'),false);
 assert.equal(run('p.hp'),69);
});

test('Le détour donne une fois son coffre, le scarabée a son butin, et la quête des ruines reste indépendante', () => {
 const data=caveSave('claimed',{gold:12,guardianQuest:'active'});
 const {run,element}=boot(data,undefined,undefined,true);
 walkIntoRootCave(run);
 cavePass(run,'dungeonRoom().next');clearCaveCombat(run);
 if(run('dungeonRoom().spur===null')){cavePass(run,'dungeonRoom().next');clearCaveCombat(run);}
 cavePass(run,'dungeonRoom().spur');clearCaveCombat(run);
 cavePass(run,'dungeonRoom().next');
 assert.equal(run('dungeonRoom().type'),'treasure');
 assert.equal(element('door').onclick(),true);
 const gold=run('walletGold');assert.ok(gold>12);
 assert.equal(element('door').onclick(),false);
 assert.equal(run('walletGold'),gold);
 assert.equal(run('ws.length'),3);
 cavePass(run,'dungeonRoom().back');
 cavePass(run,'dungeonRoom().back');
 for(let i=0;i<4&&run('dungeonRoom().type!=="boss"');i++){
  cavePass(run,'dungeonRoom().next');
  if(run('dungeonRoom().type!=="boss"&&!dungeon.cleared'))clearCaveCombat(run);
 }
 assert.equal(run('dungeonRoom().type'),'boss');
 assert.equal(run('es[0].rootBoss'),true);
 assert.match(element('dungeonInfo').textContent,/Scarabée des racines/);
 cavePass(run,'null');
 assert.equal(run('inRootCave()'),true,'La sortie du boss reste fermée tant qu’il vit');
 clearCaveCombat(run);
 assert.equal(run('guardianQuest'),'active');
 assert.equal(run('forestQuest'),'claimed');
 const pv=run('p.hp');
 cavePass(run,'null');
 assert.equal(run('dungeon.finished'),true);
 assert.equal(run('forestRoom().name'),'Clairière');
 assert.equal(run('p.hp'),pv);
 assert.match(element('forestGuide').textContent,/Grotte terminée !.*Lance du Scarabée/);
 assert.equal(run('ws.length'),4);
 assert.equal(run('walletGold'),gold);
 assert.equal(boot(data).run('ws.length'),4);
});

test('Une défaite dans la grotte conserve le coffre déjà acquis et ramène près de la forêt au village', () => {
 const data=caveSave('ready',{gold:71,guardianQuest:'offered'});
 const {run,element}=boot(data,undefined,undefined,true);
 walkIntoRootCave(run);
 cavePass(run,'dungeonRoom().next');
 run('dungeon.potionReady=false;p.hp=0;update(.016)');
 assert.equal(run('villageState.active'),true);
 assert.equal(run('p.hp'),100);
 assert.equal(run('p.y'),run('villagePassages[2].spawnY'));
 assert.equal(run('dungeon.potionReady'),true);
 assert.equal(run('walletGold'),71);
 assert.equal(run('forestQuest'),'ready');
 assert.match(element('dungeonInfo').textContent,/sans pénalité/);
});

test('Le décor de la grotte est propre à chaque salle et le donjon des ruines ne prend pas ses règles', () => {
 const {run,element}=boot(caveSave('claimed'),undefined,undefined,true);
 walkIntoRootCave(run);
 run('draw();draw()');
 assert.equal(run('artBacking.has("cave:entrance:")&&artBacking.size'),1);
 cavePass(run,'dungeonRoom().next');
 run('draw();draw()');
 assert.equal(run('artBacking.has("cave:entrance:")&&artBacking.size'),2);
 cavePass(run,'dungeonRoom().back');cavePass(run,'null');
 walkHomeFromClearing(run);
 stepInto(run,'villagePassages.find(d=>d.scene==="dungeon")',true);
 assert.equal(run('dungeon.region'),'ruins');
 assert.equal(run('dungeon.passages.some(d=>d.leaveCave)'),false);
 assert.equal(element('dungeon').hidden,false);
 cavePass(run,'dungeonRoom().next');
 assert.equal(run('dungeon.cleared'),false);
 const room=run('dungeon.index');cavePass(run,'dungeonRoom().back');
 assert.equal(run('dungeon.index'),room);
});

function reachScarab(run){
 walkIntoRootCave(run);
 for(let i=0;i<5&&run('dungeonRoom().type!=="boss"');i++){
  if(run('!dungeon.cleared'))clearCaveCombat(run);
  cavePass(run,'dungeonRoom().next');
 }
 assert.equal(run('dungeonRoom().type'),'boss');
 assert.ok(run('es[0].rootBoss'));
}
function leaveScarabWin(run){
 clearCaveCombat(run);
 cavePass(run,'null');
 assert.equal(run('forestState.active'),true);
}

test('La lance est garantie au premier retour victorieux par la sortie du Scarabée, une seule fois après recharge', () => {
 const data=caveSave('claimed');
 let {run,element}=boot(data,undefined,undefined,true);
 reachScarab(run);
 cavePass(run,'null');
 assert.equal(run('ownsScarabSpear()'),false);
 clearCaveCombat(run);
 assert.equal(run('ownsScarabSpear()'),false,'La victoire seule ne ramasse pas le butin');
 assert.match(element('passageHint').textContent,/sortie éclairée.*Lance du Scarabée/);
 cavePass(run,'dungeonRoom().back');
 assert.equal(run('ownsScarabSpear()'),false,'Revenir sur ses pas ne débloque pas le trophée');
 cavePass(run,'dungeonRoom().next');
 assert.equal(run('dungeonRoom().type'),'boss');
 cavePass(run,'null');
 assert.equal(run('ws[2].n'),'Lance du Scarabée');
 assert.equal(run('weapon'),0,'Le butin ne change pas l’arme équipée');
 assert.match(element('forestGuide').textContent,/Grotte terminée !.*Lance du Scarabée/);
 ({run,element}=boot(data,undefined,undefined,true));
 assert.equal(run('ownsScarabSpear()'),true);
 reachScarab(run);leaveScarabWin(run);
 assert.equal(run('ws.filter(isScarabSpear).length'),1);
 assert.equal(run('ws.length'),4);
 assert.match(element('forestGuide').textContent,/Grotte terminée !.*(Épée|Hache)/);
});

test('Les Ruines et le coffre ordinaire de la grotte ne donnent pas la lance', () => {
 const {run,element}=boot(caveSave('claimed'),undefined,undefined,true);
 run('enterDungeon(41);loadDungeonRoom(dungeon.rooms.find(r=>r.type==="boss").id)');
 clearCaveCombat(run);cavePass(run,'null');
 assert.equal(run('ownsScarabSpear()'),false);
 walkIntoRootCave(run);
 run('loadDungeonRoom(dungeon.rooms.find(r=>r.type==="treasure").id)');
 assert.equal(element('door').onclick(),true);
 assert.equal(run('ownsScarabSpear()'),false);
});

test('Un échec de sauvegarde laisse la sortie à réessayer et ne duplique pas la lance', () => {
 const data=caveSave('claimed');
 const {run,element}=boot(data,undefined,undefined,true);
 reachScarab(run);clearCaveCombat(run);
 const save=Map.prototype.set.bind(data);
 data.set=()=>{throw Error('quota');};
 cavePass(run,'null');
 assert.equal(run('inRootCave()'),true);
 assert.equal(run('dungeon.finished'),false);
 assert.equal(run('ownsScarabSpear()'),false);
 assert.match(element('passageHint').textContent,/Sauvegarde indisponible.*passage de retour/);
 data.set=save;
 cavePass(run,'null');
 assert.equal(boot(data).run('ws.filter(isScarabSpear).length'),1);
});

test('La lance conserve sa propre place si le sac est plein et ne peut pas être vendue', () => {
 const items=Array.from({length:200},(_,i)=>({n:'Arme '+i,kind:0,d:30,t:1,r:50,rarity:1}));
 const data=caveSave('claimed',{items,gold:100, equipped:201});
 let {run,element}=boot(data,undefined,undefined,true);
 reachScarab(run);leaveScarabWin(run);
 assert.equal(run('regularLootCount()'),200);
 assert.equal(run('ws.length'),203);
 assert.equal(run('ws[201].n'),'Arme 199');
 assert.equal(run('weapon'),201);
 ({run,element}=boot(data,undefined,undefined,true));
 run('openMarket()');
 assert.equal(run('sellMarketItem(202)'),'unavailable');
 assert.equal(run('buyMarketItem(0)'),'full');
 assert.match(element('marketSales').textContent,/Lance du Scarabée.*Non revendable/);
 run('closeMarket();grantLoot(true)');
 assert.equal(run('ws.length'),203);
 assert.equal(run('ws[202].n'),'Lance du Scarabée');
 assert.equal(run('ws[201].n'),'Arme 199');
});

test('La lance apparaît dans le sac, dans le changement rapide et dans la forge, et reste équipée au rechargement', () => {
 const data=caveSave('claimed',{gold:100});
 let {run,element}=boot(data,undefined,undefined,true);
 run('claimScarabSpear();openBag()');
 assert.match(element('items').textContent,/Lance du Scarabée.*Coup droit/);
 run('closeBag()');
 for(const name of ['Hache','Lance','Épée','Hache','Lance']){
  element('swap').onclick();
  assert.equal(element('swap').textContent,name);
 }
 run('openForge()');
 element('forgeUpgrade').onclick();
 assert.equal(run('weaponDamage(ws[weapon])'),26);
 ({run,element}=boot(data,undefined,undefined,true));
 assert.equal(run('weaponName(ws[weapon])'),'Lance du Scarabée +1');
 assert.equal(element('swap').textContent,'Lance');
 assert.equal(run('walletGold'),80);
});

test('L’attaque de la lance atteint plus loin et ignore les cibles de côté ou derrière, même chargée', () => {
 const {run,element}=boot();
 run('claimScarabSpear();equipItem(2);p.x=300;p.y=200;p.a=0;charge=100;es=[{x:374,y:209,hp:100},{x:350,y:220,hp:100},{x:268,y:201,hp:100},{x:385,y:200,hp:100}]');
 element('attack').onpointerdown({pointerId:6});element('attack').onpointerup();
 assert.equal(run('JSON.stringify(es.map(e=>e.hp))'),'[76,100,100,100]');
 run('p.x=300;p.y=200;p.a=0;charge=100;slash=0;hold=.7;es[0].x=374;es[0].y=209;attack()');
 assert.equal(run('JSON.stringify(es.map(e=>e.hp))'),'[33,100,100,57]');
 assert.equal(run('weaponHits(ws[0],74,0,0,false)'),false);
 assert.equal(run('weaponHits(ws[2],0,-70,-Math.PI/2,false)'),true);
 assert.equal(run('weaponHits(ws[2],13,-70,-Math.PI/2,true)'),false);
});

test('Dans le donjon et en forêt la lance utilise la même portée droite et son animation propre', () => {
 const {run}=boot(caveSave('active'),undefined,undefined,true);
 run('claimScarabSpear();equipItem(2);enterDungeon(30);dungeonTravel(dungeonRoom().next);p.x=320;p.y=193;p.a=0;charge=100;es=[{x:390,y:193,hp:100,max:100},{x:360,y:218,hp:100,max:100}];attack()');
 assert.equal(run('JSON.stringify(es.map(e=>e.hp))'),'[76,100]');
 assert.equal(run('heroMotion(0,0,false,0,.14,2).mode'),'spear');
 assert.equal(run('heroMotion(0,0,false,0,.14,2).turn'),0);
 assert.equal(run('strikeAngle'),0);
 assert.doesNotThrow(()=>run('p.a=1;draw()'));
 run('enterVillage();enterForest();loadForestRoom(2);p.x=forestState.boss.x-74;p.y=forestState.boss.y;p.a=0;charge=100;attack()');
 assert.equal(run('forestState.boss.hp'),120);
 run('p.a=Math.PI;charge=100;slash=0;hold=.7;attack()');
 assert.equal(run('forestState.boss.hp'),120);
 assert.doesNotThrow(()=>run('draw()'));
});

function waterSave(extra={}){
 return caveSave('claimed',{items:[{id:'scarab-spear',kind:2}],...extra});
}
function enterWaterByFoot(run,touch=true){
 stepInto(run,'waterGate',touch);
 assert.equal(run('inWaterSanctuary()'),true);
 assert.equal(run('dungeonRoom().type'),'entrance');
}
function reachWaterBoss(run){
 enterWaterByFoot(run);
 for(let i=0;i<5&&run('dungeonRoom().type!=="boss"');i++){
  if(run('!dungeon.cleared'))clearCaveCombat(run);
  cavePass(run,'dungeonRoom().next');
 }
 assert.ok(run('es[0].waterBoss'));
}

test('Le passage nord et l’indication de la Doyenne apparaissent après la première sortie gagnée de la Grotte', () => {
 const data=caveSave('claimed');
 let {run,element}=boot(data,undefined,undefined,true);
 assert.equal(run('openVillagePassages().length'),3);
 assert.equal(run('enterWaterSanctuary(42)'),false);
 stepInto(run,'waterGate',true);
 assert.equal(run('villageState.active'),true);
 reachScarab(run);leaveScarabWin(run);walkHomeFromClearing(run);
 assert.equal(run('openVillagePassages().length'),4);
 assert.match(element('villageGuide').textContent,/↑ Sanctuaire/);
 element('questButton').onclick();
 assert.equal(element('waterQuestHint').hidden,false);
 assert.match(element('waterQuestHint').textContent,/nord du village/);
 assert.equal(run('enterWaterSanctuary(42)'),false,'Le dialogue est modal');
 element('closeQuest').onclick();
 stepInto(run,'waterGate',true,105);
 assert.equal(run('villageState.active'),true,'Le mur reste fermé loin de l’entrée');
 ({run,element}=boot(data,undefined,undefined,true));
 enterWaterByFoot(run);
 assert.match(element('dungeonInfo').textContent,/Sanctuaire · Seuil/);
 assert.equal(element('restart').disabled,true);
 assert.equal(element('dungeon').hidden,true);
 assert.equal(run('dungeon.passages.some(d=>atPassage(d,p.x,p.y))'),false);
});

test('Le Sanctuaire varie à chaque tentative et le repli physique depuis un combat revient au nord du village', () => {
 const {run,element}=boot(waterSave(),undefined,undefined,true);
 run('const beforeWaterMath=Math.random;Math.random=()=>.323');
 try{
  enterWaterByFoot(run,false);
  const a=run('caveLayout(dungeon.rooms)');
  assert.equal(run('dungeon.rooms.filter(r=>r.type==="treasure").length'),1);
  cavePass(run,'dungeonRoom().next');
  assert.match(element('dungeonInfo').textContent,/Galerie inondée/);
  const id=run('dungeon.index');
  assert.equal(run('dungeon.cleared'),false);
  assert.match(element('mapTiles').attrs['aria-label'],/Passages ouverts.*Retour/);
  cavePass(run,'dungeonRoom().next');
  assert.equal(run('dungeon.index'),id);
  cavePass(run,'dungeonRoom().back');cavePass(run,'null');
  assert.equal(run('villageState.active'),true);
  assert.equal(run('p.x'),run('waterGate.spawnX'));assert.equal(run('p.y'),run('waterGate.spawnY'));
  enterWaterByFoot(run);
  assert.notEqual(run('caveLayout(dungeon.rooms)'),a);
  assert.equal(run('dungeon.rooms.filter(r=>r.visited).length'),1);
 }finally{run('Math.random=beforeWaterMath');}
});

test('La charge de la Tortue verrouille sa direction, laisse esquiver sur le côté et ne frappe qu’une fois', () => {
 const {run,element}=boot(waterSave(),undefined,undefined,true);
 reachWaterBoss(run);
 run('joyStop();keys={};const turtle=es[0];p.x=turtle.x+100;p.y=turtle.y;update(1.16)');
 assert.equal(run('turtle.phase'),'wind');
 assert.equal(run('p.hp'),run('playerMaxHp()'));
 assert.match(element('passageHint').textContent,/Quitte la ligne/);
 run('p.y=turtle.y+30;update(.7)');
 assert.equal(run('turtle.phase'),'wind');
 assert.equal(run('turtle.angle'),0);
 assert.equal(run('turtle.x'),320);
 run('update(.25);for(let i=0;i<18;i++)update(.04)');
 assert.equal(run('turtle.phase'),'open');
 assert.equal(run('p.hp'),run('playerMaxHp()'));
 assert.match(element('passageHint').textContent,/Flancs ouverts/);

 run('turtle.phase="guard";turtle.time=.02;p.x=turtle.x-67;p.y=turtle.y;update(.03);update(.98)');
 assert.equal(run('turtle.phase'),'charge');
 for(let i=0;i<18;i++)run('update(.04)');
 assert.equal(run('p.hp'),run('playerMaxHp()')-18);
 assert.equal(run('turtle.contact'),true);
 assert.equal(run('turtle.phase'),'open');
 assert.doesNotThrow(()=>run('draw()'));
});

test('En pause la ligne ne progresse pas ; l’esquive peut traverser une charge sans prendre de dégâts', () => {
 const {run,element}=boot(waterSave(),undefined,undefined,true);
 reachWaterBoss(run);
 const hpBefore=run('p.hp');
 run('keys={};joyStop();const turtle=es[0];p.x=turtle.x+38;p.y=turtle.y;update(1.16);update(.95)');
 assert.equal(run('turtle.phase'),'charge');
 run('paused=true;update(.04)');
 assert.equal(run('turtle.travel'),0);
 run('paused=false;p.a=-Math.PI/2');
 element('dodge').onpointerdown();
 run('for(let i=0;i<19;i++)update(.04)');
 assert.equal(run('p.hp'),hpBefore);
 assert.equal(run('turtle.phase'),'open');
});

for(const [kind,name] of [[0,'l’épée'],[1,'la hache'],[2,'la lance']])test('La Tortue peut être vaincue avec '+name+' en frappant son flanc au bon moment', () => {
 const data=waterSave({gold:81,guardianQuest:'active',equipped:kind});
 const {run,element}=boot(data,undefined,undefined,true);
 reachWaterBoss(run);
 const hpBefore=run('p.hp');
 assert.equal(run('weapon'),kind);
 run('keys={};joyStop();const turtle=es[0];p.x=turtle.x+37;p.y=turtle.y;p.a=Math.PI;charge=100;attack()');
 assert.equal(run('turtle.hp'),144,'La carapace résiste pendant la garde');
 cavePass(run,'null');
 assert.equal(run('inWaterSanctuary()'),true);
 run('keys={};joyStop();');
 for(let i=0;i<8&&run('!dungeon.cleared');i++){
  // Observe the actual charge finish, avoiding its path and repositioning to the flank.
  run('if(turtle.phase!=="guard")update(3);p.x=turtle.x>370?turtle.x-85:turtle.x+85;p.y=turtle.y;update(1.3);p.y=turtle.y+35;update(.95);for(let tick=0;tick<17&&turtle.phase==="charge";tick++)update(.04)');
  assert.equal(run('turtle.phase'),'open');
  if(i===0){
   run('p.x=turtle.x+Math.sign(turtle.dx)*30;p.y=turtle.y;p.a=Math.atan2(0,turtle.x-p.x);charge=100;slash=0;attack()');
   assert.equal(run('turtle.hp'),144,'La face reste protégée, même après la charge');
  }
  run('p.x=turtle.x;p.y=turtle.y+(weapon===2?64:32);p.a=-Math.PI/2;charge=100;slash=0');
  element('attack').onpointerdown({pointerId:6});element('attack').onpointerup();
 }
 assert.equal(run('dungeon.cleared'),true);
 assert.equal(run('guardianQuest'),'active','Ne valide pas la quête des ruines');
 assert.match(element('mapTiles').attrs['aria-label'],/Vers le village/);
 cavePass(run,'null');
 assert.equal(run('villageState.active'),true);
 assert.match(element('dungeonInfo').textContent,/Sanctuaire terminé !.*(Épée|Hache)/);
 assert.equal(run('ws.length'),4);
 assert.equal(run('walletGold'),81);
 assert.equal(boot(data).run('ws.length'),4);
});

test('En cas de défaite, le retour se fait au nord sans perdre le coffre, l’équipement ni l’accès', () => {
 const {run,element}=boot(waterSave({gold:17,equipped:2}),undefined,undefined,true);
 enterWaterByFoot(run);
 run('loadDungeonRoom(dungeon.rooms.find(r=>r.type==="treasure").id)');
 assert.equal(element('door').onclick(),true);
 const gold=run('walletGold');
 run('loadDungeonRoom(dungeon.rooms.find(r=>r.type==="boss").id);const b=es[0];p.x=b.x+15;p.y=b.y;p.hp=4;update(1.2);update(.95);update(.04)');
 assert.equal(run('villageState.active'),true);
 assert.equal(run('p.hp'),100);assert.equal(run('p.x'),run('waterGate.spawnX'));
 assert.equal(run('walletGold'),gold);
 assert.equal(run('weapon'),2);
 assert.equal(run('ownsScarabSpear()'),true);
 assert.match(element('dungeonInfo').textContent,/sans pénalité/);
});

test('Les salles du Sanctuaire chargent des décors distincts et les zones précédentes gardent leurs propres règles', () => {
 const {run}=boot(waterSave(),undefined,undefined,true);
 enterWaterByFoot(run);run('draw();draw()');
 assert.equal(run('artBacking.has("water:entrance:")&&artBacking.size'),1);
 cavePass(run,'dungeonRoom().next');run('draw()');
 assert.equal(run('artBacking.has("water:entrance:")&&artBacking.size'),2);
 assert.equal(run('rootCaveBackdrops.size'),0);
 cavePass(run,'dungeonRoom().back');cavePass(run,'null');
 stepInto(run,'villagePassages.find(d=>d.scene==="dungeon")',true);
 assert.equal(run('retreatDungeon()'),false);
 assert.equal(run('dungeon.region'),'ruins');
 assert.equal(run('dungeon.passages.some(d=>d.leaveWater)'),false);
});

const legacyInventoryKey='brumelande.inventory.v1';
const activeSaveKey='brumelande.active-slot.v1';
const slot2Key=legacyInventoryKey+'.slot2';
const slot3Key=legacyInventoryKey+'.slot3';
const oldFamilySave=JSON.stringify({
  items:[{id:'scarab-spear',kind:2,forge:1}],equipped:2,gold:137,starters:[false,true],
  starterForge:[0,2],guardianQuest:'claimed',forestQuest:'ready'
});
function familyGame(storage){
  return boot(storage,undefined,undefined,true);
}
function pickSlot(game,slot){
  assert.equal(game.element('savesButton').onclick(),true);
  return game.element('saveSlot'+slot).onclick();
}

test('V0.13 reprend la sauvegarde V0.12 telle quelle dans le premier emplacement',()=>{
  const storage=new Map([[legacyInventoryKey,oldFamilySave]]);
  const game=familyGame(storage);
  assert.equal(game.element('savesButton').textContent,'Parties · 1');
  assert.equal(game.run('activeSlot+":"+walletGold+":"+guardianQuest+":"+forestQuest'), '1:137:claimed:ready');
  assert.equal(game.run('ws[weapon].id+":"+ws[weapon].forge+":"+ws[1].forge+":"+ownedStarter[0]'), 'scarab-spear:1:2:false');
  assert.ok(game.run('openVillagePassages().some(p=>p.scene==="water")'));
  assert.equal(game.element('savesButton').onclick(),true);
  assert.match(game.element('saveDetail1').textContent,/En cours · 137 or/);
  assert.equal(game.element('saveDetail2').textContent,'Nouvelle partie');
  assert.equal(game.element('saveDetail3').textContent,'Nouvelle partie');
  game.element('closeSaves').onclick();
  assert.deepEqual([...storage],[[legacyInventoryKey,oldFamilySave]]);
});

test('Les trois parties isolent réellement or, quêtes, accès et équipement, même après rechargement',()=>{
  const storage=new Map([[legacyInventoryKey,oldFamilySave]]);
  let game=familyGame(storage);
  assert.equal(pickSlot(game,2),true);
  assert.equal(game.run('walletGold+":"+guardianQuest+":"+forestQuest+":"+ws.length+":"+weapon+":"+ws[1].forge+":"+ownedStarter[0]'),'0:offered:offered:2:0:0:true');
  assert.ok(!game.run('openVillagePassages().some(p=>p.scene==="water")'));
  assert.equal(game.run('openQuest();const questReply=advanceGuardianQuest();closeQuest();questReply'),'Quête acceptée.');
  assert.equal(game.run('walletGold=41;ws[1].forge=1;equipItem(1)'),true);
  assert.equal(pickSlot(game,3),true);
  assert.equal(game.run('walletGold+":"+weapon+":"+ws[1].forge+":"+guardianQuest'),'0:0:0:offered');
  game.run('walletGold=9;openQuest();advanceQuest(true);closeQuest()');
  game=familyGame(storage);
  assert.equal(game.run('activeSlot+":"+walletGold+":"+guardianQuest+":"+forestQuest+":"+villageState.active'),'3:9:offered:active:true');
  assert.equal(pickSlot(game,2),true);
  assert.equal(game.run('walletGold+":"+weapon+":"+ws[1].forge+":"+guardianQuest+":"+forestQuest'),'41:1:1:active:offered');
  assert.equal(pickSlot(game,1),true);
  assert.equal(game.run('walletGold+":"+ws[weapon].id+":"+guardianQuest+":"+forestQuest'),'137:scarab-spear:claimed:ready');
  assert.equal(storage.get(legacyInventoryKey),oldFamilySave);
  assert.equal(JSON.parse(storage.get(slot2Key)).gold,41);
  assert.equal(JSON.parse(storage.get(slot3Key)).gold,9);
  assert.equal(storage.get(activeSaveKey),'1');
});

test('Changer de partie nettoie les commandes, les effets et l’expédition précédente',()=>{
  const game=familyGame(new Map());
  game.run('jx=1;p.hp=42;held=true;keys.ArrowUp=true;dungeon.rooms.push({type:"boss"});dungeon.coins=12;dungeon.potionReady=false;forestState.index=2;lastRegionalLayout.cave="old";v2.particles.push({x:1});heavy=true;');
  assert.equal(pickSlot(game,3),true);
  assert.ok(game.run('villageState.active&&p.hp===100&&p.x===320&&!paused&&!held&&!jx&&!jy&&!Object.keys(keys).length&&!dungeon.active&&!dungeon.rooms.length&&!dungeon.coins&&dungeon.potionReady&&!forestState.index&&!lastRegionalLayout.cave&&!v2.particles.length&&!heavy'));
});

test('Le sélecteur est accessible seulement au village et Échap rend les commandes',()=>{
  const game=familyGame(new Map());
  game.run('enterArena()');
  assert.equal(game.element('savesButton').hidden,true);
  assert.equal(game.element('savesButton').onclick(),false);
  game.run('enterVillage("",false)');
  assert.equal(game.element('savesButton').hidden,false);
  assert.equal(game.element('savesButton').onclick(),true);
  assert.equal(game.element('c').inert,true);
  game.run('onkeydown({key:"ArrowRight"});update(.04)');
  assert.equal(game.run('p.x'),320);
  assert.equal(game.run('!!keys.ArrowRight'),false);
  game.element('saves').onkeydown({key:'Escape',preventDefault(){},stopPropagation(){}});
  assert.equal(game.element('c').inert,false);
  assert.equal(game.element('saves').hidden,true);
  assert.equal(game.run('paused'),false);
  assert.equal(game.run('document.activeElement.id'),'savesButton');
});

test('Une sauvegarde illisible est protégée et ne contamine pas les autres parties',()=>{
  const bad='{"items":';
  const storage=new Map([[legacyInventoryKey,oldFamilySave],[slot2Key,bad],[activeSaveKey,'2']]);
  const game=familyGame(storage);
  assert.equal(game.run('activeSlot'),1);
  game.element('savesButton').onclick();
  assert.equal(game.element('saveSlot2').disabled,true);
  assert.match(game.element('saveDetail2').textContent,/inaccessible/);
  assert.equal(game.element('saveSlot2').onclick(),false);
  assert.equal(game.element('saveSlot3').onclick(),true);
  assert.equal(game.run('saveInventory()'),true);
  assert.equal(storage.get(slot2Key),bad);
  assert.equal(storage.get(legacyInventoryKey),oldFamilySave);
  const oldUnreadable=familyGame(new Map([[legacyInventoryKey,bad]]));
  assert.equal(oldUnreadable.run('saveInventory()'),false);
  assert.equal(oldUnreadable.run('localStorage.getItem(saveKey)'),bad);
});

test('Un échec de stockage ne change pas de partie et conserve la progression chargée',()=>{
  const storage=new Map([[legacyInventoryKey,oldFamilySave]]);
  const game=familyGame(storage);
  game.ctx.localStorage.setItem=()=>{throw new Error('Stockage bloqué');};
  assert.equal(pickSlot(game,2),false);
  assert.match(game.element('savesStatus').textContent,/Stockage local indisponible/);
  assert.equal(game.run('savesOpen&&activeSlot===1&&walletGold===137'),true);
  game.run('walletGold=138;saveInventory()');
  assert.equal(game.element('saveSlot2').onclick(),false);
  assert.match(game.element('savesStatus').textContent,/Impossible de sauvegarder/);
  game.ctx.localStorage.setItem=(k,v)=>storage.set(k,v);
  assert.equal(game.element('saveSlot2').onclick(),true);
  assert.equal(JSON.parse(storage.get(legacyInventoryKey)).gold,138);
  assert.equal(game.run('activeSlot+":"+walletGold'),'2:0');
});

test('Une préférence invalide ne redirige jamais les écritures vers un emplacement imprévu',()=>{
  const storage=new Map([[activeSaveKey,'01'],[legacyInventoryKey,oldFamilySave]]);
  const game=familyGame(storage);
  assert.equal(game.run('activeSlot'),1);
  game.element('savesButton').onclick();
  assert.equal(game.run('chooseSave(0)'),false);
  assert.equal(game.run('chooseSave("2")'),false);
  assert.equal(game.run('chooseSave(4)'),false);
  assert.equal(game.run('activeSlot'),1);
  assert.equal(storage.get(legacyInventoryKey),oldFamilySave);
});

test('Le coup automatique attend exactement 100 %, vise le plus proche et ne double pas le coup',()=>{
 const {run}=boot();
 run('p.x=320;p.y=230;p.a=0;charge=98;es=[{x:352,y:230,hp:100,cd:5,k:0},{x:293,y:230,hp:100,cd:5,k:0}];update(.01)');
 assert.equal(run('charge'),99);
 assert.equal(run('es[1].hp'),100);
 run('update(.01)');
 assert.equal(run('es[0].hp'),100);
 assert.equal(run('es[1].hp'),80);
 assert.equal(run('strikeAngle'),Math.PI);
 assert.equal(run('charge'),0);
 assert.equal(run('heavy'),false);
 run('update(.01)');
 assert.equal(run('es[1].hp'),80);
});

test('À pleine charge, le héros attend que la cible entre dans la portée normale',()=>{
 const {run}=boot();
 run('p.x=320;p.y=230;es=[{x:380,y:230,hp:100,cd:5,k:0}];update(.02)');
 assert.equal(run('charge'),100);
 assert.equal(run('es[0].hp'),100);
 run('es[0].x=366;update(.02)');
 assert.equal(run('es[0].hp'),80);
});

test('Les coups automatiques respectent la portée de la hache et le coup en ligne de la lance',()=>{
 const {run}=boot(waterSave({equipped:1}));
 run('p.x=320;p.y=230;es=[{x:367,y:230,hp:100,cd:5,k:0}];update(.01)');
 assert.equal(run('es[0].hp'),100);
 run('es[0].x=362;update(.01)');
 assert.equal(run('es[0].hp'),64);
 run('weapon=2;charge=100;slash=0;es=[{x:391,y:230,hp:100,cd:5,k:0},{x:390,y:250,hp:100,cd:5,k:0}];update(.01)');
 assert.equal(run('es[0].hp'),76);
 assert.equal(run('es[1].hp'),100);
});

test('Maintenir le bouton réserve la charge au coup manuel ; perdre le doigt réactive l’automatisme',()=>{
 const {run,element}=boot();
 run('p.x=320;p.y=230;p.a=0;es=[{x:353,y:230,hp:100,cd:5,k:0}]');
 element('attack').onpointerdown({pointerId:1});
 run('for(let i=0;i<20;i++)update(.035)');
 assert.equal(run('charge'),100);
 assert.equal(run('es[0].hp'),100);
 element('attack').onpointerup();
 assert.equal(run('heavy'),true);
 assert.equal(run('es[0].hp'),64);
 run('charge=100;slash=0;es[0].x=354');
 element('attack').onpointerdown({pointerId:1});
 element('attack').onlostpointercapture();
 run('update(.01)');
 assert.equal(run('es[0].hp'),44);
 assert.equal(run('heavy'),false);
});

test('Pas de coup automatique pendant l’esquive, en pause, hors paysage ou avec le sac ouvert',()=>{
 const {run,ctx}=boot();
 run('p.x=320;p.y=230;p.a=Math.PI/2;es=[{x:352,y:230,hp:100,cd:5,k:0}];paused=true;update(.01);paused=false;openBag();update(.01);closeBag();document.hidden=true;update(.01);document.hidden=false;');
 ctx.innerHeight=800;
 run('update(.01)');
 ctx.innerHeight=360;
 run('roll=.2;update(.01)');
 assert.equal(run('charge'),100);
 assert.equal(run('es[0].hp'),100);
 run('roll=0;update(.01)');
 assert.equal(run('es[0].hp'),80);
});

test('Le coup automatique du donjon valide la victoire et fait avancer la quête du gardien',()=>{
 const {run}=boot(caveSave('offered',{guardianQuest:'active'}),undefined,undefined,true);
 run('enterDungeon(27);loadDungeonRoom(dungeon.rooms.findIndex(r=>r.type==="boss"));const finalFoe=es[0];es=[finalFoe];finalFoe.hp=12;finalFoe.x=320;finalFoe.y=191;p.x=292;p.y=191;charge=100;update(.01)');
 assert.equal(run('dungeon.cleared'),true);
 assert.equal(run('guardianQuest'),'ready');
});

test('Le Gardien de la forêt peut être battu automatiquement sans changer la récompense de quête',()=>{
 const {run,element}=boot(new Map(),undefined,undefined,true);
 startForestQuest(run,element);walkToClearing(run);
 run('const treeGuard=forestState.boss;p.x=treeGuard.x-31;p.y=treeGuard.y;treeGuard.hp=20;update(.01)');
 assert.equal(run('forestBattle()'),false);
 assert.equal(run('forestQuest'),'ready');
 assert.equal(run('walletGold'),0);
});

test('La Tortue ne dépense pas la charge automatique avant qu’un flanc soit ouvert et à portée',()=>{
 const {run}=boot(waterSave(),undefined,undefined,true);
 reachWaterBoss(run);
 run('keys={};joyStop();const autoTurtle=es[0];autoTurtle.dx=1;autoTurtle.dy=0;autoTurtle.time=2;p.x=autoTurtle.x;p.y=autoTurtle.y+36;charge=100;update(.01)');
 assert.equal(run('autoTurtle.hp'),144);
 assert.equal(run('charge'),100);
 run('autoTurtle.phase="open";p.x=autoTurtle.x-36;p.y=autoTurtle.y;update(.01)');
 assert.equal(run('autoTurtle.hp'),144);
 assert.equal(run('charge'),100);
 run('p.x=autoTurtle.x;p.y=autoTurtle.y+36;update(.01)');
 assert.equal(run('autoTurtle.hp'),144-run('weaponDamage(ws[weapon])'));
 assert.equal(run('charge'),0);
});

test('Le transfert restitue les trois parties et leur sélection dans un stockage neuf',()=>{
 const source=new Map([[legacyInventoryKey,oldFamilySave],[slot2Key,JSON.stringify({items:[],equipped:1,gold:12})],
  [slot3Key,JSON.stringify({items:[],gold:8,forestQuest:'active'})],[activeSaveKey,'2']]);
 const original=familyGame(source);
 const exported=original.run('createSaveTransfer()');
 assert.equal(original.run('activeSlot'),2);
 const dest=new Map(), installed=familyGame(dest);
 installed.ctx.fileContents=exported;
 assert.ok(installed.run('restoreSaveTransfer(fileContents).ok'));
 assert.equal(dest.get(activeSaveKey),'2');
 assert.equal(familyGame(dest).run('walletGold+":"+weapon'),'12:1');
 assert.equal(JSON.parse(dest.get(slot3Key)).forestQuest,'active');
 assert.equal(pickSlot(familyGame(dest),1),true);
 assert.equal(familyGame(dest).run('walletGold+":"+ws[weapon].id+":"+ws[weapon].forge+":"+guardianQuest'), '137:scarab-spear:1:claimed');
 assert.equal(source.get(legacyInventoryKey),oldFamilySave);
});

test('Un fichier différent dans une partie occupée bloque l’import complet sans perte',()=>{
 const source=familyGame(new Map([[legacyInventoryKey,oldFamilySave],[slot3Key,JSON.stringify({items:[],gold:8})]]));
 const raw='{"items":[],"gold":3}',dest=new Map([[slot3Key,raw]]),installed=familyGame(dest);
 installed.ctx.fileContents=source.run('createSaveTransfer()');
 assert.match(installed.run('restoreSaveTransfer(fileContents).message'),/partie 3.*occupée/);
 assert.equal(dest.has(legacyInventoryKey),false);
 assert.equal(dest.get(slot3Key),raw);
});

test('Un import peut compléter un emplacement libre, mais ne touche pas à une copie identique',()=>{
 const raw=oldFamilySave,small=JSON.stringify({items:[],gold:7});
 const source=familyGame(new Map([[legacyInventoryKey,raw],[slot2Key,small],[activeSaveKey,'2']]));
 const dest=new Map([[legacyInventoryKey,raw]]),installed=familyGame(dest);
 installed.ctx.fileContents=source.run('createSaveTransfer()');
 assert.equal(installed.run('restoreSaveTransfer(fileContents).imported.join()'),'2');
 assert.equal(dest.get(legacyInventoryKey),raw);
 assert.equal(dest.has(activeSaveKey),false);
 assert.equal(installed.run('restoreSaveTransfer(fileContents).imported.length'),0);
});

test('Le transfert refuse les fichiers invalides et les parties vides ou illisibles',()=>{
 const corrupt=new Map([[legacyInventoryKey,'{broken']]);
 assert.throws(()=>familyGame(corrupt).run('createSaveTransfer()'),/inaccessible/);
 const blank=familyGame(new Map());
 assert.throws(()=>blank.run('createSaveTransfer()'),/pas encore/);
 for(const file of ['not JSON','{"format":"other"}','{"format":"brumelande-saves","version":1,"active":1,"slots":[null,null,{"items":[],"gold":-5}]}','x'.repeat(400001)]){
  blank.ctx.fileContents=file;
  assert.equal(blank.run('restoreSaveTransfer(fileContents).ok'),false);
 }
});

test('Si le stockage échoue pendant l’import, les ajouts déjà écrits sont annulés',()=>{
 const source=familyGame(new Map([[legacyInventoryKey,oldFamilySave],[slot2Key,JSON.stringify({items:[],gold:2})]]));
 const dest=new Map(),installed=familyGame(dest);
 installed.ctx.fileContents=source.run('createSaveTransfer()');
 installed.ctx.localStorage.setItem=(key,value)=>{if(key===slot2Key)throw Error('quota');dest.set(key,value);};
 assert.equal(installed.run('restoreSaveTransfer(fileContents).ok'),false);
 assert.equal(dest.size,0);
});

function finishWaterForFountain(run){
 reachWaterBoss(run);
 run('joyStop();keys={};const finalWater=es[0];finalWater.hp=1;finalWater.phase="open";finalWater.time=1;finalWater.dx=1;finalWater.dy=0;p.x=finalWater.x;p.y=finalWater.y+34;charge=100;slash=0;update(.02)');
 assert.equal(run('dungeon.cleared'),true);
}

test('La Doyenne indique comment restaurer la fontaine une fois le Sanctuaire accessible',()=>{
 const closed=familyGame(new Map());
 closed.element('questButton').onclick();
 assert.equal(closed.element('fountainQuestCard').hidden,true);
 const opened=familyGame(waterSave());
 opened.element('questButton').onclick();
 assert.equal(opened.element('fountainQuestCard').hidden,false);
 assert.equal(opened.element('fountainQuestAction').hidden,true);
 assert.match(opened.element('fountainQuestGoal').textContent,/sortie éclairée.*Pierre de source/);
 assert.equal(opened.run('fountainQuest'),'dry');
});

test('Il faut sortir par la lumière, pas simplement vaincre la Tortue ni repartir par le passage de repli',()=>{
 const {run,element}=familyGame(waterSave());
 finishWaterForFountain(run);
 assert.equal(run('fountainQuest'),'dry');
 assert.match(element('passageHint').textContent,/Pierre de source/);
 run('const retreat=dungeon.passages.find(p=>p.id!==null);dungeonTravel(retreat.id)');
 assert.equal(run('fountainQuest'),'dry');
 run('enterVillage()');
 assert.equal(run('fountainQuest'),'dry');
});

test('La sortie éclairée remet la Pierre et le butin, puis la Doyenne restaure la fontaine une seule fois',()=>{
 const storage=waterSave({gold:50}),game=familyGame(storage);
 finishWaterForFountain(game.run);
 cavePass(game.run,'null');
 assert.equal(game.run('villageState.active&&fountainQuest==="stone"'),true);
 assert.equal(game.run('ws.length'),4);
 assert.match(game.element('villageGuide').textContent,/Pierre de source.*Doyenne/);
 const restored=familyGame(storage);
 assert.equal(restored.run('fountainQuest'),'stone');
 restored.element('questButton').onclick();
 assert.equal(restored.element('fountainQuestAction').hidden,false);
 restored.element('fountainQuestAction').onclick();
 assert.match(restored.element('fountainQuestStatus').textContent,/Chapitre terminé/);
 assert.equal(restored.element('fountainQuestAction').hidden,true);
 assert.equal(restored.run('restoreFountain()'),'');
 restored.element('closeQuest').onclick();
 assert.equal(restored.run('walletGold'),50);
 const resumed=familyGame(storage);
 assert.equal(resumed.run('fountainQuest'),'flowing');
 assert.equal(pickSlot(resumed,2),true);
 assert.equal(resumed.run('fountainQuest'),'dry');
 assert.equal(pickSlot(resumed,1),true);
 assert.equal(resumed.run('fountainQuest'),'flowing');
});

test('Refaire le Sanctuaire conserve l’état de la fontaine et donne le butin habituel',()=>{
 const game=familyGame(waterSave({fountainQuest:'flowing'}));
 finishWaterForFountain(game.run);
 cavePass(game.run,'null');
 assert.equal(game.run('fountainQuest'),'flowing');
 assert.equal(game.run('ws.length'),4);
 assert.doesNotMatch(game.element('dungeonInfo').textContent,/Pierre de source/);
});

test('Un échec de sauvegarde laisse la sortie et la remise de la Pierre réessayables',()=>{
 const storage=waterSave(),game=familyGame(storage);
 finishWaterForFountain(game.run);
 game.ctx.localStorage.setItem=()=>{throw Error('quota');};
 assert.equal(game.run('dungeonDoor()'),false);
 assert.equal(game.run('inWaterSanctuary()&&fountainQuest==="dry"'),true);
 assert.match(game.element('passageHint').textContent,/non sauvegardée/);
 game.ctx.localStorage.setItem=(k,v)=>storage.set(k,v);
 assert.equal(game.run('dungeonDoor()'),true);
 approachVillageElder(game.run);game.element('questButton').onclick();
 game.ctx.localStorage.setItem=()=>{throw Error('quota');};
 game.element('fountainQuestAction').onclick();
 assert.equal(game.run('fountainQuest'),'stone');
 assert.equal(game.element('fountainQuestAction').hidden,false);
 game.ctx.localStorage.setItem=(k,v)=>storage.set(k,v);
 game.element('fountainQuestAction').onclick();
 assert.equal(game.run('fountainQuest'),'flowing');
});

test('La fontaine restaurée est animée et reste lisible avec les mouvements réduits',()=>{
 const game=boot(waterSave(),undefined,()=>({matches:false}),true);
 function stamp(run,when){
  return run('JSON.stringify((()=>{const marks=[];g.ellipse=(...args)=>marks.push(args);v2.clock='+when+';drawVillageFountain();return marks})())');
 }
 const dry=stamp(game.run,0);
 game.run('fountainQuest="flowing"');
 const wet=stamp(game.run,0);
 assert.notEqual(wet,dry);
 assert.notEqual(stamp(game.run,.40),wet);
 game.run('reducedMotion.matches=true');
 assert.equal(stamp(game.run,.40),wet);
});

test('Le transfert des parties conserve la Pierre ou la fontaine et accepte un fichier V0.15',()=>{
 const source=familyGame(waterSave({fountainQuest:'flowing'}));
 const original=source.run('createSaveTransfer()');
 assert.equal(JSON.parse(original).version,2);
 const dest=new Map(),receiver=familyGame(dest);
 receiver.ctx.fileContents=original;
 assert.equal(receiver.run('restoreSaveTransfer(fileContents).ok'),true);
 assert.equal(familyGame(dest).run('fountainQuest'),'flowing');
 const old=new Map(),oldTarget=familyGame(old);
 oldTarget.ctx.fileContents=JSON.stringify({format:'brumelande-saves',version:1,active:1,slots:[JSON.parse(oldFamilySave),null,null]});
 assert.equal(oldTarget.run('restoreSaveTransfer(fileContents).ok'),true);
 assert.equal(familyGame(old).run('fountainQuest'),'dry');
});

test('Le Sac montre le niveau 1 pour une ancienne partie sans changer ses acquis',()=>{
 const storage=waterSave({gold:127,fountainQuest:'flowing'}),raw=storage.get(legacyInventoryKey);
 const game=familyGame(storage);
 assert.equal(game.element('bag').onclick(),true);
 assert.match(game.element('xpReadout').textContent,/Niveau 1 · 0\/24 XP · 100 PV max · \+0 dégâts/);
 assert.equal(game.element('xpMeter').max,24);
 assert.equal(game.element('xpMeter').value,0);
 assert.equal(game.run('walletGold+":"+fountainQuest+":"+ownsScarabSpear()'),'127:flowing:true');
 assert.equal(storage.get(legacyInventoryKey),raw);
});

test('En arène, seuls les ennemis vaincus donnent de l’XP et chaque ennemi touché est compté une fois',()=>{
 const storage=new Map(),{run}=boot(storage);
 run('p.x=300;p.y=170;p.a=0;charge=100;es=[{x:330,y:169,hp:1,k:0},{x:329,y:177,hp:20,k:1},{x:600,y:290,hp:3,k:0}]');
 assert.equal(run('experience'),0);
 run('attack()');
 assert.equal(run('es.length'),1);
 assert.equal(run('experience'),8);
 assert.equal(JSON.parse(storage.get(legacyInventoryKey)).experience,8);
 run('slash=0;charge=100;attack()');
 assert.equal(run('experience'),8);
});

test('Le niveau s’applique sans soigner les dégâts déjà reçus, et se cumule avec la forge et la charge',()=>{
 const storage=new Map([[legacyInventoryKey,JSON.stringify({items:[],experience:20,starterForge:[2,0]})]]);
 const {run,element}=boot(storage);
 run('p.x=300;p.y=170;p.a=0;p.hp=42;es=[{x:332,y:166,hp:24,k:0},{x:350,y:180,hp:100,k:1}];attack()');
 assert.equal(run('experience+":"+heroLevel()+":"+playerMaxHp()+":"+p.hp'), '24:2:105:47');
 assert.match(element('levelStatus').textContent,/Niveau 2.*105 PV max.*\+1 dégât/);
 run('slash=0;charge=100;hold=.8;es[0].x=330;es[0].y=170;attack()');
 assert.equal(run('es[0].hp'),55,'Le coup chargé applique son multiplicateur sur 20 + 4 de forge + 1 de niveau');
 assert.equal(run('weaponDamage(ws[1])'),37);
});

test('Une victoire de vague, une potion et le retour au village respectent le plafond de PV du niveau courant',()=>{
 const storage=new Map([[legacyInventoryKey,JSON.stringify({items:[],experience:24})]]),{run}=boot(storage);
 assert.equal(run('p.hp'),105);
 run('p.x=300;p.y=170;p.a=0;p.hp=96;es=[{x:332,y:166,hp:1,k:0}];attack()');
 assert.equal(run('wave+":"+p.hp'),'2:105');
 run('enterDungeon(27);p.hp=99;drinkPotion()');
 assert.equal(run('p.hp'),105);
 run('p.hp=0;update(.02)');
 assert.equal(run('villageState.active && p.hp===105 && experience===28'),true);
 assert.equal(familyGame(storage).run('experience'),28);
});

test('Le donjon donne 8 XP par ennemi et 30 XP au boss même sans prendre la sortie',()=>{
 const storage=new Map(),{run}=familyGame(storage);
 run('enterDungeon(27);loadDungeonRoom(dungeon.rooms.findIndex(r=>r.type==="combat"));p.x=300;p.y=170;p.a=0;charge=100;es=[{x:332,y:166,hp:1,k:0},{x:598,y:235,hp:80,k:0}];attack()');
 assert.equal(run('experience'),8);
 run('loadDungeonRoom(dungeon.rooms.findIndex(r=>r.type==="boss"));p.x=300;p.y=170;p.a=0;es=[{x:332,y:166,hp:1,k:2}];attack();attack()');
 assert.equal(run('experience+":"+heroLevel()+":"+dungeon.cleared'),'38:2:true');
 assert.equal(JSON.parse(storage.get(legacyInventoryKey)).experience,38);
});

test('Le Gardien de la forêt rapporte son XP avec la progression de quête, sans doublon',()=>{
 const storage=new Map(),{run,element}=familyGame(storage);
 startForestQuest(run,element);walkToClearing(run);
 run('const treeGuardXp=forestState.boss;p.x=treeGuardXp.x-30;p.y=treeGuardXp.y;treeGuardXp.hp=20;update(.01);update(.01)');
 const record=JSON.parse(storage.get(legacyInventoryKey));
 assert.equal(record.experience,30);
 assert.equal(record.forestQuest,'ready');
});

test('XP, jauge, PV et bonus ne passent pas d’une sauvegarde à l’autre ni ne se rejouent au chargement',()=>{
 const storage=new Map(),game=familyGame(storage);
 game.run('gainExperience(57)');
 assert.equal(pickSlot(game,2),true);
 assert.equal(game.run('experience+":"+p.hp+":"+weaponDamage(ws[0])'),'0:100:20');
 assert.equal(game.element('levelStatus').textContent,'');
 game.run('gainExperience(60)');
 assert.equal(pickSlot(game,3),true);
 let restored=familyGame(storage);
 assert.equal(restored.run('activeSlot+":"+heroLevel()+":"+p.hp'),'3:1:100');
 assert.equal(pickSlot(restored,1),true);
 restored.element('bag').onclick();
 assert.match(restored.element('xpReadout').textContent,/Niveau 2 · 33\/36 XP/);
 assert.equal(restored.element('xpMeter').value,33);
 restored.element('closeBag').onclick();
 assert.equal(pickSlot(restored,2),true);
 assert.equal(restored.run('experience+":"+heroLevel()+":"+p.hp+":"+weaponDamage(ws[0])'),'60:3:110:22');
});

test('Le niveau 10 plafonne l’XP, les PV et les dégâts, y compris si plusieurs paliers sont traversés',()=>{
 const {run,element}=familyGame(new Map());
 run('p.hp=45;gainExperience(10000);openBag()');
 assert.equal(run('heroLevel()+":"+playerMaxHp()+":"+p.hp+":"+weaponDamage(ws[0])'),'10:145:90:29');
 assert.match(element('xpReadout').textContent,/Niveau 10 · niveau maximum/);
 assert.equal(element('xpMeter').value,1);
 assert.equal(run('gainExperience(8)'),false);
 assert.equal(run('experience'),run('xpForLevel(10)'));
});

test('Le transfert v3 importe l’XP dans le bon emplacement et cale immédiatement la vie au bon niveau',async()=>{
 const source=familyGame(new Map([[slot2Key,JSON.stringify({items:[],experience:60,forestQuest:'claimed',fountainQuest:'flowing'})],[activeSaveKey,'2']]));
 const raw=source.run('createSaveTransfer()');
 assert.equal(JSON.parse(raw).version,3);
 const dest=new Map(),game=familyGame(dest);
 assert.equal(game.element('savesButton').onclick(),true);
 game.element('saveFile').files=[{size:raw.length,text:async()=>raw}];
 await game.element('saveFile').onchange();
 assert.equal(game.run('activeSlot+":"+experience+":"+p.hp+":"+fountainQuest'),'2:60:110:flowing');
 assert.equal(dest.has(legacyInventoryKey),false);
 assert.equal(JSON.parse(dest.get(slot2Key)).experience,60);
});

test('Le transfert rejette l’XP invalide ou incompatible avant toute écriture',()=>{
 const dest=new Map(),game=familyGame(dest);
 const base={format:'brumelande-saves',version:3,active:1};
 for(const value of [-1,24.5,'24',null,10001]){
  game.ctx.badXpTransfer=JSON.stringify({...base,slots:[{items:[],experience:value},null,null]});
  assert.equal(game.run('restoreSaveTransfer(badXpTransfer).ok'),false);
 }
 game.ctx.badXpTransfer=JSON.stringify({...base,version:2,slots:[{items:[],experience:24},null,null]});
 assert.equal(game.run('restoreSaveTransfer(badXpTransfer).ok'),false);
 assert.equal(dest.size,0);
});

test('Le village réutilise le fond intégré, sans allouer un calque par image, et les calques des donjons restent distincts',()=>{
 const {run}=familyGame(new Map());
 run('draw();draw()');
 assert.equal(run('artBacking.size'),0);
 run('enterArena();draw();enterDungeon(27);draw();enterVillage();draw()');
 assert.equal(run('artBacking.size'),2);
 assert.equal(run('artBacking.get("arena:arena:")===artBacking.get("ruins:entrance:")'),false);
});

test('Les textures régionales sont déterministes, différentes et sans mutation du monde ni de la sauvegarde',()=>{
 const storage=new Map(),{run}=familyGame(storage);
 run('globalThis.stampBackdrop=fn=>{const hits=[];g.fillRect=(...args)=>hits.push([g.fillStyle,...args]);fn();return JSON.stringify(hits);};');
 const a=run('stampBackdrop(()=>makeForestBackdrop("map"))'),b=run('stampBackdrop(()=>makeForestBackdrop(2))');
 assert.ok(a.length>10000);
 assert.notEqual(a,b);
 assert.equal(run('stampBackdrop(()=>makeForestBackdrop("map"))'),a);
 assert.notEqual(run('stampBackdrop(()=>makeRootCaveBackdrop("boss"))'),run('stampBackdrop(()=>makeWaterBackdrop("boss"))'));
 run('enterDungeon(27);');
 const snap='JSON.stringify({p,es,wave,charge,dungeon,forestState,experience})';
 const before=run(snap),saved=[...storage];
 run('draw();draw()');
 assert.equal(run(snap),before);
 assert.deepEqual([...storage],saved);
});

test('Les passages lisibles dessinent un pictogramme dans la bonne direction sans déplacer la zone active',()=>{
 const {run}=boot();
 run('globalThis.labels=[];globalThis.rot=[];globalThis.coords=[];g.fillText=(label)=>labels.push(label);g.rotate=(v)=>rot.push(v);g.translate=(x,y)=>coords.push([x,y]);');
 const check=run(`JSON.stringify(passageGeometry.map((d,i)=>{
   labels.length=rot.length=coords.length=0;
   const decorated={...d,label:'Passage'};
   drawPassages([decorated],true,'thresholds');
   const untouchedLabels=labels.length===0;
   drawPassages([decorated],true,'labels');
   return [labels[0],labels[1],rot[0],coords[0],untouchedLabels,atPassage({...d,width:120},d.dx?d.threshold:d.x,d.dy?d.threshold:d.y)];
 }))`);
 assert.deepEqual(JSON.parse(check),[
  ['Passage','↑',0,[320,49],true,true],
  ['Passage','→',Math.PI/2,[629,193],true,true],
  ['Passage','↓',Math.PI,[320,344],true,true],
  ['Passage','←',-Math.PI/2,[11,193],true,true]
 ]);
 run('labels.length=0;drawPassages(passageGeometry,false,"labels")');
 assert.equal(run('labels.length'),0);
});

test('Les passages et le coffre sont au sol, les personnages devant et les libellés lisibles',()=>{
 const {run}=boot();
 const order=run(`JSON.stringify((()=>{
   enterDungeon(27);loadDungeonRoom(dungeon.rooms.findIndex(r=>r.type==='treasure'));
   const trace=[];
   artBlit=()=>{trace.push('sol');return true;};
   drawPassageThreshold=()=>trace.push('passage');
   artChest=()=>trace.push('coffre');
   knight=()=>trace.push('héros');
   drawPassageLabel=()=>trace.push('libellé');
   draw();return trace;
 })())`);
 assert.deepEqual(JSON.parse(order),['sol','passage','coffre','héros','libellé']);
});

test('Le coffre vide présente un intérieur distinct du coffre fermé, sans effet sur la récompense',()=>{
 const {run}=boot();
 run('globalThis.inks=[];g.fillRect=()=>inks.push(g.fillStyle);drawDungeonChest(false)');
 assert.equal(run('inks.includes("#342b29")'),false);
 run('inks.length=0;drawDungeonChest(true)');
 assert.equal(run('inks.includes("#342b29")'),true);
 assert.equal(run('dungeon.coins'),0);
});

function mockGameAudio(game){
 const calls=[],params=()=>({
  value:0,setValueAtTime:(...args)=>calls.push(['value',...args]),
  exponentialRampToValueAtTime:(...args)=>calls.push(['ramp',...args]),
  setTargetAtTime:(...args)=>calls.push(['target',...args])
 });
 class AudioContext{
  constructor(){this.currentTime=1;this.state='running';this.destination={};calls.push(['context']);}
  createGain(){return {gain:params(),connect(){},disconnect(){}};}
  createOscillator(){
   return {frequency:params(),connect(){},disconnect(){},start(t){calls.push(['tone',this.type,t]);},stop(t){calls.push(['stop',t]);}};
  }
 }
 game.ctx.window={AudioContext};
 return calls;
}

test('Le son reste muet jusqu’à activation et le bouton mémorise le choix localement',()=>{
 const storage=new Map(),game=familyGame(storage),audio=mockGameAudio(game);
 game.run('soundTick("active");combatSound("hit",0,false)');
 assert.equal(audio.length,0);
 assert.equal(game.element('sound').attrs['aria-pressed'],'false');
 assert.equal(game.element('sound').onclick(),true);
 assert.equal(game.element('sound').attrs['aria-pressed'],'true');
 game.run('soundTick("active")');
 assert.equal(audio.filter(e=>e[0]==='tone').length,2);
 assert.equal(storage.get('brumelande.sound.v1'),'on');
 assert.equal(game.element('sound').onclick(),false);
 game.run('soundTick("active");combatSound("hit",0,false)');
 assert.equal(audio.filter(e=>e[0]==='tone').length,2);
 assert.equal(audio.filter(e=>e[0]==='target').at(-1)[1],0);
 assert.equal(storage.get('brumelande.sound.v1'),'off');
});

test('Les ambiances changent de zone et ne rattrapent pas les notes manquées en arrière-plan',()=>{
 const game=familyGame(new Map()),audio=mockGameAudio(game);
 game.element('sound').onclick();
 game.run('soundTick("active");soundTick("active");');
 assert.equal(audio.filter(e=>e[0]==='tone').length,2);
 game.run('document.hidden=true;audioState.context.currentTime=87;soundTick("hidden");combatSound("hit",0,false);');
 assert.equal(audio.filter(e=>e[0]==='tone').length,2);
 game.run('document.hidden=false;enterDungeon(27);soundTick("active");soundTick("active");');
 assert.equal(game.run('audioState.scene'),'ruins');
 assert.equal(audio.filter(e=>e[0]==='tone').length,4);
 game.run('audioState.context.currentTime=92;soundTick("still")');
 assert.equal(audio.filter(e=>e[0]==='tone').length,4);
});

test('Un coup normal, un coup chargé et une parade ont des sons distincts sans effet de combat',()=>{
 const game=boot(),audio=mockGameAudio(game);
 game.element('sound').onclick();
 const notes=expression=>{
  audio.length=0;game.run(expression);
  return audio.filter(e=>e[0]==='value'&&e[1]>20).map(e=>e[1]);
 };
 assert.notDeepEqual(notes('combatSound("hit",0,false)'),notes('combatSound("hit",1,false)'));
 assert.notDeepEqual(notes('combatSound("hit",1,false)'),notes('combatSound("hit",2,false)'));
 assert.equal(notes('combatSound("hit",2,true)').length,2);
 assert.notDeepEqual(notes('combatSound("hit",2,true)'),notes('combatSound("guard",2,true)'));
});

test('Un choc sur la carapace fermée est visible sans infliger de dégâts ou d’XP',()=>{
 const game=familyGame(waterSave()),{run}=game;
 reachWaterBoss(run);
 const before=run('experience');
 run('const shell=es[0];keys={};joyStop();shell.phase="guard";p.x=shell.x-29;p.y=shell.y;p.a=0;charge=100;hold=.8;slash=0;attack()');
 assert.equal(run('shell.hp'),144);
 assert.equal(run('experience'),before);
 assert.equal(run('lastImpact.kind+":"+lastImpact.charged'),'guard:true');
 run('enterVillage()');
 assert.equal(run('lastImpact'),null);
});

function makeBridgeGame(extra={}){
 return familyGame(waterSave({forestQuest:'claimed',...extra}));
}
function approachLatch({run},y=292){
 run(`enterForest(forestGuardianRoom);p.x=514;p.y=${y};keys={ArrowRight:true};update(.04);keys={}`);
}
test('Le loquet exige la lance équipée, la portée, la direction et la charge pleine',()=>{
 const game=makeBridgeGame(),{run}=game;
 approachLatch(game);
 assert.equal(run('bridgeOpen'),false,'Posséder la lance ne suffit pas');
 run('equipItem(2);p.x=514;p.y=232;charge=100;keys={ArrowRight:true};update(.04)');
 assert.equal(run('bridgeOpen'),false,'Le loquet doit être dans l’axe');
 run('p.x=539;p.y=292;keys={ArrowLeft:true};update(.04)');
 assert.equal(run('bridgeOpen'),false,'Il faut se diriger vers le loquet');
 run('p.x=516;p.y=292;keys={ArrowRight:true};charge=70;update(.04)');
 assert.equal(run('bridgeOpen'),false);
 run('charge=100;update(.04);keys={}');
 assert.equal(run('bridgeOpen'),true);
 assert.equal(run('lastImpact.kind'),'guard');
});
test('La passerelle est franchissable dans les deux sens sans la lance une fois ouverte',()=>{
 const game=makeBridgeGame(),{run}=game;
 run('equipItem(2);charge=100');approachLatch(game);
 assert.equal(run('bridgeOpen'),true);
 run('equipItem(0);p.x=611;p.y=292;keys={ArrowRight:true};update(.04)');
 assert.equal(run('villageState.active && p.x===villageBridge.spawnX'),true);
 stepInto(run,'villageBridge',true);
 assert.equal(run('forestState.active&&forestState.index===forestGuardianRoom&&p.y===forestBridge.y'),true);
});
test('La passerelle est propre à la partie et les sauvegardes sans lance ne peuvent pas l’activer',()=>{
 const source=waterSave({forestQuest:'claimed',bridgeOpen:true}),game=familyGame(source);
 assert.equal(game.run('openVillagePassages().some(d=>d.scene==="bridge")'),true);
 assert.ok(pickSlot(game,2));
 assert.equal(game.run('bridgeOpen'),false);
 assert.ok(pickSlot(game,1));
 assert.equal(game.run('bridgeOpen'),true);
 const invalid=familyGame(new Map([[legacyInventoryKey,JSON.stringify({items:[],bridgeOpen:true})]]));
 assert.equal(invalid.run('bridgeOpen'),false);
 assert.equal(invalid.run('tryBridgeLatch(1)'),false);
});
test('Une erreur de sauvegarde laisse l’ouverture du loquet réessayable',()=>{
 const game=makeBridgeGame(),{run,ctx}=game;
 run('equipItem(2);charge=100');
 const write=ctx.localStorage.setItem;ctx.localStorage.setItem=()=>{throw Error('quota');};
 approachLatch(game);
 assert.equal(run('bridgeOpen'),false);
 assert.equal(run('charge'),100);
 ctx.localStorage.setItem=write;
 run('p.x=515;p.y=292;keys={ArrowRight:true};update(.04)');
 assert.equal(run('bridgeOpen'),true);
});
test('L’export v4 restitue la passerelle sans recréer de progression dans les autres parties',()=>{
 const game=makeBridgeGame({bridgeOpen:true}),target=familyGame(new Map());
 const raw=game.run('createSaveTransfer()');
 assert.equal(JSON.parse(raw).version,4);
 target.ctx.bridgeFile=raw;
 assert.equal(target.run('restoreSaveTransfer(bridgeFile).ok'),true);
 assert.equal(target.run('loadInventory();bridgeOpen'),true);
 const broken=JSON.parse(raw);broken.version=3;
 target.ctx.bridgeFile=JSON.stringify(broken);
 assert.equal(target.run('restoreSaveTransfer(bridgeFile).ok'),false);
});

test('Chaque donjon a un repère distinct sur le trajet principal, sans modifier la variation des plans',()=>{
 const {run}=boot();
 for(const [region,landmark] of [['ruins','mosaic'],['cave','roots'],['water','balcony']]){
  const summary=run(`JSON.stringify([7,27,943,9434,593453].map(seed=>{
   const rooms=dungeonGenerator(seed,"${region}");const r=rooms.filter(x=>x.landmark);
   return [r.length,r[0].landmark,r[0].id,r[0].detour,rooms[0].next,caveLayout(rooms)];
  }))`);
  const data=JSON.parse(summary);
  assert.ok(data.every(r=>r[0]===1&&r[1]===landmark&&r[2]===r[4]&&!r[3]));
  assert.ok(new Set(data.map(r=>r[5])).size>1);
 }
});
test('En entrant dans une salle-repère, son nom s’affiche et son décor est dessiné avant le combat',()=>{
 const {run,drawCalls,element}=familyGame(waterSave());
 run('enterWaterSanctuary(27);dungeonTravel(dungeonRoom().next);draw()');
 assert.match(element('dungeonInfo').textContent,/Balcon des eaux/);
 const backdrop=run('artBacking.get("water:combat:balcony")');
 assert.ok(drawCalls.some(d=>d[0]===backdrop));
 assert.equal(run('dungeon.cleared'),false);
 assert.ok(run('es.length')>=1);
});

test('L’établi de la forge persiste après la première amélioration, sans changer son prix',()=>{
 const storage=waterSave({gold:30}),game=familyGame(storage);
 assert.equal(game.run('forgeWorkshop'),false);
 game.run('openForge();upgradeWeapon(0,0);closeForge()');
 assert.equal(game.run('forgeWorkshop&&walletGold===10&&weaponDamage(ws[0])===22'),true);
 assert.equal(familyGame(storage).run('forgeWorkshop'),true);
 assert.ok(pickSlot(game,2));assert.equal(game.run('forgeWorkshop'),false);
 assert.ok(pickSlot(game,1));assert.equal(game.run('forgeWorkshop'),true);
});
test('Un échec de sauvegarde n’ouvre pas l’établi et l’ancien équipement amélioré le débloque',()=>{
 const storage=waterSave({gold:30}),game=familyGame(storage);
 game.ctx.localStorage.setItem=()=>{throw Error('quota');};
 assert.equal(game.run('openForge();upgradeWeapon(0,0)'),'unsaved');
 assert.equal(game.run('!forgeWorkshop&&walletGold===30&&forgeLevel(ws[0].forge)===0'),true);
 const legacy=familyGame(new Map([[legacyInventoryKey,JSON.stringify({items:[],starterForge:[1,0]})]]));
 assert.equal(legacy.run('forgeWorkshop'),true);
});
test('Le jardin orne la fontaine seulement après sa restauration',()=>{
 const {run}=familyGame(waterSave());
 run('globalThis.blooms=[];g.fillRect=()=>blooms.push(g.fillStyle);drawVillageProgress()');
 assert.equal(run('blooms.length'),0);
 assert.equal(run('fountainQuest="flowing";drawVillageProgress();blooms.includes("#d58662")'),true);
});

test('Le carnet donne l’objectif et le lieu à partir de la progression réelle',()=>{
 const game=familyGame(waterSave({fountainQuest:'stone'})),{run,element}=game;
 element('bag').onclick();
 assert.match(element('journalGoal').textContent,/Pierre de source/);
 assert.match(element('journalWhere').textContent,/Village.*Doyenne/);
 element('closeBag').onclick();
 run('fountainQuest="flowing";openBag()');
 assert.match(element('journalGoal').textContent,/Chapitre terminé.*Passerelle/);
 assert.match(element('journalWhere').textContent,/Clairière/);
});

test('Le mode Doux ne modifie que les dégâts ennemis et leurs avertissements dans cette partie',()=>{
 const storage=new Map(),game=familyGame(storage),{run,element}=game;
 assert.equal(run('enemyDamage(18)+":"+warningTime(.6)+":"+weaponDamage(ws[0])'),'18:0.6:20');
 assert.equal(element('savesButton').onclick(),true);
 assert.equal(element('easierMode').onclick(),true);
 assert.equal(element('easierMode').attrs['aria-pressed'],'true');
 assert.equal(run('enemyDamage(18)+":"+warningTime(.6)+":"+weaponDamage(ws[0])'),'13:0.75:20');
 element('closeSaves').onclick();
 assert.ok(pickSlot(game,2));assert.equal(run('easierCombat'),false);
 assert.ok(pickSlot(game,1));assert.equal(run('easierCombat'),true);
 assert.equal(familyGame(storage).run('easierCombat'),true);
 run('enterArena();p.x=300;p.y=170;es=[{x:309,y:170,hp:80,k:0,wind:.01,cd:0}];update(.02)');
 assert.equal(run('p.hp'),93);
});

test('Le mode Doux prolonge réellement la préparation de la Tortue, sans modifier sa vie',()=>{
 const {run}=familyGame(waterSave({easierCombat:true}));
 reachWaterBoss(run);
 run('const patientTurtle=es[0];keys={};joyStop();p.x=patientTurtle.x+100;p.y=patientTurtle.y;patientTurtle.phase="guard";patientTurtle.time=.01;update(.02)');
 assert.equal(run('patientTurtle.phase'),'wind');
 assert.equal(run('patientTurtle.time'),.94*1.25);
 assert.equal(run('patientTurtle.hp'),144);
});

function resumeViaMenu(game){
 assert.equal(game.element('savesButton').onclick(),true);
 assert.equal(game.element('resumeCamp').hidden,false);
 return game.element('resumeCamp').onclick();
}
test('Fermer pendant un combat reprend à la dernière salle sûre dans le même plan',()=>{
 const storage=new Map(),game=familyGame(storage);
 game.run('enterDungeon(27);p.hp=83;secureDungeonCamp();dungeonTravel(dungeonRoom().next);p.hp=57');
 const before=game.run('caveLayout(dungeon.rooms)');
 assert.equal(game.run('dungeon.cleared'),false);
 const restored=familyGame(storage);
 assert.equal(restored.run('villageState.active'),true);
 assert.match(restored.element('savesButton').textContent,/↶/);
 assert.equal(resumeViaMenu(restored),true);
 assert.equal(restored.run('dungeon.active&&dungeon.cleared&&dungeon.index===0&&p.hp===83'),true);
 assert.equal(restored.run('caveLayout(dungeon.rooms)'),before);
});

test('Le camp reprend les salles vidées et garde une potion dépensée en combat',()=>{
 const storage=waterSave(),game=familyGame(storage),{run}=game;
 run('enterWaterSanctuary(27);dungeonTravel(dungeonRoom().next);p.hp=64;p.x=300;p.y=170;p.a=0;charge=100;es=[{x:330,y:170,hp:1,k:0}];attack()');
 assert.equal(run('dungeon.cleared'),true);
 const index=run('dungeon.index');
 run('dungeonTravel(dungeonRoom().next);p.hp=47;drinkPotion()');
 assert.equal(run('dungeon.potionReady'),false);
 const restored=familyGame(storage);
 assert.equal(resumeViaMenu(restored),true);
 assert.equal(restored.run('dungeon.index'),index);
 assert.equal(restored.run('dungeon.potionReady'),false);
 assert.equal(restored.run('dungeon.cleared&&es.length===0'),true);
 assert.equal(restored.run('p.hp'),64);
 assert.equal(restored.run('experience'),8);
});

test('Le coffre déjà ouvert ne redonne ni or ni objet après la reprise',()=>{
 const storage=waterSave({gold:5}),game=familyGame(storage);
 game.run('enterWaterSanctuary(27);loadDungeonRoom(dungeon.rooms.findIndex(r=>r.type==="treasure"));dungeonDoor()');
 const before=game.run('walletGold+":"+ws.length+":"+dungeon.coins');
 const restored=familyGame(storage);
 assert.equal(resumeViaMenu(restored),true);
 assert.equal(restored.run('dungeonRoom().opened'),true);
 assert.equal(restored.run('dungeonDoor()'),false);
 assert.equal(restored.run('walletGold+":"+ws.length+":"+dungeon.coins'),before);
});

test('La reprise est propre à la partie et effacée par la défaite ou un retour volontaire',()=>{
 const storage=new Map(),game=familyGame(storage);
 game.run('enterDungeon(27)');
 const restored=familyGame(storage);
 assert.ok(pickSlot(restored,2));
 restored.element('savesButton').onclick();
 assert.equal(restored.element('resumeCamp').hidden,true);
 restored.element('closeSaves').onclick();
 assert.ok(pickSlot(restored,1));
 assert.equal(resumeViaMenu(restored),true);
 restored.run('p.hp=0;update(.02)');
 assert.equal(restored.run('currentCamp()'),null);
 restored.run('enterDungeon(34);exitDungeon()');
 assert.equal(restored.run('currentCamp()'),null);
});

test('Reprendre indique la Grotte, la quête en cours et la dernière salle sûre sans ouvrir le Sac',()=>{
 const storage=caveSave('ready'),game=familyGame(storage);
 walkIntoRootCave(game.run);
 const restored=familyGame(storage);
 const {element,run,ctx}=restored;
 const before=storage.get('brumelande.expedition.v1.slot1');
 assert.equal(element('savesButton').onclick(),true);
 assert.equal(element('resumeCamp').textContent,'Reprendre : Grotte des racines · Récupérer la Lance du Scarabée');
 assert.match(element('resumeHelp').textContent,/^Dernière salle sûre : .+\. Un combat interrompu recommence\.$/);
 assert.equal(ctx.document.activeElement.id,'resumeCamp');
 assert.equal(storage.get('brumelande.expedition.v1.slot1'),before);
 assert.equal(run('bagOpen'),false);
 assert.equal(element('resumeCamp').onclick(),true);
 assert.equal(run('inRootCave()&&dungeon.index===0'),true);
});

test('Les objectifs de reprise n’annoncent pas de nouveau les récompenses déjà obtenues',()=>{
 const scenarios=[
  [caveSave('ready',{guardianQuest:'active'}),'enterDungeon(27)','Ruines · Trouver le Gardien des ruines'],
  [caveSave('ready',{guardianQuest:'ready'}),'enterDungeon(27)','Ruines · Retourner voir la Doyenne'],
  [caveSave('claimed',{guardianQuest:'claimed'}),'enterDungeon(27)','Ruines · Explorer les Ruines'],
  [waterSave(),'startRegionalExpedition("cave",27)','Grotte des racines · Explorer la Grotte'],
  [waterSave(),'enterWaterSanctuary(27)','Sanctuaire des eaux · Retrouver la Pierre de source'],
  [waterSave({fountainQuest:'stone'}),'enterWaterSanctuary(27)','Sanctuaire des eaux · Rapporter la pierre à la Doyenne'],
  [waterSave({fountainQuest:'flowing'}),'enterWaterSanctuary(27)','Sanctuaire des eaux · Explorer le Sanctuaire']
 ];
 for(const [storage,enter,objective] of scenarios){
  const first=familyGame(storage);
  first.run(enter);
  const resumed=familyGame(storage);
  assert.equal(resumed.element('savesButton').onclick(),true);
  assert.equal(resumed.element('resumeCamp').textContent,'Reprendre : '+objective);
 }
});

test('Changer de partie masque la reprise ou affiche uniquement l’objectif de cette partie',()=>{
 const storage=caveSave('ready'),first=familyGame(storage);
 walkIntoRootCave(first.run);
 const restored=familyGame(storage);
 assert.equal(pickSlot(restored,2),true);
 assert.equal(restored.element('savesButton').onclick(),true);
 assert.equal(restored.element('resumePanel').hidden,true);
 restored.element('closeSaves').onclick();
 restored.run('enterDungeon(27)');
 const reloaded=familyGame(storage);
 assert.equal(reloaded.element('savesButton').onclick(),true);
 assert.equal(reloaded.element('resumeCamp').textContent,'Reprendre : Ruines · Explorer les Ruines');
 assert.equal(reloaded.element('saveSlot1').onclick(),true);
 assert.equal(reloaded.element('savesButton').onclick(),true);
 assert.match(reloaded.element('resumeCamp').textContent,/^Reprendre : Grotte des racines/);
});

test('Une reprise corrompue est ignorée et n’efface pas la progression ordinaire',()=>{
 const raw=JSON.stringify({items:[],gold:41,experience:24});
 const storage=new Map([[legacyInventoryKey,raw],['brumelande.expedition.v1.slot1','{"version":1,"region":"__proto__"}']]);
 const game=familyGame(storage);
 game.element('savesButton').onclick();
 assert.equal(game.element('resumeCamp').hidden,true);
 assert.equal(game.run('resumeDungeonCamp()'),false);
 assert.equal(game.run('walletGold+":"+heroLevel()'),'41:2');
 assert.equal(storage.get(legacyInventoryKey),raw);
});

test('Le camp reconstruit une expédition régionale dont le plan a été réfléchi',()=>{
 const storage=waterSave(),game=familyGame(storage);
 game.run('enterWaterSanctuary(27);dungeon.rooms=dungeon.rooms.map(r=>({...r,x:-r.x,y:-r.y}));dungeon.reflected=true;loadDungeonRoom(0)');
 const before=game.run('caveLayout(dungeon.rooms)');
 const restored=familyGame(storage);
 assert.equal(resumeViaMenu(restored),true);
 assert.equal(restored.run('caveLayout(dungeon.rooms)'),before);
 assert.equal(restored.run('inWaterSanctuary()'),true);
});

test('Le village indique la première quête puis le passage à prendre sans imposer de parcours',()=>{
 const game=familyGame(new Map()),{run,element}=game;
 assert.match(element('villageGuide').textContent,/Première quête.*Doyenne/);
 assert.equal(element('questButton').attrs['data-first-quest'],'true');
 assert.equal(element('bag').onclick(),true);
 assert.match(element('journalWhere').textContent,/Doyenne.*Gardien des ruines/);
 element('closeBag').onclick();
 assert.equal(element('questButton').onclick(),true);
 assert.equal(element('forestQuestAction').hidden,false);
 element('questAction').onclick();
 assert.match(element('villageGuide').textContent,/Donjon : suis les flèches dorées et franchis le passage à pied/);
 assert.equal(element('questButton').attrs['data-first-quest'],'false');
 assert.equal(run('guardianQuest+":"+forestQuest'),'active:offered');
});

test('Le carnet indique un retour pour les récompenses puis la quête forestière',()=>{
 const {run,element}=familyGame(new Map());
 run('guardianQuest="ready"; forestQuest="active"; refreshDungeonUI()');
 assert.match(element('villageGuide').textContent,/Doyenne pour ta récompense/);
 run('guardianQuest="claimed"; forestQuest="offered"; refreshDungeonUI()');
 assert.match(element('villageGuide').textContent,/Doyenne.*quête pour la forêt/);
 run('forestQuest="active"; refreshDungeonUI()');
 assert.match(element('villageGuide').textContent,/Forêt : rejoins la Clairière par le pont/);
 run('forestQuest="claimed"; refreshDungeonUI()');
 assert.match(element('villageGuide').textContent,/Grotte est à droite de la Clairière/);
});

test('La jauge distingue recharge, attaque auto prête et coup manuel chargé sans changer le combat',()=>{
 const {run,element}=familyGame(new Map());
 assert.equal(run('chargeMeterCopy().join("|")'),'PUISSANCE|100 %');
 run('enterArena();p.x=300;p.y=170;es=[{x:400,y:170,hp:80,k:0,wind:0,cd:5}]');
 assert.match(element('dungeonInfo').textContent,/À 100 %.*frappe tout seul.*à portée/);
 assert.equal(run('chargeMeterCopy().join("|")'),'AUTO PRÊTE|100 %');
 assert.equal(run('autoAttack()'),false);
 run('es[0].x=320;held=true;hold=.69');
 assert.equal(run('chargeMeterCopy().join("|")'),'COUP CHARGÉ|100 %');
 assert.equal(run('autoAttack()'),false);
 run('held=false');
 assert.equal(run('autoAttack()'),true);
 assert.equal(run('es[0].hp'),60);
 assert.equal(run('chargeMeterCopy().join("|")'),'RECHARGE AUTO|0 %');
});

test('Le Sac explique l’attaque automatique et le coup manuel avant la première sortie',()=>{
 const {element}=familyGame(new Map());
 assert.equal(element('bag').onclick(),true);
 assert.match(element('combatHelp').textContent,/À 100 %.*à portée.*Maintiens Attaque/);
});

test('Une reprise valide est visible dès le village et passe avant les choix de partie',()=>{
 const storage=new Map(),initial=familyGame(storage);
 assert.equal(initial.element('savesButton').onclick(),true);
 assert.equal(initial.element('resumePanel').hidden,true);
 initial.element('closeSaves').onclick();
 initial.run('enterDungeon(27);dungeonTravel(dungeonRoom().next);p.hp=64');
 const {element,ctx,run}=familyGame(storage);
 assert.match(element('villageGuide').textContent,/Expédition en pause.*Parties/);
 assert.equal(element('savesButton').onclick(),true);
 assert.equal(element('resumePanel').hidden,false);
 assert.equal(ctx.document.activeElement.id,'resumeCamp');
 assert.match(element('resumeCamp').textContent,/Reprendre :/);
 assert.equal(element('resumeCamp').onclick(),true);
 assert.equal(run('dungeon.active&&dungeon.index===0&&dungeon.cleared'),true);
});

test('Le rappel de reprise ne suit pas le joueur vers un autre profil',()=>{
 const storage=new Map(),initial=familyGame(storage);
 initial.run('enterDungeon(27)');
 const reloaded=familyGame(storage);
 assert.ok(pickSlot(reloaded,2));
 assert.match(reloaded.element('villageGuide').textContent,/Première quête/);
 assert.doesNotMatch(reloaded.element('villageGuide').textContent,/Expédition en pause/);
 assert.ok(pickSlot(reloaded,1));
 assert.match(reloaded.element('villageGuide').textContent,/Expédition en pause/);
});

test('Le sentier guidé relie les sorties sans croiser de tronc et le HUD ne défile pas',()=>{
 const {run}=boot(new Map(),undefined,undefined,true);
 assert.equal(run(`forestMap.route.slice(1).every(([bx,by],i)=>{
  const [ax,ay]=forestMap.route[i];
  return Array.from({length:31},(_,j)=>j/30).every(t=>
   forestTrail(ax+(bx-ax)*t,ay+(by-ay)*t)&&!blockedByForestTree(ax+(bx-ax)*t,ay+(by-ay)*t));
 })`),true);
 assert.equal(run('forestTrailSigns.map(s=>s.label).join("|")'),'Village|Sous-bois|Clairière');
 run(`enterForest();p.x=500;p.y=466;
 const renderStack=[];let depth=0;
 g.save=()=>++depth;g.restore=()=>--depth;
 g.translate=(x,y)=>renderStack.push({depth,x,y});
 const savedHud=drawQuietHud;let hudDepth=-1;
 drawQuietHud=()=>{hudDepth=depth;savedHud()};
 draw();`);
 assert.equal(run('renderStack.some(e=>e.depth===1&&e.x===-1190&&e.y===-225)'),true);
 assert.equal(run('hudDepth===0&&depth===0'),true);
});

test('Le HUD et le Sac partagent la progression du palier courant et les XP restantes',()=>{
 const {element,run}=familyGame(new Map());
 run('gainExperience(20)');
 assert.equal(run('JSON.stringify(heroXpProgress())'),'{"level":1,"atCap":false,"into":20,"needed":24,"remaining":4}');
 run(`globalThis.xpPaint=[];
  g.fillRect=(...args)=>{if(g.fillStyle==='#c89b52')xpPaint.push(args)};
  drawUiHud()`);
 assert.equal(run('JSON.stringify(xpPaint.at(-1))'),'[69,30,66,4]');
 run('gainExperience(4);openBag()');
 assert.equal(element('xpMeter').max,36);
 assert.equal(element('xpMeter').value,0);
 assert.match(element('xpNext').textContent,/Encore 36 XP.*niveau 3/);
 run('closeBag();gainExperience(10000);openBag()');
 assert.equal(element('xpNext').textContent,'Niveau maximum atteint.');
 assert.equal(run('heroXpProgress().atCap'),true);
});

test('Le gain d’XP sans niveau modifie la prochaine image même quand le jeu est en pause',()=>{
 const {run}=familyGame(new Map());
 assert.equal(run('paused=true;const originalXpFrame=stillFrameKey();gainExperience(4);stillFrameKey()!==originalXpFrame'),true);
});

test('Le passage de niveau affiche les gains réels et disparaît même quand le jeu est en pause',()=>{
 const {run,ctx}=familyGame(new Map());
 let now=42;
 ctx.performance.now=()=>now;
 run(`paused=true;p.hp=42;gainExperience(60);
  globalThis.levelText=[];g.fillText=(label)=>levelText.push(label);drawLevelNotice();
  const levelFrame=stillFrameKey()`);
 assert.equal(run('p.hp'),52);
 assert.equal(run('levelText.includes("Niveau 3 atteint !")'),true);
 assert.equal(run('levelText.includes("+10 PV max · +2 dégâts de base")'),true);
 now+=3201;
 assert.equal(run('activeLevelNotice()'),null);
 assert.equal(run('stillFrameKey()!==levelFrame'),true);
 assert.equal(run('levelText.length=0;drawLevelNotice();levelText.includes("Niveau 3 atteint !")'),false);
});

test('Le jingle joue seulement lors d’un nouveau niveau, si le son est activé',()=>{
 const game=familyGame(new Map()),audio=mockGameAudio(game);
 game.run('gainExperience(24)');
 assert.equal(audio.filter(e=>e[0]==='tone').length,0);
 game.element('sound').onclick();
 game.run('gainExperience(35)');
 assert.equal(audio.filter(e=>e[0]==='tone').length,0);
 game.run('gainExperience(1)');
 assert.equal(audio.filter(e=>e[0]==='tone').length,3);
 game.run('loadInventory();drawUiHud()');
 assert.equal(game.run('heroLevel()'),3);
 assert.equal(game.run('activeLevelNotice()'),null);
 assert.equal(audio.filter(e=>e[0]==='tone').length,3);
});

test('Un aller simple par le chemin principal donne le niveau 2 avant le Gardien des ruines',()=>{
 const {run}=familyGame(new Map());
 assert.ok(run(`Array.from({length:500},(_,i)=>((i+1)*2654435761)>>>0).every(seed=>{
  const beforeBoss=dungeonGenerator(seed,'ruins')
   .filter(r=>r.type==='combat'&&!r.detour)
   .reduce((xp,r)=>xp+dungeonFoeXp*r.enemies,0);
  return heroLevel(beforeBoss)>=2;
 })`));
});

test('Une erreur Web Audio ne bloque ni la montée de niveau ni sa sauvegarde',()=>{
 const storage=new Map(),game=familyGame(storage);
 mockGameAudio(game);game.element('sound').onclick();
 assert.equal(game.run('audioState.context.createOscillator=()=>{throw Error("Audio indisponible")};gainExperience(24)'),true);
 assert.equal(JSON.parse(storage.get(legacyInventoryKey)).experience,24);
 assert.equal(game.run('activeLevelNotice().level'),2);
});

test('Les Ruines et la forêt donnent l’XP lors de la remise, pas à l’acceptation ou une seconde fois',()=>{
 const storage=new Map(),game=familyGame(storage),{run,element}=game;
 element('questButton').onclick();element('questAction').onclick();assert.equal(run('experience'),0);
 element('closeQuest').onclick();defeatGuardianForQuest(run);
 assert.equal(run('experience'),30,'La victoire donne uniquement l’XP de boss');
 run('enterVillage()');approachVillageElder(run);element('questButton').onclick();
 element('questAction').onclick();
 assert.match(element('questStatus').textContent,/30 pièces d’or.*\+8 XP/);
 assert.equal(run('experience'),38);
 element('questAction').onclick();assert.equal(run('experience'),38);
 element('closeQuest').onclick();startForestQuest(run,element);walkToClearing(run);defeatForestGuardian(run,element);
 assert.equal(run('experience'),68);
 walkHomeFromClearing(run);element('questButton').onclick();element('forestQuestAction').onclick();
 assert.match(element('forestQuestStatus').textContent,/45 pièces d’or.*\+12 XP/);
 assert.equal(JSON.parse(storage.get(legacyInventoryKey)).experience,80);
 const next=familyGame(storage);
 assert.equal(next.run('openQuest();advanceGuardianQuest()+advanceQuest(true)'), '');
 assert.equal(next.run('experience'),80);
});

test('Les récompenses de quête, le niveau et les PV ne changent pas si la sauvegarde échoue',()=>{
 const storage=waterSave({guardianQuest:'ready',forestQuest:'ready',fountainQuest:'stone',experience:21,gold:7});
 const game=familyGame(storage),{run,element,ctx}=game,raw=storage.get(legacyInventoryKey);
 game.element('questButton').onclick();run('p.hp=48');
 ctx.localStorage.setItem=()=>{throw Error('quota');};
 element('questAction').onclick();element('forestQuestAction').onclick();element('fountainQuestAction').onclick();
 assert.equal(run('guardianQuest+":"+forestQuest+":"+fountainQuest+":"+experience+":"+walletGold+":"+p.hp'), 'ready:ready:stone:21:7:48');
 assert.equal(run('activeLevelNotice()'),null);
 assert.equal(element('levelStatus').textContent,'');
 assert.equal(storage.get(legacyInventoryKey),raw);
 let writes=0;ctx.localStorage.setItem=(k,v)=>{writes++;storage.set(k,v);};
 element('questAction').onclick();
 assert.equal(writes,1);
 assert.match(element('questStatus').textContent,/\+8 XP.*Niveau 2 atteint/);
 assert.equal(run('experience+":"+walletGold+":"+p.hp'),'29:37:53');
 const saved=JSON.parse(storage.get(legacyInventoryKey));
 assert.equal(saved.guardianQuest,'claimed');assert.equal(saved.experience,29);assert.equal(saved.gold,37);
});

test('La fontaine crédite 16 XP à la restauration, ne redonne rien et reste propre à la partie',()=>{
 const storage=waterSave(),game=familyGame(storage);
 finishWaterForFountain(game.run);
 const bossTotal=game.run('experience');
 cavePass(game.run,'null');
 assert.equal(game.run('experience'),bossTotal,'La pierre seule ne verse pas l’XP de quête');
 approachVillageElder(game.run);game.element('questButton').onclick();game.element('fountainQuestAction').onclick();
 assert.match(game.element('fountainQuestStatus').textContent,/Chapitre terminé.*\+16 XP/);
 assert.equal(game.run('restoreFountain()'),'');
 const restored=familyGame(storage);
 assert.equal(restored.run('experience+":"+fountainQuest'),(bossTotal+16)+':flowing');
 assert.ok(pickSlot(restored,2));
 assert.equal(restored.run('experience+":"+fountainQuest'),'0:dry');
});

test('Le plafond ne bloque pas une quête et les quêtes déjà terminées ne sont pas payées à nouveau',()=>{
 const storage=waterSave({guardianQuest:'claimed',forestQuest:'ready',fountainQuest:'flowing',experience:646,gold:3});
 const {run,element}=familyGame(storage);
 element('questButton').onclick();
 assert.equal(run('advanceGuardianQuest()+restoreFountain()'),'');
 assert.equal(run('experience'),646);
 element('forestQuestAction').onclick();
 assert.match(element('forestQuestStatus').textContent,/\+2 XP.*Niveau 10/);
 assert.equal(run('experience'),648);
 assert.equal(run('walletGold'),48);
 const capped=familyGame(waterSave({guardianQuest:'ready',fountainQuest:'stone',experience:648}));
 capped.element('questButton').onclick();capped.element('questAction').onclick();capped.element('fountainQuestAction').onclick();
 assert.doesNotMatch(capped.element('fountainQuestStatus').textContent,/XP/);
 assert.equal(capped.run('guardianQuest+":"+fountainQuest+":"+experience'),'claimed:flowing:648');
});

test('Le dialogue annonce le bonus restant avant de le verser et ne le promet plus après la remise',()=>{
 const {element}=familyGame(waterSave({guardianQuest:'ready',forestQuest:'ready',fountainQuest:'stone',experience:21}));
 element('questButton').onclick();
 assert.match(element('questGoal').textContent,/Bonus de quête.*\+8 XP/);
 assert.match(element('forestQuestGoal').textContent,/Bonus de quête.*\+12 XP/);
 assert.match(element('fountainQuestGoal').textContent,/Bonus de quête.*\+16 XP/);
 element('questAction').onclick();
 assert.doesNotMatch(element('questGoal').textContent,/XP/);
 assert.match(element('questStatus').textContent,/\+8 XP.*Niveau 2 atteint/);
 element('closeQuest').onclick();element('bag').onclick();
 assert.match(element('xpReadout').textContent,/Niveau 2 · 5\/36 XP/);
});

test('Les primes de quête n’élargissent pas la plage des niveaux atteints à la fin du parcours principal',()=>{
 const {run}=familyGame(new Map());
 assert.ok(run(`Array.from({length:500},(_,i)=>i+1).every(i=>{
  const mainXp=(region,seed)=>dungeonGenerator(seed,region).reduce((xp,r)=>xp+
   (r.type==='boss'?bossXp:r.type==='combat'&&!r.detour?dungeonFoeXp*r.enemies:0),0);
  const total=bossXp+mainXp('ruins',(i*2654435761)>>>0)+mainXp('cave',(i*2246822519+197)>>>0)+
   mainXp('water',(i*3266489917+227)>>>0)+Object.values(questXpRewards).reduce((a,b)=>a+b,0);
  return [5,6].includes(heroLevel(total));
 })`));
});


test('Un seul toucher maintenu traverse le pont, la jonction puis revient, sans saut, soin ni écriture de sauvegarde',()=>{
 const storage=new Map(),{run,element}=familyGame(storage);
 const fades=recordSceneFades(element);
 const initial=[...storage];
 const route=JSON.stringify(mainTrail.slice(0,-1).concat([[966,122],[966,122],[916,122]],mainTrail.slice(0,-2).reverse(),[[334,309]]));
 const stats=JSON.parse(run(`JSON.stringify((()=>{
  const joy=$('joy'),id=48,points=${route};
  const get=()=>[p.x+(villageState.active?0:villageMap.width),p.y+(villageState.active?0:villageMap.forestOffsetY)];
  const stats={seams:0,bridge:false,held:true,maxStep:0,maxCamera:0,returned:false};
  p.hp=71;
  joy.onpointerdown({button:0,pointerType:'touch',pointerId:id,clientX:50,clientY:50,currentTarget:joy});
  for(const [x,y] of points){
   let frames=0,a=get();
   while(Math.hypot(x-a[0],y-a[1])>2.6&&frames++<130){
    const dx=x-a[0],dy=y-a[1],k=42/Math.hypot(dx,dy),old=villageState.active;
    const c=overworldCamera(...a);
    joy.onpointermove({pointerId:id,clientX:50+dx*k,clientY:50+dy*k});update(.02);
    const b=get(),d=overworldCamera(...b);
    stats.maxStep=Math.max(stats.maxStep,Math.hypot(b[0]-a[0],b[1]-a[1]));
    stats.maxCamera=Math.max(stats.maxCamera,Math.hypot(d.x-c.x,d.y-c.y));
    stats.held&&=joyPointer===id;
    stats.seams+=old!==villageState.active;
    stats.bridge||=villageState.active&&villageLocation()==='Pont';
    a=b;
   }
   if(frames>=130)throw Error('Trajet bloqué vers '+x+','+y+' depuis '+a);
  }
  stats.returned=villageState.active&&p.hp===71;
  joy.onpointerup({pointerId:id});return stats;
 })())`));
 assert.equal(stats.seams,2);assert.equal(stats.bridge,true);
 assert.equal(stats.held,true);assert.equal(stats.returned,true);
 assert.ok(stats.maxStep<=2.500001&&stats.maxCamera<=Math.sqrt(13));
 assert.equal(fades.length,0);
 assert.deepEqual([...storage],initial);
});

test('Les silhouettes de collision protègent l’eau, la fontaine et la lisière hors du sentier',()=>{
 const {run}=familyGame(new Map());
 assert.equal(run('villageTerrain(649,271)'), 'pont');
 assert.equal(run('villageTerrain(643,200)'), 'eau');
 assert.equal(run('overworldTreeOrTerrain(643,200)'),true);
 assert.equal(run('overworldTreeOrTerrain(201,322)'),true);
 assert.equal(run('overworldTreeOrTerrain(296,264)'),true);
 assert.equal(run('overworldTreeOrTerrain(942,175)'),true);
 assert.equal(run('overworldTreeOrTerrain(942,122)'),false);
 run('p.x=550;p.y=226');
 holdTouchJoystick(run,40,0,2.1);
 assert.ok(run('p.x<665&&villageState.active&&villageTerrain(p.x,p.y)!=="eau"'));
});

test('Parler n’est proposé et actif que près de la Doyenne ; les menus restent accessibles',()=>{
 const {run,element,ctx}=familyGame(new Map());
 assert.equal(ctx.document.body.classList.contains('quiet'),true);
 assert.equal(element('villageMenu').attrs['aria-expanded'],'false');
 assert.equal(element('questButton').hidden,false);
 walkVillagePath(run,[[411,322]]);
 assert.equal(element('questButton').hidden,true);
 assert.equal(element('questButton').onclick(),false);
 assert.equal(element('villageMenu').onclick(),true);
 assert.equal(element('villageMenu').attrs['aria-expanded'],'true');
 assert.equal(element('savesButton').onclick(),true);
 assert.equal(element('saves').hidden,false);
 element('closeSaves').onclick();
 assert.equal(element('merchantButton').onclick(),true);
 element('closeMarket').onclick();
 walkVillagePath(run,[[348,309],[321,300]]);
 assert.equal(element('questButton').hidden,false);
 assert.equal(element('questButton').onclick(),true);
 assert.equal(element('quest').hidden,false);
 element('closeQuest').onclick();
 run('enterDungeon(27)');
 assert.equal(element('villageMenu').hidden,true);
 assert.equal(ctx.document.body.classList.contains('quiet'),false);
 assert.equal(ctx.document.body.classList.contains('exploration-menu'),false);
});

test('Un décor non décodé ne bloque ni la caméra ni les portes, la version garde une page autonome',()=>{
 class BrokenArt{set src(value){this.complete=true;this.naturalWidth=0;}}
 const {run}=boot(new Map(),BrokenArt,undefined,true);
 assert.equal(run('villageArtReady()'),false);
 assert.doesNotThrow(()=>run('draw()'));
 walkVillagePath(run,mainTrail);
 assert.equal(run('forestState.active'),true);
 assert.doesNotMatch(html,/<script[^>]+src=/i);
});

test('Le lien ordinaire n’affiche pas la couverture et lit les anciennes sauvegardes',()=>{
 const storage=waterSave({gold:81});
 const game=boot(storage,undefined,undefined,true,'?v=nouvelle&presentation=0');
 assert.match(html,/<section id="chapterScreen" role="dialog"[^>]+ hidden>/);
 assert.equal(game.run('presentationMode||chapterScreenOpen||paused'),false);
 assert.equal(game.run('saveKey'),legacyInventoryKey);
 assert.equal(game.run('walletGold'),81);
 assert.equal(storage.size,1);
});

test('La couverture de présentation arrête le jeu et reçoit le focus jusqu’à Jouer',()=>{
 const {run,element,ctx}=boot(new Map(),undefined,undefined,true,'?presentation=1&v=0.27');
 assert.equal(element('chapterScreen').hidden,false);
 assert.equal(element('chapterScreen').attrs['data-scene'],'cover');
 assert.match(element('chapterTitle').textContent,/Chroniques de Brumelande/);
 assert.equal(element('chapterButton').textContent,'Jouer');
 assert.equal(ctx.document.activeElement.id,'chapterButton');
 for(const id of ['top','joy','c','villageGuide'])assert.equal(element(id).inert,true);
 run("onkeydown({key:'ArrowRight'});update(.04);");
 assert.equal(run("p.x===villageStart.x&&!keys.ArrowRight&&paused"),true);
 element('chapterButton').onclick();
 assert.equal(element('chapterScreen').hidden,true);
 assert.equal(ctx.document.activeElement.id,'c');
 assert.equal(run('villageState.active&&!paused&&!chapterScreenOpen'),true);
 assert.equal(element('top').inert,false);
});

test('Sauvegardes, partie active, préférence audio et reprise de démonstration sont isolées',()=>{
 const storage=waterSave({gold:81});
 const old=storage.get(legacyInventoryKey);
 storage.set('brumelande.active-slot.v1','1');
 storage.set('brumelande.sound.v1','on');
 const game=boot(storage,undefined,undefined,true,'?presentation=1');
 const {run,element}=game;
 assert.equal(run('walletGold'),0);
 assert.equal(run('soundEnabled'),false);
 element('chapterButton').onclick();
 assert.equal(pickSlot(game,2),true);
 run('walletGold=12;saveInventory();enterDungeon(101)');
 assert.equal(JSON.parse(storage.get('brumelande.presentation.inventory.v1.slot2')).gold,12);
 assert.equal(storage.get('brumelande.presentation.active-slot.v1'),'2');
 assert.ok(storage.has('brumelande.presentation.expedition.v1.slot2'));
 assert.equal(storage.has('brumelande.expedition.v1.slot2'),false);
 assert.equal(storage.get('brumelande.active-slot.v1'),'1');
 assert.equal(storage.get('brumelande.sound.v1'),'on');
 assert.equal(storage.get(legacyInventoryKey),old);
 const reload=boot(storage,undefined,undefined,true,'?presentation=1');
 assert.equal(reload.run('activeSlot+":"+walletGold+":"+!!currentCamp()'),'2:12:true');
});

test('Remettre la pierre affiche une fin de chapitre après sauvegarde, sans rejouer au rechargement',()=>{
 const storage=waterSave({fountainQuest:'stone',experience:21});
 const game=familyGame(storage),{run,element,ctx}=game;
 element('questButton').onclick();
 element('fountainQuestAction').onclick();
 assert.equal(run('questOpen'),false);
 assert.equal(run('chapterScreenOpen&&paused&&villageState.active'),true);
 assert.equal(JSON.parse(storage.get(legacyInventoryKey)).fountainQuest,'flowing');
 assert.equal(element('chapterScreen').attrs['data-scene'],'ending');
 assert.match(element('chapterTitle').textContent,/La fontaine coule à nouveau/);
 assert.match(element('chapterFooter').textContent,/sauvegardée.*\+16 XP/);
 assert.equal(ctx.document.activeElement.id,'chapterButton');
 element('chapterButton').onclick();
 assert.equal(run('chapterScreenOpen||paused||!villageState.active'),false);
 const restored=familyGame(storage);
 assert.equal(restored.run('chapterScreenOpen||fountainQuest!=="flowing"'),false);
});

test('La fin de chapitre ne s’affiche pas si la sauvegarde échoue',()=>{
 const {run,element,ctx}=familyGame(waterSave({fountainQuest:'stone'}));
 element('questButton').onclick();
 ctx.localStorage.setItem=()=>{throw Error('quota');};
 element('fountainQuestAction').onclick();
 assert.equal(run('chapterScreenOpen||!questOpen||fountainQuest!=="stone"'),false);
 assert.match(element('fountainQuestStatus').textContent,/Impossible de sauvegarder/);
 assert.equal(ctx.document.activeElement.id,'fountainQuestStatus');
});

test('Le rendu Retina plafonne à 1280×720 sans changer la caméra ni le format classique',()=>{
 const {run,ctx,element}=boot(new Map(),undefined,undefined,true);
 ctx.innerWidth=852;ctx.innerHeight=393;ctx.devicePixelRatio=3;
 const cam=run('JSON.stringify(overworldCamera(p.x,p.y))');
 run('alignGameSurface()');
 assert.deepEqual([element('c').width,element('c').height],[1280,720]);
 assert.equal(run('JSON.stringify(overworldCamera(p.x,p.y))'),cam);
 ctx.innerWidth=640;ctx.innerHeight=360;ctx.devicePixelRatio=1;run('alignGameSurface()');
 assert.deepEqual([element('c').width,element('c').height],[640,360]);
 const classic=boot(new Map(),undefined,undefined,true,'?rendu=classique');
 classic.run('draw();alignGameSurface()');
 assert.equal(classic.run('paintedArt'),false);
 assert.equal(classic.run('paintedWoodland.size+artBacking.size'),0);
});

test('Chaque donjon a un décor peint autonome pour les quatre types de salles, avec un cache de deux',()=>{
 const {run}=boot(new Map(),undefined,undefined,true);
 const traces=JSON.parse(run(`JSON.stringify((()=>{
  const results=[];
  for(const region of ['ruins','cave','water']){
   for(const type of ['entrance','combat','treasure','boss']){
    g.fillRect=()=>{};const plate=artDungeon(region,type,'');
    if(artDungeon(region,type,'')!==plate)throw Error('cache');
    results.push([plate.width,plate.height,artBacking.size]);
   }
  }
  return results;
 })())`));
 assert.equal(traces.length,12);
 assert.ok(traces.every(([w,h,n])=>w===1280&&h===640&&n<=2));
});

test('Le passage du mode classique au mode peint conserve la même partie locale',()=>{
 const saves=waterSave({fountainQuest:'flowing'});
 const before=[...saves];
 const painted=familyGame(saves);
 const classic=boot(saves,undefined,undefined,true,'?rendu=classique');
 assert.equal(painted.run('createSaveTransfer()'),classic.run('createSaveTransfer()'));
 painted.run('draw();enterForest();draw()');
 classic.run('draw();enterForest();draw()');
 assert.equal(painted.run('JSON.stringify([p.x,p.y,forestState.index])'),classic.run('JSON.stringify([p.x,p.y,forestState.index])'));
 assert.deepEqual([...saves],before);
});

test('Le joystick principal survit à un échec de capture et ignore l’autre doigt',()=>{
 const {run,element}=boot(new Map(),undefined,undefined,true);
 const joy=element('joy');
 joy.setPointerCapture=()=>{throw Error('annulation système');};
 let prevented=false;
 joy.onpointerdown({button:0,pointerId:4,clientX:50,clientY:50,currentTarget:joy,preventDefault(){prevented=true;}});
 assert.equal(prevented,true);
 assert.equal(run('joyPointer'),4);
 run('joyFollow({pointerId:6,clientX:100,clientY:30});joyEventStop({pointerId:6})');
 assert.equal(run('jx'),0);
 run('joyFollow({pointerId:4,clientX:150,clientY:50})');
 assert.equal(run('jx'),1);
 run('joyEventStop({pointerId:4})');
 assert.equal(run('jx===0&&jy===0&&joyPointer===null'),true);
});
