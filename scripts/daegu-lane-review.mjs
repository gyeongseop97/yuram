// Offline, self-contained review list. The Naver links open only on request.
import {readFileSync,writeFileSync} from "node:fs";
import {roads} from "../public/daegu-layout.js";

const [input,out]=process.argv.slice(2);
if(!out)throw Error("Usage: node scripts/daegu-lane-review.mjs report.json review.html");
const survey=JSON.parse(readFileSync(input,"utf8"));
function locate(points,at){
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j],d=Math.hypot(b.x-a.x,b.z-a.z);
    if(d<.01)continue;
    if(at<=d||j===points.length-1){
      const t=Math.min(1,at/d);
      return [+(35.8689-(a.z+t*(b.z-a.z))/110960).toFixed(6),
        +(128.5955+(a.x+t*(b.x-a.x))/90310).toFixed(6)];
    }
    at-=d;
  }
  throw Error("Empty section");
}
const rows=[],totals={different:0,check:0,missing:0,fits:0};
for(const {id,name,measured,osm,samples,length} of survey){
  const road=roads[id];
  if(!road||road.name!==name)throw Error("Regenerate the report with the current layout");
  const actual=road.points.reduce((d,p,i,a)=>d+(i?Math.hypot(p.x-a[i-1].x,p.z-a[i-1].z):0),0);
  if(Math.abs(length-actual)>.1)throw Error("Road length changed for "+id);
  const groups=[];
  for(const {from,to,status,f,r} of samples){
    totals[status]+=to-from;
    const lanes=[f?.lanes??(measured[0]?"?":0),r?.lanes??(measured[1]?"?":0)].join(" + ");
    const match=[...new Set([f?.name,r?.name].filter(Boolean))].join(" / ");
    let group=groups.at(-1);
    if(!group||group.status!==status||group.lanes!==lanes||group.match!==match){
      group={status,from,lanes,match,links:new Set()};
      groups.push(group);
    }
    group.to=to;
    if(f)group.links.add(f.id);
    if(r)group.links.add(r.id);
  }
  for(const {from,to,status,lanes,match,links} of groups){
    if(status==="fits")continue;
    rows.push({id,name,game:measured.join(" + "),status,from,to,length:+(to-from).toFixed(1),
      match,lanes,links:[...links].join(", "),osm:osm?.lanes??"",way:osm?.id??"",
      start:locate(road.points,from),middle:locate(road.points,(from+to)/2),end:locate(road.points,to)});
  }
}
rows.sort((a,b)=>b.length-a.length);
const km=n=>(n/1000).toFixed(1);
const lines=survey.map(({id,name,samples,measured})=>[id,name,measured.join(" + "),
  roads[id].points.map(p=>[p.x,p.z]),samples.map(s=>[s.to,s.status,s.f?.lanes??(measured[0]?"?":0),s.r?.lanes??(measured[1]?"?":0)])]);
