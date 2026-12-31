import * as T from "three";
import {furnishBatch} from "./kaykit-furniture.js";

const palettes={
  indigo:{wall:0xfff3df,panel:0x8899b4,deep:0x394f78,cloth:0x637eb1,pale:0xb6cee4,accent:0xe8a740,wood:0xb77d50},
  sea:{wall:0xfcf4de,panel:0x8ec0bb,deep:0x225e68,cloth:0x489893,pale:0xaaddcd,accent:0xf18b68,wood:0xc89154},
  clay:{wall:0xffefdb,panel:0xe0a57e,deep:0x954547,cloth:0xd77c60,pale:0xf6c49d,accent:0x4a8482,wood:0xa16541}
};
const cream=0xffeed1,oak=0xe0ae75,walnut=0x73412b,brass=0xe2a342,ink=0x433141;
const PI=Math.PI;
function randomStream(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

// Keep one editable mesh per object, rather than a separate draw for every seam,
// handle or piece of trim. All geometry and materials belong to the instance.
export function batch(parent){
  const xyz=[],normal=[],colors=[],index=[];
  const v=new T.Vector3(),n=new T.Vector3(),turn=new T.Quaternion(),euler=new T.Euler();
  function add(g,c,x=0,y=0,z=0,rx=0,ry=0,rz=0,tint=null){
    const first=xyz.length/3,attrs=g.attributes,col=new T.Color(c);
    turn.setFromEuler(euler.set(rx,ry,rz));
    for(let i=0;i<attrs.position.count;i++){
      v.fromBufferAttribute(attrs.position,i).applyQuaternion(turn);
      xyz.push(x+v.x,y+v.y,z+v.z);
      n.fromBufferAttribute(attrs.normal,i).applyQuaternion(turn);
      normal.push(n.x,n.y,n.z);
      const gain=tint?tint(v,n):1;
      colors.push(col.r*gain,col.g*gain,col.b*gain);
    }
    if(g.index)for(const i of g.index.array)index.push(first+i);
    else for(let i=0;i<attrs.position.count;i++)index.push(first+i);
    g.dispose();
  }
  function box(c,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0,puff=0,tint=null){
    // Separate flat faces from the round-over. The same radius is used along
    // all three axes even on a long seat or a very thin shelf.
    const steps=r?4:1,g=new T.BoxGeometry(w,h,d,steps,steps,steps);
    if(r){
      r=Math.min(r,w*.49,h*.49,d*.49);
      const {position,normal}=g.attributes,half=[w/2,h/2,d/2],axes=["x","y","z"];
      for(let i=0;i<position.count;i++){
        v.fromBufferAttribute(position,i);
        for(let j=0;j<3;j++){
          const axis=axes[j],s=Math.round(v[axis]*2/half[j]);
          v[axis]=Math.sign(s)*(half[j]-r);
          n[axis]=Math.abs(s)===2?Math.sign(s):0;
        }
        n.normalize();
        v.addScaledVector(n,r);
        if(puff){
          const u=v.clone().divide(new T.Vector3(...half));
          v.x+=n.x*puff*(1-u.y*u.y)*(1-u.z*u.z);
          v.y+=n.y*puff*(1-u.x*u.x)*(1-u.z*u.z);
          v.z+=n.z*puff*(1-u.x*u.x)*(1-u.y*u.y);
          n.addScaledVector(u,.26).normalize();
        }
        position.setXYZ(i,v.x,v.y,v.z);
        normal.setXYZ(i,n.x,n.y,n.z);
      }
    }
    add(g,c,x,y,z,rx,ry,rz,tint);
  }
  function cyl(c,x,y,z,top,base,height,count=18,rx=0,ry=0,rz=0){
    add(new T.CylinderGeometry(top,base,height,count),c,x,y,z,rx,ry,rz);
  }
  function oval(c,x,y,z,w,h,d,ry=0,rz=0){
    add(new T.SphereGeometry(1,14,9).scale(w/2,h/2,d/2),c,x,y,z,0,ry,rz);
  }
  function line(c,r,points){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    add(new T.TubeGeometry(path,points.length*3,r,7,false),c);
  }
  function face(c,points){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(points.flat(),3));
    const ids=[];
    for(let i=2;i<points.length;i++)ids.push(0,i-1,i);
    g.setIndex(ids);g.computeVertexNormals();add(g,c);
  }
  const draws=[];
  function furnish(model,fallback){draws.push({model,fallback});}
  function geometry(){
    const g=new T.BufferGeometry();
    g.setIndex(index);
    for(const [key,data] of [["position",xyz],["normal",normal],["color",colors]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,3));
    return g;
  }
  function finish(unlit=false){
    const opts={side:T.DoubleSide,vertexColors:true};
    const material=unlit?new T.MeshBasicMaterial({...opts,toneMapped:false}):
      new T.MeshStandardMaterial({...opts,roughness:.81});
    const mesh=new T.Mesh(draws.length?undefined:geometry(),material);
    if(draws.length)furnishBatch({xyz,normal,colors,index},draws,geometry,mesh);
    parent.add(mesh);return mesh;
  }
  return {add,box,cyl,oval,line,face,furnish,finish};
}

