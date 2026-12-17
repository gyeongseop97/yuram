import * as T from "three";
import {SIZE,surfaceAt} from "./daegu-art-grid.js";
import {places,railStops} from "./daegu-sites.js";
import {marks,railPoint} from "./daegu-travel.js";
import {transitText} from "./transport-signs.js";

const pi=Math.PI,half=pi/2,stone=0xc1b49e,ivory=0xeeeae4,navy=0x263548,
  glass=0x75999c,steel=0x535f67,silver=0xb5bdc4,blue=0x225586,
  gold=0xffbb35,mint=0x7eacac,black=0x1c2228;
const {station,daegu}=places;
// Offset along and across the guideway, in metres. Fitted individually
// between existing walls and the mapped edge of the nearest traffic lane.
// The street door faces the original boarding and arrival point.
const lifts=[
  [5.5,-7],[4.5,-7],[1,-5.5],[2.5,-6.5],[6,7],[6,7],[5.5,7],[5,-7],[6,-6],[6,-6],
  [4.5,-6],[5.5,-7],[5.5,-7],[6,-7],[6,-7],[6,-7],[6,-7],[4,7],[1,-5.5],[4,-7]
];
const stops=marks.map((d,i)=>{
  const p=railPoint(d),yaw=pi-p.heading*pi/180;
  const [u,v]=lifts[i],id=railStops[i],q=places[id],c=Math.cos(yaw),s=Math.sin(yaw);
  const arrival=(q.x-p.x)*c-(q.z-p.z)*s;
  return {...p,id,d,yaw,c,s,u,v,arrival};
});
const owns=(tile,x,z)=>Math.abs(tile.x-x)<SIZE/2&&Math.abs(tile.z-z)<SIZE/2;
const stationTiles=(tile,p,r)=>Math.abs(tile.x-p.x)<SIZE/2+r&&Math.abs(tile.z-p.z)<SIZE/2+r;
function localRail(x,z,p){
  const dx=x-p.x,dz=z-p.z;
  return Math.abs(dx*p.c-dz*p.s+2.19)<12.4&&Math.abs(dx*p.s+dz*p.c)<31;
}
export function railPlaza(x,z){
  return Math.abs(x-station.x)<98&&Math.abs(z-station.z)<66||
    Math.abs(x-daegu.x)<56&&Math.abs(z-daegu.z)<51||
    stops.some(p=>Math.abs(x-p.x)<34&&Math.abs(z-p.z)<34&&localRail(x,z,p));
}

