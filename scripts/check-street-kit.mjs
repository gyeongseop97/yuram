// 모든 도시가 함께 쓰는 거리 단면(street-kit.js)과 경주·포항의 연석 구간을 확인한다.
import assert from "node:assert/strict";
import {streetNetwork,lineSections,boundaryLines,kerbContact,sweepKerbs,ribbon,lineRuns,kerbHeight,gutter,stoneWidth} from "../public/street-kit.js";
import {districtKerbs,ribbonKerbs,seoulKerbHeight} from "../public/seoul-kerbs.js";
import {groundIndex} from "../public/ground-index.js";
import {westSurfaces} from "../public/west-district-data.js";
import {stationSurfaces} from "../public/station-data.js";
import {bukchonPaths} from "../public/bukchon-layout.js";
import {bukchonBusRoads} from "../public/sejong-bus.js";
import {gyeongjuStreets,streetLevels} from "../public/gyeongju-streets.js";
import {pohangStreets,roadLevel,landLevel,walkTop,platformTop,seafront} from "../public/pohang-streets.js";

const near=(a,b,slack=1e-6)=>Math.abs(a-b)<slack;

// ── 곧은 길 하나: 양쪽에 측구·연석·보도가 끝에서 끝까지 선다 ───────────────
{
 const road={kind:"street",width:8,points:[{x:0,z:0},{x:60,z:0}]};
 const net=streetNetwork([road]),sections=net.kerbs({paved:()=>2});
 assert.equal(net.chains.length,1);
 assert.equal(sections.filter(s=>s.side===1).length>0&&sections.filter(s=>s.side===-1).length>0,true,"연석은 길 양쪽에 선다");
 for(const s of sections)for(const p of [s.a,s.b]){
  assert.ok(near(Math.abs(p.z),4+gutter,1e-9),"연석 앞면은 차도 가장자리에서 측구 폭만큼 떨어진다");
  assert.ok(p.h>=0&&p.h<=kerbHeight+1e-9);
 }
 // 길의 양 끝에서는 차도 높이까지 내려가고, 가운데는 제 높이다.
 const rise=kerbContact(sections);
 assert.ok(near(rise(30,4+gutter+.14),kerbHeight,1e-9),"연석 윗면");
 assert.ok(near(rise(30,4+gutter+1.2),kerbHeight,1e-9),"보도 면");
 assert.equal(rise(30,0),0,"차도 한가운데");
 assert.equal(rise(30,4+gutter+2.4),0,"보도 뒤끝 바깥");
 assert.ok(rise(.4,4+gutter+1)<kerbHeight*.5,"길 끝의 경사 구간");
 // 곧은 구간은 합쳐져 30 m를 넘지 않는 몇 토막만 남는다.
 assert.ok(sections.length<=12,`곧은 길의 구간 수 ${sections.length}`);
 const {stone,walk}=sweepKerbs(sections,()=>0,{flat:true});
 for(const part of [stone,walk]){
  assert.equal(part.position.length%3,0);
  assert.equal(part.uv.length/2,part.position.length/3);
  assert.equal(part.color.length,part.position.length);
  assert.equal(part.index.length%3,0);
  assert.ok(Math.max(...part.index)<part.position.length/3);
  assert.ok(part.position.every(Number.isFinite));
 }
 const band=ribbon(net.chains[0],half=>[-half,half]);
 assert.equal(band.length,1);
 assert.deepEqual(band[0].map(p=>p.map(n=>Math.round(n*1000)/1000)),[[0,-4],[0,4],[60,-4],[60,4]]);
 const dashes=lineRuns(net.chains[0],0,.12,{dash:3,gap:5});
 assert.equal(dashes.length,8,"3 m 점선과 5 m 간격");
}

// ── 세 갈래 길: 맞은편 연석은 이어지고, 들어오는 쪽만 열린다 ───────────────
{
 const through={kind:"street",width:8,points:[{x:-40,z:0},{x:40,z:0}]};
 const stem={kind:"street",width:6,points:[{x:0,z:0},{x:0,z:40}]};
 const net=streetNetwork([through,stem]),sections=net.kerbs({paved:()=>2});
 const rise=kerbContact(sections);
 assert.ok(near(rise(0,-(4+gutter+.14)),kerbHeight,1e-9),"맞은편 연석은 끊기지 않는다");
 assert.equal(rise(0,4+gutter+.14),0,"들어오는 길의 어귀는 열려 있다");
 assert.ok(near(rise(20,4+gutter+.14),kerbHeight,1e-9),"어귀에서 떨어진 곳은 다시 제 높이");
 const [start]=net.trim(stem);
 assert.ok(start&&near(start.s,4,.02),"들어오는 길은 큰길 가장자리에서 끝난 것으로 본다");
 // 연석과 보도는 어느 차도 안으로도 들어가지 않는다.
 for(const s of sections)for(const p of [s.a,s.b])for(const v of [0,p.width]){
  assert.ok(net.space(p.x+p.nx*v,p.z+p.nz*v)>-.02,"차도 안의 연석");
 }
}

