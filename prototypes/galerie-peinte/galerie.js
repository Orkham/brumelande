/* Painted visual layer. Footprints and room extents come from Ruins, never the drawing. */
window.GalleryPaint=(()=>{
 'use strict';
 const {T,rooms,pillars}=Ruins;
 const [gx,gy,ex,ey]=rooms.find(r=>r.id==='mosa').box;
 const x0=gx*T,y0=gy*T,x1=(ex+1)*T,y1=(ey+1)*T;
 const north=Ruins.passages.find(p=>p[1]<gy&&p[3]===gy&&p[0]>=gx&&p[2]<=ex);
 const nx=north[0]*T,nw=(north[2]-north[0]+1)*T;
 const left=Ruins.passages.find(p=>p[0]<gx&&p[2]===gx);
 const right=Ruins.passages.find(p=>p[0]===ex&&p[2]>ex);
 const clipBounds={x:x0-25,y:y0-56,w:x1-x0+50,h:y1-y0+77};
 const K=3;
 const art=document.createElement('canvas'),floor=document.createElement('canvas');
 for(const a of [art,floor]){a.width=clipBounds.w*K;a.height=clipBounds.h*K;}
 const tex=new Image();tex.addEventListener('load',build);tex.src='ardoise.webp';
 // Several architectural details are just visual. The collision model is untouched.
 const lamps=[[246,281],[246,369],[455,278]];
 const newPillars=pillars.filter(([x,y])=>x>=gx&&x<=ex&&y>=gy&&y<=ey);
 const random=(x,y)=>(Math.sin(x*147.17+y*67.51+10.2)*23156.531)%1+.001;
 const unit=(x,y)=>Math.abs(random(x,y))%1;
 const path=(g,a)=>{g.beginPath();a.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();};
 const stroke=(g,a,style,width=1)=>{g.beginPath();a.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=style;g.lineWidth=width;g.stroke();};
 const fill=(g,a,style)=>{path(g,a);g.fillStyle=style;g.fill();};
 const rect=(g,x,y,w,h,style)=>{g.fillStyle=style;g.fillRect(x,y,w,h);};
 const ellipse=(g,x,y,rx,ry,style)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*Math.PI);g.fillStyle=style;g.fill();};
 const gradient=(g,x1,y1,x2,y2,colors)=>{
  const l=g.createLinearGradient(x1,y1,x2,y2);
  colors.forEach(([p,c])=>l.addColorStop(p,c));
  return l;
 };
 const glow=(g,x,y,r,start)=>{const a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,start);a.addColorStop(1,'#c7c19300');return a;};
 function context(canvas){
  const g=canvas.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);
  g.setTransform(K,0,0,K,-clipBounds.x*K,-clipBounds.y*K);
  g.lineJoin='round';g.lineCap='round';
  return g;
 }
 function paving(g,x,y,w,h,seed){
  const n=unit(seed,13),j=unit(seed,73);
  const a=[[x+2.6+n*4,y],[x+w-5+j*3,y+.3+n],[x+w,y+3+j*2],[x+w-.5,y+h-3],
    [x+w-4.5,y+h],[x+4+j*3,y+h-.2],[x+.5,y+h-3.1],[x-.2,y+2.7]];
  const value=Math.floor(92+n*17),tone=Math.floor(j*3),rgb=(l,adjust=0)=>'rgb('+(l+adjust)+' '+(l+tone*2+5)+' '+(l+tone+11)+')';
  fill(g,a,gradient(g,x,y,x+w,y+h,[[0,rgb(value+8)],[.55,rgb(value)],[1,rgb(value-7,-3)]]));
  stroke(g,[a[7],a[0],a[1]],'#d1c9a142',.65);
  stroke(g,[a[2],a[3],a[4],a[5]],'#293a4380',.58);
  if(n<.37){
   const f=x+4+w*j*.5;
   stroke(g,[[f,y+2.8],[f+5,y+5],[f+7,y+3.8],[f+13,y+6.6]],'#33485155',.55);
  }
  g.save();path(g,a);g.clip();
  for(let i=0;i<5;i++){
   const mx=x+4+w*.73*unit(seed+i,71),my=y+3+h*.69*unit(seed+i,91);
   ellipse(g,mx,my,1+unit(seed,i)*2.1,.42+unit(i,seed)*.39,n>.67?'#c5c6a314':'#303e401b');
  }
  g.restore();
 }
 function leaf(g,x,y,ang,length,width,index){
  const palette=['#2d473c','#3b5542','#526649','#61724e','#71805a','#81906b'];
  g.save();g.translate(x,y);g.rotate(ang);
  g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(length*.5,-width,length,0);
  g.quadraticCurveTo(length*.52,width*.8,0,0);
  g.fillStyle=gradient(g,0,-width,length,width,[[0,'#2d4539'],[.65,palette[index%palette.length]],[1,'#8e977099']]);g.fill();
  if(length>5)stroke(g,[[1,0],[length*.62,-.16]],'#a1a46760',.38);
  g.restore();
 }
 function ivy(g,x,y,seed,extent=18){
  g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x-3,y+extent*.45,x+5,y+extent*.65,x-1,y+extent);
  g.strokeStyle='#253d35';g.lineWidth=.85;g.stroke();
  for(let i=0;i<Math.floor(extent/2.5);i++){
   const z=unit(seed,i),xx=x+Math.sin(i*.62)*2.45;
   const yy=y+i*2.7*(.8+z*.2);
   leaf(g,xx,yy,(i%2===0?.36:2.45)+z*.32,3.8+z*4.9,1.9+z*1.1,i+seed);
  }
 }
 function moss(g,x,y,seed,r){
  ellipse(g,x,y,r,r*.44,glow(g,x,y,r,'#63744990'));
  for(let i=0;i<9;i++){
   const a=unit(seed,i+34)*Math.PI*2,v=unit(seed,i+12)*r;
   leaf(g,x+Math.cos(a)*v,y+Math.sin(a)*v*.5,a,2.7+unit(i,seed)*3,1.2,i+seed);
  }
 }
 function wall(g,a,b){
  if(b<=a)return;
  rect(g,a,y0-44,b-a,44,gradient(g,a,y0-44,a,y0,[[0,'#2b4248'],[.55,'#45565c'],[1,'#3b4548']]));
  g.save();g.beginPath();g.rect(a,y0-44,b-a,44);g.clip();
  for(let h=0;h<3;h++){
   const yy=y0-43+h*14;
   let xx=a-7-(h%2)*11,j=0;
   while(xx<b){const ww=18+14*unit(j,h+parseInt(a));
    const s=59+Math.round(unit(j,h+23)*21),rgb=(n)=>'rgb('+n+' '+(n+9)+' '+(n+13)+')';
    const a1=[[xx+2,yy+1],[xx+ww-3,yy+.4],[xx+ww-.4,yy+3],[xx+ww-1.6,yy+11.8],[xx+2.2,yy+12.9],[xx+.4,yy+10.7]];
    fill(g,a1,gradient(g,xx,yy,xx+ww,yy+13,[[0,rgb(s+13)],[.6,rgb(s)],[1,rgb(s-3)]]));
    stroke(g,[a1[5],a1[0],a1[1]],'#c1bba453',.67);
    if(unit(h,j)<.34)stroke(g,[[xx+5,yy+3.8],[xx+11,yy+5.1],[xx+13,yy+4]],'#243a4055',.7);
    xx+=ww+1;j++;
   }
  }
  g.restore();
  rect(g,a,y0-45,b-a,3.4,gradient(g,a,y0-45,a,y0-41,[[0,'#74837c'],[1,'#505f5b']]));
  rect(g,a,y0-4,b-a,4,gradient(g,a,y0-4,a,y0,[[0,'#879184'],[1,'#354642']]));
  rect(g,a,y0,b-a,7,gradient(g,a,y0,a,y0+7,[[0,'#2131396d'],[1,'#21313900']]));
 }
 function lintel(g){
  // The opening sits entirely over the actual three-tile passage. No decorative blockade.
  const c=nx+nw/2, bottom=y0+1, cy=y0-17, radius=18.5;
  for(let i=0;i<9;i++){
   const a=Math.PI+(Math.PI/9)*i+.016,b=Math.PI+(Math.PI/9)*(i+1)-.016;
   g.beginPath();g.arc(c,cy,radius+6,a,b,false);g.arc(c,cy,radius,b,a,true);g.closePath();
   g.fillStyle=gradient(g,c-20,cy-24,c+29,cy,[[0,'#a8a397'],[.54,i%2?'#8f8c7f':'#9a9a8b'],[1,'#5e716b']]);g.fill();
   g.strokeStyle='#c8c0a08a';g.lineWidth=.45;g.stroke();
  }
  for(const x of [nx+.7,nx+nw-5.3]){
   rect(g,x,cy,4.7,bottom-cy,gradient(g,x,cy,x+4.7,cy,[[0,'#a6a296'],[1,'#526765']]));
   rect(g,x-1.1,bottom-3,7,2.8,'#92998b');
  }
 }
 function rose(g){
  const cx=349,cy=319,rx=55,ry=37;
  g.save();g.translate(cx,cy);g.scale(1,.70);
  const circle=(r,color,width)=>{g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.strokeStyle=color;g.lineWidth=width;g.stroke();};
  circle(57,'#40545971',4.4);circle(54,'#b5a16f99',2.2);circle(50,'#c3b0805f',.75);
  circle(37,'#d7c58b40',.65);circle(10,'#c0aa7288',1.25);
  for(let i=0;i<8;i++){
   g.rotate(Math.PI/4);const L=i%2?34:49;
   fill(g,[[0,0],[7,-9],[0,-L]],i%2?'#b8ab80a2':'#c3aa73ca');
   fill(g,[[0,0],[-7,-9],[0,-L]],i%2?'#849893a2':'#a48b60b8');
   stroke(g,[[0,0],[0,-L]],'#ebdbad7a',.6);
  }
  g.restore();
  // Broken tesserae break up the star without drawing a new square grid.
  for(let i=0;i<60;i++){
   const a=unit(i,31)*Math.PI*2,r=14+unit(i,81)*37;
   const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*ry/rx;
   ellipse(g,x,y,.3+unit(i,21)*1.1,.26+unit(i,12)*.5,i%2?'#574d4040':'#daa96575');
  }
 }
 function build(){
  let g=context(floor);
  g.save();
  g.beginPath();g.rect(x0,y0,x1-x0,y1-y0);
  g.rect(x0-17,left[1]*T,18,(left[3]-left[1]+1)*T);
  g.rect(x1-1,right[1]*T,18,(right[3]-right[1]+1)*T);
  g.rect(nx,y0-26,nw,27);g.clip();
  rect(g,x0-24,y0-33,x1-x0+48,y1-y0+40,'#596a70');
  let yy=y0-30,row=0;
  while(yy<y1){
   const h=12+8*unit(row,25);
   let xx=x0-59-unit(row,47)*27,col=0;
   while(xx<x1+22){
    const w=24+20*unit(row,col+22);
    paving(g,xx,yy,w-.62,h-.65,row*61+col);
    xx+=w;col++;
   }
   yy+=h;row++;
  }
  if(tex.complete&&tex.naturalWidth){
   g.save();g.globalCompositeOperation='soft-light';g.globalAlpha=.45;
   g.drawImage(tex,x0-28,y0-33,x1-x0+56,y1-y0+47);g.restore();
  }
  rose(g);
  rect(g,nx-40,y0-27,nw+80,92,glow(g,nx+nw/2,y0-3,71,'#87d2c054'));
  for(const [x,y] of lamps)rect(g,x-50,y-50,100,100,glow(g,x+3,y+8,49,'#dec0804a'));
  for(let i=0;i<13;i++){
   const x=x0+8+unit(i,5)*(x1-x0-16);
   moss(g,x,i%2?y1-3:y0+2,i,3+6*unit(i,81));
  }
  g.restore();
  // Fade the finish only at the approaches, leaving the neighbouring rooms intact.
  g.save();g.globalCompositeOperation='destination-in';
  rect(g,x0-17,y0-27,x1-x0+34,y1-y0+27,gradient(g,x0-17,y0,x1+17,y0,[[0,'transparent'],[.083,'black'],[.917,'black'],[1,'transparent']]));
  g.restore();
  g=context(art);
  g.drawImage(floor,clipBounds.x,clipBounds.y,clipBounds.w,clipBounds.h);
  wall(g,x0,nx);wall(g,nx+nw,x1);lintel(g);
  for(const [x,y,q,len] of [[230,182,2,43],[247,179,8,27],[275,181,4,37],[300,181,12,24],[367,180,7,35],[391,184,3,41],[416,180,17,28],[457,178,11,45],[471,181,6,24]])ivy(g,x,y,q,len);
  for(const [x,y] of lamps){
   ellipse(g,x,y+3.8,5.2,3.3,'#493f2d65');ellipse(g,x,y,4.2,4.9,'#35403f');
   rect(g,x-1,y+3,2,5,'#78654b');ellipse(g,x,y-1.5,2.4,3.1,'#928367');
  }
 }
 function paint(g){
  g.save();g.imageSmoothingEnabled=true;
  g.drawImage(art,clipBounds.x,clipBounds.y,clipBounds.w,clipBounds.h);
  g.restore();
 }
 function pillar(g,x,y){
  ellipse(g,x+3,y+4,11.3,4.5,'#1a283963');
  const body=(x,y,w,h,l,d)=>{fill(g,[[x+2,y],[x+w-1,y],[x+w+.15,y+2.4],[x+w-1,y+h],[x+1.6,y+h],[x,y+2.4]],gradient(g,x,y,x+w,y,[[0,l],[.38,'#929b96'],[1,d]]));};
  body(x-9,y-4,18,8,'#a4a69a','#576868');
  body(x-6.2,y-31,12.4,29,'#697c7a','#4d6162');
  stroke(g,[[x-3.4,y-29],[x-3.2,y-7]],'#a4a89d9c',.75);
  stroke(g,[[x+3.5,y-30],[x+3.1,y-6]],'#354a4c80',.8);
  body(x-8.5,y-34,17,4.6,'#a2a796','#657770');
  body(x-9.2,y-39,18.3,4.5,'#b6b5a1','#667571');
  for(let i=0;i<8;i++){const X=x+unit(i,Math.floor(x))*10-5,Y=y-29+3*i;stroke(g,[[X,Y],[X+1.7,Y+.4]],'#adada15d',.42);}
  ivy(g,x-7,y-35,Math.floor(x+y),12);
 }
 function lights(g,time,calm){
  for(const [x,y] of lamps){
   const a=calm?.9:.86+.12*Math.sin(time*8+x);
   g.save();g.globalAlpha=a*.72;
   rect(g,x-13,y-14,26,26,glow(g,x,y-4,13,'#ecad6983'));
   g.globalAlpha=a;
   g.beginPath();g.moveTo(x,y-8.6);g.quadraticCurveTo(x+4.1,y-2.2,x+2.1,y+.3);g.quadraticCurveTo(x-2.9,y+3.1,x-2.9,y-1);
   g.quadraticCurveTo(x-2.6,y-4.2,x,y-8.6);g.fillStyle='#edb575';g.fill();
   ellipse(g,x-.25,y-1.7,1.4,2.7,'#fff2bb');g.restore();
  }
 }
 // One cached plate for the entire route. Clip the flagstones to walkable cells,
 // while keeping the walls and view outside the plan decorative.
 const whole=document.createElement('canvas'),worldScale=2;
 whole.width=Ruins.W*T*worldScale;whole.height=Ruins.H*T*worldScale;
 function buildRoute(){
  const g=whole.getContext('2d');
  const w=Ruins.W*T,h=Ruins.H*T;
  g.setTransform(worldScale,0,0,worldScale,0,0);
  g.lineJoin=g.lineCap='round';
  rect(g,0,0,w,h,gradient(g,0,0,w,h,[[0,'#1c3238'],[.58,'#273b46'],[1,'#243142']]));
  for(let i=0;i<34;i++){
   const x=unit(i,2)*w,y=unit(i,6)*h;
   rect(g,x-90,y-50,180,100,glow(g,x,y,76,i%2?'#78938328':'#56738a42'));
  }
  // The Belvedere looks out over distant pillars; these shapes are beyond
  // the platform and can't be mistaken for an extra passage.
  rect(g,885,214,75,210,gradient(g,888,229,960,407,[[0,'#38556600'],[.47,'#5e829367'],[1,'#1d3344']]));
  for(const [u,v,height] of [[918,307,76],[946,362,97],[944,285,45]]){
   fill(g,[[u-3,v],[u-3,v-height],[u+2,v-height-4],[u+4,v-height],[u+4,v]],'#95a9aa52');
   stroke(g,[[u-5,v-height],[u+6,v-height]],'#adc1b675',1.8);
  }
  rect(g,884,278,75,101,glow(g,931,321,58,'#b4c3b24d'));
  for(const [a,b,c,d] of [...rooms.map(r=>r.box),...Ruins.passages]){
   const X=a*T,Y=b*T,W=(c-a+1)*T,H=(d-b+1)*T;
   rect(g,X-2,Y-13,W+4,H+23,'#253438');
   rect(g,X-1,Y-12,W+2,H+17,gradient(g,X,Y-12,X,Y+8,[[0,'#526765'],[.61,'#3d5155'],[1,'#293941']]));
   for(let j=0;j<W;j+=24){
    const t=Math.min(23,W-j);
    rect(g,X+j,Y-9,t,7,gradient(g,0,Y-9,0,Y-2,[[0,'#77857b'],[1,'#485d62']]));
   }
  }
  g.save();g.beginPath();
  for(const [a,b,c,d] of [...rooms.map(r=>r.box),...Ruins.passages])g.rect(a*T,b*T,(c-a+1)*T,(d-b+1)*T);
  g.clip();
  rect(g,0,0,w,h,'#4e6266');
  for(let y=72,row=0;y<448;row++){
   const H=13+7*unit(row,25);
   for(let x=28-27*unit(row,47),col=0;x<926;col++){
    const W=22+25*unit(row,col+22);
    paving(g,x,y,W-.74,H-.72,row*63+col);
    x+=W;
   }
   y+=H;
  }
  for(const [x,y,tint] of [[121,323,'#eed0a061'],[500,318,'#e1bc8954'],[624,317,'#a5bac139'],[848,320,'#95c3db63'],[464,111,'#91d5c259']]){
   rect(g,x-95,y-95,190,190,glow(g,x,y,95,tint));
  }
  for(const [x,y,n] of [[64,284,11],[81,375,12],[220,306,4],[525,237,19],[684,243,21],[864,372,16],[336,89,29],[658,127,13]])moss(g,x,y,n,12);
  for(const [x,y] of [[625,319],[850,320]]){
   for(const [r,shade,line] of [[29,'#253d4a90',2.2],[26,'#d9c29f83',1.25],[19,'#cfbca959',.8]]){
    g.beginPath();g.ellipse(x,y,r,r*.49,0,0,7);g.strokeStyle=shade;g.lineWidth=line;g.stroke();
   }
   fill(g,[[x-12,y],[x,y-8],[x+12,y],[x,y+8]],'#dbc09778');
  }
  g.restore();
  // The blue basin maps to the obstacle, so it never looks walkable.
  const [a,b,c,d]=Ruins.obstacles[0],x=a*T,y=b*T,bw=(c-a+1)*T,bh=(d-b+1)*T;
  rect(g,x,y,bw,bh,gradient(g,x,y,x+bw,y+bh,[[0,'#829c96'],[1,'#496670']]));
  rect(g,x+3,y+3,bw-6,bh-6,gradient(g,x,y,x+bw,y+bh,[[0,'#1f535e'],[1,'#43878a']]));
  for(let i=0;i<28;i++){
   const u=x+6+unit(i,67)*(bw-21),v=y+5+unit(i,37)*(bh-12);
   stroke(g,[[u,v],[u+4,v-.65],[u+8+unit(i,2)*5,v]],i%4?'#a2e3ca60':'#b9ebd594',.6);
  }
  for(const [u,v,n] of [[53,272,38],[71,366,43],[165,378,18],[705,401,42],[892,376,25],[847,251,29]]){
   moss(g,u,v,n,18);
   for(let i=0;i<5;i++)leaf(g,u+(i-2)*4,v,(i-2)*.34-1.6,6+i*1.1,2.4,i+n);
  }
 }
 function paintRoute(g,cam){
  g.imageSmoothingEnabled=true;
  g.drawImage(whole,cam.x*worldScale,cam.y*worldScale,Ruins.VW*worldScale,Ruins.VH*worldScale,0,0,Ruins.VW,Ruins.VH);
  g.imageSmoothingEnabled=false;
 }
 buildRoute();
 build();
 return {paint,paintRoute,pillar,lights,isPillar:(x,y)=>newPillars.some(([a,b])=>Math.abs(x-(a+.5)*T)<.01&&Math.abs(y-(b+.65)*T)<.01),
 isLamp:(x,y)=>lamps.some(([a,b])=>a===x&&b===y)};
})();
