import * as T from "three";
import {hillFloor} from "./space-walk-layout.js";
import {paragliderSite} from "./coast-paragliding.js";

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
  for(let i=0;i<3;i++){
    booth.box((i-1)*.69,1.15,-.13,.51,.44,.36,[blue,orange,sky][i]);
    booth.box((i-1)*.69,1.21,.063,.45,.065,.045,cream);
  }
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
  const bands=[0,.085,.21,.53,.66,1];
  for(let i=0;i<cells*2;i++){
    const u=i/cells-1,v=(i+1)/cells-1,mid=Math.abs((u+v)*.5);
    for(let j=1;j<bands.length;j++){
      const a=bands[j-1],b=bands[j];
      const color=mid>.89?orange:mid>.76?cream:j===1?ink:j===2?sky:j===4?cream:j===5?blue:0x159fe0;
      wing.quad(sailPoint(u,a,true),sailPoint(u,b,true),sailPoint(v,b,true),sailPoint(v,a,true),color);
      wing.quad(sailPoint(v,a,false),sailPoint(v,b,false),sailPoint(u,b,false),sailPoint(u,a,false),
        color===0x159fe0?0x42b9e8:color);
    }
    for(const t of [0,1])wing.quad(sailPoint(u,t,false),sailPoint(u,t,true),sailPoint(v,t,true),sailPoint(v,t,false),t?blue:ink);
    if(i%2===0){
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

let kit;
function sharedKit(){
  if(kit)return kit;
  kit={
    wing:buildWing(),lines:riserGeometry(),wire:new T.LineBasicMaterial({vertexColors:true}),
    oval:new T.SphereGeometry(1,12,8),bag:new T.MeshStandardMaterial({color:ink,roughness:.90}),
    flap:new T.MeshStandardMaterial({color:blue,roughness:.85}),strap:new T.MeshStandardMaterial({color:cream,roughness:1})
  };
  return kit;
}

function equipment(model){
  const parts=sharedKit(),pack=new T.Group(),rig=new T.Group();
  pack.name="패러글라이딩 하네스 배낭";rig.name="환호공원 패러글라이더";
  model.chest.add(pack);model.group.add(rig);
  function oval(x,y,z,w,h,d,mat){
    const part=new T.Mesh(parts.oval,mat);part.position.set(x,y,z);part.scale.set(w,h,d);pack.add(part);return part;
  }
  oval(0,.17,-.275,.25,.30,.14,parts.bag);
  oval(0,.18,-.354,.205,.21,.10,parts.flap);
  const roll=oval(0,.37,-.31,.232,.105,.13,parts.flap);
  oval(0,.285,-.432,.17,.022,.019,parts.strap);
  for(const side of [-1,1]){
    oval(side*.137,.21,.158,.035,.215,.045,parts.bag).rotation.z=side*.14;
  }
  const seat=oval(0,-.056,-.12,.237,.097,.241,parts.bag);
  rig.add(new T.Mesh(parts.wing,shade),new T.LineSegments(parts.lines,parts.wire));
  const brakes=model.arms.map(()=>{
    const brake=new T.Mesh(cordShape,cordMaterial);rig.add(brake);return brake;
  });
  return {pack,rig,brakes,roll,seat};
}

const equipped=new WeakMap(),hand=new T.Vector3(),end=new T.Vector3(),delta=new T.Vector3();
export function poseParaglider(player,model){
  const flying=player.coast?.mode==="glide",rented=Boolean(player.coast?.paraglider);
  let gear=equipped.get(model);
  if(!gear&&!rented&&!flying)return;
  if(!gear){gear=equipment(model);equipped.set(model,gear);}
  gear.pack.visible=rented||flying;gear.rig.visible=flying;gear.roll.visible=!flying;gear.seat.visible=flying;
  if(!flying)return;
  const bank=T.MathUtils.clamp(player.coast.glide?.bank??0,-.72,.72);
  const pitch=player.coast.glide?.pitch??0;
  gear.rig.rotation.set(pitch*.75,0,bank,"YXZ");
  model.body.position.set(0,0,0);model.body.rotation.set(-.12+pitch*.82,0,bank*.47);
  model.pelvis.position.set(0,.66,0);model.chest.rotation.set(-.13,0,0);model.headJoint.rotation.x=.15;
  model.shadow.visible=false;
  for(const slot of model.itemPivots)slot.pivot.visible=false;
  model.tray.visible=false;
  for(let i=0;i<2;i++){
    const side=i?1:-1,arm=model.arms[i],leg=model.legs[i];
    const pull=side*bank;
    arm.upper.rotation.set(-.68+.35*pull-pitch*.35,0,side*(1.78-.19*pull));
    arm.lower.rotation.set(-1.26+.36*pull,-side*.24,side*.30);
    leg.upper.rotation.set(-1.02,0,side*.105);leg.lower.rotation.set(1.19,0,0);
    leg.end.rotation.set(-.12,0,0);
    hand.set(0,-.045,0);arm.end.localToWorld(hand);gear.rig.worldToLocal(hand);
    end.set(side*.72,1.90,-.02);delta.subVectors(end,hand);
    const brake=gear.brakes[i],length=delta.length();
    brake.position.copy(hand).lerp(end,.5);brake.scale.set(.007,length,.007);
    brake.quaternion.setFromUnitVectors(up,delta.normalize());
  }
}
