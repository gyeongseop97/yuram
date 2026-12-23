import {roads,roadProfile as laneData} from "./daegu-layout.js";

// West of Jukjeon the surveyed width covers only the carriageway.
// Share one kerb envelope between paving, planting and signal poles.
export function seongseoSidewalk(road,{x,z},width){
  if(road.name==="달구벌대로"&&road.kind==="street"&&x< -1850&&x> -12250&&!road.bridge)return 5.4;
  if(road.kind!=="street"||road.bridge||x>=-5400||x<=-11000||z<=1150||z>=2700)return 0;
  return width>=8?4.2:1.8;
}

// Positive lateral distances point right in the direction of the source way.
// A divided boulevard is usually two separate one-way lines.
const plans=new WeakMap();
const nodes=new Map();
const key=({x,z})=>Math.round(x*10)*200000+Math.round(z*10);
for(let i=0;i<roads.length;i++){
  const r=roads[i];
  if(r.kind!=="street")continue;
  const data=laneData(i),oneway=data.oneway??0;
  const count=data.count??(oneway?Math.max(1,Math.round(r.width/3.55)):r.width>=12?4:r.width>=5.6?2:1);
  const forward=oneway<0?0:oneway>0?count:data.forward??Math.ceil(count/2);
  // Where widths were inferred from the lane count, the width already
  // excludes the footway. Do not subtract a second pair of sidewalks.
  const width=data.count?r.width:Math.min(r.width,Math.max(count*3.2,r.width-.85));
  const laneWidth=width/count,center=width*.5-forward*laneWidth;
  const plan={...data,count,forward,oneway,width,laneWidth,center,layer:data.layer??0};
  plans.set(r,plan);
  for(const p of r.points){
    const id=key(p);
    if(!nodes.has(id))nodes.set(id,[]);
    nodes.get(id).push(r);
  }
}
export const lanePlan=road=>plans.get(road)??null;