// ── 머리핀처럼 꺾이는 길: 안쪽 연석이 다음 변의 차도로 들어가지 않는다 ─────
{
 const road={kind:"street",width:6,points:[{x:0,z:0},{x:40,z:0},{x:20,z:34.64}]};
 const net=streetNetwork([road]),sections=net.kerbs({paved:()=>2}),rise=kerbContact(sections);
 assert.equal(net.chains[0].sharp.length,1,"120° 꺾임");
 // 두 변의 차도 안쪽(가장자리에서 0.3 m 안)을 촘촘히 훑는다.
 for(const [a,b] of [[road.points[0],road.points[1]],[road.points[1],road.points[2]]]){
  const len=Math.hypot(b.x-a.x,b.z-a.z),dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
  for(let along=1;along<len-1;along+=.5)for(let across=-2.7;across<=2.7;across+=.3){
   assert.equal(rise(a.x+dx*along-dz*across,a.z+dz*along+dx*across),0,`차도 안의 연석 (${along}, ${across})`);
  }
 }
 // 꺾이는 점에서 떨어진 곳은 양쪽 모두 제 높이로 선다.
 for(const side of [-1,1])assert.ok(near(rise(12,side*(3+gutter+.14)),kerbHeight,1e-9));
}

// ── 이미 정해진 연석선 ─────────────────────────────────────────────────────
{
 const sections=lineSections([{x:0,z:0},{x:20,z:0}],{side:1,height:.04});
 const rise=kerbContact(sections);
 assert.ok(near(rise(10,stoneWidth/2),.04,1e-9));
 assert.equal(rise(10,-.5),0);
}

