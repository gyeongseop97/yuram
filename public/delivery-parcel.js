// A parcel is a temporary visual, never an inventory slot. Real items,
// shared gestures and activity rigs always have first claim on the hands.
export function parcelHand(position,hands,performance,busy){
  if(!position.deliveryParcel||busy||hands.tray||hands.feeding||hands.petting||performance.pose||
    position.bus||position.fishing||position.photograph!=null||position.sport||position.rideHands||
    position.beachSwimming||position.coast?.board||position.coast?.mode&&position.coast.mode!=="walk")return 0;
  for(const side of [-1,1]){
    if(!hands.itemFor(side)&&side!==hands.claspSide&&side!==performance.umbrellaSide)return side;
  }
  return 0;
}

// One shared mesh and one draw per visible parcel. Origin is the grip at the
// top of the two cords, so both cameras anchor the same model to a palm.
const assets=new WeakMap();
export function deliveryParcel(T){
  if(!assets.has(T))assets.set(T,build(T));
  const mesh=assets.get(T).clone();
  mesh.castShadow=true;
  return mesh;
}
function build(T){
  const points=[],colors=[],paint=new T.Color();
  function tri(a,b,c,ink){
    points.push(...a,...b,...c);paint.setHex(ink);
    for(let i=0;i<3;i++)colors.push(paint.r,paint.g,paint.b);
  }
  function quad(a,b,c,d,ink){tri(a,b,c,ink);tri(a,c,d,ink);}
  // y, half width, half depth, gusset inset.
  const folds=[[-.085,.108,.043,.024],[-.101,.108,.047,.022],[-.232,.103,.055,.011],[-.259,.098,.052,.002]];
  for(const s of [-1,1]){
    for(let i=1;i<folds.length;i++){
      const [y,w,d,g]=folds[i-1],[v,h,z,u]=folds[i];
      quad([-w,y,s*d],[w,y,s*d],[h,v,s*z],[-h,v,s*z],[0,0xffd197,0xeabb7d,0xd8a162][i]);
      for(const b of [-1,1]){
        quad([s*w,y,b*d],[s*(w-g),y,0],[s*(h-u),v,0],[s*h,v,b*z],b>0?0xcd9156:0xb57943);
      }
    }
    // Reinforced hem and a folded mouth.
    quad([-.108,-.085,s*.043],[.108,-.085,s*.043],[.084,-.085,0],[-.084,-.085,0],0xb97e47);
    for(const x of [-.054,.054]){
      quad([x-.009,-.09,s*.045],[x+.009,-.09,s*.045],[x+.009,-.112,s*.049],[x-.009,-.112,s*.049],0xbf884a);
    }
    const cord=new T.CatmullRomCurve3([[-.054,-.102,.049],[-.053,-.068,.034],[-.043,-.015,.009],
      [-.029,0,.005],[.029,0,.005],[.043,-.015,.009],[.053,-.068,.034],[.054,-.102,.049]]
      .map(([x,y,z])=>new T.Vector3(x,y,z*s)));
    const tube=new T.TubeGeometry(cord,20,.0044,6,false),p=tube.attributes.position;
    const vertex=i=>[p.getX(i),p.getY(i),p.getZ(i)];
    for(let i=0;i<tube.index.count;i+=3){
      const ids=tube.index.array;
      tri(vertex(ids[i]),vertex(ids[i+1]),vertex(ids[i+2]),0x795035);
    }
    tube.dispose();

    // Print the travel emblem on the sloping panels, just above the fold.
    const mark=(x,y,layer=0)=>[s*x,y-.169,s*(.047+(.068-y)*.008/.131+.00045+layer*.00045)];
    const edge=a=>mark(.044*Math.cos(a),.044*Math.sin(a));
    for(let i=0;i<24;i++)tri(mark(0,0),edge(i*Math.PI/12),edge((i+1)*Math.PI/12),0x145783);
    tri(mark(-.031,.003,1),mark(.028,.023,1),mark(-.008,-.006,1),0xffffff);
    tri(mark(-.008,-.006,1),mark(.028,.023,1),mark(.006,-.027,1),0x9eeaff);
    tri(mark(-.008,-.006,1),mark(-.012,-.02,1),mark(-.003,-.014,1),0xffc261);
  }
  quad([-.098,-.259,-.052],[.098,-.259,-.052],[.098,-.259,.052],[-.098,-.259,.052],0xba8652);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.91}));
  mesh.name="Delivery takeaway";return mesh;
}
