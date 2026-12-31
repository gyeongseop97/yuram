import * as T from "three";
import {roads} from "./daegu-layout.js";
import {lanePlan,rampColor} from "./daegu-lanes.js";
import {deckSections,roadHeight} from "./daegu-overpass.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {registerRail,registerTrunk} from "./daegu-obstacles.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {bore,westernTunnels} from "./daegu-underpass.js";
import {buildDasaEdges} from "./daegu-dasa-approach.js";

const concrete=0xb9bcb6,rail=0xc7dadb,steel=0x61777e,white=0xf0eee1;
const colors=new Map();
function rgb(hex){
  if(!colors.has(hex))colors.set(hex,new T.Color(hex));
  return colors.get(hex);
}
const corner=(p,x,y)=>[p.x+x*p.nx,p.y+y,p.z+x*p.nz];
const lerp=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);

// Static ribbons share a single vertex-colour material per tile. No scene
// nodes for individual rail posts, dashed lines, girders or screen panels.
function batch(){
  const pos=[],col=[],indices=[];
  function quad(a,b,c,d,tint){
    const n=pos.length/3,{r,g,b:blue}=rgb(tint);
    pos.push(...a,...b,...c,...d);
    for(let i=0;i<4;i++)col.push(r,g,blue);
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  function ribbon(a,b,x,y,u,v,c,t0=0,t1=1){
    const p=corner(a,x,y),q=corner(b,x,y),r=corner(a,u,v),s=corner(b,u,v);
    if(t0===0&&t1===1)quad(p,r,s,q,c);
    else quad(lerp(p,q,t0),lerp(r,s,t0),lerp(r,s,t1),lerp(p,q,t1),c);
  }
  function pier(x,z,y,r,w,d,h,color){
    const p=(a,b,c)=>[x+a*r.ux+b*r.uz,y+c,z+a*r.uz-b*r.ux];
    const pts=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([a,b])=>[p(a,b,0),p(a,b,h)]);
    pts.forEach(([a,b],i)=>{const [d,c]=pts[(i+1)%4];quad(a,d,c,b,color);});
    quad(...pts.map(pair=>pair[0]),color);quad(...pts.map(pair=>pair[1]),color);
  }
  function finish(material){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("color",new T.Float32BufferAttribute(col,3));
    g.setIndex(indices);g.computeVertexNormals();
    const mesh=new T.Mesh(g,material);
    mesh.name="daegu-road-decks";mesh.castShadow=mesh.receiveShadow=true;
    mesh.matrixAutoUpdate=false;
    return mesh;
  }
  return {ribbon,quad,pier,finish};
}

