import * as T from "three";
import {parts} from "./travel-parts.js";
import {profile} from "./model-profiles.js";

// Coordinates in metres. The mesh faces -Z and the seated avatar faces +Z.
// Use the same contact points for steering, wrists, shoe soles and tyres.
export const motors={
  formula:{
    axles:[[-1.01,.267,.219],[.987,.299,.267]],track:.81,
    seats:[{top:.337,peg:[.107,.145,.333],lean:.055},{top:.337,peg:[.107,.145,.333],lean:.055}],
    controls:[-.346,.653,-.19],grip:.139,lock:.82
  },
  moto:{
    axles:[[-.732,.298,.133],[.731,.315,.17]],track:0,
    seats:[{top:.752,peg:[.19,.381,.076],lean:.258},{top:.857,peg:[.202,.489,.186],lean:.102}],
    controls:[0,1.02,-.493],grip:.231,lock:.25
  }
};

const carbon=0x182331,tyre=0x222632,steel=0x97a4b1,light=0xfff8db,orange=0xffa225;
const racing=0xf43f37,red=0xaa1624,marine=0x2254b2,aqua=0x16d5cb;

function workshop(){
  const kit=parts(T),plate=new T.BoxGeometry();
  const slab=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>kit.add(plate,c,x,y,z,w,h,d,rx,ry,rz);
  const rod=(c,r,...nodes)=>kit.tube(c,r,nodes,nodes.length===2?1:nodes.length*2,7);
  function shell(c,rows,power=.54,sides=12,x=0){
    // Longitudinal sections: Z position, half-width, centre height, half-height.
    const g=profile(T,rows.map(([z,w,y,h])=>[z,w,h,0,-y]),{axis:"z",sides,power});
    kit.add(g,c,x);g.dispose();
  }
  function axle(c,rows,y=0,z=0,sides=20){
    const g=profile(T,rows,{axis:"x",sides});
    kit.add(g,c,0,y,z);g.dispose();
  }
  function finish(){plate.dispose();return kit.finish();}
  return {slab,rod,shell,axle,finish};
}

function rim(r,w,bike){
  const {slab,axle,finish}=workshop(),d=w*.5;
  axle(tyre,[[-d*.99,r*.78],[-d,r*(bike?.814:.897)],[-d*.85,r*(bike?.91:.982)],
    [-d*.56,r*.991],[0,r],[d*.56,r*.991],[d*.85,r*(bike?.91:.982)],[d,r*(bike?.814:.897)],[d*.99,r*.78]],0,0,32);
  axle(bike?marine:orange,[[-d-.003,r*.776],[d+.003,r*.776]],0,0,32);
  axle(carbon,[[-d-.005,r*.733],[d+.005,r*.733]],0,0,32);
  if(bike)axle(steel,[[-d-.006,r*.418],[d+.006,r*.418]]);
  for(const s of [-1,1]){
    for(let j=0;j<7;j++){
      const a=j*Math.PI*2/7;
      slab(bike?carbon:steel,s*(d+.01),Math.cos(a)*r*.42,Math.sin(a)*r*.42,.012,r*.617,.026,a+.236);
    }
  }
  axle(0x536478,[[-d-.02,r*.203],[d+.02,r*.203]],0,0,12);
  axle(bike?orange:racing,[[-d-.023,r*.091],[d+.023,r*.091]],0,0,8);
  return finish();
}

