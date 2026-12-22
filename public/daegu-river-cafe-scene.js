import * as T from "three";
import {riverCafe,cafeTables,cafeChairGap,cafeTableZ,cafeDesk} from "./daegu-river-cafe.js";

// The little parking court opens north onto Gangjeongbon-gil. Paint into
// the terrain tile so the stripes share the grade even at the driveway.
export function cafePaving(g,u,v,s){
  g.save();
  g.setTransform(s,0,0,s,(riverCafe.x-u)*s,(riverCafe.z-v)*s);
  const slab=(x,z,w,d,c)=>{g.fillStyle=c;g.fillRect(x,z,w,d);};
  slab(-11.65,-9.2,41.1,18.4,"#cbc4af");
  slab(12.9,-12.9,16.3,21.6,"#777a79");
  slab(17.62,-22.7,6.23,12.6,"#777a79");
  for(const x of [12.95,23.85])for(let i=0;i<=4;i++){
    slab(x,-12.8+i*2.77,5.23,.108,"#eeeae0");
    if(i<4)slab(x+(x>20?4.38:.53),-12.45+i*2.77,.2,2.1,"#3a4041");
  }
  for(let j=0;j<7;j++)slab(12.85+.78*j,2.4,.38,2.53,"#f9efe2");
  slab(-11.3,-9.7,24.1,18.8,"#d9d4c8");
  for(let j=-9;j<=9;j++)slab(-11.2,j,24,.029,"#aaa496");
  for(let i=-11;i<=12;i++)slab(i,-9,.025,18,"#aaa496");
  g.restore();
}
const ink=0x28383a,lime=0xeae1cd,wood=0x985531,honey=0xd59a60,brass=0xbc8748;
const glass=new T.MeshBasicMaterial({transparent:true,opacity:.105,side:T.DoubleSide,depthWrite:false});
glass.forceSinglePass=true;
export function cafeBuilding(k){
  const {x,z}=riverCafe,f=k.frame(x,z),east=Math.PI/2;
  const plane=k.profile("riverCafePane",()=>new T.PlaneGeometry());
  const pane=(u,y,v,w,h,turn=0)=>k.far.geo(plane,x+u,f.base+y,z+v,w,h,1,0x82cbe0,turn,glass);
  const globe=(u,y,v,d)=>f.lamp(u,y,v,d,d,d,0xffdb95,0,true);
  // Pale stone slab, recessed oak soffit and exposed steel at the curtain wall.
  f.mass(0,-.135,0,20.2,.35,14.2,0xe3d3bf);
  for(let j=-9;j<=9;j++)f.box(j,.041,0,.016,.003,14,0xb6a998);
  for(let j=-6;j<=6;j++)f.box(0,.041,j,20,.003,.016,0xb6a998);
  f.mass(0,2.66,-7,20,5.33,.28,lime);
  f.mass(0,5.53,0,22.4,.46,16.32,lime);
  f.mass(0,5.29,0,22.05,.12,16,wood);
  for(let j=-10;j<=10;j++)f.box(j,5.19,0,.082,.15,15.93,0xc98754);
  for(let i=-10;i<=10;i+=2.5){
    f.mass(i,2.63,6.98,.103,5.26,.158,ink);
    if(i<10)pane(i+1.25,2.61,6.984,2.44,5.11);
  }
  for(const y of [.16,4.17,5.14])f.mass(0,y,7,20.1,.095,.153,ink);
  for(const side of [-1,1]){
    const X=10*side;
    for(const v of [-7,-4.25,-1.5,1.5,4.25,7])f.mass(X,2.64,v,.16,5.27,.12,ink);
    for(const v of [-5.625,-2.875,2.875,5.625])pane(X,2.62,v,2.65,5.1,east);
    if(side<0)pane(X,2.62,0,2.89,5.1,east);
    for(const y of [4.17,5.14])f.mass(X,y,0,.15,.095,14.1,ink);
  }
  f.mass(10.42,3.67,0,2.13,.19,5.6,ink);
  f.mass(10,4.46,0,.19,1.42,5.51,wood);
  f.sign(10.12,4.47,0,4.66,1.09,"물결창","RIVER COFFEE",7,east);
  for(const a of [-1,1]){
    f.mass(10.03,1.85,1.58*a,.38,3.68,.18,wood);
    f.lamp(11.42,3.56,1.33*a,.07,.035,1.89,0xffcc84);
  }
  // Set-back upper storeys leave room for a continuous river-facing loggia.
  for(let i=0;i<2;i++){
    const y=5.76+i*3.84,w=19.8-i*2.4,d=12.6-i*2.05;
    f.mass(0,y+1.81,-.55,w,3.62,d,ink);
    f.mass(0,y+3.67,-.55,w+1.09,.34,d+1.25,lime);
    for(const side of [-1,1]){
      f.panel(0,y+1.76,-.55+side*(d/2+.015),w-.1,3.35,0xb6ced6,8,1,side===1?0:Math.PI);
      f.panel(side*(w/2+.015),y+1.76,-.55,d-.17,3.35,0xb2cbd8,6,1,side*east);
      for(let j=0;j<9;j++)f.mass(side*(w/2+.11),y+1.78,-d/2-.41+j*.27,.31,3.59,.097,wood);
    }
    const lip=d/2+.74;
    f.mass(0,y-.055,lip-.6,w+.65,.18,1.65,lime);
    for(let j=-4;j<=4;j++)f.mass(w*j/8,y+1.79,lip-1.15,.122,3.61,.38,0x57493e);
    pane(0,y+.57,lip,w,1.1);
    f.mass(0,y+1.12,lip,w,.057,.052,ink);
    for(let j=-8;j<=8;j++)f.box(w*j/16,y+.55,lip,.041,1.12,.047,ink);
  }
  f.mass(0,13.67,-.55,17.85,.28,9.4,ink);
  f.sign(0,2.86,-7.162,7.2,1.53,"물결창","RIVER ROASTERS",0,Math.PI);
  const desk=cafeDesk;
  const counter=k.frame(x,z,0,f.base-.32);
  counter.mass(desk.x,.695,desk.z,desk.w,.775,desk.d,wood);
  for(let j=-18;j<=18;j++)counter.box(desk.x+j*.187,.709,desk.z+.61,.102,.715,.044,honey);
  counter.box(desk.x,1.128,desk.z,desk.w+.19,.12,1.37,lime);
  f.mass(-4.5,1.93,-6.78,9.7,3.91,.34,0x65412f);
  f.box(-4.61,.54,-6.39,9.2,1,.62,honey);
  for(let j=0;j<3;j++){
    const X=-7.29+2.7*j;
    f.sign(X,2.72,-6.58,2.42,1.08,["커피","디저트","물결창"][j],["ESPRESSO","BAKERY","RIVER VIEW"][j],0);
    f.pole(X,4.35,-3.62,.021,1.84,ink);f.pole(X,3.48,-3.62,.296,.14,brass);
    globe(X,3.31,-3.62,.37);
  }
  counter.box(-7.12,1.52,-3.76,1.51,.63,.75,ink);
  counter.box(-7.12,1.77,-3.358,1.35,.13,.055,brass);
  for(const u of [-7.57,-7.1,-6.64]){
    counter.pole(u,1.31,-3.205,.103,.204,lime);
    counter.pole(u,1.42,-3.205,.077,.009,0x533321);
  }
  for(let j=0;j<14;j++)f.pole(-8.21+j*.56,1.3,-6.22,.128,.5,j%3?0xaa7756:0x405551);
  for(let j=0;j<4;j++){
    const X=-3.13+j*.51;
    counter.pole(X,1.22,-3.46,.21,.044,lime);
    counter.box(X,1.32,-3.46,.27,.18,.24,0xdb9765);counter.box(X,1.408,-3.46,.27,.043,.24,0xffedcf);
    counter.pole(X,1.48,-3.46,.052,.09,0xb0382f);
  }
  // Repeat the lounge furniture using the same coordinates as the seat targets.
  for(const u of cafeTables){
    const v=cafeTableZ;
    f.box(u,.776,v,1.65,.098,1.1,honey);
    for(const a of [-.57,.57]){
      f.pole(u+a,.4,v,.042,.67,ink);f.box(u+a,.105,v,.19,.08,.69,ink);
    }
    for(const s of [-1,1]){
      const t=v+s*cafeChairGap;
      for(const a of [-.32,.32])for(const b of [-.29,.29])f.pole(u+a,.244,t+b,.034,.42,wood);
      f.box(u,.448,t,.88,.1,.827,0x527473);
      f.box(u,.758,t+.376*s,.88,.603,.109,0x355455,0,.12*s);
      f.box(u,1.034,t+.42*s,.904,.055,.123,honey);
    }
    f.pole(u,4.39,v,.016,1.68,ink);globe(u,3.37,v,.459);
    f.pole(u,.925,v,.077,.2,0x466665);
    for(let j=-1;j<=1;j++)f.beam([u,1,v],[u+j*.091,1.21-j*j*.044,v+.043*j],.026,0x759449);
  }
  for(let i=0;i<10;i++){
    f.box(2.3+i*.69,2.65,-6.81,.135,5.24,.3,wood);
  }
  f.mass(5.43,2.57,-6.51,5.68,2.34,.33,ink);
  f.sign(5.43,2.57,-6.33,5.39,2.12,"물결창","GANGJEONG",7);
  for(const [u,v] of [[-9.15,-5.6],[9,-5.84],[9,5.92]]){
    f.pole(u,.36,v,.408,.65,0xad795c);
    k.shrub(x+u,f.base+.69,z+v,1.1,"fresh");
  }
  f.mass(16,1.42,-15,.147,2.83,.147,ink);
  f.mass(16,2.63,-15,2.79,1.31,.16,ink);
  f.sign(16,2.63,-15.1,2.69,1.23,"P   물결창","RIVER COFFEE",0,Math.PI);
  f.sign(16,2.63,-14.9,2.69,1.23,"출구 ↗","EXIT",0);
}
