import assert from "node:assert/strict";
import {createCoastPlay} from "../public/coast-play.js";
import {paragliderSite as site,launchHeading,flightSurface,launchGlider,flyGlider,glideCurrents} from "../public/coast-paragliding.js";
import {glideWindSpeed,validGlidePose} from "../public/glide-pose.js";
import {coastPoint,seaPoint} from "../public/region-coordinates.js";
import {coastWalkable} from "../public/coast-region.js";
import {inventoryAction,belongings} from "../public/walk-inventory.js";
import {plushItems} from "../public/plush-items.js";
import {inWater,promenade,shore} from "../public/pohang-layout.js";
import {inPark} from "../public/space-walk-layout.js";

const pointAt=meters=>({x:site.start.x+meters*site.forward.x,z:site.start.z+meters*site.forward.z});
function exercise({pitch=0,after=0,steer=0,hz=60}={}){
  let time=10000;
  const view={pan:0},session={id:"guest"},me={...coastPoint(site.rental),coast:{mode:"walk",board:false}};
  const play=createCoastPlay({me,visit:()=>session,view:()=>view,now:()=>time,changed(){},reset(){},notice(){},
    manageGlider:action=>assert.equal(inventoryAction(me,{action,kind:"paraglider"},time),undefined),
    request:async()=>({ok:true,json:async()=>({boat:play.boat,people:[]})})});
  function rent(){
    assert(play.menu().actions.has("paraglider"));play.trigger("paraglider");
  }
  rent();assert.equal(me.coast.paraglider,true);assert.equal(view.pan,launchHeading);
  assert.equal(me.plushBack,"paraglider");rent();assert(!me.coast.paraglider);rent();
  function run(to,running=true){
    Object.assign(me,coastPoint(site.start),{running});
    for(let meters=.1;meters<=to+.001;meters+=.1){
      const from={...me};Object.assign(me,coastPoint(pointAt(meters)));time+=15;
      play.afterMove(undefined,from);
    }
  }
  run(22,false);assert(!play.startJump(),"walking cannot launch");
  run(12);assert(!play.startJump(),"early jump stays a normal jump");
  run(22);me.running=false;play.tick(1/hz,[0,0]);assert(!play.startJump(),"a stopped pilot cannot launch");
  run(22);time+=2500;assert(!play.startJump(),"an old run-up cannot launch");
  run(22);assert.equal(inventoryAction(me,{action:"remove",kind:"paraglider",wear:"plushBack"},time),undefined);
  assert(!play.startJump(),"a glider in the bag cannot launch");
  assert.equal(inventoryAction(me,{action:"wear",kind:"paraglider",remaining:1,index:0,wear:"plushBack"},time),undefined);
  run(22);assert(play.startJump(),"a running jump at the edge opens the wing");
  assert(play.locked()&&!play.canJumpHere()&&play.menu().actions.size===0);
  let t=0,firstContact,previousLanding=-1,sawApproach=false;
  for(;t<150&&me.coast.mode==="glide";t+=1/hz){
    time+=1000/hz;play.tick(1/hz,[t<1?steer:0,t>=after?pitch:0]);
    const g=me.coast.glide;
    if(!g)continue;
    assert(validGlidePose(g));
    if(g.approach>.45&&g.landing==null)sawApproach=true;
    if(g.landing!=null){
      firstContact??={t,...seaPoint(me)};
      assert(g.landing>=previousLanding);previousLanding=g.landing;
      assert.equal(g.water,inWater(seaPoint(me))&&!inPark(seaPoint(me)));
    }
    assert(g.height>=flightSurface(seaPoint(me))-(g.water?1.04:.01));
  }
  assert(t<150);assert(!play.locked());assert.equal(me.coast.glide,undefined);
  assert(me.coast.paraglider);assert(coastWalkable(me.x,me.y,true));
  const p=seaPoint(me);
  assert(sawApproach&&t-firstContact.t>=1.28&&previousLanding>.96);
  if(!pitch&&!steer||me.coast.mode==="swim")assert(Math.hypot(p.x-firstContact.x,p.z-firstContact.z)>.5);
  assert.equal(me.coast.mode,inWater(p)?"swim":"walk");
  return {...p,mode:me.coast.mode,t,heading:me.heading};
}
function gearTest(){
  const toy=Object.keys(plushItems)[0],glider={kind:"paraglider",remaining:1,started:0};
  const a={...coastPoint(site.rental),coast:{mode:"walk"},plushBack:toy,bag:[]};
  const act=(action,fields={})=>inventoryAction(a,{kind:"paraglider",action,...fields},1000);
  assert.equal(act("rentGlider"),undefined);assert.equal(a.bag[0].kind,toy);
  assert(act("rentGlider"));assert.equal(act("remove",{wear:"plushBack"}),undefined);
  assert(!a.coast.paraglider);assert.deepEqual(belongings(a).bag[1],glider);
  assert(act("hold",{index:1,remaining:1,slot:"item"}));assert(act("wear",{index:1,remaining:1,wear:"plushHead"}));
  assert.equal(act("wear",{index:1,remaining:1,wear:"plushBack"}),undefined);
  a.coast.mode="glide";assert(act("remove",{wear:"plushBack"}));assert(act("wear",{kind:toy,index:0,remaining:1,wear:"plushBack"}));
  a.coast.mode="walk";assert.equal(act("wear",{kind:toy,index:0,remaining:1,wear:"plushBack"}),undefined);
  assert.deepEqual(a.bag,[glider]);assert.equal(a.coast.paraglider,false);
  assert.equal(act("returnGlider"),undefined);assert.equal(a.plushBack,toy);assert.deepEqual(a.bag,[]);
  a.bag=Array.from({length:15},()=>({kind:toy,remaining:1,started:0}));assert(act("rentGlider"));assert.equal(a.plushBack,toy);
  a.plushBack=null;assert.equal(act("rentGlider"),undefined);assert(act("remove",{wear:"plushBack"}));assert.equal(a.plushBack,"paraglider");
}
gearTest();
const beach=exercise(),slowFrames=exercise({hz:20}),brake=exercise({pitch:1}),dive=exercise({pitch:-1}),splash=exercise({pitch:-1,after:26}),turn=exercise({steer:1});
assert(beach.x>promenade(beach.z)&&beach.x<shore(beach.z),"a hands-off route reaches Yeongildae sand");
assert(Math.hypot(beach.x-slowFrames.x,beach.z-slowFrames.z)<1.5,"same landing at 20 and 60 FPS");
assert(brake.t>beach.t&&dive.t<beach.t/2);assert.equal(dive.mode,"walk");assert.equal(splash.mode,"swim");
assert(Math.abs(turn.heading-launchHeading)>15);
// Fly from the launch to the near thermal, circle, then cross straight into the sinking air.
const f=launchGlider(pointAt(22)),[thermal,sink]=glideCurrents;
function steerTo(dx,dz){
  const wanted=Math.atan2(dx,-dz)*180/Math.PI;
  return Math.max(-1,Math.min(1,((wanted-f.heading+540)%360-180)/22));
}
let minSink=0,maximum=f.height;
for(let i=0;i<60*200;i++){
  const dx=f.x-thermal.x,dz=f.z-thermal.z,dist=Math.hypot(dx,dz);
  const radial=(20-dist)/15;
  const steer=steerTo(-dz+dx*radial,dx+dz*radial);
  assert(!flyGlider(f,1/60,steer,.4),"pilot can circle for over three minutes without automatic landing");
  maximum=Math.max(maximum,f.height);assert(validGlidePose(f));
}
assert(maximum>100&&f.height>95,"circling gains and sustains altitude");
const high=f.height;
for(let i=0;i<60*15;i++){
  const steer=steerTo(sink.x-f.x,sink.z-f.z);
  if(flyGlider(f,1/60,steer,-.3))break;
  minSink=Math.min(minSink,f.wind);
}
assert(minSink< -1.5&&f.height<high-12,"the pilot can leave lift and descend in the nearby downdraft");
function trim(steer,stick){
  const p={...launchGlider(site.lip),height:130,age:2};
  for(let i=0;i<300;i++)flyGlider(p,1/60,steer,stick);
  assert(validGlidePose(p));
  return p;
}
const level=trim(0,0),halfDive=trim(0,-.5),fullDive=trim(0,-1),pull=trim(0,1),bank=trim(1,0);
assert(pull.pitch<0&&halfDive.pitch>0&&fullDive.pitch>halfDive.pitch);
assert(pull.speed<level.speed&&bank.speed<level.speed&&level.speed<halfDive.speed&&halfDive.speed<fullDive.speed);
assert.equal(glideWindSpeed(0,0),0);
assert(glideWindSpeed(bank.speed,0)<glideWindSpeed(level.speed,0)&&glideWindSpeed(level.speed,0)<glideWindSpeed(0,fullDive.speed));
console.log("Trim speeds km/h (pull, bank, level, half dive, full dive):",[pull,bank,level,halfDive,fullDive].map(p=>Math.round(p.speed*3.6)));
console.log("Rental, run-up, turning, sustained thermalling, downdraft, beach, park and water landings passed. Peak:",maximum.toFixed(1),"m.");
