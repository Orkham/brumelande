/* The level, annotated map and gameplay share one coordinate system. */
(function(root,factory){const game=factory();if(typeof module==='object')module.exports=game;else root.Ruins=game})(globalThis,()=>{
  'use strict';
  const T=16,W=60,H=32,VW=384,VH=216,SCALE=1/T;
  const rooms=[
    {id:'seuil',name:'Le Seuil',box:[3,17,10,23]},
    {id:'mosa',name:'Galerie de la Mosaïque',box:[14,14,29,25]},
    {id:'citerne',name:'Citerne des Lueurs',box:[20,5,41,8]},
    {id:'sentinelle',name:'Salle de la sentinelle',box:[33,14,46,25]},
    {id:'belvedere',name:'Belvédère des Piliers',box:[49,16,56,23]}
  ];
  const passages=[[10,19,14,21],[29,18,33,21],[46,18,49,21],[20,8,22,14],[39,8,41,14],[25,8,36,11]];
  const pillars=[[16,16],[27,16],[16,23],[27,23],[35,16],[44,16],[35,23],[44,23],[52,17],[52,22]];
  const obstacles=[[28,9,33,11],...pillars.map(([x,y])=>[x,y,x,y])];
  const walk=[...rooms.map(r=>r.box),...passages];
  const checkpoints=Object.freeze({
    start:[7.5,20.5],mosaic:[21.5,19.5],cistern:[31,6.6],guard:[39.7,19.5],finish:[54,19.7]
  });
  const GATE=[47,18,47,21];
  const inBox=(x,y,[x1,y1,x2,y2])=>x>=x1&&x<=x2&&y>=y1&&y<=y2;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const inside=(x,y)=>walk.some(r=>inBox(x,y,r));
  const solid=(x,y,cleared=false)=>!inside(x,y)||obstacles.some(r=>inBox(x,y,r))||(!cleared&&inBox(x,y,GATE));
  const canStand=(x,y,cleared=false,r=4)=>[[-r,-r],[r,-r],[-r,r],[r,r],[0,0]].every(([dx,dy])=>!solid(Math.floor((x+dx)*SCALE),Math.floor((y+dy)*SCALE),cleared));
  const camera=(x,y)=>({x:Math.round(clamp(x-VW/2,0,W*T-VW)),y:Math.round(clamp(y-VH/2,0,H*T-VH))});
  const roomAt=(x,y)=>rooms.find(r=>inBox(Math.floor(x*SCALE),Math.floor(y*SCALE),r.box));
  const points=(a)=>({x:a[0]*T,y:a[1]*T});
  const make=()=>({
    player:{...points(checkpoints.start),hp:30,facing:0,dodge:0,cool:0,dodgeAngle:0,strike:0,heavy:false,inv:0,step:false},
    enemy:{...points(checkpoints.guard),hp:24,active:false,tell:0,wait:.75,hit:0,facing:Math.PI},
    charge:100,cleared:false,finished:false,dead:false,clock:0,hint:null,seen:{seuil:true},attacks:0,visitedCistern:false
  });
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function traverse(actor,dx,dy,gate,r){
    if(canStand(actor.x+dx,actor.y,gate,r))actor.x+=dx;
    if(canStand(actor.x,actor.y+dy,gate,r))actor.y+=dy;
  }
  function line(a,b,done){
    const steps=Math.ceil(dist(a,b)/4);
    for(let i=1;i<steps;i++)if(!canStand(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps,done,0))return false;
    return true;
  }
  function tick(s,action={},dt){
    if(!Number.isFinite(dt)||dt<=0||s.dead)return s;
    dt=Math.min(.04,dt);
    const p=s.player,e=s.enemy;
    s.clock+=dt;
    p.strike=Math.max(0,p.strike-dt);p.inv=Math.max(0,p.inv-dt);p.cool=Math.max(0,p.cool-dt);e.hit=Math.max(0,e.hit-dt);
    let dx=clamp(Number(action.x)||0,-1,1),dy=clamp(Number(action.y)||0,-1,1);
    const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m;}
    if(m>.12&&p.dodge<=0)p.facing=Math.atan2(dy,dx);
    if(action.dodge&&p.cool<=0){p.dodge=.19;p.cool=.66;p.dodgeAngle=p.facing;p.inv=.27;}
    if(p.dodge>0){dx=Math.cos(p.dodgeAngle)*2.02;dy=Math.sin(p.dodgeAngle)*2.02;p.dodge=Math.max(0,p.dodge-dt);}
    const px=p.x,py=p.y;traverse(p,dx*95*dt,dy*95*dt,s.cleared,4);
    p.step=Math.hypot(p.x-px,p.y-py)>.18;
    s.charge=Math.min(100,s.charge+dt*100/1.26);
    const zone=roomAt(p.x,p.y);
    if(zone&&!s.seen[zone.id]){s.seen[zone.id]=true;s.hint=zone.id;}
    if(zone?.id==='citerne')s.visitedCistern=true;
    if(zone?.id==='sentinelle'&&e.hp>0)e.active=true;
    const distance=dist(e,p), visible=e.hp>0&&e.active&&distance<=30&&line(p,e,s.cleared);
    const automatic=visible&&s.charge>=100&&!action.hold;
    if((action.attack||automatic)&&p.strike<=0&&p.dodge<=0){
      p.heavy=s.charge>=100&&Number(action.held)>=.65;
      if(automatic)p.facing=Math.atan2(e.y-p.y,e.x-p.x);
      p.strike=.22;s.attacks++;
      const front=(p.x===e.x&&p.y===e.y)||Math.cos(p.facing-Math.atan2(e.y-p.y,e.x-p.x))>.45;
      if((visible||(p.heavy&&e.hp>0&&e.active&&distance<=36&&line(p,e,s.cleared)))&&(automatic||p.heavy||front)){
        e.hp=Math.max(0,e.hp-(p.heavy?15:s.charge>=100?8:3));e.hit=.19;
        if(!e.hp){s.cleared=true;s.hint='opened';e.tell=0;}
      }
      s.charge=0;
    }
    if(e.active&&e.hp>0){
      const inFight=p.x>=32*T&&p.x<=47*T&&p.y>=12*T&&p.y<=26*T;
      if(!inFight){e.tell=0;e.wait=.55;}
      else if(e.tell>0){
        e.tell-=dt;if(e.tell<=0){
          if(dist(e,p)<=32&&p.inv<=0&&line(e,p,s.cleared)){p.hp=Math.max(0,p.hp-6);p.inv=.65;if(!p.hp){s.dead=true;s.hint='dead';}}
          e.tell=0;e.wait=.94;
        }
      }else{
        e.wait=Math.max(0,e.wait-dt);
        if(distance>21&&distance<125){
          e.facing=Math.atan2(p.y-e.y,p.x-e.x);
          const cx=e.x,cy=e.y;
          traverse(e,Math.cos(e.facing)*37*dt,Math.sin(e.facing)*37*dt,s.cleared,5);
          if(e.x<33.4*T||e.x>46.5*T||e.y<14.4*T||e.y>25.5*T){e.x=cx;e.y=cy;}
        }else if(distance<=28&&e.wait<=0){e.tell=.62;}
      }
    }
    if(s.cleared&&zone?.id==='belvedere'&&p.x>53*T&&!s.finished){s.finished=true;s.hint='finish';}
    return s;
  }
  return {T,W,H,VW,VH,rooms,passages,pillars,obstacles,checkpoints,GATE,inside,solid,canStand,camera,roomAt,make,tick};
});