const arch=id=>id===14557||id===14559;
function guard(a,b,v,r,h){
  const p=corner(a,v,0),q=corner(b,v,0);
  registerRail(p[0],p[2],p[1],q[0],q[2],q[1],r,h);
}
function roadSection(mesh,s,clearance){
  const {a,b,id,style,half,road}=s;
  if(arch(id))return; // The modelled arch includes its own pavement.
  const {ribbon,quad}=mesh;
  const rise=((a.y-a.g)+(b.y-b.g))*.5,link=style==="link";
  if(rise<.035)return;
  const w=half+(link?.56:style==="ring"?1.02:.48);
  const plan=lanePlan(road);
  const strip=(x,y,u,v,c,t0,t1)=>ribbon(a,b,x,y,u,v,c,t0,t1);
  strip(-w,0,w,0,0x525961);
  strip(w,-.77,-w,-.77,0x85929a);
  for(let lane=1;lane<plan.count;lane++){
    const x=lane*plan.laneWidth-half;
    // Dash length and phase follow travelled metres, even on bends.
    for(let d=Math.floor(a.d/8)*8;d<b.d;d+=8){
      const t0=Math.max(0,(d-a.d)/s.len),t1=Math.min(1,(d+3.65-a.d)/s.len);
      if(t0<t1)strip(x-.075,.021,x+.075,.021,white,t0,t1);
    }
  }
  if(link)strip(-.21,.017,.21,.017,rampColor(road)??0xe7749b);
  for(const sign of [-1,1]){
    const edge=sign*w,line=sign*(half-.14);
    strip(line-.076,.023,line+.076,.023,sign<0?0xffc447:white);
    strip(edge,-.77,edge,0,0xa0b5bb);
    strip(edge+sign*.018,-.61,edge+sign*.018,-.41,style==="screen"?0x469ead:0x60839b);
    // Leave room to turn where a slip road meets the carriageway.
    if(rise<.35)continue;
    const x=(a.x+b.x+(a.nx+b.nx)*edge)*.5,z=(a.z+b.z+(a.nz+b.nz)*edge)*.5;
    const clear=(u,v,y)=>clearance.isClear(u,v,.46,{
      ignore:r=>r===road||Math.abs(roadHeight(u,v,null,r)-y)>2.6
    });
    if(!clear(x,z,(a.y+b.y)/2)||!clear(a.x+a.nx*edge,a.z+a.nz*edge,a.y)||
       !clear(b.x+b.nx*edge,b.z+b.nz*edge,b.y))continue;
    const inside=edge-sign*.32;
    const top=link?.59:.91;
    strip(inside,0,inside,top,concrete);strip(inside,top,edge,top,0xdadbd2);
    strip(edge,top,edge,0,0xb7c4c2);
    const wall=style==="screen"&&rise>1.8;
    const peak=wall?3.44:link?1.26:1.12;
    guard(a,b,(edge+inside)*.5,.16,peak);
    if(wall){
      strip(edge,top,edge,1.83,0x7c9b91);
      strip(edge,1.83,edge,2.47,0xd5d9ca);
      strip(edge,2.47,edge,peak,0x96b7ac);
    }else if(id===14561&&sign===1&&a.z>1690&&a.z<2070){
      // The western sound screen bends inward at its crown.
      const profile=[[0,.91],[0,2.35],[-.11,3.48],[-.47,4.51],[-1,5.3]];
      for(let i=1;i<profile.length;i++){
        const [p,h]=profile[i-1],[q,k]=profile[i];
        strip(edge+p,h,edge+q,k,i===1?0x9fa7a4:0x97baca);
        strip(edge+p+.04,h,edge+p+.04,h+.059,steel);
        const pieces=Math.ceil(s.len/3);
        for(let j=0;j<pieces;j++)strip(edge+p+.073,h,edge+q+.073,k,
          0x515970,j/pieces,Math.min(1,j/pieces+.13/s.len));
      }
    }else if(link)strip(edge,.83,edge,.92,0x518476);
    strip(edge,peak-.12,edge,peak,rail);
    strip(edge,top,edge,peak,steel,0,Math.min(1,.12/s.len));
    if(style==="screen"&&rise<6.6){
      const toe=sign*Math.min(8,rise*1.1);
      const outer=edge+toe;
      if(clearance.isClear(x+(a.nx+b.nx)*toe*.25,z+(a.nz+b.nz)*toe*.25,Math.abs(toe)*.5,{ignore:r=>r===road})){
        quad(corner(a,edge,-.64),corner(a,outer,a.g-a.y-.5),corner(b,outer,b.g-b.y-.5),corner(b,edge,-.64),0x84975a);
      }
    }
  }
}

export function supportSites(sections,clearance){
  const sites=[];
  let last=-Infinity;
  for(const s of sections){
    const {a,style,id,road,half}=s;
    if(s.first)last=-Infinity;
    if(arch(id)||a.y-a.g<2.7||a.d-last<28)continue;
    if(style==="ring"&&road.bridge&&road.points[0].z>2500)continue; // ringPiers
    const r=style==="link"?.66:1.08;
    if(!clearance.isClear(a.x,a.z,Math.SQRT2*r+.5,{accept:()=>true,ignore:other=>other===road}))continue;
    // The wider cap can catch a vehicle beside an otherwise clear column.
    // Cover the full rectangle in overlapping discs, below the deck only.
    const cap=half*.93,n=Math.ceil(cap*2),radius=Math.hypot((r+.32)*.5,cap/n)+.15;
    let open=true;
    for(let i=0;i<n&&open;i++)for(const v of [-r-.32,0,r+.32]){
      const u=cap*((2*i+1)/n-1),x=a.x-u*s.uz+v*s.ux,z=a.z+u*s.ux+v*s.uz;
      if(!clearance.isClear(x,z,radius,{ignore:q=>{
        if(q===road)return true;
        const gap=a.y-1.52-roadHeight(x,z,null,q);
        return gap>=4.2||gap<=-.79;
      }})){open=false;break;}
    }
    if(!open)continue;
    sites.push({s,r,cap});last=a.d;
  }
  return sites;
}

