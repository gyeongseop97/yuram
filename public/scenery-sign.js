// Static 3-D signage, rendered once per board. Text stays in square pixels
// regardless of the aspect ratio of the receiving plane.
const sans='"Yuram Sign","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const serif='Batang,"Noto Serif CJK KR","Malgun Gothic",serif';

function identity(title,sub,style){
  const words=title+" "+sub;
  if(style!=="auto")return style;
  if(/[一-鿿]|대\s*릉\s*원|공방|한옥|한과|약과|떡집|찻집|꽃담/.test(title))return "timber";
  if(/편의점|24시|츄르/.test(title))return "mart";
  if(/COFFEE|커피|카페|다방|로스터리/.test(words))return "coffee";
  if(/BAR|와인|펍|주점|하이볼|맥주|막걸리|매실주/.test(words))return "bar";
  if(/HAIR/.test(sub))return "hair";
  if(/CLOTHING/.test(sub))return "clothes";
  if(/LIVING/.test(sub))return "home";
  if(/패러글라이딩/.test(title))return "wing";
  if(/PASTA|식당|분식|한식|국밥|국수|갈비|밥집|김밥|라면|비빔밥|정식|우동|가락국수|덮밥|돈가스|육개장/.test(words))return "kitchen";
  if(/CAKE|디저트|베이커리|과자점|빙수|빵집/.test(words))return "bakery";
  if(/낚시|낚싯|포항|영일대|해안|서핑|수영|해변|크루즈|해상|조개|바다|물놀이/.test(title)&&!/역|승차/.test(title))return "coast";
  if(/LAND|달마루|관람차|바이킹|범퍼카|비천궤도|천마낙하|불꽃|드라켄|회전목마|롤러코스터|댄싱컵|오락실/.test(words))return "show";
  if(/공원|안내|관람|출구|역|타는 곳|정류장|화장실|매표소|승강장|입구|←|→/.test(title))return "civic";
  return "studio";
}

function shine(g,h,stops){
  const grad=g.createLinearGradient(0,0,0,h);
  for(const [k,v] of stops)grad.addColorStop(k,v);
  return grad;
}

function board(g,w,h,bg,ink,kind){
  g.fillStyle=bg;g.fillRect(0,0,w,h);
  const timber=kind==="timber";
  if(timber){
    // Fine, deterministic grain is baked into the board, never into the glyphs.
    g.lineWidth=.006*h;
    for(let j=0;j<42;j++){
      const y=(j+.5)*h/42;
      g.beginPath();g.strokeStyle=j%3?"#ffcca818":"#20110833";
      for(let i=0;i<21;i++)g.lineTo(i*w/20,y+.013*h*Math.sin(i*.51+j*.17));
      g.stroke();
    }
  }
  g.fillStyle=shine(g,h,[[0,"#ffffff45"],[.06,"#ffffff19"],[.39,"#ffffff02"],[.9,"#120c141b"],[1,"#00000052"]]);
  g.fillRect(0,0,w,h);
  const m=Math.min(w,h);
  g.fillStyle="#ffffff50";g.fillRect(0,0,w,.024*m);
  g.fillStyle="#00000049";g.fillRect(0,h-.035*m,w,.035*m);
  g.save();g.scale(m,m);
  const W=w/m,H=h/m;
  if(timber||kind==="studio"||kind==="show"){
    g.strokeStyle=timber?"#d1a363":ink;g.globalAlpha=timber ? .89 : .65;
    g.lineWidth=timber ? .023 : .012;
    g.strokeRect(.062,.068,W-.124,H-.136);
    if(timber){
      g.lineWidth=.007;g.strokeRect(.098,.104,W-.196,H-.208);
      for(const x of [.102,W-.102])for(const y of [.106,H-.106]){
        g.fillStyle="#c79b5f";g.fillRect(x-.029,y-.029,.058,.058);
      }
    }
    if(kind==="show"){
      g.fillStyle="#ffdb89";g.globalAlpha=.88;
      const n=Math.max(3,Math.round(W/.24));
      for(let j=0;j<n;j++)for(const y of [.07,H-.07]){
        g.beginPath();g.arc(.129+j*(W-.258)/(n-1),y,.023,0,Math.PI*2);g.fill();
      }
    }
  }else if(kind==="mart"){
    g.fillStyle="#ffb644";g.fillRect(0,H-.123,W,.068);
    g.fillStyle="#f3ebcd";g.fillRect(0,H-.155,W,.027);
  }else if(kind==="civic"){
    g.fillStyle=ink;g.globalAlpha=.84;g.fillRect(.066,.139,.035,H-.278);
    g.globalAlpha=.32;g.fillRect(.135,.139,.012,H-.278);
  }else{
    g.globalAlpha=.50;g.fillStyle=ink;
    g.fillRect(.11,.074,W-.22,.009);g.fillRect(.11,H-.083,W-.22,.009);
  }
  g.restore();
}