// These details are painted into the existing terrain, using metric space
// so the joints and taxi lanes continue across both tile and LOD boundaries.
export function paintRail(g,tile,u,v,scale){
  const dense=scale>=3;
  for(const p of stops){
    if(!stationTiles(tile,p,19))continue;
    g.save();g.setTransform(scale,0,0,scale,-u*scale,-v*scale);
    // The platform apron must not overpaint asphalt, crossings or turns.
    for(const l of tile.roads??[]){
      if(l.road.kind==="walk"||l.road.kind==="trail")continue;
      const t=Math.max(0,Math.min(1,((p.x-l.a.x)*l.dx+(p.z-l.a.z)*l.dz)/(l.len*l.len)));
      if(Math.hypot(l.a.x+l.dx*t-p.x,l.a.z+l.dz*t-p.z)>24)continue;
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
    g.translate(p.x,p.z);g.rotate(-p.yaw);
    const x0=Math.min(p.u,p.arrival)-2.7,w=Math.abs(p.u-p.arrival)+5.4;
    g.fillStyle="#888e8e";g.fillRect(x0,-12,w,24);
    g.fillStyle="#c2c0b7";g.fillRect(x0+.19,-11.81,w-.38,23.62);
    if(dense){
      g.fillStyle="#939695";
      for(let j=.8;j<w-.2;j+=.8)g.fillRect(x0+j,-11.81,.037,23.62);
      for(let j=-14;j<=14;j++)g.fillRect(x0+.18,j*.8,w-.36,.042);
    }
    g.fillStyle="#e1b04a";
    const end=p.v-Math.sign(p.v)*2.14;
    g.fillRect(p.u-.18,0,.36,end);
    g.fillRect(p.u-.18,-.18,p.arrival-p.u+.18,.36);
    g.fillRect(p.u-.81,end-.26,1.62,.52);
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
  if(stationTiles(tile,station,104)){
    square(station,-85,-22,178,81);
    g.fillStyle="#798557";g.fillRect(4,9,75,27);
    g.fillStyle="#a6af65";g.fillRect(4.3,9.3,74.4,26.4);
    g.fillStyle="#d3ccc0";g.fillRect(4,21.6,75,3.1);g.fillRect(47,9,3.1,27);
    g.fillStyle="#565d63";g.fillRect(-85,39,178,17);g.fillRect(-85,-.9,52,5.5);
    g.fillStyle="#dfa83a";g.fillRect(-85,39.5,178,.14);g.fillRect(-85,55.5,178,.14);
    g.fillRect(-.18,-19,.36,58);g.fillRect(-30,-6,83,.34);
    g.fillStyle="#e6e4d8";
    for(let i=-83;i<92;i+=7)for(const z of [44.7,50.2])g.fillRect(i,z,3.6,.145);
    for(let i=-84;i<91;i+=49)for(let j=0;j<11;j++)g.fillRect(i,39.9+j*1.416,4.3,.63);
    if(dense){
      g.fillStyle="#77766f";
      for(let i=-76;i<82;i+=14)g.fillRect(i,-4,.76,.76);
      g.fillStyle="#f6f5e9";
      for(const x of [-67,-19,32,76])for(const z of [42.43,47.37,52.98]){
        g.fillRect(x-1.43,z-.108,2.86,.216);
        g.beginPath();g.moveTo(x+.7,z-.51);g.lineTo(x+1.92,z);g.lineTo(x+.7,z+.51);g.fill();
      }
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
  arcade(k,f);bowGarden(k,f);
  marker(k,f.at(4.92,-5.52),"동대구역","DONGDAEGU",0,blue);
  for(const x of [-69,-28,3,30,66])light(f,x,37.22,x%2?pi:0);
  for(const x of [-59,-35,14,44,71])light(f,x,-3.86,half);
  for(let i=0;i<27;i++){
    const x=2.7+i*2.77,z=37.869;
    f.pole(x,.457,z,.057,.965,steel);
    if(i===26||i===15)continue;
    for(const h of [.54,.78]){
      f.beam([x,h,z],[x+1.385,h+.18,z],.036,steel);
      f.beam([x+1.385,h+.18,z],[x+2.77,h,z],.036,steel);
    }
  }
  for(let j=0;j<7;j++){
    const x=-30+j*1.874;
    f.pole(x,.358,36.7,.078,.744,0xce5538);
    for(const h of [.421,.566])f.pole(x,h,36.7,.082,.072,ivory);
    f.pole(x,.056,36.7,.177,.094,black);
  }
  for(const x of [-46,-31])f.pole(x,2.246,38.02,.108,4.518,steel);
  f.mass(-38.5,4.51,38.02,15.297,.172,.185,steel);
  for(let j=0;j<4;j++){
    const x=-42.6+j*2.548;
    f.box(x,4.021,38.04,2.45,1.38,.11,silver);
    print(k,f,x,4.021,38.106,2.378,1.304,"택 시","T A X I    ↓",blue);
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
function streetLift(k,p,i,trim,platform){
  const q=platform.at(p.u,p.v),yaw=p.yaw+(p.v>0?pi:0),f=k.frame(q.x,q.z,yaw);
  const top=p.h-f.base-2.76,name=places[p.id].name;
  // Brushed-steel lift tower. The return walls run up into the station
  // concourse and overlap the cladding even where the sidewalk slopes.
  f.mass(0,top*.5-.16,0,2.916,top+.32,2.922,navy);
  f.mass(0,.12,0,3.122,.651,3.117,steel);
  f.mass(0,top,0,3.195,.31,3.191,trim);
  const floors=Math.max(2,Math.ceil((top-3.61)/2.13)),step=(top-3.61)/floors;
  for(const s of [-1,1]){
    for(const t of [-1,1])f.mass(s*1.46,top*.5,t*1.46,.173,top,.173,silver);
    f.panel(1.469*s,top*.5,0,2.741,top-.49,0x71a3b3,2,floors+2,s*half);
    f.mass(1.493*s,top*.5,0,.089,top,.093,steel);
    f.box(s*1.188,1.453,1.497,.397,2.362,.144,trim);
    f.mass(s*.926,1.272,1.582,.103,2.547,.123,silver);
    f.mass(s*.449,1.226,1.501,.885,2.396,.072,0xaab5bc);
    f.box(s*.455,1.466,1.546,.727,1.358,.037,0x304657);
    f.box(s*.455,1.478,1.569,.654,1.284,.018,0x68919b);
    f.box(s*.451,1.157,1.589,.733,.07,.014,gold);
    f.box(s*.04,1.218,1.574,.051,2.38,.063,silver);
    f.mass(s*1.326,2.779,2.061,.102,.115,1.413,steel);
    f.beam([s*1.326,2.259,1.582],[s*1.326,2.746,2.749],.063,steel);
    f.lamp(s*1.4,3.022,1.552,.067,.68,.086,0xffe198);
  }
  for(const s of [-1,1]){
    f.panel(0,(top+3.61)*.5,s*1.47,2.783,top-3.61,0x91bcc7,2,floors,s<0?pi:0);
    f.mass(0,(top+3.61)*.5,s*1.49,.103,top-3.61,.084,steel);
  }
  for(let j=0;j<=floors;j++)f.mass(0,3.61+step*j,0,3.067,.094,3.067,silver);
  f.box(1.166,1.126,1.613,.225,.428,.062,steel);
  f.lamp(1.166,1.112,1.663,.049,.049,.024,0xffda84,0,true);
  f.mass(0,2.604,1.585,2.1,.349,.215,black);
  print(k,f,0,2.61,1.701,1.661,.299,"↑  승강기   2F","",black,ivory);
  f.mass(0,2.89,2.192,3.662,.185,1.578,silver);
  f.lamp(0,2.789,2.8,3.18,.054,.131,0xfff3cb);
  // The nameplate sits in front of all posts and canopy braces.
  f.mass(0,3.419,2.922,3.823,1.022,.187,navy);
  f.mass(0,3.935,2.922,3.843,.073,.224,gold);
  print(k,f,0,3.417,3.027,3.711,.931,"③  "+name,lineNames[i],gold,black);
  if(p.u>4.5){
    const span=p.u-3.92;
    platform.mass(p.u-span/2,-4.663,p.v,span,3.391,2.839,steel);
    platform.mass(p.u-span/2,-6.29,p.v,span,.316,3.108,trim);
  }
}
function monorail(k,p,i){
  const f=k.frame(p.x,p.z,p.yaw,p.h);
  const name=places[p.id].name;
  const trim=[0xe6dbbe,0xb2bdb1,0xc5b6ac,0xbaad98,0xa6b8bc,0xb9a796,0xd0c2ad][i%7];
  canopy(k,f);
  // The concourse and braced piers span the intermediate level beneath
  // the rails. The top of the train and chase-camera corridor remain open.
  for(let j=-2;j<=2;j++){
    const z=j*10.302,x=-2.19,at=f.at(x,z),base=surfaceAt(at.x,at.z)-p.h-.42;
    f.mass(x,(base-6.48)*.5,z,1.76,-6.48-base,2.216,0xa4a09a);
    f.mass(x,base+.827,z,2.112,1.691,2.58,steel);
    f.mass(x,-6.68,z,11.74,.698,2.429,silver);
    for(const s of [-1,1]){
      f.beam([x+s*.492,-9.572,z],[x+s*4.66,-6.74,z],.459,silver);
      f.mass(x+s*.896,-10.258,z,.181,5.76,1.266,trim);
      if(Math.abs(j)!==1)continue;
      for(let h=0;h<3;h++)f.box(x+s*.992,-8.622-.25*h,z,.029,.092,1.086,gold);
    }
  }
  f.mass(-2.19,-4.675,0,12.51,3.485,51.689,steel);
  f.mass(-2.19,-2.62,0,12.975,.659,52.23,trim);
  f.mass(-2.19,-6.39,0,12.901,.334,52.06,ivory);
  for(const s of [-1,1]){
    const x=-2.19+s*6.396,angle=s*half;
    f.panel(x,-4.443,0,51.51,2.63,0x90acba,26,1,angle);
    f.mass(x,-3.183,0,.26,.492,51.96,trim);
    f.mass(x,-5.902,0,.257,.58,51.96,trim);
    f.mass(x,-2.37,0,.341,.221,52.065,gold);
    print(k,f,x+s*.217,-4.383,0,8.58,1.735,"③   "+name,lineNames[i],navy,gold,angle);
    for(let j=-6;j<=6;j++){
      if(!j)continue;
      f.mass(x,-4.549,j*4.238,.353,3.082,.281,ivory);
    }
    for(let j=-5;j<=5;j++){
      const q=railPoint(p.d+j*4.73),t=k.frame(q.x,q.z,p.yaw,q.h);
      const u=-2.19+s*5.19;
      t.mass(u,-1.062,0,2.871,2.002,4.749,trim);
      t.mass(u,.027,0,2.891,.113,4.749,ivory);
      t.box(u-s*1.163,.089,0,.184,.035,4.745,gold);
      t.mass(u+s*1.28,1.61,0,.141,3.253,4.753,glass);
      t.panel(u+s*1.37,1.78,0,4.746,2.546,0x97bec9,3,1,angle);
      t.mass(u+s*1.337,.509,0,.226,.847,4.757,trim);
      t.mass(u+s*1.254,1.778,-2.344,.262,3.698,.194,ivory);
      t.mass(u,3.31,0,3.03,.281,4.771,steel);
      t.lamp(u-.69*s,3.139,0,.054,.035,4.578,0xfff3cf);
      if(j%2===0){
        t.box(u-s*1.387,1.238,1.07,.108,2.3,.17,steel);
        t.box(u-s*1.387,1.238,-1.07,.108,2.3,.17,steel);
        t.box(u-s*1.387,2.319,0,.143,.209,2.26,navy);
      }
    }
    f.mass(-2.19,-4.657,25.961*s,12.39,3.11,.281,ivory);
    print(k,f,-2.19-3.873*s,-4.166,26.122*s,4.46,1.259,name,lineNames[i],ivory,navy,s>0?0:pi);
    for(const j of [-1,1])
      print(k,f,x-s*.132,1.878,14.18*j,4.426,.915,name,lineNames[i],navy,ivory,-angle);
  }
  streetLift(k,p,i,trim,f);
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