function shadow(root,w,d,y=.033){
  const g=new T.PlaneGeometry(w+.5,d+.5,16,16);
  g.rotateX(-PI/2);
  const colors=[],p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=Math.max(0,Math.abs(p.getX(i))-w*.34),z=Math.max(0,Math.abs(p.getZ(i))-d*.31);
    colors.push(1,1,1,.44*Math.exp(-32*(x*x+z*z)));
  }
  g.setAttribute("color",new T.Float32BufferAttribute(colors,4));
  const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,color:0x422331,toneMapped:false});
  const s=new T.Mesh(g,m);s.position.y=y;s.renderOrder=-1;
  s.userData.contactShadow=true;root.add(s);
}
function feet(b,x,z,h,c=walnut){
  for(const s of [-1,1])for(const t of [-1,1]){
    b.cyl(c,x*s,h/2+.004,z*t,.052,.032,h,10,0,0,s*.11);
    b.cyl(brass,(x+h*.044)*s,.032,z*t,.034,.032,.056,10);
  }
}
function cushion(b,c,trim,x,y,z,lean){
  b.box(c,x,y,z,.43,.43,.18,.085,-.23,0,lean,.044);
  const tilt=new T.Euler(-.23,0,lean);
  for(const t of [-1,1])b.line(trim,.011,[-1,-.5,0,.5,1].map(v=>{
    const thread=new T.Vector3(t*.121,v*.134,.125-v*v*.01).applyEuler(tilt);
    return [x+thread.x,y+thread.y,z+thread.z];
  }));
}
function vase(b,c,x,y,z,r){
  const curve=[[0,0],[.76,0],[1,.62],[.97,.95],[.55,1.33],[.52,1.68],[.32,1.68],[.29,1.1],[0,1]];
  b.add(new T.LatheGeometry(curve.map(([w,h])=>new T.Vector2(w*r,h*r)),18),c,x,y,z);
}
function sofa(b,p){
  const {box}=b;
  feet(b,1.12,.38,.2);
  box(p.wood,0,.187,0,2.48,.107,.97,.03);
  box(p.deep,0,.273,0,2.56,.15,1.02,.055);
  box(p.cloth,0,.565,-.394,2.52,.726,.223,.102,-.06);
  for(const side of [-1,1]){
    box(p.cloth,side*1.16,.462,.054,.256,.446,.922,.096,0,0,0,.01);
    box(p.cloth,side*.51,.398,.104,1.01,.142,.797,.065,0,0,0,.015);
    box(p.cloth,side*.51,.694,-.18,1,.556,.223,.102,-.145,0,0,.019);
    for(const dx of [-.175,.175])b.oval(p.deep,side*.51+dx,.73,-.054,.032,.034,.018);
    cushion(b,side<0?cream:p.accent,side<0?p.pale:cream,.808*side,.696,.102,-side*.23);
  }
}
function table(b,p,clear=false){
  b.furnish(add=>add("table_low",0,0,0,1.344,.477,.789,0,{0:walnut,1:oak}),()=>{
    feet(b,.525,.245,.413,p.wood);
    b.box(p.wood,0,.201,0,1.15,.048,.601,.022);
    b.box(p.wood,0,.40,0,1.28,.054,.736,.022);
    b.box(oak,0,.442,0,1.344,.07,.789,.034);
  });
  if(!clear)tableBooks(b,p);
}
function tableBooks(b,p){
  b.box(p.deep,-.258,.51,.06,.387,.068,.291,.009,0,.14);
  b.box(cream,-.257,.512,.066,.375,.04,.292,0,0,.14);
  b.box(p.accent,-.25,.562,.019,.366,.047,.263,.008,0,-.16);
  b.box(cream,-.218,.589,.05,.245,.01,.084,0,0,-.16);
  b.cyl(p.wood,.292,.486,.01,.151,.147,.023,24);
  b.cyl(cream,.299,.57,.012,.087,.067,.153);
  b.cyl(walnut,.299,.648,.012,.075,.075,.005);
  b.line(cream,.017,[[.37,.626,.012],[.439,.625,.012],[.442,.565,.012],[.367,.535,.012]]);
}
function bed(b,p){
  feet(b,.672,.898,.219);
  b.box(p.wood,0,.237,0,1.575,.21,2.13,.06);
  b.box(p.wood,0,.647,-.988,1.59,1.076,.15,.072);
  b.box(p.pale,0,.875,-.903,1.448,.451,.103,.048);
  b.box(cream,0,.414,.043,1.49,.222,1.939,.095);
  for(const side of [-1,1]){
    b.box(cream,.358*side,.616,-.63,.66,.173,.448,.081,.166,side*.054,0,.032);
  }
  b.box(p.pale,0,.509,.324,1.565,.155,1.419,.069,0,0,0,.013);
  b.box(cream,0,.59,-.236,1.58,.106,.29,.05,.015);
  b.box(p.cloth,0,.474,.777,1.596,.29,.422,.05);
  for(const side of [-1,1])for(const offset of [-.028,.028])
    b.box(cream,0,.622,.777+side*.135+offset,1.545,.01,.017);
}
function cabinet(b,p){
  feet(b,.603,.179,.195);
  b.box(walnut,0,.562,-.019,1.45,.76,.465,.03);
  b.box(oak,0,.964,0,1.49,.07,.516,.027);
  for(const s of [-1,1]){
    b.box(p.wood,s*.484,.56,.226,.461,.7,.055,.023);
    for(let i=0;i<9;i++)b.box(oak,.484*s+(i-4)*.046,.56,.253,.017,.637,.009);
    b.cyl(brass,s*.313,.615,.248,.032,.032,.024,14,PI/2);
    b.box(p.wood,0,.553+s*.179,.227,.469,.343,.054,.021);
    b.box(brass,0,.594+s*.179,.252,.146,.026,.015,.007);
  }
  vase(b,p.deep,-.46,1.0,0,.122);
  vase(b,cream,-.224,1.0,.062,.075);
  for(let i=0;i<3;i++)b.box([p.cloth,cream,p.accent][i],.39,1.029+.059*i,.01,.39,.057,.26,.01,0,.15-i*.11);
}
function cooler(b,p){
  b.box(p.pale,0,.913,-.059,.818,1.79,.685,.115);
  for(const [y,h] of [[.388,.694],[1.285,1.062]]){
    b.box(cream,0,y,.293,.806,h,.157,.076);
    b.box(walnut,-.287,y,.387,.076,h*.59,.043,.02);
    b.box(brass,-.288,y,.394,.061,h*.61,.056,.027);
  }
  b.box(p.deep,0,1.635,.374,.239,.047,.016,.007);
  b.box(0xfff9ec,.108,1.246,.377,.253,.324,.009,0,0,0,.121);
  b.box(p.cloth,.104,1.265,.386,.209,.19,.009,0,0,0,.121);
  b.cyl(p.accent,.085,1.411,.398,.041,.04,.035,14,PI/2);
  b.oval(cream,.095,1.276,.393,.085,.085,.01);
}
function lamp(b,p){
  b.cyl(walnut,0,.042,0,.179,.221,.082,30);
  b.cyl(brass,0,.103,0,.073,.104,.05,18);
  b.cyl(brass,0,.763,0,.017,.025,1.314);
  b.cyl(p.deep,0,1.436,0,.089,.06,.286);
  const shade=new T.CylinderGeometry(.176,.26,.352,44,1,true);
  const {position}=shade.attributes;
  for(let i=0;i<position.count;i+=2)position.setXYZ(i,position.getX(i)*1.051,position.getY(i),position.getZ(i)*1.051);
  shade.computeVertexNormals();b.add(shade,0xffdd9d,0,1.596,0);
  b.cyl(cream,0,1.422,0,.26,.26,.013,44);
  b.cyl(p.accent,0,1.77,0,.188,.18,.019,44);
  b.oval(brass,0,1.797,0,.064,.05,.064);
  b.line(brass,.005,[[.11,1.451,.083],[.11,1.287,.083],[.11,1.225,.083]]);
  b.oval(p.deep,.11,1.226,.083,.026,.044,.026);
}
function plant(b,p){
  b.cyl(0xb46140,0,.193,0,.224,.161,.37,24);
  b.cyl(0xe29961,0,.361,0,.236,.235,.085,24);
  b.cyl(walnut,0,.406,0,.213,.213,.013,24);
  const greens=[0x397358,0x498944,0x88b351,0x28614b];
  for(let i=0;i<12;i++){
    const a=i*2.399,s=Math.sin(a),c=Math.cos(a),h=.68+i*.053,d=.209-.012*i;
    const tip=[s*d,h,c*d],width=i%3===0?.139:.12;
    b.line(0x447143,.009,[[s*.05,.4,c*.05],[s*d*.67,h*.77,c*d*.67],tip]);
    // Fold two leaf halves along a curved midrib. The tips droop with age.
    let last=tip,prevL=tip,prevR=tip;
    for(let j=1;j<=8;j++){
      const t=j/8,r=d+.142*t,y=h+.094*Math.sin(t*PI)+(.029*i-.294)*t;
      const w=width*Math.pow(Math.sin(PI*t),.58)*(j===4||j===6?.56:1);
      const center=[s*r,y,c*r],l=[s*r+c*w,y-.46*w,c*r-s*w],right=[s*r-c*w,y-.46*w,c*r+s*w];
      b.face(greens[i%4],[prevL,last,center,l]);
      b.face(greens[(i+1)%4],[last,prevR,right,center]);
      prevL=l;prevR=right;last=center;
    }
  }
}
function rug(b,p){
  b.box(p.deep,0,.011,0,3.18,.018,2.38,.008);
  b.box(p.cloth,0,.021,0,3,.004,2.2);
  for(const side of [-1,1]){
    for(let i=0;i<48;i++)b.box(cream,side*1.63,.009,-1.158+i*.049,.129,.011,.026);
    b.box(cream,1.538*side,.022,0,.021,.004,2.308);
    b.box(cream,0,.022,1.149*side,3.065,.004,.021);
    b.box(p.pale,0,.024,.904*side,2.98,.004,.045);
    for(let i=-4;i<=4;i++){
      const x=i*.3,z=.995*side;
      b.face(i%2?cream:p.accent,[[x-.079,.028,z],[x,.028,z+.067],[x+.079,.028,z],[x,.028,z-.067]]);
    }
  }
  for(let i=-1;i<=1;i++)for(let j=0;j<3;j++){
    const x=i*.925,r=.429-.14*j,d=r*1.53,y=.024+j*.002;
    b.face([p.pale,p.deep,p.accent][j],[[x-r,y,0],[x,y,d],[x+r,y,0],[x,y,-d]]);
  }
}
function books(b,p,x,y,z,count){
  for(let i=0;i<count;i++){
    const h=.217+(i*7%5)*.021;
    b.box([p.deep,p.accent,0xc27652,cream,p.cloth][i%5],x+i*.064,y+h/2,z,.061,h,.185);
    b.box(i%5===3?p.deep:cream,x+i*.064,y+h*.791,z+.094,.043,.013,.004);
    b.box(i%5===3?p.deep:cream,x+i*.064,y+.043,z+.094,.043,.007,.004);
  }
}
function desk(b,p){
  feet(b,.588,.265,.717,p.wood);
  b.box(p.wood,0,.648,-.01,1.324,.146,.639,.031);
  b.box(oak,0,.742,0,1.39,.081,.708,.034);
  for(const s of [-1,1]){
    b.box(p.wood,s*.314,.639,.314,.592,.095,.025,.012);
    b.box(brass,s*.314,.643,.333,.114,.024,.019,.008);
    b.box(p.deep,-.079+s*.129,.79,.09,.259,.021,.329,.01);
    b.box(cream,-.079+s*.123,.803,.09,.236,.016,.313,.007,0,0,s*.032);
    for(let i=0;i<8;i++)b.box(p.pale,-.079+s*.123,.815,-.026+i*.031,.18,.002,.003);
  }
  b.cyl(p.accent,.218,.801,.102,.01,.01,.197,9,PI/2,.28);
  books(b,p,-.583,.783,-.217,6);
  b.cyl(p.deep,.51,.883,-.148,.084,.068,.2);
  for(const s of [-1,0,1])b.cyl(s?p.accent:p.pale,.51+s*.032,.997,-.148,.014,.014,.24+s*.025,8,0,0,-s*.131);
}
function chair(b,p){
  feet(b,.354,.349,.219);
  b.box(p.wood,0,.203,0,.861,.097,.832,.043);
  b.box(p.deep,0,.313,.005,.918,.159,.887,.066);
  b.box(p.accent,0,.396,.087,.704,.125,.71,.059,0,0,0,.011);
  b.box(p.accent,0,.669,-.314,.867,.75,.228,.109,-.117,0,0,.017);
  for(const s of [-1,1]){
    b.box(p.cloth,.378*s,.481,.021,.161,.357,.86,.079,.064,0,0,.01);
    b.oval(p.deep,.143*s,.796,-.203,.029,.029,.022);
  }
}
function shelf(b,p){
  b.box(walnut,0,.923,-.171,1.14,1.768,.065);
  for(const s of [-1,1])b.box(p.wood,s*.561,.929,0,.062,1.84,.394,.022);
  for(let i=0;i<6;i++)b.box(p.wood,0,.074+i*.354,0,1.177,.054,.414,.018);
  books(b,p,-.47,.101,-.004,14);
  books(b,p,.023,.455,.031,7);
  books(b,p,-.467,.81,.002,8);
  books(b,p,-.475,1.518,-.021,5);
  for(const s of [-1,1]){
    const x=.276*s,y=s<0?.456:1.518;
    b.box(s<0?oak:brass,x,y+.137,.036,.367,.274,.056,.016);
    b.box(cream,x,y+.137,.068,.331,.235,.016);
    b.box(s<0?p.pale:p.cloth,x,y+.141,.081,.277,.172,.014);
    b.cyl(s<0?p.accent:cream,x-.07,y+.182,.091,.031,.031,.009,16,PI/2);
    b.face(p.deep,[[x-.134,y+.062,.095],[x+.132,y+.062,.095],[x+.036,y+.166,.095]]);
    b.face(p.wood,[[x-.134,y+.062,.098],[x+.031,y+.062,.098],[x-.066,y+.126,.098]]);
    b.box(s<0?p.deep:p.pale,-x,1.279,-.027,.401,.232,.247,.029);
    b.box(brass,-x,1.285,.105,.112,.032,.017);
  }
  vase(b,p.pale,.287,.81,.048,.15);
}
function radio(b,p){
  feet(b,.49,.178,.19);
  b.box(p.wood,0,.439,0,1.163,.54,.54,.051);
  b.box(walnut,0,.45,.266,1.072,.416,.019);
  for(const s of [-1,1]){
    b.box(ink,s*.395,.447,.267,.244,.391,.019);
    for(const dy of [-.074,.104]){
      const r=dy<0?.101:.049;
      b.cyl(0x655957,s*.395,.45+dy,.276,r,r,.002,24,PI/2);
      b.cyl(0x29272e,s*.395,.45+dy,.278,r*.843,r*.856,.0015,24,PI/2);
      b.cyl(brass,s*.395,.45+dy,.2794,r*.317,r*.317,.001,18,PI/2);
    }
  }
  b.box(p.deep,0,.47,.271,.466,.226,.014);
  b.box(cream,0,.491,.278,.361,.068,.001);
  b.box(p.accent,-.026,.493,.2795,.009,.065,.001);
  for(const x of [-.126,0,.126])b.cyl(brass,x,.407,.279,.023,.023,.0018,18,PI/2);
  b.box(p.deep,0,.741,0,.773,.089,.489,.028);
  b.cyl(0x232331,-.07,.795,0,.218,.218,.025,42);
  b.cyl(p.accent,-.07,.809,0,.077,.077,.004,22);
  b.cyl(brass,-.07,.817,0,.012,.012,.016,12);
  b.cyl(walnut,.28,.827,-.131,.052,.052,.09,12);
  b.line(brass,.014,[[.28,.874,-.131],[.17,.89,.053],[.097,.886,.093]]);
  b.box(cream,.097,.867,.093,.061,.039,.047);
}
const pieces={sofa,table,bed,cabinet,cooler,plant,lamp,rug,desk,chair,shelf,radio};
// A seat is 0.50 source units high. Scale the ground-to-seat distance
// independently of width to preserve both chair and couch rest points.
const imported={
  sofa(add,p,b){
    add("couch_pillows",0,0,0,2.57,1.156,1.036,0,{8:p.cloth,10:p.accent,24:cream});
    // Follow the sloping fronts of the two separately tilted cushions.
    for(const [x,z] of [[-.7,[.118,.107,.08,.062,.045]],[-.88,[.193,.177,.156,.133,.112]],
      [.7,[.133,.123,.094,.076,.059]],[.88,[.182,.166,.146,.124,.104]]]){
      const path=z.map((d,i)=>new T.Vector3(x,.584+i*.064,d+.003));
      b.add(new T.TubeGeometry(new T.CatmullRomCurve3(path),7,.009,5,false),x<0?p.cloth:cream);
    }
    b.box(walnut,0,.079,.458,2.32,.053,.109);
    for(const x of [-.383,.383])b.cyl(p.deep,x,.786,-.171,.024,.024,.024,10,PI/2);
  },
  chair(add,p,b){
    add("armchair",0,0,0,.921,1.13,.921,0,{10:p.cloth});
    // A short woven throw on the back, opposite the +Z rest point.
    b.box(p.accent,0,.616,-.455,.538,.51,.022);
    for(const y of [.401,.437,.808,.844])b.box(cream,0,y,-.467,.538,.012,.004);
    for(let i=-8;i<=8;i++)b.box(p.accent,i*.031,.336,-.463,.019,.051,.009);
    b.box(walnut,0,.128,-.451,.868,.074,.035);
  },
  bed(add,p,b){
    add("bed_double_B",0,0,0,1.591,1.105,2.14,0,{0:p.wood,10:p.cloth,12:cream,13:p.pale});
    // The trim follows the folded edge, clear of the two sleepers.
    for(const s of [-1,1])b.box(cream,0,.555,.198+s*.022,1.529,.009,.016);
  },
  lamp(add,p,b){
    add("lamp_standing",0,0,0,.533,1.807,.533,0,{6:brass,17:0xffda91});
    // The shade has rounded-square sections, so trace each bevel instead
    // of attaching a circular torus that would pass through the corners.
    const rim=(a,r,d)=>[[a,r],[d,d],[r,a],[r,-a],[d,-d],[a,-r],
      [-a,-r],[-d,-d],[-r,-a],[-r,a],[-d,d],[-a,r]];
    const low=rim(.158,.269,.237),high=rim(.025,.137,.104);
    for(let i=0;i<12;i++){
      for(const [ring,y] of [[low,1.29],[high,1.789]]){
        const [x,z]=ring[i],[a,c]=ring[(i+1)%12];
        b.face(p.deep,[[x,y-.014,z],[a,y-.014,c],[a,y+.014,c],[x,y+.014,z]]);
      }
      const [x,z]=low[i],[a,c]=high[i],r=Math.hypot(x-a,z-c);
      b.cyl(cream,(x+a)*.5,1.54,(z+c)*.5,.003,.005,Math.hypot(.50,r),5,
        Math.atan2(c-z,.5),0,-Math.atan2(a-x,Math.hypot(.5,c-z)));
    }
    b.cyl(walnut,0,.032,0,.173,.192,.064,18);
    b.cyl(brass,0,.086,0,.072,.115,.051,14);
    b.cyl(p.deep,0,1.242,0,.076,.056,.153,12);
    b.cyl(brass,0,1.804,0,.106,.128,.018,16);
    b.cyl(brass,0,1.825,0,.027,.037,.028,10);
    b.oval(brass,0,1.856,0,.067,.055,.067);
    b.line(brass,.005,[[.11,1.401,.083],[.11,1.287,.083],[.11,1.225,.083]]);
    b.oval(p.deep,.11,1.226,.083,.026,.044,.026);
  },
  cabinet(add,p){
    add("cabinet_medium_decorated",0,0,0,1.484,1.485,.516,0,{1:oak,2:p.wood,4:brass,5:p.pale,8:p.cloth});
  },
  shelf(add,p,b){
    b.box(walnut,0,.923,-.19,1.14,1.768,.036);
    for(const s of [-1,1])b.box(p.wood,s*.561,.929,0,.062,1.84,.394,.017);
    for(let i=0;i<3;i++){
      const y=.063+i*.601;
      add("shelf_B_large_decorated",0,y,.014,1.071,.557,.368,0,
        {3:p.wood,8:i%2?p.cloth:p.accent,10:i%2?p.accent:p.pale});
    }
    b.box(p.wood,0,1.845,0,1.185,.059,.414,.013);
  }
};
const contacts={sofa:[2.56,1],table:[1.2,.75],bed:[1.56,2.05],cabinet:[1.45,.5],cooler:[.81,.84],plant:[.37,.37],lamp:[.41,.41],
  desk:[1.32,.64],chair:[.91,.88],shelf:[1.16,.41],radio:[1.14,.52]};
