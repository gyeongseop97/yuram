import * as T from "three";
import {ridge,lookout} from "./daegu-apsan.js";
import {places,cableTop} from "./daegu-sites.js";
import {SIZE,surfaceAt} from "./daegu-art-grid.js";
import {lake,river} from "./daegu-water.js";
import {insideParcel} from "./daegu-parcels.js";
import {onBank,paintLake,bankSites} from "./daegu-lakeside.js";
import {paintDuryu} from "./daegu-duryu-art.js";
import {parkDetails} from "./daegu-lake-park.js";

import {forestLanding as dureau} from "./daegu-duryu.js";
const {park,apsan,suseong,sincheon,tower}=places;
const iron=0x283c41,brass=0xaf894f,oak=0xa47048,walnut=0x71412d,stone=0xd7cbb6,
  slate=0x767d7c,bone=0xefeada,mint=0x267373,warm=0xffdf9d;
const pi=Math.PI;

// Local coordinates in metres. Ownership belongs to the tile containing
// the anchor, so a model on the tile seam is created exactly once.
const position=(o,x,z)=>({x:o.x+x,z:o.z+z});
const near=(o,x,z,w,d)=>Math.abs(x-o.x)<=w&&Math.abs(z-o.z)<=d;
const reaches=(tile,o,w,d)=>near(o,tile.x,tile.z,w+SIZE/2,d+SIZE/2);
const owns=(tile,p)=>p.x>=tile.x-SIZE/2&&p.x<tile.x+SIZE/2&&p.z>=tile.z-SIZE/2&&p.z<tile.z+SIZE/2;
export function scheduledGarden(x,z){
  return near(park,x,z,34,34)||near(tower,x,z+9,22,20)||near(apsan,x,z,14,15)||
    near(apsan,x+25,z-1,6,6)||
    near(dureau,x,z,24,20)||onBank(x,z);
}

