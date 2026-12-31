import * as T from "three";
import {parts} from "./travel-parts.js";
import {handwheel} from "./daegu-car.js";

// Screens relative to the seat reference: x (left), height, depth, width, height.
// The two moving textures and the static surrounds use these same mounts.
const twin=(x,w=.388,h=.155,y=.594,z=.604)=>[x,y,z,w,h];
const wide=(x,w,h=.148,y=.584)=>[x-w/2-.004,y,.604,w,h];
export function cockpitLayout(model,v){
  const x=v.seatX;
  switch(model){
    case "trek":return [twin(x,.381,.136,.621,.64),[-.014,.491,.581,.254,.196]];
    case "shuttle":return [twin(x,.331,.132,.615,.64),[-.068,.509,.562,.397,.227]];
    case "rally":return [twin(x,.354,.133,.615,.617),[-.046,.513,.594,.246,.145]];
    case "apex":return [twin(x,.401,.142,.604,.601),[-.034,.435,.555,.239,.161]];
    case "bmw":return [twin(x,.376),[-.012,.565,.612,.31,.129]];
    case "g80":return [twin(x,.392,.148,.584),wide(x-.196,.427)];
    case "wagon":return [twin(x,.401,.152,.58),wide(x-.2005,.392,.152,.58)];
    case "box":return [twin(x,.398,.163,.574),wide(x-.199,.391,.163,.574)];
    case "evy":return [null,[.005,.508,.534,.411,.256]];
    case "cross":return [null,[0,.508,.553,.285,.285]];
    case "mini":return [twin(x,.302,.147,.578,.557),[0,.479,.566,.233,.152]];
    case "retro":return [twin(x,.461,.134,.582),[.006,.427,.547,.196,.129]];
    case "gt":return [twin(x,.421,.14),[-.044,.485,.597,.32,.154]];
    case "sport":return [twin(x,.452,.168,.583),[-.069,.46,.592,.203,.122]];
    case "coupe":return [twin(x,.445,.155,.586),[-.016,.496,.589,.306,.147]];
    case "peak":return [twin(x,.411,.158),[-.012,.505,.597,.34,.171]];
    case "suv":return [twin(x,.365,.144,.57),[-.016,.562,.574,.257,.173]];
    case "sedan":return [twin(x,.36,.148,.582),[0,.491,.593,.247,.147]];
    default:throw new RangeError("Unknown cockpit "+model);
  }
}

const dark=0x11151a,black=0x06080c,steel=0x74828d,satin=0xbcc6cc,ivory=0xf4e9d4;
const sides=[-1,1],pi=Math.PI;
const trim={
  trek:[0x2e3030,0x795135,0xffb045],shuttle:[0x27383e,0xddd6c8,0x68ebe1],
  rally:[0x22262e,0x254684,0xc6e746],apex:[0x14161d,0xa52327,0xff5837],
  bmw:[0x1e2329,0x874d32,0x63baff],g80:[0x342127,0x9a2835,0xffb880],
  wagon:[0x161e24,0x383f48,0x74b5ff],evy:[0x1d2127,0xe9e2d4,0x66f3ef],
  gt:[0x1b2026,0x9c3834,0x50d7fa],peak:[0x202329,0x4b525a,0xffcb4f],
  coupe:[0x242424,0x90523a,0xc8c8c2],sport:[0x1e2022,0xc42e23,0xffba23],
  retro:[0x2e2822,0x865330,0xee8d46],cross:[0x243442,0x366275,0xf3af59],
  mini:[0x1f1f22,0x1b464d,0xf6963a],box:[0x252328,0x713d2d,0xae76ff],
  suv:[0x30373a,0x404949,0xe79b42],sedan:[0x28292e,0xb9a997,0x71c4fa]
};

