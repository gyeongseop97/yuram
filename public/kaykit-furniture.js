// KayKit Furniture Bits 1.0, Kay Lousberg, CC0.
// Only a shop window, an active room or the catalogue requests the mesh data.
import * as T from "three";

let kit,request;
const shade=new T.Color();
function read(data,[offset,count,indexCount]){
  const nodes=new Float32Array(count*10),index=new Uint16Array(indexCount);
  const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  const total=new Float64Array(32),number=new Uint16Array(32);
  for(let i=0;i<count;i++,offset+=13){
    const j=i*10;
    for(let axis=0;axis<3;axis++){
      const v=data.getInt16(offset+axis*2,true)/1e4;
      nodes[j+axis]=v;
      nodes[j+3+axis]=data.getInt8(offset+6+axis)/127;
      bounds[axis]=Math.min(bounds[axis],v);
      bounds[axis+3]=Math.max(bounds[axis+3],v);
    }
    shade.setRGB(data.getUint8(offset+9)/255,data.getUint8(offset+10)/255,data.getUint8(offset+11)/255,T.SRGBColorSpace);
    shade.toArray(nodes,j+6);
    const channel=nodes[j+9]=data.getUint8(offset+12);
    total[channel]+=shade.r+shade.g+shade.b;number[channel]++;
  }
  for(let i=0;i<indexCount;i++)index[i]=data.getUint16(offset+i*2,true);
  const intensity=new Float32Array(count);
  for(let i=0;i<count;i++){
    const j=i*10+6,channel=nodes[j+3];
    intensity[i]=Math.min(1.45,(nodes[j]+nodes[j+1]+nodes[j+2])*number[channel]/(total[channel]||1));
  }
  return {nodes,index,intensity,bounds};
}
export function loadFurniture(){
  return request??=import("./kaykit-furniture-data.js").then(async({offsets,packed})=>{
    const compressed=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
    const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate"));
    const data=new DataView(await new Response(stream).arrayBuffer());
    kit=Object.fromEntries(Object.entries(offsets).map(([name,v])=>[name,read(data,v)]));
    return true;
  }).catch(()=>false); // Original procedural models stay usable offline.
}

// Fit the source to the existing collision rectangle and seat heights.
// The selected fabric inherits the home's palette and keeps its UV shading.
// Append directly to the destination mesh, with no per-chair materials.
function append(out,name,x,y,z,w,h,d,angle=0,palette={}){
  const {nodes,index,intensity,bounds:b}=kit[name];
  const sx=w/(b[3]-b[0]),sy=h/(b[4]-b[1]),sz=d/(b[5]-b[2]);
  const ox=(b[3]+b[0])*.5,oz=(b[5]+b[2])*.5,c=Math.cos(angle),s=Math.sin(angle);
  const lut=[];
  for(const key in palette)lut[key]=new T.Color(palette[key]);
  const start=out.xyz.length/3;
  for(let j=0;j<nodes.length;j+=10){
    const u=(nodes[j]-ox)*sx,v=(nodes[j+1]-b[1])*sy,a=(nodes[j+2]-oz)*sz;
    out.xyz.push(x+c*u+s*a,y+v,z-s*u+c*a);
    const nx=nodes[j+3]/sx,ny=nodes[j+4]/sy,nz=nodes[j+5]/sz;
    const len=Math.hypot(nx,ny,nz)||1;
    out.normal.push((c*nx+s*nz)/len,ny/len,(c*nz-s*nx)/len);
    const col=lut[nodes[j+9]],gain=(.88+.12*v/h)*(col?intensity[j/10]:1);
    out.colors.push((col?.r??nodes[j+6])*gain,(col?.g??nodes[j+7])*gain,(col?.b??nodes[j+8])*gain);
  }
  for(const v of index)out.index.push(start+v);
}

// If the first visit races the asset request, keep the old mesh until
// the replacement is ready. No new draw calls, lights or animation loop.
export function furnishBatch(data,draws,geometry,mesh){
  const arrays=[data.xyz,data.normal,data.colors,data.index];
  const prefix=arrays.map(a=>a.length);
  const insert=(...args)=>append(data,...args);
  function apply(){
    for(const {model} of draws)model(insert);
    mesh.geometry=geometry();
    mesh.geometry.userData.kaykit=true;
  }
  if(kit){apply();return;}
  for(const {fallback} of draws)fallback();
  const initial=mesh.geometry=geometry();
  let removed=false;
  initial.addEventListener("dispose",()=>{removed=true;});
  loadFurniture().then(ready=>{
    if(!ready||removed||mesh.geometry!==initial)return;
    arrays.forEach((a,i)=>a.length=prefix[i]);
    apply();initial.dispose();
  });
}