// A single additional draw for the tabletop. Swap its contents only at
// recipe boundaries, without reloading the furniture or baking new textures.
export function setTableMeal(root,style,state){
  const previous=root.getObjectByName("table-setting");
  if(previous){
    previous.removeFromParent();previous.geometry.dispose();previous.material.dispose();
  }
  const b=batch(root),p=palettes[style]??palettes.indigo;
  if(state==="empty")tableBooks(b,p);
  else{
    const browned=state!=="turn"&&state!=="bake",ready=state.startsWith("ready")||state==="done";
    const count=state==="done"?0:ready?Number(state.at(-1)):4;
    const iron=0x303741,edge=0x66707a;
    // Enamel hob, rim, walnut handle and pressure spatula.
    b.box(0xc44a36,-.115,.53,0,.645,.099,.616,.028);
    b.box(iron,-.115,.583,0,.594,.018,.56,.01);
    b.cyl(cream,.105,.53,.318,.032,.032,.03,12,PI/2);
    b.cyl(ready?0xc8b3a2:0xff9938,-.115,.61,0,.215,.224,.04,26);
    b.cyl(edge,-.115,.646,0,.324,.282,.056,32);
    b.cyl(iron,-.115,.674,0,.312,.308,.01,32);
    b.box(edge,.259,.66,-.02,.185,.035,.062,.012);
    b.box(walnut,.461,.673,-.02,.323,.064,.081,.019);
    b.cyl(cream,.421,.495,.194,.148,.112,.033,24);
    b.cyl(0xf4debb,.421,.515,.194,.112,.117,.012,24);
    b.cyl(edge,.422,.507,-.193,.118,.118,.018,24);
    b.cyl(walnut,.422,.558,-.193,.028,.024,.096,12);
    b.oval(oak,.422,.61,-.193,.125,.049,.06);
    for(let i=0;i<count;i++){
      const x=-.115+(i%2?1:-1)*.112,z=(i<2?-1:1)*.111;
      b.oval(browned?0xd88226:0xf4d591,x,.701,z,.217,.072,.214);
      if(browned){
        b.oval(0xf5ad49,x,.722,z,.183,.037,.177);
        for(let j=0;j<7;j++){
          const a=j*2.4+i,r=.021+.007*j;
          b.oval(0x9f491e,x+r*Math.cos(a),.74-r*r*1.09,z+r*Math.sin(a),.024+.014*(j%3),.009,.016,a);
        }
      }
    }
  }
  const mesh=b.finish();mesh.name="table-setting";
}
export function buildHomePiece(kind,style,clearTable=false){
  const root=new T.Group();
  root.name="home-"+kind;
  if(!Object.hasOwn(pieces,kind))return root;
  const b=batch(root);
  const palette=palettes[style]??palettes.indigo;
  if(imported[kind])b.furnish(add=>imported[kind](add,palette,b),()=>pieces[kind](b,palette));
  else if(kind==='table')table(b,palette,clearTable);
  else pieces[kind](b,palette);
  b.finish();
  if(contacts[kind])shadow(root,...contacts[kind]);
  return root;
}

