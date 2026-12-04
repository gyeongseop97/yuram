import * as T from "three";

const tau=2*Math.PI, steps=12, sides=7, shaftLength=2.65;
const smooth=(from,to,t)=>T.MathUtils.smoothstep(t,from,to);
const mix=T.MathUtils.lerp;
let kit;

function buildAssets(){
  const cylinder=new T.CylinderGeometry(1,1,1,12);
  const sphere=new T.SphereGeometry(1,12,8);
  const finished=color=>new T.MeshStandardMaterial({color,roughness:.67});
  const fishSkin=new T.MeshStandardMaterial({vertexColors:true,roughness:.41,metalness:.12,side:T.DoubleSide});
  function fishBody(){
    // Cross sections run from the tailstock to the mouth. Paler flanks and a dark
    // back keep the fish recognizable beneath the wave shading.
    const heights=[.035,.090,.155,.163,.128,.072,.013],widths=[.021,.052,.092,.105,.096,.061,.012];
    const depth=[-.40,-.25,-.05,.14,.31,.43,.50],xyz=[],colors=[],indexes=[];
    const tint=new T.Color(),n=12;
    for(let j=0;j<depth.length;j++)for(let i=0;i<n;i++){
      const a=tau*i/n,y=Math.cos(a);
      xyz.push(widths[j]*Math.sin(a),heights[j]*y,depth[j]);
      tint.setHex(y>.60?0x27606b:y>.08?0x54a29c:y>-.4?0xa2cec0:0xe6e4c2);
      colors.push(tint.r,tint.g,tint.b);
      if(j===depth.length-1)continue;
      const k=j*n+i,b=j*n+(i+1)%n;
      indexes.push(k,k+n,b,b,k+n,b+n);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indexes);geometry.computeVertexNormals();return geometry;
  }
  function fin(vertices,indices){
    const shape=new T.BufferGeometry();
    shape.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    shape.setIndex(indices);shape.computeVertexNormals();return shape;
  }
  return {
    cylinder,sphere,ring:new T.RingGeometry(.88,1,48).rotateX(-Math.PI/2),
    fish:fishBody(),fishSkin,
    tail:fin([0,.035,.04,0,.18,-.18,0,-.008,-.105,0,-.16,-.17,0,-.035,.04],[0,1,2,0,2,4,4,2,3]),
    dorsal:fin([0,.11,-.13,0,.27,-.018,0,.145,.115],[0,1,2]),
    fins:new T.MeshStandardMaterial({color:0x37757b,roughness:.65,side:T.DoubleSide}),
    eye:finished(0x152e35),cork:finished(0xc49562),metal:finished(0xb8d0ce),spool:finished(0x274b54),
    signal:new T.MeshBasicMaterial({color:0xff5734}),float:new T.MeshBasicMaterial({color:0xfff5bd}),
    shaft:new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.10})
  };
}

function mesh(parent,geometry,material,x,y,z,w=1,h=1,d=1){
  const node=new T.Mesh(geometry,material);
  node.position.set(x,y,z);node.scale.set(w,h,d);parent.add(node);return node;
}

