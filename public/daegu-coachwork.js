// Measured in the local vehicle frame (metres). Keep the suspension,
// occupant anchors and collision footprint independent of the coachwork.
// Each station is [longitudinal position, roof crown, glass half-width].
// Zero-height end stations pick up the door sill exactly.
export const coachProfiles={
  evy:{
    base:.862,drop:.306,kick:.163,flare:.044,sweep:.252,arch:.044,glassRoof:true,
    seams:[.89,-.38,-1.43],posts:[6,3],pillar:2,mirror:.78,
    path:[[-2.118,0,.862],[-1.902,1.299,.77],[-1.639,1.411,.731],[-1.422,1.494,.706],
      [-1.078,1.591,.69],[-.774,1.65,.684],[-.38,1.68,.692],[-.058,1.67,.701],
      [.204,1.62,.71],[.427,1.542,.731],[.792,1.329,.784],[1.054,1.153,.828],[1.254,0,.862]]
  },
  peak:{
    base:.877,drop:.192,kick:.099,flare:.088,sweep:.227,arch:.044,spoiler:.2,
    seams:[.855,-.366,-1.42],posts:[7,4],pillar:3,mirror:.718,
    path:[[-2.143,0,.877],[-2.026,1.321,.811],[-1.775,1.516,.771],[-1.596,1.626,.746],
      [-1.372,1.699,.727],[-1.12,1.733,.718],[-.772,1.749,.717],[-.366,1.757,.719],
      [.057,1.737,.728],[.271,1.696,.738],[.418,1.629,.752],[.693,1.441,.788],
      [.964,1.213,.841],[1.129,0,.877]]
  },
  wagon:{
    base:.828,drop:.104,kick:.075,flare:.025,sweep:.154,arch:.052,spoiler:.171,
    seams:[.849,-.342,-1.382],posts:[6,4],pillar:2,mirror:.681,
    path:[[-2.104,0,.828],[-2.019,1.279,.786],[-1.878,1.488,.755],[-1.798,1.542,.733],
      [-1.354,1.569,.726],[-.841,1.58,.725],[-.342,1.58,.727],[.122,1.56,.734],
      [.345,1.494,.744],[.531,1.378,.757],[.823,1.157,.792],[1.096,0,.828]]
  },
  retro:{
    base:.771,drop:.126,kick:.062,flare:.059,sweep:.194,arch:.033,
    seams:[.629,-.823],posts:[],pillar:2,mirror:.512,
    path:[[-1.549,0,.771],[-1.321,1.153,.701],[-1.094,1.345,.665],[-.925,1.425,.641],
      [-.655,1.475,.634],[-.357,1.48,.64],[-.053,1.463,.648],[.161,1.399,.656],
      [.404,1.225,.696],[.765,0,.771]]
  },
  bmw:{
    base:.803,drop:.137,kick:.085,flare:.055,sweep:.184,arch:.04,
    seams:[.788,-.35,-1.32],posts:[5],pillar:2,mirror:.648,
    path:[[-1.78,0,.803],[-1.585,1.126,.741],[-1.306,1.313,.704],[-1.05,1.422,.687],
      [-.78,1.477,.678],[-.35,1.494,.68],[.057,1.465,.684],[.29,1.402,.693],
      [.534,1.254,.724],[.8,1.074,.771],[1.08,0,.803]]
  },
  g80:{
    base:.85,drop:.198,kick:.121,flare:.042,sweep:.223,arch:.036,glassRoof:true,
    seams:[.853,-.399,-1.517],posts:[6,3],pillar:2,mirror:.692,
    path:[[-2.04,0,.85],[-1.857,1.113,.784],[-1.56,1.27,.748],[-1.322,1.383,.719],
      [-1.17,1.445,.712],[-.83,1.511,.702],[-.399,1.534,.698],[.044,1.518,.71],
      [.31,1.45,.735],[.617,1.258,.769],[.934,1.02,.823],[1.13,0,.85]]
  },
  sedan:{
    base:.785,drop:.176,kick:.079,flare:.037,sweep:.219,arch:.039,
    seams:[.712,-.315,-1.12],posts:[5],pillar:2,mirror:.593,
    path:[[-1.643,0,.785],[-1.458,1.143,.735],[-1.19,1.326,.693],[-.975,1.442,.676],
      [-.701,1.514,.668],[-.315,1.537,.675],[.041,1.517,.68],[.298,1.447,.692],
      [.526,1.312,.72],[.776,1.123,.754],[1.054,0,.785]]
  },
  suv:{
    base:.758,drop:.086,kick:.043,flare:.029,sweep:.118,arch:.072,spoiler:.098,
    seams:[.687,-.267,-.98],posts:[5,3],pillar:2,mirror:.579,
    path:[[-1.53,0,.758],[-1.493,1.454,.739],[-1.415,1.654,.722],[-1.295,1.729,.71],
      [-.857,1.745,.708],[-.267,1.748,.709],[.336,1.734,.712],[.532,1.664,.72],
      [.781,1.388,.739],[1.035,0,.758]]
  },
  coupe:{
    base:.799,drop:.265,kick:.115,flare:.094,sweep:.282,arch:.031,
    seams:[.734,-.916],posts:[4],pillar:2,mirror:.522,
    path:[[-1.936,0,.799],[-1.642,1.062,.742],[-1.324,1.26,.697],[-1.013,1.403,.669],
      [-.758,1.477,.654],[-.451,1.514,.648],[-.145,1.504,.658],[.073,1.464,.669],
      [.229,1.396,.691],[.481,1.214,.739],[.948,0,.799]]
  },
  mini:{
    base:.788,drop:.117,kick:.029,flare:.039,sweep:.192,arch:.063,spoiler:.088,
    seams:[.791,-.302,-1.129],posts:[5,3],pillar:2,mirror:.653,
    path:[[-1.758,0,.788],[-1.676,1.336,.742],[-1.561,1.497,.719],[-1.414,1.558,.697],
      [-.83,1.598,.695],[-.302,1.61,.694],[.323,1.598,.702],[.618,1.547,.711],
      [.763,1.427,.725],[1.05,0,.788]]
  }
};

