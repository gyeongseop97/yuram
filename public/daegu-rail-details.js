import * as T from "three";
import {SIZE,surfaceAt} from "./daegu-art-grid.js";
import {places} from "./daegu-sites.js";
import {railStations as stops} from "./daegu-railway.js";
import {liftShafts} from "./daegu-lift-scene.js";
import {transitText} from "./transport-signs.js";

const pi=Math.PI,half=pi/2,stone=0xc1b49e,ivory=0xeeeae4,navy=0x263548,
  glass=0x75999c,steel=0x535f67,silver=0xb5bdc4,blue=0x225586,
  gold=0xffbb35,mint=0x7eacac,black=0x1c2228;
const {station,daegu}=places;
// Street entrances, bridge offsets and platform landings come from the
// same station records as the character movement and the route picker.
const owns=(tile,x,z)=>Math.abs(tile.x-x)<SIZE/2&&Math.abs(tile.z-z)<SIZE/2;
const stationTiles=(tile,p,r)=>Math.abs(tile.x-p.x)<SIZE/2+r&&Math.abs(tile.z-p.z)<SIZE/2+r;
function localRail(x,z,p){
  const dx=x-p.x,dz=z-p.z;
  return Math.abs(dx*p.c-dz*p.s+2.19)<12.4&&Math.abs(dx*p.s+dz*p.c)<31;
}
export function railPlaza(x,z){
  return Math.abs(x-station.x)<98&&Math.abs(z-station.z)<66||
    Math.abs(x-daegu.x)<56&&Math.abs(z-daegu.z)<51||
    stops.some(p=>Math.abs(x-p.x)<82&&Math.abs(z-p.z)<82&&
      (localRail(x,z,p)||p.entrances.some(e=>(x-e.x)**2+(z-e.z)**2<45)));
}

// These details are painted into the existing terrain, using metric space
// so the joints and taxi lanes continue across both tile and LOD boundaries.
export function paintRail(g,tile,u,v,scale){
  const dense=scale>=3;
  for(const p of stops){
    const lifts=p.entrances.filter(e=>stationTiles(tile,e,7));
    if(!lifts.length)continue;
    g.save();g.setTransform(scale,0,0,scale,-u*scale,-v*scale);
    // The platform apron must not overpaint asphalt, crossings or turns.
    for(const l of tile.roads??[]){
      if(l.road.kind==="walk"||l.road.kind==="trail")continue;
      const t=Math.max(0,Math.min(1,((p.x-l.a.x)*l.dx+(p.z-l.a.z)*l.dz)/(l.len*l.len)));
      if(Math.hypot(l.a.x+l.dx*t-p.x,l.a.z+l.dz*t-p.z)>80)continue;
      const w=l.road.kind==="street"?Math.max(.65*l.width,l.width-4.4):l.width;
      const dx=l.dx/l.len,dz=l.dz/l.len;
      g.beginPath();g.rect(u-1,v-1,SIZE+2,SIZE+2);
      for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const h=x>0?l.len+.21:-.21,b=y*(w*.5+.18);
        const a=l.a.x+dx*h-dz*b,c=l.a.z+dz*h+dx*b;
        if(x===-1&&y===-1)g.moveTo(a,c);else g.lineTo(a,c);
      }
      g.closePath();g.clip("evenodd");
    }
    for(const e of lifts){
      g.save();g.translate(e.x,e.z);g.rotate(-e.yaw);
      g.fillStyle="#888e8e";g.fillRect(-2.41,-2.16,4.82,7.27);
      g.fillStyle="#c2c0b7";g.fillRect(-2.26,-2.01,4.52,6.969);
      if(dense){
        g.fillStyle="#939695";
        for(let j=-2;j<=2;j++)g.fillRect(j*.801,-2.01,.034,6.969);
        for(let j=-2;j<=6;j++)g.fillRect(-2.26,j*.802,4.52,.035);
      }
      g.fillStyle="#e1b04a";
      g.fillRect(-.173,2.148,.346,2.84);
      g.fillRect(-.807,1.893,1.614,.518);
      g.restore();
    }
    g.restore();
  }
  function square(p,left,top,w,h){
    g.save();g.setTransform(scale,0,0,scale,(p.x-u)*scale,(p.z-v)*scale);
    g.lineCap="butt";g.setLineDash([]);
    g.fillStyle="#bbb8ac";g.fillRect(left,top,w,h);
    if(!dense)return;
    for(let i=0;i<w;i+=6)for(let j=0;j<h;j+=6){
      g.fillStyle=((i+j)/6)%2?"#b4b2aa":"#c4c1b7";
      g.fillRect(left+i,top+j,Math.min(6,w-i),Math.min(6,h-j));
    }
    g.fillStyle="#999996";
    for(let i=0;i<w;i+=6)g.fillRect(left+i,top,.14,h);
    for(let j=0;j<h;j+=6)g.fillRect(left,top+j,w,.14);
  }
  if(stationTiles(tile,station,102)){
    // The roads are on the bridge deck, not under this square. Stop the
    // paving east of the eastern taxi loop and north of the shopping mall.
    square(station,-54,-59,99,83);
    g.fillStyle="#798557";g.fillRect(-48,9,32,13);
    g.fillStyle="#a6af65";g.fillRect(-47.7,9.3,31.4,12.4);
    g.fillStyle="#d3ccc0";g.fillRect(-48,15,32,2.5);g.fillRect(-37,9,2.4,13);
    g.fillStyle="#dfa83a";g.fillRect(-53,-6,63,.31);g.fillRect(-.18,-6,.36,29.8);
    g.save();g.translate(9.1,-6);g.rotate(-.624);
    g.fillRect(-.1,-.162,10.91,.324);g.restore();
    if(dense){
      g.fillStyle="#77766f";
      for(let i=-49;i<13;i+=14)g.fillRect(i,-4,.76,.76);
      g.fillStyle="#eeeae4";
      for(let j=-57;j<12;j+=4)g.fillRect(-53.8,j,.16,2.4);
    }
    g.restore();
  }
  if(stationTiles(tile,daegu,57)){
    square(daegu,-51,-47,102,58);
    g.fillStyle="#887e73";
    for(let i=-44;i<=46;i+=9)g.fillRect(i,-44,.57,51);
    g.fillStyle="#d5b765";g.fillRect(-.24,-45,.48,50);g.fillRect(-36,-5,73,.41);
    // Keep the delivery bay and its striped fire-door clearance off the
    // tactile route across the station square.
    g.fillStyle="#5d6570";g.fillRect(34,-45.63,17,7.54);
    g.fillStyle="#68badd";g.fillRect(34.35,-44.94,11.25,5.91);
    g.fillStyle="#e7e8e6";
    for(let i=0;i<=4;i++)g.fillRect(34.31+i*2.811,-45,.108,6.06);
    g.fillRect(34.3,-39.13,11.37,.139);
    g.save();g.beginPath();g.rect(45.87,-45.32,4.99,6.46);g.clip();
    g.translate(46,-45);g.rotate(.738);g.fillStyle="#edc959";
    for(let i=-1;i<=11;i++)g.fillRect(i*.734,-6,.327,13);
    g.restore();
    g.restore();
  }
}