// ── 면 경계의 연석선(서울) ─────────────────────────────────────────────────
{
 // 40×10 m 차도 위아래로 보도가 있고, x 18–22 m 는 횡단보도로 열려 있다. 양 끝은 지도 밖이다.
 const ring=[{x:0,z:0},{x:40,z:0},{x:40,z:10},{x:0,z:10}];
 const sort=(x,z)=>x<0||x>40?null:z>0&&z<10?"road":x>18&&x<22?"gap":z>-3&&z<13?"walk":null;
 const lines=boundaryLines([ring],sort);
 assert.equal(lines.length,4,"횡단보도 양쪽으로 네 줄");
 for(const line of lines){
  assert.ok(near(line.length,18,1e-6),"한 줄의 길이");
  // 보도는 차도 바깥쪽이다: 위쪽 변에서는 북쪽(-z), 아래쪽 변에서는 남쪽(+z).
  const [a,b]=line.points,nz=(b.x-a.x)*line.side;
  assert.equal(Math.sign(nz),a.z<5?-1:1,"보도가 놓이는 쪽");
 }
 // 고리의 방향이 반대여도 같은 결과.
 assert.equal(boundaryLines([[...ring].reverse()],sort).length,4);
 // 차로 사이의 가는 쐐기(0.4 m)에는 마주 보는 연석을 세우지 않는다.
 const sliver=(x,z)=>z>0&&z<10||z<-.4&&z>-10?"road":z<=0&&z>=-.4?"walk":null;
 assert.equal(boundaryLines([ring],sliver).length,0,"가는 쐐기");
 // 끝이 열린 선은 처음과 끝을 잇지 않는다.
 const open=boundaryLines([[{x:0,z:0},{x:40,z:0}]],sort,{open:true});
 assert.equal(open.length,2);
}
function auditSeoul(name,sections,walk,least,most){
 let length=0,off=0;
 for(const s of sections){
  length+=s.b.u-s.a.u;
  assert.ok(s.verge&&s.top<=seoulKerbHeight+1e-9,`${name}: 낮은 연석만 선다`);
  // 연석 돌은 보도 쪽에, 측구는 차도 쪽에 놓인다.
  const x=(s.a.x+s.b.x)/2,z=(s.a.z+s.b.z)/2,nx=(s.a.nx+s.b.nx)/2,nz=(s.a.nz+s.b.nz)/2;
  if(!walk(x+nx*.2,z+nz*.2)||walk(x-nx*.25,z-nz*.25))off++;
 }
 assert.ok(off<=sections.length*.02,`${name}: 보도 밖에 선 연석 ${off}/${sections.length}`);
 assert.ok(length>least&&length<most,`${name}: 연석 길이 ${Math.round(length)} m`);
 return Math.round(length);
}
const seoul={};
for(const [name,surfaces,least,most] of [["서촌",westSurfaces,2000,3200],["서울역",stationSurfaces,9500,14500]]){
 const ground=groundIndex(surfaces),walked=new Set(["path","stone","verge","grass","grove"]);
 seoul[name]=auditSeoul(name,districtKerbs(surfaces,ground,{height:.07}),(x,z)=>walked.has(ground(x+300,z+225)),least,most);
}
{
 const inside=(x,y,ring)=>{
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const a=ring[i],b=ring[j];
   if((a.y>y)!==(b.y>y)&&x<a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y))hit=!hit;
  }
  return hit;
 };
 const sections=ribbonKerbs(bukchonPaths,{extraRoads:bukchonBusRoads,verges:["삼청로","청와대로","율곡로"]});
 const crossings=bukchonPaths.filter(path=>path.kind==="crosswalk"),roads=bukchonPaths.filter(path=>path.kind==="road");
 let length=0;
 for(const s of sections){
  length+=s.b.u-s.a.u;
  if(Math.min(s.a.h,s.b.h)<.05)continue;
  const x=(s.a.x+s.b.x)/2+300,y=(s.a.z+s.b.z)/2+225;
  assert.ok(!crossings.some(path=>inside(x,y,path.outline)),`북촌: 횡단보도를 막은 연석 (${x.toFixed(1)}, ${y.toFixed(1)})`);
 }
 // 삼청로와 청와대로의 갈림목(팔판동 삼거리)은 차가 지나가도록 비어 있다.
 for(const s of sections){
  const x=(s.a.x+s.b.x)/2+300,y=(s.a.z+s.b.z)/2+225;
  assert.ok(!(x>769&&x<779&&y>-1482&&y<-1462),`북촌: 갈림목을 막은 연석 (${x.toFixed(1)}, ${y.toFixed(1)})`);
 }
 assert.ok(length>2600&&length<3900,`북촌: 연석 길이 ${Math.round(length)} m`);
 assert.ok(roads.length>=4);
 seoul.북촌=Math.round(length);
}

