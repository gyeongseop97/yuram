import {profile} from "./model-profiles.js";
import {parts} from "./travel-parts.js";
import * as T from "three";
import {hillFloor} from "./space-walk-layout.js";
import {paragliderSite} from "./coast-paragliding.js";
import {breaststroke,swimSeed,swimStroke} from "./beach-swimming.js";
import {oceanSurface} from "./pohang-water.js";

const blue=0x137bd2,sky=0x47c8ec,ink=0x233e51,cream=0xfff3d6,orange=0xff8045;
const shade=new T.MeshStandardMaterial({roughness:.82,vertexColors:true,side:T.DoubleSide});
const unitBox=new T.BoxGeometry(),cordShape=new T.CylinderGeometry(1,1,1,5);
const cordMaterial=new T.MeshStandardMaterial({color:orange,roughness:.83});
const up=new T.Vector3(0,1,0);

function fabricMesh(){
  const vertices=[],colors=[],paint=new T.Color();
  function triangle(a,b,c,color){
    paint.setHex(color);
    for(const p of [a,b,c]){
      vertices.push(...p);colors.push(paint.r,paint.g,paint.b);
    }
  }
  return {
    triangle,
    quad(a,b,c,d,color){triangle(a,b,c,color);triangle(c,d,a,color);},
    geometry(){
      const geo=new T.BufferGeometry();
      geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
      geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      geo.computeVertexNormals();geo.computeBoundingSphere();
      return geo;
    }
  };
}

// All deck planks, timbers and lane markings fit in one local draw call.
function boxBatch(parent){
  const sample=new T.Object3D(),parts=[];
  return {
    box(x,y,z,w,h,d,color,angle=0){
      sample.position.set(x,y,z);sample.rotation.set(0,angle,0);sample.scale.set(w,h,d);
      sample.updateMatrix();parts.push([sample.matrix.clone(),color]);
    },
    finish(){
      const mesh=new T.InstancedMesh(unitBox,new T.MeshStandardMaterial({roughness:.87}),parts.length);
      const tint=new T.Color();
      parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint.setHex(color));});
      mesh.receiveShadow=true;parent.add(mesh);
    }
  };
}

function launchDeck(root){
  const {start,forward,length,halfWidth,deckY}=paragliderSite,deck=new T.Group();
  deck.name="환호공원 활공 이륙대";
  deck.position.set(start.x,deckY,start.z);deck.rotation.y=Math.atan2(forward.x,forward.z);root.add(deck);
  const terrain=(x,z)=>hillFloor({x:start.x+x*forward.z+z*forward.x,z:start.z-x*forward.x+z*forward.z})-deckY;
  const boards=boxBatch(deck),planks=Math.ceil(length/.34),step=length/planks;
  const wood=[0xcd9e6e,0xc49565,0xd3a776,0xbc9064];
  for(let i=0;i<planks;i++)boards.box(0,-.095,(i+.5)*step,halfWidth*2,.19,step-.014,wood[i%wood.length]);
  for(const side of [-1,1]){
    const x=side*(halfWidth-.18);
    boards.box(x,-.32,length/2,.19,.33,length,0x755743);
    boards.box(x,.009,length/2,.095,.017,length-.18,cream);
    for(let z=2;z<length;z+=3.8){
      const low=terrain(x,z)-.18;
      if(low<-.38)boards.box(x,(low-.30)/2,z,.20,-.30-low,.21,0x705846);
    }
  }
  for(let z=3;z<length-2;z+=4.6){
    for(const side of [-1,1])boards.box(side*.34,.014,z,.15,.025,.98,cream,-side*.79);
  }
  boards.box(0,.017,length-.33,halfWidth*2-.26,.029,.33,orange);
  boards.finish();

  // The high end of the runway overhangs a weathered outcrop. Its toe sits
  // below the sampled ground so the stone meets the sloping hillside.
  const rock=fabricMesh(),ridge=[];
  for(let i=0;i<=8;i++){
    const x=halfWidth*(i/4-1),z=length-.40-.34*Math.cos(i*2.3);
    ridge.push({
      crown:[x,-.38-.16*Math.abs(Math.cos(i*1.7)),z],
      ledge:[x*1.05,-1.3-.55*Math.abs(Math.sin(i*1.3)),z+.13],
      toe:[x*1.25,terrain(x*1.25,z+1.1)-.32,z+1.1]
    });
  }
  const stone=[0x898978,0x848375,0x959182,0x797e72];
  for(let i=1;i<ridge.length;i++){
    const a=ridge[i-1],b=ridge[i];
    rock.quad(a.crown,b.crown,b.ledge,a.ledge,stone[i%4]);
    rock.triangle(a.ledge,b.ledge,b.toe,stone[(i+1)%4]);
    rock.triangle(a.ledge,b.toe,a.toe,stone[(i+2)%4]);
  }
  for(const edge of [ridge[0],ridge.at(-1)]){
    const [x,,z]=edge.crown,back=[x,terrain(x,z-5)-.14,z-5];
    rock.triangle(edge.crown,back,edge.ledge,stone[1]);rock.triangle(edge.ledge,back,edge.toe,stone[3]);
  }
  deck.add(new T.Mesh(rock.geometry(),shade));
}

