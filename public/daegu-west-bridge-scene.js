import * as T from "three";
import {spans,gangchangSetback,gangchangSections} from "./daegu-west-bridges.js";
import {gangchangWidth,gangchangLanes} from "./daegu-carriageways.js";
import {gangchangPiers} from "./daegu-piers.js";
import {registerRail} from "./daegu-obstacles.js";
import {asphaltMap,pavingMeters} from "./daegu-paving-materials.js";
import {gangjeongWeir} from "./daegu-weir-scene.js";

// One static batch per independent span, built only when approaching.
// All rails, stripes, beams and columns follow the same metric stationing.
function build(root,deck){
  const {half,total}=deck,lane=gangchangWidth/gangchangLanes;
  const pos=[],rgb=[],idx=[],asphalt=[],color=new T.Color();
  function pt(d,x,h,span=deck){
    const run=span.runs.find(r=>d<=r.start+r.len)??span.runs.at(-1);
    const {a,dx,dz,start}=run;
    return [a.x+(d-start)*dx-x*dz,span.level(d)+h,a.z+(d-start)*dz+x*dx];
  }
  function quad(a,b,c,d,tint){
    const n=pos.length/3;
    pos.push(...a,...b,...c,...d);color.setHex(tint);
    for(let i=0;i<4;i++)rgb.push(color.r,color.g,color.b);
    (tint===0x62686e?asphalt:idx).push(n,n+1,n+2,n,n+2,n+3);
  }
  const sections=gangchangSections(deck,3);
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1].at,b=sections[i].at;
    const junction=sections[i-1].d<gangchangSetback||sections[i].d>total-gangchangSetback;
    const strip=(x,w,y,c)=>quad(a(x-w/2,y),a(x+w/2,y),b(x+w/2,y),b(x-w/2,y),c);
    const wall=(x,y,h,c)=>quad(a(x,y),b(x,y),b(x,y+h),a(x,y+h),c);
    strip(0,half*2,0,0x62686e);
    strip(0,half*2,-.64,0x5d747d);
    // Leave all crossing and turning paths at grade, including the strip
    // between opposing carriageways. Don't paint stripes across a junction.
    if(junction)continue;
    if(i%4<2)for(let j=1;j<gangchangLanes;j++)strip(j*lane-gangchangWidth/2,.135,.018,0xfaf9e9);
    for(const side of [-1,1]){
      const edge=side*(half-.12);
      const start=a(edge,0),end=b(edge,0);
      registerRail(start[0],start[2],start[1],end[0],end[2],end[1],.085,.90);
      wall(half*side,-.64,.68,0x9aabaf);
      wall((half-.48)*side,-1.27,.65,0x3b686e);
      strip(edge,.25,.06,0xc8c8bc);
      wall(edge,.79,.11,0x465866);
      wall(edge,.44,.065,0x506571);
      strip(edge,.117,.90,0x829596);
      quad(a(edge,.05),a(edge,.90),a(edge+.085,.90),a(edge+.085,.05),0x526670);
      strip(side*(half-.79),1.47,.067,0xbebbb0);
      strip(side*(gangchangWidth/2-.13),.14,.018,side===1?0xf7f3e1:0xeac25b);
    }
  }
  if(deck.points[0].x>deck.points.at(-1).x){
    // Carriageways diverge around the two abutments. Join corresponding
    // stations of the opposing alignments so the median follows both.
    const other=spans.find(s=>!s.path&&s!==deck);
    const count=Math.ceil(total/3);
    const median=(t,q,h)=>{
      const a=pt(t*total,.25-half,h);
      const b=pt((1-t)*other.total,.25-other.half,h,other);
      return a.map((v,i)=>v+(b[i]-v)*q);
    };
    for(let i=0;i<count;i++){
      const a=i/count,b=(i+1)/count;
      if(Math.min(a,1-b)*Math.min(total,other.total)<gangchangSetback)continue;
      for(const [u,v,y,c] of [[0,1,-.08,0x8a928f],[0,1,-.62,0x596865],[.11,.89,.06,0x6e8457]]){
        quad(median(a,u,y),median(a,v,y),median(b,v,y),median(b,u,y),c);
      }
    }
  }
  for(const {d,legs} of gangchangPiers(deck)){
    for(const {u:x} of legs){
      const w=.88;
      const a=pt(d-w,x-w,-.63),b=pt(d-w,x+w,-.63),c=pt(d+w,x+w,-.63),e=pt(d+w,x-w,-.63);
      for(const [u,v] of [[a,b],[b,c],[c,e],[e,a]])quad(u,v,[v[0],-40,v[2]],[u[0],-40,u[2]],0x99a39d);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  const uv=new Float32Array(pos.length/3*2);
  for(let i=0;i<pos.length;i+=3){
    uv[2*i/3]=(pos[i]+11160)/pavingMeters.street;
    uv[2*i/3+1]=(1680-pos[i+2])/pavingMeters.street;
  }
  g.setAttribute("uv",new T.BufferAttribute(uv,2));
  g.setIndex(idx.concat(asphalt));g.computeVertexNormals();g.computeBoundingSphere();
  g.addGroup(0,idx.length,0);g.addGroup(idx.length,asphalt.length,1);
  const options={side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1};
  const m=new T.Mesh(g,[new T.MeshLambertMaterial({...options,vertexColors:true}),
    new T.MeshStandardMaterial({...options,roughness:.94,map:typeof document==="undefined"?null:asphaltMap()})]);
  m.matrixAutoUpdate=false;m.receiveShadow=true;
  root.add(m);return m;
}

export function westBridges(root){
  const list=spans.map(deck=>({deck,mid:deck.points[Math.floor(deck.points.length/2)]}));
  return (eye,seconds=0,night=0,quality)=>{
    for(const s of list){
      const visible=(s.mid.x-eye.x)**2+(s.mid.z-eye.z)**2<1350**2;
      if(visible&&!s.mesh){
        if(s.deck.path){
          const {group,tick}=gangjeongWeir(root,s.deck);
          s.mesh=group;s.tick=tick;
        }else s.mesh=build(root,s.deck);
      }
      if(s.mesh)s.mesh.visible=visible;
      if(visible&&s.tick)s.tick(eye,seconds,night,quality);
    }
  };
}
