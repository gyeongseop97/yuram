import {surfaceAt} from "./daegu-art-grid.js";
import {registerRail} from "./daegu-obstacles.js";

// Follow each approach's actual edges, independently of the expressway grade.
// The local road points north. Positive offsets face the river.
function at(points,z){
  const i=points.findIndex((p,i)=>i>0&&(points[i-1].z-z)*(p.z-z)<=0);
  const a=points[i-1],b=points[i],v=(b.x-a.x)/(b.z-a.z);
  const x=a.x+(z-a.z)*v,nx=1/Math.hypot(1,v);
  return {x,z,y:surfaceAt(x,z),nx,nz:-v*nx};
}
const point=(p,u,v)=>[p.x+u*p.nx,p.y+v,p.z+u*p.nz];
function boundary(a,b,u,h,r){
  const [x,y,z]=point(a,u,0),[X,Y,Z]=point(b,u,0);
  registerRail(x,z,y,X,Z,Y,r,h);
}
const stone=[0x969791,0xabaaa3,0x8e8f90,0xaca89f,0x94928a,0xa3a19c,0xb1ada5];
const leaf=[0x763d3c,0x8c4939,0x953939,0x884638,0x774a3b,0xa84440];
const ivory=0xd5d3ca,silver=0x9aa6ac;