// Draw road surfaces directly onto the terrain. Fractional alpha from
// water edges and steep grades are preserved even on the distance tiles.
export function paintOutdoors(g,tile,u,v,scale){
  const close=scale>=3;
  function local(o,w,d,paint){
    if(!reaches(tile,o,w,d))return;
    g.save();g.setTransform(scale,0,0,scale,(o.x-u)*scale,(o.z-v)*scale);
    g.globalCompositeOperation="source-atop";
    g.lineCap="round";g.lineJoin="round";
    paint();g.restore();
  }
  function path(color,width,points){
    g.beginPath();g.strokeStyle=color;g.lineWidth=width;
    for(const [x,z] of points)g.lineTo(x,z);
    g.stroke();
  }
  function disc(color,x,z,r){
    g.beginPath();g.arc(x,z,r,0,2*pi);g.fillStyle=color;g.fill();
  }
  local(park,56,47,()=>{
    // Square flags with grass joints on the paths entering from Dongseong-ro.
    for(const {a,b,width,road} of tile.roads){
      if(road.kind!=="walk"||width!==2.3||Math.hypot(a.x-park.x,a.z-park.z)>54)continue;
      const points=[a,b].map(p=>[p.x-park.x,p.z-park.z]);
      const theta=Math.atan2(b.z-a.z,b.x-a.x);
      g.lineCap="butt";path("#7a7f6e",2.43,points);
      for(const offset of [-.817,0,.817]){
        const p=points.map(([x,z])=>[x-offset*Math.sin(theta),z+offset*Math.cos(theta)]);
        if(close)g.setLineDash([.737,.064]);
        path(offset===0?"#c9c8c1":"#bcbcba",.754,p);g.setLineDash([]);
      }
    }
    g.lineCap="round";
    // The footway around the central square has its centre north of
    // the arrival pin. Preserve the spoke approaches at the entrances.
    for(const [r,color] of [[21.82,"#858474"],[21.58,"#c6b293"],[19.39,"#867461"],
      [19.23,"#dac9b0"],[18.62,"#a5907d"],[18.43,"#d3c4aa"]])disc(color,.1,-7.83,r);
    g.save();g.beginPath();g.arc(.1,-7.83,18.43,0,2*pi);g.clip();
    if(close){
      for(let i=-18;i<=18;i+=1.07){
        path("#bcac95",.052,[[i,-27],[i,12]]);
        path("#bcac95",.052,[[-19,i-8],[19,i-8]]);
      }
    }
    for(let i=0;i<16;i++){
      const t=i*pi/8;
      path("#978471",.235,[[.1,-7.83],[.1+19*Math.sin(t),-7.83+19*Math.cos(t)]]);
    }
    for(const [r,color] of [[10.2,"#998470"],[9.67,"#ccbaa4"],[6.9,"#969591"],[6.53,"#b2aaa0"]])disc(color,.1,-7.83,r);
    g.restore();
  });
  local(tower,30,51,()=>{
    path("#7b817d",6.1,[[0,-14],[0,2],[-6,21],[-12,40]]);
    path("#b9ac9e",5.54,[[0,-14],[0,2],[-6,21],[-12,40]]);
    for(const [r,color] of [[18.2,"#99968b"],[17.86,"#d2c9b9"],[15.6,"#827b78"],[15.25,"#c6bcaf"]])disc(color,0,-11,r);
    if(close)for(let i=0;i<28;i++){
      const t=i*pi/14;
      path("#9a9390",.13,[[0,-11],[15*Math.sin(t),-11+15*Math.cos(t)]]);
    }
    path("#958b7a",4.9,[[0,-12],[0,4]]);
    path("#c8beb0",4.42,[[0,-12],[0,4]]);
  });
  local(dureau,58,48,()=>{
    const ramp=[[-51.3,33],[-32.8,-10.6],[-18.2,-19.1],[46.9,-24.2]];
    path("#817868",3.12,ramp);path("#ae6250",2.73,ramp);
    if(close){
      g.setLineDash([.06,3.15]);path("#a05a4a",2.71,ramp);g.setLineDash([]);
    }
    const paths=[[[0,0],[-11,0],[-24,-4],[-37,-9]],[[0,0],[-4,-13],[-7,-19.7]],[[0,0],[17,7],[36,8]]];
    for(const a of paths){path("#8f7358",3.64,a);path("#cbaa7f",3.32,a);}
    disc("#b79067",0,0,6.07);disc("#d5bb90",0,0,5.75);
  });
  local(apsan,36,23,()=>{
    path("#b59472",5.16,[[-31,-1.85],[-21,3.67],[-11,10.15]]);
    path("#957968",5.92,[[-13,14],[.72,3],[0,0]]);
    path("#c9ac8c",5.43,[[-13,14],[.72,3],[0,0]]);
    g.rotate(-Math.atan2(cableTop.z-apsan.z,apsan.x-cableTop.x));
    g.fillStyle="#8a8477";g.fillRect(-7.6,-8.9,17.76,17.8);
    g.fillStyle="#bbb4a7";g.fillRect(-7.15,-8.47,16.83,16.94);
    if(close)for(let i=-8;i<=8;i++)path("#9f988c",.089,[[-7.1,i],[9.6,i]]);
  });
  local(cableTop,64,324,()=>{
    const pathPoints=ridge.map(p=>[p.x-cableTop.x,p.z-cableTop.z]);
    path("#705d47",4.04,pathPoints);
    path("#d8b589",3.64,pathPoints);
    if(close)for(const s of [-1,1]){
      const edge=pathPoints.map(([x,z])=>[x+1.52*s,z]);
      path("#c4a37d",.09,edge);
    }
    g.fillStyle="#a59c89";g.fillRect(-8,-9,16,18);
  });
  local(lookout,14,12,()=>{
    g.fillStyle="#694632";g.fillRect(-9,-6,18,12);
    g.fillStyle="#c58c59";g.fillRect(-8.94,-5.96,17.88,11.92);
    if(close)for(let i=-25;i<=25;i++)path("#80553a",.06,[[-8.94,i*.23],[8.94,i*.23]]);
  });
  paintLake(g,tile,u,v,scale);
  paintDuryu(g,tile,u,v,scale);
  local(sincheon,190,220,()=>{
    // The walk from the river meets the service road at an oblique angle.
    // Its two banks of white stripes end at the kerbs, clear of the flyover.
    g.save();g.translate(-50.4,-5.7);g.rotate(.601);
    g.fillStyle="#ecebe2";
    for(let i=-4;i<=4;i++)for(const side of [-1,1])g.fillRect(side*1.371-1.225,i*.731-.207,2.45,.414);
    for(const side of [-1,1])g.fillRect(side*3.867-.126,-3.327,.252,6.654);
    g.restore();
    // Preserve the actual widths and curves on the levee. Match dash phase
    // at the tile boundary and avoid drawing paint across the main roads.
    for(const {a,b,start,width,road} of tile.roads){
      if(road.kind!=="walk"||road.bridge||!(width===2.3||width===3))continue;
      const x=(a.x+b.x)/2-sincheon.x,z=(a.z+b.z)/2-sincheon.z;
      if(!riverside.some(([u,v])=>Math.hypot(u-x,v-z)<32))continue;
      const line=[a,b].map(p=>[p.x-sincheon.x,p.z-sincheon.z]);
      if(width===2.3){path("#907f71",2.3,line);path("#dcc2a3",2.12,line);continue;}
      path("#804b48",3,line);path("#b76154",2.78,line);
      if(close){
        g.setLineDash([1.6,1.42]);g.lineDashOffset=-start;
        path("#fbe2a9",.093,line);g.setLineDash([]);
      }
    }
  });
}

