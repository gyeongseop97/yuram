import {signCanvas} from "./scenery-sign.js";
import * as T from "three";
import {batch} from "./home-scene.js";
import {shops} from "./shopping-street.js";
import {lobby,shopThreshold} from "./shop-threshold.js";
import {dressShop} from "./shop-wings.js";
import {updateTradeLights} from "./survey-frontages.js";

const ivory=0xffefd8,brass=0xe7b868,wood=0xb67849,ink=0x243745,tea=0x6d4432;
const themes={
  fashion:{base:0x274f77,sign:"#234065",fabric:0x579ddd,small:"CLOTHING   &   GOODS"},
  hair:{base:0xa05558,sign:"#803f4b",fabric:0xea9282,small:"HAIR   STUDIO"},
  furniture:{base:0x265f58,sign:"#234e46",fabric:0x65a497,small:"HOME   &   LIVING"}
};
function plaque(parent,shop,y,z){
  const {sign,small}=themes[shop.kind];
  const canvas=signCanvas(shop.name,3.92,.6125,{background:sign,subtitle:shop.district+"   ·   "+small});
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mesh=new T.Mesh(new T.PlaneGeometry(3.92,.6125),new T.MeshBasicMaterial({map,toneMapped:false}));
  mesh.position.set(0,y,z);parent.add(mesh);
  return mesh;
}
function clothes(b){
  // Jacket and skirt on a brass form, with a second rail of short coats.
  const x=-1.89;
  b.cyl(brass,x,1,.4,.022,.022,1.23);
  b.cyl(tea,x,.46,.4,.20,.23,.09);
  b.cyl(ivory,x,1.85,.39,.094,.096,.19);
  b.oval(brass,x,1.97,.4,.12,.08,.12);
  b.cyl(0x3d5675,x,1.01,.39,.16,.31,.48,20);
  b.box(0x95c1f0,x,1.47,.4,.48,.66,.24,.103);
  b.box(ivory,x,1.54,.509,.19,.52,.035,.016);
  for(const side of [-1,1]){
    b.box(0x95c1f0,x+.277*side,1.477,.392,.162,.631,.21,.064,0,0,.22*side);
    b.box(0x517dac,x+.119*side,1.629,.552,.104,.365,.031,.006,0,0,-.4*side);
    b.box(0x517dac,x+.334*side,1.2,.404,.152,.055,.224,.016,0,0,.22*side);
  }
  for(let i=0;i<3;i++)b.oval(brass,x+.042,1.189+i*.087,.53,.043,.043,.027);
  b.line(brass,.023,[[1.02,.47,.32],[1.02,2.01,.32],[1.08,2.12,.32],[2.69,2.12,.32],[2.76,2.01,.32],[2.76,.47,.32]]);
  const hues=[0xffdea1,0xe79467,0xc35c5d,0xffeed3,0x689881,0x48628d];
  hues.forEach((color,i)=>{
    const u=1.31+i*.214;
    b.line(tea,.022,[[u-.07,1.79,.31],[u,1.86,.32],[u,2.074,.34],[u+.049,2.134,.321]]);
    b.box(color,u,1.382,.36,.141,.952,.428,.055,0,.23,.041);
    b.box(color,u+.041,1.42,.56,.106,.744,.12,.044,.085,0,.067);
  });
}
function salon(b){
  // Framed mirrors, brass footrests and product bottles in the shop window.
  for(const u of [-1.91,1.91]){
    for(const [color,r,z] of [[brass,.50,.25],[0x9ec0c5,.45,.265]]){
      b.oval(color,u,1.61,z,r*2,1.37*r*2,.048);
    }
    b.box(0xe8f5f5,u-.19,1.78,.295,.045,.47,.015,0,0,0,-.54);
    b.box(wood,u,1.05,.355,1.85,.105,.34);
    for(const [i,col] of [0xb77242,ivory,0x609190].entries()){
      const x=u+(i*.128+.47)*Math.sign(u),h=.148+.04*(i%2);
      b.cyl(col,x,1.104+h/2,.416,.045,.047,h,10);
      b.cyl(ink,x,1.136+h,.416,.026,.024,.065,10);
      b.cyl(brass,x,1.16,.416,.049,.049,.024,10);
    }
    b.cyl(ink,u,.472,.517,.257,.264,.058);
    b.cyl(brass,u,.649,.517,.062,.062,.32);
    b.box(0x773642,u,.827,.517,.79,.172,.392,.06);
    b.box(0xbb6362,u,1.079,.666,.713,.433,.146,.07,-.12);
    for(const dx of [-.426,.426]){
      b.box(brass,u+dx,.919,.54,.047,.282,.065);
      b.box(tea,u+dx,1.069,.54,.087,.069,.409,.028);
    }
  }
}
function living(b){
  b.furnish(add=>{
    const fabric=0x40998b;
    for(const [i,y] of [.449,1.324].entries()){
      add("shelf_B_large_decorated",-1.909,y,.439,1.921,.748,.391,0,
        {8:i===1?fabric:0xe9b653,10:0x6d96bc,3:wood});
    }
    add("armchair",1.529,.443,.476,1.25,1.052,.494,0,{10:fabric});
    add("lamp_standing",2.605,.443,.446,.576,1.669,.373,0,{6:brass,17:0xffce7f});
  },()=>livingFallback(b));
}
function livingFallback(b){
  b.box(tea,-1.9,1.267,.281,1.68,1.694,.111);
  for(let i=0;i<4;i++)b.box(wood,-1.9,.467+i*.554,.371,1.71,.059,.31);
  for(let j=0;j<3;j++)for(let i=0;i<6;i++){
    b.box([0xe6c477,0x8da48b,0xd68662,ivory][(i+j)%4],-2.6+i*.123+j*.21,.686+j*.553,.379,.105,.361-.035*(i%3),.188);
  }
  b.oval(0xa5c7c1,-1.343,1.24,.425,.262,.283,.225);
  b.cyl(0xa5c7c1,-1.343,1.38,.425,.068,.079,.133);
  for(const x of [1.014,1.952])b.box(tea,x,.543,.458,.071,.224,.073);
  b.box(0x367267,1.48,1.061,.334,1.08,.948,.22,.084,-.14);
  b.box(0x427d79,1.48,.733,.459,1.14,.218,.444,.074);
  for(const side of [-1,1])b.box(0x6daba3,1.48+side*.512,.993,.444,.186,.516,.47,.083);
  b.box(0xf5c173,1.314,1.103,.532,.411,.444,.189,.08,-.07,0,.22);
  b.cyl(tea,2.535,.464,.438,.188,.204,.055);
  b.cyl(brass,2.535,1.11,.438,.024,.023,1.277);
  b.cyl(0xffdb99,2.535,1.77,.438,.188,.298,.384);
}