function rentalSign(parent){
  const canvas=document.createElement("canvas");canvas.width=640;canvas.height=144;
  const ctx=canvas.getContext("2d");if(!ctx)return;
  ctx.fillStyle="#153e59";ctx.fillRect(0,0,640,144);
  ctx.strokeStyle="#69d9e8";ctx.lineWidth=10;ctx.lineCap="round";
  ctx.beginPath();ctx.moveTo(29,78);ctx.quadraticCurveTo(70,17,112,78);ctx.quadraticCurveTo(70,54,29,78);ctx.stroke();
  ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(34,79);ctx.lineTo(69,102);ctx.lineTo(106,79);ctx.stroke();
  ctx.font='bold 64px "Malgun Gothic", sans-serif';ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillStyle="#fff4df";ctx.fillText("패러글라이딩 대여",370,77,500);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const face=new T.Mesh(new T.PlaneGeometry(2.9,.65),new T.MeshBasicMaterial({map}));
  face.position.set(0,2.05,.72);parent.add(face);
}

function rentalHut(root){
  const {rental,start,forward}=paragliderSite;
  // Keep the interaction and map arrival point in front of the service counter.
  const lateral={x:forward.z,z:-forward.x};
  const x=rental.x+2.30*lateral.x,z=rental.z+2.30*lateral.z;
  const hut=new T.Group();hut.name="패러글라이딩 장비 대여소";
  hut.position.set(x,hillFloor({x,z}),z);hut.rotation.y=Math.atan2(-lateral.x,-lateral.z);root.add(hut);
  const booth=boxBatch(hut);
  booth.box(0,.12,0,3.3,.28,1.75,0x735f4c);
  booth.box(0,1.04,-.66,3.03,1.64,.11,0xe0c49c);
  for(const side of [-1,1])for(const depth of [-.67,.64])
    booth.box(side*1.46,1.23,depth,.14,2.45,.14,ink);
  booth.box(0,.52,.49,2.92,.7,.30,0x4a8996);
  booth.box(0,.915,.47,3.13,.13,.7,0xe1b683);
  booth.box(0,2.36,0,3.46,.16,1.93,blue);
  booth.box(0,2.05,.68,3.05,.70,.07,ink);
  const stock=parts(T);
  for(let i=0;i<3;i++){
    const x=(i-1)*.69;
    stock.add(harnessShell([blue,orange,sky][i]),0xffffff,x,1.062,-.419,1,1,1,0,Math.PI,0);
    stock.tube(ink,.016,[[x-.092,1.411,-.145],[x-.06,1.508,-.134],[x+.076,1.508,-.134],[x+.092,1.411,-.145]]);
  }
  hut.add(new T.Mesh(stock.finish(),shade));
  booth.finish();rentalSign(hut);
  const mast=new T.Group();mast.name="환호공원 바람자루";
  const mastX=start.x-4.2*lateral.x,mastZ=start.z-4.2*lateral.z;
  mast.position.set(mastX,hillFloor({x:mastX,z:mastZ}),mastZ);root.add(mast);
  const mastParts=boxBatch(mast);mastParts.box(0,1.80,0,.075,3.64,.075,ink);mastParts.finish();
  const sock=new T.Group(),shell=fabricMesh();
  function ring(i,j){
    const angle=j*Math.PI/4,r=.204-i*.026;
    return [i*.246,.01-i*.021+Math.cos(angle)*r,Math.sin(angle)*r];
  }
  for(let i=0;i<6;i++)for(let j=0;j<8;j++)shell.quad(ring(i,j),ring(i+1,j),ring(i+1,j+1),ring(i,j+1),i%2?cream:orange);
  sock.add(new T.Mesh(shell.geometry(),shade));sock.position.y=3.58;mast.add(sock);
  return sock;
}