// Reuse the same tree and shrub profiles as the other regions. Compass
// bearings here are local to the path, so lamps point over the walkway.
const sites=[];
function place(o,x,z,kind,yaw=0,n=0){
  sites.push({...position(o,x,z),kind,yaw,n});
}
function lantern(f,n){
  const post=n===1?0x546f72:iron;
  f.pole(0,.14,0,.169,.38,post);
  f.pole(0,.467,0,.11,.52,post);
  f.pole(0,1.931,0,.066,3.97,post);
  f.pole(0,3.405,0,.09,.137,brass);
  f.beam([0,3.87,0],[0,4.12,.718],.047,post);
  f.beam([0,3.58,0],[0,4.036,.488],.029,post);
  f.box(0,4.119,.816,.352,.101,.633,post);
  f.lamp(0,4.051,.816,.292,.071,.544,warm);
  if(n===1){
    f.box(.284,2.65,0,.425,1.27,.037,0x367d88);
    for(let i=0;i<4;i++)f.box(.288,2.351+i*.12,.024,.261-i*.03,.03,.015,bone);
  }
}
function gardenSign(f,name,sub,theme){
  for(const s of [-1,1]){
    f.pole(s*1.051,.912,0,.067,1.953,iron);
    f.pole(s*1.051,1.927,0,.078,.085,brass);
  }
  f.box(0,1.226,0,2.14,1.094,.132,iron);
  f.sign(0,1.406,.071,1.958,.578,name,sub,theme);
  f.box(0,1.827,0,2.334,.087,.385,walnut);
  f.lamp(0,1.776,.138,1.966,.03,.045,warm);
  for(let j=-2;j<=2;j++){
    f.box(j*.378,.883,.075,.304,.216,.03,0xeae2d3);
    f.box(j*.378,.892,.092,.201,.027,.018,mint);
  }
}
function marker(f,n){
  f.pole(0,1.224,0,.057,2.69,iron);
  for(let j=0;j<2;j++){
    const a=j?-1:1,c=j?oak:mint,y=2.322-j*.34;
    f.box(a*.37,y,.087,1.451,.316,.091,c);
    f.sign(a*.31,y,.141,1.105,.275,n===1?(j?"금봉숲길":"두류정"):
      n===2?(j?"자락길":"케이블카"):j?"신천 산책로":"자전거길","",j?6:3);
    for(const s of [-1,1])f.beam([a*.965,y+s*.082,.145],[a*1.047,y,.145],.012,bone);
  }
  f.pole(0,2.588,0,.093,.068,brass);
}
function lowLight(f){
  f.pole(0,.34,0,.107,.78,iron);
  f.lamp(0,.818,0,.161,.205,.161,warm);
  for(const s of [-1,1])f.pole(0,.819+s*.124,0,.124,.061,iron);
}
function lifering(k,f){
  const halo=k.profile("water-rescue-ring",()=>new T.TorusGeometry(.344,.066,7,24));
  f.pole(0,.876,0,.048,1.836,iron);
  f.box(0,1.559,0,.947,.318,.105,0xcd4e34);
  f.sign(0,1.559,.063,.918,.287,"인명구조함","",2);
  f.box(0,.949,0,.921,.843,.12,bone);
  const p=f.point(0,.95,.153);
  k.close.geo(halo,p.x,p.y,p.z,1,1,1,0xed5922,f.yaw);
  for(const t of [0,pi/2,pi,1.5*pi])f.box(.345*Math.cos(t),.95+.345*Math.sin(t),.155,.154,.16,.151,bone);
}
function planter(k,f,n){
  const width=n===1?3.366:2.294;
  for(const s of [-1,1])f.box(s*(width/2-.053),.158,0,.122,.792,.779,slate);
  for(let j=0;j<4;j++)f.box(0,.09+j*.124,0,width-.131,.107,.724,j%2?walnut:oak);
  f.box(0,.55,0,width,.086,.781,stone);
  f.box(0,.606,0,width-.17,.038,.62,0x553926);
  const count=Math.floor(width/.47);
  for(let i=0;i<count;i++){
    const p=f.point((i+.5-count/2)*.47,.654,0);
    k.shrub(p.x,p.y,p.z,.347+.06*Math.sin(i*3.9),i%2?"deep":"fresh");
    for(let j=0;j<3;j++)f.lamp((i+.5-count/2)*.47+j*.102-.12,.868+.06*Math.cos(j+i),.238,
      .088,.075,.087,[0xf3dd78,0xc67869,0xe7bd8a][(j+i)%3],0,true);
  }
}
function pergola(f){
  for(const a of [-1,1]){
    for(const b of [-1,1]){
      const p=f.at(a*2.434,b*1.366),base=surfaceAt(p.x,p.z)-f.base-.125;
      f.mass(a*2.434,(2.7+base)/2,b*1.366,.177,2.7-base,.177,walnut);
      f.mass(a*2.434,base+.261,b*1.366,.271,.522,.271,slate);
      f.beam([a*2.434,1.977,b*1.366],[a*1.847,2.611,b*1.366],.068,oak);
    }
    f.mass(0,2.652,a*1.366,5.71,.18,.174,oak);
    f.lamp(0,2.556,a*1.366,3.495,.036,.064,warm);
  }
  for(let j=-7;j<=7;j++)f.mass(j*.384,2.841,0,.122,.241,3.71,j%2?oak:walnut);
  f.mass(0,2.959,0,5.63,.061,3.65,0x739590);
}

