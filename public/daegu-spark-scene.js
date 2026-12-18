import * as T from "three";
import {parts} from "./travel-parts.js";
import {profile} from "./model-profiles.js";
import {spark,wheel,gondola} from "./daegu-spark.js";

// The front of the mall faces +Z. All geometry shares the roof coordinate
// frame used for walking, the lift, and the actual passenger seats.
const pi=Math.PI,tau=2*pi,sides=[-1,1];
const red=0xd61b30,scarlet=0xf33438,ink=0x172637,steel=0x687986,ice=0xe9eef2,gold=0xffc04a;
const slab=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,7,1,true).rotateX(pi/2);
const darkGlass=0x385069,frame=0x263340;
const halfW=spark.width/2,halfD=spark.depth/2,base=-spark.height;
const solid=new T.MeshStandardMaterial({vertexColors:true,roughness:.59,metalness:.14});
const glazing=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,opacity:.16,side:T.DoubleSide});
glazing.forceSinglePass=true;

function batch(){
  const k=parts(T);
  function box(tint,x,y,z,w,h,d,yaw=0,tilt=0){
    k.add(slab,tint,x,y,z,w,h,d,0,yaw,tilt);
  }
  function beam(tint,dia,x,y,z,u,v,w){
    const dx=u-x,dy=v-y,dz=w-z,len=Math.hypot(dx,dy,dz);
    k.add(tube,tint,(x+u)/2,(y+v)/2,(z+w)/2,dia,dia,len,Math.atan2(-dy,dz),Math.asin(dx/len));
  }
  function bake(parent,material=solid){
    const mesh=new T.Mesh(k.finish(),material);
    mesh.receiveShadow=material===solid;parent.add(mesh);return mesh;
  }
  return {...k,box,beam,bake};
}

function sheet(w,h){
  const el=document.createElement("canvas");el.width=w;el.height=h;
  const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return {g:el.getContext("2d"),map};
}

// One type atlas for the street, the rooftop, directional signs and all
// numbered cars. Keep it legible on a phone without per-sign draw calls.
function lettering(parent){
  const {map,g}=sheet(1024,1024);
  const pos=[],uv=[],ix=[];
  const rows={
    spark:[0,0,1024,176,"S P A R K","#ffffff","#182739"],
    street:[0,176,1024,130,"스파크랜드   ↑  7F","#ffffff","#ce1834"],
    lift:[0,306,512,114,"1F  ↓  나가기","#ffffff","#122941"],
    board:[512,306,512,114,"대관람차  ↓","#222237","#ffd751"],
    park:[0,420,1024,100,"S P A R K   •   R O O F T O P   P A R K","#ffffff","#ec2440"],
    photo:[0,520,1024,140,"I  ♥  S P A R K","#ac1b33","#ffdd49"],
    shop:[0,660,512,92,"CITY GOODS","#e4ffe8","#194847"],
    food:[512,660,512,92,"소다 스탠드","#ffeac3","#bb4428"],
    cap:[0,752,512,85,"7F   스파크랜드","#ffe373","#132441"],
    elevator:[512,752,512,85,"엘리베이터   ↑","#ffffff","#132441"]
  };
  g.textAlign="center";g.textBaseline="middle";
  function paint([u,v,w,h,text,color,bg]){
    g.fillStyle=bg;g.fillRect(u,v,w,h);
    g.fillStyle=color;g.font="900 "+Math.round(h*.76)+"px Arial, 'Malgun Gothic', sans-serif";
    g.fillText(text,u+w*.5,v+h*.533,w*.91);
  }
  for(const r of Object.values(rows))paint(r);
  function sign(name,x,y,z,w,h,a=0){
    const [u,v,r,b]=rows[name],c=Math.cos(a)*w/2,s=Math.sin(a)*w/2;
    const start=pos.length/3;
    for(const j of sides)for(const i of sides){
      pos.push(x+i*c,y+j*h*.5,z-i*s);
      uv.push((u+(i<0?2:r-2))/1024,1-(v+(j>0?2:b-2))/1024);
    }
    ix.push(start,start+1,start+2,start+2,start+1,start+3);
  }
  function finish(){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(ix);
    const material=new T.MeshBasicMaterial({map});
    parent.add(new T.Mesh(geometry,material));
    const positions=new T.BufferAttribute(new Float32Array(wheel.count*12),3).setUsage(T.DynamicDrawUsage);
    const numbers=new T.BufferGeometry(),coords=[],order=[];
    for(let i=0;i<wheel.count;i++){
      const x=(i%14)*73,y=850+Math.floor(i/14)*76;
      paint([x,y,72,72,String(i+1).padStart(2,"0"),"#ffffff","#af1126"]);
      for(const v of sides)for(const u of sides)
        coords.push((x+(u<0?2:70))/1024,1-(y+(v<0?70:2))/1024);
      const n=i*4;order.push(n,n+1,n+2,n+2,n+1,n+3);
    }
    numbers.setAttribute("position",positions);numbers.setAttribute("uv",new T.Float32BufferAttribute(coords,2));
    numbers.setIndex(order);
    const plates=new T.Mesh(numbers,material);
    numbers.boundingSphere=new T.Sphere(new T.Vector3(wheel.x,wheel.radius,wheel.z),wheel.radius+3.7);
    parent.add(plates);
    return positions;
  }
  return {sign,finish};
}