export function createParagliderScenery(root){
  launchDeck(root);
  const sock=rentalHut(root),{start,forward}=paragliderSite;
  return (clock,viewer)=>{
    if(viewer&&Math.hypot(viewer.x-start.x,viewer.z-start.z)>185)return;
    const seconds=clock/1000;
    sock.rotation.set(0,-Math.atan2(forward.z,forward.x)+.17*Math.sin(seconds*1.23),.06*Math.sin(seconds*3.7),"YXZ");
  };
}

// The parafoil has a thick rounded leading edge and narrow, scalloped cells.
const cells=18;
function sailPoint(u,t,top){
  const tip=u*u,chord=1.76*Math.sqrt(1-.79*tip),seam=Math.cos(Math.PI*cells*(u+1));
  const center=4.46-1.43*tip,profile=Math.sqrt(t)*(1-t),nose=(1-t)**7;
  const thickness=(.70*profile+.09*nose+.025)*(1-.50*tip);
  return [3.48*u,center+.14*(1-t)+(top?thickness:-.24*thickness)-.038*seam*(1-tip)*Math.sin(Math.PI*t),
    -.22-.53*tip+(.5-t)*chord];
}

function buildWing(){
  const wing=fabricMesh();
  const bands=[0,.045,.085,.21,.53,.66,.89,1];
  for(let i=0;i<cells*4;i++){
    const u=i/(cells*2)-1,v=(i+1)/(cells*2)-1,mid=Math.abs((u+v)*.5);
    for(let j=1;j<bands.length;j++){
      const a=bands[j-1],b=bands[j];
      const color=mid>.89?orange:mid>.76?cream:j===1?ink:j<=3?sky:j===5?cream:j===6?blue:0x159fe0;
      wing.quad(sailPoint(u,a,true),sailPoint(u,b,true),sailPoint(v,b,true),sailPoint(v,a,true),color);
      wing.quad(sailPoint(v,a,false),sailPoint(v,b,false),sailPoint(u,b,false),sailPoint(u,a,false),
        color===0x159fe0?0x42b9e8:color);
    }
    for(const t of [0,1])wing.quad(sailPoint(u,t,false),sailPoint(u,t,true),sailPoint(v,t,true),sailPoint(v,t,false),t?blue:ink);
    if(i%4===0){
      const w=u+.013;
      const rib=[sailPoint(u,0,false),sailPoint(w,0,false),sailPoint(w,0,true),sailPoint(u,0,true)];
      for(const point of rib)point[2]+=.009;
      wing.quad(...rib,sky);
    }
  }
  for(const u of [-1,1])for(let j=1;j<bands.length;j++){
    const a=bands[j-1],b=bands[j];
    wing.quad(sailPoint(u,a,true),sailPoint(u,b,true),sailPoint(u,b,false),sailPoint(u,a,false),orange);
  }
  return wing.geometry();
}

function riserGeometry(){
  const points=[],colors=[],tint=new T.Color();
  function line(a,b,color){
    points.push(...a,...b);tint.setHex(color);colors.push(tint.r,tint.g,tint.b,tint.r,tint.g,tint.b);
  }
  for(const side of [-1,1]){
    const start=[side*.18,.55,.025];
    for(const [t,color] of [[.18,0xd4edf0],[.74,0x56737e]]){
      for(const span of [.24,.70]){
        const fork=[side*(.18+span*1.55),1.94,.015+(t-.45)*.19];
        line(start,fork,color);
        for(const offset of [-.15,0,.15])line(fork,sailPoint(side*(span+offset),t,false),color);
      }
    }
    const brake=[side*.72,1.90,-.02];
    for(const u of [.14,.48,.82])line(brake,sailPoint(side*u,.994,false),orange);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));return geometry;
}