function formulaBody(){
  const {slab,rod,shell,finish}=workshop();
  // Stepped undertray, central nose and the dark tub between the side intakes.
  shell(carbon,[[-1.42,.109,.177,.037],[-.88,.27,.194,.061],[-.47,.704,.128,.061],
    [.528,.743,.125,.053],[1.171,.556,.159,.061],[1.387,.427,.207,.043]],.24);
  shell(racing,[[-1.53,.081,.227,.042],[-1.435,.115,.236,.067],[-.908,.179,.299,.109],
    [-.643,.361,.335,.166],[-.49,.63,.351,.198],[-.341,.687,.319,.155],[-.278,.648,.269,.114]]);
  shell(light,[[-1.53,.031,.267,.007],[-1.435,.038,.302,.006],[-.908,.064,.408,.006],
    [-.644,.089,.501,.007],[-.494,.115,.549,.009]],.3,8);
  shell(carbon,[[-.416,.645,.309,.099],[-.28,.688,.207,.079],[.419,.685,.213,.083],[.799,.458,.262,.119]]);
  shell(racing,[[-.408,.06,.39,.141],[.208,.052,.383,.158],[.463,.141,.427,.177],
    [.639,.396,.462,.201],[1.079,.259,.418,.139],[1.364,.216,.376,.096]]);
  shell(red,[[.42,.687,.345,.195],[.598,.674,.362,.217],[.765,.59,.316,.133],[1.167,.481,.268,.07]]);
  shell(carbon,[[-1.621,.889,.106,.026],[-1.503,.905,.118,.044],[-1.334,.864,.17,.029]],.29);
  shell(racing,[[-1.511,.874,.153,.013],[-1.419,.859,.198,.023],[-1.344,.819,.219,.018]],.27);
  for(const s of [-1,1]){
    const x=s*.346;
    shell(racing,[[-1.65,.023,.096,.042],[-1.51,.024,.164,.109],[-1.304,.024,.19,.107]],.27,8,s*.895);
    slab(light,s*.894,.238,-1.436,.052,.031,.157,-.23);
    for(const h of [.19,.365]){
      rod(carbon,.022,[s*.17,h,-1.071],[s*.755,.267,-1.01],[s*.416,h,-.638]);
      rod(carbon,.029,[s*.394,h,.741],[s*.757,.299,.986],[s*.367,h,1.177]);
    }
    shell(racing,[[-.489,.098,.324,.114],[-.292,.119,.36,.179],[.122,.147,.328,.183],
      [.389,.136,.299,.147],[.692,.072,.255,.083]],.56,12,s*.696);
    shell(carbon,[[-.382,.088,.303,.073],[-.299,.105,.297,.09],[-.171,.097,.268,.072]],.45,10,s*.713);
    slab(light,s*.835,.338,.079,.017,.059,.426,.17);
    // A bucket and a separate padded headrest for each occupant.
    shell(carbon,[[-.11,.172,.287,.038],[.086,.203,.285,.052],[.248,.196,.296,.055]],.48,12,x);
    shell(0x30384a,[[.223,.168,.472,.167],[.283,.211,.535,.263],[.365,.208,.566,.296],[.436,.143,.541,.242]],.56,12,x);
    rod(light,.034,[x-.137,.586,.433],[x-.112,.954,.456],[x,1.007,.46],[x+.112,.954,.456],[x+.137,.586,.433]);
    rod(carbon,.016,[s*.583,.453,-.317],[s*.742,.654,-.312]);
    shell(racing,[[-.374,.054,.675,.037],[-.319,.109,.673,.054],[-.283,.104,.673,.05]],.54,12,s*.747);
    slab(steel,s*.747,.676,-.279,.159,.069,.013);
    slab(carbon,s*.251,.594,1.284,.049,.573,.143,.19);
    slab(red,s*.672,.833,1.344,.042,.289,.442,-.131);
    slab(light,s*.694,.84,1.326,.008,.048,.36,-.131);
  }
  rod(carbon,.037,[-.346,.397,-.381],[-.346,.653,-.19]);
  shell(carbon,[[1.09,.656,.843,.018],[1.294,.668,.857,.044],[1.529,.668,.925,.039]],.27,10);
  slab(racing,0,.955,1.484,1.333,.041,.162,-.279);
  slab(0xff4d42,0,.376,1.361,.142,.094,.039);
  for(let i=-3;i<=3;i++)slab(carbon,i*.117,.148,1.294,.016,.14,.342,-.146);
  return finish();
}

