// Road levels in Daegu's local, metre-based coordinate system. Renderers,
// traffic and tyre contact all sample the same cross sections. The node
// sequences refer to the ordered OSM polylines in the shipped city extract.
import {roads} from "./daegu-layout.js";
import {lanePlan} from "./daegu-lanes.js";
import {surfaceAt,groundAt} from "./daegu-art-grid.js";

const sections=[],hidden=new Set(),elevated=new Set(),cells=new Map();
const bin=x=>Math.floor(x/32),key=(u,v)=>u*4096+v;
const mix=(a,b,t)=>a+(b-a)*t;
const ground=p=>surfaceAt(p.x,p.z);
function ease(t){
  // Constant grade between the short vertical curves at either end.
  return t<.16?t*t/.2688:t>.84?1-(1-t)**2/.2688:(t-.08)/.84;
}

function index(s){
  const {a,b,half}=s,w=half+1;
  for(let i=bin(Math.min(a.x,b.x)-w);i<=bin(Math.max(a.x,b.x)+w);i++){
    for(let j=bin(Math.min(a.z,b.z)-w);j<=bin(Math.max(a.z,b.z)+w);j++){
      const k=key(i,j);
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(s);
    }
  }
  elevated.add(s.road);
  sections.push(s);
}

export function deckSections(){
  if(!sections.length)build();
  return sections;
}
export function overhead(road){
  if(!sections.length)build();
  return hidden.has(road);
}

export function deckAbove(x,z,pad=0){
  if(!sections.length)build();
  const nearby=cells.get(key(bin(x),bin(z)));
  if(!nearby)return false;
  for(const {a,b,ux,uz,len,half} of nearby){
    const u=x-a.x,v=z-a.z,t=Math.max(0,Math.min(len,u*ux+v*uz));
    if((u-t*ux)**2+(v-t*uz)**2<(half+pad)**2&&
      Math.max(a.y-a.g,b.y-b.g)>1)return true;
  }
  return false;
}

export function underDeck({road,a,b}){
  if(overhead(road))return true;
  if(!elevated.has(road))return false;
  // The source links can be over 100 m long. Leave their paving in
  // place at a merge until the full segment clears the ground.
  return roadHeight(a.x,a.z,null,road)>ground(a)+1.6&&roadHeight(b.x,b.z,null,road)>ground(b)+1.6;
}

export function roadHeight(x,z,hintY,road){
  if(!sections.length)build();
  const nearby=cells.get(key(bin(x),bin(z)));
  const lower=road===roads[13832]||road===roads[14715];
  const h=lower?groundAt(x,z):surfaceAt(x,z,road?.deck?undefined:hintY);
  if(!nearby||(!road&&!Number.isFinite(hintY)))return h;
  let best=Infinity,y=h;
  for(const s of nearby){
    if(road&&road!==s.road)continue;
    const {a,b,ux,uz,len,half}=s,dx=x-a.x,dz=z-a.z;
    const along=dx*ux+dz*uz,across=Math.abs(dx*uz-dz*ux);
    if(across>half+.42||along< -1||along>len+1)continue;
    const end=Math.max(0,-along,along-len);
    const level=mix(a.y,b.y,Math.max(0,Math.min(1,along/len)));
    const delta=road?0:Math.abs(level-hintY);
    if(delta>1.05)continue;
    const score=across+end*6+delta*.4;
    if(score<best){best=score;y=level;}
  }
  return y;
}