// One continuous box culvert underneath the two decks. Use the tunnel
// survey points and the same grade as the tyres, including at the portals.
function passage({ribbon,quad},nodes,width){
  const half=width/2+.78,top=4.56,outer=half+.46;
  const tangent=(a,b)=>Math.atan2(b.z-a.z,b.x-a.x);
  const path=nodes.map((p,i)=>{
    const a=i?tangent(nodes[i-1],p):tangent(p,nodes[i+1]);
    const b=i===nodes.length-1?a:tangent(p,nodes[i+1]);
    const yaw=(a+b)/2,scale=1/Math.cos((b-a)/2);
    return {...p,nx:-Math.sin(yaw)*scale,nz:Math.cos(yaw)*scale,y:surfaceAt(p.x,p.z)};
  });
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    const strip=(...args)=>ribbon(a,b,...args);
    strip(-outer,top+.43,outer,top+.43,concrete);
    strip(-half,top,half,top,0x687078);
    const count=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/4.8);
    for(const side of [-1,1]){
      const w=side*half,edge=side*outer;
      guard(a,b,(w+edge)*.5,.23,top);
      const lip=side*(half-.41);
      strip(lip,-.18,lip,.17,0x5f6669);
      strip(lip,.17,w,.17,0xb2b3ac);
      strip(edge,-.65,edge,top+.43,0x929892);
      strip(w,-.25,w,.57,0x5d6669);
      strip(w,.57,w,.7,0xf5b136);
      strip(w,.7,w,1.1,0x87969b);
      strip(w,1.1,w,top,0xc6d0cd);
      strip(w,top-.38,w-side*.38,top,0x93a1a2);
      for(let j=0;j<count;j++){
        const t=j/count;
        strip(w-side*.012,.12,w-side*.012,top-.38,0x6e7979,t,t+.018/count);
        strip(w-side*.72,top-.04,w-side*.94,top-.04,0xfff7da,t,t+.61/count);
        strip(w-side*.026,.83,w-side*.026,.99,0xffedb6,t,t+.08/count);
      }
    }
  }
  for(const p of [path[0],path.at(-1)]){
    function cap(u,v,y,h,c){
      quad(corner(p,u,y),corner(p,u,h),corner(p,v,h),corner(p,v,y),c);
    }
    cap(-outer,outer,top,top+.43,0xd6d7cf);
    for(const side of [-1,1]){
      const u=side*half,v=side*outer;
      cap(u,v,1.8,top,concrete);
      cap(u,v,-.32,0,0x687078);
      for(let j=0;j<6;j++)cap(u,v,.3*j,.3*(j+1),j%2?0x434340:0xffbe3d);
    }
  }
}

export function createOverpasses(parent){
  let tiles,material,clearance;
  function prepare(){
    const sections=deckSections(),byCell=new Map(),size=160;
    clearance=createDaeguRoadClearance(roads);
    const tile=p=>{
      const u=Math.floor(p.x/size),v=Math.floor(p.z/size),key=u*4096+v;
      if(!byCell.has(key))byCell.set(key,{x:(u+.5)*size,z:(v+.5)*size,roads:[],posts:[]});
      return byCell.get(key);
    };
    for(const s of sections)tile(s.a).roads.push(s);
    tile({x:-11368,z:1814}).dasa=true;
    for(const r of [{points:bore,width:6},...westernTunnels]){
      const owner=tile(r.points[0]);
      (owner.tunnels??=[]).push(r);
    }
    for(const p of supportSites(sections,clearance))tile(p.s.a).posts.push(p);
    tiles=[...byCell.values()];
    material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  }
  function buildTile(t){
    const mesh=batch();
    if(t.dasa)buildDasaEdges(mesh,roads);
    for(const r of t.tunnels??[])passage(mesh,r.points,r.width);
    for(const s of t.roads)roadSection(mesh,s,clearance);
    for(const {s,r,cap} of t.posts){
      const {a}=s;
      registerTrunk(a.x,a.z,a.g-1.4,r*1.12,a.y-a.g+.1);
      mesh.pier(a.x,a.z,a.g-1.4,s,r,r,a.y-a.g+.1,0xb0b3ac);
      mesh.pier(a.x,a.z,a.y-1.52,s,r+.32,cap,.79,concrete);
    }
    t.mesh=mesh.finish(material);
    parent.add(t.mesh);
  }
  return (camera,quality)=>{
    if(!tiles)prepare();
    const {x,z}=camera.position,range=quality==="low"?440:quality==="high"?900:640;
    for(const t of tiles){
      const d=(x-t.x)**2+(z-t.z)**2;
      if(d<range*range&&!t.mesh)buildTile(t);
      if(!t.mesh)continue;
      t.mesh.visible=d<range*range;
      if(d>(range+450)**2){
        parent.remove(t.mesh);t.mesh.geometry.dispose();t.mesh=null;
      }
    }
  };
}
