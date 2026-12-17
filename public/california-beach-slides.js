import {lathe} from "./park-forms.js";
import {createSlideSpray} from "./beach-slide-spray.js";
import {slideTracks,slideProgress,radius,hubHeight,coneZ,onCone,coneAngle,funnelEntry,outletIndex} from "./beach-slide-motion.js";
import {slideTowers,slideTower,slideQueueRails} from "./california-beach-stairs.js";
import {batchRideParts} from "./gyeongju-world-attractions.js";
import {standSign} from "./regional-stands.js";

const turn=Math.PI*2,half=Math.PI/2,clamp=x=>Math.max(0,Math.min(1,x));
const pink=0xbd377e,blue=0x276eab,mint=0x20a9b2,white=0xe5e9d7;
const steel=0x7c9793,rail=0xc2d0c3,apricot=0xd89755,water=0x54cdd4;

export function buildBeachSlides(T,root,kit,rides){
  const {shape,box,cylinder}=kit,groups=[],seats={};
  const sphere=new T.SphereGeometry(1,14,10);
  const narrowRing=new T.TorusGeometry(1,.022,6,48);
  const up=new T.Vector3(0,1,0),p=new T.Vector3(),d=new T.Vector3(),right=new T.Vector3(),normal=new T.Vector3();
  const scratch=new T.Vector3(),frame=new T.Matrix4(),back=new T.Vector3();
  const shellMaterial=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.49,
    metalness:.045,emissive:0x362f3c,emissiveIntensity:.31});
  const wettedMaterial=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.24,
    metalness:.07,emissive:0x244142,emissiveIntensity:.22});
  const flowTime={value:0};
  wettedMaterial.onBeforeCompile=shader=>{
    shader.uniforms.slideFlowTime=flowTime;
    shader.vertexShader="varying vec2 vSlideFlow;\n"+shader.vertexShader
      .replace("#include <uv_vertex>","#include <uv_vertex>\nvSlideFlow = uv;");
    shader.fragmentShader="varying vec2 vSlideFlow;\nuniform float slideFlowTime;\n"+shader.fragmentShader
      .replace("#include <color_fragment>",`#include <color_fragment>
        float s = vSlideFlow.y - 2.9 * slideFlowTime;
        float x = vSlideFlow.x;
        float crest = pow(max(0.0, sin(3.9*s + 2.5*x + 1.4*sin(1.2*s+x))), 13.0);
        float streak = pow(max(0.0, sin(17.0*x + 1.1*sin(1.7*s))), 5.0);
        diffuseColor.rgb += (0.09 + 0.24*streak) * crest * vec3(0.75,0.97,0.92);
        diffuseColor.rgb *= 1.0 - 0.13*abs(x);`);
  };
  function group(parent,x=0,y=0,z=0,moving=false){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);if(moving)groups.push(g);return g;
  }
  function buildBase(id){
    const ride=rides.find(r=>r.id===id),g=group(root,ride.x,0,ride.z,true);
    g.name=ride.name;seats[id]=[];return g;
  }
  function beam(g,a,b,r,color=steel,rect=false){
    scratch.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const length=scratch.length();
    const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,z=(a[2]+b[2])/2;
    const m=rect?box(color,x,y,z,2*r,length,2*r,g):cylinder(color,x,y,z,r,length,8,g);
    m.quaternion.setFromUnitVectors(up,scratch.multiplyScalar(1/length));return m;
  }
  function barrier(g,a,b,posts=3){
    for(let i=0;i<=posts;i++){
      const s=i/posts;
      cylinder(steel,a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s+.54,a[2]+(b[2]-a[2])*s,.052,1.08,8,g);
    }
    for(const h of [.48,1.03])beam(g,[a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],.052,rail);
  }
  function shade(g,x,y,z,w,depth,color){
    for(const dx of [-1,1])for(const dz of [-1,1])
      cylinder(white,x+dx*(w/2+.13),y+1.64,z+dz*(depth/2-.04),.09,3.24,9,g);
    for(const side of [-1,1]){
      const cloth=box(color,x+side*w/4,y+3.25,z,w*.523,.13,depth+.32,g);cloth.rotation.z=-side*.24;
    }
  }
  // Alternating stair flights join an outside entrance landing to the dispatch deck.
  function tower(g,id,subtitle,color){
    const ride=rides.find(r=>r.id===id);
    const {cx,front,height,width,deck,landings,flights,rails}=slideTower(slideTowers[id]);
    const deckX=(deck.x0+deck.x1)/2,deckZ=(deck.z0+deck.z1)/2;
    const slab=(surface,paint,thickness)=>{
      const {x0,x1,z0,z1,y}=surface;
      box(paint,(x0+x1)/2,y-thickness/2,(z0+z1)/2,x1-x0,thickness,z1-z0,g);
    };
    for(const s of landings)slab(s,0xc8b591,s.y>.11?.19:.10);
    for(const f of flights){
      const dx=(f.x1-f.x0)/f.steps,rise=(f.y1-f.y0)/f.steps;
      for(let i=0;i<f.steps;i++){
        const x=f.x0+(i+.5)*dx,top=f.y0+(i+.5)*rise;
        box(0xb9a27e,x,top-rise/2,f.z,Math.abs(dx)+.004,rise,2*f.half,g);
        box(0xe6d1a4,x-.4*dx,top+.002,f.z,.052,.006,2*f.half-.04,g);
      }
      for(const side of [-1,1]){
        const z=f.z+side*(f.half-.082);
        beam(g,[f.x0,f.y0-.18,z],[f.x1,f.y1-.18,z],.109,steel,true);
      }
    }
    for(const {a,b,count} of rails)barrier(g,a,b,count);
    slab(deck,0xd7bf92,.24);
    const rear=Math.min(...flights.map(f=>f.z-f.half))-.27;
    const outerLeft=Math.min(...landings.map(l=>l.x0))-.20,outerRight=Math.max(...landings.map(l=>l.x1))+.20;
    for(const x of [outerLeft,outerRight])for(const z of [rear,deck.z0-.24,deck.z1+.18]){
      cylinder(0xa2b7ac,x,height/2,z,.145,height,10,g);box(0xd8cfb1,x,.16,z,.54,.32,.54,g);
    }
    for(let i=0;i<flights.length;i++){
      const f=flights[i],a=i%2?outerLeft:outerRight,b=i%2?outerRight:outerLeft;
      beam(g,[a,f.y0+.17,rear],[b,f.y1-.27,rear],.071,steel);
      beam(g,[b,f.y0+.17,rear],[a,f.y1-.27,rear],.071,steel);
    }
    shade(g,deckX,height,deckZ,deck.x1-deck.x0+.30,deck.z1-deck.z0+.24,color);
    standSign(T,g,ride.name,subtitle,Math.min(5.6,width),cx,height-.63,front-.022,"#245856","#ffeab1",1.02);
    box(0x769e8b,deck.x1-.47,height+.50,deck.z1-.46,.61,1.0,.53,g);
  }
  function curve(points){return new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),false,"centripetal");}
  function basis(path,t){
    path.getPoint(t,p);path.getTangent(t,d);
    right.crossVectors(d,up).normalize();normal.crossVectors(right,d).normalize();
  }
  function colouredMesh(g,vertices,colors,normals,flow){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    if(normals)geometry.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
    else geometry.computeVertexNormals();
    if(flow)geometry.setAttribute("uv",new T.Float32BufferAttribute(flow,2));
    const mesh=new T.Mesh(geometry,flow?wettedMaterial:shellMaterial);
    mesh.receiveShadow=true;mesh.castShadow=!flow;g.add(mesh);return mesh;
  }
  // A floor centreline defines both the wetted glass-fibre flume and the rider.
  // The tunnel runs around this floor, so the camera keeps its head clearance on a bend.
  function flume(g,path,{from=0,to=1,r,closed=false,spread=closed?Math.PI:1.50,palette,bank,joints=true,samples=72}){
    const segments=closed?20:14,vertices=[],colors=[],normals=[];
    const paletteRGB=palette.map(c=>new T.Color(c)),lip=new T.Color(white),stream=new T.Color(water);
    let previous;
    function floorFrame(t){
      basis(path,t);
      if(bank){right.applyAxisAngle(d,bank(t));normal.crossVectors(right,d).normalize();}
    }
    for(let i=0;i<=samples;i++){
      const t=from+(to-from)*i/samples;floorFrame(t);
      const ring=[];
      for(let j=0;j<=segments;j++){
        const a=-spread+2*spread*j/segments;
        ring.push({v:p.clone().addScaledVector(right,r*Math.sin(a)).addScaledVector(normal,r*(1-Math.cos(a))),
          n:right.clone().multiplyScalar(Math.sin(a)).addScaledVector(normal,-Math.cos(a))});
      }
      if(previous){
        for(let j=0;j<segments;j++){
          const band=Math.floor((i-1)/6)%palette.length;
          const seam=joints&&(i-1)%6===0;
          const c=(!closed&&(j===0||j===segments-1))?lip:paletteRGB[band];
          const rgb=c.clone();if(seam)rgb.multiplyScalar(.75);
          for(const {v,n} of [previous[j],ring[j],previous[j+1],previous[j+1],ring[j],ring[j+1]]){
            vertices.push(v.x,v.y,v.z);colors.push(rgb.r,rgb.g,rgb.b);normals.push(n.x,n.y,n.z);
          }
        }
      }
      previous=ring;
    }
    colouredMesh(g,vertices,colors,normals);
    if(closed){
      for(let i=0;i<=samples;i+=12){
        floorFrame(from+(to-from)*i/samples);
        const center=p.clone().addScaledVector(normal,r);
        const flange=shape(narrowRing,steel,center.x,center.y,center.z,g);
        flange.scale.set(r*1.019,r*1.019,2.5);flange.quaternion.setFromUnitVectors(back.set(0,0,1),d);
        for(let j=0;j<8;j++){
          const a=turn*j/8;
          const b=center.clone().addScaledVector(right,r*1.041*Math.sin(a)).addScaledVector(normal,r*1.041*Math.cos(a));
          const bolt=shape(sphere,rail,b.x,b.y,b.z,g);bolt.scale.setScalar(.042);
        }
      }
    }
    // Surface UVs follow distance along each bend, giving the water a continuous current.
    const wet=[],tints=[],flow=[];let prior,length=0;
    const prevPoint=new T.Vector3();
    for(let i=0;i<=samples;i++){
      floorFrame(from+(to-from)*i/samples);
      if(i)length+=p.distanceTo(prevPoint);prevPoint.copy(p);
      const row=[-.39,-.24,.23,.39].map(s=>({
        v:p.clone().addScaledVector(right,r*s).addScaledVector(normal,r*(1-Math.sqrt(1-s*s))+.036),s:s/.39,length}));
      if(prior)for(let j=0;j<3;j++){
        for(const {v,s,length:l} of [prior[j],row[j],prior[j+1],prior[j+1],row[j],row[j+1]]){
          wet.push(v.x,v.y,v.z);tints.push(stream.r,stream.g,stream.b);flow.push(s,l);
        }
      }
      prior=row;
    }
    colouredMesh(g,wet,tints,undefined,flow);
  }
  function supports(g,path,ts,r){
    for(const [i,t] of ts.entries()){
      basis(path,t);if(p.y<1.55)continue;
      const s=i%2?1:-1,foot=p.clone().addScaledVector(right,s*(r+1.0));foot.y=.18;
      const cap=foot.clone();cap.y=p.y-.25;
      beam(g,foot.toArray(),cap.toArray(),p.y>9?.19:.135);
      beam(g,cap.toArray(),[p.x,p.y-.19,p.z],.13);
      box(0xc8c0a4,foot.x,.15,foot.z,.89,.30,.89,g);
    }
  }
  function pool(g,x,z,w,h){
    box(0xd8d4b6,x,.16,z,w+.8,.32,h+.8,g);
    box(0x459daa,x,.31,z,w+.05,.22,h+.05,g);
    box(water,x,.436,z,w,.05,h,g);
    for(let j=0;j<8;j++){
      const dx=Math.sin(j*8.33)*w*.39,dz=Math.cos(j*4.33)*h*.37;
      box(j%3?0x81dfe1:0xd1efdc,x+dx,.47,z+dz,.48+.33*(j%4),.015,.037,g);
    }
    for(let i=0;i<4;i++)
      box(0xc9dacd,x+w*.32,.49+i*.095,z+h*.43+i*.27,2.5,.12,.32,g);
    const ladder=group(g,x-w*.50,0,z+h*.14);
    for(const dz of [-.29,.29]){
      beam(ladder,[-.44,.31,dz],[-.44,1.43,dz],.049,rail);
      beam(ladder,[-.44,1.43,dz],[.18,1.43,dz],.052,rail);
      beam(ladder,[.18,1.43,dz],[.18,.35,dz],.049,rail);
    }
    beam(ladder,[.18,.80,-.29],[.18,.80,.29],.043,rail);
  }
  function entryQueue(id,g,subtitle){
    const ride=rides.find(r=>r.id===id),x=ride.gate.x-ride.x,z=ride.gate.z-ride.z;
    const profile=slideTower(slideTowers[id]),points=profile.queue({x,z});
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
      const paving=box(0xe2cfaa,(a.x+b.x)/2,.071,(a.z+b.z)/2,2.20,.050,Math.hypot(dx,dz)+.14,g);
      paving.rotation.y=Math.atan2(dx,dz);
    }
    const aisle=points[1].x,turn=points[2].z;
    box(0xe2cfaa,aisle,.071,turn,2.2,.050,2.2,g);
    for(const {a,b,count} of slideQueueRails(profile,points))barrier(g,a,b,count);
    const sign=group(g,x-1.47,.05,z+1.3);sign.rotation.y=.43;
    for(const xx of [-.78,.78])cylinder(steel,xx,.8,0,.057,1.60,8,sign);
    standSign(T,sign,ride.name,subtitle,1.89,0,1.54,.05,"#306664","#fff2c7",.67);
  }
  function anchor(id,g,x,y,z,yaw,pose,view,companion){
    const object=group(g,x,y,z);object.rotation.y=yaw;
    seats[id].push({object,x:0,y:0,z:0,yaw:Math.PI,pose,camera:{eye:view[0],look:view[1],
      firstPerson:true,companion:{eye:companion[0],look:companion[1]}}});
  }
  // Continuous vinyl chambers with scalloped side seams. The four places
  // on the large raft stay aligned to the corresponding lobes.
  function chamber(clover){
    const ring=new T.TorusGeometry(1,.248,12,64),p=ring.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(y,x),distance=Math.hypot(x,y);
      const join=Math.cos((clover?4:3)*a)**24;
      const section=1-.037*join;
      const inflated=(1+(clover?.074*Math.cos(4*a):0)+(distance-1)*section)/distance;
      p.setXYZ(i,x*inflated,y*inflated,z*section);
    }
    ring.computeVertexNormals();
    return ring;
  }
  const chambers=[chamber(false),chamber(true)];
  const pads=lathe(T,[[0,-.012],[.85,-.012],[.997,.002],[.974,.013],[.79,.023],[0,.026]],12);
  const handle=new T.TubeGeometry(new T.CatmullRomCurve3([
    [-.14,0,0],[-.113,.068,0],[-.065,.083,0],[.065,.083,0],[.113,.068,0],[.14,0,0]]
    .map(p=>new T.Vector3(...p))),12,.024,6);
  function inflatable(g,r,color,clover=false){
    const e=shape(chambers[+clover],color,0,.25,0,g);e.rotation.x=half;e.scale.set(r,r,.78*r);
    const floor=cylinder(0x458e8a,0,.12,0,r*.87,.16,24,g);
    if(clover)floor.scale.z*=.97;
    const seams=clover?8:6;
    const seam=(distance)=>{
      const path=Array.from({length:12},(_,j)=>{
        const b=j*turn/12,s=r*(distance+.239*Math.cos(b));
        return new T.Vector3(0,.25+.186*r*Math.sin(b),s);
      });
      return new T.TubeGeometry(new T.CatmullRomCurve3(path,true),12,.009,4,true);
    };
    const weld=clover?[seam(1.074),seam(.926)]:[seam(1)];
    for(let k=0;k<seams;k++)shape(weld[k%weld.length],0xffecb4,0,0,0,g).rotation.y=turn*k/seams;
    for(let k=0;k<(clover?8:2);k++){
      const a=clover?turn*(k+.5)/8:(k?1:-1)*half,dx=Math.sin(a),dz=Math.cos(a);
      const h=.25+.19*r;
      const pad=shape(pads,0x29434d,dx*r,h-.012,dz*r,g);
      pad.rotation.y=a;pad.scale.set(.189,1,clover?.091:.072);
      shape(handle,0x344e58,dx*r,h,dz*r,g).rotation.y=a;
    }
  }
  const triple=buildBase("beach-triple"),twist=buildBase("beach-twist"),funnel=buildBase("beach-x");
  const triplePaths=[],bodyAnchors=[];
  tower(triple,"beach-triple","RAPID LANES",0x4b9c9d);
  pool(triple,...rides.find(r=>r.id==="beach-triple").pool);
  for(let lane=0;lane<3;lane++){
    const points=slideTracks["beach-triple"][lane];
    const path=curve(points),end=(points.length-3)/(points.length-1);
    triplePaths.push(path);
    const palette=lane===0?[0xb93379]:lane===1?[0xeb8c41]:[0x3469a4,white];
    if(lane===2){
      flume(triple,path,{from:0,to:.18,r:1.04,palette,samples:14});
      flume(triple,path,{from:.18,to:.67,r:1.04,closed:true,palette,samples:54});
      flume(triple,path,{from:.67,to:end,r:1.04,palette,samples:17});
    }else flume(triple,path,{to:end,r:1.02,palette,samples:63});
    supports(triple,path,[.12,.27,.41,.56,.70],1.05);
    const rider=group(triple,0,0,0,true);bodyAnchors.push(rider);
    anchor("beach-triple",rider,0,.13,0,0,"bodySlide",[[0,.66,-.04],[0,.30,-3.4]],
      [[.42,1.18,1.0],[0,.51,.01]]);
  }
  tower(twist,"beach-twist","FLASH TUNNEL",0x67a482);
  pool(twist,...rides.find(r=>r.id==="beach-twist").pool);
  const twistPath=curve(slideTracks["beach-twist"][0]),twistRafts=[];
  flume(twist,twistPath,{to:.082,r:1.35,palette:[0xde4d42],samples:12});
  flume(twist,twistPath,{from:.082,to:.866,r:1.35,closed:true,palette:[0xef553d,white,0xf1954e,0xc44837],samples:171});
  flume(twist,twistPath,{from:.866,to:.918,r:1.35,palette:[0xed6150],samples:15});
  supports(twist,twistPath,[.10,.20,.30,.39,.48,.55,.65,.74,.83],1.35);
  for(let i=0;i<2;i++){
    const raft=group(twist,0,0,0,true);twistRafts.push(raft);
    inflatable(raft,.60,i?0xe2bc49:0x9cc86e);
    anchor("beach-twist",raft,0,-.07,0,0,"tube",[[0,.99,-.08],[0,.66,-3.8]],
      [[.45,1.32,1.00],[0,.67,-.05]]);
  }

  // The real X has a magenta and blue cone with a broad upstream mouth.
  // Concentric cross-sections give both the ride shell and the lateral raft sweeps.
  tower(funnel,"beach-x","WHIRLWIND",0xdb9755);
  const coneV=[],coneColors=[],panels=24,bays=11,funnelColors=[new T.Color(blue),new T.Color(pink)];
  for(let i=0;i<bays;i++)for(let j=0;j<panels;j++){
    const a=j*turn/panels,b=(j+1)*turn/panels,u=i/bays,v=(i+1)/bays;
    const paint=funnelColors[(Math.floor(j/3)+Math.floor(i/4))%2];
    for(const pt of [onCone(u,a),onCone(v,a),onCone(u,b),onCone(u,b),onCone(v,a),onCone(v,b)]){
      coneV.push(...pt);coneColors.push(paint.r,paint.g,paint.b);
    }
  }
  colouredMesh(funnel,coneV,coneColors);
  for(let i=0;i<=bays;i++){
    const u=i/bays,r=radius(u);
    const hoop=shape(narrowRing,i===0||i===bays?white:steel,0,hubHeight(u),coneZ(u),funnel);
    hoop.scale.set(r+.08,r+.08,.44);
    if(i%3===0)for(const side of [-1,1]){
      const a=onCone(u,side*1.07,-.12),x=a[0]+side*.72;
      beam(funnel,[x,.25,a[2]],a,.18);box(0xc4b99d,x,.16,a[2],1.09,.32,1.09,funnel);
    }
  }
  for(let j=0;j<18;j++){
    const a=j*turn/18;
    beam(funnel,onCone(0,a,-.16),onCone(1,a,-.16),.053,steel);
    if(j%2===0)for(let i=0;i<6;i++)
      beam(funnel,onCone(i/6,a,-.13),onCone((i+1)/6,a+turn/18,-.13),.035,rail);
  }
  const funnelPath=curve(slideTracks["beach-x"][0]),fTotal=funnelPath.points.length-1;
  flume(funnel,funnelPath,{to:2/fTotal,r:2.05,palette:[mint],samples:15});
  flume(funnel,funnelPath,{from:2/fTotal,to:(funnelEntry-2)/fTotal,r:2.05,closed:true,palette:[mint,blue,pink],samples:66});
  flume(funnel,funnelPath,{from:(funnelEntry-2)/fTotal,to:funnelEntry/fTotal,r:2.7,spread:.66,
    bank:t=>coneAngle(0)*clamp((t*fTotal-funnelEntry+2)/1.8),palette:[mint,blue],samples:18});
  flume(funnel,funnelPath,{from:outletIndex/fTotal,to:(fTotal-2)/fTotal,r:1.98,palette:[mint],samples:23});
  supports(funnel,funnelPath,[.025,.07,.115,.155],2.05);
  pool(funnel,...rides.find(r=>r.id==="beach-x").pool);
  const xRaft=group(funnel,0,0,0,true);
  inflatable(xRaft,1.27,0xe8b63d,true);
  for(let i=0;i<4;i++){
    const a=i*half+Math.PI/4;
    anchor("beach-x",xRaft,Math.sin(a)*.86,-.02,Math.cos(a)*.86,a,"tube",
      [[.11,1.08,-.04],[-.20,.69,-3.0]],[[.34,1.60,.43],[0,.73,-1.05]]);
  }
  entryQueue("beach-x",funnel,"WHIRLWIND");
  entryQueue("beach-twist",twist,"FLASH TUNNEL");
  entryQueue("beach-triple",triple,"RAPID LANES");
  function follow(g,path,t,bank=0){
    basis(path,t);g.position.copy(p);right.applyAxisAngle(d,bank);
    normal.crossVectors(right,d).normalize();back.copy(d).negate();
    g.quaternion.setFromRotationMatrix(frame.makeBasis(right,normal,back));
  }
  const target=new T.Quaternion(),surfaceUp=new T.Vector3(),forward=new T.Vector3();
  batchRideParts(T,groups);
  const spray=createSlideSpray(T,[
    {id:"beach-x",seat:0,root:funnel,mount:xRaft,path:funnelPath,width:1.39},
    ...twistRafts.map((mount,seat)=>({id:"beach-twist",seat,root:twist,mount,path:twistPath,width:.72})),
    ...bodyAnchors.map((mount,seat)=>({id:"beach-triple",seat,root:triple,mount,path:triplePaths[seat],width:.43}))
  ]);
  let parked=false;
  function update(seconds,clock,sessions=[]){
    const tx=seconds("beach-x"),tt=seconds("beach-twist"),tb=seconds("beach-triple");
    flowTime.value=Number.isFinite(clock)?clock*.001%4096:tx;
    // Keep the water flowing at the dock while the rafts sit motionless.
    const idle=tx===0&&tt===0&&tb===0;
    if(parked&&idle)return;
    parked=idle;
    const xf=slideProgress("beach-x",tx),u=clamp((xf*fTotal-funnelEntry)/36);
    follow(xRaft,funnelPath,xf);
    const knot=xf*fTotal;
    if(knot>funnelEntry-2&&knot<outletIndex+1){
      // Lay the raft flat on the curved wall, including the approach to its lip.
      // Its heading stays continuous when the raft changes lateral direction.
      const a=coneAngle(u),heading=.58*Math.sin(turn*1.05*u);
      const blend=clamp(Math.min((knot-funnelEntry+2)/1.8,outletIndex+1-knot));
      surfaceUp.set(-Math.sin(a),Math.cos(a),.065).normalize();
      forward.set(Math.sin(heading),0,Math.cos(heading));
      right.crossVectors(forward,surfaceUp).normalize();forward.crossVectors(surfaceUp,right).normalize();
      target.setFromRotationMatrix(frame.makeBasis(right,surfaceUp,back.copy(forward).negate()));
      xRaft.quaternion.slerp(target,blend);
    }
    for(let i=0;i<twistRafts.length;i++){
      const t=slideProgress("beach-twist",tt,i);
      follow(twistRafts[i],twistPath,t,.25*Math.sin(t*turn*2.5)*Math.sin(t*Math.PI));
    }
    for(let i=0;i<triplePaths.length;i++){
      const t=slideProgress("beach-triple",tb,i);
      follow(bodyAnchors[i],triplePaths[i],t,i===2?.18*Math.sin(2*turn*t)*Math.sin(Math.PI*t):0);
    }
    spray(seconds,sessions);
  }
  update(()=>0);
  return {seats,update};
}
