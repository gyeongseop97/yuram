import {profile} from "./model-profiles.js";

const plushColors={
  bear:[0xc49357,0xb47756,0xe3bb7c],rabbit:[0xddafc9,0xb49cd7,0xe9d5ca],cat:[0xa9a7d4,0xd69262,0x8da9bf],
  duck:[0xf6ce68,0xeaa85f,0xffdc8b],panda:[0xe4ded4,0xd2cbd6,0xdadeda],star:[0xf9d783,0xefadad,0x90c9bc],
  frog:[0x9cc487,0x78b395,0xb2cc71],penguin:[0x647889,0x8682a6,0x6397a5]
};

const factories=new WeakMap();
export function createPlush(T,type,variant=0){
  if(!factories.has(T))factories.set(T,buildFactory(T));
  return factories.get(T)(type,variant);
}
function buildFactory(T){
  const plushGeometries=new Map(),cream=0xf2d5ab;
  const shape=(geometry,color,x,y,z,parent)=>{
    const m=new T.Object3D();m.geometry=geometry;m.material={color:new T.Color(color)};m.position.set(x,y,z);parent.add(m);return m;
  };
  const plushMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.94});
  const plushOval=new T.SphereGeometry(1,10,8);
  const starchip=new T.Shape();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5+Math.PI/2,rad=i%2?.094:.177;
    if(i===0)starchip.moveTo(Math.cos(a)*rad,Math.sin(a)*rad);
    else starchip.lineTo(Math.cos(a)*rad,Math.sin(a)*rad);
  }
  starchip.closePath();
  const star=new T.ExtrudeGeometry(starchip,{depth:.082,bevelEnabled:true,bevelThickness:.016,bevelSize:.014,bevelSegments:1});
  // Rings run from the flat cloth base to the crown. The neckline narrows
  // then broadens through the muzzle so there is no gap between the panels.
  const pattern=(id,rows,sides=12,options={})=>profile(T,rows,{key:"plush-"+id,sides,...options});
  const face=pattern("body",[[0,.061,.049],[.009,.083,.063],[.036,.1,.083],
    [.082,.107,.095,0,.003],[.118,.100,.093,0,.003],[.157,.084,.078],
    [.174,.085,.071,0,.003],[.183,.105,.087,0,.005],[.208,.122,.103,0,.006],
    [.246,.124,.107,0,.001],[.273,.118,.099,0,-.003],[.302,.098,.081,0,-.008],
    [.327,.060,.057,0,-.008],[.336,.028,.029,0,-.007]],20,{power:.83});
  const ear=pattern("ear",[[-.48,.88,.8],[-.17,1,.88],[.17,.78,.52,0,-.03],[.44,.32,.27,0,-.16],[.51,.12,.14,0,-.21]]);
  const flipper=pattern("arm",[[-.96,.31,.37,0,.47],[-.85,.62,.84,0,.41],[-.5,.85,1,0,.18],
    [.15,1,.92],[.67,.85,.81,0,-.13],[.94,.42,.45,0,-.13]]);
  const shoe=pattern("shoe",[[-.92,.72,.78],[-.76,.93,.91],[0,1,1],[.6,.91,.76,0,-.16],[.96,.42,.4,0,-.23]]);
  const patch=pattern("patch",[[-.81,.29,.40],[-.51,.82,.78],[0,1,1],[.5,.86,.81],[.97,.39,.32]],14);
  const bill=pattern("bill",[[0,.018,.008],[.014,.042,.018],[.03,.048,.014],[.044,.042,.01],[.049,.026,.007]],12,{axis:"z"});
  const bow=pattern("bow",[[-.009,.016,.009,0,.001],[.005,.021,.013],[.025,.017,.010,0,-.003],[.042,.005,.005,0,-.004]]);
  const smile=new T.TubeGeometry(new T.CatmullRomCurve3([[-.016,.003],[0,-.004],[.016,.003]]
    .map(([x,y])=>new T.Vector3(x,y,-x*x*6))),8,.0023,4,false);
  function makePlushGeometry(type,variant){
    const parts=new T.Group();
    const color=plushColors[type][variant];
    const stuffed=(tint,x,y,z,w,h,d)=>{
      const model=shape(plushOval,tint,x,y,z,parts);
      model.scale.set(w,h,d);return model;
    };
    const starFace=type==="star",penguin=type==="penguin",frog=type==="frog";
    const panda=type==="panda",duck=type==="duck";
    if(starFace)shape(star,color,0,.165,-.037,parts);
    else{
      shape(face,color,0,0,0,parts).scale.x=frog?1.07:1;
      stuffed(panda||penguin?0xece4db:cream,0,.091,.08,.069,.073,.022);
      if(!frog&&!duck&&!penguin){
        stuffed(0xffe5c3,0,.214,.103,.044,.031,.012);
        shape(smile,0x5e3831,0,.202,.116,parts);
      }
      if(frog)shape(smile,0x446650,0,.216,.111,parts).scale.x=2;
      if(type==="rabbit"||type==="bear"||type==="cat"){
        const scarf=type==="rabbit"?0x548c95:type==="cat"?0x6070ab:0xc05143;
        for(const s of [-1,1])shape(bow,scarf,s*.013,.164,.09,parts).rotation.z=-s*1.29;
        stuffed(scarf,0,.162,.097,.014,.016,.012);
      }
      for(const s of [-1,1]){
        const feet=panda?0x525456:penguin||duck?0xe5a25c:color;
        shape(shoe,feet,s*.075,.043,.064,parts).scale.set(.043,.046,.051);
        if(!duck&&!penguin)shape(patch,panda?0xc0b1ad:0xe4ada2,s*.075,.038,.112,parts).scale.set(.024,.019,.006);
        const arm=shape(flipper,panda?0x56595f:color,s*.105,.119,.011,parts);
        arm.scale.set(penguin||duck?.026:.036,.073,.043);arm.rotation.z=s*.32;
        if(!duck&&!penguin){
          if(type==="cat"){
            shape(ear,color,s*.071,.321,-.031,parts).scale.set(.038,.096,.035);
            stuffed(0xe8b6ad,s*.072,.321,-.006,.023,.035,.009);
          }else{
            const rabbit=type==="rabbit",earY=rabbit?.352:frog?.296:.308;
            stuffed(panda?0x525456:color,s*.077,earY,-.027,.043,rabbit?.093:.047,.041).rotation.z=s*-.24;
            if(rabbit||type==="bear")stuffed(0xe6acaa,s*.079,earY,.006,.024,rabbit?.069:.024,.013).rotation.z=s*-.24;
          }
        }
        if(panda||penguin)stuffed(panda?0x55585b:0xeee3d5,s*.049,.242,.082,.042,.041,.029).rotation.z=s*.24;
      }
      if(duck||penguin)shape(bill,0xdf8b4a,0,.217,.097,parts).scale.x=duck?1:.71;
      else if(!frog)stuffed(0x654641,0,.223,.114,.015,.010,.010);
    }
    for(const s of [-1,1]){
      const eyeY=starFace?.175:frog?.265:.251,eyeZ=starFace?.055:panda||penguin?.110:.102;
      stuffed(0x453d40,s*.051,eyeY,eyeZ,.013,.018,.011);
      stuffed(0xf6ece7,s*.051-.005,eyeY+.006,eyeZ+.010,.005,.005,.004);
      stuffed(0xe69183,s*.070,eyeY-.033,eyeZ-(starFace?.001:.007),.018,.010,.009);
    }
    const positions=[],normals=[],colors=[],indices=[];
    const point=new T.Vector3(),normal=new T.Vector3(),normalMatrix=new T.Matrix3();
    for(const part of parts.children){
      part.updateMatrix();
      normalMatrix.getNormalMatrix(part.matrix);
      const geometry=part.geometry,{position,normal:sourceNormal}=geometry.attributes;
      const offset=positions.length/3;
      const tint=part.material.color;
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i).applyMatrix4(part.matrix);
        normal.fromBufferAttribute(sourceNormal,i).applyNormalMatrix(normalMatrix);
        positions.push(point.x,point.y,point.z);normals.push(normal.x,normal.y,normal.z);
        colors.push(tint.r,tint.g,tint.b);
        if(!geometry.index)indices.push(offset+i);
      }
      if(geometry.index)for(const index of geometry.index.array)indices.push(offset+index);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
    geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    return geometry;
  }
  return (type,variant)=>{
    const key=type+"-"+variant;
    if(!plushGeometries.has(key))plushGeometries.set(key,makePlushGeometry(type,variant));
    const plush=new T.Mesh(plushGeometries.get(key),plushMaterial);
    return plush;
  };
}