const atlases=new WeakMap();
const hex=c=>"#"+c.toString(16).padStart(6,"0");
// Keep the original atlas size and open a second page only when needed.
// A fixed 64-label cap silently dropped later stops on a long journey.
function print(k,f,x,y,z,w,h,caption,small="",bg=blue,fg=ivory,turn=0){
  if(!atlases.has(k))atlases.set(k,{labels:new Map(),pages:[]});
  const {labels,pages}=atlases.get(k),key=[caption,small,bg,fg,Math.round(w/h*10)].join("/");
  if(!labels.has(key)){
    const page=Math.floor(labels.size/64),i=labels.size%64,u=(i%4)*512,v=Math.floor(i/4)*96;
    if(!pages[page]){
      const cv=document.createElement("canvas");cv.width=2048;cv.height=1536;
      const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      const material=new T.MeshBasicMaterial({map,toneMapped:false,vertexColors:true});
      material.userData.daeguRange=180;
      pages.push({cv,ctx:cv.getContext("2d"),material});
    }
    const {cv,ctx:g,material}=pages[page];
    g.save();g.translate(u,v);g.fillStyle=hex(bg);g.fillRect(0,0,512,96);
    const span=96*w/h;
    g.scale(512/span,1);
    transitText(g,caption,span*.5,small?34:46,span*.91,small?49:62,hex(fg),.025);
    if(small)transitText(g,small,span*.5,75,span*.911,21,hex(fg),.062);
    g.restore();material.map.needsUpdate=true;
    labels.set(key,{material,uv:[(u+3)/cv.width,1-(v+93)/cv.height,(u+509)/cv.width,1-(v+3)/cv.height]});
  }
  const p=f.point(x,y,z),label=labels.get(key);
  k.stamps.quad(label.material,p.x,p.y,p.z,f.yaw+turn,w,h,0xffffff,label.uv);
}
function gate(k,f,u,v,text,bg=blue){
  const w=6.4;
  f.mass(u,1.73,v,w,3.46,.38,navy);
  for(let i=-2;i<=2;i++){
    const x=u+i*1.24;
    f.panel(x,1.44,v+.201,1.18,2.8,0xb4d8d8,1,1);
    f.lamp(x,1.18,v+.216,1.17,.066,.02,0x80c3c3);
    f.box(x+.603,1.42,v+.245,.048,2.83,.08,silver);
    f.box(x-.21,1.13,v+.273,.034,.58,.069,steel);
  }
  f.mass(u,3.148,v+.186,w,.604,.165,bg);
  print(k,f,u,3.148,v+.276,4.16,.578,text,"",bg);
  f.box(u,3.53,v+.712,w+.38,.14,1.57,ivory);
  f.lamp(u,3.442,v+1.26,w-.42,.039,.054,0xffedc6);
}
function marker(k,p,name,roman,turn,bg){
  const f=k.frame(p.x,p.z,turn);
  f.mass(0,1.018,0,.36,2.119,.161,steel);
  f.mass(0,.21,0,.52,.535,.394,navy);
  f.box(0,2.438,0,2.241,.739,.182,silver);
  for(const s of [-1,1]){
    print(k,f,0,2.438,s*.098,2.183,.679,name,roman,bg,bg===gold?black:ivory,s<0?pi:0);
    f.box(0,1.468,s*.143,.288,.916,.036,ivory);
    for(let j=0;j<5;j++)f.box(0,1.748-j*.092,s*.174,.239,.038,.031,j?steel:bg);
  }
}
function light(f,x,z,yaw=0){
  f.pole(x,3.475,z,.086,7.05,steel);
  f.pole(x,.316,z,.154,.729,navy);
  f.box(x+1.41*Math.cos(yaw),6.94,z-1.41*Math.sin(yaw),2.97,.129,.163,steel,yaw);
  f.lamp(x+1.895*Math.cos(yaw),6.86,z-1.895*Math.sin(yaw),1.76,.038,.125,0xfff3dc,yaw);
}