// Thin bevels built as indexed rings. The driver sees the -Z side.
function bevel(poly,depth,lip=.002){
  const g=new T.BufferGeometry(),pts=[],ix=[],n=poly.length;
  const cx=poly.reduce((a,p)=>a+p[0],0)/n,cy=poly.reduce((a,p)=>a+p[1],0)/n;
  for(const [t,z] of [[.88,-depth/2],[1,-depth/2+lip],[1,depth/2]])
    for(const [x,y] of poly)pts.push(cx+(x-cx)*t,cy+(y-cy)*t,z);
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    if(i>0&&j)ix.push(0,j,i,2*n,2*n+i,2*n+j);
    for(let r=0;r<n*2;r+=n)ix.push(i+r,j+r,i+r+n,j+r,j+r+n,i+r+n);
  }
  g.setAttribute("position",new T.Float32BufferAttribute(pts,3));g.setIndex(ix);g.computeVertexNormals();
  return g;
}
function radial(kit){
  const disc=new T.CylinderGeometry(1,1,1,16).rotateX(pi/2);
  return (col,x,y,z,r,d=.005,ry=r)=>kit.add(disc,col,x,y,z,r,ry,d);
}
export function steeringGeometry(id){
  const k=parts(T),cube=new T.BoxGeometry(),dot=radial(k),R=handwheel.radius;
  const [hide,lower,accent]=trim[id],old=id==="retro",race=id==="sport",lux=id==="g80",simple=id==="evy";
  const square=["evy","cross","box","sport","wagon","shuttle","apex","rally"].includes(id);
  const round=["mini","cross","gt","coupe","peak","bmw","box","suv","sport","rally"].includes(id);
  const paint=lux?lower:old?0x35271e:hide;
  const bar=(color,x,y,z,w,h,d,rz=0)=>k.add(cube,color,x,y,z,w,h,d,0,0,rz);
  const rim=[],rad=old?.0125:race||id==="bmw"||id==="trek"||id==="apex"?.019:.0165;
  for(let j=0;j<48;j++){
    const t=j*pi/24;
    let y=R*Math.sin(t),x=R*Math.cos(t);
    if(square)y=Math.max(y,-R*(race?.79:.873));
    if(id==="cross"||simple)y=Math.min(y,R*.94);
    if(id==="apex")y=Math.min(y,R*.838);
    if(id==="shuttle")y=Math.min(y,R*.929);
    rim.push(new T.Vector3(x,y,0));
  }
  k.add(new T.TubeGeometry(new T.CatmullRomCurve3(rim,true),56,rad,8,true),paint);
  if(!old&&!simple)for(const s of sides){
    const pad=bevel([[.126,.018],[.157,.013],[.142,.074],[.117,.09],[.11,.074]],.029,.004);
    k.add(pad,paint,0,0,-.002,s,1,1);
    if(!["suv","sedan","mini","cross","shuttle","trek"].includes(id)){
      const paddle=bevel([[.083,-.039],[.104,-.061],[.119,.054],[.084,race?.112:.084]],.009);
      k.add(paddle,steel,0,0,.041,s,1,1);
      bar(ivory,s*.098,.055,.035,.013,.002,.002);
      if(s<0)bar(ivory,s*.098,.055,.035,.002,.013,.002);
    }
  }
  const base=old?-.021:lux?-.002:id==="bmw"?-.016:race?-.022:.001;
  for(const s of sides){
    const spoke=bevel([[.021,-.039],[.129,base-.015],[.153,base+.021],[.041,.031]],.031,.006);
    k.add(spoke,old?paint:simple?dark:satin,0,0,-.003,s,1,1);
    if(old)continue;
    const keys=bevel([[.051,-.025],[.118,base-.009],[.134,base+.019],[.046,.027]],.014);
    k.add(keys,black,0,0,-.019,s,1,1);
    const h=base*.7+.005;
    if(id==="apex"){
      dot(s>0?lower:accent,s*.088,-.035,-.026,.017,.014);
      bar(satin,s*.088,-.035,-.034,.003,.018,.003,-s*.38);
      for(let j=0;j<3;j++)dot(j===1?satin:steel,s*(.069+j*.019),.006,-.028,.006);
    }else if(race){
      dot(s>0?0xd31618:0xd15e18,.081*s,-.034,-.029,.017,.011);
      dot(black,.08*s,h,-.028,.01);bar(ivory,s*.08,h,-.032,.009,.002,.002);
    }else if(simple||id==="cross"){
      dot(steel,.09*s,h,-.029,.01);bar(satin,s*.09,h,-.033,.015,.005,.004);
    }else{
      for(let i=0;i<3;i++)bar(i===1?steel:ivory,s*.102,h-.008+i*.008,-.028,.014,.0025,.003);
      dot(steel,.077*s,h,-.028,id==="box"?.013:.01);dot(dark,.077*s,h,-.032,.008);
      bar(satin,s*.077,h,-.035,.009,.002,.002);
    }
  }
  if(id==="trek"){
    // Four-spoke wheel and a broad leather hub with brushed inlays.
    for(const s of sides){
      bar(dark,s*.072,-.079,0,.036,.115,.03,s*.6);
      bar(steel,s*.077,-.082,-.017,.009,.095,.004,s*.6);
    }
  }else if(id==="shuttle"){
    bar(steel,0,-.134,0,.121,.009,.021);
  }else if(old){
    for(const s of sides)bar(paint,s*.073,-.079,0,.021,.103,.022,s*.4);
  }else if(id==="cross"){
    bar(0x89633d,0,-.093,0,.031,.103,.012);
    for(let j=-3;j<=3;j++)bar(0xe4b76d,j*.004,-.092,-.008,.001,.08,.001);
  }else{
    const split=["coupe","gt","peak","box","g80","evy","bmw","apex"].includes(id);
    const d=id==="bmw"?.027:lux?.043:id==="evy"?.033:.018;
    const bottom=square?(race?-.12:-.134):-.15;
    for(const s of sides){
      const foot=bevel([[.013,bottom],[d+.012,bottom],[.063,-.037],[.021,-.039]],.016);
      k.add(foot,id==="apex"?lower:race?dark:satin,0,0,-.001,s,1,1);
    }
    bar(split?dark:paint,0,(bottom-.036)/2,-.002,split?d*1.25:.032,-bottom-.031,.019);
    if(id==="peak"||id==="coupe")dot(0xc83c29,-.064,-.066,-.018,.014,.012);
  }
  if(round){
    const r=id==="cross"?.064:id==="mini"?.058:race?.052:.055;
    dot(steel,0,0,-.014,r+.003,.029);dot(paint,0,0,-.025,r,.033);
    k.add(new T.TorusGeometry(r-.004,.0017,4,28),id==="mini"?accent:dark,0,0,-.042);
  }else{
    const w=old?.122:lux?.086:id==="shuttle"?.084:id==="trek"?.078:simple?.07:.064;
    k.add(bevel([[-w*.69,-.052],[w*.69,-.052],[w,-.027],[w,.034],[w*.67,.046],[-w*.67,.046],[-w,.034],[-w,-.027]],.064,.013),paint,0,0,-.011);
  }
  // Abstract in-game medallions with distinct finishes.
  if(id==="shuttle"){
    for(let i=-1;i<=1;i++)bar(i===0?accent:satin,.014*i,0,-.046,.008,.021,.003,.16);
  }else if(old||lux||simple||id==="mini"||id==="cross"){
    for(const s of sides)bar(old?steel:satin,s*.021,0,-.045,.035,.005,.002,s*(lux?.21:0));
    if(!simple&&!old)dot(black,0,0,-.047,.014,.003,.01);
  }else{
    dot(satin,0,0,-.044,.018,.004);dot(race?accent:black,0,0,-.047,.015,.004);
    if(id==="bmw"||id==="wagon")dot(0x3281c7,0,0,-.05,.009,.002);
    else for(const s of sides)bar(race?dark:satin,.004*s,0,-.051,.0025,.017,.002,s*.48);
  }
  if(id==="rally"){
    for(const s of [-1,0,1])bar(s===0?accent:lower,s*.013,R-.001,-.016,.011,.032,.004);
  }else if(id==="apex"){
    bar(accent,0,R*.838,-.018,.016,.034,.005);
  }else if(id==="peak"||race||id==="wagon"){
    bar(accent,0,R,-rad,.009,.033,.003);
    if(race)for(let j=-3;j<=3;j++)bar(j===0?0xffd13e:0xe63525,j*.012,R-.002*j*j,-rad,.008,.005,.003);
  }
  return k.finish();
}

