import {roads} from "./daegu-layout.js";
import {lanePlan,rampColor,tagPaint} from "./daegu-lanes.js";

// The road graph has a single shared node. On the ground the ramp joins
// the left lane, and the two existing lanes have to fan out to its right.
// Use the same lateral boundaries for asphalt, paint and raised kerbs.
const local=roads[14567],link=roads[14652],node=local.points.at(-1);
const through=roads.find(r=>r.dasaApproach&&r.points[0].z===node.z);
const turn=link.points.at(-2),prev=link.points.at(-3);
const slope=(a,b)=>(a.x-b.x)/(a.z-b.z);
const leftSlope=slope(turn,prev),rightSlope=slope(node,local.points.at(-2));
const exitSlope=slope(node,through.points[1]);
const blend=x=>x*x*(3-2*x);
const run=turn.z-node.z,lead=32;
const lane=lanePlan(through).laneWidth,rampWidth=lanePlan(link).width*Math.hypot(1,leftSlope);
const leftEnd=node.x-lane*1.5,leftStart=turn.x-rampWidth*.5;
function section(d){
  const z=node.z+d;
  if(d<0){
    const mid=node.x+exitSlope*d;
    return {z,left:mid-lane*1.5,right:mid+lane*1.5,divider:mid+lane*.5,
      ramp:mid-lane*.5,inner:mid-lane*.5};
  }
  const t=Math.min(1,d/run),a=blend(t),b=blend(Math.min(1,d/lead));
  const left=d>=run?leftStart+(d-run)*leftSlope:
    leftEnd+(leftStart-leftEnd)*a+run*t*(1-t)*(exitSlope*(1-t)-leftSlope*t);
  const ramp=left+lane+(rampWidth-lane)*a;
  const right=node.x+d*rightSlope+lane*1.5+(local.width*.5-lane*1.5)*b;
  const w=lane+(local.width*.5-lane)*b,inner=right-2*w;
  return {z,left,right,divider:right-w,ramp,inner};
}

export function mergeEdge(road,side,z){
  const d=z-node.z;
  if(d<-.01)return;
  if(road===local&&d<=lead){
    if(side===1)return {x:section(d).right,outer:true};
    return {x:section(d).inner,outer:false};
  }
  if(road===link&&side===-1&&d<=run+.01)return {x:section(d).left,outer:true};
}

export function paintDasaMerge(g,u,v,scale,asphalt){
  // Overpaint only the joining lane ends. Adjacent streets and the rest
  // of the motorway ramp keep their own dash phase and guide arrows.
  const rows=Array.from({length:lead+5},(_,i)=>section(i-4));
  g.save();
  const px=x=>(x-u)*scale,pz=z=>(z-v)*scale;
  g.beginPath();
  for(const p of rows)g.lineTo(px(p.right+.04),pz(p.z));
  // The small triangular gore belongs to this asphalt polygon as well.
  for(let j=rows.length-1;j>=0;j--){
    const p=rows[j];
    if(p.z>=turn.z)g.lineTo(px(node.x+(p.z-node.z)*rightSlope-local.width*.5-.04),pz(p.z));
    if(p.z<=turn.z)g.lineTo(px(p.left-.04),pz(p.z));
  }
  g.closePath();g.fillStyle=asphalt;g.fill();
  if(scale>=6){
    g.globalCompositeOperation="destination-out";
    g.fillStyle="rgba(0,0,0,.25)";g.fill();
    g.globalCompositeOperation="source-over";
  }
  if(scale>=1.48){
    g.scale(scale,scale);g.translate(-u,-v);g.lineCap="butt";
    function stripe(seq,offset,width,color){
      g.beginPath();
      for(const p of seq)g.lineTo(offset(p),p.z);
      g.lineWidth=width;g.strokeStyle=color;g.stroke();tagPaint(g);
    }
    const white="#f0eee1",gold="#ffbe33";
    const merge=rows.slice(4,run+5);
    if(scale>=3.9){
      stripe(rows,p=>p.right-.23,.16,gold);
      stripe(rows.slice(0,run+5),p=>p.left+.23,.16,gold);
      stripe(rows.slice(4),p=>p.inner+.12,.15,white);
      stripe(merge,p=>p.ramp-.12,.15,white);
      for(let i=6;i<merge.length;i+=2){
        const p=merge[i],q=merge[i-1];
        if(p.inner-p.ramp<.4)continue;
        stripe([p,q],a=>a===p?a.inner:a.ramp,.25,white);
      }
    }
    stripe(merge,p=>(p.left+p.ramp)*.5,.55,rampColor(link));
    g.setLineDash([3,5]);stripe(rows,p=>p.divider,.16,white);
  }
  g.restore();
}
