// Transit wayfinding uses the physical aspect of the board. Measure before
// fitting a long destination so a narrow stop sign never stretches glyphs.
export function transitFont(px,weight=700){
  return weight+' '+px+'px "Yuram Sign","Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
}
export function transitText(g,label,x,y,width,size,color,tracking=.005,weight=700){
  const title=String(label).trim().replace(/\s+/g," ");
  g.save();
  g.fillStyle=color;g.textAlign="center";g.textBaseline="middle";
  g.font=transitFont(size,weight);
  if("letterSpacing" in g)g.letterSpacing=size*tracking+"px";
  const measured=g.measureText?.(title)?.width;
  if(measured>width){
    size*=width/measured;g.font=transitFont(size,weight);
    if("letterSpacing" in g)g.letterSpacing=size*tracking+"px";
  }
  g.fillText(title,x,y+size*.041,width);
  g.restore();
}
const dark="#0e3158",white="#f9fcff",yellow="#ffd459",pale="#b6ddf6";
function rule(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
function arrow(g,x,y,size,direction,color){
  g.save();g.translate(x,y);g.rotate({"↑":-Math.PI/2,"↓":Math.PI/2,"←":Math.PI,"→":0}[direction]);
  g.scale(size,size);
  g.beginPath();g.moveTo(-.47,0);g.lineTo(.42,0);g.moveTo(.017,-.403);g.lineTo(.42,0);g.lineTo(.017,.403);
  g.strokeStyle=color;g.lineWidth=.147;g.lineJoin="round";g.stroke();g.restore();
}
function transitIcon(g,x,y,size,bus,bg,fg){
  g.save();g.translate(x,y);g.scale(size,size);
  function rect(x,y,w,h,r,c){
    g.fillStyle=c;
    if(g.roundRect){g.beginPath();g.roundRect(x,y,w,h,r);g.fill();}
    else g.fillRect(x,y,w,h);
  }
  rect(-.42,-.47,.84,.82,.165,fg);
  rect(-.329,-.273,.658,.339,.06,bg);
  rect(-.175,-.39,.35,.054,.027,bg);
  for(const s of [-1,1]){
    rect(s*.234-.067,.136,.134,.113,.054,bg);
    rect(s*.268-.073,.26,.146,.201,.035,fg);
    if(bus)rect(s*.462-.045,-.251,.09,.21,.04,fg);
  }
  if(!bus){rule(g,-.439,.411,.878,.06,fg);rule(g,-.023,-.299,.046,.381,fg);}
  g.restore();
}
export function transitMaterial(T,width,height,draw){
  const mat=new T.MeshBasicMaterial({color:0x17304d,toneMapped:false});
  if(typeof document==="undefined")return mat;
  const cv=document.createElement("canvas");
  cv.width=Math.max(208,Math.min(1024,Math.round(width*138/height)));
  cv.height=Math.round(cv.width*height/width);
  const g=cv.getContext("2d");if(!g)return mat;
  draw(g,cv.width,cv.height);
  mat.color.set(0xffffff);mat.map=new T.CanvasTexture(cv);
  mat.map.colorSpace=T.SRGBColorSpace;mat.map.anisotropy=4;
  return mat;
}
export function stationBoard(T,parent,title,sub,width,x,y,z,bg,ink,height){
  const material=transitMaterial(T,width,height,(g,w,h)=>{
    const light=bg==="#f3efe4",exit=/나가는|출구/.test(title);
    const primary=light?dark:exit?yellow:white,base=light?white:dark;
    const accent=light?dark:exit?yellow:"#52bafa";
    rule(g,0,0,w,h,base);rule(g,0,0,w,h*.048,accent);
    const left=title.match(/^([←↑↓→])/),right=title.match(/([←↑↓→])$/);
    const icon=!left&&!right&&w>h*3.1&&/KTX|서울|기차|열차|철도|타는 곳|Tracks/.test(title+" "+sub);
    let a=h*.13,b=w-h*.13;
    if(left||icon){
      if(icon)transitIcon(g,.498*h,.527*h,.596*h,false,base,primary);
      else arrow(g,.488*h,h*.515,h*.558,left[1],primary);
      rule(g,h*.922,h*.233,h*.012,h*.583,light?"#a3b3bf":"#52739a");a+=h*.92;
    }
    if(right){b-=h*.92;arrow(g,w-.502*h,h*.515,h*.558,right[1],primary);}
    const main=title.replace(/^[←↑↓→]|[←↑↓→]$/g,"");
    transitText(g,main,(a+b)/2,h*(sub ? .387:.511),b-a,h*(sub ? .469:.63),primary,.022);
    if(sub)transitText(g,sub,(a+b)/2,h*.778,b-a,h*.239,light?dark:pale,.035);
  });
  const panel=new T.Mesh(new T.PlaneGeometry(width,height),material);
  panel.position.set(x,y,z);parent.add(panel);
}
export function subwayBoard(T,stop){
  const roman={city:"City Hall",plaza:"Gwanghwamun",palace:"Gyeongbokgung",
    euljiro:"Euljiro 1-ga",station:"Seoul Station",anguk:"Anguk"};
  return transitMaterial(T,2.39,.42,(g,w,h)=>{
    const line="#"+stop.color.toString(16).padStart(6,"0");
    rule(g,0,0,w,h,"#202b37");rule(g,0,0,h,h,line);
    transitIcon(g,.5*h,.52*h,.674*h,false,line,white);
    transitText(g,stop.station,w*.505,h*.351,w-2.29*h,h*.478,white,.042);
    transitText(g,roman[stop.area]??stop.district,w*.505,h*.757,w-2.29*h,h*.268,"#dce9ee",.022);
    rule(g,w-h,0,h,h,yellow);
    transitText(g,stop.number,w-.5*h,h*.48,h*.878,h*.681,"#202b37");
  });
}
export function busBoard(T,width,height,text,sub,bg,ink,mode){
  return transitMaterial(T,width,height,(g,w,h)=>{
    rule(g,0,0,w,h,bg);
    if(mode==="stop"){
      transitIcon(g,h*.531,h*.52,h*.678,true,bg,white);
      const split=w*.613;
      rule(g,split,h*.19,h*.014,h*.62,"#58809f");
      transitText(g,text,(split+h)*.5,h*.482,split-h*1.25,h*.55,white,.007);
      transitText(g,sub,(split+w)*.5-h*.27,h*.49,w-split-h*.831,h*.334,"#aadfff");
      arrow(g,w-h*.387,h*.49,h*.343,"→",yellow);
    }else if(mode==="route"){
      rule(g,0,0,w,h*.062,"#50bef6");
      transitText(g,text,w*.5,h*.299,w*.917,h*.322,white);
      rule(g,w*.116,h*.55,w*.768,h*.032,"#70caf1");
      for(let j=0;j<4;j++){
        g.fillStyle=j===0?yellow:white;g.beginPath();g.arc(w*(.116+j*.256),.566*h,h*.046,0,Math.PI*2);g.fill();
      }
      transitText(g,sub,w*.5,h*.803,w*.93,h*.201,pale);
    }else if(mode==="led"&&sub&&w/h>5){
      rule(g,0,0,w,h,"#09141d");
      transitText(g,text,w*.183,h*.495,w*.329,h*.635,yellow,.025);
      transitText(g,sub,w*.67,h*.493,w*.596,h*.403,"#c3ffdd");
    }else{
      transitText(g,text,w*.5,h*(sub ? .338:.49),w*.908,h*(sub ? .495:.642),ink,.018);
      if(sub)transitText(g,sub,w*.5,h*.766,w*.904,h*.286,white);
    }
  });
}
