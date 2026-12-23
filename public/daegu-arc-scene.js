import * as T from "three";
import {arc,hill} from "./daegu-river.js";
import {registerRail} from "./daegu-obstacles.js";

// Local offsets from OSM way 609715811. Resample by arc length, so the
// membrane panels are almost the same width on straight and rounded sides.
const footprint=[[.59,-34.07],[4.23,-30.69],[9.31,-24.66],[13.18,-18.14],[14.88,-11.63],[15.85,-6.44],[16.09,-1.26],[15.85,2.85],[14.39,7.43],[12.22,15.15],[8.1,22.88],[4.47,27.94],[-.38,33.01],[-5.46,35.42],[-9.09,35.18],[-12.25,33.25],[-14.19,30.36],[-15.64,26.97],[-15.89,21.42],[-16.12,14.43],[-16.12,7.43],[-16.12,1.4],[-16.12,-5.12],[-15.4,-12.83],[-13.94,-19.83],[-12.25,-25.38],[-10.07,-30.21],[-7.88,-33.58],[-4.01,-35.51]];
function fabric(group,cols,rows,material,point){
  const coords=[],indices=[],colors=[];
  for(let r=0;r<=rows;r++)for(let j=0;j<=cols;j++){
    const [x,y,z,c]=point(j/cols,r/rows,j,r),i=coords.length/3;
    coords.push(x,y,z);colors.push(c.r,c.g,c.b);
    if(j&&r)indices.push(i-cols-2,i-1,i,i-cols-2,i,i-cols-1);
  }
  const g=new T.BufferGeometry();
  for(const [key,data] of [["position",coords],["color",colors]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
  g.setIndex(indices);g.computeVertexNormals();
  const mesh=new T.Mesh(g,material);
  mesh.receiveShadow=true;mesh.castShadow=true;group.add(mesh);
  return mesh;
}
export function arcScene(parent,k){
  const group=new T.Group(),f=k.frame(arc.x,arc.z,0,arc.grade);
  group.position.set(arc.x,arc.grade,arc.z);parent.add(group);
  const path=new T.CatmullRomCurve3(footprint.map(([x,z])=>new T.Vector3(x,0,z)),true);
  const glaze=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.32,side:T.DoubleSide});
  const stone=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const bank=fabric(group,96,26,stone,(u,t,j,r)=>{
    const x=41*Math.cos(u*2*Math.PI)*t,z=55*Math.sin(u*2*Math.PI)*t;
    const path=x<-6&&Math.abs(z)<3.8;
    const lawn=new T.Color(path?0xcbbfae:t<.4?0x999e94:0x7ca24f);
    return [x,hill(arc.x+x,arc.z+z)+.022,z,lawn.multiplyScalar(.97+.027*Math.sin(j*6+r*13))];
  });
  bank.castShadow=false;
  // The belly lifts off the plinth at each end. Three rows of inflated
  // panels and a thin folded lip wrap the open observation terrace.
  const profile=[[.61,0],[.72,.04],[.83,.13],[.91,.24],[.964,.38],[1,.55],[1.005,.72],[.986,.86],[.935,.965],[.865,1],[.81,.98],[.78,.935]];
  const ring=path.getSpacedPoints(256);
  fabric(group,256,33,glaze,(u,v,j,r)=>{
    const {x,z}=ring[j],i=Math.min(10,Math.floor(r/3)),t=r/3-i;
    const a=profile[i],b=profile[i+1],bend=(z/35)**2;
    const portal=x<0?4.15*Math.exp(-((z*z)/89)):0;
    const low=4.23+6.3*bend+portal,top=19.6+2.25*bend+.36*x/16;
    const seam=j%4===0||r%3===0,inflate=seam?0:.17*Math.sin(j%4*Math.PI/4);
    const s=a[0]+(b[0]-a[0])*t+inflate/16,h=a[1]+(b[1]-a[1])*t;
    const color=new T.Color(0x142739).lerp(new T.Color(0xe7f1f8),Math.min(1,Math.pow(h,1.8)*1.48));
    color.multiplyScalar((seam?.79:1.045)*(.92+.08*Math.sin(j*.068+h*3)));
    return [x*s,low+(top-low)*h,z*s,color];
  });
  fabric(group,96,1,stone,(u,t,j)=>{
    const a=u*2*Math.PI;
    return [11.38*Math.cos(a),3.92+t*12.25,19.29*Math.sin(a),new T.Color(j%3===0?0x32566b:0x122936)];
  });
  fabric(group,96,1,stone,(u,v)=>{
    const p=path.getPointAt(u);
    return [p.x*.84*v,arc.roof,p.z*.84*v,new T.Color(0xd0c8b9)];
  });
  for(let i=0;i<96;i++){
    const pair=[i,i+1].map(j=>{const p=path.getPointAt(j/96);return [p.x*.753,arc.roof+1.12,p.z*.753];});
    f.beam(...pair,.038,0x627b86);const [x,y,z]=pair[0];f.pole(x,y-.59,z,.03,1.18,0x60818c);
    const floor=arc.grade+arc.roof;
    registerRail(arc.x+x,arc.z+z,floor,arc.x+pair[1][0],arc.z+pair[1][2],floor,.04,1.16);
  }
  for(let j=-2;j<=2;j++){
    f.box(-11.5,5.85,j*1.29, .25,3.7,1.27,0x335568);
    f.box(-11.65,5.85,j*1.29-.6,.08,3.7,.06,0xaebdbf);
  }
  f.box(-12,7.9,0,3,.23,8,0xa5b1b8);
  f.sign(-13.53,7.43,0,5.8,.81,"디아크 문화관","THE ARC",1,-Math.PI/2);
  for(const s of [-1,1]){
    f.lamp(-11.7,5.72,s*3.25,.11,3.36,.11,0xfff0c9);
    f.box(-11.73,5.25,s*.18,.098,.75,.075,0xd9b978);
  }
  const y=arc.roof;
  f.mass(4,y+1.65,0,7,3.26,13,0x3c5f72);
  f.mass(4,y+3.4,0,8.8,.34,14.75,0xf4f3ec);
  f.sign(.37,y+2.8,0,5.6,.83,"물결 카페","RIVER TERRACE",3,-Math.PI/2);
  for(let j=-5;j<=5;j+=2)f.box(.44,y+1.6,j,.2,3.2,.12,0xb3bdb8);
  f.box(-.24,y+.53,0,1.7,1.05,5.1,0x956c4d);
  f.box(-.24,y+1.1,0,1.94,.115,5.33,0xe7d5bd);
  for(const z of [-13,-9,9,13]){
    f.pole(3,y+.36,z,.071,.72,0x4b5149);f.pole(3,y+.75,z,.73,.08,0xb67e4e);
    for(const a of [-1,1]){
      f.box(3+a,y+.45,z,.49,.09,.48,0xdbb27b);f.box(3+a*1.21,y+.72,z,.07,.56,.48,0xe4bb88);
      for(const b of [-.17,.17])f.pole(3+a,y+.215,z+b,.038,.43,0x414f4a);
    }
  }
  // Terrace access winds up the west bank. Inset path edges and
  // bollards sample the very same height as the visitor's feet.
  for(let i=0;i<19;i++){
    const x=-48+i*2;
    const a=hill(arc.x+x-1,arc.z),b=hill(arc.x+x+1,arc.z);
    f.box(x,.022+(a+b)/2,0,Math.hypot(2,b-a),.061,5.75,0xc2b9aa,0,0,Math.atan2(b-a,2));
    if(i%2===0)for(const s of [-1,1]){
      const h=hill(arc.x+x,arc.z+s*3.12);
      f.pole(x,h+.36,s*3.12,.081,.72,0x535957);
      f.lamp(x,h+.63,s*3.12,.168,.134,.168,0xffe5ac);
    }
  }
  for(let j=0;j<34;j++){
    const a=2*Math.PI*j/34,x=Math.cos(a)*42,z=Math.sin(a)*56;
    if(Math.abs(z)<6||Math.abs(x+42)<6&&z<0||z-x>52)continue;
    f.pole(x,.39,z,.07,.83,0x3a4f59);
    f.lamp(x,.775,z,.149,.161,.149,0xffd499);
    if(j%3===2)k.shrub(x+arc.x,arc.grade,z+arc.z,1.38,"fresh");
  }
  // Low pool reflecting the outline, rimmed in dark stone.
  const water=new T.MeshStandardMaterial({vertexColors:true,color:0x83c5c8,metalness:.12,roughness:.18,side:T.DoubleSide});
  fabric(group,80,1,water,(u,t)=>{
    const a=(u-.5)*Math.PI*1.12;
    return [Math.cos(a)*(11.5+t*9.3),4.047,Math.sin(a)*(17+t*12),new T.Color(0xffffff)];
  });
  for(let j=0;j<29;j++){
    const a=-1.6+j*.112;
    f.pole(20.72*Math.cos(a),4.09,28.95*Math.sin(a),.079,.29,0x729091);
  }
  // Edge lighting below the shell and the entrance canopy.
  for(let j=0;j<64;j++){
    const p=ring[j*4];
    f.lamp(.988*p.x,4.24+6.25*(p.z/35)**2+(.85*(19.5-4.24-4*(p.z/35)**2)),.988*p.z,.09,.095,.09,0xe3faff,0,true);
  }
  f.lamp(-13.21,7.73,0,.08,.085,7.3,0xffe5b3);
  return (visible,t,night)=>{
    group.visible=visible;
    if(visible){glaze.emissive.setHSL(.57+.115*Math.sin(t*.00026),.82,.52);glaze.emissiveIntensity=night*.38;}
  };
}