// The oak grain, edge falloff and light coming through the mullions are baked
// together once, so low quality and mobile do not need a real-time shadow map.
function floor(root){
  const w=1280,h=1024,rand=randomStream(728),canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#9d664c";ctx.fillRect(0,0,w,h);
  for(let row=0;row<32;row++){
    const y=row*32;
    for(let x=-Math.floor(rand()*272);x<w;){
      const length=Math.floor(219+rand()*116);
      const gradient=ctx.createLinearGradient(0,y,0,y+32),tone=64+rand()*6;
      for(const [at,l] of [[0,9],[.05,1],[.73,0],[1,-3]])gradient.addColorStop(at,"hsl(29 46% "+(tone+l)+"%)");
      ctx.fillStyle=gradient;ctx.fillRect(x,y,length-1,31);
      for(let i=0;i<21;i++){
        const v=y+rand()*29+1;
        ctx.strokeStyle=rand()<.6?"#63301714":"#fff9e222";
        ctx.lineWidth=.32+rand()*.88;
        ctx.beginPath();ctx.moveTo(x,v);
        ctx.bezierCurveTo(x+length*.3,v+2-rand()*4,x+length*.62,v-3+rand()*6,x+length,v);
        ctx.stroke();
      }
      if(rand()<.22){
        ctx.beginPath();ctx.ellipse(x+length*.6,y+13,rand()*6+5,2,0,0,PI*2);ctx.fillStyle="#9358365a";ctx.fill();
      }
      x+=length;
    }
  }
  const edge=(x,y)=>{
    const g=ctx.createLinearGradient(0,0,x,y);
    for(const [t,c] of [[0,"#42203566"],[.032,"#46253c26"],[.121,"#44284700"],[.79,"#48283909"],[.964,"#48263530"],[1,"#48263570"]])g.addColorStop(t,c);
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  };
  edge(0,h);edge(w,0);
  const light=ctx.createLinearGradient(0,0,0,h*.9);
  light.addColorStop(0,"#fffce090");light.addColorStop(1,"#fff5d13c");
  ctx.fillStyle=light;ctx.filter="blur(9px)";
  for(let i=0;i<4;i++){
    const x=254+i*226;
    ctx.beginPath();ctx.moveTo(x,107);ctx.lineTo(x+205,107);ctx.lineTo(x+509,702);ctx.lineTo(x+304,702);ctx.fill();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const planks=new T.Mesh(new T.PlaneGeometry(10,8),new T.MeshBasicMaterial({map,toneMapped:false}));
  planks.rotation.x=-PI/2;root.add(planks);
  const base=batch(root);
  base.box(walnut,0,-.082,0,10.14,.154,8.14,.028);base.finish();
}

function woodwork(b,p,x,width,height=3.6,y=0){
  const shade=(v)=>.74+.38*Math.sin((v.y/height+.5)*PI);
  b.box(p.wall,x,y+height/2,-.056,width,height,.108,0,0,0,0,0,shade);
  if(y>0)return;
  const top=Math.min(height-.021,.986);
  b.box(p.panel,x,top/2,.006,width,top,.024);
  const count=Math.max(1,Math.round(width/.615));
  for(let i=1;i<count;i++)b.box(p.panel,x-width/2+i*width/count,top/2,.027,.04,top,.032);
  b.box(p.wood,x,top,.029,width,.061,.056);
  b.box(oak,x,top+.024,.037,width,.019,.054);
  b.box(walnut,x,.061,.028,width,.123,.071);
  b.box(p.wood,x,.124,.034,width,.036,.066);
}

function curtain(b,p,sign){
  const c=new T.PlaneGeometry(1,1,46,14),v=c.attributes.position;
  for(let i=0;i<v.count;i++){
    const s=v.getX(i)+.5,t=v.getY(i)+.5,pull=Math.exp(-(((t-.405)/.20)**2));
    const fold=Math.sin(s*PI*11);
    const x=sign*(4.075-(.84+.32*t-.62*pull)*s),y=.169+3.056*t+.041*(1-t)*fold;
    v.setXYZ(i,x,y,.22+.075*(1-t)+(.074-.037*pull)*fold);
  }
  c.computeVertexNormals();
  b.add(c,p.pale,0,0,0,0,0,0,(v)=>.90+.16*v.y-.5*v.z);
  b.box(p.wood,sign*3.91,1.367,.329,.44,.104,.099,.027,0,0,sign*.097);
  b.oval(brass,sign*3.793,1.36,.383,.084,.084,.031);
}
function windowWall(b,p){
  woodwork(b,p,0,7.04,.556);
  woodwork(b,p,0,7.04,.452,3.148);
  for(const sign of [-1,1]){
    woodwork(b,p,sign*4.26,1.48);
    b.box(p.wood,sign*3.537,1.869,.009,.147,2.708,.208);
    b.box(walnut,sign*3.456,1.863,.035,.033,2.536,.091);
    b.box(p.wood,sign*1.737,1.863,.043,.066,2.53,.107);
    b.box(oak,sign*1.737,1.863,.102,.053,2.53,.016);
    curtain(b,p,sign);
  }
  b.cyl(brass,0,3.265,.16,.035,.035,8.15,16,0,0,PI/2);
  b.box(p.wood,0,3.15,.039,7.081,.128,.192);
  b.box(p.wood,0,2.793,.05,7.006,.054,.096);
  b.box(p.wood,0,1.864,.054,.087,2.58,.132);
  b.box(oak,0,1.864,.131,.065,2.58,.02);
  b.box(p.wood,0,.549,.035,7.181,.112,.265,.022);
  b.box(oak,0,.594,.052,7.199,.058,.304,.016);
  b.box(walnut,0,3.313,.179,8.367,.14,.328,.033);
  b.box(oak,0,3.279,.342,8.297,.022,.018);
}
function doorWall(b,p){
  woodwork(b,p,0,10);
  b.box(walnut,0,1.324,.078,1.835,2.649,.16);
  b.box(p.wood,0,1.254,.14,1.538,2.507,.078);
  for(const sign of [-1,1]){
    b.box(oak,sign*.847,1.291,.16,.114,2.593,.081,.018);
    for(let i=0;i<5;i++)b.box(walnut,(.09+.143*i)*sign,.719,.186,.019,1.108,.019);
    b.box(p.deep,sign*1.287,1.837,.066,.207,.382,.104,.034);
    b.oval(0xffebb2,sign*1.287,1.879,.186,.22,.251,.206);
    b.cyl(brass,sign*1.287,1.776,.17,.116,.077,.103);
  }
  b.box(oak,0,2.584,.167,1.846,.103,.114);
  b.box(walnut,0,1.888,.198,1.26,.859,.046);
  b.box(p.pale,0,1.889,.229,1.15,.75,.021);
  for(let i=-2;i<=2;i++)b.box(p.wood,i*.196,1.889,.255,.021,.76,.036);
  for(const y of [1.722,2.058])b.box(p.wood,0,y,.255,1.16,.022,.038);
  b.box(walnut,.614,1.187,.222,.122,.346,.064,.025);
  b.cyl(brass,.614,1.26,.273,.054,.054,.084,16,PI/2);
  b.box(brass,.529,1.259,.326,.201,.044,.048,.021);
  // A simple wayfinding arrow incised into the lintel.
  b.box(p.deep,0,2.967,.053,.746,.351,.098,.04);
  b.box(cream,0,2.968,.112,.31,.028,.017);
  for(const s of [-1,1])b.box(cream,.124,2.968+.055*s,.112,.173,.028,.017,0,0,0,-s*.777);
}
function gallery(b,p,x,y,w,h,sun){
  b.box(p.wood,x,y,.043,w,h,.076,.02);
  b.box(cream,x,y,.086,w-.071,h-.071,.022);
  const dw=w-.219,dh=h-.211;
  b.box(p.pale,x,y,.104,dw,dh,.016);
  const a=x+dw*(sun?.19:-.164),r=Math.min(dw,dh)*.177;
  b.cyl(sun?p.accent:cream,a,y+.175*dh,.118,r,r,.009,28,PI/2);
  for(let i=0;i<3;i++){
    const z=.129+i*.006,color=[p.cloth,p.deep,p.wood][i],bottom=y-dh*.5;
    for(let j=0;j<26;j++){
      const point=t=>[x+dw*(t/26-.5),y+dh*(.128*Math.sin(t*.22-1.45*i+x)-.052-i*.139),z];
      const left=point(j),right=point(j+1);
      b.face(color,[[left[0],bottom,z],[right[0],bottom,z],right,left]);
    }
  }
}
function sideWall(b,p,left){
  woodwork(b,p,0,8);
  if(left){
    gallery(b,p,-.71,2.156,1.353,1.595,true);
    gallery(b,p,.718,2.156,1.116,1.313,false);
  }else{
    gallery(b,p,.773,2.08,2.19,1.393,true);
    b.cyl(walnut,-1.2,2.274,.073,.441,.441,.115,46,PI/2);
    b.cyl(cream,-1.2,2.274,.134,.384,.384,.021,46,PI/2);
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      b.box(p.deep,-1.2+Math.sin(a)*.331,2.274+Math.cos(a)*.331,.156,.018,i%3?.041:.077,.011,0,0,0,-a);
    }
    b.box(p.deep,-1.254,2.352,.171,.034,.237,.042,0,0,0,.62);
    b.box(p.deep,-1.077,2.353,.169,.318,.024,.034,0,0,0,.576);
    b.oval(brass,-1.2,2.274,.187,.064,.064,.032);
  }
}