function emblem(g,x,y,size,kind,ink){
  g.save();g.translate(x,y);g.scale(size,size);
  g.strokeStyle=g.fillStyle=ink;g.lineWidth=.068;g.lineCap="round";g.lineJoin="round";
  function stroke(...points){
    g.beginPath();for(const [u,v] of points)g.lineTo(u,v);g.stroke();
  }
  switch(kind){
    case "home":
      stroke([-.43,-.033],[0,-.408],[.43,-.033]);
      stroke([-.316,-.084],[-.316,.356],[.316,.356],[.316,-.084]);
      g.fillRect(-.087,.012,.174,.368);break;
    case "clothes":
      g.beginPath();g.arc(0,-.253,.118,-Math.PI,Math.PI*.5);g.stroke();
      stroke([0,-.135],[.446,.225],[-.446,.225],[0,-.135]);break;
    case "hair":
      for(const s of [-1,1]){
        g.beginPath();g.arc(s*.225,.284,.114,0,Math.PI*2);g.stroke();
        stroke([s*.158,.177],[-s*.338,-.398]);
      }
      break;
    case "wing":
      g.beginPath();g.moveTo(-.473,.051);g.quadraticCurveTo(0,-.663,.473,.051);
      g.quadraticCurveTo(0,-.198,-.473,.051);g.stroke();
      stroke([-.413,.049],[0,.344],[.413,.049]);break;
    case "kitchen":
      g.beginPath();g.arc(0,.021,.421,Math.PI,Math.PI*2);g.stroke();
      stroke([-.47,.039],[.47,.039]);stroke([-.35,.219],[.35,.219]);
      g.beginPath();g.arc(0,-.419,.074,0,Math.PI*2);g.fill();break;
    case "coffee":
      g.beginPath();g.moveTo(-.4,-.11);g.lineTo(.25,-.11);
      g.bezierCurveTo(.25,.43,-.4,.43,-.4,-.11);g.fill();
      g.beginPath();g.arc(.274,.01,.116,-Math.PI/2,Math.PI/2);g.stroke();
      stroke([-.395,.391],[.363,.391]);
      for(const u of [-.16,.013]){
        g.beginPath();g.moveTo(u,-.234);g.bezierCurveTo(u+.11,-.33,u-.1,-.36,u,-.457);g.stroke();
      }
      break;
    case "bakery":
      stroke([-.39,.32],[.39,.32],[.39,-.125],[.04,-.206],[-.39,-.056],[-.39,.32]);
      stroke([-.391,.103],[.391,.103]);
      g.beginPath();g.arc(.037,-.338,.105,0,Math.PI*2);g.fill();break;
    case "bar":
      stroke([-.329,-.39],[.329,-.39],[0,.126],[-.329,-.39]);
      stroke([-.207,-.204],[.207,-.204]);stroke([0,.115],[0,.401]);stroke([-.207,.4],[.207,.4]);break;
    case "coast":
      g.beginPath();g.arc(-.073,-.114,.243,Math.PI,Math.PI*2);g.fill();
      for(const y of [.087,.269]){
        g.beginPath();g.moveTo(-.467,y);
        g.bezierCurveTo(-.108,y-.229,.107,y+.23,.467,y);g.stroke();
      }
      break;
    default:
      g.beginPath();
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4,r=i%2 ? .142 : .437;
        g.lineTo(Math.sin(a)*r,Math.cos(a)*r);
      }
      g.fill();
  }
  g.restore();
}

