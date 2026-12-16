import {profile} from "./model-profiles.js";

// Reusable contours are defined in normalized local coordinates. A dish,
// the food that shrinks as it is eaten and its cutlery remain independent.
export function foodForms(T){
  const form=(key,rows,opts={})=>profile(T,rows,{sides:12,key:"kitchen-"+key,...opts});
  const round=(key,rows,opts={})=>form(key,rows.map(([h,r])=>[h,r]),opts);
  const morsel=form("morsel",[[-.49,.35,.28],[-.34,.475,.438],[-.03,.494,.5],
    [.26,.49,.469],[.455,.394,.365],[.5,.25,.18]],{power:.51,sides:8,
    shape:(x,z,y)=>[x+.07*z,z+.052*x,y+.072*Math.sin(7*x)*z]});
  const leaf=form("leaf",[[-1,.045,.05],[-.92,.38,.26],[-.66,.7,.33],[-.27,.847,.42],
    [0,.994,.473],[.32,.91,.398],[.65,.85,.38],[.87,.53,.29],[1,.198,.18]],{axis:"x",sides:10,
    shape:(t,z,x,a,j)=>{
      const edge=z*(2+.25*Math.sin(17*x));
      return [t*.47-.75*edge*edge-.33*x*x-.14*Math.cos(j*2)*edge,edge,x];
    }});
  const rice=round("rice",[[-.89,.41],[-.76,.78],[-.39,.973],[.085,.974],[.48,.88],[.8,.60],[.96,.28]],
    {sides:18,shape:(x,z,y,a)=>[x,z,y+.039*Math.sin(a*4+y*5)]});
  const egg=round("egg",[[-.84,.31],[-.46,.84],[-.12,1],[.30,.94],[.58,.72],[.82,.34]],
    {sides:23,shape:(x,z,y,a)=>[x*(1+.11*Math.sin(5*a)),z*(1+.098*Math.cos(6*a)),y+.16*Math.cos(3*a)]});
  const radish=round("dough",[[-.91,.37],[-.47,.84],[.12,1],[.62,.87],[.97,.49]],
    {shape:(x,z,y,a)=>[x+.13*Math.cos(a*2),z,y*.54+.52*Math.cos(x*4)*z+.4*x]});
  const mushroom=round("mushroom",[[-.92,.46],[-.61,.61],[-.4,.93],[-.17,1],[.22,.965],[.69,.71],[.93,.39],[.99,.127]]);
  const fish=form("fillet",[[-1,.39,.55,0,-.21],[-.86,.76,.78,0,-.07],[-.24,.95,.93],
    [.18,1,.88],[.74,.89,.86],[.95,.67,.53],[1,.27,.43]],{axis:"z",power:.48,
    shape:(x,y,z)=>[x+.093*z,y+.29*z*z,z]});
  const tray=form("tray",[[0,.292,.195],[.006,.296,.2],[.017,.306,.208],[.044,.31,.215],
    [.05,.307,.212],[.05,.297,.202],[.046,.293,.198],[.041,.286,.191]],{power:.18,sides:40});
  const dish=new T.LatheGeometry([[0,0],[.53,0],[.556,.04],[.57,.12],[.78,.36],[.94,.65],[1,.895],
    [.985,.98],[.938,1],[.887,.854],[.773,.59],[.53,.32],[0,.27]].map(([r,y])=>new T.Vector2(r,y)),24);
  const stick=form("stick",[[-.5,.92,.92],[-.483,1,1],[-.43,.91,.91],[-.409,1,1],
    [-.28,.96,.96],[.4,.55,.55],[.49,.48,.48],[.5,.33,.33]],{power:.68,sides:8});
  const handle=form("cutlery",[[-.5,.26,.33],[-.47,.5,.48],[-.26,.445,.46],[.12,.28,.37],
    [.42,.24,.32],[.5,.42,.33]],{axis:"z",power:.64,sides:10});
  const spoon=round("spoon",[[-.87,.3],[-.75,.56],[-.15,.87],[.5,1],[.729,.98],[.73,.86],[.19,.72],[-.39,.41],[-.47,.09]],
    {sides:18,shape:(x,z,y)=>[x*(1+z*.13),z,y]});
  return {morsel,leaf,rice,egg,radish,mushroom,fish,tray,dish,stick,handle,spoon};
}

const libraries=new WeakMap();
// Collapse immutable opaque ingredients into one indexed mesh per recipe.
// Never flatten animated portions, labels, transparent glass or hand anchors.
export function bakedFood(T,group,key,build){
  let library=libraries.get(T);
  if(!library)libraries.set(T,library={cache:new Map(),mat:new T.MeshStandardMaterial({vertexColors:true,roughness:.69})});
  let geometry=library.cache.get(key);
  if(!geometry){
    const parts=new T.Group(),pos=[],normal=[],color=[],index=[];
    build(parts);parts.updateMatrixWorld(true);
    const point=new T.Vector3(),n=new T.Vector3(),matrix=new T.Matrix3();
    parts.traverse(m=>{
      if(!m.isMesh)return;
      matrix.getNormalMatrix(m.matrixWorld);
      const g=m.geometry,v=g.attributes.position,s=g.attributes.normal,t=m.material.color,offset=pos.length/3;
      for(let i=0;i<v.count;i++){
        point.fromBufferAttribute(v,i).applyMatrix4(m.matrixWorld);
        n.fromBufferAttribute(s,i).applyNormalMatrix(matrix);
        pos.push(point.x,point.y,point.z);normal.push(n.x,n.y,n.z);color.push(t.r,t.g,t.b);
        if(!g.index)index.push(offset+i);
      }
      if(g.index)for(const i of g.index.array)index.push(offset+i);
    });
    geometry=new T.BufferGeometry();geometry.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute("normal",new T.Float32BufferAttribute(normal,3));geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
    geometry.setIndex(index);geometry.computeBoundingSphere();library.cache.set(key,geometry);
  }
  const result=new T.Mesh(geometry,library.mat);
  result.receiveShadow=true;group.add(result);return result;
}