// Form the green-glass tunnel and the intersecting brushed-metal bows
// in the planted forecourt from the slim ribs visible from the taxi ranks.
function arcade(k,f){
  const arch=t=>[0,1.55+3.5*Math.sin(t),0];
  for(let j=0;j<=3;j++){
    const z=4+j*2.57;
    for(const s of [-1,1])f.pole(-7+s*3, .768,z,.118,1.551,ivory);
    for(let i=0;i<12;i++){
      const a=pi*i/12,b=pi*(i+1)/12;
      const x=-7+3*Math.cos(a),u=-7+3*Math.cos(b),y=arch(a)[1],w=arch(b)[1];
      f.beam([x,y,z],[u,w,z],.109,ivory);
      if(j<3&&i%2===0)f.beam([x,y,z],[x,y,z+2.57],.035,silver);
      if(j<3&&i>=2&&i<10)k.far.face(
        [[x,y,z],[u,w,z],[u,w,z+2.57],[x,y,z+2.57]].map(q=>{
          const p=f.point(...q);return [p.x,p.y,p.z];
        }),[0,1,2,0,2,3],i%2?0x7db1b0:0x94bfbd);
    }
  }
  for(const s of [-1,1]){
    const x=-7+s*2.73;
    f.box(x,.57,7.9,.41,1.114,8.33,mint);
    f.box(x,1.169,7.9,.464,.114,8.41,steel);
  }
  f.box(-7,2.906,11.732,5.22,.718,.222,navy);
  print(k,f,-7,2.906,11.858,5.01,.67,"동대구역  ↓","CITY RAIL   ·   도시철도",navy);
}
function bowGarden(k,f){
  const x=24.6,z=19;
  for(const side of [-1,1]){
    function at(t){return [x+13*(t-.5),.27+31*t*(1-t),z+side*(t-.5)*7.3];}
    for(let i=0;i<18;i++){
      const a=at(i/18),b=at((i+1)/18);
      f.beam(a,b,.293,silver);
      f.beam([a[0],a[1]-.37,a[2]],[b[0],b[1]-.37,b[2]],.143,steel);
    }
    for(const t of [0,1]){
      const [u,,v]=at(t);f.mass(u,.16,v,1.66,.43,1.3,stone);
    }
  }
  for(let j=0;j<5;j++)f.beam([x-.22,7.7,z],[x-1+j*.52,8.85+.36*(j%2),z+.35*Math.cos(j)],.162,silver);
  for(let j=0;j<39;j++){
    const h=.29+.953*(1-Math.cos(j*.334))*(1-j/58);
    f.pole(10+j*.219,h/2,14,.082,h,j%2?0xae8860:0x826347);
  }
  f.mass(14.16,.165,13.97,9.25,.28,1.256,stone);
  print(k,f,14.16,.619,14.136,6.4,.52,"D A E G U   ·   S T A T I O N","",0x716451,ivory);
  for(const x of [7,18,38,55,62,70]){
    const z=x===18?29:13;
    const q=f.at(x,z);k.tree(q.x,q.z,4.53,x%2?"cloud":"column",x%3?"olive":"deep",2.9);
    for(let i=-2;i<=2;i++){
      const r=f.point(x+i*.68,.028,z+1.16);k.shrub(r.x,r.y,r.z,.58,i%2?"maple":"olive");
    }
  }
}
function forecourt(k){
  const f=k.frame(station.x,station.z,0);
  arcade(k,f);bowGarden(k,k.frame(station.x-51,station.z-3,0));
  marker(k,f.at(4.92,-5.52),"동대구역","DONGDAEGU",0,blue);
  for(const x of [-49,-12,19,36])light(f,x,22.34,x%2?pi:0);
  for(const x of [-49,-29,-13])light(f,x,-3.86,half);
  for(let i=0;i<13;i++){
    const x=-49+i*2.77,z=22.39;
    f.pole(x,.457,z,.057,.965,steel);
    if(i===12||i===5)continue;
    for(const h of [.54,.78]){
      f.beam([x,h,z],[x+1.385,h+.18,z],.036,steel);
      f.beam([x+1.385,h+.18,z],[x+2.77,h,z],.036,steel);
    }
  }
  // Passenger queue on the east pavement, not in the service lane.
  for(let j=0;j<7;j++){
    const z=-31+j*2.71,x=-54.2-(z+25)*.105;
    f.pole(x,.358,z,.078,.744,0xce5538);
    for(const h of [.421,.566])f.pole(x,h,z,.082,.072,ivory);
    f.pole(x,.056,z,.177,.094,black);
  }
}

