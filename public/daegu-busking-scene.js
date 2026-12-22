import * as T from "three";
import {parts} from "./travel-parts.js";
import {guitarMotion} from "./daegu-busking.js";
import {riverStage} from "./river-busking.js";
import {surfaceAt} from "./daegu-art-grid.js";

// The riverside deck shares the performer's ground reference. A single
// static batch includes the planks, staggered backdrop and speaker boxes.
export function buildBandstand(parent){
  const {x,z}=riverStage,kit=parts(T),block=new T.BoxGeometry(),disk=new T.CircleGeometry(1,16);
  const plank=(col,x,y,z,w,h,d)=>kit.add(block,col,x,y,z,w,h,d);
  plank(0x6a493b,0,-.09,0,6.54,.58,3.62);
  for(let i=0;i<18;i++)plank(i%3===1?0xc58d5c:0xb58053,0,.22,-1.7+i*.2,6.58,.04,.193);
  plank(0xb27c54,0,.045,1.99,3.8,.15,.38);
  for(let i=-17;i<=17;i++){
    const h=2.18+.24*Math.cos(i*.35)+.19*Math.sin(i*.48);
    plank(i%2?0x976040:0xba8254,i*.178,h/2+.24,-1.62,.15,h,.075);
    if(i%2)kit.add(disk,0xffe7ac,i*.178,h+.035,-1.575,.054,.054);
  }
  for(const side of [-1,1]){
    const x=side*2.49;
    plank(0x1b2630,x,.69,.71,.62,.90,.51);
    for(const [h,r] of [[.535,.233],[.941,.138]]){
      kit.add(disk,0x8a9198,x,h,.97,r,r);
      kit.add(disk,0x11161c,x,h,.974,r*.9,r*.9);
      kit.add(disk,0x3b4148,x,h,.977,r*.34,r*.34);
    }
  }
  plank(0x24262a,.22,.94,.50,.024,1.40,.024);
  plank(0x25282c,.22,.265,.50,.26,.045,.26);
  plank(0x191d23,.22,1.65,.43,.058,.058,.17);
  plank(0x8c99a0,.22,1.65,.33,.078,.076,.063);
  const mesh=new T.Mesh(kit.finish(),new T.MeshStandardMaterial({vertexColors:true,roughness:.77}));
  block.dispose();disk.dispose();
  mesh.name="강정보 강변무대";mesh.position.set(x,surfaceAt(x,z),z);
  mesh.visible=false;parent.add(mesh);
  return camera=>{mesh.visible=(camera.position.x-x)**2+(camera.position.z-z)**2<260**2;};
}