const html=`<!DOCTYPE html>
<html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>유람 · 대구 차로 대조표</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:28px;color:#173340;background:#f6f9fb;font:15px/1.5 system-ui,sans-serif}
h1{font-size:27px;margin:0}p{margin:8px 0 16px}a{color:#0069ac;text-decoration:none}a:hover{text-decoration:underline}
section{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:15px 0}
input,select,button{padding:9px;border-radius:7px;border:1px solid #bacdd8;background:white;font:inherit}
input[type=number]{width:80px}button{cursor:pointer}button:disabled{opacity:.4}
div{overflow:auto;max-height:66vh}table{border-collapse:separate;border-spacing:0;min-width:100%;background:white;text-align:left;font-variant-numeric:tabular-nums}
th,td{vertical-align:top;padding:10px 14px;white-space:nowrap;border-bottom:1px solid #dbe6ee}
th{position:sticky;top:0;background:#16364d;color:#fff}tr:hover{background:#eff8ff}
small{display:block;color:#607685;max-width:285px;white-space:normal;overflow-wrap:anywhere}
strong{color:#124c93}.different{color:#ae3824}.check{color:#92610b}.missing{color:#5c7284}
#plan{display:block;width:100%;height:clamp(310px,46vh,540px);background:#13283d;border-radius:12px;cursor:crosshair;touch-action:none}
#pick{font-weight:600}#panel{gap:14px;margin:8px 0}
#panel button{padding:4px 12px}#panel span{font-weight:650}
</style>
<h1>유람 · 대구 차로 대조표</h1>
<section id="panel"><span style="color:#087760">● 차로 일치</span><span class="different">● 차로 차이</span><span class="check">● 노선 확인</span><span class="missing">● 자료 부족</span>
<button id="zoom" aria-label="확대">＋</button><button id="unzoom" aria-label="축소">−</button><button id="home">전체 보기</button></section>
<canvas id="plan" aria-label="대구 게임 도로와 방향별 차로 수 비교 지도"></canvas>
<p id="pick" aria-live="polite">지도를 끌어서 이동하고 도로를 누르면 해당 지점의 차로 수와 네이버 지도 링크가 나타납니다.</p>
<p>게임 도로 ${survey.length.toLocaleString("ko-KR")}개 구간 · 방향별 차로 일치 ${km(totals.fits)} km · 차로 차이 ${km(totals.different)} km · 노선 확인 필요 ${km(totals.check)} km · 자료 부족 ${km(totals.missing)} km</p>
<p>방향은 게임의 구간 시작점에서 끝점으로 가는 방향 + 그 반대입니다. 분리 도로는 한 방향씩 집계합니다. ITS는 근접한 링크의 차로 수로, 교차로 전용 차로는 거리뷰에서 따로 확인하세요.<br>
경로가 겹치는 지하차도·고가도로·측도에서는 다른 도로가 잡힐 수 있습니다. ‘?’는 자료가 부족한 방향입니다. 지도에서 거리뷰를 켜고 시작·중간·끝 위치를 비교하세요.</p>
<section>
<select id="status" aria-label="분류"><option value="different">차로 차이</option><option value="check">노선 확인 필요</option><option value="missing">자료 부족</option><option value="">미확인 전체</option></select>
<input id="term" placeholder="도로명 또는 번호" aria-label="도로 검색">
<label>최소 길이 <input id="metres" type="number" min="0" value="0"> m</label>
<select id="sort" aria-label="정렬"><option value="length">긴 구간 순</option><option value="id">도로 번호 순</option></select>
<span id="count"></span><button id="prev">이전</button><button id="next">다음</button></section>
<div id="scroll"><table>
<thead><tr><th>분류</th><th>게임 도로</th><th>길이 · 시작점 기준</th><th>게임 차로</th><th>ITS 차로 · 도로명</th><th>OSM 전체</th><th>네이버 지도 · 중간 좌표</th><th>ITS 링크 번호</th></tr></thead>
<tbody id="results"></tbody></table></div>
<p><a href="https://www.its.go.kr/nodelink/nodelinkRef">국가교통정보센터 표준노드링크</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors, ODbL</a> · 거리는 게임 중심선 기준 근삿값입니다. 이 표는 수정 후보를 찾기 위한 자료입니다.</p>
<script>
const rows=${JSON.stringify(rows).replaceAll("<","\\u003c")};
const get=id=>document.getElementById(id),size=100;
const labels={different:"차로 차이",check:"노선 확인",missing:"자료 부족"};
let page=0;
function create(parent,tag,text){
  const n=document.createElement(tag);n.textContent=text??"";parent.append(n);return n;
}
function link(parent,title,url){
  const a=create(parent,"a",title);a.href=url;a.target="_blank";a.rel="noopener noreferrer";
}
function naver([lat,lon]){
  const x=6378137*lon*Math.PI/180,y=6378137*Math.log(Math.tan(Math.PI*(.25+lat/360)));
  return "https://map.naver.com/p?c="+x.toFixed(2)+","+y.toFixed(2)+",18,0,0,0,dh";
}
function render(){
  const filter=get("status").value,term=get("term").value.trim(),min=Number(get("metres").value);
  const selected=rows.filter(r=>(!filter||r.status===filter)&&r.length>=min&&
    (!term||[r.name,r.match,r.id,r.links].join(" ").includes(term)));
  if(get("sort").value==="id")selected.sort((a,b)=>a.id-b.id||a.from-b.from);
  const i=page*size;
  get("prev").disabled=page===0;get("next").disabled=i+size>=selected.length;
  get("count").textContent=selected.length?((i+1)+"–"+Math.min(i+size,selected.length)+" / "+selected.length+"곳"):"결과 없음";
  const box=get("results");box.replaceChildren();get("scroll").scrollTop=0;
  for(const r of selected.slice(i,i+size)){
    const tr=create(box,"tr");
    create(tr,"td",labels[r.status]).className=r.status;
    create(create(tr,"td",r.name||"이름 없음"),"small","#"+r.id);
    create(create(tr,"td",r.length+" m"),"small",r.from+"–"+r.to+" m");
    create(tr,"td",r.game);
    create(create(tr,"td",r.lanes),"small",r.match||"이름 없음");
    const way=create(tr,"td");
    if(r.way)link(way,r.osm||"미기재","https://www.openstreetmap.org/way/"+r.way);
    else way.textContent="—";
    const loc=create(tr,"td");
    link(loc,"시작",naver(r.start));loc.append(" · ");link(loc,"중간",naver(r.middle));loc.append(" · ");link(loc,"끝",naver(r.end));
    create(loc,"small",r.middle.join(", "));create(create(tr,"td"),"small",r.links||"—");
  }
}
for(const id of ["term","status","metres","sort"])get(id).oninput=()=>{page=0;render()};
get("prev").onclick=()=>{page--;render()};get("next").onclick=()=>{page++;render()};render();
const streets=${JSON.stringify(lines).replaceAll("<","\\u003c")};
const canvas=get("plan"),ctx=canvas.getContext("2d"),box=get("pick");
const colors={fits:"#55bfad",missing:"#90a4ba",check:"#f1b654",different:"#ff6455"};
const paths={},segments=[];
let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
for(const key of Object.keys(colors))paths[key]=new Path2D();
for(const [id,name,game,pts,ranges] of streets){
  let sum=0,j=0;
  for(let i=1;i<pts.length;i++){
    const [x,y]=pts[i-1],[u,v]=pts[i],dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
    minX=Math.min(minX,x,u);maxX=Math.max(maxX,x,u);minY=Math.min(minY,y,v);maxY=Math.max(maxY,y,v);
    for(let s=0;s<len-.0001;){
      while(j+1<ranges.length&&ranges[j][0]<=sum+s+.0001)j++;
      const [end,key,f,r]=ranges[j],t=j+1===ranges.length?len:Math.min(len,end-sum);
      const a=x+dx*s/len,b=y+dy*s/len,c=x+dx*t/len,d=y+dy*t/len;
      paths[key].moveTo(a,b);paths[key].lineTo(c,d);
      segments.push({a,b,c,d,id,name,key,game,f,r});s=t;
    }
    sum+=len;
  }
}
let scale=1,ox=0,oy=0,start,selection,frame;
function redraw(){
  if(frame)return;
  frame=requestAnimationFrame(()=>{
    frame=null;
    const dpr=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.round(canvas.clientWidth*dpr);canvas.height=Math.round(canvas.clientHeight*dpr);
    ctx.setTransform(dpr*scale,0,0,dpr*scale,dpr*ox,dpr*oy);ctx.lineCap="round";
    for(const [key,color] of Object.entries(colors)){
      ctx.lineWidth=(key==="different"?3:key==="fits"?1.35:1.7)/scale;
      ctx.strokeStyle=color;ctx.stroke(paths[key]);
    }
    if(selection){
      ctx.beginPath();ctx.arc(selection.x,selection.y,6/scale,0,Math.PI*2);
      ctx.lineWidth=2.5/scale;ctx.strokeStyle="white";ctx.stroke();
    }
  });
}
function reset(){
  scale=.93*Math.min(canvas.clientWidth/(maxX-minX),canvas.clientHeight/(maxY-minY));
  ox=(canvas.clientWidth-(maxX+minX)*scale)/2;oy=(canvas.clientHeight-(maxY+minY)*scale)/2;redraw();
}
function zoom(by,x=canvas.clientWidth/2,y=canvas.clientHeight/2){
  const s=Math.max(.005,Math.min(12,scale*by));
  ox=x+(ox-x)*s/scale;oy=y+(oy-y)*s/scale;scale=s;redraw();
}
function pick(x,y){
  let best=16/scale,hit;
  for(const q of segments){
    const dx=q.c-q.a,dy=q.d-q.b;
    const t=Math.max(0,Math.min(1,((x-q.a)*dx+(y-q.b)*dy)/(dx*dx+dy*dy)));
    const u=q.a+t*dx,v=q.b+t*dy,d=Math.hypot(x-u,y-v);
    if(d<best){best=d;hit=q;selection={x:u,y:v};}
  }
  if(!hit)return;
  const status=labels[hit.key]||"차로 일치";
  box.textContent=(hit.name||"이름 없음")+" #"+hit.id+"  ·  "+status+"  ·  게임 "+hit.game+"  /  ITS "+hit.f+" + "+hit.r+"　";
  link(box,"네이버 지도에서 열기 ↗",naver([35.8689-selection.y/110960,128.5955+selection.x/90310]));
  redraw();
}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);start={x:e.offsetX,y:e.offsetY,ox,oy}};
canvas.onpointermove=e=>{if(start){ox=start.ox+e.offsetX-start.x;oy=start.oy+e.offsetY-start.y;redraw()}};
canvas.onpointerup=e=>{
  if(start&&Math.hypot(e.offsetX-start.x,e.offsetY-start.y)<5)pick((e.offsetX-ox)/scale,(e.offsetY-oy)/scale);
  start=null;
};
canvas.onpointercancel=()=>{start=null};
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.offsetX,e.offsetY)};
get("home").onclick=reset;get("zoom").onclick=()=>zoom(1.6);get("unzoom").onclick=()=>zoom(1/1.6);
window.addEventListener("resize",reset);reset();
</script></html>`;
writeFileSync(out,html);
console.log("Review sections",rows.length,"including",rows.filter(r=>r.status==="different").length,"directional discrepancies");