function lookoutScope(f){
  f.pole(0,.046,0,.313,.165,iron);
  f.pole(0,.685,0,.086,1.315,slate);
  f.pole(0,1.208,0,.135,.171,iron);
  for(const s of [-1,1]){
    f.box(s*.15,1.344,0,.063,.29,.086,slate);
    f.box(s*.066,1.49,0,.121,.127,.405,0x394d56,0,-.084);
    f.box(s*.066,1.479,.225,.075,.076,.048,iron);
    f.box(s*.066,1.509,-.218,.107,.096,.032,0x7bbdcb);
  }
}

function parkLight(f){
  const graphite=0x363e3d;
  f.box(0,.09,0,.258,.25,.258,slate);
  f.box(0,1.781,0,.122,3.51,.132,graphite);
  f.box(0,3.52,.333,.144,.151,.816,graphite);
  f.lamp(0,3.437,.406,.112,.029,.557,0xffedbf);
}
function atGround(f,x,z){
  const p=f.at(x,z);
  return surfaceAt(p.x,p.z)-f.base;
}
function braces(f){
  for(let i=0;i<3;i++){
    const a=i*pi*2/3,x=.847*Math.cos(a),z=.847*Math.sin(a);
    f.beam([x,atGround(f,x,z)-.077,z],[x*.097,1.581,z*.097],.037,0x5e4735);
    f.beam([x*.58,.606,z*.58],[x*.27,1.198,z*.27],.049,0x493b2c);
  }
  f.pole(0,1.398,0,.159,.135,0x3e3931);
}