// Alternating bands of glass, folded cladding and a six-flight panoramic
// escalator behind the mullions, lit from the shopping galleries at night.
function mall(k,bulbs,sign){
  const d=halfD,w=halfW,h=spark.height/7;
  k.box(ink,0,base/2-.34,0,spark.width-.44,-base+.32,spark.depth-.6);
  for(let i=0;i<7;i++){
    const y=base+h*(i+.5);
    for(const s of sides){
      const z=s*(d-.23);
      k.box(i%2?darkGlass:0x4c667b,0,y,z,2*w-.32,h-.06,.18);
      k.box(i===5?0xb0c3cd:0x778f9e,0,y+.49,z+s*.104,2*w-.32,.38,.035);
      k.box(0x354958,0,y+h*.5-.24,z+s*.15,2*w,.50,.27);
      k.box(ice,0,y+h*.5-.12,z+s*.19,2*w,.17,.28);
      k.box(darkGlass,s*(w-.15),y,0,.19,h-.03,2*d-.28);
      k.box(0x94a4b0,s*(w-.17),y+h*.5-.26,0,.35,.48,2*d-.25);
      for(let j=0;j<9;j++){
        k.box((i+j)%2?0x5f7889:0x76919d,s*(w-.046),y-.29,(j-4)*3.47,.027,2.33,3.21);
      }
    }
    for(let j=0;j<25;j++){
      const x=(j-12)*3.42;
      if(i>0&&x>5&&x<32)continue;
      k.box([0x526a83,0x7090a4,0x435c6b,0x748b9a][(j+3*i)%4],x,y-.04,d-.117,3.28,2.95,.065);
      if((j+2*i)%4===1||i===0)bulbs.box(0xffdda0,x,y+.84,d-.069,2.84,.29,.011);
    }
    if(i){
      const roll=(i%2?1:-1)*Math.atan2(h,13.8);
      k.box(ink,18.5,y,d-.08,27,h-.2,.14);
      k.box(steel,18.5,y-.24,d+.054,14.55,.58,.18,0,roll);
      k.box(ice,18.5,y-.09,d+.15,14.5,.16,.1,0,roll);
      k.box(0x80b8d3,18.5,y+.39,d+.05,14.43,.76,.16,0,roll);
      k.box(ink,18.5,y+.85,d+.11,14.43,.105,.13,0,roll);
      bulbs.box(0xffe0a9,18.5,y-.439,d+.169,14.45,.085,.05,0,roll);
    }
  }
  for(let i=-12;i<=12;i++)for(const s of sides)
    k.box(frame,(i+.5)*3.42,base/2,s*(d-.006),.088,-base,.08);
  for(const s of sides){
    for(let i=-4;i<=4;i++)k.box(ice,s*(w-.041),base/2,(i+.5)*3.47,.13,-base,.13);
    k.box(0xcad1d0,s*(w-4.5),base/2,d+.04,8.89,-base,.32);
    for(let i=0;i<13;i++)k.box(0x83919a,s*(w-.45-i*.68),base/2,d+.19,.098,-base,.23);
    const wall=x=>s*x;
    k.box(0x1b2e3a,wall(21.7),base+3.75,d+.14,34.1,1.05,.46);
    sign(s<0?"shop":"food",wall(21.7),base+3.78,d+.38,5.75,.97);
    k.box(0x296060,wall(21.7),base+3.15,d+.59,29,.13,1.27);
    for(let j=0;j<9;j++)k.box(frame,wall(7+j*3.58),base+1.52,d+.08,.18,3.25,.25);
    sign("spark",s*(w+.02),-5.32,0,21,3.77,s*pi*.5);
  }
  k.box(ink,-18,-7.01,d+.17,30.2,12.5,.47);
  sign("spark",-18,-6.3,d+.423,26.4,5.03);
  sign("park",-18,-10.55,d+.424,29.8,2.90);
  for(let i=0;i<5;i++)k.box(0x556474,-18,-2-i*.23,d+.449,29,.07,.07);
  // Recessed entrance and the street-side lift. The sign sits above
  // the player's head so it remains visible from the opposite pavement.
  k.box(ink,0,base+2.72,d+.17,10.21,5.54,.58);
  sign("street",0,base+4.72,d+.484,10,1.38);
  sign("elevator",0,base+3.31,d+.49,4.47,.66);
  for(const s of sides){
    k.box(0x97adb7,s*.764,base+1.38,d+.469,1.49,2.76,.07);
    k.box(0x668493,s*.764,base+1.06,d+.512,1.44,1.93,.04);
    k.box(ice,s*1.64,base+1.43,d+.5,.17,2.87,.17);
    bulbs.box(0xffbe65,s*4.8,base+1.89,d+.51,.113,3.89,.11);
  }
  k.box(steel,0,base+3.94,d+.88,10.33,.165,1.86);
  k.box(frame,0,-.093,0,w*2,.18,d*2);
}