// Small, layered outdoor sets use real geometry. Walk towards the glass and
// near trees, boats or buildings drift relative to the distant hills.
function seoul(b,rand){
  for(let layer=0;layer<2;layer++){
    for(let i=-17;i<=17;i++){
      const x=i*1.084,z=-15+5*layer-rand()*1.233;
      const h=(.361+rand()*1.18)*(layer?.66:1),w=.632+rand()*.651;
      const c=layer?[0x6b8fa7,0x637b9c,0x799fbe]:[0x9cbaca,0x95b4c5,0x819fb7];
      b.box(c[Math.floor(rand()*3)],x,h/2-1,z,w,h+2,.655);
      b.box(layer?0xb2cbd4:0xc8dce0,x,h,z,w+.011,.043,.662);
      b.box(0x9cb7c3,x+.089,h+.048,z,w*.55,.087,.44);
      const glass=layer?0x86acc6:0xb5d3de;
      if(rand()<.36){
        for(let k=-1;k<2;k++)b.box(glass,x+k*w*.27,h-.673,z+.334,w*.196,1.23,.022);
      }else{
        const cols=rand()<.47?2:4;
        for(let j=0;j<7;j++)for(let k=0;k<cols;k++){
          const y=h-.141-j*.174,l=x+((k+.5)/cols-.5)*w*.9,r=w*.314/cols;
          b.face(rand()<.18?0xffdda1:glass,[[l-r,y-.047,z+.335],[l+r,y-.047,z+.335],
            [l+r,y+.047,z+.335],[l-r,y+.047,z+.335]]);
        }
      }
    }
  }
  const x=-1.904,z=-14;
  b.oval(0x7baba4,x,-.405,z,9.4,3.715,4.2);
  for(let i=0;i<27;i++){
    const u=i/13-1,h=1.834*Math.sqrt(Math.max(0,1-u*u))-.404;
    b.oval(i%3?0x7baba4:0x709e9c,x+u*4.61,h,z,.541,.214+rand()*.287,.819);
  }
  b.cyl(0xf9f4e4,x,2.046,z,.067,.194,1.415);
  b.cyl(0xcc6146,x,2.275,z,.102,.108,.086);
  b.cyl(0xf2e5d7,x,2.643,z,.367,.173,.131);
  b.cyl(0x627b9d,x,2.807,z,.314,.327,.208);
  for(const y of [2.719,2.808,2.895])b.cyl(cream,x,y,z,.353,.353,.029);
  b.cyl(0xea9b80,x,2.974,z,.142,.271,.122);
  for(let i=0;i<5;i++)b.cyl(i%2?cream:0xe35946,x,3.065+i*.097,z,.034,.036,.097);
}
function pohang(b,rand){
  b.box(0x57b6c9,0,-.212,-14,65,.198,27);
  for(let i=0;i<151;i++){
    const x=rand()*21-10.5,z=-4.6-rand()*17;
    b.box(i%3?0x9adee4:0xe8f3d8,x,-.092,z,.176+rand()*.68,.01,.057);
  }
  for(const [x,z,h] of [[1.292,-10.4,2.058],[-3.676,-15.379,1.578]]){
    b.cyl(walnut,x,h*.55,z,.019,.022,h);
    b.box(0xc45944,x,.009,z,h*.828,.194,.471);
    b.box(cream,x,.131,z,h*.868,.077,.469);
    b.face(0xfff4d5,[[x-.055,.323,z],[x-.055,h,z],[x-h*.39,.323,z]]);
    b.face(0xffcc6a,[[x+.055,.323,z],[x+h*.301,.323,z],[x+.055,h*.796,z]]);
    b.box(0xccece0,x,-.078,z+.282,h*.912,.016,.084);
  }
  const x=-5.1,z=-11.66;
  b.oval(0x69988a,x,-.447,z,5,1.721,2.191);
  b.cyl(cream,x,1.179,z,.147,.267,1.589);
  b.cyl(0xc75549,x,1.542,z,.201,.227,.488);
  b.cyl(0x823f3a,x,1.99,z,.311,.263,.12);
  b.cyl(0xffe5a2,x,2.216,z,.152,.163,.345);
  b.cyl(0xb44537,x,2.498,z,0,.265,.262);
}
function gyeongju(b,rand){
  b.box(0x92b569,0,-.213,-14,69,.25,25);
  const x=1.72,z=-10.87;
  b.box(0xb8a68b,x,.073,z,1.441,.207,1.436);
  for(let i=0;i<17;i++){
    const r=.367+.232*(1-i/16)**2;
    b.cyl(i%3?0xd5b697:0xcfb194,x,.208+i*.103,z,r,r+.016,.104,12);
  }
  b.box(0x654939,x,1.115,z+.43,.225,.31,.093);
  b.box(0x9c8169,x,1.966,z,.937,.086,.927);
  b.box(0xe3c8ad,x,2.055,z,.878,.093,.942);
  for(const [ax,az] of [[-3,-10],[-7,-9],[5.34,-8.962]]){
    b.box(0xb26349,ax,.353,az,2.456,.894,1.201);
    b.box(0xf2dfbb,ax,.367,az+.593,2.239,.721,.036);
    for(let i=-3;i<=3;i++)b.box(0x853928,ax+.367*i,.396,az+.641,.08,.852,.086);
    for(let i=-15;i<=15;i++){
      const y=.894+.186*(i/15)**4;
      b.box(i%2?0x3b5368:0x32465c,ax+i*.107,y+.232,az+.427,.108,.124,1.112,0,.478);
      b.box(0x527079,ax+i*.107,y,az+.941,.108,.094,.124);
      b.box(0x3f5369,ax+i*.107,y+.523,az,.108,.091,.131);
    }
  }
  for(let i=0;i<18;i++){
    const tx=rand()*24-12;
    b.oval(i%3?0x779758:0xdf8e66,tx,.214,-13,.81+rand(),1.373+rand(),1.84);
  }
}