// Pins are [chainage, level]. A null level is a flush transition to
// terrain. Split exactly at pins, road boundaries and intermediate bends.
function alignment(ids){
  const points=[],start={},end={};
  let d=0;
  // Keep both Seongseo approaches continuous through their lane changes.
  // Each sample still uses the width and elevation of its own section.
  for(const id of ids.flatMap(i=>roads[i].laneSections??[i])){
    const road=roads[id];
    start[id]=d;
    for(const p of road.points){
      if(points.length){
        const prev=points.at(-1),dist=Math.hypot(p.x-prev.x,p.z-prev.z);
        if(dist<.01)continue;
        d+=dist;
      }
      points.push({x:p.x,z:p.z,d,id});
    }
    end[id]=d;
  }
  function at(s){
    let i=1;
    while(i<points.length-1&&points[i].d<s)i++;
    const a=points[i-1],b=points[i],t=(s-a.d)/(b.d-a.d);
    return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),d:s,id:b.id};
  }
  return {points,start,end,at,d};
}
function lay(route,pins,style){
  const {points,start,end,at}=route;
  const lo=pins[0][0],hi=pins.at(-1)[0];
  const cuts=[...new Set([...points.map(p=>p.d).filter(d=>lo<d&&d<hi),...pins.map(p=>p[0])])].sort((a,b)=>a-b);
  const samples=[];
  let k=1;
  for(let j=1;j<cuts.length;j++){
    const l=cuts[j-1],r=cuts[j],n=Math.ceil((r-l)/5);
    if(r-l<.001)continue;
    while(k<pins.length-1&&pins[k][0]<r)k++;
    const [s,y0]=pins[k-1],[t,y1]=pins[k];
    for(let i=samples.length?1:0;i<=n;i++){
      const p=at(i===n?r:mix(l,r,i/n));
      p.g=ground(p);
      const u=(p.d-s)/(t-s);
      // On long ramps follow a chord, not the DEM of the valley below.
      const low=t-s>250;
      const left=y0??(low?mix(p.g,ground(at(s)),Math.min(1,u*6)):p.g);
      const right=y1??(low?mix(p.g,ground(at(t)),Math.min(1,(1-u)*6)):p.g);
      p.y=Math.max(p.g,mix(left,right,ease(u)));
      samples.push(p);
    }
  }
  const touchesGround=new Set();
  for(const p of samples)if(p.y-p.g<1.6)touchesGround.add(p.id);
  let last;
  for(let j=1;j<samples.length;j++){
    const a=samples[j-1],b=samples[j],id=b.id,road=roads[id],len=b.d-a.d;
    const ux=(b.x-a.x)/len,uz=(b.z-a.z)/len;
    const half=(lanePlan(road)?.width??road.width)/2;
    if(last){
      const f=1/Math.max(.5,1+last.ux*ux+last.uz*uz);
      a.nx=-(last.uz+uz)*f;a.nz=(last.ux+ux)*f;
    }else{a.nx=-uz;a.nz=ux;}
    b.nx=-uz;b.nz=ux;
    if(!touchesGround.has(id)&&(start[id]>lo||start[id]===lo&&pins[0][1]!=null)&&
      (end[id]<hi||end[id]===hi&&pins.at(-1)[1]!=null))hidden.add(road);
    last={a,b,id,road,ux,uz,len,half,style,first:j===1,final:j===samples.length-1};
    index(last);
  }
}