// Paint the route to the boarding gate directly into the deck. No decals
// hovering over the floor, no frame-by-frame texture work.
function deck(root){
  const {map,g}=sheet(2048,768);
  g.translate(1024,384);g.scale(2048/spark.width,768/spark.depth);
  g.fillStyle="#6db6c6";g.fillRect(-44,-17,88,34);
  const arc=(x,z,r,a,b)=>{g.beginPath();g.arc(x,z,r,a,b);g.stroke();};
  for(const [x,z] of [[-35,1],[39,-6],[-7,-18]]){
    for(const [i,col] of ["#f5bb59","#fff1b3","#e66754","#ba5263"].entries()){
      g.strokeStyle=col;g.lineWidth=1.84;arc(x,z,4+1.8*i,0,tau);
    }
  }
  g.lineCap="round";
  for(const [w,col] of [[6.4,"#fbe6c5"],[6.03,"#cf645a"],[5.5,"#e47661"]]){
    g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(-25,9);
    g.bezierCurveTo(-25,14,-12,8,-4,8);g.bezierCurveTo(3,8,4,7,4,.25);g.stroke();
  }
  for(const x of [-19,-16,-13,-10,-7,-4]){
    const z=8+(x+5)**2*.013;
    g.strokeStyle="#ffeac5";g.lineWidth=.18;g.beginPath();g.moveTo(x-.4,z-.47);
    g.lineTo(x+.16,z);g.lineTo(x-.4,z+.47);g.stroke();
  }
  g.fillStyle="#293445";g.fillRect(-3,-4.75,14,3.51);
  g.fillStyle="#ffe686";g.fillRect(-.3,-1.21,8.6,.25);
  g.strokeStyle="#fffadd";g.lineWidth=.137;arc(31,5,1.05,0,tau);
  g.strokeStyle="#23344728";g.lineWidth=.024;g.beginPath();
  for(let x=-44;x<=44;x+=1.5){g.moveTo(x,-17);g.lineTo(x,17);}
  for(let z=-17;z<=17;z+=1.5){g.moveTo(-44,z);g.lineTo(44,z);}
  g.stroke();
  const floor=new T.Mesh(new T.PlaneGeometry(spark.width,spark.depth),new T.MeshStandardMaterial({map,roughness:.95}));
  floor.rotation.x=-pi/2;floor.receiveShadow=true;root.add(floor);
}