// Everything except the local LCDs and wheel is baked into the existing
// interior batch. No per-car textures or moving meshes for dashboard trim.
export function buildDashboard(k,v,id){
  const {seatX:X,seatY:Y,frontZ:Z}=v,[leather,inlay,lamp]=trim[id];
  const [meter,nav]=cockpitLayout(id,v),brass=0xc59765;
  const box=(col,x,y,z,...size)=>k.box(col,x,Y+y,Z+z,...size);
  const soft=(col,x,y,z,...size)=>k.soft(col,x,Y+y,Z+z,...size);
  const disc=radial(k.detail),dial=(col,x,y,z,r,d)=>disc(col,x,Y+y,Z+z,r,d);
  const w=Math.min(1.62,v.width-.21);
  soft(leather,0,.268,.812,w,.385,.366);
  soft(inlay,0,.274,.652,w-.05,.239,.1);
  box(lamp,0,.381,.597,w-.086,.006,.011);
  soft(black,X,.412,.541,.106,.104,.284,.16);
  if(v.touring)k.soft(dark,0,v.belt-.082,v.front-.136,1.709,.148,.31,.046);
  else k.soft(black,0,v.belt-.247,v.rear+.037,1.392,.542,.147);
  const joined=["wagon","g80","box"].includes(id);
  function socket([x,y,z,b,h]){
    box(black,x,y,z+.026,b+.021,h+.021,.041,.205);
    box(0x183148,x,y,z+.005,b-.009,h-.009,.004,.205);
    box(leather,x,(y+.34)/2,z+.068,b*.84,y-.34,.065);
  }
  if(joined){
    const b=meter[3]+nav[3]+.004;
    socket([X+(meter[3]-b)/2,meter[1],meter[2],b,meter[4]]);
  }else{
    if(meter)socket(meter);
    if(id!=="cross")socket(nav);
  }
  function vent(x,y,b,h,z=.579,edge=steel){
    box(edge,x,y,z,b,h,.035);
    box(black,x,y,z-.02,b-.011,h-.011,.008);
    for(let i=-1;i<=1;i++)box(0x39414a,x,y+i*h*.21,z-.027,b-.016,.004,.008);
    box(satin,x,y,z-.032,.042,.007,.009);
  }
  function roundVent(x,y,r,turbine=false){
    dial(satin,x,y,.566,r,.073);dial(black,x,y,.526,r-.006,.012);
    for(let i=-2;i<=2;i++){
      if(turbine)box(steel,x,y,.517,.006,1.66*r,.009,0,0,i*pi/5);
      else box(steel,x,y+i*r*.27,.516,r*(1.68-.11*i*i),.004,.011);
    }
    dial(turbine?lamp:satin,x,y,.509,.01,.013);
  }
  function keys(x,y,z,n=7){
    box(black,x,y,z,n*.033+.008,.039,.03);
    for(let j=0;j<n;j++){
      const a=x+(j-(n-1)/2)*.033;
      box(steel,a,y,z-.017,.03,.026,.008);
      box(j===(n-1)/2?0xfe301b:ivory,a,y,z-.022,.013,.004,.003);
    }
  }
  function chrono(){
    dial(leather,0,.62,.736,.048,.095);dial(satin,0,.62,.683,.04,.014);
    dial(black,0,.62,.674,.034,.007);
    for(const s of sides)box(ivory,s*.009,.628,.668,.003,.028,.003,0,0,-s*.8);
    box(leather,0,.527,.74,.084,.136,.079);
  }
  switch(id){
    case "trek":
      // A braced passenger grab rail, tall louvres and knurled dials.
      box(leather,-.451,.448,.63,.428,.159,.06);
      soft(inlay,-.451,.458,.511,.316,.044,.058);
      for(const s of sides){
        box(steel,-.451+s*.146,.458,.555,.041,.056,.111);
        vent(s*.686,.492,.088,.19,.576,satin);
        vent(-.014+s*.182,.493,.061,.193,.594,leather);
        dial(steel,-.014+s*.117,.342,.52,.038,.04);
        dial(dark,-.014+s*.117,.342,.496,.032,.016);
        box(lamp,-.014+s*.117,.362,.485,.004,.014,.005);
      }
      keys(-.014,.345,.519,3);break;
    case "shuttle":
      // Floating tablet, textile shelf and a full-width linear air outlet.
      soft(inlay,0,.409,.637,w-.016,.092,.093);
      box(dark,0,.452,.593,w-.066,.027,.014);
      box(lamp,0,.441,.584,w-.071,.005,.007);
      for(const s of sides)vent(s*.664,.449,.125,.053,.583,inlay);
      soft(black,-.068,.341,.533,.334,.043,.045);
      for(let i=-2;i<=2;i++)box(i?ivory:lamp,-.068+i*.057,.343,.507,.029,.005,.004);
      break;
    case "rally":
      // Recessed binnacle, colour-matched crash pad, toggle switches.
      soft(black,X,.691,.649,.391,.017,.142,-.043);
      for(const s of sides)roundVent(.685*s,.467,.053,true);
      box(inlay,-.404,.461,.613,.388,.096,.078);
      box(lamp,-.409,.431,.571,.366,.008,.007);
      vent(-.046,.389,.257,.058,.542);
      for(let i=-2;i<=2;i++){
        const x=-.046+i*.044;
        dial(steel,x,.321,.509,.016,.019);
        box(i===0?0xe14426:ivory,x,.315,.486,.011,.012,.041,-.42);
      }
      break;
    case "apex":
      // Canted centre bridge and a pair of raised turbine vents.
      for(const s of sides){
        roundVent(-.034+s*.064,.589,.046,true);
        vent(X+s*.264,.487,.062,.141,.566,inlay);
        soft(inlay,-.034+s*.139,.387,.548,.02,.297,.046,.205);
      }
      soft(leather,-.451,.477,.605,.403,.116,.073);
      box(lamp,-.451,.48,.561,.352,.006,.008);
      keys(-.034,.297,.465,5);
      break;
    case "evy":
      box(ivory,0,.434,.609,w-.045,.073,.056);
      box(black,0,.481,.643,w-.06,.024,.082);
      box(lamp,0,.494,.602,w-.06,.005,.007);
      break;
    case "cross":
    case "mini":{
      const large=id==="cross",r=large?.154:.159,y=nav[1];
      const ring=(col,radius,z,depth)=>k.detail.add(new T.CylinderGeometry(1,1,1,40).rotateX(pi/2),col,
          0,Y+y,Z+nav[2]+z,radius,radius,depth,.205);
      ring(steel,r+.009,.075,.12);ring(lamp,r+.004,.012,.012);ring(black,r,.008,.009);
      if(large){
        for(let j=-31;j<=31;j++)box(j%2?0x376271:0x437381,j*.022,.391,.595,.009,.137,.01,0,0,.28);
        for(const s of sides)vent(s*.2,.455,.046,.197,.567,brass);
      }else for(const s of sides)roundVent(s*.224,.453,.053);
      keys(0,.29,.504,5);
      for(let j=-2;j<=2;j++)box(j?steel:0xe44325,j*.034,.279,.478,.012,.032,.032,-.55);
      break;
    }
    case "g80":
      box(inlay,0,.457,.602,1.5,.082,.049);
      for(const s of sides){
        vent(s*.355,.426,.666,.039,.566,brass);
        dial(satin,s*.14,.341,.526,.032,.034);dial(black,s*.14,.341,.504,.024,.014);
      }
      box(black,0,.34,.554,.226,.089,.034,.23);keys(0,.335,.519,5);
      break;
    case "bmw":
    case "wagon":
      for(const s of sides)vent(s*.101,.432,.165,.077,.574);
      box(0xe6352a,0,.426,.551,.027,.03,.025);
      keys(0,.354,.535,id==="bmw"?9:7);
      for(const s of sides)vent(s*.653,.423,.111,.08);
      break;
    case "box":
      for(const s of [-3,-1,1,3])roundVent(s*.061,.417,.057,true);
      box(steel,-.468,.428,.531,.385,.046,.049);keys(0,.306,.498);
      break;
    case "suv":
      for(const s of sides){
        roundVent(.675*s,.458,.061);
        for(const j of sides)dial(steel,X+s*.173,.57+j*.059,.578,.008,.021);
      }
      box(black,-.382,.398,.554,.398,.065,.062);
      keys(0,.397,.536,5);
      for(let i=-1;i<=1;i++)roundVent(i*.081,.301,.035);
      break;
    case "sport":
      for(const s of sides){
        vent(X+s*.277,.484,.083,.164,.566,inlay);
        vent(s*.094,.56,.112,.047,.581);
      }
      keys(0,.336,.505,5);break;
    case "retro":
      vent(0,.531,.243,.056,.571,leather);
      box(0x4f3424,0,.369,.589,1.433,.041,.044);
      keys(0,.308,.51,5);
      for(const s of sides)dial(steel,s*.112,.31,.495,.024,.036);
      break;
    case "gt":
      chrono();box(black,-.465,.461,.608,.493,.139,.042);
      box(0x193544,-.422,.476,.584,.286,.086,.009);
      box(lamp,-.422,.47,.575,.207,.004,.006);
      vent(-.046,.359,.313,.048);break;
    case "peak":
      chrono();
      for(const s of sides)vent(s*.219-.012,.474,.069,.176,.579);
      keys(0,.345,.538);break;
    case "coupe":
      chrono();keys(-.014,.387,.537,9);
      for(const s of sides)vent(s*.095,.318,.171,.06,.529);
      break;
    case "sedan":
      for(const s of sides)vent(s*.172,.473,.065,.148,.57);
      keys(0,.375,.528);
      break;
  }
  if(id==="shuttle"){
    // Leave the walk-through between the front seats open.
    soft(inlay,-.068,.247,.525,.31,.051,.192);
    dial(steel,-.068,.278,.479,.041,.041);
    return;
  }
  soft(leather,0,.043,.208,.213,.199,.671);
  if(id==="evy")return;
  box(black,0,.15,.263,.172,.026,.367);
  if(id==="apex"){
    soft(inlay,0,.175,.312,.122,.027,.094,.16);
    for(const i of [-1,0,1])box(i===0?lamp:steel,i*.046,.174,.204,.028,.026,.061,.09);
  }else if(["g80","gt","bmw","wagon","peak"].includes(id)){
    for(const z of id==="g80"?[.168,.286]:[.205]){
      k.detail.add(new T.CylinderGeometry(.043,.046,.029,16),satin,0,Y+.18,Z+z);
      k.detail.add(new T.CylinderGeometry(.037,.037,.008,16),dark,0,Y+.197,Z+z);
    }
  }else{
    box(steel,0,.191,.249,.031,.095,.035,-.24);
    soft(dark,0,.245,.235,.058,.058,.073);
  }
}