function landscape(parent,city){
  const rand=randomStream(394),b=batch(parent);
  // Vertical strips keep the gradient smooth even without a sky texture.
  for(let j=0;j<76;j++){
    const t=Math.min(1,j/26);
    b.box(new T.Color(0xffedc9).lerp(new T.Color(0x79c6f4),Math.sqrt(t)),0,j*.482-1,-23,146,.5,.14);
  }
  b.box(0x799db1,0,-25,-22.6,145,49.3,.135);
  for(let i=0;i<21;i++){
    const x=rand()*50-25,y=rand()*7+2;
    b.oval(0xfff9e9,x,y,-21.74,3.784,.346,.26);
    b.oval(0xfff9e9,x+.345,y+.161,-21.74,1.66,.685,.52);
  }
  for(let layer=0;layer<2;layer++){
    const z=-20+2.5*layer;
    let last=[-46,1,z];
    for(let i=-45;i<=46;i++){
      const h=1.714+.637*Math.cos(.446*i+layer*5)+rand()*.487-layer*.58-(city==="pohang"?.816:0);
      b.face(layer?0x92babc:0xb3d5db,[last,[last[0],-5,z],[i,-5,z],[i,h,z]]);
      last=[i,h,z];
    }
  }
  if(city==="pohang")pohang(b,rand);
  else if(city==="gyeongju")gyeongju(b,rand);
  else seoul(b,rand);
  if(city!=="pohang")for(let i=0;i<43;i++){
    const x=i*.429-9,z=-6.7+rand()*.58;
    b.oval([0x6e9469,0xa1b963,0x688c78,0xd78353][i%4],x,-.452,z,1.497,1.076+rand()*.797,1.346);
  }
  const mesh=b.finish(true);
  // Window portal: hide the far scenery around the edges of the cutaway room.
  mesh.material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 vistaPoint;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nvistaPoint=position;");
    shader.fragmentShader="varying vec3 vistaPoint;\n"+shader.fragmentShader.replace(
      "#include <clipping_planes_fragment>",`#include <clipping_planes_fragment>
      vec3 ray=cameraPosition-vistaPoint;
      vec2 atGlass=vistaPoint.xy+ray.xy*((-4.0-vistaPoint.z)/ray.z);
      if(abs(atGlass.x)>3.53||atGlass.y<0.55||atGlass.y>3.16)discard;`);
  };
  return mesh;
}