// ── 도시별 구간 ────────────────────────────────────────────────────────────
function audit(name,{net,sections,rise},top){
 assert.ok(sections.length>500,`${name}: 구간 ${sections.length}개`);
 let length=0,full=0;
 for(const s of sections){
  const run=s.b.u-s.a.u;
  assert.ok(run>0&&run<=30.001,`${name}: 구간 길이 ${run}`);
  length+=run;
  if(s.a.h>=s.top-.001&&s.b.h>=s.top-.001)full+=run;
  for(const p of [s.a,s.b]){
   assert.ok([p.x,p.z,p.nx,p.nz,p.h,p.width].every(Number.isFinite),`${name}: 구간 값`);
   assert.ok(p.h>=0&&p.h<=s.top+1e-9,`${name}: 연석 높이 ${p.h}`);
   assert.ok(p.width>=.2,`${name}: 보도 폭 ${p.width}`);
  }
 }
 assert.ok(full/length>.6,`${name}: 제 높이로 선 연석 ${(100*full/length).toFixed(0)}%`);
 // 연석이 다른 차도 위로 올라서지 않는다. 자기 길은 폭이 바뀌는 구간에서 넓은 쪽으로 재므로 빼고 본다.
 let inside=0;
 for(const s of sections){
  const x=(s.a.x+s.b.x)/2+(s.a.nx+s.b.nx)/2*.14,z=(s.a.z+s.b.z)/2+(s.a.nz+s.b.nz)/2*.14,line=net.line(s.road);
  if(Math.min(s.a.h,s.b.h)>.02&&net.space(x,z,other=>other.line===line)<-.02)inside++;
 }
 assert.equal(inside,0,`${name}: 차도 안에 선 연석 ${inside}곳`);
 // 가장 높이 올라서는 곳이 그 도시의 보도 높이와 맞는다.
 let peak=0;
 for(const s of sections){
  const x=(s.a.x+s.b.x)/2+(s.a.nx+s.b.nx)/2*.14,z=(s.a.z+s.b.z)/2+(s.a.nz+s.b.nz)/2*.14;
  peak=Math.max(peak,rise(x,z));
 }
 assert.ok(near(peak,top,.012),`${name}: 가장 높은 보도 ${peak} (기대 ${top})`);
 return {length:Math.round(length),sections:sections.length,chains:net.chains.length};
}
const gyeongju=gyeongjuStreets(),pohang=pohangStreets();
const g=audit("경주",gyeongju,streetLevels.street+kerbHeight+.005);
const p=audit("포항",pohang,platformTop-landLevel);
assert.ok(near(walkTop,roadLevel+kerbHeight+.005));
// 포항: 해변 산책로 쪽은 보도를 올리지 않고 경계석만 세운다.
const coastal=pohang.sections.filter(s=>seafront((s.a.x+s.b.x)/2+s.a.nx*1.2,(s.a.z+s.b.z)/2+s.a.nz*1.2));
assert.ok(coastal.length>20&&coastal.every(s=>s.verge),"해변 쪽 경계석");
// 포항: 정류장 승강장 위와 차도 위의 높이.
for(const platform of pohang.platforms){
 const on=platform.at(0,(platform.from+platform.to)/2),road=platform.at(0,0);
 assert.ok(near(pohang.rise(on.x,on.z),platformTop-landLevel),`${platform.stop.name} 승강장`);
 assert.equal(pohang.rise(road.x,road.z),0,`${platform.stop.name} 앞 차도`);
}
// 꺾인 꼭짓점은 곡선으로 편다: 30° 꺾임이 여러 작은 꺾임으로 나뉘고, 가운데 선은 0.6 m 넘게 옮겨 가지 않는다.
// 다른 길이 만나는 꼭짓점과 모퉁이(64° 이상)는 제자리에 둔다.
{
 const bend=[{x:0,z:0},{x:60,z:0},{x:60+52,z:30}],corner=[{x:200,z:0},{x:260,z:0},{x:260,z:60}];
 const turns=line=>line.points.slice(1,-1).map((b,i)=>{
  const a=line.points[i],c=line.points[i+2];
  const u=Math.hypot(b.x-a.x,b.z-a.z),v=Math.hypot(c.x-b.x,c.z-b.z);
  return Math.acos(Math.max(-1,Math.min(1,((b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z))/(u*v))))*180/Math.PI;
 });
 const off=(p,line)=>Math.min(...line.slice(1).map((b,i)=>{
  const a=line[i],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));
  return Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);
 }));
 const road=points=>({kind:"street",width:8,points});
 const soft=streetNetwork([road(bend),road(corner)]),[curved,square]=soft.chains;
 assert.ok(curved.points.length>=6&&Math.max(...turns(curved))<7.5,"30° 꺾임을 곡선으로 폄");
 assert.ok(Math.max(...curved.points.map(p=>off(p,bend)))<=.6+1e-6,"가운데 선은 0.6 m 안에서만 움직임");
 assert.equal(square.points.length,3,"직각 모퉁이는 그대로");
 // 꺾인 점에서 골목이 갈라지면 그 점은 교차점이므로 옮기지 않는다.
 const forked=streetNetwork([road(bend.slice(0,2)),road(bend.slice(1)),{kind:"lane",width:4,points:[bend[1],{x:60,z:-40}]}]);
 assert.ok(forked.chains.every(line=>line.points.length===2||line.points.some(p=>p.x===60&&p.z===0)),"교차점은 제자리");
 assert.equal(streetNetwork([road(bend)],{curve:false}).chains[0].points.length,3,"curve:false 는 자료 그대로");
}
// 경주: 차도 한가운데는 평지, 보도 위는 연석 높이.
assert.equal(gyeongju.rise(155.3,-310),0,"계림로 차도");
console.log(`Street kit: 경주 ${g.chains}줄 ${g.sections}구간 ${g.length} m, 포항 ${p.chains}줄 ${p.sections}구간 ${p.length} m 의 연석과 보도 높이 확인. `+
 `서울 경계 연석 ${Object.entries(seoul).map(([name,length])=>`${name} ${length} m`).join(", ")}.`);
