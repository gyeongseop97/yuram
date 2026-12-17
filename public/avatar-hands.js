// A connected quad cage for the palm, thumb saddle, finger webs and four
// digits. The knuckle loops belong to the palm and the fingers together.
// Subdivision runs once per pose, never during animation.
function subdivide(T,points,faces) {
  const around=points.map(()=>[]), edges=new Map();
  const centres=faces.map(face=>{
    const p=new T.Vector3();
    for(const i of face)p.add(points[i]);
    return p.multiplyScalar(1/face.length);
  });
  const edgeKey=(a,b)=>Math.min(a,b)*points.length+Math.max(a,b);
  faces.forEach((face,k)=>face.forEach((a,j)=>{
    const b=face[(j+1)%face.length],key=edgeKey(a,b);
    if(!edges.has(key))edges.set(key,{a,b,faces:[]});
    edges.get(key).faces.push(k);
    around[a].push([b,k]);
  }));
  const vertices=points.map((p,i)=>{
    const n=around[i].length;
    const out=p.clone().multiplyScalar(n*(n-2));
    for(const [b,k] of around[i])out.add(points[b]).add(centres[k]);
    return out.multiplyScalar(1/(n*n));
  });
  for(const edge of edges.values()){
    const {a,b,faces:[u,v]}=edge;
    edge.index=vertices.length;
    vertices.push(points[a].clone().add(points[b]).add(centres[u]).add(centres[v]).multiplyScalar(.25));
  }
  const offset=vertices.length;
  vertices.push(...centres);
  const quads=[];
  faces.forEach((face,k)=>face.forEach((a,j)=>{
    const n=face.length,b=face[(j+1)%n],c=face[(j+n-1)%n];
    quads.push([a,edges.get(edgeKey(a,b)).index,offset+k,edges.get(edgeKey(c,a)).index]);
  }));
  return [vertices,quads];
}