export function buildHomeScene(scene,city,style){
  const root=new T.Group(),p=palettes[style]??palettes.indigo;
  root.name="home-interior";
  floor(root);
  const walls=[];
  for(let i=0;i<4;i++){
    const wall=new T.Group(),b=batch(wall),width=i%2?8:10;
    if(i===0)windowWall(b,p);
    else if(i===2)doorWall(b,p);
    else sideWall(b,p,i===1);
    b.box(walnut,0,3.51,.041,width,.186,.284);
    b.box(p.wood,0,3.419,.041,width,.058,.335);
    b.box(oak,0,3.381,.082,width,.025,.129);
    b.box(p.wood,-width/2+.074,1.726,.064,.163,3.453,.143);
    b.finish();
    wall.position.set(...[[0,0,-4],[-5,0,0],[0,0,4],[5,0,0]][i]);
    wall.rotation.y=i*PI/2;
    walls.push(wall);root.add(wall);
  }
  const vista=landscape(root,city),ceiling=batch(root);
  ceiling.box(cream,0,3.628,0,10,.064,8);
  for(const x of [-3.5,0,3.5])ceiling.box(p.wood,x,3.542,0,.14,.112,8);
  const roof=ceiling.finish();
  const sky=new T.HemisphereLight(0xfff8ed,0xf0c8a9,1.77);
  const sun=new T.DirectionalLight(0xffebcc,2.02);
  sun.position.set(-4.3,5.7,-6);
  const fill=new T.DirectionalLight(0xdbeaff,1.02);
  fill.position.set(3.1,3.45,5);
  root.add(sky,sun,fill);scene.add(root);
  return {
    update(camera){
      const {x,y,z}=camera.position;
      walls[0].visible=z>-3.81;
      walls[1].visible=x>-4.81;
      walls[2].visible=z<3.81;
      walls[3].visible=x<4.81;
      roof.visible=y<3.43;
      vista.visible=walls[0].visible&&!camera.isOrthographicCamera;
    },
    dispose(){
      root.removeFromParent();
      root.traverse(o=>{
        o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();
      });
    }
  };
}
