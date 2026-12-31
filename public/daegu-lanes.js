import {roads,roadProfile as laneData} from "./daegu-layout.js";
import {paintWheelPaths} from "./street-wear.js";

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
export function laneTurns(road,p,sign){
  const plan=lanePlan(road);
  const field=sign>0?"turn":"backTurn";
  return plan.junctions?.find(c=>key(c)===key(p))?.[field]??
    (key(p)===key(road.points.at(sign>0?-1:0))?plan[field]:null);
}

// Compute once in metres. The same junction cuts, mitres and dash phase
// survive tile boundaries, changes in map resolution and very short links.
const tracing=new Set();
export function laneGeometry(road){
  const plan=lanePlan(road);
  if(plan.geometry)return plan.geometry;
  tracing.add(road);
  try{return plan.geometry=geometry(road,plan);}
  finally{tracing.delete(road);}
}
// A lane may span several short ways. Keep the last row before the
// intersection and space the rows upstream across those data seams.
function nextRow(road,sign,turn,gap){
  const end=road.points.at(sign>0?-1:0);
  for(const next of nodes.get(key(end))??[]){
    if(tracing.has(next)||key(next.points.at(sign>0?0:-1))!==key(end))continue;
    const plan=lanePlan(next),field=sign>0?"turn":"backTurn";
    if(plan[field]!==turn&&!plan.junctions?.some(c=>c[field]===turn))continue;
    const markers=laneGeometry(next).arrows;
    const row=sign>0?markers.find(a=>a.sign===sign):markers.findLast(a=>a.sign===sign);
    if(row)return Math.max(0,gap-Math.hypot(row.x-end.x,row.z-end.z));
  }
  return 0;
}
function geometry(road,plan){
  const pts=[],cuts=[],arrows=[];
  const limited=/^(trunk|motorway|busway)/.test(plan.highway);
  const ground=!limited&&!road.bridge&&!road.tunnel&&!road.deck&&!plan.layer;
  const urban=ground&&!plan.highway?.endsWith("_link");
  let prev,d=0;
  for(const p of road.points){
    const len=prev?Math.hypot(p.x-prev.x,p.z-prev.z):0;
    if(prev&&len<.03)continue;
    d+=len;
    const q={...p,d};
    if(prev){prev.dx=(p.x-prev.x)/len;prev.dz=(p.z-prev.z)/len;}
    pts.push(q);prev=q;
  }
  if(pts.length<2)return {runs:[],stops:[],arrows};
  for(let i=0;i<pts.length;i++){
    const p=pts[i],a=pts[i-1]??p,b=pts[i+1]?p:a;
    const div=Math.max(.82,1+a.dx*b.dx+a.dz*b.dz);
    p.nx=-(a.dz+b.dz)/div;p.nz=(a.dx+b.dx)/div;
    // A long source polyline can have different turning lanes before
    // each junction. An explicit stop applies just to this surveyed node.
    const control=plan.junctions?.find(c=>key(c)===key(p));
    let arms=i&&i<pts.length-1?2:1,clearance=0,transverse=false;
    let allOneWay=!!plan.oneway;
    let inbound=Number(!!i&&plan.oneway>0)+Number(i<pts.length-1&&plan.oneway<0);
    for(const other of nodes.get(key(p))??[]){
      if(other===road)continue;
      const j=other.points.findIndex(q=>key(q)===key(p)),op=lanePlan(other);
      for(const n of [other.points[j-1],other.points[j+1]]){
        if(!n)continue;
        arms++;
        allOneWay&&=!!op.oneway;
        if(op.oneway>0?n===other.points[j-1]:n===other.points[j+1])inbound++;
        const dx=n.x-p.x,dz=n.z-p.z;
        const cross=Math.abs(a.dx*dz-a.dz*dx)/Math.max(.01,Math.hypot(dx,dz));
        if(cross>.24)clearance=Math.max(clearance,op.width*.5/Math.max(.68,cross));
        if(cross>.44&&!/^(trunk|motorway|busway)|_link$/.test(op.highway))transverse=true;
      }
    }
    if(control||(arms>=3&&clearance>0)){
      const merge=allOneWay&&Math.min(inbound,arms-inbound)<2;
      const crossing=ground&&(control?.crosswalk??(urban&&transverse&&!merge));
      const gap=Math.max(clearance,control?.clearance??0)+.65;
      cuts.push([p.d-gap,p.d+gap,{node:p,control,crossing}]);
    }
  }
  const runs=[],stops=[];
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
    // Both ends of the Gangchang span have open turning aprons. Keep
    // arrows clear of the same setback as the raised deck and its rails.
    if(road.deck){
      const setback=plan.width/2+6.5;
      lo=Math.max(lo,setback);hi=Math.min(hi,d-setback);
    }
    if(hi-lo<1.5)return;
    const space=hi-lo,ends=[];
    function approach(cut,sign){
      const key=sign>0?"turn":"backTurn",incoming=sign>0?plan.forward:plan.count-plan.forward;
      const turn=laneTurns(road,cut?.node??pts.at(sign>0?-1:0),sign);
      const crosswalk=!!cut?.crossing&&(plan.width>=5.6||cut.control?.crosswalk===true)&&
        space>(atStart?.crossing&&atEnd?.crossing?19:10);
      // A surveyed vehicle-only stop bar may precede a turn even where
      // there is no pedestrian crossing. A motorway exit never gets one.
      const bar=ground&&incoming&&cut?.control&&space>8&&
        (cut.control.stop??(cut.control.crosswalk===false&&cut.control[key]));
      let stop;
      if(crosswalk||bar){
        const inset=crosswalk?1.7:.24;
        const p=sample(sign>0?hi-inset:lo+inset);
        stop={node:cut.node,p,sign,crosswalk,arrow:false};
        stops.push(stop);
      }
      if(turn&&incoming)ends.push({sign,incoming,turn,stop,terminal:!cut||cut.node.d===(sign>0?d:0)});
      return crosswalk?4.85:bar?3.39:0;
    }
    const first=approach(atStart,-1),last=approach(atEnd,1);
    lo+=first;hi-=last;
    if(hi-lo<.08)return;
    const run=segment(lo,hi);
    // The three southbound ways share their first 20 m of pavement at
    // Dasa. Only mark a ramp edge once it clears the through lanes.
    // Distances are measured along each way, from the common fork node.
    if(!runs.length&&(road.dasaSpur||road===roads[14653]||road.dasaSouth)){
      if(road.dasaSouth){
        run.fork=segment(lo,22);
        const edge=segment(22,hi);
        run.edges=[edge,edge];
      }else{
        const start=road.dasaSpur?[25,9]:[8,23];
        run.edges=start.map(d=>segment(d,hi));
      }
    }
    for(const {sign,incoming,turn,stop,terminal} of ends){
      const turns=turn.split("|").slice(0,incoming);
      if(!turns.some(knownTurn))continue;
      // Korean marking 537. Work backwards from the stop bar by road
      // distance, keeping each stamp tangent to its own stretch of lane.
      const gap=limited?300:plan.highway==="primary"?38:plan.highway==="tertiary_link"?32:28;
      const available=hi-lo;
      const size=Math.min(1,available/(stop?7.4:6.2));
      if(size<.64)continue;
      if(stop)stop.arrow=true;
      const lead=stop?4.76*size:Math.max(3.45*size,terminal?nextRow(road,sign,turn,gap):0);
      for(let back=lead;back+2.5*size<=Math.min(available,road.deck?194:115);back+=gap){
        // U-turn bays are often tightly hooked in their last few metres.
        // Put the marking in the straight pocket, not across the apex.
        if(incoming===1&&/reverse|uturn/.test(turn)){
          const limit=Math.min(back+10,available-2.5*size);
          while(back+1<=limit){
            const t=sign>0?hi-back:lo+back;
            const a=sample(t-2.5*size),b=sample(t+2.5*size);
            if(a.dx*b.dx+a.dz*b.dz>.975)break;
            back++;
          }
        }
        const p=sample(sign>0?hi-back:lo+back);
        const left=plan.width*.5-incoming*plan.laneWidth;
        for(const [i,direction] of turns.entries())if(knownTurn(direction)){
          const offset=left+plan.laneWidth*(i+.5),x=p.x+sign*p.nx*offset,z=p.z+sign*p.nz*offset;
          arrows.push({x,z,dx:p.dx*sign,dz:p.dz*sign,d:p.d,sign,lane:i,direction,size});
        }
      }
      if(stop&&incoming>1){
        const margin=Math.min(available,plan.highway==="primary"?28:17);
        (run.solid??=[]).push({incoming,sign,path:sign>0?segment(hi-margin,hi):segment(lo,lo+margin)});
      }
    }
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
  return {runs,stops,arrows};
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
export function forkSection(id,x){
  // A surveyed lane count change can put the fork on a later section.
  // Prefer the incoming section if the fork itself is also a cut.
  return roads[id].laneSections?.find(k=>roads[k].points.some((p,i)=>i>0&&p.x===x))??id;
}
const approaches=new Map([
  [14664,[[-6250.6,13649]]],[14144,[[-6738,13656],[-6597.2,13657]]],
  [14289,[[-6613,13529]]],[13680,[[-6293.9,14699]]],
  [14543,[[-11301.9,14565]]],[13825,[[-11393.5,14653]]]
].flatMap(([i,exits])=>{
  const groups=new Map();
  for(const entry of exits){
    const road=roads[forkSection(i,entry[0])];
    if(!groups.has(road))groups.set(road,[]);
    groups.get(road).push(entry);
  }
  return [...groups];
}));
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
      flatArrow(g,"through");
      g.restore();
    }
  }
  if(tint)paint(run,tint,false);
  if(run.guides)for(const {path,color} of run.guides)paint(path,color,true);
}
const knownTurn=s=>/(^|;)(through|reverse|uturn|((slight|sharp)_)?(left|right))($|;)/.test(s);
const stamps=new Map();
// Convex pieces in the driver's frame, five metres long. Reuse the same
// outline for texture painting and near-field geometry on the road surface.
export function arrowParts(turn){
  if(stamps.has(turn))return stamps.get(turn);
  const parts=[],tokens=turn.split(";");
  const straight=tokens.includes("through"),uTurn=tokens.includes("reverse")||tokens.includes("uturn");
  function stem(x,a,b){
    parts.push([x-.14,a,x+.14,a,x+.14,b,x-.14,b]);
  }
  const origin=uTurn&&!straight?.38:0;
  if(straight){
    stem(0,-2.5,.56);
    parts.push([-.6,.56,.6,.56,0,2.5]);
  }
  if(uTurn){
    const radius=straight?.38:.56,top=straight?-.16:1.8;
    if(!straight)stem(origin,-2.5,top);
    const left=origin-radius*2;
    function ring(t){
      const a=Math.PI*t/12,c=Math.cos(a),s=Math.sin(a);
      const p=r=>[origin-radius+r*c,top+r*s];
      return [p(radius-.14),p(radius+.14)];
    }
    let [a,b]=ring(0);
    for(let j=1;j<=12;j++){
      const [c,d]=ring(j);
      parts.push([...a,...b,...d,...c]);
      a=c;b=d;
    }
    stem(left,top-.8,top);
    parts.push([left-.42,top-.8,left+.42,top-.8,left,top-2.08]);
  }
  for(const side of [-1,1]){
    const dir=side<0?"left":"right";
    if(!tokens.some(t=>t===dir||t==="slight_"+dir||t==="sharp_"+dir))continue;
    const slight=tokens.includes("slight_"+dir);
    const y=straight?(slight?-.82:-.48):uTurn?-1.36:slight?.28:1.38;
    if(!straight&&!uTurn)stem(0,-2.5,y);
    const x=side*.58;
    if(slight){
      parts.push([-.14*side,y,.14*side,y,x+side*.14,y+.89,x-side*.14,y+.89]);
      parts.push([x-.48*side,y+1.21,x+.45*side,y+.55,side*1.14,y+2.22]);
    }else{
      const tail=origin*side;
      parts.push([side*(tail-.14),y-.03,side*(tail+.14),y-.21,x,y-.21,x,y+.21,side*(tail-.14),y+.21]);
      parts.push([x,y-1.12,x,y+1.12,side*1.19,y]);
    }
  }
  stamps.set(turn,parts);
  return parts;
}
// 칠한 자리의 표시. 지형 셰이더는 알파가 .62 쯤인 자리를 노면 도료로 보고 보도블록 줄눈을 긋지 않는다
// (드러난 아스팔트는 .75, 뚫린 자리는 .5 아래). 방금 그린 길(path)을 그대로 한 번 더 긋는다.
export function tagPaint(g,fill=false){
  g.save();g.globalCompositeOperation="destination-out";
  if(fill){g.fillStyle="rgba(0,0,0,.38)";g.fill();}
  else{g.strokeStyle="rgba(0,0,0,.38)";g.stroke();}
  g.restore();
}
// 또렷한 면으로 따로 그릴 선이 지나는 자리의 표시. 색은 건드리지 않고 알파만 7% 낮춘다.
// 그 뒤에 광장 포장이나 다른 차도가 이 자리를 덮으면 알파가 되돌아가므로, 선을 그을지 말지를 여기서 읽어 낸다.
// 그림이 성긴 낮은 품질에서도 읽어 낼 수 있게, 표시의 폭은 그림 서너 칸 아래로 내려가지 않는다.
function tagRoute(g,width,scale){
  g.save();g.globalCompositeOperation="destination-out";g.setLineDash([]);
  g.lineWidth=Math.max(width,.6,3.4/scale);g.strokeStyle="rgba(0,0,0,.07)";g.stroke();
  g.restore();
}
// 도료로 칠한 네모 하나.
export function paintRect(g,x,z,w,h){
  g.fillRect(x,z,w,h);
  g.save();g.globalCompositeOperation="destination-out";g.fillStyle="rgba(0,0,0,.38)";g.fillRect(x,z,w,h);g.restore();
}
function flatArrow(g,turn){
  for(const part of arrowParts(turn)){
    g.beginPath();g.moveTo(part[0],part[1]);
    for(let j=2;j<part.length;j+=2)g.lineTo(part[j],part[j+1]);
    g.fill();tagPaint(g,true);
  }
}
export function paintLanes(g,segments,u,v,scale,vectors){
  if(scale<1.48)return;
  const close=scale>=3.9;
  const span=vectors?(g.canvas?.width??Infinity)/scale:0;
  const visible=new Set();
  for(const l of segments)if(l.road.kind==="street")visible.add(l.road);
  g.save();g.scale(scale,scale);g.translate(-u,-v);g.lineCap="butt";g.lineJoin="round";
  for(const r of visible){
    const plan=lanePlan(r);
    const {width,count,forward,laneWidth,center}=plan;
    laneGeometry(r);
    const half=width/2;
    // Reuse the arrow batch on the signed approaches. The city-wide
    // network and distant tiles retain the baked markings.
    const sharp=vectors&&close&&!r.bridge&&!r.tunnel&&!plan.layer;
    function stripe(run,x,w,color,dash=false){
      if(sharp&&(color===gold||color===white)){
        vectors.add({run,offset:x,width:w,gold:color===gold,dash});
        g.beginPath();
        for(const p of run)g.lineTo(p.x+p.nx*x,p.z+p.nz*x);
        tagRoute(g,w,scale);
        return;
      }
      g.lineWidth=w;g.strokeStyle=color;g.beginPath();
      for(const p of run)g.lineTo(p.x+p.nx*x,p.z+p.nz*x);
      g.stroke();tagPaint(g);
    }
    for(const run of plan.geometry.runs){
      if(close&&typeof document!=="undefined"&&g.drawImage&&!r.tunnel&&!r.bridge&&!plan.layer)
        paintWheelPaths(g,run,plan,u,v,(g.canvas?.width??Infinity)/scale);
      guidance(g,r,plan,run,stripe,close);
      const broken=plan.brokenSouthOfGate&&run.at(-1).z< -2000;
      if(broken)g.setLineDash([3,5]);
      if(close){
        const avenue=r.name==="달구벌대로"&&plan.oneway&&count>=3;
        const edge=plan.highway==="busway"?"#2787cb":avenue||r.dasaApproach||r.dasaSouth||plan.yellowEdge||broken?gold:white;
        if(run.fork){
          g.setLineDash([3,5]);
          for(const offset of [.23-half,half-.23])stripe(run.fork,offset,.16,white,true);
          g.setLineDash([]);
        }
        stripe(run.edges?.[0]??run,.23-half,.16,edge,broken);
        stripe(run.edges?.[1]??run,half-.23,.16,edge,broken);
        if(avenue)stripe(run,half-.46,.105,gold);
      }
      for(let i=1;i<count;i++){
        if(i===forward){
          if(count>2&&close){
            for(const s of [-1,1])stripe(run,center+s*.153,.167,gold);
          }else stripe(run,center,count>2?.293:.174,gold,broken);
        }else{
          g.setLineDash([3,5]);g.lineDashOffset=run[0].d;
          stripe(run,half-i*laneWidth,close?.158:.186,white,true);g.setLineDash([]);
        }
      }
      if(broken)g.setLineDash([]);
    }
    if(close)for(const run of plan.geometry.runs)if(run.solid){
      for(const {sign,path,incoming} of run.solid){
        for(let j=1;j<incoming;j++)stripe(path,sign*(half-j*laneWidth),.17,white);
      }
    }
    if(close)for(const {p,sign,crosswalk} of plan.geometry.stops){
      function box(x,z,w,h){
        if(sharp){
          vectors.add({x:p.x,z:p.z,dx:p.dx*sign,dz:p.dz*sign,size:1,
            zebra:crosswalk&&z===-1.48,rect:[x,z,x+w,z,x+w,z+h,x,z+h]});
          g.save();g.globalCompositeOperation="destination-out";g.fillStyle="rgba(0,0,0,.07)";g.fillRect(x,z,w,h);g.restore();
        }
        else paintRect(g,x,z,w,h);
      }
      g.save();
      g.transform(-p.dz*sign,p.dx*sign,p.dx*sign,p.dz*sign,p.x,p.z);
      g.fillStyle=white;
      if(crosswalk){
        const n=Math.max(1,Math.floor((width-.35)/.91)),space=(width-.35)/n;
        for(let j=0;j<n;j++)box((j-n/2+.25)*space,-1.48,space*.5,2.96);
      }
      const incoming=sign>0?forward:count-forward;
      if(incoming){
        const left=half-incoming*laneWidth;
        box(left+.17,-3.06,half-left-.39,.39);
      }
      g.restore();
    }
    for(const mark of plan.geometry.arrows){
      if(vectors){vectors.add(mark);continue;}
      const {x,z,dx,dz,size,direction}=mark;
      g.save();
      g.transform(-dz,dx,dx,dz,x,z);
      g.scale(size,size);g.fillStyle=white;
      flatArrow(g,direction);
      g.restore();
    }
  }
  g.restore();
}
