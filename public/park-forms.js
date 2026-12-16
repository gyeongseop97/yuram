import {profile} from "./model-profiles.js";

// Local, normalized pieces. The geometry key is shared across the entire
// attraction and its ride batches, while each vehicle keeps its own pose.
export function bucket(T,kind){
  const key="park-seat-"+kind;
  if(kind==="back")return profile(T,[
    [-.5,.28,.16],[-.45,.39,.39],[-.29,.41,.46],[-.09,.39,.43],
    [.10,.44,.41],[.29,.498,.46],[.38,.483,.44],[.47,.31,.33],[.50,.23,.26]],
    {key,power:.64,sides:12,shape:(x,z,y)=>[x,z+.35*y-1.25*x*x,y]});
  if(kind==="head")return profile(T,[
    [-.5,.31,.32],[-.42,.44,.41],[-.21,.475,.48],[.22,.49,.48],[.39,.444,.44],[.495,.31,.24]],
    {key,power:.66,sides:12,shape:(x,z,y)=>[x,z-.68*x*x,y]});
  return profile(T,[[-.50,.39,.41],[-.38,.48,.46],[.08,.5,.5],[.31,.47,.48],[.425,.40,.4],[.44,.25,.3]],
    {key,power:.53,sides:12,shape:(x,z,y)=>[x,z,y+(y+.5)*(.90*x*x-.092*z)]});
}

export function lathe(T,rows,count=24){
  return new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(r,y)),count);
}

// Two-sided fabric with a curved crown, valleys along the seams and a
// scalloped hem. One gore is shared by every panel in a canopy.
export function fabricPanel(T,count){
  const pos=[],index=[],rings=[[.002,0],[.31,-.14],[.65,-.40],[.885,-.67],[1,-.82],[.994,-.91]];
  for(const [j,[r,y]] of rings.entries())for(let i=0;i<=4;i++){
    const angle=2*Math.PI*(i/4-.5)/count,wave=Math.sin(i*Math.PI/4);
    const radius=r*(1-.018*wave);
    pos.push(Math.sin(angle)*radius,y-(j===5?.172:.044)*wave*r,Math.cos(angle)*radius);
    if(j&&i){
      const a=j*5+i;
      index.push(a-6,a-1,a,a-6,a,a-5);
    }
  }
  const n=pos.length/3,geometry=new T.BufferGeometry();
  const faces=index.length;
  for(let i=0;i<faces;i+=3)index.push(n+index[i+2],n+index[i+1],n+index[i]);
  geometry.setAttribute("position",new T.Float32BufferAttribute([...pos,...pos],3));
  geometry.setIndex(index);geometry.computeVertexNormals();return geometry;
}

export function placed(shape,g,parent,c,x,y,z,w,h,d){
  const m=shape(g,c,x,y,z,parent);m.scale.set(w,h,d);return m;
}
