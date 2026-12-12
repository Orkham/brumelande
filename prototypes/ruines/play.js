(()=>{
 'use strict';
 const M=Ruins,$=id=>document.getElementById(id);
 const main=$('stage'),canvas=$('world'),g=canvas.getContext('2d',{alpha:false});
 const keys=new Set(),motion=matchMedia('(prefers-reduced-motion: reduce)'),portrait=matchMedia('(orientation:portrait) and (pointer:coarse)');
 const intro=$('intro'),map=$('map'),result=$('result'),hint=$('hint'),joy=$('joy');
 let active=false,state=M.make(),prevZone='seuil',last=0,carry=0,queuedA=false,queuedD=false,heldSince=null,heldFor=0,hintEnd=0,lastNotice,calledFrom=null,stick=null,attackPointer=null,announced=false;
 const notices={
  seuil:'Avance par l’arche éclairée.',
  mosa:'La mosaïque marque le carrefour : tout droit, ou un détour au nord.',
  citerne:'Le couloir du fond rejoint la salle de la sentinelle.',
  sentinelle:'Auto à 100 % : approche-toi pour frapper. Esquive le cercle ambré.',
  belvedere:'Avance jusqu’au bord du belvédère.',
  opened:'La grille est levée. Le belvédère est à l’est.'
 };
 const attack=$('attack');
 const stickStyles=['--ox','--oy','--kx','--ky'];
 const running=()=>active&&intro.hidden&&result.hidden&&!map.open&&!document.hidden&&!portrait.matches;
 // Safari may reject capture if a system gesture has already interrupted this pointer.
 // Window-level handlers still see movement/release inside the browser when capture fails.
 const capture=(element,id)=>{try{element.setPointerCapture?.(id);}catch{/* Use the window handlers. */}};
 const release=(element,id)=>{try{if(element.hasPointerCapture?.(id))element.releasePointerCapture(id);}catch{/* Already gone. */}};
 const clearStick=()=>{
  const id=stick?.id;
  stick=null;
  stickStyles.forEach(k=>joy.style.removeProperty(k));
  if(id!==undefined)release(joy,id);
 };
 const clearAttack=(fire=false)=>{
  const id=attackPointer;
  attackPointer=null;
  if(fire)endAttack();else heldSince=null;
  if(id!==null)release(attack,id);
 };
 const pauseInput=()=>{clearStick();clearAttack();keys.clear();heldFor=0;queuedA=false;queuedD=false;};
 for(const event of ['selectstart','contextmenu','dragstart']){
  main.addEventListener(event,e=>{
   if(running()&&e.target?.closest?.('#world,#hud,#hint,#touch')&&e.cancelable)e.preventDefault();
  },true);
 }
 const announce=key=>{
  if(!notices[key])return;
  hint.textContent=notices[key];hint.hidden=false;hintEnd=state.clock+4.8;
 };
 function syncPanels(){
  const blocked=!active||!result.hidden||map.open;
  $('shade').hidden=active&&result.hidden;
  $('touch').hidden=blocked;$('hud').hidden=blocked;
  if(blocked)hint.hidden=true;
 }
 function drawMap(){
  const n=10,x=5,y=7,h=185,w=610;
  // Same floor rectangles as the game, only scaled; numbered labels reference the notes.
  const rec=([x1,y1,x2,y2],str)=>'<rect x="'+(x+x1*n)+'" y="'+(y+(y1-4)*n*.68)+'" width="'+((x2-x1+1)*n)+'" height="'+((y2-y1+1)*n*.68)+'" '+str+'/>';
  const loc=(tx,ty)=>[x+tx*n,y+(ty-4)*n*.68];
  const center=(name)=>loc(...M.checkpoints[name]);
  const path=(points,color,dash='')=>'<polyline points="'+points.map(p=>loc(...p).join(',')).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="3" '+dash+' stroke-linejoin="round" stroke-linecap="round"/>';
  const marker=(name,i)=>{const [cx,cy]=center(name);return '<circle cx="'+cx+'" cy="'+cy+'" r="13" fill="#192532" stroke="#f4da9f" stroke-width="1.5"/><text x="'+cx+'" y="'+(cy+4.5)+'" text-anchor="middle" fill="#fde4b1" font-family="system-ui,sans-serif" font-weight="800" font-size="13">'+i+'</text>';};
  const [px,py]=loc(state.player.x/M.T,state.player.y/M.T);
  $('diagram').innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Plan des Ruines. Le Seuil, la Mosaïque, la Sentinelle et le Belvédère sont reliés. Au nord, la Citerne offre une autre route."><rect width="100%" height="100%" fill="#111c29"/>'+
   [...M.rooms.map(r=>r.box),...M.passages].map(r=>rec(r,'fill="#2c4550" stroke="#587074" stroke-width=".75"')).join('')+
   rec(M.obstacles[0],'fill="#20717c" stroke="#76a5a9"')+
   path([[7.5,20.5],[13,20.5],[18,19.5],[26,19.5],[39.7,19.5],[45.5,19.5]],'#efc97a')+
   path([[45.5,19.5],[54,19.7]],'#d9b479','stroke-dasharray="3 4"')+
   path([[21.5,19.5],[21.5,6.6],[40.6,6.6],[40.6,19.5]],'#9ae1d2','stroke-dasharray="5 5"')+
   Object.keys(M.checkpoints).map((name,i)=>marker(name,i+1)).join('')+
   '<circle cx="'+px+'" cy="'+py+'" r="4.25" fill="#f3ada7" stroke="#111c29" stroke-width="1.25"/></svg>';
 }
 function openMap(source){if(map.open)return;calledFrom=source;drawMap();pauseInput();map.showModal();syncPanels();$('closeMap').focus();}
 map.addEventListener('close',()=>{pauseInput();syncPanels();if(calledFrom)calledFrom.focus();calledFrom=null;});
 for(const id of ['introMap','openMap','resultMap'])$(id).onclick=()=>openMap($(id));
 $('closeMap').onclick=()=>map.close();
 const showResult=()=>{
  const dead=state.dead;
  $('resultTitle').textContent=dead?'Le héros a besoin de souffler':'Les piliers à l’horizon';
  $('resultText').textContent=dead?'Tu peux recommencer. Aucune sauvegarde n’a été touchée.':
    (state.visitedCistern?'Tu as traversé la citerne et ouvert la grille.':'La sentinelle est vaincue. Tu peux revenir par la citerne.');
  $('resume').hidden=dead;
  result.hidden=false;pauseInput();syncPanels();$('resultTitle').focus({preventScroll:true});
 };
 const start=()=>{
  active=true;intro.hidden=true;result.hidden=true;syncPanels();announce('seuil');
  $('openMap').focus({preventScroll:true});$('openMap').blur();
 };
 $('start').onclick=start;
 $('reset').onclick=()=>{state=M.make();announced=false;prevZone='seuil';lastNotice=null;start();};
 $('resume').onclick=()=>{result.hidden=true;syncPanels();$('openMap').focus({preventScroll:true});$('openMap').blur();};
 const controlKeys=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','KeyZ','KeyQ','ShiftLeft','ShiftRight','Space']);
 function beginAttack(){if(heldSince===null)heldSince=state.clock;}
 function endAttack(){if(heldSince===null)return;heldFor=Math.max(0,state.clock-heldSince);heldSince=null;queuedA=true;}
 document.addEventListener('keydown',e=>{
  if(!running()||!controlKeys.has(e.code)||(e.target instanceof HTMLButtonElement&&e.code==='Space'))return;
  e.preventDefault();keys.add(e.code);if(e.repeat)return;
  if(e.code==='Space')beginAttack();if(e.code.startsWith('Shift'))queuedD=true;
 });
 document.addEventListener('keyup',e=>{
  if(!controlKeys.has(e.code))return;
  if(running()&&e.code==='Space'&&keys.has(e.code)){e.preventDefault();endAttack();}
  keys.delete(e.code);
 });
 function joystick(e){
  const x=e.clientX-stick.ox,y=e.clientY-stick.oy,d=Math.hypot(x,y),range=31;
  stick.dx=d<4?0:x/Math.max(range,d);stick.dy=d<4?0:y/Math.max(range,d);
  joy.style.setProperty('--kx',(stick.ox-stick.rect.left+stick.dx*range)+'px');joy.style.setProperty('--ky',(stick.oy-stick.rect.top+stick.dy*range)+'px');
 }
 joy.onpointerdown=e=>{
  if(!running()||stick||(e.pointerType==='mouse'&&e.button!==0))return;
  e.preventDefault();
  const rect=joy.getBoundingClientRect();
  stick={id:e.pointerId,ox:e.clientX,oy:e.clientY,rect,dx:0,dy:0};
  capture(joy,e.pointerId);
  joy.style.setProperty('--ox',(e.clientX-rect.left)+'px');joy.style.setProperty('--oy',(e.clientY-rect.top)+'px');joystick(e);
 };
 window.addEventListener('pointermove',e=>{if(running()&&stick?.id===e.pointerId)joystick(e);},{passive:true});
 const stopStick=e=>{if(stick?.id===e.pointerId)clearStick();};
 const stopAttack=e=>{if(attackPointer===e.pointerId)clearAttack();};
 joy.onlostpointercapture=stopStick;
 $('dodge').onpointerdown=e=>{if(running()&&e.button===0){e.preventDefault();queuedD=true;}};
 $('dodge').onclick=e=>{if(running()&&e.detail===0)queuedD=true;};
 attack.onpointerdown=e=>{
  if(!running()||attackPointer!==null||e.button!==0)return;e.preventDefault();
  attackPointer=e.pointerId;capture(attack,e.pointerId);beginAttack();
 };
 attack.onlostpointercapture=stopAttack;
 attack.onclick=e=>{if(running()&&e.detail===0){heldFor=0;queuedA=true;}};
 window.addEventListener('pointerup',e=>{stopStick(e);if(attackPointer===e.pointerId)clearAttack(running());});
 window.addEventListener('pointercancel',e=>{stopStick(e);stopAttack(e);});
 window.addEventListener('blur',pauseInput);
 window.addEventListener('pagehide',pauseInput);
 document.addEventListener('visibilitychange',pauseInput);
 if(portrait.addEventListener)portrait.addEventListener('change',pauseInput);else if(portrait.addListener)portrait.addListener(pauseInput);
 const press=(...names)=>names.some(k=>keys.has(k))?1:0;
 const draw=()=>{
  const zone=M.roomAt(state.player.x,state.player.y);
  if(zone)prevZone=zone.id;
  const name=M.rooms.find(r=>r.id===prevZone).name;
  if(main.dataset.scene!==prevZone){main.dataset.scene=prevZone;$('region').textContent=name;}
  $('hp').value=state.player.hp;$('hpText').textContent=state.player.hp+' / 30';
  $('charge').value=state.charge;
  const c=Math.floor(state.charge);
  $('chargeText').textContent=heldSince!==null&&state.charge===100&&state.clock-heldSince>=.65?'Coup chargé':c===100?'Auto prête':'Charge '+c+' %';
  $('dodge').classList.toggle('cooling',state.player.cool>0);
  if(state.hint!==lastNotice){lastNotice=state.hint;announce(state.hint);}
  if(hintEnd<=state.clock||!running())hint.hidden=true;
  if((state.finished||state.dead)&&!announced){announced=true;showResult();}
  RuinsArt.render(g,state,motion.matches);
 };
 function frame(ms){
  const elapsed=Math.min(.07,(ms-(last||ms))/1000);last=ms;
  if(running()){
   carry+=elapsed;
   while(carry>=1/60){
    const x=(stick?.dx||0)+press('KeyD','ArrowRight')-press('KeyA','KeyQ','ArrowLeft');
    const y=(stick?.dy||0)+press('KeyS','ArrowDown')-press('KeyW','KeyZ','ArrowUp');
    M.tick(state,{x,y,dodge:queuedD,attack:queuedA,hold:heldSince!==null,held:heldFor},1/60);
    queuedD=false;queuedA=false;carry-=1/60;
   }
  }else carry=0;
  if(!document.hidden)draw();
  requestAnimationFrame(frame);
 }
 syncPanels();requestAnimationFrame(frame);
})();