function department(k,b,f,w,d,base){
  const v=d/2,h=b.h;
  f.mass(0,(h-base)/2,0,w,h+base,d,stone);
  for(let i=0;i<4;i++){
    const a=k.frame(b.x,b.z,f.yaw+i*half,f.base);
    const span=i%2?d:w,z=(i%2?w:d)/2;
    const columns=Math.ceil(span/3.17);
    a.mass(0,h*.814,z+1.86,span+.15,h*.268,3.75,silver);
    a.panel(0,4.86,z+.086,span-.35,9.33,0xb7c2cc,columns,2);
    for(let j=0;j<columns;j++){
      const x=span*((j+.5)/columns-.5);
      a.mass(x,h*.814,z+3.755,.053,h*.268,.073,steel);
      if(j%2===0)a.mass(x,4.749,z+.151,.297,9.58,.429,stone);
    }
    for(let j=1;j<7;j++)a.mass(0,h*(.68+j*.038),z+3.761,span,.061,.072,0x84949f);
    for(let j=0;j<6;j++)a.mass(0,11+j*6,z+.05,span,.075,.097,0xa49b91);
    a.mass(0,h*.681,z+1.81,span,.203,3.64,steel);
    if(i%2===0){
      for(let j=-6;j<=4;j++)a.mass(j*span*.067,h*.778,z+3.847,span*.061,1.35,.163,navy);
      print(k,a,span*.22,h*.876,z+3.85,26,4.44,"하 늘 백 화 점","H A N E U L    D A E G U",silver,navy);
    }
  }
  f.mass(6,28,v+1.88,w*.46,35,3.8,0xbfb3a1);
  f.mass(-w*.299,20.763,v+1.627,w*.26,23,3.334,0xb4ac9d);
  f.mass(0,21.98,v+3.931,22,12.28,.44,black);
  print(k,f,0,23.988,v+4.187,21,7.44,"오늘의 대구","Y U R A M      /      D A E G U",0x185883,0xffefca);
  print(k,f,0,18.215,v+4.187,21,3.526,"빛으로 물드는 도심","",0xf5e9d6,navy);
  gate(k,f,-6,v+.34,"하늘백화점   ·   입구",black);
}


// Recessed twin portals on the public side of Daegu Station, separate
// from the arrival markers on the square. Keep the original footprint.
function terminal(k,b,f,w,d,base){
  const v=d/2,h=b.h;
  f.mass(0,(h-base)/2,0,w,h+base,d,0xd9dadb);
  for(const s of [-1,1]){
    f.mass(s*w*.36,h*.63,v+.362,w*.274,h*.71,.75,ivory);
    for(let i=0;i<5;i++)f.mass(s*w*.36,8.8+i*3.32,v+.73,w*.274,.15,.183,silver);
    f.panel(s*w*.36,2.95,v+.111,w*.27,5.62,0xa1bbc3,11,2);
    for(let j=0;j<6;j++)f.mass(s*(w*.228+j*5.53),3,v+.24,.63,6,.71,steel);
    const flank=k.frame(b.x,b.z,s*half,f.base);
    flank.mass(0,.52,w*.5+.143,d,1.202,.335,0x838b95);
    for(let j=-9;j<=9;j++)flank.mass(j*d/19,13.5,w*.5+.035,.038,26.97,.088,silver);
    for(let j=0;j<14;j++)flank.mass(0,1.57+j*1.802,w*.5+.04,d,.038,.089,silver);
    for(let j=0;j<3;j++)flank.panel(0,8.15+j*6.65,w*.5+.124,d-1.14,1.12,0x48728a,17,1);
  }
  f.mass(47,3.837,v+.639,7.58,7.817,1.392,0xd7d7d7);
  f.mass(47,1.242,v+1.372,1.833,2.48,.159,steel);
  f.box(47,1.218,v+1.464,1.71,2.425,.107,0xb3b3b2);
  f.box(47.57,1.123,v+1.54,.361,.059,.086,steel);
  f.mass(47,2.76,v+1.832,2.58,.114,1.37,silver);
  print(k,f,47,2.279,v+1.534,.69,.187,"비상문","",0x29735f,ivory);
  for(let i=-2;i<=2;i++)f.mass(47+i*1.524,3.979,v+1.349,.043,7.651,.032,silver);
  for(let i=0;i<4;i++)f.mass(47,2.78+i*1.49,v+1.343,7.589,.046,.039,silver);
  for(let i=0;i<4;i++){
    const u=34.78+i*2.81;
    f.pole(u,.359,v+4.588,.092,.756,steel);
    f.pole(u,.549,v+4.588,.097,.11,ivory);
  }
  // The right-hand return is a steel diamond screen in front of dark
  // glazing, capped by two wide chevrons. Clip each diagonal at the sill.
  f.mass(40,16.59,v+1.041,24.92,19.991,.63,steel);
  f.panel(40,16.58,v+1.383,24.896,19.958,0x596879,13,4);
  for(let j=0;j<=5;j++)f.mass(40,6.655+j*3.97,v+1.446,24.934,.165,.181,silver);
  for(const side of [-1,1])for(let j=-5;j<=10;j++){
    const a=Math.max(0,-j/5),b=Math.min(1,(10-j)/5);
    if(a>=b)continue;
    const q=t=>[40+side*((j+5*t)*2.488-12.44),6.66+t*19.85,v+1.584];
    f.beam(q(a),q(b),.101,ivory);
  }
  for(const side of [-1,1]){
    const x=40+side*6.17;
    for(const j of [-1,1])f.box(x,16.59+4.738*j,v+1.796,1.885,11.373,.31,ivory,0,0,side*j*.555);
  }
  f.mass(25.97,14,v+1.316,4.74,28,2.769,0xdee0df);
  f.mass(-29.69,15.15,v+1.34,12.64,24.6,2.753,0xdededd);
  f.mass(-29.69,16.323,v+2.756,9.95,11.042,.261,steel);
  print(k,f,-29.69,17.61,v+2.916,9.647,8.317,"여행의 시작","Y U R A M",0x4a7185,ivory);
  print(k,f,-29.69,12.204,v+2.916,9.647,2.294,"대구로 떠나요","",ivory,navy);
  f.mass(0,12.83,v+.32,w*.448,25.65,.81,steel);
  f.panel(0,12.84,v+.806,w*.438,25.53,0xb3c0ca,17,5);
  for(let j=-7;j<=7;j++)f.mass(j*3.182,12.62,v+.902,.172,25.26,.222,silver);
  for(let j=1;j<5;j++)f.mass(0,5.06*j,v+.941,46.39,.221,.361,ivory);
  f.mass(0,24.36,v+1.152,22,4.982,.426,ivory);
  print(k,f,0,24.36,v+1.397,21.6,4.823,"대 구 역","D A E G U   S T A T I O N",ivory,blue);
  for(const x of [-12,0,12])gate(k,f,x,v+1.21,x?"들어가는 곳":"대구역    ·    타는 곳");
  f.mass(0,5.04,v+3.25,w*.591,.421,6.62,silver);
  for(const x of [-25,-18,-6,6,18,25])f.pole(x,2.42,v+5,.205,4.97,silver);
  f.lamp(0,4.84,v+6.5,w*.587,.111,.104,0xfff4d5);
  f.mass(0,5.428,v+6.531,11.12,1.41,.144,blue);
  print(k,f,0,5.428,v+6.616,10.98,1.344,"대구역   ·   출입구","D A E G U");
}