function motoBody(){
  const {slab,rod,shell,axle,finish}=workshop();
  // Tapered battery case under the blue monocoque, exposed frame and tail.
  shell(carbon,[[-.511,.091,.463,.082],[-.351,.178,.454,.229],[.077,.176,.429,.224],[.306,.128,.503,.127]]);
  shell(marine,[[-.57,.118,.689,.09],[-.468,.216,.66,.221],[-.29,.168,.583,.178],
    [.083,.133,.573,.127],[.338,.162,.703,.13],[.758,.097,.793,.035]],.77,16);
  shell(marine,[[-.563,.113,.835,.041],[-.473,.191,.843,.122],[-.344,.159,.821,.111],
    [-.258,.089,.738,.058],[-.169,.077,.7,.046]],.91,16);
  shell(0x212b3d,[[-.314,.066,.688,.031],[-.175,.106,.707,.045],[.031,.116,.715,.048],
    [.194,.121,.79,.054],[.427,.129,.807,.05],[.577,.103,.817,.026]],.67,16);
  shell(0xff4642,[[.587,.124,.789,.029],[.76,.09,.798,.019]],.37,10);
  shell(0x0e347d,[[.541,.117,.744,.024],[.744,.096,.776,.017]],.45,10);
  // Swept headlight brow and short dark flyscreen.
  shell(marine,[[-.881,.023,.749,.023],[-.788,.159,.804,.082],
    [-.7,.222,.823,.153],[-.628,.188,.861,.148],[-.558,.109,.84,.087]],.72,16);
  shell(0x183655,[[-.801,.124,.872,.015],[-.697,.172,.971,.049],
    [-.613,.153,1.032,.05],[-.55,.123,1.079,.027]],.53,12);
  shell(marine,[[-1.013,.049,.479,.014],[-.898,.091,.572,.027],[-.724,.096,.633,.029],[-.58,.088,.581,.024]],.75);
  for(const s of [-1,1]){
    rod(orange,.028,[s*.103,.311,-.732],[s*.103,.983,-.476]);
    rod(carbon,.037,[s*.103,.298,-.732],[s*.103,.513,-.649]);
    rod(carbon,.036,[s*.117,.315,.731],[s*.143,.426,.116]);
    rod(steel,.021,[s*.117,.315,.731],[s*.165,.673,.21]);
    rod(aqua,.017,[s*.134,.595,.182],[s*.154,.426,.087],[s*.186,.484,-.275],[s*.192,.729,-.437]);
    rod(light,.021,[s*.036,.77,-.862],[s*.124,.813,-.817],[s*.177,.849,-.771]);
    rod(orange,.013,[s*.19,.87,-.749],[s*.225,.881,-.699]);
    rod(steel,.019,[s*.118,.812,.317],[s*.199,.868,.465],[s*.196,.881,.591],[s*.087,.812,.661]);
    for(let j=0;j<4;j++)slab(steel,s*.176,.287+j*.029,-.118,.012,.009,.262,-.04);
  }
  axle(steel,[[-.239,.014],[.239,.014]],.381,-.256,8);
  axle(steel,[[-.239,.014],[.239,.014]],.489,.212,8);
  axle(0x40536b,[[-.192,.079],[.192,.079]],.385,.044);
  axle(aqua,[[-.194,.039],[.194,.039]],.385,.044);
  return finish();
}

function controls(bike){
  const {slab,rod,axle,finish}=workshop();
  if(bike){
    rod(steel,.019,[-.304,0,0],[-.171,0,0],[0,-.037,-.03],[.171,0,0],[.304,0,0]);
    for(const s of [-1,1]){
      rod(carbon,.023,[s*.169,0,0],[s*.298,0,0]);
      rod(carbon,.011,[s*.16,0,0],[s*.252,.13,-.111]);
      slab(carbon,s*.266,.147,-.119,.121,.075,.034,0,s*.277,s*.18);
      slab(steel,s*.266,.147,-.1,.111,.062,.013,0,s*.277,s*.18);
    }
    slab(carbon,0,.005,-.043,.158,.072,.045,-.403);
    slab(aqua,0,.01,-.018,.114,.032,.01,-.403);
  }else{
    slab(carbon,0,0,0,.276,.069,.037);
    slab(0x44536b,0,.013,.009,.142,.12,.027);
    slab(aqua,0,.022,.024,.093,.052,.006);
    for(const s of [-1,1]){
      rod(carbon,.022,[s*.1,-.066,0],[s*.139,-.053,0],[s*.139,.06,0],[s*.108,.067,0]);
      slab(orange,s*.097,.012,.024,.024,.024,.009);
    }
  }
  return finish();
}

// Each parked vehicle uses one draw. Only moving vehicles have separate
// rolling wheels and a turning yoke or handlebar.
export function buildMotor(kind,material){
  const spec=motors[kind],bike=kind==="moto",rig=new T.Mesh(bike?motoBody():formulaBody(),material);
  rig.castShadow=rig.receiveShadow=true;
  const baked=parts(T);baked.add(rig.geometry);
  for(const [z,r,w] of spec.axles){
    const wheel=rim(r,w,bike);
    for(const x of bike?[0]:[-spec.track,spec.track]){
      const m=new T.Mesh(wheel,material);
      m.position.set(x,r,z);m.castShadow=m.receiveShadow=true;
      rig.add(m);baked.add(wheel,0xffffff,x,r,z);
    }
  }
  const bar=new T.Mesh(controls(bike),material);
  bar.position.set(...spec.controls);rig.add(bar);baked.add(bar.geometry,0xffffff,...spec.controls);
  const parked=new T.Mesh(baked.finish(),material);
  parked.castShadow=parked.receiveShadow=true;
  return {rig,parked};
}

export function steerMotor(m,kind,steer,speed,dt){
  const bike=kind==="moto",n=m.children.length-1;
  for(let j=0;j<n;j++){
    const w=m.children[j];
    const roll=(w.rotation.x-speed*dt/w.position.y)%(2*Math.PI);
    w.rotation.set(roll,j<n/2?-steer*(bike?.25:.38):0,0,"YXZ");
  }
  const turn=-steer*motors[kind].lock;
  if(bike)m.children[n].rotation.y=turn;
  else m.children[n].rotation.z=turn;
}
