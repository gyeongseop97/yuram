// One repeating twin track and one iron cover. Store them side-by-side
// so a whole avenue can share a single material and one draw.
const height=512,track=184,length=15.5;
let sheet;
export function wearSheet(){
  if(sheet)return sheet;
  const canvas=document.createElement("canvas");
  canvas.width=256;canvas.height=height;
  const g=canvas.getContext("2d"),pixels=g.createImageData(256,height),data=pixels.data;
  let seed=337;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let y=0;y<height;y++){
    const t=y*Math.PI*2/height;
    const drift=2.8*Math.sin(t)+1.6*Math.sin(3*t);
    for(let x=0;x<track;x++){
      const i=(y*256+x)*4;
      const d=Math.abs(Math.abs(x-track/2-drift)-52);
      const load=.78+.12*Math.cos(2*t+x*.06)+.10*Math.sin(5*t-x*.03);
      const worn=Math.max(0,1-d/23)**1.35*.145+Math.max(0,1-d/10)*.133;
      data[i]=11;data[i+1]=15;data[i+2]=18;
      data[i+3]=255*worn*load*(.69+.47*random()+.085*Math.sin(x*1.08+t));
    }
  }
  // Cast ring, concentric lips, tread blocks, four drainage ports.
  for(let y=-32;y<32;y++)for(let x=-32;x<32;x++){
    const i=((256+y)*256+222+x)*4,r=Math.hypot(x,y);
    if(r>31)continue;
    let a=r>29?170:r>27?53:r>25?200:r>23?65:r>21?118:
      r<5?147:r<7?47:(Math.abs(x+y+64)%8<4&&Math.abs(x-y+64)%8<4)?54:106;
    if(Math.abs(Math.max(Math.abs(x),Math.abs(y))-17)<2&&Math.min(Math.abs(x),Math.abs(y))<4)a=215;
    data[i]=20;data[i+1]=24;data[i+2]=25;data[i+3]=a+random()*20;
  }
  g.putImageData(pixels,0,0);
  return sheet=canvas;
}

// {x,z,nx,nz,d,half}, where the normal points towards increasing lane
// index. The same trimmed runs are used for both vector paint and wear.
export function laneWear(){
  const position=[],uv=[],index=[];
  let lids=0,metres=0;
  function row(p,o,v,width){
    for(const sign of [-1,1]){
      const offset=o+sign*width;
      position.push(p.x+p.nx*offset,0,p.z+p.nz*offset);
      uv.push((sign<0?2:track-2)/256,v);
    }
  }
  function join(){
    const i=position.length/3-4;
    index.push(i,i+1,i+2,i+2,i+1,i+3);
  }
  function segment(a,b,count,allow=()=>true){
    const step=b.d-a.d;
    if(step<.03||Math.min(a.half,b.half)*2<count*2.52)return;
    for(let lane=0;lane<count;lane++){
      const u=(lane+.5)*2/count-1,phase=lane*.38197;
      if(!allow((a.x+b.x+u*(a.half*a.nx+b.half*b.nx))*.5,
        (a.z+b.z+u*(a.half*a.nz+b.half*b.nz))*.5))continue;
      for(const p of [a,b])row(p,u*p.half,phase+p.d/length,Math.min(1.36,p.half/count-.13));
      join();metres+=step;
    }
    const dx=(b.x-a.x)/step,dz=(b.z-a.z)/step;
    for(let d=Math.ceil((a.d-19)/47)*47+19;d<b.d;d+=47){
      if(d<a.d+.56||d>b.d-.56)continue;
      const t=(d-a.d)/step,off=1-1/count;
      const x=a.x+(b.x-a.x)*t+off*(a.nx*a.half*(1-t)+b.nx*b.half*t);
      const z=a.z+(b.z-a.z)*t+off*(a.nz*a.half*(1-t)+b.nz*b.half*t);
      if(!allow(x,z))continue;
      for(const along of [-.41,.41])for(const side of [-.41,.41]){
        position.push(x+dx*along-dz*side,.001,z+dz*along+dx*side);
        uv.push((222+Math.sign(side)*32)/256,.5+Math.sign(along)*32/height);
      }
      join();lids++;
    }
  }
  function street(chain,net){
    const other=s=>s.line===chain;
    for(const f of chain.frames){
      const r=f.q.road;
      if(r.kind!=="street"||r.width<6.4)continue;
      const count=r.oneWay?Math.round(r.width/3.25):r.width>=13?4:2;
      const first=Math.max(f.p.d,(chain.trim[0]?.s??0)+.6);
      const last=Math.min(f.q.d,chain.length-(chain.trim[1]?.s??0)-.6);
      const at=d=>{
        const t=(d-f.p.d)/f.len;
        return {x:f.p.x+(d-f.p.d)*f.dx,z:f.p.z+(d-f.p.d)*f.dz,
          nx:f.a[0]+(f.b[0]-f.a[0])*t,nz:f.a[1]+(f.b[1]-f.a[1])*t,
          half:f.p.half+(f.q.half-f.p.half)*t,d};
      };
      const pieces=Math.ceil((last-first)/10);
      for(let i=0;i<pieces;i++){
        const step=(last-first)/pieces,d=first+i*step;
        if(chain.marks?.some(m=>Math.abs(d+step/2-m.d)<m.half+step/2))continue;
        segment(at(d),at(d+step),count,(x,z)=>net.space(x,z,other)>.24);
      }
    }
  }
  return {position,uv,index,segment,street,get covers(){return lids;},get length(){return metres;}};
}

// Daegu's graded roads are painted into the terrain. Use source-atop to
// preserve coverage tags and tile cutouts. Work in original line metres,
// so a tire trace has the same phase in both adjacent tiles.
export function paintWheelPaths(g,run,plan,u,v,span){
  const {width,count,laneWidth}=plan;
  if(laneWidth<2.52||width<5.6)return;
  const half=width/2,w=Math.min(1.36,laneWidth*.5-.13);
  const tile=wearSheet();
  for(let i=1;i<run.length;i++){
    const a=run[i-1],b=run[i],step=b.d-a.d;
    if(step<.2||Math.max(a.x,b.x)<u-half||Math.min(a.x,b.x)>u+span+half||
        Math.max(a.z,b.z)<v-half||Math.min(a.z,b.z)>v+span+half)continue;
    const dx=(b.x-a.x)/step,dz=(b.z-a.z)/step;
    g.save();g.globalCompositeOperation="source-atop";
    g.transform(-dz,dx,dx,dz,a.x,a.z);
    for(let k=0;k<count;k++){
      const centre=(k+.5)*laneWidth-half;
      const phase=(a.d+length*k*.382)%length;
      for(let start=-phase;start<step;start+=length){
        const lo=Math.max(0,start),hi=Math.min(start+length,step);
        if(hi-lo<.02)continue;
        g.drawImage(tile,2,(lo-start)*height/length,track-4,(hi-lo)*height/length,
          centre-w,lo,2*w,hi-lo);
      }
    }
    for(let d=Math.ceil((a.d-19)/47)*47+19;d<b.d-.6;d+=47){
      if(d<a.d+.6)continue;
      g.drawImage(tile,190,224,64,64,half-laneWidth*.5-.41,d-a.d-.41,.82,.82);
    }
    g.restore();
  }
}