const smooth=T.MathUtils.smoothstep,mix=T.MathUtils.lerp;
// Match the shop stock to the wearable, with the outer pocket facing away
// from the shoulder pads. The stitched pleat follows the top of the flap.
function harnessShell(color){
  const kit=parts(T);
  const body=profile(T,[[-.117,.139,.074,0,-.214],[-.096,.187,.114,0,-.256],
    [-.039,.221,.143,0,-.289],[.021,.231,.155,0,-.291],[.065,.237,.155,0,-.29],
    [.223,.23,.153,0,-.286],[.266,.231,.149,0,-.288],[.304,.226,.139,0,-.286],
    [.361,.2,.116,0,-.272],[.392,.141,.085,0,-.255]],{
      sides:18,power:.56,paint:(j,i)=>j<3||i<6||i>12?ink:j===7?cream:color
    });
  kit.add(body);
  const flap=profile(T,[[.011,.078,.009,0,-.441],[.026,.134,.02,0,-.448],
    [.159,.147,.025,0,-.447],[.174,.142,.021,0,-.447],[.196,.128,.014,0,-.442]],
    {sides:12,power:.48,paint:j=>j===3?ink:color});
  kit.add(flap);
  kit.tube(cream,.004,[[-.122,.151,-.471],[0,.145,-.475],[.122,.151,-.471]],5,5);
  kit.tube(orange,.006,[[.093,.15,-.477],[.089,.127,-.482],[.097,.101,-.476]],4,5);
  return kit.finish();
}
let bagShapes;
function makePack(model){
  if(!bagShapes){
    const shell=fabricMesh(),roll=fabricMesh(),seat=fabricMesh();
    function strap(side,track,width,color){
      for(let i=1;i<track.length;i++){
        const v=(row,edge)=>[side*row[0]+edge*width*.5,row[1],row[2]];
        shell.quad(v(track[i-1],-1),v(track[i],-1),v(track[i],1),v(track[i-1],1),color);
      }
    }
    for(const side of [-1,1]){
      strap(side,[[.145,.27,-.28],[.153,.43,-.16],[.147,.477,-.018],[.141,.461,.093],
        [.129,.33,.201],[.150,.12,.201],[.22,-.006,.07],[.209,-.039,-.21]],.064,ink);
      strap(side,[[.147,.466,-.05],[.141,.466,.091],[.129,.335,.206]],.012,sky);
      strap(side,[[.15,.21,-.449],[.153,.11,-.456],[.133,-.031,-.423]],.034,ink);
      strap(side,[[.154,.137,-.46],[.153,.103,-.458]],.059,orange);
    }
    shell.quad([-.16,.179,.213],[.16,.179,.213],[.16,.20,.213],[-.16,.20,.213],ink);
    shell.quad([.004,.174,.218],[.053,.174,.218],[.053,.205,.218],[.004,.205,.218],orange);
    const foldColors=[blue,sky,cream,sky];
    for(let i=0;i<4;i++){
      const y=.313+i*.023;
      roll.quad([-.164,y,-.399],[.164,y,-.399],[.18,y+.022,-.379],[-.18,y+.022,-.379],foldColors[i]);
    }
    roll.quad([-.18,.403,-.379],[.18,.403,-.379],[.155,.395,-.25],[-.155,.395,-.25],blue);
    seat.quad([-.205,-.065,-.24],[.205,-.065,-.24],[.18,-.16,.06],[-.18,-.16,.06],ink);
    for(const side of [-1,1])seat.triangle([side*.205,-.065,-.24],[side*.18,-.16,.06],[side*.21,.07,-.09],0x37566a);
    const shellKit=parts(T);
    shellKit.add(harnessShell(blue));shellKit.add(shell.geometry());
    bagShapes=[shellKit.finish(),roll.geometry(),seat.geometry()];
  }
  const pack=new T.Group(),[shell,roll,seat]=bagShapes.map(geometry=>new T.Mesh(geometry,shade));
  pack.name="패러글라이딩 하네스 배낭";pack.add(shell,roll,seat);model.chest.add(pack);seat.visible=false;
  return {pack,roll,seat};
}

