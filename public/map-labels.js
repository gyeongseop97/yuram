const majorNames=new Map([
  ["동대구역","동대구역"],["대구역","대구역"],["동성로","동성로"],["동성로28 아트스퀘어","동성로28 광장"],
  ["2·28기념중앙공원","2·28공원"],["반월당","반월당"],["교동","교동"],["삼덕동","삼덕동"],["서문시장","서문시장"],
  ["근대골목 · 계산성당","계산성당"],["김광석 다시그리기길","김광석길"],["신천","신천"],["앞산","앞산"],
  ["두류공원","두류공원"],["83타워","83타워"],["수성못","수성못"],
  ["경주역 출입구","경주역"],["황리단길","황리단길"],["대릉원 정문","대릉원 정문"],
  ["불국사 일주문","일주문"],["불국사 정류장","불국사 정류장"],["불국사 대웅전","대웅전"],
  ["청운교·백운교","청운교·백운교"],["다보탑","다보탑"],["석가탑","석가탑"],
  ["교촌 나루","교촌 나루"],["월정교","월정교"],["계림 숲길","계림"],["첨성대 관람길","첨성대"],["선착장","선착장"],
  ["산악 루지·잔디썰매 출발장","루지·썰매"],["달마루랜드 정문","달마루랜드"],["여울빛 워터파크 입구","워터파크"],
  ["포항역","포항역"],["포항역 광장","포항역"],["스페이스워크","스페이스워크"],["해상누각","해상누각"],
  ["백사장 · 서핑보드 대여","영일대 해수욕장"],["선착장 · 바다낚시","낚시 선착장"],["환호공원 패러글라이딩 대여소","환호공원 활공장"],
  ["바다야장","바다야장"],["영일대 야시장","야시장"],["영일대 서핑 구역","서핑 구역"],
  ["서울역","서울역"],["문화역서울284","문화역서울284"],["숭례문","숭례문"],
  ["서울시립미술관","시립미술관"],["경희궁 숭정전","경희궁 · 숭정전"],["경희궁 흥화문","흥화문"],
  ["대한문","대한문"],["중화전","중화전"],["석조전","석조전"],
  ["정동 분수","정동 분수"],["서울광장","서울광장"],["환구단 정문","환구단"],
  ["이순신장군 동상","이순신상"],["세종대왕 동상","세종대왕상"],
  ["광화문","광화문"],["근정전","근정전"],["경회루","경회루"],["향원정","향원정"],
  ["국립현대미술관 입구","국현미"],["가회동 한옥 골목","한옥 골목"],
  ["세종로공원","세종로공원"],["의정부지 역사유적광장","의정부지"],
  ["열린송현녹지광장","열린송현"],["청계광장","청계광장"]
]);
const shortNames=new Map([
  ["스튜디오 옷장","스튜디오 옷장"],["동성로 스튜디오 입구","스튜디오 입구"],["덕수궁 전시관 입구","석조전 전시관"],["국립고궁박물관","고궁박물관"],
  ["국립민속박물관","민속박물관"],["국립민속박물관 앞 삼청로","민속박물관 앞"],
  ["국립현대미술관 서울 앞","국현미 앞"],
  ["열린송현 율곡로 입구","율곡로 입구"],["열린송현 종친부길 입구","종친부길 입구"],["송현 감고당길 입구","감고당길 입구"],
  ["정동제일교회","정동교회"],["삼청동 돌계단길 · 북촌 8경","돌계단길"],
  ["삼청동 돌계단길 아래","돌계단 아래"],["자경전 십장생 굴뚝","십장생 굴뚝"],
  ["시청앞·덕수궁 정류장","덕수궁 정류장"],["서울광장·환구단 정류장","환구단 정류장"],
  ["세종문화회관 정류장 건너편","세종회관 맞은편"],["세종문화회관 정류장","세종회관 정류장"],
  ["삼청동 돌계단길 정류장","돌계단 정류장"],["삼청로·북촌 정류장","북촌 정류장"]
]);
const cityLandmarks=new Set([
  "동대구역","동성로","두류공원","수성못","앞산","김광석 다시그리기길","서문시장",
  "경주역 출입구","황리단길","대릉원 정문","월정교","첨성대 관람길","불국사 대웅전",
  "포항역 광장","백사장 · 서핑보드 대여","스페이스워크","해상누각",
  "서울역","대한문","서울광장","광화문","경희궁 숭정전","청계광장","가회동 한옥 골목"
]);
const detailCategories=new Set(["shop","bus","bike","stamp"]);
const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;

