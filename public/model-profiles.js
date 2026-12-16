// A section is [distance, half width, half depth, sideways offset,
// depth offset, superellipse exponent]. Sections run in increasing order.
// Shared indexed lofts are authored in the object's own local space.
const pools=new WeakMap();
export function profile(T,sections,{axis="y",sides=16,power=1,shape,paint,key}={}){
  let pool=pools.get(T);
  if(!pool)pools.set(T,pool=new Map());
  if(key&&pool.has(key))return pool.get(key);
  const p=[],uv=[],index=[],colors=[],col=new T.Color();
  const signed=(x,a)=>Math.sign(x)*Math.pow(Math.abs(x),a);
  function vertex(u,v,h,j,i){
    if(axis==="z")p.push(u,-v,h);
    else if(axis==="x")p.push(h,-u,v);
    else p.push(u,h,v);
    uv.push(i/sides,j/(sections.length-1));
    if(paint){col.set(paint(j,i,u,v,h));colors.push(col.r,col.g,col.b);}
  }
  for(let j=0;j<sections.length;j++){
    const [h,w,d=w,x=0,z=0,e=power]=sections[j];
    for(let i=0;i<sides;i++){
      const a=i*2*Math.PI/sides;
      const u=x+signed(Math.sin(a),e)*w,v=z+signed(Math.cos(a),e)*d;
      if(shape)vertex(...shape(u,v,h,a,j),j,i);else vertex(u,v,h,j,i);
      if(!j)continue;
      const m=j*sides+i,n=j*sides+(i+1)%sides;
      index.push(m-sides,n-sides,m,m,n-sides,n);
    }
  }
  const last=(sections.length-1)*sides;
  for(let i=1;i<sides-1;i++)index.push(0,i+1,i,last,last+i,last+i+1);
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  if(colors.length)g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  g.setIndex(index);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  if(key){g.userData.sharedProfile=true;pool.set(key,g);}
  return g;
}

export function cushion(T,variant="seat"){
  const back=variant==="back",pad=variant==="pad";
  const rows=back?[[-.5,.39,.28],[-.45,.46,.41],[-.31,.47,.47],[.14,.50,.49],[.41,.49,.41],[.48,.46,.33],[.50,.4,.22]]:
    [[-.50,.39,.39],[-.43,.47,.46],[-.26,.49,.49],[.02,.5,.5],[.29,.486,.488],[.43,.45,.45],[.49,.38,.38],[.50,.24,.24]];
  return profile(T,rows,{power:pad?.35:.47,sides:20,key:"cushion-"+variant,shape:(u,v,h)=>{
    if(back)return [u,v-.38*u*u-.21*h,h];
    const d=1-Math.min(1,4*(u*u+v*v));
    return [u,v,h-(pad?0:.105)*d*Math.max(0,h*2)];
  }});
}

export function turned(T,kind="post"){
  const sections={
    post:[[-.5,.5],[-.455,.5],[-.433,.43],[-.40,.43],[-.38,.35],[-.27,.34],[-.17,.385],[.14,.35],[.343,.303],[.39,.36],[.417,.445],[.472,.445],[.50,.49]],
    table:[[-.50,.475],[-.48,.495],[-.448,.495],[-.427,.475],[-.42,.47],[.29,.47],[.32,.495],[.39,.5],[.447,.493],[.49,.476],[.5,.452]],
    column:[[-.50,.5],[-.47,.5],[-.453,.47],[-.433,.465],[-.33,.482],[-.14,.499],[.075,.49],[.26,.46],[.438,.427],[.452,.454],[.49,.465],[.5,.469]],
    foot:[[-.5,.34],[-.47,.411],[-.426,.412],[-.41,.34],[-.34,.287],[.09,.375],[.22,.42],[.33,.39],[.43,.46],[.5,.5]]
  };
  return profile(T,sections[kind],{key:"turned-"+kind,sides:kind==="table"?28:12});
}
