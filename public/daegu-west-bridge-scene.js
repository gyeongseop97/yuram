import * as T from "three";
import {spans,gangchangSetback,gangchangSections,gangchangKerb,gangchangStep,gangchangRamp} from "./daegu-west-bridges.js";
import {gangchangWidth,gangchangLanes} from "./daegu-carriageways.js";
import {roads} from "./daegu-layout.js";
import {arrowParts,laneGeometry} from "./daegu-lanes.js";
import {gangchangPiers} from "./daegu-piers.js";
import {registerRail} from "./daegu-obstacles.js";
import {wetAsphalt,asphaltMap,pavingMeters} from "./daegu-paving-materials.js";
import {gangjeongWeir} from "./daegu-weir-scene.js";

// One static batch per independent span, built only when approaching.
// All rails, stripes, beams and columns follow the same metric stationing.
function build(root,deck){
  const {half,total}=deck,lane=gangchangWidth/gangchangLanes;
  const road=roads.find(r=>r.points===deck.points);
  const arrows=laneGeometry(road).arrows;
  const eastbound=deck.points[0].x<deck.points.at(-1).x;
  const turnStart=arrows.reduce((min,a)=>Math.min(min,a.d-8),total);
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
    // Eastbound, lanes four and five share a turn approach. The divider
    // between them remains broken, while the third lane has a solid edge.
    for(let j=1;j<gangchangLanes;j++){
      const solid=eastbound&&j===3&&sections[i].d>turnStart;
      if(solid||i%4<2)strip(j*lane-gangchangWidth/2,.15,.018,0xfaf9e9);
    }
    for(const side of [-1,1]){
      const ha=gangchangStep*gangchangRamp(sections[i-1].d,total);
      const hb=gangchangStep*gangchangRamp(sections[i].d,total);
      const kerb=side*gangchangKerb,rail=kerb+side*.15,out=side*half;
      const start=a(rail,0),end=b(rail,0);
      registerRail(start[0],start[2],start[1],end[0],end[2],end[1],.076,.91);
      quad(a(out,-.64),b(out,-.64),b(out,hb),a(out,ha),0x9aabaf);
      wall((half-.48)*side,-1.27,.65,0x3b686e);
      // Granite blocks above a narrow drain and the shallow apron below
      // the mesh fence. Lower both ends to the junction without a step.
      strip(kerb-side*.119,.238,.009,0x8d8b86);
      strip(kerb-side*.018,.036,.012,0x504e4d);
      quad(a(kerb,0),b(kerb,0),b(kerb,hb*.84),a(kerb,ha*.84),0x777273);
      const lip=kerb+side*.025,back=kerb+side*.32;
      quad(a(kerb,ha*.84),b(kerb,hb*.84),b(lip,hb),a(lip,ha),0xe7e4d8);
      quad(a(lip,ha),a(back,ha),b(back,hb),b(lip,hb),0xbcb9ac);
      quad(a(back,ha),a(out,ha),b(out,hb),b(back,hb),side>0?0xd5cfc2:0xa6ada6);
      // Rolled steel beams at the actual collision boundary on both
      // sides. The tall, separate outer fence is in gangchangFurniture.
      for(const y of [.43,.82]){
        wall(rail-side*.07,y-.066,.13,0x89939e);
        wall(rail+side*.07,y-.066,.13,0x939ba2);
        strip(rail,.14,y+.064,0xe2e6e7);
        strip(rail,.14,y-.066,0x566674);
      }
      const left=rail-.051,right=rail+.051;
      const pier=(x,y)=>a(x,y).map((v,k)=>v*.96+b(x,y)[k]*.04);
      quad(a(left,ha),a(left,.82),a(right,.82),a(right,ha),0x849098);
      quad(pier(left,ha),pier(left,.82),pier(right,.82),pier(right,ha),0x9da9ae);
      for(const x of [left,right])quad(a(x,ha),pier(x,ha),pier(x,.82),a(x,.82),0x62727c);
      strip(side*(gangchangWidth/2-.30),.15,.018,0xeac25b);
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
  // Bake the direction symbols into the same batch as the white stripes.
  // Follow the deck's grade rather than the floodplain beneath the bridge.
  color.setHex(0xfaf9e9);
  for(const mark of arrows)for(const part of arrowParts(mark.direction)){
    const base=pos.length/3;
    for(let i=0;i<part.length;i+=2){
      // Leave daylight between the right-turn head and the yellow edge.
      const u=part[i]*mark.size*.86,v=part[i+1]*mark.size;
      pos.push(mark.x+mark.dx*v-mark.dz*u,deck.level(mark.d+v*mark.sign)+.025,
        mark.z+mark.dz*v+mark.dx*u);
      rgb.push(color.r,color.g,color.b);
      if(i>=4)idx.push(base,base+i/2-1,base+i/2);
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
    wetAsphalt(new T.MeshStandardMaterial({...options,roughness:.94,map:typeof document==="undefined"?null:asphaltMap()}))]);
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