function rooftop(k,bulbs,glass,sign){
  for(const s of sides){
    const z=s*(halfD-.22),x=s*(halfW-.22);
    k.box(steel,0,.143,z,halfW*2,.286,.43);k.box(ice,0,1.26,z,halfW*2,.097,.105);
    k.box(steel,x,.143,0,.43,.286,halfD*2);k.box(ice,x,1.26,0,.105,.097,halfD*2);
    glass.box(0x89defb,0,.77,z,halfW*2,.93,.035);
    glass.box(0x89defb,x,.77,0,.035,.93,halfD*2);
    for(let i=-19;i<=19;i++)k.box(steel,i*2.27,.729,z,.064,1.13,.08);
    for(let i=-7;i<=7;i++)k.box(steel,x,.729,i*2.27,.08,1.13,.064);
    bulbs.box(0xffdb8e,0,1.21,z,halfW*2,.059,.08);
  }
  // Lift core and a slim projecting shade over the doors.
  k.box(0xf2eadb,-25,1.96,8,5.8,3.92,3.6);
  k.box(ink,-25,1.78,9.82,3.66,3.56,.14);
  for(const s of sides){
    k.box(0x849daa,-25+s*.664,1.36,9.91,1.28,2.72,.12);
    k.box(0xb3c4c8,-25+s*.665,1.49,9.977,1.26,.47,.025);
    k.box(red,-25+s*2.68,2,9.84,.22,4,.11);
    sign("cap",-25+s*2.91,2.18,8,3.43,.61,s*pi*.5);
  }
  sign("lift",-25,3.18,9.90,3.57,.77);
  k.box(scarlet,-25,3.88,8.23,6.13,.26,4.41);
  k.box(ink,-23.43,1.28,9.98,.22,.51,.074);
  bulbs.box(0xffdb66,-23.43,1.32,10.03,.116,.11,.036);
  // Gate clear of the moving cabin envelope.
  for(const s of sides){
    k.box(frame,wheel.x+s*3.8,1.53,-.40,.19,3.06,.19);
    k.box(gold,wheel.x+s*3.8,.66,-.4,.21,.41,.21);
    bulbs.box(0xfff0cc,wheel.x+s*3.8,1.83,-.293,.07,1.73,.04);
  }
  k.box(ink,wheel.x,3.18,-.40,8.23,.91,.26);
  sign("board",wheel.x,3.18,-.259,3.5,.8);
  sign("board",wheel.x,3.18,-.542,3.5,.8,pi);
  const planter=profile(T,[[0,.34],[.65,.52],[.7,.54],[.79,.54]],{sides:10});
  const shrub=new T.IcosahedronGeometry(1,0);
  for(const x of [-13,16,32]){
    for(let i=-2;i<=2;i++)k.box(0xb7723e,x,.433,14.5+.129*i,3,.077,.114);
    for(const s of sides){
      k.box(frame,x+s*1.1,.205,14.5,.141,.41,.61);
      k.box(frame,x+s*1.1,.681,14.82,.084,.615,.081);
      k.add(planter,0xe3d9ca,x+s*2.22,0,14.5);
      for(let i=0;i<5;i++)k.add(shrub,i%2?0x479864:0x316547,x+s*2.22+.28*Math.cos(i*1.26),
        .91+i%3*.153,14.5+.24*Math.sin(i*1.26),.347,.404,.341,0,i);
    }
    for(let j=0;j<3;j++)k.box(0xc48145,x,.661+j*.134,14.76,3,.109,.09);
  }
  const a=Math.atan2(27,8);
  k.box(ink,29.7,.367,4.62,5.6,.734,.47,a);
  sign("photo",29.7+.24*Math.sin(a),.371,4.62+.24*Math.cos(a),5.56,.692,a);
  for(const s of sides){
    const x=29.7+s*2.63*Math.cos(a),z=4.62-s*2.63*Math.sin(a);
    k.box(red,x,1.69,z,.066,2.22,.066);
    for(let j=0;j<8;j++){
      const t=tau*j/8;
      bulbs.box(0xffd84c,x+.25*Math.cos(t)*Math.cos(a),2.9+.25*Math.sin(t),
        z-.25*Math.cos(t)*Math.sin(a),.41,.105,.22,a,t);
    }
  }
}

