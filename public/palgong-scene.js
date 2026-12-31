import * as T from "three";
import {bindProp} from "./daegu-breakables.js";
import {roadsideProp} from "./daegu-obstacles.js";
import {passLots} from "./palgong-lots.js";
import {hikingSector,hikeStride} from "./gatbawi-scene.js";
import {gatbawi,mountainAt,mountainRoad,mountainStops,passMedian,passTunnel} from "./palgong.js";
import {kerbMesh} from "./street-kit-mesh.js";
import {wetAsphalt,asphaltMap,pavingMeters} from "./daegu-paving-materials.js";

const line=mountainRoad.points,segment=48;
let buildings;
function mapLots(){
  const grid=new Map();
  for(const [x,z,w,d,h,a,distance,levels] of passLots){
    let i=0,j=line.length-1;
    while(j-i>1){
      const m=(i+j)>>1;
      if(line[m].s<distance-53*distance/27930)i=m;else j=m;
    }
    let best=Infinity,chosen;
    for(let k=Math.max(0,i-40);k<=Math.min(line.length-1,i+40);k++){
      const p=line[k],r=(p.x-x/10)**2+(p.z-z/10)**2;
      if(r<best){best=r;chosen=p;}
    }
    const near=mountainAt(x/10,z/10);
    if(near?.p.spur&&near.d<10+Math.hypot(w,d)/20)continue;
    // Leave the projecting shop awnings behind the widened outside lane.
    let setback=0;
    if(near&&near.d<near.width+Math.hypot(w,d)/20+1.2){
      const c=Math.cos(a/1000),s=Math.sin(a/1000);
      for(const u of [-w/20,w/20])for(const v of [-d/20,d/20]){
        const q=mountainAt(x/10+c*u+s*v,z/10-s*u+c*v);
        if(q)setback=Math.max(setback,q.width+1.2-q.d);
      }
    }
    const p=chosen,bin=segment*Math.floor(p.index/segment);
    if(!grid.has(bin))grid.set(bin,[]);
    const shift=setback*(near?.side??0);
    grid.get(bin).push({x:x/10-shift*p.dz,z:z/10+shift*p.dx,w:w/10,d:d/10,h:h/10,levels,a:a/1000,p,dist:Math.sqrt(best)});
  }
  return grid;
}
const at=(p,u,h=0,t=0)=>[p.x-p.dz*u+p.dx*t,p.h+h,p.z+p.dx*u+p.dz*t];
const colour=new T.Color(),dummy=new T.Object3D();
// Preserve the longitudinal texture phase across streamed chunks. The
// original road samples define the bank height even on stacked crossings.
function pavement(first,end){
  const sections=[];
  for(const side of [-1,1]){
    let a;
    for(let j=first;j<=end;j++){
      const p=line[j];
      if(side===-1&&Math.abs(p.s-gatbawi.join.s)<15){a=null;continue;}
      const nx=-side*p.dz,nz=side*p.dx;
      const b={x:p.x+nx*p.width,z:p.z+nz*p.width,nx,nz,u:p.s,h:.15,width:1.86,roadY:p.h};
      if(a)sections.push({a,b,side});
      a=b;
    }
  }
  return kerbMesh(sections,undefined,{flat:true});
}
function meshBuilder(){
  const positions=[],colours=[],uv=[],indices=[];
  function strip(a,b,l,r,yl,yr,hex,shade=1,next=shade){
    const i=positions.length/3;
    for(const p of [a,b])for(const [x,y] of [[l,yl],[r,yr]]){
      const u=typeof x==="function"?x(p):x;
      positions.push(...at(p,u,typeof y==="function"?y(p):y));
      colour.setHex(hex).multiplyScalar(p===a?shade:next);
      colours.push(colour.r,colour.g,colour.b);uv.push(u/pavingMeters.street,p.s/pavingMeters.street);
    }
    indices.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  function build(material){
    const g=new T.BufferGeometry();
    for(const [name,data,n] of [["position",positions,3],["color",colours,3],["uv",uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,n));
    g.setIndex(indices);g.computeVertexNormals();
    const m=new T.Mesh(g,material);m.receiveShadow=true;return m;
  }
  return {strip,build};
}
// One mipmapped canopy texture shared by all trees, generated on first visit.
function leaves(){
  if(!globalThis.document?.createElement)return new T.MeshLambertMaterial();
  const canvas=document.createElement("canvas");canvas.width=canvas.height=512;
  const ctx=canvas.getContext("2d");
  let seed=6824;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let i=0;i<530;i++){
    const x=rand()*512,y=rand()*512,base=88+rand()*108;
    for(let k=0;k<47;k++){
      const a=rand()*Math.PI*2,r=rand()*29,l=Math.min(255,base+k*1.48+rand()*33);
      const px=(x+Math.cos(a)*r+512)%512,py=(y+Math.sin(a)*r+512)%512;
      ctx.fillStyle="rgb("+l+","+l+","+l*.87+")";
      ctx.beginPath();ctx.ellipse(px,py,2+rand()*5,1.8+rand()*2.2,a,0,Math.PI*2);ctx.fill();
    }
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(1.7,1);
  const m=new T.MeshLambertMaterial({map:tex,alphaTest:.48,vertexColors:true});
  return m;
}
function crown(){
  const g=new T.IcosahedronGeometry(1,0),p=g.attributes.position,c=[];
  for(let i=0;i<p.count;i++){
    const k=.76+p.getY(i)*.42;c.push(k,k*1.08,k*.88);
  }
  g.setAttribute("color",new T.Float32BufferAttribute(c,3));return g;
}
function roadSign(text,assets){
  if(assets.signs.has(text))return assets.signs.get(text);
  const cv=document.createElement("canvas");cv.width=512;cv.height=176;
  const c=cv.getContext("2d");
  c.fillStyle="#076a50";c.fillRect(0,0,512,176);c.lineWidth=6;c.strokeStyle="white";
  c.strokeRect(6,6,500,164);c.fillStyle="white";c.textAlign="center";
  c.font="bold 56px sans-serif";c.fillText(text,256,84,464);
  if(!/삼거리|구간|입구|방면|터널/.test(text)){
    c.fillStyle="#293238";c.fillRect(0,0,512,176);
    c.fillStyle="white";c.font="bold 82px sans-serif";c.fillText(text,256,116,468);
  }else{c.font="bold 30px sans-serif";c.fillText("팔공산   Palgongsan",256,140,446);}
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const m=new T.MeshBasicMaterial({map,toneMapped:false});
  assets.signs.set(text,m);return m;
}
function groupFor(first,assets){
  buildings??=mapLots();
  const end=Math.min(first+segment,line.length-1);
  const group=new T.Group(),road=meshBuilder(),bank=meshBuilder();
  let seed=first+784;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const sets=[[],[],[],[]];
  let prop=null;
  function put(type,xyz,size,color,yaw=0,roll=0,pitch=0){
    sets[type].push([xyz,size,color,yaw,roll,pitch,prop]);
  }
  // Fill the wedge below the two diverging road beds. Keep it below
  // both drivable surfaces and out of the tyre and collision queries.
  const fork=gatbawi.join;
  if(first<=fork.index&&fork.index<end){
    put(0,[fork.x,fork.h-2.85,fork.z],[104,4,95],0x758548);
    put(0,[fork.x+151,fork.h-12,fork.z+5],[295,12,315],0x627b3e);
  }
  function rail(p,q,u,h,w,d,hex){
    const a=at(p,u,h),b=at(q,u,h),x=b[0]-a[0],z=b[2]-a[2],y=b[1]-a[1];
    put(0,a.map((v,i)=>(v+b[i])/2),[w,d,Math.hypot(x,y,z)+.008],hex,Math.atan2(x,z),0,-Math.atan2(y,Math.hypot(x,z)));
  }
  function sign(p,s,text){
    if(!globalThis.document?.createElement)return;
    const angle=Math.atan2(-p.dx*s,-p.dz*s);
    const u=s*(p.width+1.47);
    const m=new T.Mesh(new T.PlaneGeometry(2.96,1.02),roadSign(text,assets));
    m.position.set(...at(p,u,3.14,-s*.055));m.rotation.y=angle;
    group.add(m);put(0,at(p,u,3.14),[2.98,1.04,.085],0x53615b,angle);
    put(1,at(p,u,1.5),[.07,3,.07],0x858681);
  }
  // A single instanced kit per streamed sector, arranged on surveyed footprints.
  for(const lot of buildings.get(first)??[]){
    const {x,z,w,d,a,p,dist}=lot,s=Math.sin(a),c=Math.cos(a);
    const city=p.s>22800&&p.s<25280;
    const fallback=Math.min(18,Math.max(1,(lot.h?Math.round(lot.h/3.25):city?(w*d>220?5:2)+Math.floor(rand()*4):1+Math.floor(rand()*(w*d>135?3:1.8)))));
    const floors=lot.levels??fallback;
    // Preserve estimated heights. Storey count only sets window spacing.
    const h=lot.h||floors*3.25,storey=h/floors,base=p.h+.21;
    function block(u,y,v,W,H,D,col){
      put(0,[x+u*c+v*s,base+y,z-u*s+v*c],[W,H,D],col,a);
    }
    const wall=[0xb7aea2,0xd2c8b8,0x94685b,0xcccfd1,0x928679,0xe2dcd0][Math.floor(rand()*6)];
    block(0,h/2-1,0,w,h+2,d,wall);
    block(0,h,0,w+.42,.27,d+.42,city?0x676a70:0x575453);
    if(dist>81)continue;
    block(0,h+.59,0,w*.39,1.25,d*.31,0xb4ae9f);
    const u=(p.x-x)*c-(p.z-z)*s,v=(p.x-x)*s+(p.z-z)*c;
    for(const side of [0,1]){
      const W=side?d:w,D=side?w:d,dir=Math.sign(side?u:v)||1;
      const panel=(t,y,o,b,l,r,col)=>side?block(dir*(D/2+o),y,t,r,l,b,col):block(t,y,dir*(D/2+o),b,l,r,col);
      const shop=dist<48&&h>=3.2;
      for(let f=0;f<floors;f++){
        const y=(f+.5)*storey;
        panel(0,y,.035,W*.93,Math.min(storey*.89,f===0?2.84:city?2.32:1.68),.09,city?0x455e6c:0x3a454d);
        panel(0,y+.58,.092,W*.93,.35,.023,city?0x8296a2:0x67737c);
      }
      for(let j=-W*.46;j<=W*.46;j+=Math.max(2.19,W/10))panel(j,h/2,.112,.144,h,.135,wall);
      if(shop){
        const accent=[0x9c4032,0x305660,0x2a343a,0xf0d3a5,0x384d35][Math.floor(rand()*5)];
        panel(0,2.81,.27,W*.96,.83,.51,accent);
        panel(0,2.34,.54,W*.96,.1,.74,0xe9c894);
        if(dist<30&&W>5&&Math.abs(side?u:v)>Math.abs(side?v:u)){
          const name=city?["봉무 커피","팔공 메디컬","유람 스튜디오"]:p.s>25450?["불로 화원","다육 식물","공항 식당"]:["산채 정식","우리 순두부","산길 카페"];
          const label=new T.Mesh(new T.PlaneGeometry(Math.min(W*.8,4.5),.82),roadSign(name[Math.floor(rand()*3)],assets));
          const rot=a+(side?dir*Math.PI/2:dir<0?Math.PI:0);
          label.position.set(x+Math.sin(rot)*(D/2+.54),base+2.81,z+Math.cos(rot)*(D/2+.54));
          label.rotation.y=rot;group.add(label);
        }
      }
    }
  }
  const shade=p=>.81+.105*Math.sin(p.s*.28)+.076*Math.sin(p.s*.86);
  for(let i=first;i<end;i++){
    const p=line[i],q=line[i+1],yaw=Math.atan2(p.dx,p.dz);
    const bend=p.dx*q.dz-p.dz*q.dx;
    const tunnel=passTunnel(p.s),wide=p.width>6,city=p.s>21800;
    const built=city||p.s>16400&&p.s<17300||p.s>11320&&p.s<12350||p.s<1650||Math.abs(p.s-5149)<480;
    const a=tunnel?.21:built?.97:shade(p),b=tunnel?.21:built?.97:shade(q);
    if(tunnel){
      for(const s of [-1,1]){
        const span=p.width;
        bank.strip(p,q,0,s*.268,6.2,6.2,0x303434);
        for(const side of [0,1]){
          const u=side?span+.28:.268;
          bank.strip(p,q,s*u,s*u,0,3.88,0x868882,.44);
          for(let k=1;k<12;k++)bank.strip(p,q,s*(u+(side?-.013:.013)),s*(u+(side?-.013:.013)),k*.315,k*.315+.016,0x292e31);
          if(Math.floor(p.s/11)!==Math.floor(q.s/11))put(3,at(p,s*(side?span-.66:1.13),5.26),[.31,.123,1.27],0xfff8df,yaw);
        }
        for(let j=0;j<12;j++){
          const curve=k=>[s*(.268+span*.5*(1-Math.cos(k*Math.PI/12))),3.85+2.56*Math.sin(k*Math.PI/12)];
          const [l,h]=curve(j),[r,y]=curve(j+1);
          bank.strip(p,q,l,r,h,y,0x494b4a,.52);
        }
        if(line[i-1]?.s<=19776||q.s>=20282){
          put(0,at(p,s*(span+3),2.7),[5.35,8,.84],0x8c9296,yaw);
          put(0,at(p,s*span/2,7.49),[span+2,2.2,.84],0xb1b2ad,yaw);
        }
      }
    }
    for(const chain of [23200,24990]){
      if(p.s<=chain&&q.s>chain){
        for(const side of [-1,1]){
          put(0,at(p,0,8.2,side*6.5),[149,1.54,12.8],0x868e8d,yaw);
          put(0,at(p,0,9.4,side*12.87),[149,1.09,.27],0x9faeb3,yaw);
          put(0,at(p,side*20,3.7),[2.6,8.4,21],0x979487,yaw);
        }
      }
    }
    for(const cross of [5149,12138,16910,23240,24320,24650,27176]){
      if(p.s<=cross&&q.s>cross){
        for(const s of [-1,1]){
          const t=s*9;
          for(let j=-p.width+.65;j<p.width-.4;j+=.92)
            put(0,at(p,j,.032,t),[.47,.038,3.72],0xf4f0e3,yaw);
          put(1,at(p,s*(p.width+.57),3,t),[.112,6.1,.112],0x747876);
          put(0,at(p,s*(p.width/2+.2),5.9,t),[p.width+.83,.122,.113],0x555c64,yaw);
          put(0,at(p,s*2.5,5.49,t),[2.1,.54,.25],0x191f27,yaw);
          put(3,at(p,s*2.1,5.49,t-s*.14),[.285,.269,.08],0x35f591,yaw);
        }
      }
    }
    for(const [j,stop] of mountainStops.entries()){
      const direction=j===0?-1:1;
      if(stop.index===i)sign(p,direction,j===0?"↶  회차 구간":stop.name);
      if(j>0&&stop.index===i+1)sign(p,-1,stop.name);
    }
    for(const [edge,s] of [[i===0?p:null,-1]])if(edge){
      // Let the forest continue past the playable turnaround.
      put(0,at(edge,0,-2.5,s*60),[260,4.96,120],0x58743a,yaw);
      for(let n=0;n<40;n++){
        const x=(n%20-10)*4.4,t=13+Math.floor(n/20)*12,h=7+rand()*5;
        put(1,at(edge,x,h*.3,s*t),[.24,h*.72,.24],0x493824);
        put(2,at(edge,x,h*.82,s*t),[5,h*.67,5],0x668641,rand());
        put(2,at(edge,x,1,s*(t-4)),[4,2.2,3],0x6a8137,rand());
      }
      put(0,at(edge,0,.64),[2*edge.width,.37,.18],0xced3d1,yaw);
      for(let u=-8;u<=8;u+=2){
        put(0,at(edge,u,.32),[.14,.64,.14],0x797c77,yaw);
        put(0,at(edge,u,.64),[.66,.37,.195],0xeba431,yaw);
      }
    }
    road.strip(p,q,v=>-v.width,v=>v.width,0,0,0xffffff,a,b);
    const divided=passMedian(p.s);
    if(divided){
      bank.strip(p,q,-.47,.47,.112,.112,0x819358);
      if(Math.floor(p.s/19)!==Math.floor(q.s/19)){
        put(1,at(p,0,1.87),[.11,3.76,.11],0x47392d);
        put(2,at(p,0,4.18),[1.65,2.48,1.65],0x7aab56);
      }
    }else if(!tunnel)bank.strip(p,q,-.071,.071,.012,.012,0xffbf36,a,b);
    for(const s of [-1,1]){
      const off=u=>v=>s*(v.width+u);
      if(wide){
        const n=p.width>9.9?3:2;
        if(divided)bank.strip(p,q,s*.47,s*.59,.015,.015,0xffbe34,a,b);
        if(Math.floor((p.s+q.s)/14)%2===0)for(let k=1;k<n;k++)
          bank.strip(p,q,v=>s*v.width*k/n-.071,v=>s*v.width*k/n+.071,.016,.016,0xf5f3ed,a,b);
        if(city&&Math.floor(p.s/38)!==Math.floor(q.s/38)){
          const [lx,ly,lz]=at(p,s*(p.width+.74));
          prop=roadsideProp("lamp",lx,lz,ly,.1,8);
          put(1,at(p,s*(p.width+.74),4.12),[.118,8.32,.118],0x656a6c);
          put(0,at(p,s*p.width,8.36),[2.15,.129,.14],0x52565e,yaw);
          put(3,at(p,s*(p.width-.68),8.27),[.95,.067,.34],0xfffbdb,yaw);
          prop=null;
        }
      }
      // The survey runs *toward* town. The Gatbawi fork is on
      // its negative offset; remove the same verge as the kerb cut.
      if(s===-1&&Math.abs(p.s-gatbawi.join.s)<18)continue;
      bank.strip(p,q,off(-.58),off(-.46),.011,.011,0xf4bd42,a,b);
      const valley=s===1;
      if(tunnel)continue;
      const rise=v=>built?0:valley?-.28+.23*Math.sin(v.s*.007):.52+.29*Math.sin(v.s*.014);

      let last=.16;
      for(const [u,r,hex] of [[1.86,4,0x6d7944],[4,9,0x5c733a],[9,20,0x506938],[20,46,0x516f3d],[46,100,0x48633b],[100,230,0x526943]]){
        const y=v=>.16+(r-1.86)*rise(v)+(r>46&&(valley||built)?(r-46)*(built?.03:.6):0);
        if(s===-1&&Math.abs(p.s-gatbawi.join.s)<270&&r>9)break;
        bank.strip(p,q,off(u),off(r),last,y,hex);last=y;
      }
      const edge=p.width;
      if(p.width<4.2&&q.width<4.2&&valley&&Math.sin(p.s*.015)>.02){
        rail(p,q,4.6,.62,.106,.216,0x888f91);rail(p,q,4.6,.746,.129,.055,0xd2d6cf);
        rail(p,q,4.6,.51,.13,.047,0xb9bcbf);
        put(0,at(p,4.6,.41),[.105,.82,.099],0x7e8384,yaw);
        if(i%3===0)put(0,at(p,4.59,.88),[.13,.15,.073],0xffb32a,yaw);
      }
      if(s*bend<-.018&&i%4===0){
        const u=s*(edge+1.22);
        put(0,at(p,u,.84),[.079,1.68,.079],0x868983);
        put(0,at(p,u,1.64),[.75,.81,.047],0xfac338,yaw);
        for(const f of [-1,1])put(0,at(p,u,1.64+f*.14),[.171,.495,.067],0x181b20,yaw,f*s*.77);
      }
      if(Math.floor(p.s/41)!==Math.floor(q.s/41)&&s===-1){
        put(1,at(p,-edge-1.54,4.2),[.15,8.41,.15],0x989589);
        put(0,at(p,-edge-1.54,7.94),[1.52,.128,.126],0x4c5056,yaw);
        for(const k of [-.55,0,.55])put(1,at(p,-edge-1.54+k,8.14),[.093,.38,.093],0x3f464d);
      }
      if(s===-1){
        for(const u of [-.55,0,.55]){
          const sag=v=>.53*Math.sin(v.s*Math.PI/41)**2;
          const wire=at(p,-edge-1.54+u,8.28-sag(p)),other=at(q,-q.width-1.54+u,8.28-sag(q));
          const [dx,dy,dz]=other.map((v,i)=>v-wire[i]);
          put(0,wire.map((v,i)=>(v+other[i])/2),[.018,.018,Math.hypot(dx,dy,dz)+.015],0x25272b,Math.atan2(dx,dz),0,-Math.atan2(dy,Math.hypot(dx,dz)));
        }
      }
      const k0=Math.floor(p.s/5),k1=Math.floor(q.s/5);
      for(let k=k0;k<k1;k++){
        if(built&&k%3)continue;
        for(const u of [edge+1.27+rand()*.5,edge+4+rand()*3,edge+10+rand()*7,edge+20+rand()*24]){
          if(built&&u>=edge+3)continue;
          const close=u<edge+3,height=(close?6:8)+rand()*(close?4:9);
          const y=.13+Math.max(0,u-edge-1.86)*rise(p),x=s*u,t=rand()*3;
          const [tx,,tz]=at(p,x,y,t),check=mountainAt(tx,tz);
          if(check&&(check.p.spur||check.d<check.width+1))continue;
          const trunk=.064+height*.009;
          if(close)prop=roadsideProp("tree",tx,tz,p.h+y,trunk*.6,height*.55);
          if(close)for(const branch of [-1,1]){
            const angle=branch===s?.58:.29;
            put(1,at(p,x+branch*height*.16*Math.sin(angle),y+height*.49,t),[.087,height*.32,.087],0x493824,yaw,-branch*angle);
          }
          put(1,at(p,x,y+height*.32-.5,t),[trunk,height*.72+1,trunk],0x4e4034,yaw);
          const canopy=height*(close?.293:.35);
          for(let l=0;l<(close?5:3);l++){
            const dir=2*Math.PI*l/4+rand()*.52;
            const size=canopy*(.62+rand()*.48);
            const h=y+height*(l===0?.91:.66+rand()*.14);
            const color=[0x609544,0x538e49,0x9fb936,0x86ab38,0xafbf57,0x47855d][Math.floor(rand()*6)];
            const tall=size*(.87+rand()*.44),reach=Math.max(tall,size);
            const pos=at(p,x+Math.cos(dir)*canopy*.55,h,t+Math.sin(dir)*canopy*.56);
            // Check low lobes individually, including the opposite side of
            // hairpin turns. Leave high crowns and the random sequence alone.
            if(close||u<edge+8||check&&check.d<check.width+canopy*2.2){
              const road=mountainAt(pos[0],pos[2]);
              if(road&&road.d<road.width+reach+.1)pos[1]=Math.max(pos[1],road.h+4.2+reach);
            }
            put(2,pos,[size,tall,size*.91],color,dir,rand()*.35);
          }
          prop=null;
          if(u<edge+8)for(let j=0;j<3;j++){
            const pos=at(p,x+s*rand(),y+.27,t+j*.98);
            const road=close&&mountainAt(pos[0],pos[2]);
            const width=road?Math.max(0,Math.min(1.24,road.d-road.width-.1)):1.24;
            const high=.48+rand(),turn=rand();
            if(width>.2)put(2,pos,[width,high,width*.847],j===1?0x687e39:0x45592e,turn);
          }
        }
      }
    }
  }
  group.add(road.build(assets.surface),bank.build(assets.land),pavement(first,end));
  sets.forEach((set,type)=>{
    const m=new T.InstancedMesh(assets.shape[type],type===2?assets.foliage:type===3?assets.glow:assets.props,set.length);
    for(const [i,[pos,size,color,yaw,roll,pitch,owner]] of set.entries()){
      if(owner)bindProp(owner,m,i);
      dummy.position.set(...pos);dummy.rotation.set(pitch,yaw,roll,"YXZ");dummy.scale.set(...size);
      dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,colour.setHex(color));
    }
    m.receiveShadow=true;m.castShadow=true;group.add(m);
  });
  return group;
}
export function mountainScene(parent,refresh){
  let assets,index=-100,tier;
  let atFork=false;
  const live=new Map();
  const drop=(i,g)=>{parent.remove(g);for(const m of g.children)if(m.isInstancedMesh)m.dispose();else m.geometry.dispose();live.delete(i);};
  return (eye,quality)=>{
    const near=eye.z< -2540&&(mountainAt(eye.x,eye.z)??(eye.z> -3040&&Math.abs(eye.x-4084)<490?{p:line.at(-1)}:null));
    if(!near){if(live.size){for(const [i,g] of live)drop(i,g);index=-100;refresh?.();}return;}
    const hike=near.p.spur;
    const centre=hike?10000+Math.floor(near.p.index/hikeStride):Math.floor(near.p.index/segment);
    const junction=Math.hypot(eye.x-gatbawi.join.x,eye.z-gatbawi.join.z)<330;
    if(index===centre&&tier===quality&&atFork===junction)return;
    atFork=junction;
    index=centre;tier=quality;
    if(!assets)assets={signs:new Map(),surface:wetAsphalt(new T.MeshStandardMaterial({map:asphaltMap(),roughness:.95,vertexColors:true,side:T.DoubleSide})),land:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),
      foliage:leaves(),props:new T.MeshStandardMaterial({roughness:.94}),glow:new T.MeshBasicMaterial(),shape:[new T.BoxGeometry(),new T.CylinderGeometry(.69,1,1,7),crown(),new T.BoxGeometry(),new T.SphereGeometry(1,18,12),new T.IcosahedronGeometry(1,0)]};
    const radius=quality==="high"?3:2;
    const wanted=new Set();
    if(!hike||junction){
      const k=hike?Math.floor(gatbawi.join.index/segment):index;
      for(let j=Math.max(0,k-radius);j<=k+radius&&j*segment<line.length-1;j++)wanted.add(j);
    }
    if(hike||junction){
      const k=hike?index-10000:0;
      for(let j=Math.max(0,k-radius);j<=k+radius&&j*hikeStride<gatbawi.spur.length-1;j++)wanted.add(10000+j);
    }
    for(const [i,g] of live)if(!wanted.has(i))drop(i,g);
    for(const i of wanted){
      if(!live.has(i)){
        const g=i>=10000?hikingSector((i-10000)*hikeStride,assets,meshBuilder,roadSign):groupFor(i*segment,assets);
        parent.add(g);live.set(i,g);
      }
      for(const m of live.get(i).children)if(m.isInstancedMesh)m.castShadow=m.material!==assets.glow&&quality!=="low"&&Math.abs(i-index)<=1;
    }
    refresh?.();
  };
}