// These two shapes are also applied to the brake-line endpoints. Low riser
// attachments stay on the pilot as the loose fabric trails aft and folds away.
function canopyShape(out,x,y,z,packed){
  const pull=smooth(y,.55,1.85);
  const targetY=packed?.64+(y-3.6)*.014:.58+y*.28;
  return out.set(mix(x,x*(packed?.033:.57),pull),mix(y,targetY,pull),
    mix(z,packed?-.245+z*.039:-1.08-y*.32+z*.51,pull));
}
function foldingGeometry(geometry){
  const p=geometry.attributes.position,v=new T.Vector3();
  geometry.morphAttributes.position=[false,true].map(packed=>{
    const points=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++)canopyShape(v,p.getX(i),p.getY(i),p.getZ(i),packed).toArray(points,3*i);
    return new T.BufferAttribute(points,3);
  });
  geometry.computeBoundingSphere();return geometry;
}
let flightKit;
function makeFlightGear(model,gear){
  flightKit??={wing:foldingGeometry(buildWing()),lines:foldingGeometry(riserGeometry()),
    wire:new T.LineBasicMaterial({vertexColors:true})};
  gear.rig=new T.Group();gear.rig.name="환호공원 패러글라이더";model.group.add(gear.rig);
  gear.wing=new T.Mesh(flightKit.wing,shade);gear.lines=new T.LineSegments(flightKit.lines,flightKit.wire);
  gear.brakes=model.arms.map(()=>new T.Mesh(cordShape,cordMaterial));
  gear.rig.add(gear.wing,gear.lines,...gear.brakes);
  const joints=[model.body,model.pelvis,model.chest,model.headJoint];
  for(const chain of [...model.arms,...model.legs])joints.push(chain.upper,chain.lower,chain.end);
  gear.joints=joints.map(joint=>({joint,base:new T.Quaternion()}));
}

const hand=new T.Vector3(),end=new T.Vector3(),delta=new T.Vector3(),fold=new T.Vector3();
function updateRig(model,gear,open,bank,pitch){
  gear.rig.visible=open>.004;
  if(!gear.rig.visible)return;
  const loose=smooth(open,0,.48)*(1-smooth(open,.48,1)),packed=1-smooth(open,0,.48);
  gear.rig.rotation.set(pitch*.75*open,0,bank*open,"YXZ");
  for(const mesh of [gear.wing,gear.lines]){
    mesh.morphTargetInfluences[0]=loose;mesh.morphTargetInfluences[1]=packed;
  }
  for(let i=0;i<2;i++){
    const x=i?.72:-.72,y=1.90,z=-.02;
    end.set(x,y,z).multiplyScalar(1-loose-packed);
    end.addScaledVector(canopyShape(fold,x,y,z,false),loose).addScaledVector(canopyShape(fold,x,y,z,true),packed);
    hand.set(0,-.045,0);model.arms[i].end.localToWorld(hand);gear.rig.worldToLocal(hand);
    const brake=gear.brakes[i],length=delta.subVectors(end,hand).length();
    brake.position.copy(hand).lerp(end,.5);brake.scale.set(.007,length,.007);
    brake.quaternion.setFromUnitVectors(up,delta.normalize());
  }
}

const angleTarget=new T.Quaternion(),footAngle=new T.Euler();
function aimRotation(joint,x,y,z,weight){
  angleTarget.setFromEuler(footAngle.set(x,y,z));joint.quaternion.slerp(angleTarget,weight);
}
// Solve in the hip's sagittal plane. A flat planted shoe follows the ground
// as the knees compress, instead of lowering an already-extended leg into it.
function landFoot(leg,hipHeight,phase,amplitude,weight){
  const stride=phase<.53, swing=(phase-.53)/.47;
  const z=amplitude*(stride?1-2*phase/.53:-1+2*smooth(swing,0,1));
  const lift=stride?0:.15*Math.sin(Math.PI*swing)**2*(amplitude/.18);
  const shoe=leg.foot.geometry; if(!shoe.boundingBox)shoe.computeBoundingBox();
  const ankle=-shoe.boundingBox.min.y*leg.foot.scale.y+.001+lift;
  const down=hipHeight+leg.upper.position.y-ankle,[thigh,shin]=leg.lengths;
  const distance=T.MathUtils.clamp(Math.hypot(down,z),.05,thigh+shin-.001);
  const knee=Math.acos(T.MathUtils.clamp((distance*distance-thigh*thigh-shin*shin)/(2*thigh*shin),-1,1));
  const hip=-Math.atan2(z,down)-Math.atan2(shin*Math.sin(knee),thigh+shin*Math.cos(knee));
  aimRotation(leg.upper,hip,0,0,weight);aimRotation(leg.lower,knee,0,0,weight);aimRotation(leg.end,-hip-knee,0,0,weight);
}

