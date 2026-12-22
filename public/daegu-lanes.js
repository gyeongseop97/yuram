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
  function section(lo,hi,atStart,atEnd){
    if(hi-lo<1.5)return;
    const marked=urban&&hi-lo>(atStart&&atEnd?19:10)&&plan.width>=5.6;
    if(marked&&atStart)stops.push({node:atStart,p:sample(lo+1.7),sign:-1,arrow:hi-lo>29});
    if(marked&&atEnd)stops.push({node:atEnd,p:sample(hi-1.7),sign:1,arrow:hi-lo>29});
    if(marked){if(atStart)lo+=4.85;if(atEnd)hi-=4.85;}
    runs.push([sample(lo),...pts.filter(q=>q.d>lo&&q.d<hi),sample(hi)]);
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
      if(close){
        const avenue=r.name==="달구벌대로"&&plan.oneway&&count>=3;
        stripe(run,.23-half,.16,avenue?gold:white);
        stripe(run,half-.23,.16,avenue?gold:white);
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
