/* Original Ruins tile painter. Only the hero/sentinel sheets and the
   reference image come from Brumelande V0.27. */
window.RuinsArt=(()=>{
 'use strict';
 const M=Ruins,{T,W,H,VW,VH}=M;
 const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};
 const land=make(W*T,H*T),b=land.getContext('2d',{alpha:false});
 const palettes={
  threshold:['#706857','#7f735b','#626250','#82795e','#555749','#93826a'],
  stone:['#515968','#5b6270','#49545f','#646b74','#3c4656','#727880'],
  cistern:['#3f5b62','#4b6668','#465e62','#536d6b','#314d58','#708078'],
  fight:['#645f65','#6e6666','#5b5f67','#756e6b','#504c58','#837672'],
  vista:['#525d72','#5b6379','#48536b','#666c81','#404964','#7c8391']
 };
 const colorWall=['#1b2435','#263347','#364057','#454b60','#555972','#60647b'];
 const tex=(x,y,n=0)=>{let a=Math.imul(x+971,0x45d9f3b)^Math.imul(y+187,0x119de1f3)^Math.imul(n+29,0x27d4eb2d);a^=a>>>16;a=Math.imul(a,1597334677);return((a^(a>>>13))>>>0)/4294967296};
 const px=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
 const rect=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
 const ellipse=(g,x,y,rx,ry,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*Math.PI);g.fill();};
 const poly=(g,pts,c)=>{g.fillStyle=c;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
 const tree=(g,x,y,n,scale=1)=>{
  g.save();g.translate(x,y);g.scale(scale,scale);
  const c=['#132832','#1d3b40','#254949','#315954','#446e5a','#619471'];
  const layer=(o,ci)=>{for(let i=0;i<o.length;i++){let [a,b,w,h]=o[i];px(g,a,b,w,h,c[ci])}};
  layer([[-24,-8,49,22],[-19,-18,42,41],[-10,-23,30,51],[-29,1,16,12]],0);
  layer([[-25,-8,44,16],[-16,-19,35,34],[-7,-23,20,17],[-16,10,35,9],[-21,-12,28,21]],1);
  layer([[-20,-9,30,15],[-11,-18,26,19],[-6,-20,17,9],[-13,3,28,11]],2);
  for(let i=0;i<30;i++){
   const k=tex(n,i,3),j=tex(n,i,4),a=Math.floor(-20+39*k),B=Math.floor(-19+35*j);
   if(Math.hypot((a+2)/20,(B+2)/16)<1) {
    px(g,a,B,2+Math.floor(k*8),2+(i%2),c[3+i%2]);
    if(i%4===0)px(g,a+1,B-1,2,1,c[4+(i%3===0?1:0)]);
   }
  }
  g.restore();
 };
 const vine=(g,x,y,n)=>{
  let ox=x;
  const len=9+Math.floor(tex(x,y,n)*24);
  for(let i=0;i<len;i++){if(i%3===0)x+=tex(ox,y+i,n)>.55?1:-1;px(g,x,y+i,2,1,'#2d4d47');if(i%4===1){const side=i%8===1?1:-1;px(g,x+(side<0?-3:1),y+i,4,2,'#496950');px(g,x+side*2,y+i-1,2,1,'#6d8259');}}
 };
 const floor=(x,y)=>{
  const X=x*T,Y=y*T,bank=y<=10?'cistern':x<13?'threshold':x>=49?'vista':x>=34?'fight':'stone',p=palettes[bank];
  const n=tex(x,y), edge=!M.inside(x-1,y)||!M.inside(x+1,y)||!M.inside(x,y+1)||!M.inside(x,y-1);
  rect(b,X,Y,T,T,p[4]);
  rect(b,X+(n>.74?1:0),Y+1,n>.74?14:15,14,p[Math.floor(n*4)]);
  px(b,X+1,Y+1,13,1,p[1]);px(b,X+1,Y+14,11,1,p[0]);
  for(let i=1;i<6;i++) {
   let a=2+Math.floor(tex(x,y,i)*11),j=2+Math.floor(tex(x,y,i+21)*11);
   px(b,X+a,Y+j,1+i%3,1,i%3===1?p[5]:p[0]);
  }
  if(n<.12){px(b,X+4,Y+5,4,1,p[4]);px(b,X+7,Y+6,1,3,p[4]);px(b,X+7,Y+9,4,1,p[4]);}
  if(edge&&tex(x,y,8)>.27) {
   const colors=['#425548','#4e6651','#677556'];
   for(let i=0;i<8;i++){const a=2+Math.floor(tex(x,y,i+33)*10),j=2+Math.floor(tex(x,y,i+47)*10);
    if((!M.inside(x-1,y)&&a<7)||(!M.inside(x+1,y)&&a>6)||(!M.inside(x,y-1)&&j<7)||(!M.inside(x,y+1)&&j>6))px(b,X+a,Y+j,2+i%4,1+i%2,colors[i%3]);}
  }
 };
 const stoneWall=(x,y)=>{
  const X=x*T,Y=y*T;
  const stage=M.inside(x,y+1)?2:M.inside(x,y+2)?1:0,cap=!M.inside(x,y+1)&&!M.inside(x,y+2);
  const c=colorWall;
  rect(b,X,Y,T,T,c[0]);
  for(let j=0;j<2;j++){
   const ry=Y+j*8,offset=(y+j)%2===0?6:11;
   px(b,X,ry,offset-1,7,c[stage+1+(tex(x,y,j)>.7?1:0)]);
   px(b,X+offset,ry,T-offset-1,7,c[stage+1]);
   px(b,X,ry,offset-1,1,c[stage+2]);px(b,X+offset,ry,T-offset-1,1,c[stage+2]);
   if(tex(x,y,j+3)>.62)px(b,X+2,ry+3,4,1,c[stage]);
  }
  if(stage===2){px(b,X,Y+13,16,1,c[4]);px(b,X,Y+14,16,2,c[0]);px(b,X,Y+16,16,3,'#151f2c88');}
  if(cap&&tex(x,y,4)>.64)vine(b,X+9,Y+3,x);
 };
 rect(b,0,0,W*T,H*T,'#141e2e');
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const n=tex(x,y);
  if(M.inside(x,y))floor(x,y);
  else if(M.inside(x,y+1)||M.inside(x,y+2)||M.inside(x,y+3))stoneWall(x,y);
  else {
   const p=['#172437','#1d2c3e','#192739','#1c293a'];
   rect(b,x*T,y*T,T,T,p[Math.floor(n*4)]);
   if(n<.3)px(b,x*T+3,y*T+8,6,2,'#263745');
  }
 }
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  if(M.inside(x,y)) {
   if(!M.inside(x-1,y)){px(b,x*T,y*T,2,16,'#292e39');px(b,x*T+2,y*T,1,16,'#7c807657');}
   if(!M.inside(x+1,y)){px(b,x*T+14,y*T,2,16,'#232b40');}
   if(!M.inside(x,y+1)){px(b,x*T,y*T+14,16,2,'#777b73');px(b,x*T,y*T+16,16,3,'#242f41');}
  }else if(!M.inside(x,y+1)&&!M.inside(x,y+2)&&!M.inside(x,y+3)&&tex(x,y,80)>.77&&!M.inside(x-1,y)&&!M.inside(x+1,y))tree(b,x*T+8,y*T+8,x+y*81,tex(x,y,88)<.8?.64:.84);
 }
 // Dappled light at the western entrance and a patterned floor at the crossroads.
 const lamp=(g,x,y,r,shade)=>{
  const light=g.createRadialGradient(x,y,0,x,y,r);light.addColorStop(0,shade);light.addColorStop(1,'#c7c19300');g.fillStyle=light;g.fillRect(x-r,y-r,r*2,r*2);
 };
 lamp(b,94,320,99,'#f3c57552');lamp(b,364,288,118,'#88a4bb29');lamp(b,386,102,105,'#86e0d43a');
 const diamond=(g,x,y,r,sy,c)=>poly(g,[[x,y-r*sy],[x+r,y],[x,y+r*sy],[x-r,y]],c);
 const cx=349,cy=319;
 b.save();ellipse(b,cx,cy,62,43,'#394859');ellipse(b,cx,cy,58,40,'#8b836c');ellipse(b,cx,cy,55,37,'#263a52');ellipse(b,cx,cy,51,34,'#5e6572');
 for(let j=-9;j<=9;j++)for(let i=-13;i<=13;i++){
  const rx=i*4+(j%2?2:0),ry=j*4;
  if((rx*rx/2500)+(ry*ry/1122)>=1)continue;
  const angle=Math.atan2(ry*1.35,rx),d=Math.hypot(rx,ry*1.38);
  const marks=Math.abs(Math.cos(angle*4))>.56&&d<44&&d>9;
  px(b,cx+rx-1,cy+ry-1,3,3,marks?['#b28a5e','#c3a470','#8cafae'][Math.floor(tex(i,j)*3)]:d<10?'#d8be82':d<29?'#566878':'#758287');
 }
 for(let a=0;a<8;a++){let angle=a*Math.PI/4;diamond(b,cx+Math.cos(angle)*46,cy+Math.sin(angle)*29,4,.78,'#ddc786');}
 diamond(b,cx,cy,9,.8,'#d9bc77');diamond(b,cx,cy,5,.75,'#8cc6b9');b.restore();
 // Cistern: openings have an unobstructed floor; the water basin is solid.
 const pool=[28*T,9*T,6*T,3*T];
 rect(b,pool[0]-1,pool[1],pool[2]+2,pool[3],'#232e40');
 rect(b,pool[0],pool[1],pool[2],pool[3]-3,'#697c79');
 rect(b,pool[0]+3,pool[1]+3,pool[2]-6,pool[3]-9,'#276372');
 rect(b,pool[0]+5,pool[1]+6,pool[2]-10,pool[3]-13,'#316f77');
 for(let i=0;i<49;i++)px(b,pool[0]+6+Math.floor(tex(i,1)*74),pool[1]+9+Math.floor(tex(i,2)*29),2+Math.floor(tex(i,3)*7),1,i%5===0?'#84bcb1':'#4a8f93');
 for(let i=0;i<6;i++)px(b,pool[0]+i*16,pool[1]+pool[3]-5,13,1,'#8f9990');
 // Architectural details; only the named pillars have a ground collision.
 const torches=[[173,300],[174,356],[246,282],[246,369],[455,278],[507,286],[550,282],[721,273],[720,387],[793,291],[852,278],[852,358],[353,103],[656,103]];
 const arches=[[192,319],[486,311],[760,319]];
 const foliage=[[48,253,.76],[54,397,.79],[143,394,.72],[206,416,.78],[471,431,.76],[585,440,.77],[740,412,.90],[879,417,.82],[912,365,.74],[907,221,.91],[305,67,.85],[682,72,.72]];
 foliage.forEach(([x,y,s],i)=>tree(b,x,y,i+101,s));
 for(const [x,y] of torches){
  lamp(b,x,y+7,51,'#e5a35038');px(b,x-3,y-2,7,5,'#2a2431');px(b,x-2,y+2,5,4,'#936d52');px(b,x-1,y+4,2,4,'#58434b');
 }
 for(let i=0;i<21;i++){
  const x=234+Math.round(tex(i,7)*240),y=221+Math.round(tex(i,6)*22);
  if(Math.abs(x-340)>20&&tex(i,9)>.3)vine(b,x,y,i);
 }
 for(let j=0;j<9;j++){let x=848+j*7;px(b,x,261-(j%2)*2,6,4,'#8894a0');px(b,x,265-(j%2)*2,6,3,'#4e5e75');}
 const image=url=>{const im=new Image();im.src='../ruines/'+url;return im;};
 const hero=image('hero.png'),foe=image('foes.png');
 const ready=im=>im.complete&&im.naturalWidth;
 const col=[0,1,2,1,0,4,3,4],mirror=[false,false,false,true,true,true,false,false];
 const obs=(g,x,y)=>{
  rect(g,x-10,y-2,20,8,'#1d2633');px(g,x-10,y-6,20,6,'#526377');px(g,x-8,y-7,16,2,'#8a9498');
  px(g,x-7,y-32,14,25,'#4d586b');px(g,x-6,y-31,3,24,'#75818c');px(g,x+3,y-31,3,24,'#364357');
  px(g,x-9,y-36,18,6,'#606d7e');px(g,x-10,y-38,20,3,'#8a9297');px(g,x-8,y-39,15,2,'#a7a69c');
  for(let k=0;k<4;k++)px(g,x-4,y-28+k*6,7,1,'#8190964d');
  if(tex(x,y)>.4)vine(g,x-7,y-38,x);
 };
 const arch=(g,x,y)=>{
  const frame=(sx,sy,ex,ey,c)=>px(g,x+sx,y+sy,ex,ey,c);
  frame(-15,-33,30,6,'#434d5e');frame(-13,-37,26,5,'#687286');frame(-9,-42,18,5,'#879099');
  frame(-14,-29,6,9,'#5d6879');frame(8,-29,6,9,'#5d6879');
  frame(-17,-24,7,16,'#414d60');frame(10,-24,7,16,'#586477');
  frame(-17,-24,2,14,'#84908f');frame(10,-24,2,13,'#818b8c');frame(-9,-40,14,1,'#b3ac92');
  frame(-1,-39,3,7,'#ad9879');frame(-2,-28,5,2,'#a98c65');
 };
 function render(g,s,calm=false){
  const {player:p,enemy:e,clock}=s,c=M.camera(p.x,p.y);
  const time=calm?0:clock;
  g.save();g.scale(g.canvas.width/VW,g.canvas.height/VH);
  g.imageSmoothingEnabled=false;
  g.drawImage(land,c.x,c.y,VW,VH,0,0,VW,VH);g.save();g.translate(-c.x,-c.y);
  GalleryPaint.paint(g);
  const show=(x,y)=>x>c.x-60&&x<c.x+VW+60&&y>c.y-55&&y<c.y+VH+55;
  for(let i=0;i<torches.length;i++){
   const [x,y]=torches[i];if(!show(x,y)||GalleryPaint.isLamp(x,y))continue;
   const o=Math.floor(Math.sin(time*8+i*2)*1.5);
   g.globalAlpha=.7+.23*Math.sin(time*6+i);
   px(g,x-3,y-4,7,6,'#df8a52');px(g,x-2,y-8-o,4,8+o,'#fac575');px(g,x-1,y-5,2,5,'#fff2a1');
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
    case 'pillar':(GalleryPaint.isPillar(x,y)?GalleryPaint.pillar:obs)(g,x,y);break;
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