// Measure at the final tracking and size. Canvas fillText's optional maxWidth
// would distort Hangul on short signs and stretch it on long station boards.
function lettering(g,text,x,y,maxW,maxH,tracking,ink,family,light){
  if(!text)return;
  g.save();g.textAlign="center";g.textBaseline="alphabetic";
  let size=maxH;
  const measure=()=>{
    g.font='700 '+size+'px '+family;
    if("letterSpacing" in g)g.letterSpacing=(size*tracking)+"px";
    return g.measureText(text);
  };
  let b=measure();
  const actualWidth=b=>Math.max(1,b.width,(b.actualBoundingBoxLeft+b.actualBoundingBoxRight)||0);
  size*=Math.min(1,maxW/actualWidth(b));
  b=measure();
  const asc=b.actualBoundingBoxAscent??size*.8,desc=b.actualBoundingBoxDescent??size*.2;
  x+=((b.actualBoundingBoxLeft-b.actualBoundingBoxRight)||0)*.5;
  y+=(asc-desc)*.5;
  g.fillStyle=light?"#18101867":"#ffffffe0";
  g.fillText(text,x,y+size*.038);
  g.fillStyle=ink;g.fillText(text,x,y);g.restore();
}

export function signCanvas(text,width,height,{background="#24484b",ink="#fff3d6",subtitle="",style="auto"}={}){
  const canvas=document.createElement("canvas");
  const ratio=width/height,density=Math.min(768/ratio,Math.max(126,Math.min(264,411/ratio)));
  const w=canvas.width=Math.round(density*ratio),h=canvas.height=Math.round(density);
  const g=canvas.getContext("2d");
  if(!g)return canvas;
  const title=String(text).trim(),sub=String(subtitle??"").trim();
  const kind=identity(title,sub,style),family=kind==="timber"?serif:sans;
  if(background)board(g,w,h,background,ink,kind);
  const bright=/^#[a-fA-F89]/.test(ink);
  if(ratio<1.4&&title.length>3&&!sub){
    // Narrow standing signs often have the same title as a wide fascia.
    const glyphs=Array.from(title.replace(/\s+/g,""));
    const columns=Math.max(2,Math.ceil(Math.sqrt(glyphs.length*ratio)));
    const rows=Math.ceil(glyphs.length/columns);
    for(let j=0;j<rows;j++)lettering(g,glyphs.slice(j*columns,(j+1)*columns).join(""),
      w*.5,h*(.14+.72*(j+.5)/rows),w*.79,h*.59/rows,.023,ink,family,bright);
    return canvas;
  }
  const icon=ratio>3.33&&["bar","coffee","coast","bakery","show","kitchen","wing","home","hair","clothes"].includes(kind);
  const margin=Math.min(w*.09,Math.max(h*.22,w*.036));
  const start=margin+(icon?h*.86:0),available=w-margin-start;
  const center=start+available/2;
  if(icon){
    emblem(g,margin+h*.323,h*.5,h*.64,kind,ink);
    g.save();g.fillStyle=ink;g.globalAlpha=.38;g.fillRect(margin+h*.735,h*.262,h*.009,h*.476);g.restore();
  }
  if(ratio>7.25&&sub){
    // Low shop fascias have less space for stacked text. Give each language
    // its own column, keeping the primary label dominant.
    const split=available*(sub.length>title.length*2 ? .514 : .602);
    g.fillStyle=ink;g.save();g.globalAlpha=.46;
    g.fillRect(start+split,h*.278,h*.012,h*.444);g.restore();
    lettering(g,title,start+split/2,h*.5,split-h*.374,h*.572,.066,ink,family,bright);
    lettering(g,sub,start+(available+split)/2,h*.51,available-split-h*.36,h*.328,.068,ink,sans,bright);
    return canvas;
  }
  const y=sub ? .387 : kind==="mart" ? .455 : .5;
  const titleHeight=sub ? .456 : kind==="mart" ? .528 : .601;
  const tracking=kind==="timber" ? .072 : title.length<7 ? .049 : .017;
  lettering(g,title,center,h*y,available,h*titleHeight,tracking,ink,family,bright);
  if(sub)lettering(g,sub,center,h*(kind==="mart" ? .704 : .751),available*.94,h*.204,.117,ink,sans,bright);
  return canvas;
}
