import {coastPoint} from "./region-coordinates.js";
import {mapFormat} from "./map-format.js";
import {rentalFleet as riverFleet} from "./daegu-river.js";

// One small, reusable SVG button per parked vehicle, independent of POI filters.
// Icon paths use a 24-unit grid with the vehicle facing right.
const types={
  river:{color:"#b24a08",short:"카트",path:"M3 15v-4h2V4h12l3 7h1v4M5 4h12M11 4v7m-8 0h17M8 16h8M8 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m13 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0"},
  moto:{color:"#b24a08",short:"바이크",path:"M8 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0m14 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 16l4-6h7l-4 6H5m14 0-4-11h-3m-9 4 6 1"},
  car:{color:"#145ac5",short:"내 차",path:"M3 16v-5l2-1 2-5h10l2 5 2 1v5H3Zm2-6h14M5 16v3h2v-3m10 0v3h2v-3M6 13h1m10 0h1"},
  bike:{color:"#00695e",short:"자전거",path:"M9 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0m14 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 16l4-8h7l-5 8H5m6 0L8 5H6m1 0h3m9 11L15 4h3"},
  scooter:{color:"#7541b6",short:"킥보드",path:"M7 18a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 1 1 5.4 0m15 0a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 1 1 5.4 0M7 18h6l4-6m2 6L15 3h-4M5 14l-2-2"}
};
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const set=(node,key,value)=>{
  if(node.getAttribute(key)!==String(value))node.setAttribute(key,value);
};
const box=(x,y,w,h)=>({left:x-w/2,right:x+w/2,top:y-h/2,bottom:y+h/2,width:w});
const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;

function makePin(svg,surface,site,mini){
  const {rental,name,model}=site,{color,short}=types[rental];
  const {path}=types[model==="tandem"?"bike":model==="moto"||model==="roadMoto"?"moto":rental];
  const compact={formula:"내 포뮬러",cart:"내 카트",tandem:"2인 자전거",moto:"내 바이크",roadMoto:"내 바이크"};
  const text=mini?(rental==="river"?"":short):compact[model]??name.replace("유람자전거","자전거");
  const height=mini?17:27,font=mini?9:12,icon=mini?13:18;
  const width=Math.ceil((text.length-.6*Number(text.includes(" ")))*font)+icon+(mini?8:17);
  const group=svg(surface,"g",mini?{"pointer-events":"none","aria-hidden":"true"}:
    {"data-map-rental":rental,"aria-label":name+" 위치로 길 찾기",role:"button",tabindex:0,cursor:"pointer"});
  if(!mini)svg(group,"title",{},name+" 위치로 길 찾기");
  const stem=svg(group,"path",{"pointer-events":"none",stroke:color,"stroke-width":mini?1.25:2,fill:"none"});
  const dot=svg(group,"circle",{r:mini?2.5:4,fill:color,stroke:"#fff","stroke-width":1.25});
  const arrow=svg(group,"path",{d:mini?"M1-4 7 0 1 4Z":"M1-6 10 0 1 6Z",fill:color,stroke:"#fff","stroke-width":1.25,"stroke-linejoin":"round"});
  if(!mini)svg(group,"rect",{x:-width/2-3,y:-20,width:width+6,height:40,fill:"transparent"});
  svg(group,"rect",{x:-width/2,y:-height/2+1.5,width,height,rx:height/2,fill:"#082039",opacity:.26});
  svg(group,"rect",{x:-width/2,y:-height/2,width,height,rx:height/2,fill:color,stroke:"#fff","stroke-width":mini?1.1:1.6});
  svg(group,"path",{d:path,transform:"translate("+(-width/2+(mini?3:7))+" "+(-icon/2)+") scale("+icon/24+")",
    fill:"none",stroke:"#fff","stroke-width":mini?2.4:2,"stroke-linecap":"round","stroke-linejoin":"round"});
  svg(group,"text",{x:(icon+(mini?2:3))/2,y:font*.34,"text-anchor":"middle","font-size":font,"font-weight":700,fill:"#fff"},text);
  return {group,dot,stem,arrow,width,height};
}