// Green awning and exercise frames on Apsan. Each foot follows the hillside,
// but both ends of the pulley shaft must have the same world height.
function fitnessShelter(k,f){
  const pine=0x236554,frame=0x344e45,cream=0xe0d6b9,saffron=0xdf9935;
  for(const end of [-1,1]){
    for(const x of [-3.11,0,3.11]){
      const z=end*1.615,bottom=atGround(f,x,z)-.099;
      f.mass(x,(3.11+bottom)/2,z,.094,3.11-bottom,.094,frame);
      f.mass(x,bottom+.179,z,.181,.37,.181,slate);
      f.beam([x,2.716,z],[x,3.208,z*.527],.049,frame);
    }
    f.mass(0,3.101,end*1.62,6.494,.132,.094,frame);
    f.box(0,3.274,end*.88,6.71,.061,1.786,pine,0,end*.17);
    for(let j=-4;j<=4;j++)f.beam([j*.788,3.39,0],[j*.788,3.086,end*1.73],.024,frame);
  }
  f.mass(0,3.402,0,6.752,.084,.091,frame);
  for(const x of [-2,0,2]){
    const p=f.at(x,0),m=k.frame(p.x,p.z,f.yaw);
    const color=x===-2?0x41618b:x===2?saffron:0x884a38;
    for(const s of [-1,1]){
      const u=s*.485,v=-.36,b=atGround(m,u,v)-.133;
      m.pole(u,(1.97+b)/2,v,.062,1.97-b,cream);
      m.pole(u,1.201,v,.087,.791,color);
      m.beam([u,1.912,v],[u,1.44,.442],.047,cream);
      m.beam([u,1.434,.452],[u*.49,1.434,.45],.058,iron);
      for(let i=0;i<5;i++)m.box(u,.289+i*.087,v,.279,.071,.291,iron);
    }
    m.box(0,1.937,-.36,1.13,.122,.154,color);
    m.box(0,.893,-.256,.451,.652,.117,color,0,-.085);
    m.box(0,.518,.069,.462,.123,.467,iron);
    m.pole(0,.174,.063,.084,.636,cream);
  }
}

function switchback(k,f){
  f.pole(0,.642,0,.043,1.515,slate);
  f.box(0,1.238,0,.508,.744,.062,0xffc329);
  for(const sign of [-1,1])f.box(-.033,1.236+.155*sign,.038,.168,.391,.033,0x231f1d,0,0,-sign*.587);
  const rock=k.profile("duryu-ramp-boulders",()=>new T.IcosahedronGeometry(1,0));
  for(let i=-9;i<=9;i++){
    const x=.874*i,z=-.665+.071*Math.sin(i*3.26),y=atGround(f,x,z);
    const p=f.point(x,y+.13,z);
    k.close.geo(rock,p.x,p.y,p.z,.64+.08*Math.cos(i),.31+.23*Math.sin(i*2.2)**2,.49,
      [0x878071,0x9a8d79,0x756b58,0x756e68][(i+9)%4],i*2.38);
  }
}

