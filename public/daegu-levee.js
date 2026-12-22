// Metric offsets from (-12000,3000). The crest uses the OSM Geumho cycleway
// (way 299783690). The outer footpaths and their widths are map estimates.
// Keep the same paths for the map, route finder, paving and terrain section.
import {westRoads,westParks} from "./daegu-west-geometry.js";
import {crestLevel} from "./daegu-west-service.js";
const local=([x,z])=>({x:x-12000,z:z+3000});
export const cycle=westRoads.find(r=>r.name==="금호강자전거길"&&r.points[0].x<-11900);
// Extend past the terrain blend, so the last segment cannot leave a
// semicircular cap with a discontinuous inland/water sign.
const crown=cycle.points.slice(0,36);
const walk=(name,width,pts,finish)=>({name,kind:"walk",width,points:pts.map(local),finish});
const toe=[[83,59],[89,65],[112,78],[172,125],[205,157],[261,214],
 [315,270],[363,317],[403,357],[442,396],[452,407],[467,419],[484,427],[504,430],
 [521,429],[540,422],[555,410],[568,393],[576,373],[578,354],[573,331],[560,306],[532,253],[517,195],[515,152],[521,88],[533,-18]];
const meadow=[[20,64],[49,74],[83,59],[103,127],[120,154],[149,177],[173,195],[196,208],[217,211],[239,222],[261,214]];
export const leveePaths=[
  walk("강정 둔치 산책길",2.1,toe,"earth"),
  walk("어도공원 산책길",2.6,meadow,"earth"),
  walk("",2.2,[[102,46],[92,43],[82,51],[77,56],[83,59]],"stone"),
  walk("",2.4,[[218,144],[211,151],[205,157]],"stone"),
  walk("",2.2,[[324,251],[320,260],[315,270]],"earth"),
  walk("",2.4,[[479,405],[474,412],[467,419],[457,431],[448,441]],"earth"),
  walk("",2.1,[[549,391],[555,398],[563,402],[576,413]],"stone"),
  walk("",1.8,[[558,341],[568,336],[573,331],[589,322]],"stone"),
  walk("",2.1,[[533,293],[545,288],[553,292],[563,283]],"stone"),
  walk("",2.2,[[497,180],[506,180],[517,180],[535,180]],"earth"),
  walk("디아크광장",9.8,[[458,196],[438,195],[420,192],[402,202],[405,219],[421,248],[437,282],[452,320],[465,350],[467,371],[465,382],[467,395]],"granite"),
  walk("",6.4,[[421,248],[423,284],[437,333],[452,363],[465,382]],"granite"),
  walk("",6.8,[[437,333],[442,339],[477,339]],"granite"),
  walk("",5.4,[[452,363],[419,349],[413,341]],"granite"),
  walk("",4.2,[[555,335],[548,331],[540,328],[529,332]],"granite")
];
// Share the actual vertex at joins, rather than rounded coordinates
// that only appear to touch when the map is zoomed out.
const junctions=new Map();
for(const road of westRoads)if(road.points[0].x< -11000){
  for(const p of road.points)junctions.set(Math.round(p.x)*10000+Math.round(p.z),p);
}
for(const path of leveePaths)path.points=path.points.map(p=>junctions.get(p.x*10000+p.z)??p);
// Paint crests as a continuous asphalt path with a narrow shoulder and
// centre stripe. Preserve the raw surveyed connections for the map graph.
export function riverRoads(){
  const roads=westRoads.map(r=>{
    if(r===cycle)return {...r,width:7.2,finish:"cycle"};
    if(r.name==="강정본길"&&r.kind==="alley"){
      const i=r.points.findIndex(p=>p.x===-11984.6&&p.z===2919);
      if(i>0){
        const points=r.points.slice(),a=points[i-1],b=points[i];
        const driveway={x:-11966,z:a.z+(b.z-a.z)*(-11966-a.x)/(b.x-a.x)};
        points.splice(i,0,driveway);
        return {...r,points,cafeDriveway:driveway};
      }
    }
    const a=r.points[0];
    if(r.kind!=="walk"||r.bridge||a.x<-11900||a.x>-11420||a.z<3090||a.z>3410)return r;
    return {...r,width:r.points.length===23&&a.x>-11465?6.5:3.2,finish:"granite"};
  });
  const entry=roads.find(r=>r.cafeDriveway)?.cafeDriveway;
  if(entry)roads.push({name:"물결창 주차장",kind:"alley",width:6,lanes:{highway:"service"},
    points:[entry,{x:entry.x,z:2943.6},{x:-11974,z:2943.6}],forecourt:true});
  return roads.concat(leveePaths);
}
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>(t=clamp(t),t*t*(3-2*t));
// Constant batter between rounded shoulders. A cubic across the whole
// slope made even short crossing paths too steep for a two-seat cart.
function batter(t){
  if(t<=0)return 0;
  if(t>=1)return 1;
  const r=.125;
  if(t<r)return t*t/(2*r*(1-r));
  if(t>1-r)return 1-(1-t)**2/(2*r*(1-r));
  return (t-r*.5)/(1-r);
}
// Index the river edge and crest once. Height sampling needs only nearby
// segments, even when an entire group of fine terrain tiles streams in.
const grid=new Map(),key=(u,v)=>u*512+v;
function index(a,b,water){
  const X=a.x+12000,Z=a.z-3000,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  if(len<.01)return;
  const radius=water?15:195;
  const seg={X,Z,dx:dx/len,dz:dz/len,len,water};
  for(let i=Math.floor((X+Math.min(0,dx)-radius)/40);i<=Math.floor((X+Math.max(0,dx)+radius)/40);i++){
    for(let j=Math.floor((Z+Math.min(0,dz)-radius)/40);j<=Math.floor((Z+Math.max(0,dz)+radius)/40);j++){
      const k=key(i,j);
      if(!grid.has(k))grid.set(k,[]);
      grid.get(k).push(seg);
    }
  }
}
for(let i=1;i<crown.length;i++)index(crown[i-1],crown[i],false);
for(const area of westParks){
  if(area.kind!=="river")continue;
  const p=area.points;
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length];
    if(Math.min(a.x,b.x)>-11260||Math.max(a.x,b.x)<-12100||Math.min(a.z,b.z)>3650||Math.max(a.z,b.z)<2820)continue;
    index(a,b,true);
  }
}
export const atLevee=(x,z)=>x>=-12065&&x<=-11320&&z>=2848&&z<=3545;
export function leveeGrade(x,z,ground){
  const u=x+12000,v=z-3000;
  // Rise on the approach, between the two parking courts, rather than
  // tilting the courts or creating a step at the museum doors.
  const lift=ease((v+152)/109);
  const apron=ease((u-68)/73)*lift*ease((575-u)/45)*ease((431-v)/25);
  const base=ground+(crestLevel-ground)*apron;
  const cells=grid.get(key(Math.floor(u/40),Math.floor(v/40)));
  if(!cells)return base;
  let nearest=1e9,sign=1,bank=225;
  for(const e of cells){
    const a=u-e.X,b=v-e.Z,t=Math.max(0,Math.min(e.len,a*e.dx+b*e.dz));
    const d=(a-t*e.dx)**2+(b-t*e.dz)**2;
    if(e.water){if(d<bank)bank=d;continue;}
    if(d<nearest){nearest=d;sign=e.dx*b-e.dz*a>0?1:-1;}
  }
  const along=sign*Math.sqrt(nearest);
  // Flat top for the two separate carriageways. A grass batter then
  // descends to a narrow maintenance path with a second drop to the reeds.
  const climb=ease((u-28)/114)*lift;
  const top=-26+(crestLevel+26)*climb;
  const shoulder=4.9,foot=18.5;
  const edge=batter((along-shoulder)/(foot-shoulder));
  const low=-31.37-.69*ease((along-25)/45)+.15*Math.sin(.057*u+.025*v)*ease((along-24)/19);
  const land=top+(low-top)*edge;
  const height=-33+(land+33)*ease(Math.sqrt(bank)/13);
  // Lift the entire dry apron together with the crest: no trench between
  // the promenade, the museum and car park. Keep the opposite bank intact.
  const mix=ease((u+65)/63)*ease((680-u)/40)*lift*ease((545-v)/45)*
    ease((180-Math.abs(along))/38)*ease((along+55)/27);
  const inland=ground+(base-ground)*ease((30-along)/25);
  return inland+(height-inland)*mix;
}