export function stationMall(k,b,f,w,d,n,base){
  if(b.name==="하늘백화점")department(k,b,f,w,d,base);
  else if(b.name==="대구역")terminal(k,b,f,w,d,base);
  else return false;
  return true;
}

const lineNames=["GONGDAN","MANPYEONG","PALDAL MARKET","WONDAE","BUK-GU OFFICE","DALSEONG PARK",
  "SEOMUN MARKET","CHEONGNA HILL","NAMSAN","MYEONGDEOK",
  "GEONDEULBAWI","DAEBONG BRIDGE","SUSEONG MARKET","SUSEONG STADIUM","CHILDREN'S WORLD",
  "HWANGGEUM","SUSEONGMOT","JISAN","BEOMMUL","YONGJI"];
// Seomun Market has curved metal eaves with a blue glazed parapet. Keep
// an open strip over the player line for the overhead travelling camera.
function canopy(k,f){
  const profile=(side,j,z)=>{
    const a=.06+j*.158;
    return [-2.19+side*7.093*Math.cos(a),2.09+3.27*Math.sin(a),z];
  };
  const xyz=p=>{const q=f.point(...p);return [q.x,q.y,q.z];};
  for(const side of [-1,1]){
    for(let j=0;j<8;j++){
      const v=[profile(side,j,-26.65),profile(side,j,26.65),
        profile(side,j+1,26.65),profile(side,j+1,-26.65)].map(xyz);
      k.far.face(v,[0,1,2,0,2,3,2,1,0,3,2,0],j===0?0x77909b:0xa9b4bb);
      for(const z of [-26.63,-17.63,0,17.63,26.63]){
        const a=profile(side,j,z),b=profile(side,j+1,z);
        f.beam(a,b,.113,steel);
        if(Math.abs(z)<26)continue;
        const c=[a[0],a[1]+.594,z],d=[b[0],b[1]+.594,z];
        f.beam(a,c,.069,navy);f.beam(c,d,.068,silver);
        k.far.face([a,b,d,c].map(xyz),[0,1,2,0,2,3,2,1,0,3,2,0],0xa7c9d0);
      }
    }
    f.mass(-2.19+side*6.692,2.149,0,.767,.37,53.43,steel);
    for(const z of [-25.99,26]){
      const u=-2.19+side*5.211;
      f.mass(u,-.344,z,3.021,3.53,.212,ivory);
      for(let j=0;j<6;j++)f.box(u,-1.821+j*.304,z+Math.sign(z)*.127,2.79,.034,.061,silver);
      f.panel(u,1.883,z+Math.sign(z)*.124,2.937,.978,0x8ab0c9,2,1,z<0?pi:0);
    }
  }
}
// A broad central hall and open bridge runs link the measured
// sidewalk entrance to the raised station. Compute their *union* first:
// otherwise an outside wall can cut across a short link or a lift opening.
const soffit=-2.6,mid=-2.19;
function hallPlan(p){
  const runs=[[mid-6.71,mid+6.71,-25.97,25.97]];
  for(const {u,v,bridgeZ} of p.entrances){
    const z=bridgeZ??v-Math.sign(v)*3.1;
    runs.push([mid-1.92,mid+1.92,Math.min(0,z)-1.92,Math.max(0,z)+1.92],
      [Math.min(u,mid)-1.92,Math.max(u,mid)+1.92,z-1.92,z+1.92],
      [u-1.92,u+1.92,Math.min(v,z)-1.92,Math.max(v,z)+1.92]);
  }
  return runs;
}
function inside(rect,x,z){return x>rect[0]&&x<rect[1]&&z>rect[2]&&z<rect[3];}
// Partition the plan on every corner. Consolidate adjacent cells into slabs,
// and only place windows where the neighbour is outside the footprint.
function hallShell(f,p,trim,shafts){
  const plan=hallPlan(p),floor=p.hall-p.h;
  const holes=shafts.map(({u,v,w,d})=>[u-w/2+.032,u+w/2-.032,v-d/2+.032,v+d/2-.032]);
  const cuts=axis=>Array.from(new Set([...plan,...holes].flatMap(r=>[r[axis],r[axis+1]]))).sort((a,b)=>a-b);
  const xs=cuts(0),zs=cuts(2);
  const cells=zs.slice(1).map((z,j)=>xs.slice(1).map((x,i)=>{
    const a=(xs[i]+x)*.5,b=(zs[j]+z)*.5;
    if(!plan.some(r=>inside(r,a,b)))return 0;
    const shaft=holes.findIndex(r=>inside(r,a,b))+1;
    return 1|(inside(plan[0],a,b)?2:0)|(shaft<<2);
  }));
  const at=(i,j)=>cells[j]?.[i]??0;
  for(const top of [false,true]){
    const wanted=(i,j)=>{
      const flags=at(i,j),shaft=shafts[(flags>>2)-1];
      return top?(flags&2)&&!shaft?.sign:flags&&(!shaft||shaft.sign);
    };
    for(let j=0;j<zs.length-1;j++){
      const z0=zs[j],z1=zs[j+1];
      for(let i=0;i<xs.length-1;i++){
        if(!wanted(i,j))continue;
        const x0=xs[i];
        while(wanted(i+1,j))i++;
        const x1=xs[i+1];
        f.mass((x0+x1)*.5,top?soffit+.191:floor-.242,(z0+z1)*.5,x1-x0,top?.382:.484,z1-z0,top?ivory:0xc2bbb1);
      }
    }
  }
  if(!p.entrances.length)return;
  for(const side of [-1,1]){
    for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
      if(!at(i,j)||at(i+side,j))continue;
      const z=zs[j],main=at(i,j)&2;
      while(at(i,j+1)&&(at(i,j+1)&2)===main&&!at(i+side,j+1))j++;
      hallGlazing(f,xs[i+(side>0?1:0)],(z+zs[j+1])*.5,zs[j+1]-z,side*half,trim,main,floor);
    }
    for(let j=0;j<zs.length-1;j++)for(let i=0;i<xs.length-1;i++){
      if(!at(i,j)||at(i,j+side))continue;
      const x=xs[i],main=at(i,j)&2;
      while(at(i+1,j)&&(at(i+1,j)&2)===main&&!at(i+1,j+side))i++;
      hallGlazing(f,(x+xs[i+1])*.5,zs[j+(side>0?1:0)],xs[i+1]-x,side<0?pi:0,trim,main,floor);
    }
  }
}
function hallGlazing(f,x,z,w,turn,trim,main,floor){
  if(w<=.001)return;
  const c=Math.cos(turn),s=Math.sin(turn),n=Math.max(1,Math.round(w/2.7));
  if(!main){
    f.mass(x,floor+.394,z,w,.906,.115,0x849fa3,turn);
    f.mass(x,floor-.09,z,w,.523,.149,trim,turn);
    f.mass(x,floor+1.166,z,w,.091,.118,silver,turn);
    for(let i=0;i<n;i++){
      const u=w*(i/n-.5);
      f.mass(x+c*u,floor+.559,z-s*u,.083,1.127,.179,steel,turn);
    }
    return;
  }
  f.mass(x,-4.358,z,w,3.195,.085,0x738d98,turn);
  f.panel(x+.059*s,-4.152,z+.059*c,w,2.421,0xa3c7cf,n,1,turn);
  f.panel(x-.059*s,-4.152,z-.059*c,w,2.421,0x95b8bc,n,1,turn+pi);
  f.mass(x,-2.693,z,w,.61,.23,trim,turn);
  f.mass(x,-5.846,z,w,1.045,.207,ivory,turn);
  f.mass(x,-2.348,z,w,.118,.25,gold,turn);
  const cols=Math.max(1,Math.round(w/4.1));
  for(let i=0;i<cols;i++){
    const u=w*(i/cols-.5);
    f.mass(x+c*u,-4.184,z-s*u,.155,2.675,.162,silver,turn);
  }
}
function liftTower(k,p,i,s,trim){
  const f=k.frame(s.x,s.z,s.yaw,s.low),rise=s.high-s.low,top=rise+2.83;
  const r=s.w/2,d=s.d/2,name=places[p.id].name;
  // The sides, back wall and lintels stay outside the passenger's path.
  f.mass(0,top*.5-.159,-d,s.w,top+.318,.096,steel);
  f.mass(0,top,0,s.w+.095,.148,s.d+.085,trim);
  for(const side of [-1,1]){
    f.mass(side*r,top*.5-.159,0,.091,top+.318,s.d,0x82949a);
    f.panel(side*(r+.052),top*.5,0,s.d-.18,top-.23,0x71a3b3,2,Math.ceil(top/2.4),side*half);
    for(const end of [-1,1])f.mass(side*r,top*.5,end*d,.148,top,.145,silver);
    f.mass(side*(r+.771)*.5,top*.5,d,r-.771,top,.128,steel);
  }
  f.panel(0,top*.5,-d-.052,s.w-.2,top-.24,0x8eacb4,2,Math.ceil(top/2.4),pi);
  f.mass(0,(rise+2.331)*.5,d,1.566,rise-2.331,.126,steel);
  f.mass(0,rise+2.569,d,1.571,.479,.126,steel);
  for(const y of [0,rise]){
    for(const side of [-1,1]){
      f.mass(side*.821,y+1.203,d+.102,.105,2.407,.134,silver);
      f.box(side*.994,y+1.168,d+.089,.159,.398,.062,black);
      f.lamp(side*.994,y+1.176,d+.132,.049,.049,.024,0xffda84,0,true);
    }
    const label=s.sign?(y?"↓  대합실  2F":s.sign>0?"↑  용지 방면  3F":"↑  공단 방면  3F"):
      y?"↓  나가는 곳  1F":"↑  대합실  2F";
    f.mass(0,y+2.531,d+.127,2.091,.369,.204,black);
    print(k,f,0,y+2.534,d+.237,1.97,.338,label,"",black,gold);
    f.lamp(0,y+2.351,d+.119,1.57,.035,.079,0xffebaf);
    f.box(0,y,d+.014,1.53,.027,.277,trim);
  }
  if(s.sign)return;
  const levels=Math.max(1,Math.floor((rise-3.2)/2.4));
  for(let j=0;j<levels;j++){
    const y=3.22+j*(rise-3.22)/levels;
    for(const side of [-1,1]){
      f.mass(side*(r+.071),y,0,.069,.135,s.d+.113,ivory);
      f.mass(0,y,side*(d+.076),s.w+.077,.135,.073,ivory);
    }
  }
  for(const side of [-1,1]){
    f.mass(side*1.326,2.779,2.061,.102,.115,1.413,steel);
    f.beam([side*1.326,2.259,1.582],[side*1.326,2.746,2.749],.063,steel);
    f.lamp(side*1.4,3.022,1.552,.067,.68,.086,0xffe198);
  }
  f.mass(0,2.89,2.192,3.662,.185,1.578,silver);
  f.lamp(0,2.789,2.8,3.18,.054,.131,0xfff3cb);
  f.mass(0,3.419,2.922,3.823,1.022,.187,navy);
  f.mass(0,3.935,2.922,3.843,.073,.224,gold);
  print(k,f,0,3.417,3.027,3.711,.931,"③  "+name,lineNames[i],gold,black);
}
function concourse(k,p,f,i,trim,shafts){
  const h=p.hall-p.h;
  hallShell(f,p,trim,shafts);
  for(const shaft of shafts)liftTower(k,p,i,shaft,trim);
  const strip=(x,z,w,d)=>f.box(x,h+.008,z,w,.015,d,0xe7ae39);
  if(p.entrances.length){
    for(const {u,v,bridgeZ} of p.entrances){
      const z=bridgeZ??v-3.1*Math.sign(v);
      const run=Math.max(.01,Math.abs(v-z)-1.55);
      strip(u,z+run*.5*Math.sign(v),.301,run);
      strip((u+mid)*.5,z,Math.abs(u-mid)+.344,.304);
      strip(mid,z*.5,.305,Math.abs(z));
      strip(u,z,.704,.705);strip(mid,z,.704,.705);
    }
    strip(mid,0,.292,34.012);
    for(const j of [-2,-1,0,1,2]){
      const z=j*10.302;
      f.lamp(mid,soffit-.039,z,2.652,.065,.216,0xfff7dd);
      for(const side of [-1,1])f.lamp(mid+side*4.97,soffit-.039,z,1.814,.065,.216,0xfff7dd);
    }
    // Suspended direction blades are above the player's head, with a clear
    // path through the centre even where both street entrances converge.
    for(const side of [-1,1]){
      const z=side*11.6,turn=side>0?pi:0;
      f.mass(mid,h+2.712,z,4.376,.594,.124,navy);
      print(k,f,mid,h+2.716,z-side*.074,4.273,.547,side>0?"용지 방면   ↑":"공단 방면   ↑",
        side>0?"YONGJI   •   3F":"GONGDAN   •   3F",navy,gold,turn);
      print(k,f,mid,h+2.716,z+side*.074,4.273,.547,"나가는 곳   ↑","EXIT   •   1F",navy,ivory,turn+pi);
      for(const x of [-1.733,1.733])f.pole(mid+x,h+3.133,z,.027,.336,steel);
    }
  }
  for(const side of [-1,1]){
    const u=mid+5.19*side,z=17*side;
    if(p.entrances.length){
      strip(mid+side*2.595,z,5.19,.303);
      strip(u,z+side*.762,.303,1.524);
      strip(u,z,.71,.715);
    }
    const turn=side*half;
    const title=side>0?"용지 방면":"공단 방면";
    // Recessed machine bank against the outer wall, clear of the lift halls.
    if(p.entrances.length){
      const x=mid+side*6.64;
      for(const offset of [-8.5,0,8.5]){
        if(p.entrances.some(e=>Math.sign(e.u-mid)===side&&Math.abs(e.v-offset)<6.7))continue;
        f.mass(x-side*.296,h+1.043,offset,.468,2.069,2.546,navy);
        for(const j of [-1,1]){
          const v=offset+j*.618;
          f.box(x-side*.553,h+.868,v,.136,1.65,1.136,silver);
          f.box(x-side*.632,h+1.309,v,.079,.589,.818,black);
          f.lamp(x-side*.679,h+1.333,v,.019,.471,.708,0xb9dee3);
          f.box(x-side*.641,h+.783,v,.18,.108,.668,black);
        }
        print(k,f,x-side*.541,h+1.894,offset,2.214,.29,"승차권 발매","",navy,ivory,-turn);
        break;
      }
    }
    print(k,f,u+side*1.17,1.92,.01,4.761,.967,title,
      side>0?"Y O N G J I":"G O N G D A N",navy,gold,-turn);
    for(const j of [-1,1]){
      const v=j*11.25;
      print(k,f,u+side*1.175,1.92,v,4.426,.915,places[p.id].name,lineNames[i],navy,ivory,-turn);
    }
  }
}
function monorail(k,p,i){
  const f=k.frame(p.x,p.z,p.yaw,p.h);
  const name=places[p.id].name;
  const trim=[0xe6dbbe,0xb2bdb1,0xc5b6ac,0xbaad98,0xa6b8bc,0xb9a796,0xd0c2ad][i%7];
  canopy(k,f);
  // The concourse and braced piers span the intermediate level beneath
  // the rails. The top of the train and chase-camera corridor remain open.
  if(!p.entrances.length){
    for(const x of [-8.55,4.17])for(const z of [-24,-11,0,11,24]){
      const q=f.at(x,z),ground=surfaceAt(q.x,q.z)-p.h-.376;
      f.mass(x,(ground+soffit)*.5,z,.51,soffit-ground,.664,silver);
    }
  }else for(let j=-2;j<=2;j++){
    const z=j*10.302,x=-2.19,at=f.at(x,z),base=surfaceAt(at.x,at.z)-p.h-.42;
    if(p.entrances.some(e=>Math.abs(e.v-z)<2.87&&Math.abs(e.u-x)<2.86))continue;
    f.mass(x,(base-6.48)*.5,z,1.76,-6.48-base,2.216,0xa4a09a);
    f.mass(x,base+.827,z,2.112,1.691,2.58,steel);
    for(const s of [-1,1]){
      const reach=Math.min(5.87,...p.entrances.filter(e=>Math.abs(e.v-z)<2.89&&(e.u-x)*s>0)
        .map(e=>Math.abs(e.u-x)-1.61));
      f.mass(x+s*reach/2,-6.68,z,reach,.698,2.429,silver);
      if(reach<2.1)continue;
      f.beam([x+s*.492,-9.572,z],[x+s*(reach-1.21),-6.74,z],.459,silver);
      f.mass(x+s*.896,-10.258,z,.181,5.76,1.266,trim);
      if(Math.abs(j)!==1)continue;
      for(let h=0;h<3;h++)f.box(x+s*.992,-8.622-.25*h,z,.029,.092,1.086,gold);
    }
  }
  const shafts=liftShafts(p);
  concourse(k,p,f,i,trim,shafts);
  // Both platforms are level with the stopped car and have an unbroken
  // boarding edge. Keep the rear lift voids free through every deck layer.
  for(const side of [-1,1]){
    const u=mid+side*5.19,angle=side*half;
    const z=side*20;
    for(const [a,b] of [[-26,z-1.35],[z+1.35,26]]){
      const len=b-a,center=(a+b)*.5;
      f.mass(u,-1.018,center,2.894,1.998,len,trim);
      f.mass(u,.03,center,2.894,.1,len,ivory);
    }
    for(const edge of [-1,1])f.mass(u+edge*1.308,-.975,z,.293,2.11,2.703,ivory);
    f.mass(u-side*1.182,.089,0,.198,.019,51.94,gold);
    f.mass(u-side*1.391,.09,0,.074,.02,51.94,0x474e55);
    f.mass(u+side*1.365,1.612,0,.113,3.161,51.98,glass);
    for(const dir of [-1,1]){
      f.panel(u+side*(1.364+dir*.081),1.829,0,51.94,2.411,0x95b5bd,26,1,angle*dir);
    }
    f.mass(u+side*1.357,.509,0,.249,.847,51.98,trim);
    f.mass(u,3.31,0,3.013,.281,52.071,steel);
    f.lamp(u-.698*side,3.139,0,.059,.034,51.921,0xfff3cf);
    for(let j=-5;j<=5;j++){
      f.mass(u+side*1.295,1.754,j*4.813,.211,3.271,.164,ivory);
      f.box(u,.082,(j+.5)*4.66,2.211,.006,.021,0xa7afb1);
    }
    for(const j of [-1,1]){
      const q=j*25.945;
      f.mass(u,-.421,q,2.94,3.066,.166,ivory);
      print(k,f,u,.597,q+j*.109,2.74,.676,name,lineNames[i],navy,gold,j>0?0:pi);
    }
    // Face both sides of the road without blocking a bridge entrance.
    const zLabel=[0,11,-11,19,-19].find(q=>!p.entrances.some(e=>
      (e.u-mid)*side>0&&Math.abs((e.bridgeZ??e.v-3.1*Math.sign(e.v))-q)<6.6));
    if(zLabel!=null&&p.entrances.length){
      const x=mid+side*6.858;
      f.mass(x,-4.344,zLabel,.153,1.652,8.26,navy);
      print(k,f,x+side*.093,-4.344,zLabel,8.126,1.516,"③   "+name,lineNames[i],navy,gold,angle);
    }
  }
}
export function railDetails(k,tile){
  if(owns(tile,station.x,station.z))forecourt(k);
  if(owns(tile,daegu.x,daegu.z)){
    const f=k.frame(daegu.x,daegu.z,0);
    marker(k,f.at(5.3,-4.32),"대구역","DAEGU",0,blue);
    for(const s of [-1,1]){
      for(const x of [14,37])light(f,x*s,-14,s>0?pi:0);
      for(let j=0;j<5;j++)k.tree(daegu.x+(22+5.49*j)*s,daegu.z-7.36,5.57,"cloud",j%2?"olive":"deep",3.96);
    }
  }
  for(let i=0;i<stops.length;i++)if(owns(tile,stops[i].x,stops[i].z))monorail(k,stops[i],i);
}