function renderSite(k,p){
  const f=k.frame(p.x,p.z,p.yaw);
  switch(p.kind){
    case "canopy": k.tree(p.x,p.z,5.71+.44*(p.n%4),p.n%5?"cloud":"column",
      ["deep","fresh","olive","deep","fresh"][p.n%5],3.74);
      if(near(park,p.x,p.z,44,34)&&p.n%3!==0)braces(f);
      break;
    case "parkLight":parkLight(f);break;
    case "arcLamp":lakeLamp(f);break;
    case "parking":gardenSign(f,"주차장","PARKING",9);break;
    case "signal":
      f.pole(0,.27,0,.158,.632,slate);
      f.pole(0,2.966,0,.079,6.11,slate);
      f.beam([0,5.696,0],[0,5.696,5.31],.067,slate);
      f.beam([0,5.943,0],[0,5.696,2.853],.031,slate);
      f.box(0,5.353,4.699,.234,.481,1.569,iron);
      for(let i=0;i<4;i++)f.lamp(.134,5.35,4.15+i*.365,.042,.127,.127,i?0x151e1e:0xf65936,0,true);
      break;
    case "gym":fitnessShelter(k,f);break;
    case "chevron":switchback(k,f);break;
    case "shrub": k.shrub(p.x,f.base,p.z,.63+.094*(p.n%3),p.n%2?"deep":"fresh");break;
    case "planter":planter(k,f,p.n);break;
    case "shade":pergola(f);break;
    case "lamp":lantern(f,p.n);break;
    case "light":lowLight(f);break;
    case "direction":marker(f,p.n);break;
    case "scope":lookoutScope(f);break;
    case "rescue":lifering(k,f);break;
    case "dock":gardenSign(f,"오리배 선착장","S U S E O N G    L A K E",3);break;
    case "park":gardenSign(f,"2·28기념중앙공원","F E B R U A R Y   2 8",0);break;
    case "forest":gardenSign(f,"두류공원","D U R Y U   P A R K",3);break;
    case "cable":gardenSign(f,"앞산 케이블카","A P S A N    /    C A B L E   C A R",9);break;
    case "tower":gardenSign(f,"83타워 전망대","S K Y    D E C K",0);break;
  }
}

function clear(tile,p){
  const r=p.kind==="canopy"?1.94:p.kind==="shade"?3.09:p.kind==="planter"?1.8:
    ["lamp","light","scope","parkLight","signal"].includes(p.kind)?.32:p.kind==="shrub"?.59:p.kind==="gym"?3.29:1.2;
  for(const {b,c,s} of tile.walls){
    const x=p.x-b.x,z=p.z-b.z;
    if(Math.abs(x*c-z*s)>b.w/2+r||Math.abs(x*s+z*c)>b.d/2+r)continue;
    if(!b.points||insideParcel(p.x,p.z,b,r))return false;
  }
  if(lake.has(p.x,p.z)||river.has(p.x,p.z))return false;
  if(tile.clear.some(q=>(q.x-p.x)**2+(q.z-p.z)**2<(r+1.04)**2))return false;
  for(const {a,len,dx,dz,width} of tile.roads){
    const x=p.x-a.x,z=p.z-a.z,t=Math.min(1,Math.max(0,(x*dx+z*dz)/(len*len)));
    if((x-dx*t)**2+(z-dz*t)**2<(r+width*.46)**2)return false;
  }
  return true;
}