function shortName(name,category){
  const plain=name.split(" · ")[0].replace(/(역 \d+번) 출구$/u,"$1");
  if(name.endsWith("렌터카"))return plain.replace(/ 렌터카$/u,"")+" 렌터카";
  return majorNames.get(name)??shortNames.get(name)??shortNames.get(plain)??
    (category==="bike"?plain.replace(/\s*따릉이(?: 대여소)?$/u,""):plain);
}

function rank(point,category,area,indoors){
  if(point.priority>=1&&point.priority<=4)return point.priority;
  if(area)return 4;
  if(indoors)return 3;
  if(detailCategories.has(category))return 1;
  if(cityLandmarks.has(point.name))return 4;
  if(majorNames.has(point.name)||category==="railway"||category==="transit")return 3;
  return 2;
}

// Work entirely in screen pixels so the same street gets the same labels
// whether we zoomed in from the city or out from a neighbourhood.
function place(x,y,w,h,important,mini,width,height,boxes){
  const gap=mini?4:6,margin=mini?3:2;
  const right=x+gap,left=x-w-gap,above=y-h-gap,below=y+gap;
  const positions=[[right,y-h/2],[left,y-h/2],[x-w/2,above],[x-w/2,below]];
  if(important||mini)positions.push([right,above],[left,below],[right,below],[left,above]);
  // Allow a label just past the player's name at the same location.
  if(important&&!mini)positions.push([x+17,y-h/2],[x-w-17,y-h/2],[x-w/2,y+16],[right,y+16],[left,y+16],[x+17,above],[x-w-17,above]);
  if(mini)positions.push([x-w/2,y+12],[x-w/2,y-h-12]);
  for(let slot=0;slot<positions.length;slot++){
    const [u,v]=positions[slot];
    const box={left:u-margin,right:u+w+margin,top:v-margin,bottom:v+h+margin};
    if(box.left<0||box.right>width||box.top<0||box.bottom>height||boxes.some(other=>overlaps(box,other)))continue;
    boxes.push(box);
    return {u,v,slot};
  }
  return null;
}

