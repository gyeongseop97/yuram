import {profile} from "./model-profiles.js";
import {transitText} from "./transport-signs.js";
import {parts} from "./travel-parts.js";

export function buildKtx(T,train,{box,rod,group,girder,paintMap},livery="sancheon",boarding=true){
  // Lofted car bodies: one cross-section is carried along each car and tapered into the nose.
  // Each strip of the section has its own colour, which gives the livery its clean bands.
  const text=(parent,title,x,y,z,w,h,ink,angle=0,weight="bold")=>{
    const map=paintMap(512,Math.round(512*h/w),(ctx,cw,ch)=>{
      if(title==="KTX"){
        for(let j=0;j<3;j++){
          ctx.fillStyle=j===1?"#299cd2":ink;
          ctx.fillRect(30+j*13,41+j*16,84-j*13,8);
        }
        transitText(ctx,title,cw*.587,ch*.478,cw*.67,ch*.917,ink,.069,weight);
      }else transitText(ctx,title,cw*.5,ch*.478,cw*.942,ch*.835,ink,.041,weight);
    },false);
    const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    panel.position.set(x,y,z);panel.rotation.y=angle;parent.add(panel);
  };
  const section=[[0,-.72],[1.30,-.72],[1.44,-.60],[1.56,-.10],[1.63,.60],[1.655,1.12],[1.66,1.34],[1.66,1.42],[1.615,2.30],[1.56,2.45],[1.43,2.70],[1.15,2.90],[.70,3.03],[0,3.06]];
  const liveries={
    sancheon:{body:0xf1f3f1,roof:0xd5dbda,skirt:0x7f888c,band:0x161c21,stripe:0x1d4f91,accent:0x1d4f91,pane:0x2f4558},
    classic:{body:0xe9ecea,roof:0xc9d0d0,skirt:0x9aa3a6,band:0x1f4f8f,stripe:0xf1f3f1,accent:0x1f4f8f,pane:0x1b2c40}
  };

  const look=liveries[livery],tint=new T.Color();
  const strip=[0x30363a,look.skirt,look.skirt,look.body,look.body,look.stripe,look.body,look.band,look.body,look.roof,look.roof,look.roof,look.roof];
  // z, width scale, height and underside of each station along the cab car.
  const nose=[[-40,.10,.55,.05],[-39.6,.34,1.05,-.25],[-38.8,.58,1.55,-.50],[-37.6,.78,2.05,-.66],[-36.2,.90,2.55,-.72],[-34.6,.97,3.05,-.72],[-33,1,3.5,-.72],[-31.6,1,3.78,-.72],[-18,1,3.78,-.72]];
  const at=([z,w,h,b],i,side)=>[side*section[i][0]*w,b+(section[i][1]+.72)/3.78*h,z];
  // Weld only the light normals across panel edges. The separate paint vertices
  // keep the sweeping bands crisp even on the curved nose.
  const xyz=[],rgb=[],smooth=[];
  const detail=parts(T),windows=parts(T);
  const roller=profile(T,[[-.104,.452],[-.074,.438],[.055,.438],[.068,.415],[.07,.34],[.081,.29],[.085,.135],[.139,.119]],
    {sides:12,key:"express-wheel",paint:j=>j<3?0x68727a:j===4?0x22282c:j===5?0x4c555c:0x90989d});
  const spring=profile(T,[[-.155,.125],[-.135,.158],[-.093,.127],[-.052,.148],[.04,.12],[.071,.143],[.123,.118]],
    {sides:6,key:"express-spring",paint:j=>j%2?0x545e62:0x283036});
  const bogieAt=z=>{
    box(0x2e3438,0,-.86,z,2.3,.26,3.1,train);
    for(const side of [-1,1])for(const dz of [-.95,.95]){
      detail.add(roller,0xffffff,side*.72,-1.02,z+dz,1,1,1,0,0,-side*Math.PI/2);
      detail.add(spring,0xffffff,side*1.07,-.938,z+dz*.65);
      box(0x555d62,side*1.08,-.94,z+dz,.14,.2,.4,train);
    }
  };
  function loft(stations,cab){
    const along=new T.Vector3(),around=new T.Vector3();
    const normals=(side,k,i)=>{
      const a=at(stations[Math.max(0,k-1)],i,side),b=at(stations[Math.min(stations.length-1,k+1)],i,side);
      const c=at(stations[k],Math.max(0,i-1),side),d=at(stations[k],Math.min(section.length-1,i+1),side);
      along.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      around.set(d[0]-c[0],d[1]-c[1],0);
      if(i===0||i===section.length-1)around.y=0;
      return around.cross(along).multiplyScalar(side).normalize().toArray();
    };
    for(let k=1;k<stations.length;k++)for(const side of [-1,1])for(let i=0;i<section.length-1;i++){
      const a=at(stations[k-1],i,side),b=at(stations[k],i,side),c=at(stations[k],i+1,side),d=at(stations[k-1],i+1,side);
      let color=strip[i];
      if(cab){
        // The blue of the nose sweeps back into the stripe; the cab car has no window band.
        if(i===7)color=look.body;
        if(stations[k][0]<=-34.6&&i>=3&&i<=6)color=look.accent;
        if(stations[k][0]<=-37.6&&i>=1&&i<=8)color=look.accent;
      }
      tint.setHex(color,T.SRGBColorSpace);
      const ns=[normals(side,k-1,i),normals(side,k,i),normals(side,k,i+1),normals(side,k-1,i+1)];
      const pts=[a,b,c,d];
      for(const j of side>0?[0,2,1,0,3,2]:[0,1,2,0,2,3]){
        xyz.push(...pts[j]);smooth.push(...ns[j]);rgb.push(tint.r,tint.g,tint.b);
      }
    }
    for(const [station,flip] of [[stations[0],1],[stations.at(-1),-1]]){
      tint.setHex(0x2a3034,T.SRGBColorSpace);
      for(const side of [-1,1])for(let i=0;i<section.length-1;i++){
        const a=at(station,i,side),b=at(station,i+1,side),centre=[0,station[3]+station[2]/2,station[0]];
        for(const point of side*flip>0?[centre,b,a]:[centre,a,b]){xyz.push(...point);smooth.push(0,0,-flip);rgb.push(tint.r,tint.g,tint.b);}
      }
    }
  }
  // Intermediate slices round off the leading fairing and preserve the
  // section positions used by the lights and the driver's glazing.
  const stations=[];
  for(let i=0;i<nose.length;i++){
    if(i>0&&i<8){
      const left=nose[i-1],right=nose[i],prev=nose[Math.max(0,i-2)],next=nose[Math.min(7,i+1)];
      stations.push(left.map((v,j)=>j===0?(v+right[j])*.5:
        Math.max(Math.min(v,right[j]),Math.min(Math.max(v,right[j]),(9*(v+right[j])-prev[j]-next[j])/16))));
    }
    stations.push(nose[i]);
  }
  loft(stations,true);
  bogieAt(-29.2);bogieAt(-20.4);
  const cars=[[-17.4,2.9],[3.4,23.7],[24.2,44.5]];
  for(const [a,b] of cars)loft([[a,1,3.78,-.72],[b,1,3.78,-.72]],false);
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(rgb,3));geo.setAttribute("normal",new T.Float32BufferAttribute(smooth,3));
  const body=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.22,side:T.DoubleSide}));body.castShadow=true;train.add(body);
  // Wraparound windscreen, side cab windows, headlights and the coupler hatch.
  const headlamp=profile(T,[[-.12,.078,.041],[-.107,.121,.055],[-.08,.135,.076],[.068,.141,.088],[.17,.106,.054],[.317,.031,.01]],
    {axis:"z",sides:12,power:.62,key:"express-headlight",paint:j=>j<2?0xfff4ce:j===2?0xc7e8ff:0x263d53});
  const hatch=profile(T,[[-.152,.175,.124],[-.127,.222,.158],[-.075,.253,.174],[.241,.288,.194]],
    {axis:"z",sides:16,power:.57,key:"express-hatch",paint:j=>j===0?0x1e3d67:j===1?0x173156:0x1d4f91});
  detail.add(hatch,0xffffff,0,.272,-39.928);
  for(const side of [-1,1]){
    // Keep the glass and its central mullion flush with the loft, including
    // the bend between the roof and the cab side.
    const v=[],ix=[];
    for(let k=6;k<=12;k++)for(let i=8;i<=13;i++){
      const p=at(stations[k],i,side);
      v.push(p[0]+(i===13?.031:.021)*side,p[1]+.024,p[2]);
      if(k===6||i===8||k>10&&i>10||k<=10&&i===9)continue;
      const j=v.length/3-1;
      ix.push(...(side>0?[j-7,j,j-1,j-7,j-6,j]:[j-7,j-1,j,j-7,j,j-6]));
    }
    const screen=new T.BufferGeometry();screen.setAttribute("position",new T.Float32BufferAttribute(v,3));
    screen.setIndex(ix);screen.computeVertexNormals();windows.add(screen,0x162b3b);
    const lamp=at(nose[2],5,side);
    detail.add(headlamp,0xffffff,lamp[0]*.973,lamp[1]+.072,lamp[2],1,1,1,-.13,side*.385);
    detail.add(headlamp,0xd24b32,lamp[0]*.974,lamp[1]-.12,lamp[2]+.055,.54,.51,.67,-.13,side*.385);
  }
  // Cooling grilles and the wordmark on the power car.
  for(const side of [-1,1]){
    for(let j=0;j<9;j++)box(0x3a4349,side*1.645,1.86,-29.6+j*.82,.05,.82,.5,train).rotation.z=side*.05;
    text(train,"KTX",side*1.672,.68,-22.4,2.5,.62,livery==="sancheon"?"#1d4f91":"#ffffff",side*Math.PI/2);
  }
  const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.14,metalness:.48,side:T.DoubleSide});
  const windowShape=profile(T,[[-.018,.33,.72],[.018,.33,.72]],
    {axis:"x",power:.32,sides:12,key:"express-window"});
  const roof=profile(T,[[-.5,.49,.036],[-.446,.695,.081],[-.37,.745,.116],[.37,.745,.116],[.446,.695,.081],[.5,.49,.036]],
    {axis:"z",power:.42,sides:12,key:"express-fairing"});
  for(const [index,[a,b]] of cars.entries()){
    const len=b-a,mid=(a+b)/2;
    for(const side of [-1,1]){
      for(let z=a+2.1;z<b-1.6;z+=1.72){
        if(boarding&&index===1&&side<0&&Math.abs(z-12)<1.6)continue;
        windows.add(windowShape,look.pane,side*1.653,1.87,z,1,1,1,0,0,side*.051);
      }
      text(train,"KTX",side*1.672,.72,a+2.2,1.5,.38,livery==="sancheon"?"#1d4f91":"#ffffff",side*Math.PI/2);
      text(train,(index+1)+"호차",side*1.672,.72,b-1.9,.9,.24,"#3a454c",side*Math.PI/2,"600");
      // Plug door with its window, step and yellow leading edges.
      const doorZ=index===1?12:a+1.1,door=group(side*1.665,doorZ,0,train);
      if(!(boarding&&index===1&&side<0)){
        box(look.body,0,1.02,0,.05,2.3,1.02,door);box(0x1a2228,side*.012,1.62,0,.04,.78,.5,door);box(0x9aa5a8,0,-.1,0,.3,.06,1.08,door);
        for(const dz of [-.52,.52])box(0x8c979b,side*.01,1.02,dz,.05,2.3,.03,door);
      }
    }
    box(0x1f2529,0,1.2,b+.33,2.7,2.86,.62,train);
    // Bogies, underfloor equipment and roof fairings.
    bogieAt(a+2.4);bogieAt(b-2.4);
    box(0x3a4146,0,-.92,mid,2.5,.42,len-8.6,train);
    detail.add(roof,look.roof,0,3.088,mid,1,1,len*.42);
    for(const side of [-1,1])box(look.skirt,side*1.43,-.72,mid,.06,.5,len-6.4,train);
  }
  // Pantograph on the second car.
  const pan=group(0,7.5,0,train);box(0x4a5257,0,3.2,0,1.1,.1,1.5,pan);
  girder(pan,[0,3.25,-.5],[0,3.95,.4],.06,0x30363a);girder(pan,[0,3.95,.4],[0,4.55,-.3],.05,0x30363a);box(0x30363a,0,4.57,-.3,1.5,.04,.26,pan);
  train.add(new T.Mesh(windows.finish(),glass),new T.Mesh(detail.finish(),new T.MeshStandardMaterial({vertexColors:true,roughness:.43,metalness:.32})));
  return train;
}
