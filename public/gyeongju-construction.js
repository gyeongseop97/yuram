// Keep one mesh kit per district. Jobs in the same street block share its
// batches, materials and textures. A teleport can preempt a partly built block.
export function nearbyConstruction(eye,meshes,motion){
 const size=90,blocks=new Map();
 function add(p,draw){
  const x=Math.floor(p.x/size),z=Math.floor(p.z/size),id=x+","+z;
  let block=blocks.get(id);
  if(!block){block={x:(x+.5)*size,z:(z+.5)*size,jobs:[],cursor:0};blocks.set(id,block);}
  block.jobs.push(draw);
 }
 function nearest(){
  let selected,dist=Infinity;
  const vx=motion?.x||0,vz=motion?.z||0;
  const lead=Math.min(2.5,58/Math.max(1,Math.hypot(vx,vz)));
  const x=eye.x+vx*lead,z=eye.z+vz*lead;
  for(const [id,b] of blocks){
   const d=(eye.x-b.x)**2+(eye.z-b.z)**2;
   // Keep the block underfoot first, even after a teleport. For the next
   // few street corners favour those on the player's approach, retaining
   // the same jobs and final geometry even if the player changes direction.
   if(Math.abs(eye.x-b.x)<size/2&&Math.abs(eye.z-b.z)<size/2)return id;
   const cost=Math.min(d,(x-b.x)**2+(z-b.z)**2+12**2);
   if(cost<dist){dist=cost;selected=id;}
  }
  return selected;
 }
 function* assemble(decorations){
  let garden=decorations;
  while(blocks.size||garden){
   const startX=eye.x,startZ=eye.z;
   if(blocks.size){
    const id=nearest(),b=blocks.get(id);
    while(b.cursor<b.jobs.length){
     const work=b.jobs[b.cursor++]();
     if(work?.next)yield* work;
     yield;
     if((eye.x-startX)**2+(eye.z-startZ)**2>size**2)break;
    }
    if(b.cursor===b.jobs.length)blocks.delete(id);
    yield* meshes.finishSteps();
   }
   if(garden){
    // Keep seeded ponds and trees in their original random sequence.
    for(let n=0;n<64;n++){
     if(garden.next().done){garden=null;break;}
     yield;
     if((eye.x-startX)**2+(eye.z-startZ)**2>size**2)break;
    }
    yield* meshes.finishSteps();
   }
  }
 }
 return {add,assemble};
}