// Twin rotating rims, four splayed legs and a separate, horizontal axle.
// Each suspended car stays upright. The red perimeter and its white spokes
// are a single wheel mesh, independent of the passenger transforms.
function buildWheel(root,k,bulbs){
  const {radius:r,count:n,x,z}=wheel,hub=r+2.55;
  const rotor=new T.Group();rotor.position.set(x,hub,z);root.add(rotor);
  const frameKit=batch(),light=batch();
  const axle=new T.CylinderGeometry(.5,.5,1,32).rotateX(pi/2);
  k.add(axle,ink,x,hub,z,.97,.97,6.35);
  for(const s of sides){
    const front=z+s*2.74;
    for(const j of sides){
      const edge=x+j*9.6;
      k.box(steel,edge,.3,z+s*3.5,1.7,.60,1.7);
      k.beam(ice,.87,x,hub,front,edge,.49,z+s*3.5);
      k.beam(red,.96,edge,.49,z+s*3.5,edge-j*1.15,3.02,z+s*3.41);
      bulbs.beam(0xffc5c2,.073,x,hub,front+s*.445,edge,.55,z+s*3.95);
    }
    k.beam(ice,.323,x-5.42,9.68,z+s*3.17,x+5.42,9.68,z+s*3.17);
    k.add(axle,red,x,hub,front,3.75,3.75,.86);
    k.add(axle,ice,x,hub,front+s*.45,3.32,3.32,.12);
    k.add(axle,scarlet,x,hub,front+s*.54,3.02,3.02,.145);
    for(let j=0;j<8;j++){
      const a=j*pi/4;
      bulbs.box(0xffebc1,x+.69*Math.cos(a),hub+.69*Math.sin(a),front+s*.63,1.14,.189,.1,0,a);
    }
  }
  const hue=new T.Color();
  for(let j=0;j<n;j++){
    const a=tau*j/n,b=a+tau/n,ax=Math.sin(a),ay=-Math.cos(a),bx=Math.sin(b),by=-Math.cos(b);
    const tint=hue.setHSL(j/n,.96,.61).getHex();
    frameKit.beam(red,.17,ax*r,ay*r,-1.63,ax*r,ay*r,1.63);
    for(const s of sides){
      const side=s*1.56;
      for(const size of [r,r-1.1]){
        frameKit.beam(red,.215,ax*size,ay*size,side,bx*size,by*size,side);
        light.beam(tint,.068,ax*size,ay*size,side+s*.122,bx*size,by*size,side+s*.122);
      }
      frameKit.beam(scarlet,.099,ax*r,ay*r,side,bx*(r-1.1),by*(r-1.1),side);
      frameKit.beam(red,.117,ax*(r-1.1),ay*(r-1.1),side,ax*r,ay*r,side);
      for(const dir of sides)frameKit.beam(ice,.043,Math.sin(a+dir*.99),-Math.cos(a+dir*.99),s*2.27,
        ax*(r-1.1),ay*(r-1.1),side);
      light.beam(tint,.062,ax*1.63,ay*1.63,s*2.24,ax*(r-1.16),ay*(r-1.16),s*1.68);
    }
  }
  // The double rim passes the seated eye line near the summit. Clip
  // only its foreground occluders for a rider, never the cabin itself.
  // Spectators and wide-angle photographs retain both complete rings.
  const clearance={value:0};
  function wheelMaterial(mat){
    mat.onBeforeCompile=shader=>{
      shader.uniforms.rimClearance=clearance;
      shader.vertexShader="varying vec3 rimEye;\n"+shader.vertexShader.replace("#include <project_vertex>",`
        #include <project_vertex>
        rimEye=mvPosition.xyz;`);
      shader.fragmentShader="uniform float rimClearance;varying vec3 rimEye;\n"+
        shader.fragmentShader.replace("#include <clipping_planes_fragment>",`
          #include <clipping_planes_fragment>
          if(dot(rimEye,rimEye)<rimClearance)discard;`);
    };
    return mat;
  }
  frameKit.bake(rotor,wheelMaterial(solid.clone()));
  const led=light.bake(rotor,wheelMaterial(new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})));
  return {rotor,led,clearance};
}


