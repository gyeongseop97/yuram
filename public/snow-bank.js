import * as T from "three";
import {waterLight} from "./water-shader.js";

// Keep just the two edges of each stone, after the renderer has trimmed
// entrances, crossings and driveways. No second road query, no collision
// mesh. A patch shares its source tile's lifetime and its weather uniform.
export function kerbSpan(lines,position,i,j){
  for(const k of [i,j]){
    const a=(k+3)*3,b=(k+8)*3;
    lines.push(position[a],position[a+1]-.015,position[a+2],
      position[b],position[b+1]+.004,position[b+2],position[(k+6)*3+1]-position[a+1]+.007);
  }
}
let snow;
function surface(){
  if(snow)return snow;
  snow=new T.MeshLambertMaterial({color:0xf6faff,vertexColors:true,side:T.DoubleSide});
  snow.onBeforeCompile=shader=>{
    shader.uniforms.bankWeather=waterLight(T).surfaceWeather;
    shader.vertexShader="uniform vec2 bankWeather;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      // Positions hold the full depth. Each vertex melts into the surface
      // beneath it, keeping portions of the side wall exposed at first.
      float bankFill=smoothstep(0.012,0.74,bankWeather.y);
      transformed.y-=uv.x*(1.-bankFill);
    `);
  };
  snow.customProgramCacheKey=()=>"kerb-snow-v1";
  return snow;
}

// One batch per existing block. Offsets are fractions of the local stone
// width so the rolled lip stays inside its 34 cm gutter, even on a bend.
export function driftGeometry(lines,small=false,elevation=null){
  const position=[],uv=[],color=[],index=[];
  let previous=-1;
  for(let i=0;i<lines.length;i+=14){
    const distance=Math.hypot(lines[i]-lines[i+7],lines[i+2]-lines[i+9]);
    if(distance<.03||Math.max(lines[i+6],lines[i+13])<.014){previous=-1;continue;}
    const steps=Math.ceil(distance/(small?1.85:1.18));
    let joined=previous>=0;
    for(let j=0;joined&&j<7;j++)joined=lines[i+j]===lines[i+j-7];
    if(!joined)previous=-1;
    for(let j=joined?1:0;j<=steps;j++){
      const t=j/steps,mix=k=>lines[i+k]+(lines[i+k+7]-lines[i+k])*t;
      const x=mix(0),z=mix(2),ground=mix(1),rise=mix(6),cross=mix(4)-ground-rise;
      const dx=mix(3)-x,dz=mix(5)-z;
      const wave=Math.sin(x*1.94+z*.97)*.21+Math.sin(z*2.95-x*1.17)*.14+
        Math.sin(x*.57-z*.4)*.24+Math.sin(x*.33+z*.27)*.16;
      const amount=Math.min(1,Math.max(0,rise/(small?.038:.065)));
      const depth=(small?.058:.127)*(1+wave)*amount;
      const first=position.length/3;
      function push(v,base,fill,shade){
        const px=x+v*dx,pz=z+v*dz;
        position.push(px,ground+cross*v+base+fill+(elevation?elevation(px,pz):0),pz);
        uv.push(fill,0);
        color.push(shade*.85,shade*.924,Math.min(1,shade*1.025));
      }
      // The underside intersects the gutter, not the lane. A blue-grey
      // occluded rim gives the front a contact shadow without a shadow map.
      push(-.69-wave*.14,-.023,0,.47);
      push(-.41-wave*.11,.004,rise*.52+depth*.23,.72);
      push(-.09-wave*.04,.007,rise+depth*.56,.91);
      push(.32+wave*.09,rise-.012,.021+depth,1.05);
      push(.87,rise-.012,.018+depth*.62,.98);
      push(1.23+wave*.15,rise-.038,0,.65);
      if(previous!==-1)for(let k=0;k<5;k++){
        const a=previous+k,b=first+k;
        index.push(a,a+1,b,b,a+1,b+1);
      }
      previous=first;
    }
  }
  if(!index.length)return null;
  const g=new T.BufferGeometry();
  for(const [key,data,n] of [["position",position,3],["uv",uv,2],["color",color,3]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,n));
  g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

// WebGLRenderer updates visible LOD nodes before submitting their children.
// Dry streets never build/upload snow, and distant tiles don't allocate it.
const centre=new T.Vector3(),eye=new T.Vector3();
class SnowBank extends T.LOD{
  constructor(lines,small,source){
    super();
    this.name="연석에 쌓인 눈";this.userData.dynamic=true;this.userData.snowBank=true;
    this.lines=new Float32Array(lines);this.small=small;
    this.weather=waterLight(T).surfaceWeather;
    const geometry=source.geometry;
    if(!geometry.boundingSphere)geometry.computeBoundingSphere();
    this.bounds=geometry.boundingSphere.clone();
    this.release=()=>this.bank?.geometry.dispose();
    geometry.addEventListener("dispose",this.release);
  }
  // Seoul drapes, then removes and batches its original kerbs. Keep the
  // companion in the same district and sample the very same grade grid.
  drape(elevation){
    const stone=this.parent;
    stone.geometry.removeEventListener("dispose",this.release);
    this.elevation=elevation;
    if(stone.parent)stone.parent.add(this);
  }
  raycast(){}
  update(camera){
    if(this.weather.value.y<=.018){if(this.bank)this.bank.visible=false;return;}
    centre.copy(this.bounds.center).applyMatrix4(this.matrixWorld);
    eye.setFromMatrixPosition(camera.matrixWorld);
    const range=this.bounds.radius+(this.small?66:99)+(this.bank?.visible?16:0);
    if((eye.x-centre.x)**2+(eye.z-centre.z)**2>range*range){
      if(this.bank)this.bank.visible=false;
      return;
    }
    if(this.lines){
      const g=driftGeometry(this.lines,this.small,this.elevation);
      this.lines=null;this.elevation=null;
      if(!g)return;
      const mesh=this.bank=new T.Mesh(g,surface());
      mesh.receiveShadow=true;mesh.raycast=()=>{};mesh.matrixAutoUpdate=false;
      mesh.userData.dynamic=true;
      this.add(mesh);mesh.updateMatrixWorld(true);
    }
    if(this.bank)this.bank.visible=true;
  }
}
export function snowBank(mesh,lines,small=false){
  if(lines.length){
    mesh.snowBank=new SnowBank(lines,small,mesh);
    mesh.add(mesh.snowBank);
  }
  return mesh;
}
