import {profile} from "./model-profiles.js";
import {parts} from "./travel-parts.js";

const tau=2*Math.PI, steps=12, sides=7, shaftLength=2.65;
const rodAssets=new WeakMap();

function flexibleBlank(T){
  const rings=steps+1;
  const positions=new T.BufferAttribute(new Float32Array(rings*sides*3),3).setUsage(T.DynamicDrawUsage);
  const normals=new T.BufferAttribute(new Float32Array(rings*sides*3),3).setUsage(T.DynamicDrawUsage);
  const colors=[],idx=[],tint=new T.Color();
  for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
    tint.setHex(j===steps?0xff7352:j>=steps-2?0xffe5a7:j===2||j===6?0x93bbb7:0x1f505a);
    colors.push(tint.r,tint.g,tint.b);
    if(j===steps)continue;
    const a=j*sides+i,b=j*sides+(i+1)%sides;
    idx.push(a,a+sides,b,b,a+sides,b+sides);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",positions);geometry.setAttribute("normal",normals);
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));geometry.setIndex(idx);
  const cos=Array.from({length:sides},(_,i)=>Math.cos(tau*i/sides));
  const sin=Array.from({length:sides},(_,i)=>Math.sin(tau*i/sides));
  let previous=-Infinity,tip=new T.Vector3();
  function bend(amount){
    if(Math.abs(amount-previous)<.002)return tip;
    previous=amount;
    for(let j=0;j<rings;j++){
      const t=j/steps,t2=t*t;
      const y=shaftLength*t*(1-.23*amount*t2),z=shaftLength*.49*amount*t2*t;
      const slope=1.47*amount*t2/(1-.69*amount*t2);
      const normalLength=Math.hypot(1,slope),radius=.012+.029*(1-t);
      for(let i=0;i<sides;i++){
        const ny=-slope*sin[i]/normalLength,nz=sin[i]/normalLength,index=j*sides+i;
        positions.setXYZ(index,radius*cos[i],y+ny*radius,z+nz*radius);
        normals.setXYZ(index,cos[i],ny,nz);
      }
      if(j===steps)tip.set(0,y,z);
    }
    positions.needsUpdate=normals.needsUpdate=true;return tip;
  }
  return {geometry,bend};
}

function shared(T){
  let assets=rodAssets.get(T);
  if(!assets){
    const finished=color=>new T.MeshStandardMaterial({color,roughness:.67});
    const rest=flexibleBlank(T);rest.bend(.055);rest.geometry.computeBoundingSphere();
    const hardware=parts(T);
    const grip=profile(T,[[-.287,.033],[-.281,.044],[-.26,.048],[-.246,.046],[-.241,.044],[-.21,.043],[-.142,.037],
      [-.069,.039],[.035,.043],[.054,.046],[.069,.043],[.08,.043],[.116,.047],[.143,.045],[.15,.038]],
      {sides:14,key:"reel-seat",paint:(j,i)=>j===3||j===9||j===13?0xdfb166:j<=2||j>=10?0x203744:i%3===1?0xcc9963:0xad7544});
    hardware.add(grip);
    const spool=profile(T,[[-.014,.038],[-.003,.048],[.032,.061],[.043,.073],[.051,.072],[.057,.054],
      [.092,.054],[.098,.069],[.106,.07],[.111,.057],[.12,.052],[.129,.037],[.136,.016]],
      {sides:18,key:"fishing-spool",paint:j=>j===5||j===6?0x83c9c3:j===4||j===7||j===11?0xe4ac51:j<4||j===10?0x244552:0xb9cad1});
    hardware.add(spool,0xffffff,-.01,-.011,.018,1,1,1,0,0,Math.PI/2);
    hardware.tube(0x304857,.008,[[-.055,-.011,-.037],[-.081,.015,-.058],[-.12,.005,-.037]],6);
    hardware.tube(0x304857,.008,[[-.055,-.011,.073],[-.081,.015,.093],[-.12,.005,.072]],6);
    const crank=profile(T,[[-.015,.009,.012],[.005,.017,.014],[.033,.01,.008,.003],[.061,.014,.012,.014],[.072,.007,.006,.014]],
      {sides:10,power:.58,key:"reel-crank"});
    const knob=profile(T,[[-.04,.012],[-.035,.023],[-.026,.026],[-.01,.022],[.015,.021],[.032,.026],[.044,.02],[.047,.01]],
      {sides:10,key:"reel-grip"});
    assets={hardware:hardware.finish(),crank,knob,trim:new T.MeshStandardMaterial({vertexColors:true,metalness:.35,roughness:.42}),
      cork:finished(0xbf884a),metal:finished(0xb8d0ce),
      shaft:new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.10}),rest};
    rodAssets.set(T,assets);
  }
  return assets;
}

export function makeFishingRod(T,flexible=false){
  const a=shared(T),rod=new T.Group();
  rod.name="낚싯대";rod.scale.x=-1;
  function mesh(parent,geometry,material,x,y,z,w,h,d){
    const part=new T.Mesh(geometry,material);
    part.position.set(x,y,z);part.scale.set(w,h,d);parent.add(part);return part;
  }
  const shaft=flexible?flexibleBlank(T):a.rest;
  const blank=mesh(rod,shaft.geometry,a.shaft,0,0,0,1,1,1);
  blank.frustumCulled=!flexible;
  mesh(rod,a.hardware,a.trim,0,0,0,1,1,1);
  const crank=new T.Group();crank.position.set(-.15,-.011,.018);rod.add(crank);
  mesh(crank,a.crank,a.metal,0,0,0,1,1,1).rotation.z=Math.PI;
  const knob=mesh(crank,a.knob,a.cork,-.025,-.058,0,1,1,1);
  knob.rotation.z=Math.PI/2;
  return {rod,shaft,crank,knob};
}