function badge(b,kind,x){
  const y=3.03,z=.493;
  if(kind==="fashion"){
    b.line(ivory,.022,[[x-.061,y+.142,z],[x-.03,y+.191,z],[x+.032,y+.183,z],[x+.055,y+.132,z],[x,y+.058,z]]);
    b.line(ivory,.022,[[x,y+.071,z],[x-.235,y-.091,z],[x-.221,y-.125,z],[x+.221,y-.125,z],[x+.235,y-.091,z],[x,y+.071,z]]);
  }else if(kind==="hair"){
    for(const s of [-1,1]){
      b.add(new T.TorusGeometry(.062,.021,6,14),ivory,x+s*.114,y-.109,z);
      b.box(ivory,x-s*.05,y+.06,z,.033,.364,.034,0,0,0,-s*.734);
    }
    b.oval(brass,x,y,z+.021,.053,.053,.031);
  }else{
    b.box(ivory,x,y+.074,z,.299,.176,.024,.009);
    b.box(ivory,x,y-.075,z,.431,.071,.024);
    for(const s of [-1,1]){
      b.box(ivory,x+s*.19,y-.008,z,.052,.153,.023);
      b.box(ivory,x+s*.151,y-.14,z,.036,.073,.02);
    }
  }
}
function shopfront(city,shop){
  const coastal=city==="pohang",tile=city==="gyeongju";
  const root=new T.Group(),b=batch(root),{base,fabric}=themes[shop.kind];
  root.name=shop.name;
  const frame=tile?0x774832:coastal?0xeee1c5:0x364b55;
  // Timber shops fit below the existing hanok eaves. Beach sills project
  // 22 cm beyond their walls, so their window backs are mounted in front.
  if(tile)root.scale.y=.736;
  const depth=coastal?.237:.067;
  b.box(frame,0,1.532,depth/2,6.44,3.744,depth+.01);
  for(const x of [-1.987,1.987])b.box(ink,x,.053,depth+.074,2.529,.428,.171);
  lobby(b,shop,depth);
  for(const side of [-1,1]){
    const u=1.937*side;
    b.box(0xe9d7b9,u,1.434,depth+.022,2.307,2.24,.034);
    b.box(frame,u,.075,.328,2.346,.366,.654);
    b.box(0xab8b6c,u,.311,.35,2.395,.204,.69);
    b.box(tea,u,.23,.702,2.324,.042,.032);
    b.box(0xd9ba99,u,2.356,depth+.056,2.306,.141,.028);
    b.box(0xddbf9d,u,.491,depth+.056,2.306,.105,.028);
    for(const x of [side*.742,side*3.152]){
      b.box(frame,x,1.373,.288,.15,2.588,.54);
      b.box(brass,x,2.481,.301,.17,.065,.593);
      b.box(tea,x,.224,.305,.184,.382,.581);
    }
    for(const x of [u-.476,u+.476]){
      b.cyl(brass,x,2.387,.461,.087,.127,.095);
      b.oval(0xfff7bb,x,2.323,.461,.157,.086,.157);
    }
    b.box(base,u,2.5,.392,2.38,.171,.794);
    b.box(wood,u,.411,.358,2.395,.063,.745);
  }
  // Move only the contents forward on the shore to clear the modeled masonry.
  const display=new T.Group(),details=batch(display);
  ({fashion:clothes,hair:salon,furniture:living})[shop.kind](details);
  const merch=details.finish();
  if(coastal)merch.position.z=.074;
  root.add(display);
  b.box(frame,0,3.025,.218,6.47,.796,.403);
  b.box(brass,0,3.09,.54,4.042,.702,.273);
  const sign=plaque(root,shop,3.09,.682);
  if(tile){
    for(const side of [-1,1])for(let i=0;i<6;i++)b.box(tea,side*(2.156+i*.17),3.008,.466,.071,.695,.16);
    for(const u of [-.63,-.21,.21,.63]){
      b.box(fabric,u,2.288,.413,.404,.557,.031);
      b.box(ivory,u,2.079,.432,.404,.033,.016);
    }
  }else{
    for(const side of [-1,1]){
      const u=side*2.536;
      b.box(base,u,3.02,.434,.763,.525,.086,.025);
      badge(b,shop.kind,u);
    }
  }
  const count=coastal?21:13,pitch=6.611/count;
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*pitch,col=coastal&&i%2?ivory:tile?tea:base;
    b.box(col,x,2.677,.721,pitch,.069,1.289,0,.206);
    b.box(col,x,2.484,1.35,pitch,.185,.061);
    b.box(tile?wood:coastal?col:brass,x,2.412,1.391,pitch,.029,.023);
  }
  if(!tile)for(const x of [-3.074,3.074]){
    b.box(frame,x,2.277,.894,.041,.042,.886,0,-.58);
  }
  const glow=batch(root);
  dressShop(T,b,glow,city,shop,depth);
  const shell=b.finish();
  shell.receiveShadow=merch.receiveShadow=true;
  return {root,update:shopThreshold(root,shop,city,shell,merch,sign,glow.finish(true))};
}