export function bindMapLabels(svg,layer,{mini=false}={}){
  const labels=[],doc=svg.ownerDocument,measure=doc.createElement("canvas").getContext("2d");
  const filter=doc.getElementById("map-category");
  let viewport=null,frame=0,ordered=null,fontFamily="",fontScale=0,player=null,rentals=[];
  function reserveRentals(boxes){
    if(boxes.length===rentals.length&&boxes.every((b,i)=>
      Math.abs(b.left-rentals[i].left)<1&&Math.abs(b.top-rentals[i].top)<1&&b.width===rentals[i].width))return;
    rentals=boxes;
    request();
  }
  function request(){
    if(viewport&&!frame)frame=requestAnimationFrame(draw);
  }
  function element(type,classes){
    const node=doc.createElementNS(svg.namespaceURI,type);
    node.setAttribute("class",classes);node.setAttribute("hidden","");layer.append(node);
    return node;
  }
  function build(label){
    const {mark,text,priority,area,badge}=label;
    if(badge)label.back=element("rect","map-label-badge");
    const node=element("text","map-marker-label"+(area?" map-area-label":"")+(badge?" map-label-title":priority>=3?" map-label-major":""));
    if(!mini)for(const attribute of ["data-map-place","data-stamp-id","data-walk-x","data-walk-y"]){
      if(mark.hasAttribute(attribute))node.setAttribute(attribute,mark.getAttribute(attribute));
    }
    node.textContent=text;label.node=node;
  }
  function add(mark,point,category,{area=false,indoors=false}={}){
    const text=area?point.name:shortName(point.name,category);
    if(!text)return;
    const priority=rank(point,category,area,indoors);
    const label={mark,point,priority,text,area,badge:!mini&&(priority===4||point.pill===true),width:0,visible:false};
    if(!mini)build(label);
    labels.push(label);ordered=null;
    request();
  }
  function draw(){
    frame=0;
    if(!viewport)return;
    const {view,width,height}=viewport;
    const scale=Math.min(width/view.w,height/view.h);
    if(!(scale>0))return;
    const offsetX=(width-view.w*scale)/2,offsetY=(height-view.h*scale)/2;
    if(!ordered)ordered=[...labels].sort((a,b)=>b.priority-a.priority);
    if(!fontFamily)fontFamily=getComputedStyle(svg).fontFamily;
    const fontPixels=mini?10:12;
    if(fontScale!==scale){
      fontScale=scale;
      svg.style.setProperty("--map-marker-font",fontPixels/scale+"px");
      svg.style.setProperty("--map-marker-stroke",(mini?2.6:3.2)/scale+"px");
    }
    const boxes=mini?[
      {left:width-30,top:0,right:width,bottom:23},
      {left:width-25,top:height-25,right:width,bottom:height}
    ]:[
      {left:width-42,top:0,right:width,bottom:30},
      {left:0,top:height-45,right:88,bottom:height},
      {left:width-130,top:height-44,right:width,bottom:height}
    ];
    if(player){
      const x=(player.x-view.x)*scale+offsetX,y=(player.y-view.y)*scale+offsetY,r=mini?8:13;
      boxes.push({left:x-r,right:x+r,top:y-(mini?r:29),bottom:y+r});
    }
    boxes.push(...rentals);
    const filtered=filter&&filter.value!=="all",names=new Map();
    let count=0;
    for(const label of ordered){
      const {mark,point,priority,text,badge}=label;
      const x=(point.x-view.x)*scale+offsetX,y=(point.y-view.y)*scale+offsetY;
      const limit=priority>=3?0:priority===2?.19:.83;
      let accepted=null;
      if((!mini||count<3)&&(mini||filtered||scale>=limit)&&x>=0&&x<=width&&y>=0&&y<=height&&!mark.closest('[hidden],[visibility="hidden"]')){
        const font=fontPixels+(badge?1:0),px=badge?6:1,py=badge?4:1;
        if(!label.width){
          if(measure)measure.font=(badge?700:650)+" "+font+"px "+fontFamily;
          label.width=Math.ceil(measure?.measureText(text).width||text.length*font);
        }
        const w=label.width+2*px,h=font+2*py;
        const last=names.get(text);
        if(!last||Math.hypot(last.x-x,last.y-y)>Math.max(72,w)){
          accepted=place(x,y,w,h,priority>=3||filtered,mini,width,height,boxes);
        }
        if(accepted){
          if(!label.node)build(label);
          names.set(text,{x,y});count++;
          if(label.slot!==accepted.slot||label.scale!==scale){
            const left=point.x+(accepted.u-x)/scale,top=point.y+(accepted.v-y)/scale;
            label.node.setAttribute("x",left+px/scale);
            label.node.setAttribute("y",top+(py+font*.84)/scale);
            if(badge){
              label.back.setAttribute("x",left);label.back.setAttribute("y",top);
              label.back.setAttribute("width",w/scale);label.back.setAttribute("height",h/scale);
              label.back.setAttribute("rx",h*.48/scale);
            }
            label.slot=accepted.slot;label.scale=scale;
          }
        }
      }
      if(label.visible!==!!accepted){
        label.visible=!!accepted;
        label.node.toggleAttribute("hidden",!accepted);
        label.back?.toggleAttribute("hidden",!accepted);
      }
    }
  }
  function setView(base,view,overview,width,height){
    viewport={view,width,height};request();
  }
  function setPlayer({x,y},span){
    // The mini SVG follows the player every frame. Recheck label collisions
    // only after a small move, not on animation ticks or camera rotations.
    if(player&&Math.abs(x-player.x)<1&&Math.abs(y-player.y)<1)return;
    player={x,y};
    if(mini){
      const size=viewport?.width||svg.clientWidth;
      setView(null,{x:x-span/2,y:y-span/2,w:span,h:span},false,size,size);
    }else request();
  }
  if(mini&&typeof ResizeObserver!=="undefined")new ResizeObserver(([entry])=>{
    if(!viewport)return;
    viewport.width=viewport.height=entry.contentRect.width;request();
  }).observe(svg);
  doc.fonts?.ready.then(()=>{
    for(const label of labels){label.width=0;label.slot=undefined;}
    request();
  });
  return {add,request,setView,setPlayer,reserveRentals};
}
