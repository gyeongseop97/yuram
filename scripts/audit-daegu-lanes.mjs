// Compare the actual game profiles to directional ITS links and original
// OSM lane/turn tags. Distances below are in metres along the source way.
// This is a review tool, not a generator of guessed turning instructions.
import {readFileSync,writeFileSync} from "node:fs";
import {roads} from "../public/daegu-layout.js";
import {lanePlan} from "../public/daegu-lanes.js";

const [national,osm,output]=process.argv.slice(2);
if(!output)throw Error("Usage: node scripts/audit-daegu-lanes.mjs national.json osm.json report.json");
const load=f=>JSON.parse(readFileSync(f,"utf8"));
const bins=new Map(),osmNodes=new Map(),rows=[];
const cell=v=>Math.floor(v/40),key=(i,j)=>i*4096+j;
const round=v=>Math.round(v*10)/10;
const node=(x,z)=>Math.round(x*10)*1000000+Math.round(z*10);
const add=(map,id,v)=>{
  if(!map.has(id))map.set(id,[]);
  map.get(id).push(v);
};
for(const [id,name,lanes,rank,type,speed,path] of load(national)){
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[X,Z]=path[i],l=Math.hypot(X-x,Z-z);
    if(l<.05)continue;
    const part={x,z,l,dx:(X-x)/l,dz:(Z-z)/l,id,name,lanes,type,rank};
    for(let u=cell(Math.min(x,X)-18);u<=cell(Math.max(x,X)+18);u++){
      for(let v=cell(Math.min(z,Z)-18);v<=cell(Math.max(z,Z)+18);v++)add(bins,key(u,v),part);
    }
  }
}
for(const [id,tags,path] of load(osm)){
  const way={id,tags};
  for(const [x,z] of path)add(osmNodes,node(x,z),way);
}
function original(road,plan){
  const votes=new Map();
  for(const {x,z} of road.points){
    const hits=new Set();
    for(const dx of [-.1,0,.1])for(const dz of [-.1,0,.1]){
      for(const w of osmNodes.get(node(x+dx,z+dz))??[]){
        if(w.tags.highway===plan.highway)hits.add(w);
      }
    }
    for(const w of hits)votes.set(w,(votes.get(w)??0)+1);
  }
  const sorted=[...votes].sort((a,b)=>b[1]-a[1]);
  if(!sorted.length||sorted[0][1]<2||sorted[0][1]===sorted[1]?.[1])return null;
  const [{id,tags},matches]=sorted[0];
  return {id,matches,lanes:tags.lanes,forward:tags["lanes:forward"],back:tags["lanes:backward"],
    turn:tags["turn:lanes"]??tags["turn:lanes:forward"],backTurn:tags["turn:lanes:backward"],width:tags.width};
}
const aliases={"성서공단서로":"성서공단로","용산지하차도":"평리로","대봉교":"명덕로","수성교":"달구벌대로","희망교":"희망로"};
function nearest(x,z,ux,uz,road){
  const name=aliases[road.name]??road.name;
  let best=null,score=Infinity;
  for(const s of bins.get(key(cell(x),cell(z)))??[]){
    const cos=ux*s.dx+uz*s.dz;
    if(cos<.94)continue;
    const a=x-s.x,b=z-s.z,u=a*s.dx+b*s.dz,t=Math.max(0,Math.min(u,s.l));
    const dist=Math.hypot(a-t*s.dx,b-t*s.dz);
    if(dist>18)continue;
    const aligned=name&&name===s.name;
    const q=dist+(1-cos)*55+Math.abs(u-t)*.8+(aligned?0:name?12:0);
    if(q<score){
      score=q;
      best={id:s.id,name:s.name,lanes:s.lanes,type:s.type,distance:round(dist),
        aligned:!!aligned,offset:round((a-t*s.dx)*uz-(b-t*s.dz)*ux)};
    }
  }
  return best;
}

for(const [id,road] of roads.entries()){
  const plan=lanePlan(road);
  if(!plan)continue;
  const samples=[];
  const {points,name}=road;
  const originalWay=original(road,plan);
  let length=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],l=Math.hypot(b.x-a.x,b.z-a.z);
    if(l<.05)continue;
    const ux=(b.x-a.x)/l,uz=(b.z-a.z)/l;
    const n=Math.ceil(l/3);
    for(let j=0;j<n;j++){
      const d=(j+.5)*l/n,x=a.x+d*ux,z=a.z+d*uz;
      const f=plan.oneway>=0?nearest(x,z,ux,uz,road):null;
      const r=plan.oneway<=0?nearest(x,z,-ux,-uz,road):null;
      const same=samples.at(-1);
      const gap=Math.max(f?.distance??0,r?.distance??0);
      // Keep a distant sample at an intersection from disqualifying an
      // entire, otherwise well-aligned link of several hundred metres.
      if(same&&same.f?.id===f?.id&&same.r?.id===r?.id&&(same.gap<=12)===(gap<=12)){
        same.to=round(length+(j+1)*l/n);
        same.gap=Math.max(same.gap,gap);
      }else samples.push({from:round(length+j*l/n),to:round(length+(j+1)*l/n),x:round(a.x+ux*j*l/n),
        z:round(a.z+uz*j*l/n),f,r,gap});
    }
    length+=l;
  }
  const measured=[plan.forward,plan.count-plan.forward];
  for(const s of samples){
    const complete=(plan.oneway<0||s.f)&&(plan.oneway>0||s.r);
    if(!complete){s.status="missing";continue;}
    const matched=(!s.f||s.f.aligned)&&(!s.r||s.r.aligned);
    const same=(s.f?.lanes??0)===measured[0]&&(s.r?.lanes??0)===measured[1];
    s.status=!matched||s.gap>12?"check":same?"fits":"different";
  }
  rows.push({id,name,highway:plan.highway,length:round(length),measured,width:plan.width,osm:originalWay,samples});
}
writeFileSync(output,JSON.stringify(rows));
const status={};
for(const r of rows)for(const s of r.samples)status[s.status]=(status[s.status]??0)+s.to-s.from;
console.log("Daegu road sections",rows.length,"turn tags",rows.filter(r=>r.osm?.turn||r.osm?.backTurn).length,
  "centreline km",Object.fromEntries(Object.entries(status).map(([k,v])=>[k,round(v/1000)])));
