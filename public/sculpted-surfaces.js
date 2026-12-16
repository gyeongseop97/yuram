// A chamfered section uses 24 shared vertices. The three vertices at a
// corner carry the adjoining face normals, so the bevel rolls into the
// flat panels. The original unit bounds are also the far-LOD bounds.
const templates=new WeakMap();
export function edgeProfile(T,cut=.075) {
  if(!templates.has(T))templates.set(T,new Map());
  const pool=templates.get(T);
  if(pool.has(cut))return pool.get(cut);
  const p=[],n=[],uv=[],idx=[];
  for(let corner=0;corner<8;corner++){
    const s=[0,1,2].map(axis=>corner&(1<<axis)?1:-1);
    for(let axis=0;axis<3;axis++){
      const v=s.map((sign,i)=>sign*(i===axis?.5:.5-cut));
      p.push(...v);n.push(...s.map((sign,i)=>i===axis?sign:0));
      uv.push(.5+v[(axis+1)%3],.5+v[(axis+2)%3]);
    }
  }
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  function triangle(i,j,k){
    a.fromArray(p,3*i);b.fromArray(p,3*j);c.fromArray(p,3*k);
    if(b.sub(a).cross(c.sub(a)).dot(a)>0)idx.push(i,j,k);else idx.push(i,k,j);
  }
  const quad=(i,j,k,l)=>{triangle(i,j,k);triangle(i,k,l);};
  for(let corner=0;corner<8;corner++){
    const v=corner*3;
    triangle(v,v+1,v+2);
    for(let i=0;i<3;i++){
      const bit=1<<i,j=(i+1)%3,k=(i+2)%3;
      if(!(corner&bit)){
        const next=(corner|bit)*3;
        quad(v+j,v+k,next+k,next+j);
      }
      if(!(corner&(1<<j|1<<k))){
        quad(v+i,(corner|1<<j)*3+i,(corner|1<<j|1<<k)*3+i,(corner|1<<k)*3+i);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setAttribute("normal",new T.Float32BufferAttribute(n,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.userData.bevel=true;
  pool.set(cut,g);return g;
}

// Don't round floor tiles, signs, long structural beams or mating faces.
export function furnishing(width,height,depth){
  const small=Math.min(width,height,depth),large=Math.max(width,height,depth);
  return small>=.045&&small<.68&&large<=1.9&&large<=small*7;
}