// Keep the exact parking spot on the map. Only the badge moves to clear
// the player, controls and other badge. A clipped target gets a bearing
// arrow instead of a dot at a misleading location near the player.
function placePin(pin,site,mini,view,unit,width,height,player,occupied,packedIndex){
  const {group,dot,stem,arrow,width:w,height:h}=pin;
  const x=(site.x-view.x)/unit,y=(site.y-view.y)/unit;
  const away=x<0||x>width||y<0||y>height;
  const margin=away?(mini?8:11):(mini?4:8);
  const dx=x-width/2,dy=y-height/2;
  const fraction=away?Math.max(1,Math.abs(dx)/(width/2),Math.abs(dy)/(height/2)):1;
  const u=width/2+dx/fraction,v=height/2+dy/fraction;
  const down=mini?19:36,up=mini?19:53;
  // Most pins need one candidate. Keep alternate rows for a bike
  // and car parked next to each other under the player's marker.
  const candidates=[[u,v-(away?0:down)],[u,v+down],[u,v-up],
    [u+w/2+10,v],[u-w/2-10,v],[u,player.y+down],[u,player.y-up],
    [player.x+w/2+19,v],[player.x-w/2-19,v],
    [player.x+w/2+19,player.y],[player.x-w/2-19,player.y],
    [width/2,h/2+margin],[width/2,height-h/2-margin],
    [w/2+margin,h/2+margin],[w/2+margin,height-h/2-margin],
    [width-w/2-margin,h/2+margin],[width-w/2-margin,height-h/2-margin]];
  // Reserve three distinct tap targets on short landscape maps instead
  // of letting the first two labels consume both usable rows.
  if(packedIndex!=null)candidates.unshift(packedIndex===0?[w/2+margin,h/2+margin]:
    [packedIndex===1?w/2+margin:width-w/2-margin,height/2]);
  let cx,cy,rect,score=Infinity;
  for(const [a,b] of candidates){
    const left=clamp(a,margin+w/2,width-margin-w/2),top=clamp(b,margin+h/2,height-margin-h/2);
    const bounds=box(left,top,w+(mini?4:6),mini?h+4:40);
    const penalty=occupied.reduce((cost,other)=>cost+Number(overlaps(bounds,other)),0);
    if(penalty<score){score=penalty;cx=left;cy=top;rect=bounds;}
    if(!score)break;
  }
  occupied.push(rect);
  set(group,"transform","translate("+(view.x+cx*unit)+" "+(view.y+cy*unit)+") scale("+unit+")");
  const near=Math.hypot(x-player.x,y-player.y)<(mini?8:14);
  set(dot,"visibility",away||near?"hidden":"visible");
  set(stem,"visibility",away||near?"hidden":"visible");
  set(arrow,"visibility",away?"visible":"hidden");
  if(away){
    const a=Math.atan2(y-cy,x-cx),c=Math.cos(a),s=Math.sin(a);
    const edge=Math.min(w/(2*Math.abs(c)),h/(2*Math.abs(s)));
    set(arrow,"transform","translate("+edge*c+" "+edge*s+") rotate("+a*180/Math.PI+")");
  }else if(!near){
    set(dot,"cx",x-cx);set(dot,"cy",y-cy);
    set(stem,"d","M0 0L"+(x-cx)+" "+(y-cy));
  }
  return rect;
}