function flexibleBlank(){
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

function makeTackle(model){
  const a=kit??=buildAssets();
  const rod=new T.Group(),sea=new T.Group();
  rod.name="낚싯대";sea.name="낚싯줄과 찌";
  // The walker faces local +Z. Its right hand and the right-hand item slot are on −X.
  rod.scale.x=-1;
  model.chest.add(rod);model.group.add(sea);sea.matrixAutoUpdate=false;
  const shaft=flexibleBlank(),blank=mesh(rod,shaft.geometry,a.shaft,0,0,0);
  blank.frustumCulled=false;
  mesh(rod,a.cylinder,a.cork,0,-.09,0,.045,.39,.045);
  mesh(rod,a.cylinder,a.metal,0,-.268,0,.048,.031,.048);
  mesh(rod,a.cylinder,a.spool,0,.123,0,.046,.06,.046);
  const hub=mesh(rod,a.cylinder,a.spool,-.07,-.011,.018,.064,.12,.064);
  hub.rotation.z=Math.PI/2;
  const spool=mesh(rod,a.cylinder,a.metal,-.134,-.011,.018,.066,.014,.066);
  spool.rotation.z=Math.PI/2;
  const crank=new T.Group();crank.position.set(-.15,-.011,.018);rod.add(crank);
  mesh(crank,a.cylinder,a.metal,0,-.028,0,.012,.063,.012);
  const knob=mesh(crank,a.sphere,a.cork,-.021,-.058,0,.040,.030,.031);
  const linePos=new T.BufferAttribute(new Float32Array(21*3),3).setUsage(T.DynamicDrawUsage);
  const lineGeometry=new T.BufferGeometry();lineGeometry.setAttribute("position",linePos);
  const lineMaterial=new T.LineBasicMaterial({color:0xe0efe6,transparent:true,opacity:.91,depthWrite:false});
  const line=new T.Line(lineGeometry,lineMaterial);line.frustumCulled=false;line.renderOrder=3;sea.add(line);
  const bob=new T.Group();bob.name="바다찌";sea.add(bob);
  mesh(bob,a.sphere,a.float,0,.029,0,.078,.116,.078);
  mesh(bob,a.cylinder,a.signal,0,.052,0,.077,.043,.077);
  mesh(bob,a.cylinder,a.signal,0,.189,0,.024,.139,.024);
  mesh(bob,a.sphere,a.float,0,.263,0,.036,.036,.036);
  const rings=[0,1].map(()=>mesh(sea,a.ring,new T.MeshBasicMaterial({color:0xd8eee4,transparent:true,depthWrite:false}),0,0,0));
  for(const ring of rings)ring.renderOrder=3;
  const fish=new T.Group();fish.name="선착장 물고기";sea.add(fish);
  mesh(fish,a.fish,a.fishSkin,0,0,0);
  const tail=mesh(fish,a.tail,a.fins,0,0,-.38);
  mesh(fish,a.dorsal,a.fins,0,0,0);
  for(const side of [-1,1])mesh(fish,a.sphere,a.eye,side*.072,.036,.375,.015,.018,.018);
  function dispose(){
    rod.removeFromParent();sea.removeFromParent();
    shaft.geometry.dispose();lineGeometry.dispose();lineMaterial.dispose();
    for(const ring of rings)ring.material.dispose();
  }
  return {rod,sea,shaft,crank,knob,bob,fish,tail,linePos,line,rings,dispose,
    tip:new T.Vector3(),float:new T.Vector3(),from:new T.Vector3(),lastBob:new T.Vector3(),
    fishPoint:new T.Vector3(),lastPhase:null,lastClock:0,reelAngle:0};
}

// The rod follows the avatar's bones. The float and fish use coastal coordinates
// but stay in the same visibility/disposal tree as the walker.
export function createFishingModels(root,waterline,gripTool){
  const rigs=new WeakMap(),grip=new T.Vector3(),tipToSea=new T.Matrix4();
  const worldToSea=new T.Matrix4(),swing=new T.Vector3(),lineTarget=new T.Color();
  return function poseFishing(player,model,clock){
    const f=player.fishing;
    let rig=rigs.get(model);
    if(!f){
      if(rig){rig.rod.visible=rig.sea.visible=false;rig.lastPhase=null;}
      return;
    }
    if(!rig){
      rig=makeTackle(model);rigs.set(model,rig);
      function removed(){
        model.group.removeEventListener("removed",removed);rig.dispose();rigs.delete(model);
      }
      model.group.addEventListener("removed",removed);
    }
    const {rod,sea,crank,bob,fish,tip}=rig,phase=f.phase;
    const age=Math.max(0,(clock-f.at)/1000),seconds=clock/1000%14400;
    const dt=T.MathUtils.clamp((clock-rig.lastClock)/1000,0,.15),changed=phase!==rig.lastPhase;
    const cast=phase==="cast",fight=phase==="fight",caught=phase==="caught",miss=phase==="miss";
    const pull=f.pull??0,tension=f.tension??0;
    const twitchAge=(clock-(f.twitch??0))/1000;
    const tug=twitchAge>=0?Math.sin(Math.min(1,twitchAge/.40)*Math.PI)*Math.max(0,1-twitchAge/.4):0;
    const wind=phase==="windup"?smooth(0,1,Math.max(age,f.charge??0)):
      cast?(1-smooth(0,.27,age))*(.40+.60*(f.charge??1)):0;
    const hook=fight?Math.sin(Math.PI*smooth(0,.47,age)):0;
    let angle=.56+tug*.25;
    if(phase==="ready")angle=.82;
    if(phase==="windup"||cast)angle=.61+1.59*wind-(cast ? .49*(1-smooth(.28,.78,age)) : 0);
    if(fight)angle=.55+tension*.58+hook*.57+(f.reel ? .045*Math.sin(seconds*10) : 0);
    if(caught)angle=1.19;
    rod.visible=sea.visible=true;
    model.chest.rotation.x+=.035-.13*wind+.072*hook;
    model.chest.rotation.y+=.23*wind+.09*pull;
    model.headJoint.rotation.x+=.025+.045*(1-wind);
    if(model.umbrella)model.umbrella.visible=false;
    if(model.tray)model.tray.visible=false;
    rod.position.set(-.085-.047*wind,.285+.200*wind+.069*hook,.232-.101*wind);
    rod.rotation.set(Math.PI/2-angle,-.12-.32*pull+.53*wind,0,"YXZ");
    let bend=.055+.16*tug+.11*wind;
    if(cast)bend=.62*Math.sin(Math.PI*smooth(0,.29,age))+.08;
    if(fight)bend=.18+.66*tension+(f.surge ? .075*Math.sin(seconds*13) : 0);
    const rodEnd=rig.shaft.bend(bend);
    if(f.reel&&(phase==="wait"||fight))rig.reelAngle=(rig.reelAngle+dt*13)%tau;
    crank.rotation.x=rig.reelAngle;
    gripTool(model,0,rod.position);
    gripTool(model,1,model.chest.worldToLocal(rig.knob.getWorldPosition(grip)));

    root.updateWorldMatrix(true,false);model.group.updateWorldMatrix(true,false);
    sea.matrix.copy(model.group.matrixWorld).invert().multiply(root.matrixWorld);sea.matrixWorldNeedsUpdate=true;
    worldToSea.copy(root.matrixWorld).invert();
    rod.updateWorldMatrix(true,false);tipToSea.multiplyMatrices(worldToSea,rod.matrixWorld);
    tip.copy(rodEnd).applyMatrix4(tipToSea);
    if(changed){
      rig.from.copy(rig.lastPhase?rig.lastBob:tip);
      if(phase==="wait"||phase==="bite"||fight)rig.fishPoint.set(f.fishX??f.x,0,f.fishZ??f.z);
    }
    const wet=phase==="wait"||phase==="bite"||fight;
    const afloat=rig.float;
    if(wet||cast){
      const targetY=waterline(f.x,f.z);
      if(cast){
        const travel=smooth(.13,.78,age);
        afloat.lerpVectors(rig.from,swing.set(f.x,targetY,f.z),travel);
        afloat.y+=(2.0+1.15*(f.charge??0))*4*travel*(1-travel);
      }else{
        if(changed||!rig.lastPhase)afloat.set(f.x,targetY,f.z);
        const response=1-Math.exp(-dt*24);
        afloat.x=mix(afloat.x,f.x,response);afloat.z=mix(afloat.z,f.z,response);
        let dip=.018*Math.sin(seconds*5)+.05*tug;
        if(phase==="bite")dip=.23+.11*Math.sin(seconds*13);
        if(fight)dip=.07+.07*Math.sin(seconds*10);
        afloat.y=waterline(afloat.x,afloat.z)-dip;
      }
    }else{
      swing.copy(tip);swing.y-=caught ? .41 : .39;
      swing.x+=.048*Math.sin(seconds*2);swing.z+=.028*Math.cos(seconds*2.2);
      if(caught||miss){
        const t=smooth(0,caught ? .62 : .48,age);
        afloat.lerpVectors(rig.from,swing,t);afloat.y+=.26*Math.sin(t*Math.PI);
      }else afloat.copy(swing);
    }
    rig.lastBob.copy(afloat);bob.position.copy(afloat);
    bob.rotation.z=wet ? .13*Math.sin(seconds*5)+tug*.27 : .11*Math.sin(seconds*2.2);
    const distance=tip.distanceTo(afloat);
    let slack=cast ? .25 : .022;
    if(wet)slack=fight ? .025+.14*(1-tension) : .26+.06*Math.sin(seconds*1.7);
    const sag=Math.min(distance*.095,slack);
    for(let i=0;i<rig.linePos.count;i++){
      const t=i/(rig.linePos.count-1);
      rig.linePos.setXYZ(i,mix(tip.x,afloat.x,t),mix(tip.y,afloat.y+.16,t)-4*sag*t*(1-t),mix(tip.z,afloat.z,t));
    }
    rig.linePos.needsUpdate=true;
    rig.line.material.color.setHex(0xd5eee6).lerp(lineTarget.setHex(0xffb46b),fight?smooth(.52,.94,tension):0);
    for(let i=0;i<rig.rings.length;i++){
      const ring=rig.rings[i];ring.visible=wet;
      if(!wet)continue;
      const splash=phase==="bite"||fight&&f.surge;
      const elapsed=phase==="wait"&&twitchAge>=0&&twitchAge<.7?twitchAge:age;
      const cycle=(elapsed*(splash?1.65:.87)+i*.5)%1;
      const radius=(splash ? .18 : .095)+(splash ? .74 : .43)*cycle;
      ring.position.set(afloat.x,waterline(afloat.x,afloat.z)+.028+i*.003,afloat.z);
      ring.scale.setScalar(radius);ring.material.opacity=(1-cycle)*(splash ? .7 : .46);
    }
    fish.visible=(caught||wet)&&Number.isFinite(f.fishX)&&Number.isFinite(f.fishZ);
    if(fish.visible){
      const size=T.MathUtils.clamp((f.size??42)/100,.22,1.2);
      fish.scale.setScalar(size);
      rig.tail.rotation.y=(fight ? .46 : .26)*Math.sin(seconds*(fight?18:8));
      if(caught){
        fish.rotation.order="YXZ";fish.rotation.y=seconds*.9;
        fish.rotation.x=-Math.PI/2+.15*Math.sin(seconds*13);
        fish.position.copy(afloat);fish.position.y-=size*.48;
      }else{
        const follow=1-Math.exp(-dt*16),p=rig.fishPoint;
        const vx=f.fishX-p.x,vz=f.fishZ-p.z;
        p.x+=vx*follow;p.z+=vz*follow;
        const surface=waterline(p.x,p.z),strike=phase==="bite"||fight&&f.surge;
        fish.position.set(p.x,surface-(strike ? .045 : .14+.10*Math.sin(seconds*2.1)),p.z);
        const yaw=Math.hypot(vx,vz)>.04?Math.atan2(vx,vz):
          Math.hypot(afloat.x-p.x,afloat.z-p.z)>.08?Math.atan2(afloat.x-p.x,afloat.z-p.z):Math.PI-(f.bearing??0)*Math.PI/180;
        fish.rotation.order="YXZ";
        const turn=yaw-fish.rotation.y;
        fish.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(changed?1:follow);
        fish.rotation.x=(strike ? .21 : .065)*Math.sin(seconds*(strike?11:4));
      }
    }
    rig.lastPhase=phase;rig.lastClock=clock;
  };
}
