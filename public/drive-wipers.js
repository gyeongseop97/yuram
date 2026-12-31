import * as T from "three";

// Local phase avoids jumps when intensity changes during a sweep. The motor
// parks at the bottom even when disabled halfway through its return stroke.
export function advanceBlade(s,seconds,rain,mode){
  const active=mode===2||mode===0&&rain>=.02;
  if(!s.phase&&(!active||s.wait>0)){
    s.wait=active?Math.max(0,s.wait-seconds):0;
    return .024;
  }
  s.phase+=seconds/(mode===2?.74:1.02-.19*rain);
  if(s.phase>=1){
    s.phase=0;s.wait=mode===2?0:1.74*(1-rain)**2+.08;
  }
  return .024+1.77*Math.sin(Math.PI*s.phase)**2;
}

// Model coordinates: +X is driver's left and +Z is forward. Measure the
// curved glass from its cowl up, independent of mesh winding and model rake.
const pivots=[.195,.567],park=.024;
function panel(source,strip){
  const rows=source[0][0][1]<source.at(-1)[0][1]?source:source.slice().reverse();
  const mid=rows[0].length>>1,width=rows[0].at(-1)[0]*2;
  const arc=[0],slope=[];
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1][mid],b=rows[i][mid];
    const dy=b[1]-a[1],dz=b[2]-a[2],d=Math.hypot(dy,dz);
    arc.push(arc[i-1]+d);
    slope.push([0,-dz/d,dy/d]);
  }
  const height=arc.at(-1),reach=Math.min(width*.364,height*.86);
  function surface(x,y,out){
    let hi=1;
    while(hi<arc.length-1&&arc[hi]<y)hi++;
    const a=rows[hi-1],b=rows[hi],t=(y-arc[hi-1])/(arc[hi]-arc[hi-1]);
    let j=1;
    while(j<a.length-1&&a[j][0]*(1-t)+b[j][0]*t<x)j++;
    const left=a[j-1][0]*(1-t)+b[j-1][0]*t,right=a[j][0]*(1-t)+b[j][0]*t;
    const f=(x-left)/(right-left);
    const low=a[j-1],high=b[j-1],low2=a[j],high2=b[j];
    out.set(x,(1-t)*(low[1]*(1-f)+low2[1]*f)+t*(high[1]*(1-f)+high2[1]*f),
      (1-t)*(low[2]*(1-f)+low2[2]*f)+t*(high[2]*(1-f)+high2[2]*f));
    return slope[hi-1];
  }
  // The two arms rotate through the same angle. Narrow windscreens have a
  // shorter sweep to leave at least 62 mm before the sloping A-pillar seal.
  let maxAngle=1.794;
  const mount=(.5-pivots[0])*width;
  for(let i=1;i<rows.length;i++){
    const edge=rows[i].at(-1)[0]-.062;
    maxAngle=Math.min(maxAngle,Math.PI*.5+Math.atan2(edge-mount,arc[i]));
  }
  const limit=Math.max(1.43,maxAngle);
  function rainSheet(){
    const geometry=strip(rows),uv=[];
    for(let i=0;i<rows.length;i++)for(const [x] of rows[i])uv.push(.5-x/width,arc[i]/height);
    geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    return geometry;
  }
  return {width,height,reach,limit,surface,rainSheet};
}

// Both exposed hinge caps, raised steel links, couplers and flexible rubber
// lips share one draw. Reposition their cross sections without allocating
// geometry per stroke. Only the base of each hinge touches the cowl.
function mechanism(panel){
  const {width,height,reach,surface}=panel;
  const geometry=new T.BufferGeometry(),pos=[],colors=[],indices=[],rings=[];
  const color=new T.Color();
  function piece(pivot,steps,start,end,half,bottom,top,paint){
    let index=pos.length/3;
    color.setHex(paint);
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      rings.push({pivot,d:(start+(end-start)*t)*reach,half,bottom,top,fixed:start<0});
      for(const shade of [.4,.58,1,.84]){
        pos.push(0,0,0);
        colors.push(color.r*shade,color.g*shade,color.b*shade);
      }
      if(i)for(let k=0;k<4;k++){
        const a=index+k,b=index+(k+1)%4;
        indices.push(a-4,a,b,b,b-4,a-4);
      }
      if(i===0||i===steps)indices.push(index,index+1,index+2,index,index+2,index+3);
      index+=4;
    }
  }
  for(const p of pivots){
    const x=(.5-p)*width;
    piece(x,1,-.03,.03,.018,-.004,.043,0x27313c);
    piece(x,1,-.015,.015,.009,.043,.047,0x536170);
    piece(x,7,0,.562,.008,.029,.041,0x34404d);
    piece(x,12,.178,1,.004,.006,.016,0x0f151b);
    piece(x,10,.187,.997,.007,.015,.023,0x25313b);
    piece(x,2,.497,.578,.012,.021,.046,0x151f26);
  }
  const position=new T.Float32BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage);
  geometry.setIndex(indices);geometry.setAttribute("position",position);
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,1.18,.76),1.7);
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const mesh=new T.Mesh(geometry,mat),v=new T.Vector3();
  mesh.name="exterior-wiper-pair";
  let current=-1;
  function pose(angle){
    if(angle===current)return;
    current=angle;
    const c=Math.cos(angle),s=Math.sin(angle);
    let i=0;
    for(const r of rings){
      const u=r.fixed?1:c,vp=r.fixed?0:s;
      const x=r.pivot-r.d*u,y=.026*height+r.d*vp;
      for(let k=0;k<4;k++){
        const offset=k===0||k===3?-r.half:r.half;
        const h=k<2?r.bottom:r.top,n=surface(x+offset*vp,y+offset*u,v);
        position.setXYZ(i++,v.x,v.y+h*n[1],v.z+h*n[2]);
      }
    }
    position.needsUpdate=true;
  }
  return {mesh,pose};
}