// The real ride has four-seat red aluminium gondolas with panoramic
// glazing. Keep the rider's solid canopy and corner posts, with a clearer
// view through the glass and no heavy central bar in front of their face.
// https://d-spark.kr/open_content/board/attraction_view.php?at_no=70
// https://www.jumarides.com/ferris-wheels/small-ferris-wheel/korea-spoke-ferris-whee.html
function fleet(root,positions){
  const hull=batch(),roof=batch(),glass=batch(),door=batch(),cabin=batch();
  const sill=profile(T,[[-.105,1.07,1.02],[-.07,1.176,1.126],[0,1.176,1.126]],{sides:12,power:.18});
  const cap=profile(T,[[1.858,1.16,1.105],[1.971,1.198,1.154],[2.147,1.086,1.044],[2.17,.894,.859]],
    {sides:12,power:.21});
  hull.add(sill,red);
  hull.box(0x475d6d,0,.007,0,2.18,.016,2.073);
  hull.box(0x7dc3d2,0,.018,0,.796,.009,1.719);
  hull.box(red,0,.263,-1.073,2.188,.523,.099);
  hull.box(ink,0,.531,-1.073,2.141,.047,.09);
  roof.add(cap,scarlet);
  roof.box(0xe4e7dc,0,2.185,0,.812,.096,.944);
  roof.box(ink,0,1.88,0,2.246,.072,2.198);
  roof.box(ice,0,1.838,0,1.221,.057,.597);
  roof.beam(steel,.156,0,2.43,-1.557,0,2.43,1.557);
  glass.box(0x8edcff,0,1.202,-1.078,2.10,1.283,.023);
  for(const s of sides){
    hull.box(red,s*1.115,.273,0,.11,.542,2.114);
    hull.box(ink,s*1.12,.557,0,.1,.048,2.033);
    hull.box(0x25374a,s*.791,.221,0,.407,.425,1.912);
    hull.box(0x305173,s*.68,.447,0,.529,.088,1.886);
    hull.box(0x386386,s*.948,.705,0,.098,.558,1.875);
    hull.box(0x9e1525,s*.841,.267,1.063,.557,.527,.105);
    hull.box(ink,s*.842,.542,1.063,.568,.049,.112);
    glass.box(0x8edcff,s*1.113,1.206,0,.018,1.267,2.025);
    glass.box(0x8edcff,s*.836,1.192,1.057,.491,1.286,.021);
    roof.beam(steel,.111,s*.582,2.112,0,0,2.421,0);
    glass.box(ink,s*.554,1.215,1.063,.051,1.317,.078);
    for(const j of sides){
      roof.box(red,s*1.095,1.143,j*1.048,.109,1.56,.111);
      roof.box(ink,s*1.024,1.193,j*1.048,.047,1.33,.07);
    }
  }
  // A pair of sliding leaves over the centre aisle. Each half is a
  // separate instance of one shared panel, retracted over the sidelights.
  door.box(red,0,.247,0,.541,.484,.061);
  door.box(frame,0,.505,0,.542,.054,.065);
  for(const s of sides)door.box(frame,s*.261,1.152,0,.026,1.42,.058);
  door.box(ice,0,.635,0,.209,.041,.075);
  // A single sheet per face avoids double tinting the occupied car.
  const pane=new T.PlaneGeometry();
  for(const s of sides){
    cabin.add(pane,0x93ceff,0,1.18,1.07*s,2.11,1.27,1,0,s>0?0:pi);
    cabin.add(pane,0x93ceff,s*1.114,1.18,0,2.06,1.27,1,0,s*pi/2);
  }
  const clear=glazing.clone();clear.opacity=.048;clear.forceSinglePass=true;
  const window=cabin.bake(root,clear);
  function instances(kit,material,n){
    const m=new T.InstancedMesh(kit.finish(),material,n);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.boundingSphere=new T.Sphere(new T.Vector3(wheel.x,wheel.radius+1.16,wheel.z),wheel.radius+3.7);
    root.add(m);return m;
  }
  const lacquer=solid.clone();
  lacquer.emissive.setHex(0x4d171e);
  const n=wheel.count,bodies=instances(hull,lacquer,n),tops=instances(roof,lacquer,n);
  const panes=instances(glass,glazing,n),leaves=instances(door,solid,2*n);
  const transforms=[bodies,tops,panes,leaves],matrix=new T.Matrix4();
  return (clock,self,night)=>{
    lacquer.emissiveIntensity=night;
    window.visible=self!=null;
    let t=0,d=0;
    for(let i=0;i<n;i++){
      const {x,y,z,angle}=gondola(clock,i);
      matrix.makeTranslation(x,y,z);
      bodies.setMatrixAt(i,matrix);tops.setMatrixAt(i,matrix);
      if(i===self)window.position.set(x,y,z);
      else{
        panes.setMatrixAt(t++,matrix);
        const ms=Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))*wheel.period/tau;
        const slide=Math.min(1,Math.max(0,(2910-ms)/410));
        const shift=.273+.535*slide*slide*(3-2*slide);
        leaves.setMatrixAt(d++,matrix.makeTranslation(x-shift,y,z+1.134));
        leaves.setMatrixAt(d++,matrix.makeTranslation(x+shift,y,z+1.134));
      }
      positions.setXYZ(i*4,x+.678,y+.09,z+1.119);
      positions.setXYZ(i*4+1,x+1.011,y+.09,z+1.119);
      positions.setXYZ(i*4+2,x+.678,y+.421,z+1.119);
      positions.setXYZ(i*4+3,x+1.011,y+.421,z+1.119);
    }
    positions.needsUpdate=true;panes.count=t;leaves.count=d;
    for(const mesh of transforms)mesh.instanceMatrix.needsUpdate=true;
  };
}