// Build a bound, double-bout acoustic once. Its top, strings, fretboard
// and hardware share a single static draw with per-vertex materials.
let instrument;
function guitar(){
  const kit=parts(T),slab=new T.BoxGeometry(),disc=new T.CircleGeometry(1,32);
  const body=new T.Shape();
  body.moveTo(-.253,0);
  body.bezierCurveTo(-.253,.172,-.131,.222,-.025,.164);
  body.bezierCurveTo(.067,.114,.074,.151,.151,.149);
  body.bezierCurveTo(.214,.147,.24,.076,.24,0);
  body.bezierCurveTo(.24,-.076,.214,-.147,.151,-.149);
  body.bezierCurveTo(.074,-.151,.067,-.114,-.025,-.164);
  body.bezierCurveTo(-.131,-.222,-.253,-.172,-.253,0);
  const top=new T.ShapeGeometry(body,9);
  const wood=new T.ExtrudeGeometry(body,{depth:.098,bevelSegments:2,bevelThickness:.006,bevelSize:.006,curveSegments:9});
  kit.add(wood,0x783a24,0,0,-.049);
  kit.add(top,0xffefbf,0,0,.0555,1.012,1.014);
  kit.add(top,0x834223,0,0,.056,.987,.981);
  kit.add(top,0xf6b459,0,0,.0568,.97,.96);
  for(const [r,tint,z] of [[.068,0x68371f,.0575],[.064,0xf5dfad,.058],[.059,0x7f4121,.0585],[.053,0x291a1b,.059]])
    kit.add(disc,tint,.071,0,z,r,r);
  const pick=new T.Shape();
  pick.moveTo(-.073,-.055);pick.bezierCurveTo(-.061,-.113,.056,-.114,.128,-.058);
  pick.bezierCurveTo(.027,-.081,.007,-.009,-.073,-.055);
  kit.add(new T.ShapeGeometry(pick,10),0x843b2c,0,0,.058);
  kit.add(slab,0x643426,.416,0,.026,.399,.065,.052);
  kit.add(slab,0x382321,.379,0,.056,.45,.073,.015);
  kit.add(slab,0x603225,.666,0,.035,.134,.093,.044,0,.11);
  kit.add(slab,0x351e19,-.106,0,.063,.038,.139,.013);
  kit.add(slab,0xffdfb0,-.096,0,.071,.005,.077,.005);
  kit.add(slab,0xffdfb0,.60,0,.066,.009,.077,.01);
  for(let i=1;i<=17;i++){
    const x=.60-.696*(1-2**(-i/12));
    kit.add(slab,0xc6aa83,x,0,.064,.0025,.073,.002);
    if([3,5,7,9,12].includes(i))kit.add(disc,0xffefd3,x+.011,0,.065,.005,.005);
  }
  for(let i=0;i<6;i++){
    const y=(i-2.5)*.0105,x=.626+i%3*.039;
    kit.add(slab,i<3?0xe9bd7f:0xf5e1c7,.25,y,.072,.702,.0018,.0016);
    kit.add(slab,0xe5bc7d,x,i<3?-.052:.052,.036,.018,.032,.017);
    kit.add(disc,0xffdea5,x,i<3?-.027:.027,.064,.008,.008);
  }
  const mesh=new T.Mesh(kit.finish(),new T.MeshStandardMaterial({vertexColors:true,roughness:.52}));
  mesh.name="김광석길 통기타";
  return mesh;
}

const contact=new T.Vector3(),fret=[.412,.466,.496,.443,.527,.481];
export function poseBusker(player,model,clock,walkers){
  const ride=player.daeguRide;
  if(ride?.kind!=="busking"){
    if(model.acoustic)model.acoustic.visible=false;
    return;
  }
  if(!model.acoustic){
    instrument??=guitar();
    model.acoustic=instrument.clone();model.chest.add(model.acoustic);
  }
  const tool=model.acoustic,{phase,strike,chord}=guitarMotion(ride,clock);
  const sway=Math.sin(phase*Math.PI/4),pulse=Math.sin(phase*Math.PI);
  tool.visible=true;tool.position.set(-.126,.151+.008*pulse,.277);
  tool.rotation.set(-.093,-.034,.249+.019*sway);
  tool.updateMatrix();
  model.chest.rotation.y+=.037*sway;
  model.chest.rotation.z+=.022*sway;
  model.headJoint.rotation.x+=.065+.045*pulse;
  model.headJoint.rotation.y+=.104-.11*sway;
  if(model.umbrella)model.umbrella.visible=false;
  if(model.parcel)model.parcel.visible=false;
  if(model.tray)model.tray.visible=false;
  // Both targets live in the guitar frame. Rotate the instrument first
  // so the pick crosses the rosette and the fretting hand tracks the neck.
  contact.set(.047+.009*sway,.036*pulse+.062*strike,.098).applyMatrix4(tool.matrix);
  walkers.gripTool(model,0,contact);
  const previous=guitarMotion(ride,clock-147).chord;
  const t=Math.min(1,phase%8*300/147);
  contact.set(fret[previous]+(fret[chord]-fret[previous])*t*t*(3-2*t),-.017,.057).applyMatrix4(tool.matrix);
  walkers.gripTool(model,1,contact);
}