function build(){
  function fly(before,deck,after,y,entry=165,exit=165,style="bridge"){
    const route=alignment([before,...deck,after]);
    const left=route.start[deck[0]],right=route.end[deck.at(-1)];
    lay(route,[[Math.max(0,left-entry),null],[left,y],[right,y],[Math.min(route.d,right+exit),null]],style);
  }
  // Seongseo IC. The motorway and the parallel urban expressway are
  // separate carriageways. Dalgu-beol-daero continues beneath both.
  fly(13604,[13598],13599,-7.35,190,185,"screen");
  fly(13665,[13596],14284,-7.35,185,190,"screen");
  fly(14289,[13653],13650,-7.35,190,185,"screen");
  fly(13680,[13652],13651,-7.35,185,110,"screen");
  // The upper roads span the two missing portals at Yongsan. Grade
  // separations are fitted to the terrain, not surveyed elevations.
  fly(14285,[14288],14289,10.85,173,175,"screen");
  fly(13651,[14287],14286,10.85,173,175,"screen");
  for(const id of [13604,14284]){
    const r=alignment([id]);
    const p=r.points.findIndex((q,i)=>i&&((q.z>1121)!==(r.points[i-1].z>1121)));
    const a=r.points[p-1],b=r.points[p],d=mix(a.d,b.d,(1121-a.z)/(b.z-a.z));
    lay(r,[[d-186,null],[d-29,10.85],[d+29,10.85],[d+186,null]],"screen");
  }
  for(const [id,reverse] of [[14224,false],[14738,false],[14721,true],[14722,false]]){
    const r=alignment([id]),run=Math.min(r.d,158);
    lay(r,reverse?[[r.d-run,null],[r.d-18,10.85],[r.d,10.85]]:
      [[0,10.85],[24,10.85],[run,null]],"bridge");
  }
  for(const [id,main,reverse] of [[14723,14224,false],[14724,14738,true]]){
    const r=alignment([id]),p=r.at(reverse?r.d:0),h=roadHeight(p.x,p.z,null,roads[main]);
    lay(r,reverse?[[0,null],[r.d,h]]:[[0,h],[r.d,null]],"link");
  }
  fly(13657,[13659],13662,-7.35,185,125,"link");
  fly(13644,[13658],13655,-10.35,155,172,"link");
  const east=alignment([13649,13660,13648,13664,13663]);
  const south=alignment([13656]);
  const fork=south.points.reduce((best,p)=>Math.hypot(p.x+6520,p.z-2540)<Math.hypot(best.x+6520,best.z-2540)?p:best);
  lay(east,[[east.start[13660]-175,null],[east.start[13660],-10.35],[east.end[13660],-10.35],
    [east.start[13664],-8.8],[east.end[13664],-8.8],[east.d,-11.5]],"link");
  lay(south,[[fork.d-165,null],[fork.d,-11.5],[fork.d+Math.min(188,south.d-fork.d),null]],"link");
  const loop=alignment([13645,13646,13647]);
  const split=loop.points[0];
  lay(loop,[[0,roadHeight(split.x,split.z,null,roads[13650])],[140,null],[234,null],
    [loop.start[13646],-11.35],[loop.end[13646],-11.35],[loop.end[13646]+166,null]],"link");
  // The expressways continue above Bonriseo-gil. Hold the deck through
  // the fork, then lower both branches to their respective junctions.
  for(const [ids,reverse,forked] of [
    [[13599,13669,13671,13667,13672],false,false],
    [[13597,13666,13670,13668,13665],true,false],
    [[13650,13675,13677,13674,13678],false,true],
    [[13638,13676,13679,13673,13680],true,true]
  ]){
    const route=alignment(ids);
    const left=route.start[ids[1]],right=route.end[ids[3]];
    const start=reverse?(forked?0:left-205):left;
    const end=reverse?right:(forked?route.d:right+195);
    const pins=[[start,-15.4],[end,-15.4]];
    if(start>0)pins.unshift([Math.max(0,start-165),null]);
    if(end<route.d)pins.push([Math.min(route.d,end+165),null]);
    lay(route,pins,"bridge");
  }
  for(const id of [13611,14702,13530,13616]){
    const r=alignment([id]),n=Math.min(185,r.d);
    lay(r,id===13611||id===14702?
      [[0,-15.4],[36,-15.4],[n,null]]:[[r.d-n,null],[r.d-18,-15.4],[r.d,-15.4]],"link");
  }
  // Dasa arch and Geumho river viaduct form one continuous alignment,
  // including the two long connectors over the floodplain.
  for(const north of [true,false]){
    const route=alignment(north?[14387,14446,14562,14656,14657,14556,14557,14445]:
      [14543,14559,14561,14655,14654,14563,14558]);
    const {start:s,end:e}=route;
    const pins=north?[[s[14446]-400,null],[s[14446],-12.86],[e[14657],-12.86],[s[14557],-7.41],[e[14557],-7.41],[e[14557]+625,null]]:
      [[s[14559]-625,null],[s[14559],-7.41],[e[14559],-7.41],[s[14655],-12.86],[e[14563],-12.86],[e[14563]+400,null]];
    lay(route,pins,"ring");
  }
  for(const [id,main,reverse] of [[14652,14556,false],[14653,14561,true],[14564,14445,true],[14565,14543,false]]){
    const r=alignment([id]),p=r.at(reverse?r.d:0),height=roadHeight(p.x,p.z,null,roads[main]);
    if(height-ground(p)<=.1)continue;
    // Land the two Dasa slip roads before their paint and tyre paths
    // start to overlap. A second deck here would hide the ground merge.
    const pins=reverse?[[0,null],[r.d,height]]:[[0,height],[r.d,null]];
    if(id===14652)pins.splice(1,0,[r.d-29,null]);
    if(id===14653)pins.splice(1,0,[36,null]);
    lay(r,pins,"link");
  }
  fly(77,[508],503,-6.65);
  fly(80,[505],502,-6.65);
  // Sangdong: four strands share the southern end, then divide into
  // through lanes and two shorter ramps at the river junction.
  for(const [ids,profile] of [
    [[3510,3514,3521],[[144,null],[283,20.1],[474,21.4],[649,23.5],[797,null]]],
    [[5532,3516,3517],[[0,null],[146,23.5],[321,21.4],[511,20.1],[650,null]]],
    [[3513,3515],[[0,null],[155,21.7],[294,23.5]]],
    [[3519,3520],[[0,23.5],[140,21.7],[288,null]]]
  ])profiled(ids,profile);
  // Apsan's successive valleys. Pin the asphalt to the surveyed ridges
  // either side of the ravines, bridging the dips and cross streets.
  profiled([9340,5600,9341],[[0,null],[130,46.9],[245,48.5],[425,null]]);
  profiled([5602,5604,5603],[[192,null],[404,48.5],[513,46.9],[645,null]]);
  profiled([9346,1018,9343],[[10,null],[252,65.5],[512,58.4],[690,null]]);
  profiled([9345,1023,1027],[[114,null],[336,58.4],[600,65.5],[830,null]]);
  profiled([9347,1021,1020],[[22,null],[244,81.5],[419,79.4],[566,null]]);
  profiled([1027,1022,1024],[[30,null],[188,79.4],[354,82.5],[572,null]]);
  profiled([9348,1301,1300],[[80,null],[300,68.2],[428,69.5],[611,null]]);
  profiled([1024,1349,9349],[[132,null],[296,69.5],[440,68.2],[655,null]]);
  profiled([9351,706,9353],[[0,null],[113,66],[210,69.2],[449,82.8],[530,null]]);
  profiled([9352,713,705],[[316,null],[404,82.8],[647,69.2],[747,66],[883,null]]);
}

function profiled(ids,profile){
  const route=alignment(ids);
  const last=profile.at(-1);
  if(Math.abs(last[0]-route.d)<1)last[0]=route.d;
  lay(route,profile,"bridge");
}