export function createRentalPins({map,mini,svg,city,bikeName,bikeParkDuration,pointCity,mapLabels,miniLabels}){
  const entries=new Map();
  let miniSize=0,lastView=null,lastX,lastY,lastSize,changed=false;
  if(typeof ResizeObserver!=="undefined")new ResizeObserver(([e])=>{miniSize=e.contentRect.width;}).observe(mini);
  function sync(kind,name,p,at,model){
    let previous=entries.get(kind);
    const valid=p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&pointCity(p)===city;
    if(!valid||previous&&previous.site.model!==model){
      if(!previous)return;
      previous.big.group.remove();previous.small.group.remove();
      entries.delete(kind);changed=true;
      if(!valid)return;
      previous=null;
    }
    if(previous&&previous.site.x===p.x&&previous.site.y===p.y&&previous.site.at===at)return;
    const site={x:p.x,y:p.y,name,rental:kind,at,model};
    if(previous)previous.site=site;
    else entries.set(kind,{site,big:makePin(svg,map,site,false),small:makePin(svg,mini,site,true)});
    changed=true;
  }
  function layout(self,view,unit,small){
    const width=view.w/unit,height=view.h/unit;
    const player={x:(self.x-view.x)/unit,y:(self.y-view.y)/unit};
    const reserved=small?[box(width-15,11,30,23),box(width-12,height-12,25,25),box(player.x,player.y,16,16)]:
      [box(width-21,15,42,30),box(44,height-22,88,45),box(width-65,height-22,130,45),box(player.x,player.y-8,26,44)];
    const badges=[];
    for(const entry of entries.values()){
      const pin=small?entry.small:entry.big;
      set(pin.group,"display","inline");
      const packed=!small&&entries.size>=3&&height<180&&width<350;
      badges.push(placePin(pin,entry.site,small,view,unit,width,height,player,reserved,packed?badges.length:null));
    }
    (small?miniLabels:mapLabels).reserveRentals(badges);
  }
  function update(self,now,indoors,viewport){
    const bike=self.bike?.parked,car=self.parkedCar,scooter=self.coast?.scooter?.parked,river=self.parkedRiver;
    if(!entries.size&&!bike&&!car&&!scooter&&!river)return;
    // Bikes and scooters both have a 10-minute server reclaim timer.
    // Only scooters use coastal x/z coordinates. Do not use other riders'
    // parkedBikes or treat a passenger ticket as a personal rental.
    if(city==="pohang"){
      sync("scooter","내 킥보드",scooter&&scooter.at+bikeParkDuration>now?coastPoint(scooter):null,scooter?.at);
    }else{
      sync("bike","내 "+bikeName,bike&&bike.at+bikeParkDuration>now?bike:null,bike?.at);
      if(city==="daegu"){
        sync("car","내 렌터카",car,car?.id);
        sync("river",river&&"내 "+riverFleet[river.kind].name,river,river?.start,river?.kind);
      }
    }
    const full=indoors?null:viewport?.view??null;
    if(!entries.size||indoors){
      if(changed||lastX!==undefined){
        for(const {big,small} of entries.values()){
          set(big.group,"display","none");set(small.group,"display","none");
        }
        miniLabels.reserveRentals([]);mapLabels.reserveRentals([]);
        lastX=lastY=undefined;lastView=null;changed=false;
      }
      return;
    }
    const x=Math.round(self.x*10)/10,y=Math.round(self.y*10)/10;
    const moved=lastX!==x||lastY!==y;
    if(full&&(changed||moved||lastView!==full))layout(self,full,viewport.units,false);
    if(!miniSize)miniSize=mini.clientWidth||mapFormat.miniSpan;
    if(changed||moved||lastSize!==miniSize){
      const span=mapFormat.miniSpan;
      layout(self,{x:x-span/2,y:y-span/2,w:span,h:span},span/miniSize,true);
    }
    lastX=x;lastY=y;lastView=full;lastSize=miniSize;changed=false;
  }
  return {update,has:site=>entries.get(site.rental)?.site===site,
    siteFor(source){
      const target=source.closest("[data-map-rental]");
      const entry=target&&entries.get(target.dataset.mapRental);
      if(entry&&entry.big.group===target&&target.getAttribute("display")==="inline")return entry.site;
    }};
}
