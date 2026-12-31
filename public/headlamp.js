import * as T from "three";

// Optical intensity in the lamp frame, measured by lateral and vertical
// slope. The dipped cutoff rises on the right-hand verge only.
const slope=.63;
const profiles=[];
const gaussian=(x,y)=>Math.exp(-x*x-y*y);
export function distribution(x,y,high){
  const cutoff=-.018+.027*T.MathUtils.smoothstep(x,.018,.175);
  const dip=1-T.MathUtils.smoothstep(y,cutoff-.012,cutoff+.007);
  const roadside=.26*gaussian((x-.105)/.34,(y+.071)/.095);
  const foreground=.089*gaussian(x/.39,(y+.162)/.136);
  const pool=.78*gaussian(x/.17,(y+.032)/.043);
  const main=high?gaussian(x/.135,(y-.008)/.068)+.14*gaussian(x/.31,(y-.018)/.122):0;
  return Math.min(1,((roadside+foreground+pool)*dip*(high?.41:1)+main)*
    (1-T.MathUtils.smoothstep(Math.abs(x),.42,.62)));
}
function beamMap(high){
  const index=Number(high);
  if(profiles[index])return profiles[index];
  const w=384,h=384,pixels=new Uint8Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=((i+.5)/w*2-1)*slope,v=((j+.5)/h*2-1)*slope;
    const intensity=distribution(u,v,high);
    const p=4*(j*w+i);
    pixels[p]=pixels[p+1]=pixels[p+2]=Math.round(intensity*255);pixels[p+3]=255;
  }
  const map=new T.DataTexture(pixels,w,h);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  profiles[index]=map;
  return map;
}

function projector(parent){
  const light=new T.SpotLight(0xfff4de,0,70,Math.atan(slope),.24,.72);
  light.name="차량 전조등";
  const shadow=light.shadow;
  shadow.camera.near=.14;
  shadow.mapSize.set(768,768);
  shadow.focus=1;
  shadow.bias=-.00015;shadow.normalBias=.012;shadow.radius=1.1;
  shadow.autoUpdate=false;
  light.visible=false;
  parent.add(light,light.target);
  return light;
}

// A fixed budget for the nearest occupied cabin, shared with passengers.
// The two beams hit the existing physical materials, including the rough
// wet road, signs, walkers and other vehicle bodies. No road decal.
export function headlamps(parent,refresh){
  const lights=[],last=new T.Vector3(),rotation=new T.Quaternion();
  let lastTime=-Infinity,previousMode="",lit=false;
  function aim(car,time,night,high,quality){
    const {position,quaternion}=car.group;
    const split=quality==="high",shadowed=quality!=="low";
    const {front,height,spacing}=car.lenses;
    const mode=quality+Number(high);
    const dirty=previousMode!==mode||!lit||time<lastTime||time-lastTime>=110||
      position.distanceToSquared(last)>.0004||1-Math.abs(rotation.dot(quaternion))>1e-8;
    const count=split?2:1;
    for(let i=0;i<count;i++){
      const side=split?(i?1:-1):0;
      const lamp=lights[i]??=projector(parent);
      lamp.visible=true;lamp.castShadow=shadowed;
      lamp.distance=high?132:67;
      lamp.map=beamMap(high);
      lamp.color.setHex(high?0xf2f8ff:0xfff4e4);
      lamp.intensity=(high?57:28)*(.52+.48*night)/count;
      lamp.position.set(side*spacing,height,front+.026).applyQuaternion(quaternion).add(position);
      lamp.target.position.set(side*(high?.018:.041),high?.003:-.005,1)
        .applyQuaternion(quaternion).add(lamp.position);
      if(dirty&&shadowed)lamp.shadow.needsUpdate=true;
    }
    if(count===1&&lights[1])lights[1].visible=false;
    if(dirty){
      last.copy(position);rotation.copy(quaternion);lastTime=time;previousMode=mode;
      if(shadowed)refresh?.();
    }
    lit=true;
  }
  function off(){
    if(lit)for(const lamp of lights)lamp.visible=false;
    lit=false;
  }
  return {aim,off};
}
