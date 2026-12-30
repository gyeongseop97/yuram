// Damaged shells own their vertex buffers. Never change a shared template
// or deform the wheel mounts, windscreen, seats or the driver's camera.
export function panelDamage(v,panels){
 const originals=panels.map(m=>m.geometry);
 let level=0;
 return function apply(dent){
   const k=Number.isInteger(dent)&&Math.abs(dent)<=3?dent:0;
   if(k===level)return;
   level=k;
   panels.forEach((mesh,i)=>{
     const g=originals[i];
     if(mesh.geometry!==g)mesh.geometry.dispose();
     mesh.geometry=k?g.clone():g;
     if(!k)return;
     const p=mesh.geometry.attributes.position,sign=Math.sign(k);
     for(let j=0;j<p.count;j++){
       const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
       const end=Math.min(1,Math.max(0,(z*sign-v.L+.8)/.75));
       if(!end||y>1.19)continue;
       const crease=Math.max(0,1-Math.abs(x/v.W-.28)*.71);
       const depth=Math.abs(k)*.123*end*end*crease;
       p.setXYZ(j,x+depth*.11,y+depth*(y<.56?-.36:.56)*Math.cos(6*x),z-sign*depth);
     }
     mesh.geometry.computeVertexNormals();
   });
 };
}