// The arched white light and three short colour bands face the north shore
// of the lake. Each point is anchored to its own grade along the embankment.
function lakeLamp(f){
  f.pole(0,.272,0,.128,.692,slate);
  f.pole(0,1.05,0,.07,1.82,iron);
  for(const [i,c] of [0x50e29e,0xff6851,0xd3e8fc].entries()){
    f.beam([0,1.86+i*.605,-i*.113],[0,2.482+i*.605,-.113-i*.113],.069,slate);
    f.lamp(0,2.17+i*.605,.013-i*.113,.089,.569,.103,c);
  }
  for(let i=0;i<5;i++){
    const at=t=>[0,3.66+.79*t*t,1.62*t-.339];
    f.beam(at(i/5),at((i+1)/5),.056,slate);
  }
  f.lamp(0,4.409,1.586,.334,.14,.667,0xf2ffff);
  f.box(0,4.52,1.586,.366,.108,.728,0x909b9c);
}
function reeds(k,p){
  const y=surfaceAt(p.x,p.z)-.255,points=[],indices=[];
  for(let j=0;j<19;j++){
    const x=p.x+1.23*Math.sin(j*2.9),z=p.z+.173*Math.cos(j*1.44)+.064*(x-p.x);
    const h=.407+.334*Math.sin(j*1.2)**2,w=.044;
    const s=points.length;
    points.push([x-w,y,z],[x+w,y,z],[x+.219*Math.cos(j),y+h,z+.133*Math.sin(j)]);
    indices.push(s,s+1,s+2);
  }
  k.close.face(points,indices,p.n%2?0x827f3d:0xaba256);
}
function lakeWalk(k,tile){
  if(!reaches(tile,suseong,255,32))return;
  for(let i=0;i<18;i++){
    const x=-73+i*18.2,z=x*.064-5.35,p=position(suseong,x,z);
    if(!owns(tile,p)||!clear(tile,{...p,kind:"lamp"}))continue;
    lakeLamp(k.frame(p.x,p.z,-.064));
  }
  for(let i=0;i<81;i++){
    const x=i*3.05+5.53,z=5.27+x*.064+.257*Math.sin(i*.57),p=position(suseong,x,z);
    if(!owns(tile,p)||!lake.has(p.x,p.z)||i%9>=6)continue;
    reeds(k,{...p,n:i});
  }
}
for(let i=0;i<37;i++){
  const x=i*9.2-85,z=x*.064-8.91;
  place(suseong,x,z,"canopy",0,i);
  if(i%4!==1)place(suseong,x+2.4,z+.53,"shrub",0,i);
}
bankSites(place);
place(suseong,4.51,2.88,"dock",pi-.066);
place(suseong,-5.28,3.48,"rescue",pi-.056);
place(suseong,-52,17.95,"shade",-.031);
place(suseong,-24.16,3.66,"planter",-.022,1);
place(suseong,77,7.7,"rescue",pi-.065);
for(const x of [-61,-42])for(const z of [14,24])place(suseong,x,z,"light");

// Follow the loop at the edge of the central plaza. Leave gaps at each of
// the mapped entrances, and keep all additions outside the public walk.
for(let i=0;i<24;i++){
  const a=i*pi/12;
  const x=.1+Math.sin(a)*24.5,z=-7.83+Math.cos(a)*24.5;
  place(park,x,z,"canopy",a,i);
  for(let j=-1;j<=1;j++)place(park,x+1.38*j*Math.cos(a),z-1.38*j*Math.sin(a),"shrub",a,i+j);
  if(i%3===1)place(park,.1+Math.sin(a)*17,-7.83+Math.cos(a)*17,"parkLight",a);
}
place(park,-6.73,17,"park");
place(park,-39,-18.71,"parkLight",pi);
place(park,-31,-19.85,"parkLight",pi);
place(apsan,-25,.8,"gym",-.484);
place(dureau,-10,-22.37,"chevron",.078);
place(park,9.4,19.72,"shade",-.43);
place(park,-14.72,-21.5,"planter",.881,1);
place(park,14.1,-21.31,"planter",-.881,1);

