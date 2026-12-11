'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const base='https://orkham.github.io/brumelande/';
const game=base+'index.html';
const worker=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const read=name=>fs.readFileSync(path.join(root,name));

function startWorker({fetcher,cachePut=async()=>{},store,failInstall=false}={}){
 const events=new Map(),removed=[];
 const entries=new Map(store??[[game,new Response('ancienne version',{headers:{'content-type':'text/html'}})]]);
 const seen={added:[],skipped:false,claimed:false};
 const cache={
  async addAll(requests){if(failInstall)throw Error('Bad asset');seen.added.push(...requests.map(x=>[x.url,x.cache]));},
  async put(src,response){await cachePut(src,response);entries.set(src,response);}
 };
 vm.runInNewContext(worker,{
  self:{location:{href:base+'sw.js'},addEventListener:(name,fn)=>events.set(name,fn),
   async skipWaiting(){seen.skipped=true;},clients:{async claim(){seen.claimed=true;}}},
  caches:{open:async()=>cache,keys:async()=>['brumelande-shell-v0','brumelande-shell-v1','another-project'],
   delete:async k=>removed.push(k), match:async k=>entries.get(k)?.clone()},
  fetch:fetcher??(async()=>{throw Error('Sans réseau');}),URL,Request,Response,AbortController,setTimeout,clearTimeout
 });
 const lifecycle=name=>{let done;events.get(name)({waitUntil:p=>{done=p;}});return done;};
 const request=(url,mode='navigate',method='GET')=>{let answer;events.get('fetch')({request:{url,mode,method},respondWith:p=>{answer=p;}});return answer;};
 return {seen,removed,entries,lifecycle,request};
}

test('Le manifeste est installable à la racine du jeu et les icônes PNG ont les dimensions annoncées',()=>{
 const manifest=JSON.parse(read('manifest.webmanifest'));
 assert.equal(new URL(manifest.start_url,base).href,base);
 assert.equal(new URL(manifest.scope,base).href,base);
 assert.equal(new URL(manifest.id,base).href,base);
 assert.equal(manifest.display,'standalone');
 assert.equal(manifest.orientation,'landscape');
 assert.deepEqual(manifest.icons.map(x=>x.sizes),['192x192','512x512']);
 for(const icon of manifest.icons){
  const [w,h]=icon.sizes.split('x').map(Number),bytes=read(icon.src);
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16),w);assert.equal(bytes.readUInt32BE(20),h);
 }
 const html=read('index.html').toString('utf8');
 assert.match(html,/rel="manifest" href="\.\/manifest\.webmanifest"/);
 assert.match(html,/rel="apple-touch-icon".*brumelande-192\.png/);
 assert.match(html,/serviceWorker\.register\('\.\/sw\.js'\)/);
});

test('L’installation précache le jeu entier et ne prend le contrôle qu’avec les fichiers disponibles',async()=>{
 const app=startWorker();
 await app.lifecycle('install');
 assert.deepEqual(app.seen.added,[[game,'reload'],[base+'manifest.webmanifest','reload'],[base+'icons/brumelande-192.png','reload'],[base+'icons/brumelande-512.png','reload']]);
 assert.equal(app.seen.skipped,true);
 await app.lifecycle('activate');
 assert.deepEqual(app.removed,['brumelande-shell-v0']);
 assert.equal(app.seen.claimed,true);
 const broken=startWorker({failInstall:true});
 await assert.rejects(broken.lifecycle('install'));
 assert.equal(broken.seen.skipped,false);
});

test('Hors ligne, le jeu s’ouvre par son icône ou depuis un lien de version sans intercepter les autres pages',async()=>{
 const app=startWorker();
 for(const url of [base,base+'?v=latest',game,game+'?v=latest']){
  assert.equal(await (await app.request(url)).text(),'ancienne version');
 }
 assert.equal(app.request('https://example.com/brumelande/'),undefined);
 assert.equal(app.request('https://orkham.github.io/autre/'),undefined);
 assert.equal(app.request(base+'README.md'),undefined);
 assert.equal(app.request(base+'prototypes/ruines/'),undefined);
 assert.equal(app.request(base+'prototypes/galerie-peinte/'),undefined);
 assert.equal(app.request(base+'prototypes/ruines/ruins.js','same-origin'),undefined);
 assert.equal(app.request(base,'navigate','POST'),undefined);
});

test('Une version en ligne valide remplace la copie locale ; une panne ne l’efface pas',async()=>{
 let offline=false,broken=false;
 const app=startWorker({fetcher:async()=>{
  if(offline)throw Error('pas de réseau');
  if(broken)return new Response('panne',{status:503});
  return new Response('nouvelle version',{headers:{'content-type':'text/html; charset=utf-8'}});
 }});
 assert.equal(await (await app.request(base+'?v=1')).text(),'nouvelle version');
 broken=true;
 assert.equal(await (await app.request(base)).text(),'nouvelle version');
 offline=true;
 assert.equal(await (await app.request(base)).text(),'nouvelle version');
});

test('Une écriture de cache impossible ne bloque pas la version en ligne',async()=>{
 const app=startWorker({cachePut:async()=>{throw Error('Quota');},
 fetcher:async()=>new Response('en ligne',{headers:{'content-type':'text/html'}})});
 assert.equal(await (await app.request(base)).text(),'en ligne');
 assert.equal(await app.entries.get(game).clone().text(),'ancienne version');
});
