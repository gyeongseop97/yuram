import {parts} from "./travel-parts.js";
import {profile,turned} from "./model-profiles.js";
import {beachPiano,MARKET_ANGLE} from "./beach-market-layout.js";
import {coastPoint} from "./region-coordinates.js";
import {standSign} from "./regional-stands.js";

export function addBeachMarketPiano(T,parent,kit,groundHeight){
  const {wx,wz}=kit;
  const point=coastPoint(beachPiano.body);
  const root=new T.Group();
  root.name=beachPiano.name;
  root.position.set(wx(point.x),groundHeight(point),wz(point.y));
  root.rotation.y=MARKET_ANGLE;
  parent.add(root);
  // The instrument faces the promenade. Keep the playable action and the
  // original keybed height while moulding the case around the keyboard.
  const walnut=0x593b31,ebony=0x301f24,trim=0x926047,brass=0xe8b458;
  const kitParts=parts(T),{add,tube}=kitParts;
  const panel=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,10,7);
  const cabinet=profile(T,[[.037,.781,.194,0,-.143],[.056,.812,.204,0,-.142],[.13,.812,.212,0,-.14],
    [.151,.792,.19,0,-.147],[.657,.779,.187,0,-.153],[.694,.8,.221,0,-.129],[.747,.8,.222,0,-.128],
    [.892,.804,.222,0,-.124],[1.277,.789,.206,0,-.153],[1.454,.794,.208,0,-.151],[1.486,.813,.227,0,-.137],
    [1.513,.818,.23,0,-.138],[1.523,.841,.247,0,-.129],[1.585,.841,.247,0,-.129],[1.61,.821,.232,0,-.132]],
    {power:.19,sides:20,paint:j=>j===2||j===11?trim:j===1||j===9?ebony:walnut});
  add(cabinet);
  const bed=profile(T,[[.69,.777,.124,0,.162],[.71,.802,.157,0,.171],[.742,.812,.172,0,.175],
    [.79,.819,.175,0,.173],[.811,.813,.173,0,.173]],{sides:16,power:.22});
  add(bed,ebony);
  add(panel,brass,0,.778,.349,1.579,.012,.004);
  add(panel,brass,0,1.501,.096,1.534,.013,.008);
  // Split sharps into repeating groups of two and three above the ivory.
  const sharp=profile(T,[[-.063,.015,.018],[-.038,.016,.019],[.052,.016,.019],[.063,.013,.013]],
    {axis:"z",power:.34,sides:8});
  add(panel,0x602e32,0,.84,.123,1.385,.041,.039);
  for(let key=0;key<35;key++){
    const x=(key-17)*.039;
    add(panel,0xfff4dc,x,.825,.232,.0371,.029,.19);
    if(key<34&&![2,6].includes(key%7))add(sharp,0x181820,x+.0195,.853,.197);
  }
  const pedal=profile(T,[[-.091,.013,.014,0,.016],[-.042,.013,.014],[.019,.017,.014,0,-.01],
    [.061,.03,.016,0,-.019],[.089,.026,.015,0,-.018],[.103,.01,.01,0,-.013]],{axis:"z",sides:9});
  for(const x of [-.089,0,.089])add(pedal,brass,x,.102,.124);
  const lamp=profile(T,[[0,.038],[.019,.078],[.047,.067],[.13,.091],[.183,.078],[.202,.038],[.223,.01]],
    {sides:10,paint:j=>j>1&&j<5?0xffe5a9:brass});
  for(const side of [-1,1]){
    add(turned(T),trim,side*.745,.381,.222,.135,.656,.136);
    add(panel,ebony,side*.742,.095,.012,.143,.097,.596);
    add(sphere,brass,side*.738,.042,.227,.053,.042,.058);
    add(panel,trim,side*.742,.854,.211,.127,.09,.256);
    add(panel,ebony,side*.736,1.178,.056,.059,.627,.069);
    tube(trim,.024,[[side*.67,.883,.116],[side*.65,.984,.091],[side*.581,1.06,.098],[side*.49,1.087,.093]]);
    add(panel,trim,side*.363,.404,.041,.659,.436,.024);
    tube(walnut,.024,[[side*.927,0,-.32],[side*.927,1.361,-.32],[side*.872,1.602,-.247],[side*.806,1.66,-.166]]);
    add(lamp,0xffffff,side*.806,1.646,-.166);
  }
  const shape=new T.Mesh(kitParts.finish(),new T.MeshStandardMaterial({vertexColors:true,roughness:.375,metalness:.14}));
  shape.castShadow=shape.receiveShadow=true;root.add(shape);
  standSign(T,root,"바다 피아노",null,1.10,0,1.28,.089,"#3c2523","#ffe1a4",.20);
}