for(const s of [-1,1]){
  place(tower,s*5.62,-5.96,"planter",0,1);
  place(tower,s*9.84,-9.39,"lamp",0,1);
  place(tower,s*9.84,-1.89,"light",0);
  place(tower,s*3.1,-9.7,"light",0);
  place(tower,s*12.05,-.187,"canopy",0,3+s);
  place(tower,s*17.35,-8.33,"canopy",0,2+s);
  for(let j=0;j<8;j++)place(tower,s*(12.65+.51*Math.sin(j*.464)),-.252-j*1.15,"shrub",0,j);
  place(apsan,5.61,s*7.58,"planter",pi/2,1);
  place(apsan,-2.44,s*8.04,"lamp",s===1?pi:0);
  place(dureau,s*7.18,-6.415,"light");
  place(dureau,s*5.62,4.78,"light");
}
place(tower,-6.22,-2.11,"tower");
place(apsan,7.7,1.57,"cable",-pi/2);
place(apsan,3.88,9.52,"direction",.12,2);
place(lookout,5.54,-4.77,"scope",pi+.19);
place(lookout,-5.54,-4.77,"scope",pi-.22);
place(dureau,2.88,-4.66,"forest",.21);
place(dureau,12.81,.44,"direction",0,1);
place(dureau,12.15,10.3,"shade",-.73);
for(let i=0;i<24;i++){
  const a=i*2.4,r=13.6+(i%5)*2.46;
  const x=r*Math.sin(a),z=r*Math.cos(a);
  place(dureau,x,z,"canopy",a,i);
  place(dureau,x-1.6,z+.83,"shrub",a,i);
}
for(let j=0;j<17;j++){
  const a=j*2.4;
  const x=Math.sin(a)*13.37,z=Math.cos(a)*13.31;
  // Keep the moving cable cabin and the approach from the trail free.
  if(Math.abs(x*.31+z*.95)<5.7||x>0&&z>2)continue;
  place(apsan,x,z,"canopy",a,j);
}

const riverside=[[53,-212],[13,-170],[-26,-130],[-49,-97],[-69,-60],[-92,-23],[-114,5],
  [-129,38],[-141,65],[-148,82],[-155,102],[-167,151],[-176,197]];
for(let i=1;i<riverside.length;i++){
  const [x,z]=riverside[i-1],[nx,nz]=riverside[i];
  const d=Math.hypot(nx-x,nz-z),ux=(nx-x)/d,uz=(nz-z)/d;
  for(let step=3;step<d;step+=12){
    const x1=x+ux*step,z1=z+uz*step;
    place(sincheon,x1+uz*10.8,z1-ux*10.8,"canopy",0,i);
    place(sincheon,x1+uz*9.33,z1-ux*9.33,"shrub",0,i);
  }
  const a=Math.atan2(-uz,ux);
  place(sincheon,x+uz*6.29,z-ux*6.29,"lamp",a);
  if(i%3===1)place(sincheon,x-uz*2.22,z+ux*2.22,"rescue",a+pi);
}
place(sincheon,-107,1,"direction");
place(sincheon,-51.32,-12,"signal",-.601);
place(sincheon,-15,1,"direction");
place(sincheon,6.2,3.26,"direction");
for(let i=0;i<6;i++)place(sincheon,-44.21+i*11.17,6.07+i*6.52,"canopy",0,i);

const siteIndex=new Map();
const key=(x,z)=>Math.floor(x/SIZE)*4096+Math.floor(z/SIZE);
for(const p of sites){
  const id=key(p.x,p.z);
  if(!siteIndex.has(id))siteIndex.set(id,[]);
  siteIndex.get(id).push(p);
}

export function bankCanopies(tile){
  if(!reaches(tile,lake,355,196))return null;
  return siteIndex.get(tile.key)?.filter(p=>p.kind==="canopy"&&clear(tile,p));
}

export function outdoorDetails(k,tile){
  for(const p of siteIndex.get(tile.key)??[])if(clear(tile,p))renderSite(k,p);
  lakeWalk(k,tile);
  parkDetails(k,tile);
}
