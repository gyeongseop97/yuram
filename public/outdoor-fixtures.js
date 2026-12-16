import {profile} from "./model-profiles.js";
import {parts} from "./travel-parts.js";
import {edgeProfile} from "./sculpted-surfaces.js";

// Rigid outdoor fittings share one indexed mesh and one paint palette per
// design. The city's static batcher can further combine neighbouring sets.
const store=new WeakMap();
function fitting(T,parent,id,build,x,y,z){
  let pool=store.get(T);
  if(!pool){
    pool={meshes:new Map(),paint:new T.MeshStandardMaterial({vertexColors:true,roughness:.72})};
    store.set(T,pool);
  }
  if(!pool.meshes.has(id)){
    const a=parts(T);
    const slab=edgeProfile(T,.06);
    build(a,(c,x,y,z,w,h,d,tilt=0)=>a.add(slab,c,x,y,z,w,h,d,tilt));
    pool.meshes.set(id,a.finish());
  }
  const mesh=new T.Mesh(pool.meshes.get(id),pool.paint);
  mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);return mesh;
}

function seating(T,a,board,stop,back){
  const scale=stop?1.24:1;
  const iron=stop?0x445967:0x384c4d;
  const widths=stop?[0x976742,0xb07a49,0xc08657]:[0x805136,0x98643f,0xab754d];
  for(let i=0;i<5;i++){
    const s=i-2;
    board(widths[(i+1)%3],0,.467+.005*s*s,.093*s,2.29*scale,.056,.086,-.06*s);
  }
  if(back)for(let i=0;i<3;i++)
    board(widths[i],0,.613+i*.107,-.228-i*.016,2.29*scale,.093,.046,-.15);
  for(const s of [-1,1]){
    const x=s*.85*scale;
    board(iron,x,.415,0,.082,.06,.48);
    // Splayed cast feet turn through the underside of the seat.
    a.tube(iron,.042,[[x,.034,.188],[x,.26,.114],[x,.396,.071],
      [x,.404,-.096],[x,.32,-.127],[x,.035,-.184]],10,7);
    for(const end of [-1,1])board(iron,x,.024,.184*end,.129,.048,.111);
    if(back){
      board(iron,x,.645,-.294,.057,.515,.062,-.154);
      a.tube(iron,.023,[[x,.426,.151],[x,.649,.15],[x,.684,.072],[x,.68,-.218],[x,.653,-.287]],9,6);
      board(widths[0],x,.7,-.03,.078,.028,.267);
    }
  }
}
export function parkBench(T,parent,back=true){
  return fitting(T,parent,"bench-"+back,(a,b)=>seating(T,a,b,false,back),0,0,0);
}
export function stopFrame(T,parent){
  return fitting(T,parent,"shelter",(a,b)=>{
    const iron=0x374751,trim=0x7e939c;
    // An arched canopy with rolled ends over the original boarding edge.
    const shell=profile(T,[[-2.86,.045,.785],[-2.81,.085,.833],[-2.72,.09,.84],
      [2.72,.09,.84],[2.81,.085,.833],[2.86,.045,.785]],
      {axis:"x",power:.34,sides:16,shape:(u,v,h)=>[u-.105*(1-v*v/.71),v,h]});
    a.add(shell,0x617b84,0,2.646,.067);
    b(0x1e4466,0,2.432,.807,5.59,.398,.142);
    b(0xddebf2,0,2.274,.868,5.56,.033,.045);
    b(0xc3b69b,0,2.548,-.664,5.52,.053,.039);
    b(iron,0,.127,-.49,5.36,.204,.14);
    b(trim,0,2.32,-.49,5.36,.107,.089);
    const upright=profile(T,[[0,.084,.086],[.071,.084,.086],[.129,.061,.067],
      [.365,.049,.054],[2.26,.047,.051],[2.44,.051,.079],[2.605,.065,.153]],{power:.48,sides:8});
    for(const x of [-2.61,0,2.61]){
      a.add(upright,iron,x,0,-.49);
      if(!x)continue;
      a.add(upright,iron,x,0,.61);
      b(iron,x,.342,.06,.07,.062,1.15);
      b(trim,x,2.578,.06,.118,.112,1.51);
      b(0xe1b460,x,.98,.61,.108,.087,.113);
      a.tube(trim,.029,[[x,1.32,-.461],[x,1.15,-.29],[x,1.15,.462],[x,1.33,.61]],9);
    }
    const seat=parts(T),slab=edgeProfile(T);
    seating(T,seat,(c,x,y,z,w,h,d,r)=>seat.add(slab,c,x,y,z,w,h,d,r),true,true);
    const g=seat.finish();
    a.add(g,0xffffff,-.58,.008,-.18,1,1,.847);g.dispose();
    b(0x253c54,1.35,1.53,-.481,1.407,.67,.057);
    b(0x275385,2.26,2.23,.03,.57,.56,.20);
    b(iron,2.26,2.54,.03,.048,.36,.046);
    b(0x233843,2.26,2.39,.891,.66,.34,.045);
    b(0x64858b,-2.64,1.21,-.384,.092,1.43,.122);
  },0,0,0);
}
export function streetPlanter(T,parent,x,z,spin){
  const obj=fitting(T,parent,"planter",a=>{
    const bowl=profile(T,[[.002,.202],[.023,.208],[.07,.208],[.086,.235],[.22,.272],
      [.28,.293],[.372,.316],[.382,.335],[.42,.336],[.447,.295],[.403,.276],[.389,.239],[.389,.002]],
      {sides:16,paint:j=>j>9?0x382922:j===5||j===7?0xb68c62:0xdebb94});
    a.add(bowl);
    const leaf=profile(T,[[0,.005,.005],[.112,.065,.019],[.193,.051,.019],[.26,.003,.002]],
      {shape:(u,v,h)=>[u,v+h*h*2.21,h],sides:5});
    for(let j=0;j<17;j++){
      const angle=j*2.39996,d=j/16;
      a.add(leaf,[0x96b447,0x7cad5e,0x5c9347,0x557e42][j%4],
        .173*d*Math.sin(angle),.376,.173*d*Math.cos(angle),1,1.26-d*.33,.53+d*.38,0,angle,0);
    }
  },x,0,z);obj.rotation.y=spin;return obj;
}
export function boulevardPost(T,parent,x,z,height){
  const obj=fitting(T,parent,"pole",(a,b)=>{
    const pole=profile(T,[[0,.153],[.068,.153],[.096,.142],[.35,.114],[.393,.096],
      [.48,.083],[.532,.083],[.55,.071],[5.8,.053],[5.884,.074],[5.968,.074],[6,.04]],
      {sides:9,paint:j=>j<3?0x394747:j===5||j===6?0xb4854f:0x536368});
    a.add(pole);
  },x,0,z);obj.scale.y=height/6;return obj;
}
export function gardenLamp(T,parent,x,z,height,glass){
  const obj=fitting(T,parent,"lantern",(a,b)=>{
    const base=profile(T,[[0,.145],[.053,.145],[.083,.125],[.238,.114],[.294,.089],
      [.352,.073],[.386,.073],[.409,.054],[3.06,.043],[3.093,.075],[3.156,.083],
      [3.184,.13],[3.215,.168],[3.246,.168],[3.275,.134]],
      {sides:10,paint:j=>j===5||j===6||j===9||j===10?0xae8558:0x29403d});
    a.add(base);
    const cap=profile(T,[[3.581,.181],[3.606,.208],[3.639,.208],[3.65,.171],
      [3.714,.067],[3.75,.03],[3.79,.031],[3.817,.007]],{sides:12,power:.42});
    a.add(cap,0x2a4544);
    for(const side of [-1,1])for(const d of [-1,1])
      b(0x425653,.112*side,3.425,.112*d,.022,.353,.022);
    b(0xbf945a,0,3.58,0,.297,.024,.297);
  },x,0,z);
  const globe=new T.Mesh(profile(T,[[3.247,.096],[3.258,.115],[3.554,.13],[3.599,.122]],
    {key:"lantern-globe",power:.45,sides:12}),glass);
  obj.add(globe);obj.scale.y=height/3.42;return obj;
}
