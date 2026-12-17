// Shop pieces are built once per model library. Piping, seams, hardware and
// the fabric share a single vertex-coloured draw for each selected accessory.
const sides=[-1,1],TAU=Math.PI*2;
export function makeTravelWardrobe(T,combine){
  const cache=new Map();
  const memo=(id,builder)=>{
    if(!cache.has(id))cache.set(id,builder());
    return cache.get(id);
  };
  function pattern(build){
    const parts=[];
    function add(g,tone){
      const p=g.attributes.position,colors=[],c=new T.Color();
      for(let i=0;i<p.count;i++){
        c.set(typeof tone==="function"?tone(i,p.getX(i),p.getY(i),p.getZ(i)):tone);
        colors.push(c.r,c.g,c.b);
      }
      g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      parts.push(g);
      return g;
    }
    const seam=(path,width,color,steps=14)=>{
      const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
      return add(new T.TubeGeometry(curve,steps,width,6,false),color);
    };
    const button=(x,y,z,rx,ry,rz,color)=>add(new T.SphereGeometry(1,10,7)
      .scale(rx,ry,rz).translate(x,y,z),color);
    // Stacked elliptical sections with a variable superellipse exponent for
    // square bags, rounded shoe toes and gently arched collars.
    function panel(rows,tone,power=1,shape=null,N=24){
      const p=[],indices=[],colors=[],c=new T.Color();
      const bend=a=>Math.sign(a)*Math.abs(a)**power;
      for(const [j,[y,w,d,z=0]] of rows.entries()){
        for(let i=0;i<N;i++){
          const angle=i/N*TAU,x=bend(Math.sin(angle))*w,depth=bend(Math.cos(angle))*d;
          const k=p.length/3,a=j*N+(i+1)%N;
          p.push(...(shape?shape(x,y,depth+z,angle,j):[x,y,depth+z]));
          c.set(typeof tone==="function"?tone(j,angle,y):tone);
          colors.push(c.r,c.g,c.b);
          if(j)indices.push(k-N,a-N,k,k,a-N,a);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(p,3));
      g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      g.setIndex(indices);g.computeVertexNormals();parts.push(g);
    }
    build({panel,seam,button,add});
    return combine(T,parts);
  }
  const cream=0xfff1ce,night=0x203448,gold=0xf7bd57,coral=0xf36a55;
  function hat(type){
    return memo(type,()=>pattern(({panel,button,seam,add})=>{
      if(type==="bucket"){
        const straw=0xe8c697;
        panel([[.09,.471,.493],[.104,.482,.50],[.116,.476,.495],[.16,.412,.424],
          [.189,.36,.382],[.2,.357,.38],[.244,.344,.37],[.25,.34,.36],[.325,.32,.323],
          [.375,.309,.307],[.39,.285,.284],[.401,.25,.262],[.414,0,0]],
          j=>j===1||j===10?0xb58b67:j===5||j===6?night:straw,1,
          (x,y,z,a,j)=>[x,y+(j<5?.015*Math.sin(a*4+.37)+.023*Math.max(0,Math.cos(a)):0),z],40);
        button(.099,.223,.361,.022,.021,.007,gold);
      }else{
        const cloth=0x205a8b;
        panel([[.104,.367,.388],[.120,.371,.394],[.151,.369,.393],[.215,.354,.386],
          [.289,.324,.348],[.349,.275,.296],[.391,.198,.209],[.418,.10,.114],[.425,0,0]],
          j=>j===0?night:cloth,1,(x,y,z,a,j)=>[x,y+(j<3?.014*Math.cos(a):0),z],36);
        // Crescent visor, curved in both directions and rolled at its lip.
        const edge=new T.Shape();
        edge.moveTo(-.329,.156);edge.bezierCurveTo(-.34,.51,-.253,.614,0,.63);
        edge.bezierCurveTo(.253,.614,.34,.51,.329,.156);
        edge.bezierCurveTo(.235,.24,-.235,.24,-.329,.156);
        const g=new T.ShapeGeometry(edge,16),p=g.attributes.position;
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),z=p.getY(i);
          p.setXYZ(i,x,.182-.38*x*x-.129*(z-.21),z);
        }
        g.computeVertexNormals();add(g,cloth);
        for(const s of sides){
          seam([[0,.128,.63],[s*.171,.124,.608],[s*.287,.114,.515],[s*.325,.113,.393],[s*.33,.138,.18]],.008,cream);
          seam([[0,.426,0],[s*.109,.397,.17],[s*.18,.32,.267],[s*.212,.236,.307],[s*.22,.145,.313]],.0035,0x406f98);
        }
        button(0,.427,0,.025,.017,.027,coral);
        // Wayfinding chevron embroidered on the forehead.
        seam([[-.061,.211,.387],[0,.273,.364],[.062,.21,.387]],.012,cream);
        button(.048,.271,.365,.014,.014,.007,gold);
      }
    }));
  }
  function bag(type){
    return memo(type,()=>pattern(({panel,seam,button})=>{
      const pack=type==="daypack";
      const leather=0x9a5432,strap=0x69352c,teal=0x23776f;
      if(pack){
        for(const s of sides){
          seam([[s*.128,.254,-.27],[s*.159,.421,-.159],[s*.184,.47,.002],
            [s*.191,.398,.159],[s*.181,.245,.202],[s*.233,.095,.156],[s*.236,.017,-.069],[s*.144,-.03,-.265]],.022,night,22);
        }
        seam([[-.075,.33,-.281],[-.076,.412,-.273],[0,.43,-.27],[.076,.412,-.273],[.075,.33,-.281]],.017,night);
        panel([[-.143,0,0,-.315],[-.14,.15,.08,-.315],[-.128,.197,.108,-.315],
          [-.09,.209,.115,-.315],[-.042,.213,.119,-.315],[-.033,.215,.12,-.315],
          [.199,.209,.115,-.315],[.285,.193,.106,-.315],[.337,.161,.091,-.31],
          [.361,.128,.079,-.31],[.37,.089,.056,-.31],[.375,0,0,-.31]],
          j=>j<5?leather:j===8?0x3a9484:teal,.58);
        panel([[-.067,.01,.01,-.435],[-.06,.146,.047,-.434],[-.041,.161,.054,-.434],
          [.081,.161,.057,-.432],[.102,.156,.052,-.433],[.105,.12,.04,-.43],[.107,0,0,-.43]],
          j=>j>=4?night:0x61aca3,.42);
        seam([[-.156,.067,-.477],[0,.063,-.49],[.156,.067,-.477]],.006,cream);
        seam([[-.205,.186,-.37],[-.18,.261,-.399],[0,.282,-.428],[.18,.261,-.399],[.205,.186,-.37]],.007,night);
        button(-.086,.041,-.497,.012,.027,.006,gold);
        button(0,.193,-.438,.045,.034,.01,cream);
        button(0,.197,-.445,.022,.016,.009,night);
      }else{
        seam([[-.24,-.014,-.262],[-.266,.052,-.038],[-.221,.156,.226],[.006,.291,.291],
          [.179,.431,.172],[.193,.482,-.016],[.154,.399,-.167],[.117,.334,-.245],[.082,.122,-.27]],.021,strap,28);
        panel([[-.172,0,0],[-.166,.211,.069],[-.147,.241,.081],[-.072,.248,.085],
          [.044,.247,.092],[.047,.254,.098],[.126,.256,.093],[.153,.23,.079],[.157,0,0]],
          j=>j<=1?strap:j===5?0xffcd76:j>=6?leather:0xd29156,.39,
          (x,y,z)=>[x-.076,y+x*.204,z-.307]);
        for(const s of sides){
          const x=s*.153;
          seam([[x-.076,.123+x*.204,-.402],[x-.076,.03+x*.204,-.412],[x-.076,-.071+x*.204,-.401]],.018,strap);
          button(x-.076,.02+x*.204,-.428,.026,.018,.007,gold);
        }
      }
    }));
  }
  function shoe(type,color){
    return memo(type+color,()=>pattern(({panel,seam,button})=>{
      const boot=type==="boot",runner=type==="trainer";
      const upper=color|| (boot?0x925231:runner?0x356cb2:cream);
      const trim=boot?0x412c2c:0xeceeee;
      const outsole=boot?0x312f32:0x2c3a56;
      const side=boot?0x55392d:runner?0xffbb45:0xafb9c4;
      panel([[-.127,0,0,.042],[-.127,.123,.199,.045],[-.116,.139,.219,.042],
        [-.097,.141,.221,.042],[-.087,.14,.218,.042],[-.072,.141,.221,.042],
        [-.067,.136,.216,.042],[-.05,.133,.209,.041],[-.024,.124,.19,.034],
        [.004,.122,.157,.019],[.03,.119,.129,.008],[.046,.114,.119,.006],
        [.064,.116,.12,0],[boot?.144:.075,.117,.12,0],[boot?.153:.083,.124,.121,0],
        [boot?.18:.097,.123,.119,0],[boot?.187:.101,.099,.098,0],[boot?.171:.082,0,0,0]],
        j=>j<3?outsole:j===3?side:j<6||j>=14?trim:upper,.76,
        (x,y,z,a,j)=>[x,y+(j>4&&j<10?-.025*Math.max(0,Math.cos(a)):0),z]);
      for(const s of sides){
        if(runner){
          seam([[s*.122,-.038,.13],[s*.132,-.028,.057],[s*.115,.036,-.033],[s*.1,.067,-.07]],.016,side);
          seam([[s*.125,-.046,.068],[s*.12,-.006,-.024],[s*.093,.029,-.083]],.01,cream);
        }
        if(boot)for(let i=0;i<4;i++)button(s*.067,.033+i*.032,.112,.012,.012,.01,gold);
      }
      const lace=boot?0xddae70:cream;
      for(let i=0;i<(boot?5:3);i++){
        const y=i*.03,z=[.178,.139,.121,.116,.116][i];
        seam([[-.063,y-.011,z-.009],[0,y-.008,z+.004],[.063,y-.005,z-.009]],.008,lace,5);
      }
      button(0,boot?.162:.08,-.12,.026,.043,.012,side);
    }));
  }
  function bodice(type,fitted){
    return memo(type+fitted,()=>pattern(({panel,seam,button})=>{
      const curve=fitted?.028:0;
      if(type==="sailor"){
        // Folded double braid descending from the back yoke to the scarf knot.
        for(const s of sides){
          seam([[s*.024,.469,-.122],[s*.186,.45,-.06],[s*.16,.429,.114],
            [s*.109,.362,.183+curve],[s*.024,.29,.211+curve]],.042,night);
          seam([[s*.013,.476,-.158],[s*.209,.465,-.077],[s*.194,.438,.12],
            [s*.133,.363,.212+curve],[s*.038,.288,.246+curve]],.006,cream);
          seam([[0,.29,.235+curve],[s*.021,.218,.218+curve],[s*.052,.145,.215]],.021,coral);
        }
        button(0,.286,.253+curve,.038,.038,.029,coral);
      }else if(type==="baseball"){
        for(const s of sides){
          seam([[s*.014,.488,-.129],[s*.148,.463,-.016],[s*.139,.433,.123],
            [s*.063,.369,.195+curve],[s*.014,.314,.214+curve],[s*.014,.11,.205],[s*.014,-.128,.223]],.008,night);
        }
        for(let i=0;i<4;i++)button(.003,.289-.115*i,[.221+curve,.213+.64*curve,.211,.22][i],.013,.013,.008,cream);
        seam([[.064,.245,.202+curve],[.103,.296,.21+curve],[.147,.256,.18+curve]],.014,night);
        seam([[.072,.223,.209+curve],[.104,.269,.215+curve],[.129,.243,.195+curve]],.008,cream);
      }else if(type==="anorak"){
        panel([[.40,.192,.165],[.44,.201,.159],[.492,.171,.145],[.52,.156,.132],[.525,.143,.121],[.485,.139,.112]],
          j=>j===3||j===4?coral:night,1,(x,y,z,a)=>[x,y-.033*Math.max(0,Math.cos(a)),z]);
        seam([[0,.479,.143],[0,.418,.175],[0,.33,.217+curve],[0,.2,.211+curve]],.013,night);
        button(0,.383,.212+curve,.016,.031,.01,gold);
        seam([[-.168,.046,.16],[0,.049,.218],[.168,.046,.16]],.012,night);
        button(.121,.026,.192,.013,.024,.008,coral);
      }
    }));
  }
  function trim(type,fitted){
    return memo(type+fitted,()=>pattern(({seam,button})=>{
      const bomber=type==="bomber",curve=fitted?.033:0;
      for(const s of sides){
        if(bomber){
          seam([[s*.061,.49,.093],[s*.133,.411,.217],[s*.148,.319,.238+curve],
            [s*.147,.251,.231+curve],[s*.141,.119,.217],[s*.143,.014,.226],[s*.14,-.114,.231]],.007,cream);
          seam([[s*.187,.01,.204],[s*.225,.103,.154]],.011,night);
        }else{
          seam([[s*.154,.101,.186],[s*.168,.049,.19],[s*.195,-.004,.174],[s*.237,.005,.139],[s*.243,.065,.124]],.009,cream);
          if(s>0)for(let i=0;i<3;i++)button(.13,.218-i*.127,[.222+curve,.205,.227][i],.018,.018,.012,cream);
        }
      }
      if(bomber)button(.148,.273,.257+curve,.016,.028,.011,gold);
    }));
  }
  return {hat,bag,shoe,bodice,trim};
}