// Only load each frontage once on approach. Its sign and two batches disappear
// together outside the local street, independently of the city's terrain LOD.
export function makeShoppingStreet(outdoors,city,origin,floorHeight){
  const fronts=shops[city].map(shop=>({shop,group:null}));
  const assemble=entry=>{
    const {root,update}=shopfront(city,entry.shop);
    root.visible=false;
    entry.group=root;entry.update=update;
  };
  return (anchor,night=0,clock=Date.now(),delta=1/60,sparse=false)=>{
    const hour=(clock/3600000+9)%24;
    updateTradeLights(night,hour);
    // At a run, prepare the next frontage before it enters the 95 m
    // visibility circle. No speculative work when a visible shop needs
    // assembly. Sample the actual street height only on entering range.
    const vx=anchor?.vx||0,vy=anchor?.vy||0;
    const lead=Math.min(1.85,54/Math.max(1,Math.hypot(vx,vy)));
    let upcoming,built=false,best=95**2;
    for(const entry of fronts){
      const {shop}=entry;
      const d2=anchor?(anchor.x-shop.x)**2+(anchor.y-shop.y)**2:Infinity;
      const visible=d2<95**2;
      if(visible&&!entry.group){assemble(entry);built=true;}
      if(visible&&!entry.group.parent){
        const root=entry.group;
        root.position.set(shop.wall.x-origin.x,floorHeight(shop),shop.wall.y-origin.y);
        root.rotation.y=shop.yaw;
        outdoors.add(root);
      }else if(!entry.group&&!built&&d2<149**2&&(vx||vy)){
        const d=(anchor.x+vx*lead-shop.x)**2+(anchor.y+vy*lead-shop.y)**2;
        if(d<best){upcoming=entry;best=d;}
      }
      if(entry.group)entry.group.visible=visible;
      if(visible)entry.update(anchor,d2,night,hour,delta,sparse);
    }
    if(upcoming&&!built)assemble(upcoming);
  };
}