export function sculptHand(T,side,pose="rest",passes=1) {
  const peace=pose==="peace",bar=pose==="bar",gripping=pose==="grip"||pose==="rail"||bar;
  const points=[],faces=[],rows=[];
  const vertex=(x,y,z)=>points.push(new T.Vector3(x,y,z))-1;
  const bridge=(a,b)=>a.forEach((p,i)=>{
    const j=(i+1)%a.length;
    faces.push([p,a[j],b[j],b[i]]);
  });
  // x runs from the little finger toward the thumb. y runs along the
  // fingers and positive z is the inside of the palm, in millimetres.
  for(const [y,width,thickness] of [[-27,48,38],[-4,46,34],[15,52,35],[38,62,34],[63,66,29],[86,67,25]]){
    const row=[[],[]];
    for(let f=0;f<2;f++)for(let i=0;i<5;i++){
      const u=(i-2)*.5,edge=Math.abs(u),t=Math.max(0,y)/86;
      const arch=5*u*u-4+Math.max(0,u)*7;
      const z=(f?1:-1)*thickness*(1-.34*edge**3)+arch*t+(f?u*5*t:0);
      row[f].push(vertex(u*width,y-t*t*(i===0?16:i===1?6:i===4?7:0),z));
    }
    const last=rows.at(-1);
    if(last){
      for(let i=0;i<4;i++){
        faces.push([last[1][i],last[1][i+1],row[1][i+1],row[1][i]]);
        faces.push([last[0][i+1],last[0][i],row[0][i],row[0][i+1]]);
      }
      faces.push([last[0][0],last[1][0],row[1][0],row[0][0]]);
      if(rows.length!==3&&rows.length!==4)
        faces.push([last[1][4],last[0][4],row[0][4],row[1][4]]);
    }
    rows.push(row);
  }
  for(let i=0;i<4;i++)faces.push([rows[0][0][i],rows[0][0][i+1],rows[0][1][i+1],rows[0][1][i]]);
  const last=rows.at(-1);
  for(let d=0;d<4;d++){
    let ring=[last[1][d],last[1][d+1],last[0][d+1],last[0][d]];
    const extended=peace&&d>=2,closed=gripping||peace&&!extended;
    const length=[70,90,99,91][d],width=[14.7,16.8,17.4,16][d];
    let x=(d-1.5)*33.5,y=[74,83,86,82][d],z=[1,-2,-3,2][d];
    const curve=extended?[0,.016,.015]:bar?[1.015,2.03,3.08]:closed?[.57,1.75,2.88]:
      pose==="open"?[0,.055,.11]:[.11,.36,.62].map(a=>a*(1.27-d*.23));
    const splay=extended?(d===2?-.24:.32):closed?0:(d-1.5)*(pose==="open"?.16:.043);
    let after=0;
    for(const [t,r,k] of [[.12,1.05,0],[.39,.95,0],[.49,1,1],[.68,.91,1],[.78,.91,2],[.92,.84,2],[1,.48,2]]){
      const angle=curve[k],a=Math.cos(angle),b=Math.sin(angle),step=length*(t-after);
      x+=step*splay;y+=step*a;z+=step*b;after=t;
      const next=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([u,v])=>
        vertex(x+width*r*u,y-b*width*r*v-a*splay*width*r*u,z+a*width*r*v));
      bridge(ring,next);ring=next;
    }
    faces.push(ring);
  }
  // Extrude the thumb out of the open side of the thenar pad. Its own
  // axis opposes the index as the hand closes round a handle.
  let base=[rows[2][1][4],rows[2][0][4],rows[3][0][4],rows[4][0][4],rows[4][1][4],rows[3][1][4]];
  const folded=gripping||peace;
  const path=bar?[[70,32,23,23],[63,31,49,20],[48,38,70,18],[32,50,78,16],[23,55,78,9]]:folded?[[68,41,26,23],[64,53,52,20],[46,67,75,19],[23,78,82,17],[13,81,80,9]]:
    [[70,46,18,24],[78,58,34,21],[82,73,44,19],[81,90,54,17],[78,101,58,9]];
  const axis=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
  const guide=new T.Vector3(0,1,0);
  for(let i=0;i<path.length;i++){
    const [x,y,z,r]=path[i],before=path[i-1]??[54,37,0],after=path[i+1]??path[i];
    axis.set(after[0]-before[0],after[1]-before[1],after[2]-before[2]).normalize();
    v.crossVectors(axis,guide).normalize();u.crossVectors(v,axis).normalize();
    const next=[];
    for(let j=0;j<6;j++){
      const a=(j+2.5)*Math.PI/3,h=Math.cos(a)*r,w=Math.sin(a)*r;
      next.push(vertex(x+u.x*h+v.x*w,y+u.y*h+v.y*w,z+u.z*h+v.z*w));
    }
    bridge(base,next);base=next;
  }
  faces.push(base);
  let verts=points,quads=faces;
  for(let i=0;i<passes;i++)[verts,quads]=subdivide(T,verts,quads);
  const pos=[],colors=[],tri=[];
  const skin=new T.Color(0xf2bd98),tip=new T.Color(0xed9f85);
  for(const {x,y,z} of verts){
    const tint=skin.clone().lerp(tip,Math.max(0,Math.min(.75,(y-72)/130)));
    colors.push(tint.r,tint.g,tint.b);
    // Ease into the circular wrist at the forearm pivot. A closed hand
    // shifts the fingers over the handle without pulling the wrist aside.
    const t=Math.min(1,Math.max(0,(y+3)/46)),open=t*t*(3-2*t);
    const bore=41+Math.min(0,y)*.43;
    const section=open+(1-open)*Math.min(1.24,bore/Math.max(.01,Math.hypot(x,z)));
    // On the bar, the thumb points inward, fingers over the top.
    if(bar)pos.push(-side*x*.001*section,-z*.001*section,y*.001);
    else if(peace)pos.push(-side*x*.001*section,y*.001,z*.001*section);
    else pos.push(-side*(z*section-(gripping?36*open:0))*.001,-y*.001,x*.001*section);
  }
  // The unsubdivided cage used at a distance has a six-sided thumb cap.
  for(const face of quads)for(let j=1;j+1<face.length;j++){
    if(side<0)tri.push(face[0],face[j],face[j+1]);
    else tri.push(face[0],face[j+1],face[j]);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geom.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geom.setIndex(tri);geom.computeVertexNormals();
  return geom;
}
