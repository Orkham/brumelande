/* Original Ruins tile painter. Only the hero/sentinel sheets and the
   reference image come from Brumelande V0.27. */
window.RuinsArt=(()=>{
 'use strict';
 const M=Ruins,{T,VW,VH}=M;
 const tex=(x,y,n=0)=>{let a=Math.imul(x+971,0x45d9f3b)^Math.imul(y+187,0x119de1f3)^Math.imul(n+29,0x27d4eb2d);a^=a>>>16;a=Math.imul(a,1597334677);return((a^(a>>>13))>>>0)/4294967296};
 const px=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
 const rect=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
 const ellipse=(g,x,y,rx,ry,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*Math.PI);g.fill();};
 const pool=Ruins.obstacles[0].map((n,i)=>(n+(i>=2?1:0))*T);
 const torches=[[173,300],[174,356],[246,282],[246,369],[455,278],[507,286],[550,282],[721,273],[720,387],[793,291],[852,278],[852,358],[353,103],[656,103]];
 const arches=[[192,319],[486,311],[760,319]];
 const image=url=>{const im=new Image();im.src='../ruines/'+url;return im;};
 const hero=image('hero.png'),foe=image('foes.png');
 const ready=im=>im.complete&&im.naturalWidth;
 const col=[0,1,2,1,0,4,3,4],mirror=[false,false,false,true,true,true,false,false];
 const arch=(g,x,y)=>{
  g.save();g.translate(x,y);
  const gold=g.createLinearGradient(-18,-29,18,0);gold.addColorStop(0,'#a8a994');gold.addColorStop(1,'#586b71');
  g.beginPath();g.moveTo(-14,-9);g.lineTo(-14,-22);g.arc(0,-22,14,Math.PI,0);g.lineTo(14,-9);
  g.lineWidth=6.4;g.strokeStyle=gold;g.stroke();
  g.lineWidth=.8;g.strokeStyle='#eee6c78c';g.stroke();
  for(const side of [-1,1])ellipse(g,side*14,-8,4,1.9,'#788b82');
  ellipse(g,0,-36,2.4,2.9,'#baa780');
  g.restore();
 };
 function render(g,s,calm=false){
  const {player:p,enemy:e,clock}=s,c=M.camera(p.x,p.y);
  const time=calm?0:clock;
  g.save();g.scale(g.canvas.width/VW,g.canvas.height/VH);
  g.imageSmoothingEnabled=false;
  GalleryPaint.paintRoute(g,c);g.save();g.translate(-c.x,-c.y);
  GalleryPaint.paint(g);
  const show=(x,y)=>x>c.x-60&&x<c.x+VW+60&&y>c.y-55&&y<c.y+VH+55;
  for(let i=0;i<torches.length;i++){
   const [x,y]=torches[i];if(!show(x,y)||GalleryPaint.isLamp(x,y))continue;
   const o=Math.floor(Math.sin(time*8+i*2)*1.5);
   g.globalAlpha=.7+.23*Math.sin(time*6+i);
   ellipse(g,x,y,3.8,2.15,'#896952');ellipse(g,x,y-3,2.7,3.1,'#df8a52');
   ellipse(g,x,y-4-o*.4,1.72,3.6+o*.5,'#fac575');ellipse(g,x-.2,y-3,1.05,1.9,'#fff2a1');
   g.globalAlpha=1;
  }
  if(show(pool[0],pool[1]))for(let i=0;i<10;i++){
   const x=pool[0]+7+Math.floor(tex(i,5)*73+time*8)%77,y=pool[1]+10+Math.floor(tex(i,8)*28);
   px(g,x,y,3+i%4,1,i%2?'#b3e1cf70':'#b3e1cf40');
  }
  GalleryPaint.lights(g,time,calm);
  for(const [x,y] of arches)if(show(x,y))arch(g,x,y);
  if(show(760,317)){
   const top=s.cleared?291:289, len=s.cleared?7:57;
   px(g,750,288,3,62,'#444a5c');px(g,765,288,3,62,'#61677a');
   for(let i=0;i<3;i++){px(g,754+i*4,top,2,len,'#6f655e');px(g,754+i*4,top,1,len,'#b8a78b');}
   if(!s.cleared){px(g,753,319,11,3,'#3b373e');px(g,756,316,5,5,'#dfb06c');}
   else px(g,756,291,5,4,'#a1dcc4');
  }
  if(e.hp>0&&e.active&&e.tell>0){
   const f=1-Math.max(0,e.tell/.62);
   ellipse(g,e.x,e.y-2,32,28,'#ee944046');g.strokeStyle='#ffbc74';g.lineWidth=1.5;
   g.beginPath();g.ellipse(e.x,e.y-2,32,28,0,-Math.PI/2,-Math.PI/2+Math.PI*2*(.33+.67*f));g.stroke();
   if(f>.45)px(g,e.x-1,e.y-39,2,6,'#ffc980');
  }
  const layers=M.pillars.map(([tx,ty])=>({x:(tx+.5)*T,y:(ty+.65)*T,type:'pillar'})).filter(o=>show(o.x,o.y));
  layers.push({...p,type:'hero'});if(show(e.x,e.y)&&e.hp>0)layers.push({...e,type:'enemy'});
  layers.sort((a,b)=>a.y-b.y);
  for(const o of layers){
   let {x,y}=o;
   switch(o.type){
    case 'pillar':GalleryPaint.pillar(g,x,y);break;
    case 'hero':{
     if(p.inv>0&&!p.dodge&&!calm&&Math.floor(time*21)%3===1)g.globalAlpha=.48;
     ellipse(g,x,y+1,10,4,'#141b29aa');const d=(Math.round(p.facing/(Math.PI/4))+8)%8;
     const row=p.dodge>0?3:p.strike>0?(p.strike>.12?2:3):p.step?[0,1,0,2][Math.floor(time*13)%4]:0;
     if(ready(hero)){
      g.save();g.translate(Math.round(x),Math.round(y));if(mirror[d])g.scale(-1,1);
      g.drawImage(hero,col[d]*54,row*56,54,56,-19,-31,38,39);g.restore();
     }else{px(g,x-5,y-15,10,14,'#9b5544');px(g,x-4,y-21,8,7,'#f4c38e');}
     g.globalAlpha=1;
     if(p.strike>0){
      const large=p.heavy, r=large?31:24, a=p.facing;
      g.lineWidth=large?4:2.5;g.strokeStyle=large?'#f6d799':'#e6f4d8';
      g.beginPath();g.arc(x,y-3,r,a-(large?2.45:.83),a+(large?2.45:.83));g.stroke();
     }
     if(p.dodge>0){g.strokeStyle='#b9eed98b';g.lineWidth=1.2;g.beginPath();g.ellipse(x,y-4,11,8,0,0,2*Math.PI);g.stroke();}
     break;}
    case 'enemy':{
     ellipse(g,x,y+1,12,5,'#1c2434ba');const row=e.hit>0?3:e.tell>0?2:e.active?Math.floor(time*5)%2:0;
     if(ready(foe)){
      g.save();g.translate(Math.round(x),Math.round(y));if(p.x<e.x)g.scale(-1,1);
      g.drawImage(foe,74,row*72,74,72,-22,-37,44,43);g.restore();
     }else{px(g,x-7,y-19,14,17,'#b9b9ae');px(g,x-4,y-25,8,8,'#e3dac3');}
     if(e.active){px(g,x-12,y-35,24,3,'#27313e');px(g,x-12,y-35,Math.round(24*e.hp/24),2,'#e9a29a');}
     break;}
   }
  }
  // Fireflies stay off the centerline and stop drifting in reduced-motion mode.
  for(let i=0;i<32;i++){
   const x=55+tex(i,33)*840,y=85+tex(i,8)*323;
   if(!show(x,y)||M.inside(Math.floor(x/T),Math.floor(y/T)))continue;
   const intensity=.34+.29*Math.sin(time*2.7+i);
   g.globalAlpha=intensity;px(g,x+Math.sin(time+i)*4,y+2*Math.cos(time*.7+i),1+i%3,1,i%3===0?'#f6d997':'#a0d4be');g.globalAlpha=1;
  }
  g.restore();g.restore();
 }
 return {render};
})();