const black=0x090f16,ink=0x18232d,slate=0x414e5c,silver=0xb7c5cf,white=0xffffff;
const sides=[-1,1];

// Horizontal spans are fractions of the local bumper width. Use the
// underlying fender curvature for optics, intakes and turn signals alike.
export function signature(k,v,front,{dark,glow,amber,ridge,strip,frame}){
  const {line,L,lip}=v;
  const y=line==="evy",peak=line==="peak",estate=line==="wagon",classic=line==="retro";
  const {mini,coupe}=v,utility=line==="suv",saloon=line==="sedan";
  const bright=(shape,d=.027)=>dark(shape,d,silver);
  const vent=(shape,d=.019)=>dark(shape,d,black);
  const slat=(a,b,h,n,gap)=>{for(let i=0;i<n;i++)dark(ridge(a,b,h+i*gap,.012),.03,slate);};
  const ring=(a,b,h,r)=>{
    const oval=(u,w)=>Array.from({length:13},(_,i)=>{
      const t=(i/12-.5)*Math.PI,x=u*Math.cos(t);
      return [a-x,a+x,h+w*Math.sin(t)];
    });
    vent(oval(b,r),.022);
    glow(oval(b*.87,r*.87),.031);
    vent(oval(b*.69,r*.69),.042);
    if(!coupe){
      if(classic||utility)glow(oval(b*.426,r*.426),.051);
      else glow(ridge(a-b*.53,a+b*.53,h-.012,.024),.052);
    }
  };

  // Continue the optics around the fender so the light remains visible
  // in profile. The first row uses the same end section as the fascia.
  const wrap=(kit,color,start,end,depth,rows)=>{
    const shape=strip(rows.map(([dz,h,width])=>{
      const f=frame((front?1:-1)*(L-dz));
      const edge=y=>dz?f.side(y,depth):f.face(start,y,end);
      return [edge(h),edge(h+width)];
    }));
    for(const s of sides)kit.add(shape,color,0,0,0,s);
  };
  wrap(k.detail,ink,.969,.021,.013,[[0,lip,.109],[.031,lip,.112],[.079,lip,.112]]);
  if(line==="bmw"||line==="g80"){
    const luxury=line==="g80";
    vent([[0,.904,lip],[0,.864,lip+.043],[0,.674,lip+.081]]);
    if(front){
      vent([[.574,.85,.236],[.68,.91,.382],[.767,.896,.486]]);
      slat(.749,.842,.295,3,.034);
      if(luxury){
        bright([[0,.048,.259],[0,.492,.544],[0,.55,.818],[0,.402,.858],[0,.02,.83]]);
        vent([[0,.043,.29],[0,.471,.56],[0,.521,.802],[0,.395,.831],[0,.018,.804]],.035);
        for(let row=0;row<8;row++){
          const h=.352+row*.055;
          for(let x=row%2?.041:0;x<Math.min(.448,(h-.278)*1.46);x+=.082)
            dark([[x,x+.004,h-.026],[x-.038,x+.04,h],[x,x+.004,h+.026]],.041,slate);
        }
      }else{
        bright([[.097,.302,.494],[.033,.376,.534],[.008,.425,.72],[.056,.398,.778],[.152,.312,.787]]);
        vent([[.106,.291,.518],[.057,.353,.555],[.029,.402,.714],[.072,.378,.753],[.16,.309,.766]],.034);
        for(let i=0;i<6;i++){
          const x=.073+i*.053;
          dark([[x+.018,x+.033,.547],[x,x+.015,.745]],.042,slate);
        }
        vent([[0,.47,.205],[0,.555,.368],[0,.44,.395]]);
        slat(0,.47,.232,4,.035);
      }
    }else{
      vent(ridge(.52,.873,.216,.081));
      bright(ridge(.529,.846,.218,.013),.034);
      glow(ridge(.681,.879,.394,.018));
    }
    if(luxury){
      for(const h of [.662,.757]){
        const x=front?.567:.347;
        vent(ridge(x,.963,h-.016,.071,.024));
        glow(ridge(x+.008,.955,h,.037,.024),.042);
        wrap(front?k.front:k.rear,white,.955,.042,.017,[[0,h+.024,.037],[.14,h+.046,.034],[.39,h+.06,.02]]);
      }
      amber(ridge(.777,.929,.633,.013));
    }else if(front){
      vent([[.505,.838,.566],[.418,.952,.687],[.48,.928,.731,.059]]);
      for(const x of [.498,.702]){
        glow(ridge(x,x+.132,.617,.031,.021));
        glow(ridge(x+.114,x+.14,.637,.069));
      }
      amber(ridge(.861,.915,.661,.024));
    }else{
      vent([[.417,.908,.605],[.367,.955,.784],[.445,.934,.806]]);
      glow(ridge(.405,.884,.642,.04,.04));
      glow(ridge(.849,.92,.681,.092));
    }
    return front?(luxury?.487:.417):.523;
  }
  if((y||peak||estate||saloon)&&front){
    const h=y?.769:peak?.848:estate?.732:.673;
    const rise=y?.059:peak?.102:.064;
    const w=y?.026:peak?.053:.048;
    wrap(k.detail,black,.92,.022,.01,[[0,h-w,2*w],[.022,h-w*.82,w*1.81],[.11,h+rise*.54-w*.54,w*1.22],[peak?.18:.244,h+rise,.003]]);
    if(!peak)wrap(k.front,white,.92,.036,.015,[[0,h-.008,.017],[.024,h-.005,.02],[.11,h+rise*.55,.014],[.196,h+rise*.89,.002]]);
  }
  if(!front&&(y||peak||coupe||saloon)){
    const h=y?.996:peak?.961:coupe?.759:.79;
    wrap(k.detail,black,.927,.022,.012,[[0,h-.041,.097],[.08,h-.037,.091],[.232,h+.012,.053],[.317,h+.059,.002]]);
    wrap(k.rear,white,.943,.036,.016,[[0,h,.039],[.072,h+.005,.034],[.264,h+.049,.005]]);
  }
  if(front){
    dark([[0,.99,lip],[0,1,lip+.049],[0,.754,lip+.079]],.017);
    if(y){
      // Slim upper DRL, separate recessed driving lamps and a solid nose.
      vent([[0,.54,.689],[0,.903,.701,.045],[0,.981,.72,.064],[0,.612,.733,.012]],.021);
      glow([[0,.574,.704],[0,.581,.724]],.032);
      glow([[.568,.868,.702,.038],[.584,.96,.719,.054],[.68,.918,.743,.024]],.035);
      vent([[.728,.909,.469,.015],[.6,.931,.514,.029],[.559,.949,.566,.019]],.024);
      dark([[.766,.851,.49],[.685,.902,.549]],.031,slate);
      glow(ridge(.744,.829,.516,.023,.008),.04);
      amber(ridge(.633,.9,.553,.017,.012));
      vent([[0,.713,.247],[0,.646,.307],[0,.546,.401]],.019);
      slat(0,.559,.27,4,.031);
      dark([[.655,.924,.281,.053],[.667,.929,.291,.074],[.916,.949,.36,.157]],.014);
      for(const s of sides){
        const slot=[[.985,.976],[.847,.966],[.928,.911]].map(([z,h])=>frame(z).side(h,.012));
        k.detail.add(strip([[slot[0],slot[1]],[slot[2],slot[2]]]),ink,0,0,0,s);
      }
      return .464;
    }
    if(peak){
      vent([[0,.469,.417],[0,.464,.697],[0,.436,.722]]);
      slat(0,.459,.454,3,.089);
      for(const a of [.095,.19,.285,.38])dark(ridge(a,a+.011,.42,.275),.024,slate);
      vent([[.541,.927,.42,.008],[.518,.962,.471],[.5,.963,.666],[.543,.903,.702]],.023);
      dark(ridge(.524,.95,.483,.032,.008),.03,slate);
      bright(ridge(.519,.939,.596,.017,.004),.035);
      glow(ridge(.552,.923,.61,.017,.005),.037);
      vent([[0,.992,.241],[0,.947,.298],[0,.664,.333],[0,.52,.383]]);
      dark(ridge(.55,.944,.354,.026,.024),.027,slate);
      // Swept, chamfered housings with four separated light modules.
      vent([[.516,.795,.75,.017],[.454,.913,.778,.016],[.536,.945,.86,.024],
        [.62,.908,.898,.015],[.724,.877,.918,.006]],.022);
      dark([[.533,.811,.766,.013],[.488,.893,.793,.018],[.569,.916,.858,.013],[.686,.87,.9]],.029,slate);
      for(const [a,h] of [[.549,.792],[.73,.798],[.634,.852],[.782,.862]]){
        vent(ridge(a-.023,a+.116,h-.011,.047,.005),.036);
        glow(ridge(a,a+.089,h,.022,.006),.046);
      }
      amber(ridge(.539,.832,.76,.013,.012),.048);
      return .389;
    }
    if(estate){
      bright([[0,.361,.532],[0,.424,.801],[0,.393,.837]],.019);
      vent([[0,.343,.554],[0,.401,.799],[0,.37,.818]],.027);
      for(let i=0;i<8;i++)dark([[.044*i,.044*i+.011,.557],[.051*i,.051*i+.011,.812]],.035,slate);
      vent([[.42,.84,.633,.018],[.422,.971,.718,.008],[.445,.967,.809,.011]],.022);
      glow(ridge(.423,.951,.718,.033,.021));
      glow([[.631,.685,.66],[.659,.703,.803]]);
      amber(ridge(.723,.928,.68,.019,.011));
      vent([[0,.878,.245],[0,.96,.352],[0,.911,.449],[0,.67,.432],[0,.58,.358]]);
      slat(0,.57,.277,3,.032);
      bright(ridge(.722,.907,.329,.014,.014));
      return .473;
    }
    if(saloon){
      vent([[0,.829,.216],[0,.687,.271],[0,.576,.506],[0,.473,.603]]);
      for(let i=0;i<5;i++)dark(ridge(0,.607-i*.026,.313+i*.058,.012),.032,slate);
      bright([[0,.484,.595],[0,.516,.621]]);
      vent([[.478,.922,.594,.023],[.392,.971,.675,.018],[.467,.92,.713,.009]],.023);
      glow(ridge(.453,.953,.672,.02,.015));
      glow([[.543,.861,.585,.036],[.484,.916,.616,.023]]);
      amber(ridge(.6,.92,.632,.019,.008));
      vent([[.677,.831,.273],[.777,.942,.354],[.891,.946,.552]]);
      return .417;
    }
    if(utility){
      vent([[0,.923,.647],[0,.954,.886],[0,.878,.939]]);
      for(const a of [.051,.221,.391]){
        dark(ridge(a,a+.091,.676,.229),.026,slate);
        vent(ridge(a+.014,a+.077,.693,.197),.035);
      }
      ring(.724,.176,.791,.127);
      dark([[0,.933,.242],[0,1,.333],[0,1,.555],[0,.788,.606]],.017);
      bright([[0,.547,.254],[0,.621,.366],[0,.526,.389]]);
      vent(ridge(0,.53,.405,.148),.026);
      glow(ridge(.699,.852,.413,.046));
      amber(ridge(.617,.831,.59,.034));
      return .473;
    }
    if(coupe){
      ring(.728,.185,.612,.119);
      for(const a of [.636,.778])for(const h of [.571,.644])glow(ridge(a,a+.059,h,.014),.056);
      vent([[0,.948,.188],[0,.975,.302],[0,.841,.394],[0,.514,.361]]);
      for(let i=0;i<5;i++)dark(ridge(.512+i*.089,.54+i*.089,.211,.156),.029,slate);
      glow(ridge(.504,.899,.351,.019,.012));
      amber(ridge(.526,.882,.323,.018,.009));
      return .307;
    }
    ring(classic?.704:.733,classic?.171:.196,classic?.654:.684,classic?.138:.15);
    if(classic){
      bright([[0,.456,.444],[0,.497,.672],[0,.425,.698]],.019);
      vent([[0,.433,.464],[0,.469,.658],[0,.42,.677]],.025);
      for(let i=0;i<5;i++)bright(ridge(0,.428,.492+i*.038,.009),.033);
      bright(ridge(0,.959,.348,.059),.036);
      const scoop=[[.967,.005],[1.278,.037],[1.561,.062],[1.632,.057]].map(([z,lift])=>
        [-1,-.83,0,.83,1].map(t=>{
          const [x,h,d]=frame(z).deck(t*.318);
          return [x,h+lift*(1-t**6),d];
        }));
      k.paint.add(strip(scoop),white);
      k.detail.add(strip([scoop.at(-1),scoop.at(-1).map(([x,h,d])=>[x,h-.045*(1-(x/.254)**4),d])]),ink);
      for(const s of sides){
        const knots=Array.from({length:22},(_,i)=>{
          const z=(i/21-.5)*(L*2-.26),[x,h,d]=frame(z).side(.817,.005);
          return [x*s,h,d];
        });
        k.tube(silver,.009,knots,21);
      }
    }else{
      bright([[0,.424,.295],[0,.591,.432],[0,.482,.612]],.021);
      vent([[0,.412,.322],[0,.562,.435],[0,.46,.587]],.028);
      slat(0,.469,.405,4,.047);
      vent([[.58,.919,.288],[.726,.936,.479]]);
      for(const s of sides)k.detail.add(strip(Array.from({length:18},(_,i)=>{
        const f=frame(v.front+.01+(L-v.front-.01)*i/17);
        return [.176,.315].map(u=>{const [x,h,z]=f.deck(u);return [x,h+.006,z];});
      })),0xfff5df,0,0,0,s);
    }
    amber(ridge(.664,.831,.464,.028));
    return classic?.285:.41;
  }

  dark([[0,.967,lip],[0,1,lip+.111],[0,.973,lip+.174],[0,.659,lip+.207]],.019);
  glow(ridge(.721,.901,lip+.23,.022,.012));
  if(y||peak){
    const h=y?.996:.961;
    vent([[0,.727,h-.065],[0,.969,h-.034],[0,1,h+.055],[0,.812,h+.081]],.021);
    glow(ridge(0,.792,h,y?.046:.026));
    glow([[.755,.913,h-.014],[.746,.976,h+.035],[.769,.96,h+.049]]);
    amber(ridge(.635,.947,h-.044,.021,.01));
    if(y){
      dark([[0,.898,.297],[0,.763,.552],[0,.676,.589]],.021);
      vent([[0,.688,.255],[0,.611,.344],[0,.515,.372]],.032);
      dark(ridge(0,.968,1.111,.028,-.016),.015);
    }else{
      for(const s of sides)for(const x of [.562,.714]){
        const d=-L+.068+(x-.55)*.204;
        k.soft(silver,s*x,.31,d,.145,.105,.112,0,-s*.34);
        k.soft(black,s*x,.313,d-.054,.12,.081,.043,0,-s*.34);
      }
    }
    return y?.474:.609;
  }
  if(estate||mini||utility){
    const a=utility?.711:.694,h=mini?.552:utility?.6:.734;
    vent([[a+.057,.89,h],[a,.981,h+.057],[a,.978,h+.315],[a+.041,.92,h+.367]],.021);
    glow([[a+.066,.889,h+.028],[a+.035,.934,h+.069],[a+.035,.941,h+.301],[a+.075,.906,h+.339]]);
    vent(ridge(a+.071,.891,h+.091,.194),.044);
    for(const j of [0,1,2])glow(ridge(a+.069,.901,h+.121+j*.069,.019,mini?-.04:.003),.055);
    amber(ridge(a+.044,.929,h+.056,.022),.059);
    if(estate){
      glow([[.349,.836,.804],[.382,.873,.882]]);
      for(const s of sides){
        const coords=coachProfiles.wagon.path.slice(0,4).map(([z,y,w])=>[s*(w+.038),y?y-.063:1.065,z-.017]);
        k.detail.tube(ink,.051,coords,8);
        k.rear.tube(white,.033,coords.map(([x,h,d])=>[x,h,d-.031]),8);
      }
    }
    if(utility)bright([[0,.641,.226],[0,.522,.351]]);
    return estate?.624:.694;
  }
  const h=classic?.711:coupe?.759:.79;
  vent([[classic?.438:0,.858,h-.081],[classic?.401:0,.971,h+.032],[classic?.395:0,.914,h+.067]],.022);
  glow(ridge(classic?.448:0,.924,h+.017,classic?.038:.022,.005));
  glow(ridge(classic?.436:.53,.889,h-.048,.023,.01));
  amber(ridge(.582,.891,h-.021,.019));
  if(coupe){
    for(let i=0;i<7;i++){
      const z=v.rear-.035-i*.033;
      for(const s of sides)k.detail.add(strip([z,z-.019].map(d=>[0,.22,.48,.59].map(u=>{
        const [x,h,w]=frame(d).deck(u);return [x,h+.007,w];
      }))),black,0,0,0,s);
    }
  }
  if(classic)bright(ridge(0,.961,.349,.058),.028);
  for(const s of sides){
    k.soft(silver,s*.517,lip+.094,-L+.095,.191,.087,.119,0,-s*.18);
    k.soft(black,s*.517,lip+.094,-L+.039,.169,.069,.026,0,-s*.18);
  }
  return classic?.543:coupe?.419:.584;
}
