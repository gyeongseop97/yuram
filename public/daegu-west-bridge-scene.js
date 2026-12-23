import * as T from "three";
import {spans} from "./daegu-west-bridges.js";
import {gangchangPiers} from "./daegu-piers.js";
import {gangjeongWeir} from "./daegu-weir-scene.js";

// One static batch per independent span, built only when approaching.
// All rails, stripes, beams and columns follow the same metric stationing.
function build(root,deck){
  const {half,total,runs,level}=deck;
  const pos=[],rgb=[],idx=[],color=new T.Color();
  function pt(d,x,h,span=deck){
    const run=span.runs.find(r=>d<=r.start+r.len)??span.runs.at(-1);
    const {a,dx,dz,start}=run;
    return [a.x+(d-start)*dx-x*dz,span.level(d)+h,a.z+(d-start)*dz+x*dx];
  }
  function quad(a,b,c,d,tint){
    const n=pos.length/3;
    pos.push(...a,...b,...c,...d);color.setHex(tint);
    for(let i=0;i<4;i++)rgb.push(color.r,color.g,color.b);
    idx.push(n,n+1,n+2,n,n+2,n+3);
  }
  // Interpolate side normals at joints on Gangchang Bridge.
  const sections=[];
  for(let i=0;i<runs.length;i++){
    const r=runs[i],prev=runs[i-1]??r,next=runs[i+1]??r;
    const n=Math.ceil(r.len/3);
    for(let j=0;j<=n;j++){
      if(j===0&&i>0)continue;
      const d=r.start+r.len*j/n,y=level(d);
      const l=j===0?prev:r,b=j===n?next:r,t=1+l.dx*b.dx+l.dz*b.dz;
      const nx=-(l.dz+b.dz)/t,nz=(l.dx+b.dx)/t;
      const px=r.a.x+r.dx*r.len*j/n,pz=r.a.z+r.dz*r.len*j/n;
      sections.push((x,h)=>[px+nx*x,y+h,pz+nz*x]);
    }
  }
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i];
    const strip=(x,w,y,c)=>quad(a(x-w/2,y),a(x+w/2,y),b(x+w/2,y),b(x-w/2,y),c);
    const wall=(x,y,h,c)=>quad(a(x,y),b(x,y),b(x,y+h),a(x,y+h),c);
    strip(0,half*2,0,0x62686e);
    strip(0,half*2,-.64,0x5d747d);
    if(i%4<2)for(const x of [-3.2,0,3.2])strip(x,.135,.018,0xfaf9e9);
    for(const side of [-1,1]){
      const edge=side*(half-.12);
      wall(half*side,-.64,.68,0x9aabaf);
      wall((half-.48)*side,-1.27,.65,0x3b686e);
      strip(edge,.25,.06,0xc8c8bc);
      wall(edge,.79,.11,0x465866);
      wall(edge,.44,.065,0x506571);
      strip(edge,.117,.90,0x829596);
      quad(a(edge,.05),a(edge,.90),a(edge+.085,.90),a(edge+.085,.05),0x526670);
      strip(side*(half-.79),1.47,.067,0xbebbb0);
      strip(side*6.27,.14,.018,side===1?0xf7f3e1:0xeac25b);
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
  g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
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