// The film is only needed on the locally occupied car. Texture coordinates
// use the same distances as the actual rubber edges above.
function filmTexture(quality){
  const canvas=document.createElement("canvas");
  canvas.width=quality==="high"?640:448;canvas.height=canvas.width/2;
  const w=canvas.width,h=canvas.height,g=canvas.getContext("2d");
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(new T.BufferGeometry(),mat);
  mesh.renderOrder=2;mesh.name="windshield-rain";
  const drops=Array.from({length:208},()=>({x:Math.random(),y:Math.random(),r:.5+Math.random()*1.45,at:0}));
  let last=-Infinity,previous=park;
  function draw(panel,time,angle,wet,speed){
    if(time>=last&&time-last<(quality==="low"?52:33))return;
    const dt=Math.min(.1,Math.max(0,(time-last)*.001));
    last=time;
    g.clearRect(0,0,w,h);
    const wind=Math.min(1,Math.abs(speed||0)/36);
    const count=Math.ceil(Math.sqrt(wet)*drops.length);
    for(let i=0;i<count;i++){
      const d=drops[i];
      if(time<d.at)continue;
      d.y=(1+d.y+dt*(.018-.192*wind)*d.r*.54)%1;
      if(angle!==previous){
        for(const p of pivots){
          const dx=(d.x-p)*panel.width,dy=(.974-d.y)*panel.height;
          const distance=dx*dx+dy*dy,rr=panel.reach**2;
          if(distance>rr||distance<rr*.03)continue;
          const a=Math.atan2(dy,dx);
          if(a>=Math.min(previous,angle)-.02&&a<=Math.max(previous,angle)+.02){
            d.at=time+270+(1-wet)*1000+Math.random()*1230;
            d.x=Math.random();d.y=Math.random();break;
          }
        }
        if(time<d.at)continue;
      }
      const x=d.x*w,y=d.y*h;
      g.beginPath();g.ellipse(x,y,d.r,d.r*(1.35+wind*1.9),0,0,Math.PI*2);
      g.fillStyle="#38698142";g.fill();g.strokeStyle="#e2faff80";g.stroke();
      g.beginPath();g.arc(x-d.r*.24,y-d.r*.63,d.r*.38,0,Math.PI*2);g.fillStyle="#f2fdffaf";g.fill();
    }
    previous=angle;map.needsUpdate=true;
  }
  return {mesh,draw};
}
let sheet;
export function makeWipers(group,geom,strip){
  let hardware,at,wet=0;
  const motor={phase:0,wait:0};
  function removeFilm(){if(sheet?.mesh.parent===group)sheet.mesh.removeFromParent();}
  function hide(){
    removeFilm();if(hardware)hardware.mesh.visible=false;
    at=undefined;wet=motor.phase=motor.wait=0;
  }
  function update(time,rain,mode,local,speed,quality){
    const dt=Math.min(.12,Math.max(0,(time-(at??time))*.001));
    at=time;
    if(!local&&!hardware&&rain<.02&&mode!==2)return;
    const p=geom.panel??=panel(geom.windshield,strip);
    if(!hardware){hardware=mechanism(p);group.add(hardware.mesh);}
    const raw=advanceBlade(motor,dt,rain,mode);
    const angle=park+(raw-park)*(p.limit-park)/1.77;
    hardware.mesh.visible=true;hardware.pose(angle);
    wet=Math.max(rain,wet-dt*.4);
    if(!local||wet<.02||typeof document==="undefined"){removeFilm();return;}
    sheet??=filmTexture(quality);
    if(sheet.mesh.parent!==group){
      sheet.mesh.geometry=p.sheet??=p.rainSheet();
      group.add(sheet.mesh);
    }
    sheet.draw(p,time,angle,wet,speed);
  }
  function dispose(){
    hide();
    if(!hardware)return;
    hardware.mesh.removeFromParent();
    hardware.mesh.geometry.dispose();hardware.mesh.material.dispose();hardware=null;
  }
  return {update,hide,dispose};
}