// One mesh with the neighbouring elevated road. Recessed joints and the
// parapet openings remain visible even when shadows are disabled.
function retaining(mesh,a,b,i){
  const {ribbon,quad}=mesh;
  const band=(x,y,u,v,c,s,e)=>ribbon(a,b,x,y,u,v,c,s,e);
  const H=8.6,x=-7.36;
  band(x,-.55,x,H,0x55595a);
  for(let row=0;row<14;row++){
    const y=.62+row*.57,start=(row%2)*.25;
    for(let j=-1;j<2;j++){
      const lo=Math.max(0,start+j*.5)+.005,hi=Math.min(1,start+(j+1)*.5)-.005;
      if(hi<=lo)continue;
      const n=i*11+row*17+j*3+4,d=x+.047+(n%3)*.032;
      band(d,y,d,y+.54,stone[n%stone.length],lo,hi);
      band(d,y+.54,x,y+.57,0xc6c3ba,lo,hi);
      band(x,y,d,y,0x686860,lo,hi);
    }
  }
  band(x,H,x+.15,H,ivory);
  band(x+.15,H,x+.15,H+.26,0xbebeb6);
  band(x+.05,H+.26,x+.05,H+1.1,0x545456);
  band(x+.12,H+.26,x+.12,H+1.1,ivory,.0,.28);
  band(x+.12,H+.26,x+.12,H+1.1,ivory,.78,1);
  band(x+.12,H+1.1,x+.12,H+1.56,ivory);
  band(x+.12,H+1.56,-14.35,H+1.56,0x8c8c82);
  if(!i||i===63){
    const p=i?b:a;
    quad(point(p,x,-.5),point(p,x,H+1.56),point(p,-14.35,H+1.56),point(p,-14.35,-.5),0x989d96);
  }
  band(-7.34,.17,-5.7,.17,0x6b5948);
  band(-5.7,.17,-5.7,-.3,0xb8b4ab);
  // Share successive shrub outlines so that no sky or black end caps
  // show through the hedge on the way up the incline.
  function outline(j){
    const n=4*i+j,p={x:a.x+(b.x-a.x)*j/4,z:a.z+(b.z-a.z)*j/4,
      nx:a.nx+(b.nx-a.nx)*j/4,nz:a.nz+(b.nz-a.nz)*j/4,y:a.y+(b.y-a.y)*j/4};
    const y=1.03+.15*Math.sin(n*2.32)+.08*Math.sin(n*.72);
    return [point(p,-6.1,.16),point(p,-5.86+.11*Math.sin(n*6.77),y*.71),
      point(p,-6.25+.15*Math.cos(n*2),y),point(p,-6.74,y*.94),point(p,-7.21,.48)];
  }
  let prev=outline(0);
  for(let j=1;j<=4;j++){
    const next=outline(j);
    for(let k=0;k<4;k++)quad(prev[k],prev[k+1],next[k+1],next[k],leaf[(i+j*7+3*k)%6]);
    prev=next;
  }
  boundary(a,b,x,10.1,.15);
}
function barrier(mesh,a,b,s,i){
  const edge=5.43*s;
  function strip(x,y,u,v,c){mesh.ribbon(a,b,edge+s*x,y,edge+s*u,v,c);}
  strip(.04,.43,-.08,.52,0x899499);
  strip(-.08,.52,.01,.61,0x778186);
  strip(.01,.61,-.08,.7,0x9aa4a8);
  strip(-.08,.7,.04,.76,0xc1cacc);
  if(s>0){
    strip(-.046,1.055,-.046,1.14,0x707d83);
    strip(-.046,1.14,.065,1.14,silver);
  }
  const [x,y,z]=point(a,edge+.09*s,-.1);
  mesh.pier(x,z,y,{ux:a.nx,uz:a.nz},.065,.068,s>0?1.23:.84,0x6e767b);
  if(!(i%4))mesh.ribbon(a,b,edge-s*.094,.58,edge-s*.094,.7,0xece0bd,0,.06);
  boundary(a,b,edge,s>0?1.15:.8,.11);
}
function north(z){
  return at([{x:-11336.9,z:1652.7},{x:-11339.4,z:1679.6},{x:-11353.5,z:1790.6},{x:-11355,z:1823.2}],z);
}
export function buildDasaEdges(mesh,roads){
  for(let i=0;i<64;i++){
    const a=north(1668+i*2.25),b=north(1668+(i+1)*2.25);
    retaining(mesh,a,b,i);
    barrier(mesh,a,b,-1,i);
    if(i>3)barrier(mesh,a,b,1,i);
  }
  // Keep the separation island clear of the entry to the ramp and leave
  // the branching lane unobstructed until the two centre lines diverge.
  const path=roads[14632].points;
  // The right-hand exit continues into the local road past z=1809.
  // Begin the concrete wall only after both carriageways and their
  // shoulders have separated. The rendered cap and collision start together.
  const start=6; // z=1816, 18 m beyond the original wall tip
  for(let i=start;i<66;i++){
    const a=at(path,1798+3*i),b=at(path,1801+3*i);
    const r=(x,y,u,v,c,s,e)=>mesh.ribbon(a,b,x,y,u,v,c,s,e);
    if(i===start){
      mesh.quad(point(a,-4.33,-.24),point(a,-3.81,-.24),point(a,-4.01,.53),point(a,-4.33,.53),0xc3bfb4);
      mesh.quad(point(a,-4.33,.53),point(a,-4.01,.53),point(a,-4.08,1.21),point(a,-4.33,1.21),ivory);
    }
    r(-3.81,-.24,-3.81,.21,0xaca69c);
    r(-3.81,.21,-4.01,.53,0xc3bfb4);
    r(-4.01,.53,-4.08,1.21,ivory);
    r(-4.08,1.21,-4.33,1.21,0xeeeae2);
    r(-4.33,1.21,-4.33,-.33,0xc3c2bb);
    if(i%2===0)r(-4,.53,-4.066,1.21,0x959690,0,.013);
    boundary(a,b,-4,1.21,.21);
    if(i<8||i>43)continue;
    if(i<21){
      // At the nose the distance between the two roads is less than a
      // metre. Fit the paint and marker bases *between* their actual edges.
      const limit=p=>Math.min(5.15,(at(roads[14653].points,p.z).x-p.x)*p.nx-roads[14653].width/2-.38);
      const u=limit(a),v=limit(b);
      if(u<3.71)continue;
      const place=(p,w,y)=>point(p,w,y+surfaceAt(p.x+w*p.nx,p.z+w*p.nz)-p.y);
      mesh.quad(place(a,3.24,.044),place(a,u,.044),place(b,v,.044),place(b,3.24,.044),0x66696e);
      mesh.quad(place(a,3.3,.061),place(a,3.42,.061),place(b,3.42,.061),place(b,3.3,.061),0xf0eee0);
      mesh.quad(place(a,3.28,.064),place(a,3.6,.064),place(b,v,.064),place(b,v-.32,.064),0xf0eee0);
      const [x,y,z]=place(a,u-.16,.018),axis={ux:a.nx,uz:a.nz};
      mesh.pier(x,z,y,axis,.07,.07,.84,0xd85830);
      mesh.pier(x,z,y+.48,axis,.074,.074,.087,ivory);
      mesh.pier(x,z,y+.68,axis,.074,.074,.087,ivory);
    }else{
      r(3.7,-.25,3.7,.35,ivory);
      r(3.7,.35,4.88,.35,0x81894c);
      r(3.8,.32,4.1,.69,i%2?0x728345:0x658248);
      r(4.1,.69,4.73,.56,i%2?0x93a253:0x859c4c);
      boundary(a,b,3.84,.44,.14);
    }
  }
}
export function approachLights(k,roads){
  for(const z of [1687,1723,1759,1795,1824,1858,1892,1926,1960]){
    const n=z<1812,p=n?north(z):at(roads[14632].points,z);
    const f=k.frame(p.x,p.z,Math.atan2(-p.nz,p.nx));
    for(const side of n?[-1,1]:[-1]){
      const u=side*(n?5.81:4.41);
      const build=()=>{
        f.pole(u,4.24,0,.084,8.84,0x667076);
        f.beam([u,8.59,0],[u-1.92*side,8.79,0],.047,silver);
        f.beam([u,8.19,0],[u-1.02*side,8.71,0],.032,silver);
        f.mass(u-2.13*side,8.79,0,.74,.11,.27,0x646c70);
        f.lamp(u-2.13*side,8.719,0,.62,.05,.225,0xfff4ce);
      };
      if(f.lampPost)f.lampPost(u,8.8,build);else build();
    }
  }
}
