import * as T from "three";
import {westRoads} from "./daegu-west-geometry.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {grade} from "./daegu-grade.js";
import {ringPiers} from "./daegu-piers.js";
import {registerRail} from "./daegu-obstacles.js";
import {wood,daesilPark} from "./daegu-dasa.js";

const ivory=0xe8e9df,concrete=0xa5aaa9,metal=0x667784,blue=0x246896;

// Dasa interchange (OSM 884675954 / 884675956). Local +Z follows the two
// elevated lanes southwards. Leave the entire boulevard free of supports.
export function flyover(k){
  const f=k.frame(-11352.3,1623,-.133,-7.45);
  function guard(x,r,h){
    const a=f.at(x,-48.5),b=f.at(x,48.5);
    registerRail(a.x,a.z,f.base,b.x,b.z,f.base,r,h);
  }
  guard(0,.34,.922);
  f.mass(0,-.41,0,22.97,.82,97,concrete);
  f.mass(0,.013,0,22.04,.052,97,0x555d62);
  f.mass(0,.457,0,.68,.93,97,ivory);
  const arch=k.profile("dasa-arch",()=>{
    const path=new T.Shape(),y=x=>.68+23.2*(1-(x/48)**2);
    path.moveTo(-48,y(-48));
    for(let x=-46;x<=48;x+=2)path.lineTo(x,y(x));
    for(let x=48;x>=-48;x-=2)path.lineTo(x,y(x)+1.5);
    path.closePath();
    return new T.ExtrudeGeometry(path,{depth:1.08,bevelEnabled:false}).translate(0,0,-.54).rotateY(-Math.PI/2);
  });
  for(const s of [-1,1]){
    f.shape(arch,10.89*s,0,0,1,1,1,ivory);
    f.mass(11.09*s,.61,0,.54,1.29,97,ivory);
    guard(11.09*s,.27,1.255);
    f.mass(11.54*s,-.54,0,.18,.39,97.4,0x486d87);
    for(const x of [2.1,5.56,9.04])f.mass(x*s,-1.361,0,.66,1.17,97,0x687b87);
    for(let z=-42;z<=42;z+=6){
      const d=23.2*(1-(z/48)**2);
      f.mass(10.89*s,.68+d/2,z,.11,d,.11,0x879598);
      f.mass(5.7*s,-1.415,z,9.99,.62,.325,0x687b87);
      f.mass(5.62*s,.051,z,.136,.014,2.95,ivory);
    }
    for(const z of [-47.6,47.6]){
      const p=f.at(5.72*s,z),bottom=grade(p.x,p.z)-f.base-1;
      f.mass(5.72*s,-2.68,z,10.98,1.82,4.72,0xc7c8bd);
      f.mass(5.72*s,(bottom-3.5)/2,z,2.86,-3.5-bottom,3.18,concrete);
    }
  }
}

// The southern Geumho span bends towards Dalseo. Use both measured
// carriageways, the second way continues above the wetland to the east.
function ringBridge(k){
  for(const {x,z,yaw} of ringPiers()){
    const f=k.frame(x,z,yaw,-12.86);
    f.mass(0,-1.39,0,9.58,1.29,3.47,concrete);
    f.mass(0,-13.07,0,2.94,22.3,2.84,0xaeafa9);
  }
}
function woodland(k,points,minX,minZ,width,depth,spacing){
  // Seeded sampling inside the mapped wood polygon keeps the hillside
  // wooded, without planting an evenly spaced grid on the carriageway.
  function inside(x,z){
    let hit=false;
    for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
      const a=points[i+1],b=points[j+1];
      if((a>z)!==(b>z)&&x<(points[j]-points[i])*(z-a)/(b-a)+points[i])hit=!hit;
    }
    return hit;
  }
  let seed=13453;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let u=minX;u<minX+width;u+=spacing)for(let v=minZ;v<minZ+depth;v+=spacing){
    const x=u+rand()*spacing,z=v+rand()*spacing;
    if(!inside(x,z))continue;
    const height=5.5+rand()*5.5;
    k.tree(x-12000,z+2000,height,rand()<.23?"cone":"cloud",rand()<.45?"deep":"fresh",height*.74);
  }
}
function busStops(k){
  // Stop pair 5779466172/3, signed on the two sides of Gangjeongbon-gil.
  for(const [x,z,s] of [[-11699,2836,1],[-11691,2840,-1]]){
    const f=k.frame(x,z,-.736+(s===1?Math.PI:0));
    f.pole(0,1.58,0,.065,3.16,metal);
    for(const side of [-1,1]){
      f.box(0,2.898,0,.752,.55,.09,blue);
      f.sign(0,2.898,side*.052,.74,.482,"강정보","디아크문화관",1,side===1?0:Math.PI);
      f.box(0,1.54,side*.069,.355,.69,.041,ivory);
      for(let i=0;i<5;i++)f.box(0,1.74-i*.08,side*.094,.297,.031,.012,i%2?blue:metal);
    }
  }
  const g=k.frame(-11713.6,2868.2,-.17);
  for(const x of [-1.12,1.12])g.pole(x,1.64,0,.065,3.24,metal);
  g.mass(0,2.93,0,2.87,1.21,.117,0x27608c);
  g.sign(0,2.93,-.065,2.85,1.18,"디아크   ↖","강정고령보  →",1,Math.PI);
}
function barriers(k){
  const route=westRoads.find(r=>r.name==="강정본길"&&r.kind==="alley");
  let next=0,d=0,i=0;
  for(let j=1;j<route.points.length;j++){
    const a=route.points[j-1],b=route.points[j];
    if(b.z>2780)break;
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
    for(;next<d+len;next+=3.2,i++){
      const x=a.x+dx*(next-d)/len,z=a.z+dz*(next-d)/len;
      if(z<2382||Math.abs(z-2436)<6||Math.abs(z-2609)<5||Math.abs(z-2769)<5)continue;
      const edge=k.frame(x,z,yaw).at(3.55,0);
      const f=k.frame(edge.x,edge.z,yaw);
      const end=f.at(0,3.2),rise=surfaceAt(end.x,end.z)-f.base;
      registerRail(edge.x,edge.z,f.base,end.x,end.z,f.base+rise,.073,.827);
      f.mass(0,.372,0,.142,.91,.128,metal);
      k.far.piece((edge.x+end.x)/2,f.base+.618+rise/2,(edge.z+end.z)/2,.124,.264,3.24,0xa8aca9,yaw,-Math.atan(rise/3.2));
      f.box(-.071,.65,0,.031,.102,.115,i%3===1?0xe79a21:ivory);
      if(i%10===0){
        f.mass(.47,3.71,0,.114,7.72,.114,metal);
        f.box(-.25,7.46,0,1.57,.109,.108,metal);
        f.lamp(-1.14,7.42,0,.768,.125,.309,0xffe3b3);
      }
    }
    d+=len;
  }
}
export function dasaObjects(k,item){
  item(-11436,1665,346,()=>woodland(k,daesilPark,539,-374,58,137,13));
  item(-11390,2755,680,()=>ringBridge(k));
  for(const v of [198,389,580])item(-11656,2000+v+96,396,()=>woodland(k,wood,216,v,242,191,16));
  item(-11530,2550,403,()=>barriers(k));
  item(-11704,2850,235,()=>busStops(k));
}
