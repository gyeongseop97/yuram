// Contact affects only the visible feet. Keep collision and routing levels intact.
export function pavingContact(T){
  const cells=new Map(),v=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  const bucket=(x,z)=>x*65536+z;
  function triangle(a,b,c){
    const dx=b.x-a.x,dz=b.z-a.z,ex=c.x-a.x,ez=c.z-a.z,det=dx*ez-ex*dz;
    if(Math.abs(det)<.002||Math.max(a.y,b.y,c.y)-Math.min(a.y,b.y,c.y)>.34)return;
    const left=Math.floor(Math.min(a.x,b.x,c.x)/6),right=Math.floor(Math.max(a.x,b.x,c.x)/6);
    const front=Math.floor(Math.min(a.z,b.z,c.z)/6),back=Math.floor(Math.max(a.z,b.z,c.z)/6);
    if((right-left+1)*(back-front+1)>480)return;
    const t={x:a.x,y:a.y,z:a.z,dx:dx/det,dz:dz/det,ex:ex/det,ez:ez/det,dy:b.y-a.y,ey:c.y-a.y};
    for(let x=left;x<=right;x++)for(let z=front;z<=back;z++){
      const key=bucket(x,z);
      let list=cells.get(key);
      if(!list)cells.set(key,list=[]);
      list.push(t);
    }
  }
  function mesh(geometry,matrix){
    const p=geometry.attributes.position,ix=geometry.index;
    if(!p)return;
    for(let i=0,n=ix?.count??p.count;i<n;i+=3){
      for(let j=0;j<3;j++)v[j].fromBufferAttribute(p,ix?ix.getX(i+j):i+j).applyMatrix4(matrix);
      triangle(v[0],v[1],v[2]);
    }
  }
  function face(points,indices){
    for(let i=0;i<indices.length;i+=3){
      for(let j=0;j<3;j++)v[j].fromArray(points[indices[i+j]]);
      triangle(v[0],v[1],v[2]);
    }
  }
  function height(x,z,datum,rise=.105){
    const list=cells.get(bucket(Math.floor(x/6),Math.floor(z/6)));
    if(!list)return datum;
    const limit=datum+rise;
    let y=datum;
    for(const t of list){
      // Most paving is horizontal. Reject other storeys and the underside
      // of a tile before calculating its barycentric coordinates.
      if(t.dy===0&&t.ey===0&&(t.y<=y||t.y>limit))continue;
      const u=(x-t.x)*t.ez-(z-t.z)*t.ex;
      if(u<-.00001||u>1.00001)continue;
      const w=t.dx*(z-t.z)-t.dz*(x-t.x);
      if(w<-.00001||u+w>1.00001)continue;
      const level=t.y+u*t.dy+w*t.ey;
      if(level>y&&level<=limit)y=level;
    }
    return y;
  }
  return {mesh,face,height};
}