// Compute once in metres. The same junction cuts, mitres and dash phase
// survive tile boundaries, changes in map resolution and very short links.
export function laneGeometry(road){
  const plan=lanePlan(road);
  return plan.geometry??=geometry(road,plan);
}
function geometry(road,plan){
  const pts=[],cuts=[];
  let prev,d=0;
  for(const p of road.points){
    const len=prev?Math.hypot(p.x-prev.x,p.z-prev.z):0;
    if(prev&&len<.03)continue;
    d+=len;
    const q={...p,d};
    if(prev){prev.dx=(p.x-prev.x)/len;prev.dz=(p.z-prev.z)/len;}
    pts.push(q);prev=q;
  }
  if(pts.length<2)return {runs:[],stops:[]};
  for(let i=0;i<pts.length;i++){
    const p=pts[i],a=pts[i-1]??p,b=pts[i+1]?p:a;
    const div=Math.max(.82,1+a.dx*b.dx+a.dz*b.dz);
    p.nx=-(a.dz+b.dz)/div;p.nz=(a.dx+b.dx)/div;
    let arms=i&&i<pts.length-1?2:1,clearance=0;
    for(const other of nodes.get(key(p))??[]){
      if(other===road)continue;
      const j=other.points.findIndex(q=>key(q)===key(p)),op=lanePlan(other);
      for(const n of [other.points[j-1],other.points[j+1]]){
        if(!n)continue;
        arms++;
        const dx=n.x-p.x,dz=n.z-p.z;
        const cross=Math.abs(a.dx*dz-a.dz*dx)/Math.max(.01,Math.hypot(dx,dz));
        if(cross>.24)clearance=Math.max(clearance,op.width*.5/Math.max(.68,cross));
      }
    }
    if(arms>=3&&clearance>0){
      const gap=clearance+.65;
      cuts.push([p.d-gap,p.d+gap,p]);
    }
  }
  const runs=[],stops=[];
  const urban=!/^(trunk|motorway)|_link$/.test(plan.highway)&&!road.bridge;
  function sample(t){
    let i=1;
    while(i<pts.length-1&&pts[i].d<t)i++;
    const a=pts[i-1],b=pts[i],f=(t-a.d)/(b.d-a.d);
    const mix=k=>a[k]+f*(b[k]-a[k]);
    return {x:mix("x"),z:mix("z"),nx:mix("nx"),nz:mix("nz"),dx:a.dx,dz:a.dz,d:t};
  }
  const segment=(lo,hi)=>[sample(lo),...pts.filter(q=>q.d>lo&&q.d<hi),sample(hi)];
  const exits=approaches.get(road)?.map(([x,id])=>({d:pts.find(p=>Math.abs(p.x-x)<.01)?.d,color:rampColor(roads[id])}));
  function section(lo,hi,atStart,atEnd){
    if(hi-lo<1.5)return;
    const marked=urban&&hi-lo>(atStart&&atEnd?19:10)&&plan.width>=5.6;
    if(marked&&atStart)stops.push({node:atStart,p:sample(lo+1.7),sign:-1,arrow:hi-lo>29});
    if(marked&&atEnd)stops.push({node:atEnd,p:sample(hi-1.7),sign:1,arrow:hi-lo>29});
    if(marked){if(atStart)lo+=4.85;if(atEnd)hi-=4.85;}
    const run=segment(lo,hi);
    // Clip the approach just like the lane stripes. A shared node can
    // lie beyond the end of the painted run, across a pedestrian cut.
    if(exits)for(const {d,color} of exits){
      const a=Math.max(lo,d-92),b=Math.min(hi,d);
      if(b-a>5)(run.guides??=[]).push({path:segment(a,b),color});
    }
    runs.push(run);
  }
  let start=0,previous;
  for(const [lo,hi,node] of cuts){
    section(start,lo,previous,node);
    if(hi>start){start=hi;previous=node;}
  }
  section(start,d,previous,null);
  return {runs,stops};
}
const white="#f0eee1",gold="#ffbe33";
// The split ramps are separate source ways. Continue a route's colour
// across those boundaries and use the same choice on the elevated decks.
const secondBranch=new Set([13643,13645,13646,13647,13648,13656,13663,13664,14653,14694].map(i=>roads[i]));
export function rampColor(road){
  const plan=lanePlan(road);
  if(!plan?.oneway||road.points[0].x>-6000||!["trunk_link","motorway_link"].includes(plan.highway))return null;
  return secondBranch.has(road)?"#65bb8b":"#e7749b";
}
// Paint only the outside lane on a signed approach. Each entry is the
// actual fork node and its departing way, in direction of travel.
const approaches=new Map([
  [14664,[[-6250.6,13649]]],[14144,[[-6738,13656],[-6597.2,13657]]],
  [14289,[[-6613,13529]]],[13680,[[-6293.9,14699]]],
  [14543,[[-11301.9,14565]]],[13825,[[-11393.5,14653]]]
].map(([i,exits])=>[roads[i],exits]));
function guidance(g,road,plan,run,stripe,close){
  const tint=rampColor(road);
  if(!tint&&!run.guides)return;
  const sign=plan.oneway,offset=sign*(plan.width-plan.laneWidth)*.5;
  function paint(path,color,branch){
    stripe(path,offset,.57,color);
    if(!close)return;
    // Space arrows in metres, independent of tile size and bend density.
    let i=1;
    for(let d=path[0].d+12;d<path.at(-1).d-5;d+=32){
      while(path[i].d<d)i++;
      const a=path[i-1],b=path[i],t=(d-a.d)/(b.d-a.d);
      const x=a.x+(b.x-a.x)*t+offset*(a.nx+(b.nx-a.nx)*t);
      const z=a.z+(b.z-a.z)*t+offset*(a.nz+(b.nz-a.nz)*t);
      g.save();
      g.transform(-a.dz*sign,a.dx*sign,a.dx*sign,a.dz*sign,x,z);
      g.fillStyle=white;
      if(branch)g.rotate(-.36);
      arrow(g,0);
      g.restore();
    }
  }
  if(tint)paint(run,tint,false);
  if(run.guides)for(const {path,color} of run.guides)paint(path,color,true);
}
function arrow(g,x,turn){
  g.save();g.translate(x,0);
  g.fillRect(-.092,-1.64,.184,2.48);
  if(!turn||turn.includes("through")){
    g.beginPath();g.moveTo(0,1.87);g.lineTo(-.52,.53);g.lineTo(.52,.53);g.fill();
  }
  for(const side of [-1,1]){
    if(!turn?.includes(side<0?"left":"right"))continue;
    g.save();g.scale(side,1);
    g.fillRect(0,.2,.8,.18);
    g.beginPath();g.moveTo(1.24,.29);g.lineTo(.54,.72);g.lineTo(.54,-.14);g.fill();
    g.restore();
  }
  if(turn==="reverse"){
    g.beginPath();g.arc(-.39,.8,.39,0,Math.PI);g.lineWidth=.18;g.strokeStyle=white;g.stroke();
    g.fillRect(-.87,.16,.18,.65);g.beginPath();g.moveTo(-.78,-.55);g.lineTo(-1.11,.26);g.lineTo(-.45,.26);g.fill();
  }
  g.restore();
}
export function paintLanes(g,segments,u,v,scale){
  if(scale<1.48)return;
  const close=scale>=3.9;
  const visible=new Set();
  for(const l of segments)if(l.road.kind==="street")visible.add(l.road);
  g.save();g.scale(scale,scale);g.translate(-u,-v);g.lineCap="butt";g.lineJoin="round";
  for(const r of visible){
    const plan=lanePlan(r);
    const {width,count,forward,laneWidth,center}=plan;
    laneGeometry(r);
    const half=width/2;
    function stripe(run,x,w,color){
      g.lineWidth=w;g.strokeStyle=color;g.beginPath();
      for(const p of run)g.lineTo(p.x+p.nx*x,p.z+p.nz*x);
      g.stroke();
    }
    for(const run of plan.geometry.runs){
      guidance(g,r,plan,run,stripe,close);
      if(close){
        const avenue=r.name==="달구벌대로"&&plan.oneway&&count>=3;
        const edge=plan.highway==="busway"?"#2787cb":avenue?gold:white;
        stripe(run,.23-half,.16,edge);
        stripe(run,half-.23,.16,edge);
        if(avenue)stripe(run,half-.46,.105,gold);
      }
      for(let i=1;i<count;i++){
        if(i===forward){
          if(count>2&&close){
            for(const s of [-1,1])stripe(run,center+s*.153,.167,gold);
          }else stripe(run,center,count>2?.293:.174,gold);
        }else{
          g.setLineDash([3,5]);g.lineDashOffset=run[0].d;
          stripe(run,half-i*laneWidth,close?.158:.186,white);g.setLineDash([]);
        }
      }
    }
    if(!close)continue;
    for(const {p,sign,arrow:draw} of plan.geometry.stops){
      g.save();
      g.transform(-p.dz*sign,p.dx*sign,p.dx*sign,p.dz*sign,p.x,p.z);
      g.fillStyle=white;
      const n=Math.floor((width-.35)/.91),space=(width-.35)/n;
      for(let j=0;j<n;j++)g.fillRect((j-n/2+.25)*space,-1.48,space*.5,2.96);
      const incoming=sign>0?forward:count-forward;
      if(incoming){
        const left=half-incoming*laneWidth;
        g.fillRect(left+.17,-3.06,half-left-.39,.39);
        if(draw){
          const turns=(sign>0?plan.turn:plan.backTurn)?.split("|");
          g.translate(0,-8.1);
          for(let i=0;i<incoming;i++){
            if(turns?.[i]||i===Math.floor((incoming-1)*.5)||r.name==="달구벌대로")arrow(g,left+laneWidth*(i+.5),turns?.[i]);
          }
        }
      }
      g.restore();
    }
  }
  g.restore();
}
