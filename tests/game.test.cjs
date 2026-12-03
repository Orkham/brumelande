'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i)?.[1];

function boot() {
  assert.ok(script, 'Le jeu doit contenir son script principal');
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      id, style: {}, textContent: '', clientWidth: 100,
      setPointerCapture() {}, hasPointerCapture() { return true; },
      getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 }; },
      getContext() { return graphics; }
    });
    return elements.get(id);
  }
  const graphics = new Proxy({}, {
    get(target, key) {
      if (key in target) return target[key];
      return () => {};
    },
    set(target, key, val) { target[key] = val; return true; }
  });
  const doc = {
    hidden: false,
    getElementById: element,
    addEventListener() {},
    documentElement: { requestFullscreen: async () => {} }
  };
  const ctx = vm.createContext({
    document: doc,
    innerHeight: 360, innerWidth: 640,
    performance: { now: () => 0 },
    requestAnimationFrame() {},
    Math, console, alert() {}
  });
  vm.runInContext(script, ctx, { filename: 'index.html', timeout: 2000 });
  const run = (expression) => vm.runInContext(expression, ctx, { timeout: 2000 });
  return { run, element, ctx };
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