function closeUp(parent){
  const root=new T.Group();parent.add(root);
  const k=batch(),bulbs=batch(),glass=batch(),letters=lettering(root);
  mall(k,bulbs,letters.sign);deck(root);rooftop(k,bulbs,glass,letters.sign);
  const {rotor,led,clearance}=buildWheel(root,k,bulbs);
  const cars=fleet(root,letters.finish());
  const shell=k.bake(root);shell.castShadow=true;
  glass.bake(root,glazing);
  const lamps=bulbs.bake(root,new T.MeshBasicMaterial({vertexColors:true}));
  return {root,update(clock,night,slot){
    rotor.rotation.z=gondola(clock,0).angle;
    lamps.material.color.setScalar(.66+night*.55);
    led.visible=night>.07;
    if(led.visible)led.material.opacity=night*(.85+.12*Math.sin(clock*.0026));
    clearance.value=slot==null?0:3.45**2;
    cars(clock,slot,night);
  }};
}

// Beyond the next few blocks the steel ties and seat cushions are
// sub-pixel. Keep the silhouette, clock and lettering, with one instance
// per cabin. Static lettering and geometry are reused on the return trip.
function skyline(parent){
  const root=new T.Group();parent.add(root);
  const k=batch(),ring=batch(),car=batch(),r=wheel.radius,h=r+2.55;
  const glass=0x567085;
  k.box(glass,0,base/2-.19,0,spark.width,-base+.38,spark.depth);
  for(let i=0;i<7;i++)k.box(i===6?steel:0xc9cfd3,0,base+(i+1)*spark.height/7-.28,0,
    spark.width+.16,.55,spark.depth+.16);
  for(const s of sides){
    k.box(0xcad1d0,s*(halfW-4.5),base/2,halfD+.04,8.89,-base,.32);
    for(const j of sides)k.beam(ice,.95,wheel.x,h,wheel.z+s*2.74,wheel.x+j*9.6,0,wheel.z+s*3.5);
    k.box(0xf4e3cb,0,1.19,s*(halfD-.26),spark.width,.16,.16);
  }
  k.box(ice,-25,2,8,5.8,4,3.6);
  k.box(ink,-18,-7.01,halfD+.17,30.2,12.5,.47);
  k.box(red,-18,-10.55,halfD+.41,29.96,2.91,.08);
  const {map,g}=sheet(512,100);
  g.fillStyle="#182739";g.fillRect(0,0,512,100);g.textAlign="center";
  g.font="900 78px Arial, sans-serif";g.fillStyle="#ffffff";g.fillText("S P A R K",256,79,470);
  const logo=new T.Mesh(new T.PlaneGeometry(26.4,5.03),new T.MeshBasicMaterial({map}));
  logo.position.set(-18,-6.3,halfD+.44);root.add(logo);
  k.beam(red,3.55,wheel.x,h,wheel.z-3.14,wheel.x,h,wheel.z+3.14);
  for(const s of sides)k.add(new T.CircleGeometry(1.78,12),red,wheel.x,h,wheel.z+s*3.146,1,1,1,0,s<0?pi:0);
  k.bake(root);
  const hue=new T.Color();
  const glow=batch(),rim=wheel.count;
  for(let i=0;i<rim;i++){
    const a=tau*i/rim,b=tau*(i+1)/rim,x=Math.sin(a),y=-Math.cos(a);
    for(const s of sides){
      ring.beam(red,.356,x*r,y*r,s*1.52,Math.sin(b)*r,-Math.cos(b)*r,s*1.52);
      glow.beam(hue.setHSL(i/rim,.96,.61).getHex(),.178,x*r,y*r,s*1.71,Math.sin(b)*r,-Math.cos(b)*r,s*1.71);
    }
    ring.beam(ice,.134,0,0,0,x*r,y*r,0);
  }
  const rotor=ring.bake(root);rotor.position.set(wheel.x,h,wheel.z);
  const light=glow.bake(rotor,new T.MeshBasicMaterial({vertexColors:true}));
  car.box(red,0,.31,0,2.31,.62,2.23);
  car.box(ink,0,1.21,0,2.18,1.24,2.09);
  car.box(scarlet,0,1.98,0,2.35,.39,2.26);
  const cabins=new T.InstancedMesh(car.finish(),solid,rim),matrix=new T.Matrix4();
  cabins.boundingSphere=new T.Sphere(new T.Vector3(wheel.x,r+1.16,wheel.z),r+3.7);
  root.add(cabins);
  let last=-Infinity;
  return {root,update(clock,night){
    light.visible=night>.21;
    if(Math.abs(clock-last)<64)return;
    rotor.rotation.z=gondola(clock,0).angle;
    for(let i=0;i<rim;i++){
      const q=gondola(clock,i);
      cabins.setMatrixAt(i,matrix.makeTranslation(q.x,q.y,q.z));
    }
    cabins.instanceMatrix.needsUpdate=true;
    last=clock;
  }};
}

export function createSpark(parent,groundY){
  const root=new T.Group();
  root.name="동성로 스파크랜드";
  root.position.set(spark.x,groundY+spark.height,spark.z);
  root.rotation.y=spark.yaw;root.visible=false;parent.add(root);
  let park,far,detailed=false;
  return (clock,night,near,slot=null,distanceSquared=0)=>{
    root.visible=!!near;
    if(!near)return;
    // Hysteresis keeps both representations from flickering at a boundary.
    detailed=slot!=null||distanceSquared<(detailed?181:164)**2;
    if(detailed){
      park??=closeUp(root);park.root.visible=true;
      if(far)far.root.visible=false;
      park.update(clock,night,slot);
    }else{
      far??=skyline(root);far.root.visible=true;
      if(park)park.root.visible=false;
      far.update(clock,night);
    }
  };
}