const equipped=new WeakMap(),bodyBase=new T.Vector3(),pelvisBase=new T.Vector3(),face=new T.Vector3();
export function poseParaglider(player,model,clock=Date.now()){
  const coast=player.coast,flying=coast?.mode==="glide",worn=player.plushBack==="paraglider"||Boolean(coast?.paraglider);
  let gear=equipped.get(model);
  if(!gear&&!worn&&!flying)return;
  if(!gear){gear=makePack(model);equipped.set(model,gear);}
  gear.pack.visible=worn||flying;
  if(!flying){
    gear.roll.visible=true;gear.roll.scale.setScalar(1);gear.roll.position.set(0,0,0);
    gear.seat.visible=false;if(gear.rig)gear.rig.visible=false;return;
  }
  if(!gear.rig)makeFlightGear(model,gear);
  const glide=coast.glide??{},contact=Number.isFinite(glide.landing),water=contact&&glide.water;
  const t=contact?T.MathUtils.clamp(glide.landing,0,1):0;
  const approach=contact?1:smooth(glide.approach??0,0,1);
  const deployment=smooth(glide.deployment??1,0,1),open=deployment*(1-smooth(t,.08,.87));
  const weight=deployment*(1-(water?smooth(t,0,.92):smooth(t,.73,1)));
  const bank=T.MathUtils.clamp(glide.bank??0,-.72,.72)*(1-.85*approach)*(1-smooth(t,0,.21));
  const pitch=(glide.pitch??0)*(1-.93*approach);
  const packed=1-open;
  gear.roll.visible=packed>.035;gear.roll.scale.setScalar(.35+.65*packed);
  gear.roll.position.set(0,.235*open,-.225*open);gear.seat.visible=open>.12;

  let stroke;
  if(water){
    stroke=swimStroke(clock/1000,false,swimSeed(player),false,model.swimStroke);
    model.swimStroke=stroke;breaststroke(model,stroke);
  }
  if(weight<1){
    for(const {joint,base} of gear.joints)base.copy(joint.quaternion);
    bodyBase.copy(model.body.position);pelvisBase.copy(model.pelvis.position);
  }
  if(weight>0){
    const impact=T.MathUtils.clamp(glide.impact??.5,0,1);
    const cycle=1.4*(1-(1-t)**1.65),contactWave=Math.sin(Math.PI*smooth(t,0,.40));
    const amplitude=.18*(1-.68*smooth(t,.31,.94));
    const pelvisY=mix(.66,.605,approach)-contactWave*(.081+.099*impact);
    model.body.position.set(0,0,0);model.body.rotation.set((-.12+pitch*.82)*(1-approach),0,bank*.47*(1-approach));
    model.pelvis.position.set(0,pelvisY,0);model.pelvis.rotation.set(0,0,0);
    model.chest.rotation.set(mix(-.13,.06,approach)+contactWave*.29,0,0);model.headJoint.rotation.set(.15*(1-approach)-.10*contactWave,0,0);
    for(let i=0;i<2;i++){
      const side=i?1:-1,arm=model.arms[i],leg=model.legs[i],pull=side*bank;
      const phase=(cycle+(i?.58:0))%1,release=smooth(t,.15,.81),flare=approach*(1-release);
      arm.upper.rotation.set(mix(-.68+.35*pull-pitch*.35+.32*flare,-.22+.38*Math.sin(phase*2*Math.PI),release),0,
        side*mix(1.78-.19*pull-.42*flare,.24,release));
      arm.lower.rotation.set(mix(-1.26+.36*pull+.59*flare,-.68,release),-side*.24*(1-release),side*.30*(1-release));
      leg.upper.rotation.set(-1.02,0,side*.105);leg.lower.rotation.set(1.19,0,0);leg.end.rotation.set(-.12,0,0);
      if(approach>0)landFoot(leg,pelvisY,phase,amplitude,approach);
    }
    if(weight<1){
      for(const {joint,base} of gear.joints)joint.quaternion.slerp(base,1-weight);
      model.body.position.lerp(bodyBase,1-weight);model.pelvis.position.lerp(pelvisBase,1-weight);
    }
  }
  if(water&&weight<1){
    model.face.getWorldPosition(face);
    const waterY=oceanSurface(face.x,face.z,clock/1000%14400);
    model.group.position.y+=(waterY+.242-face.y)*(1-weight);
    if(model.label)model.label.position.y=mix(model.label.position.y,waterY+.92-model.group.position.y,1-weight);
  }
  if(!contact||water)model.shadow.visible=false;
  if(weight>.15){
    for(const item of model.itemPivots)item.pivot.visible=false;
    model.tray.visible=false;
  }
  updateRig(model,gear,open,bank,pitch);
}
