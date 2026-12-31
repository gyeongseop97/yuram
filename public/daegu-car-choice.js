import {carSpecs} from "./daegu-car.js";
import {roadMoto} from "./daegu-river.js";

// Side silhouettes in the same scale as the actual fleet. Reuse the normal
// in-game dialog instead of allocating another 3D renderer for the chooser.
const outlines={
  trek:["#c3a984","M1 20H40L43 6H65L79 19L106 20V37H1Z","M45 9H63L75 19H44Z",[19,86],'<path fill="#233746" d="M1 18H40V22H1ZM32 35H74V39H32ZM43 24H50V26H43Z"/><path stroke="#fff9cb" stroke-width="4" d="M97 24H106"/><path stroke="#fc4d3d" stroke-width="4" d="M3 22V31"/>'],
  shuttle:["#42c0a2","M3 37V11Q3 5 12 5H72Q79 5 93 22L104 25Q108 27 108 37Z","M7 10H33V21H7ZM35 10H59V21H35ZM62 10H74L87 21H62Z",[20,87],'<path fill="#fff" d="M4 9Q5 4 12 4H70L77 8H9Z"/><path stroke="#214951" d="M33 23V36H60V22M36 25H41M63 25H68M7 25H32"/><path stroke="#f5463c" stroke-width="3" d="M5 13V28"/><path stroke="#fff9ce" stroke-width="2" d="M92 25L106 27"/>'],
  rally:["#2460cc","M8 37L5 21L17 9H59L79 22L101 24L106 37Z","M11 21L21 12H40V21ZM43 12H58L74 21H43Z",[22,84],'<path fill="#162439" d="M3 8H36L35 11H3ZM5 35H107V39H5Z"/><path fill="#f7f4ed" d="M23 23H41L52 34H36ZM43 23H48L59 34H54Z"/><path stroke="#fa4848" stroke-width="4" d="M8 22L10 28"/><path stroke="#f4ffd5" stroke-width="3" d="M91 25L103 27"/>'],
  apex:["#ffce48","M2 23L29 21Q54 6 80 24L101 29L108 38H5Z","M36 22Q52 11 74 24Z",[20,87],'<path fill="#15273a" d="M1 17H21V20H13V24H8V20H1ZM33 25L61 27L41 36H71V39H30ZM92 36H108V39H95Z"/><path stroke="#fff" stroke-width="2.3" d="M85 26L103 31"/><path stroke="#fd5544" stroke-width="3" d="M4 26H16"/>'],
  bmw:["#337cda","M2 23L19 20L36 10H57L77 21L104 24L108 30V38H2Z","M24 21L38 13H46V21ZM49 13H57L71 21H49Z",[20,87]],
  g80:["#76405d","M1 25Q14 23 31 13Q51 5 77 21L104 24L108 29V38H1Z","M20 22Q31 13 44 13V22ZM47 13Q58 12 72 22Z",[21,86],'<path stroke="#eee" stroke-width="2" d="M94 26H106M94 29H106M7 35H102"/><path stroke="#ff6558" stroke-width="2" d="M2 26H16M2 29H16"/>'],
  suv:["#54c6f8","M4 30 7 11Q8 7 15 7H58Q64 7 68 12L79 22 94 24Q99 25 99 32V39H4Z",
    "M11 11H29V22H9ZM32 11H48V22H32ZM51 11H61L74 22H51Z",[20,80]],
  sedan:["#c5d7ef","M2 32 4 24 19 22 37 12Q42 10 59 10Q64 10 79 22L99 25Q105 26 106 33V38H2Z",
    "M26 22 41 14H49V22ZM52 14H61L74 22H52Z"],
  sport:["#ff7458","M2 29 3 22 30 20 37 22H54L49 12H52L66 22Q94 23 106 31V38H3Z",
    "M52 14 63 22H57ZM34 22 31 14Q35 11 38 16L41 22Z"],
  box:["#608097","M4 14H9V7Q9 4 13 4H64L71 19L96 21Q101 21 101 26V38H9V31H4Z",
    "M13 8H28V20H13ZM31 8H46V20H31ZM49 8H62L67 20H49Z",[25,85]],
  coupe:["#ffc53a","M3 27Q22 22 34 15Q49 8 65 15L79 23Q99 24 106 32V38H3Z",
    "M25 23Q37 16 46 15L49 23ZM49 15Q60 13 75 23H52Z"],
  mini:["#38bed1","M11 24L17 9Q18 6 25 6H60Q66 6 70 11L79 22Q100 22 100 32V38H10Z",
    "M20 11H39V22H16ZM42 11H60L72 22H42Z",[26,82]],
  evy:["#eaece4","M4 23Q8 19 19 17Q48 -4 76 18L87 22Q104 23 106 32V38H4Z","M14 21Q50 -3 78 20L48 22Z",[21,86],'<path fill="none" stroke="#101f31" stroke-width="2" d="M21 16Q49 -3 76 17M46 8L48 21"/><path stroke="#eb544f" stroke-width="3" d="M4 23H16"/><path stroke="#fff" stroke-width="3" d="M94 24L104 27"/>'],
  peak:["#254560","M3 22L12 9Q16 6 29 6H54Q64 6 81 20L98 21Q107 22 107 32V39H3Z","M16 19L22 9H55Q62 9 76 20L49 21Z",[21,87],'<path fill="none" stroke="#9faebb" stroke-width="1.7" d="M13 8L56 6M22 10L23 19M46 8L47 21M30 37H76"/><path stroke="#f74838" stroke-width="3" d="M3 24H15"/><path fill="white" d="M93 24L103 23L106 26H95Z"/><path fill="#0e2436" d="M97 29H107V36H99Z"/>'],
  wagon:["#288b80","M4 22L9 10H58L79 22L102 24L106 29V38H4Z","M9 21L13 12H57L73 22Z",[19,86],'<path stroke="#cdd7e0" stroke-width="2" d="M13 7H52M28 11V21M47 11V21"/><path stroke="#fa5745" stroke-width="4" d="M8 14L5 27H15"/><path stroke="white" stroke-width="3" d="M93 26H104"/>'],
  retro:["#e47733","M3 24L19 20L35 12H52L70 22L105 24V38H3Z","M23 21L37 14H51L64 21Z",[19,86],'<path stroke="#fdf5e2" stroke-width="3" d="M3 29H105M42 14V21"/><path stroke="#b62516" stroke-width="4" d="M3 25H12"/>'],
  gt:["#a9cde0","M2 24Q2 22 8 22C21 21 32 12 48 12C62 11 68 17 80 22Q98 22 106 31Q109 33 107 38L94 40H15L2 36Z",
    "M21 22Q36 15 47 15L49 23ZM50 15Q61 14 74 23H52Z",[22,86],
    `<path fill="#fff" opacity=".22" d="M28 21L40 16L34 22ZM55 15L62 17L57 22H52Z"/>
    <path stroke="#f2fcff" fill="none" d="M4 25C25 20 53 31 83 24Q90 23 95 26"/>
    <path fill="#142c45" opacity=".35" d="M30 33Q52 37 75 29L74 38H31Z"/>
    <path stroke="#223850" stroke-width="1.3" d="M35 26H40M55 27H60M51 24L50 35" opacity=".6"/>
    <path fill="#10283c" d="M31 38L74 35V40H31ZM98 29L106 31L104 37H101L102 32Z"/>
    <path stroke="#ff4b50" stroke-width="2.3" d="M2 24L15 23"/>
    <path fill="#f4ffff" d="M93 26Q101 27 105 31L97 30Z"/>`],
  cross:["#81996c","M6 23L10 10Q10 6 17 6H64Q68 6 71 11L80 20L97 22Q102 23 102 30V38H6Z",
    "M7 21L11 8H68L81 21Z",[22,84],
    `<path fill="#42647b" d="M14 11H29V20H11ZM32 11H48V20H32ZM52 11H66L74 20H52Z"/>
    <path stroke="#acbec7" stroke-width="2" fill="none" d="M18 6L22 2H59L63 6"/>
    <path fill="#fff4dc" d="M7 9Q9 5 15 5H64Q69 5 71 9ZM70 20Q70 17 76 18L77 21H70Z"/>
    <path stroke="#eff7d9" opacity=".8" d="M9 22H97"/>
    <path stroke="#173137" stroke-width="1.6" d="M36 25H41M55 25H60"/>
    <path fill="#172734" d="M5 34H9A13 13 0 0 1 35 35H71A13 13 0 0 1 97 34H103V39H5Z"/>
    <path stroke="#bdcac7" stroke-width="1.5" d="M36 37H70"/>
    <rect fill="#ff6059" x="6" y="22" width="5" height="9" rx="2"/>
    <rect fill="#fff6ce" x="95" y="23" width="6" height="8" rx="3" stroke="#263546" stroke-width="1.5"/>`]
};
function standardTrim(model){
  return `${model==="mini"?'<path fill="#fff9e9" d="M15 10Q15 5 22 5H64L71 10Z"/>':model==="box"?'<path fill="#132130" d="M2 11H10V31H2Z"/><path d="M64 6H14" stroke="#203246" stroke-width="3"/>':""}
    <path stroke="#fff" opacity=".66" d="M8 26H95"/><path stroke="#101d33" opacity=".35" stroke-width="3" d="M8 36H97"/>
    <path stroke="#ff665b" stroke-width="3" d="${model==="mini"||model==="box"?"M11 27H18":"M5 27H13"}"/><path stroke="#fff6cb" stroke-width="3" d="M89 29H98"/>`;
}
export function thumbnail(model,colour,rim=0){
  if(model==="roadMoto")return `<svg aria-hidden="true" viewBox="0 0 110 50" style="width:106px;flex-shrink:0">
    <ellipse cx="54" cy="44" rx="51" ry="3.1" fill="#07182e" opacity=".65"/>
    <g fill="#697986" stroke="#142137" stroke-width="6"><circle cx="22" cy="34" r="10"/><circle cx="88" cy="34" r="10"/></g>
    <path fill="none" stroke="#d8a94f" stroke-width="4" d="M88 34L76 9H69M22 34L52 31"/>
    <path fill="#1b2f41" d="M7 8L45 13L69 16L65 37H48L37 23L15 16Z"/>
    <path fill="#327df6" d="M4 6L30 9L45 16Q58 4 72 14L82 4L92 16L78 21L66 37H55L62 23L20 16Z"/>
    <path fill="none" stroke="#93eff7" stroke-width="2" d="M11 10L50 20L75 15"/>
    <path fill="#fff1ac" d="M82 10H87L92 16L84 15Z"/></svg>`;
  const [base,shell,glass,axles=[20,86],trim]=outlines[model],paint=colour??base;
  const tyres=axles.map(x=>
    '<circle cx="'+x+'" cy="36" r="10" fill="#101f31"/><circle cx="'+x+'" cy="36" r="6.5" stroke="#93a1b2" fill="'+["#bdccda","#303747","#d2a568","#4d5663","#969fac"][rim]+'"/>'+
    (rim?Array.from({length:rim===1?5:9},(_,i)=>'<path d="M'+x+' 36v-6" stroke="'+(rim===1?'#b5c3ce':'#574c3b')+'" stroke-width="1.2" transform="rotate('+(i*(rim===1?72:40))+' '+x+' 36)"/>').join(""):'')+
    '<circle cx="'+x+'" cy="36" r="2" fill="#42627a"/>').join("");
  return `<svg aria-hidden="true" viewBox="0 0 110 50" style="width:106px;flex-shrink:0">
    <ellipse cx="54" cy="44" rx="51" ry="3.1" fill="#07182e" opacity=".65"/>
    <path fill="${paint}" d="${shell}"/><path fill="#16334b" d="${glass}"/>
    ${trim??standardTrim(model)}${tyres}</svg>`;
}
export function chooseCar(done,focusGame){
  chooseRental({id:"daegu-car-choice",tag:"대구 · 무료 대여",title:"렌터카 선택",
    description:"출력과 가속은 대표 트림을 참고한 게임 수치예요. 정차하면 친구도 동승할 수 있어요.",
    fleet:{roadMoto,...carSpecs},icon:thumbnail},done,focusGame);
}
export function chooseRental({id,tag,title,description,fleet,icon},done,focusGame){
  if(document.getElementById(id))return;
  const dialog=document.createElement("dialog");dialog.className="dv-dialog";
  dialog.id=id;dialog.setAttribute("aria-labelledby",id+"-title");
  dialog.innerHTML=`<div class="dv-head"><div><span class="dv-tag">${tag}</span><h2 id="${id}-title">${title}</h2></div>
    <button class="dv-close" type="button" aria-label="닫기">×</button></div>
    <p class="dv-description">${description}</p><div class="dv-list"></div>`;
  dialog.querySelector(".dv-close").onclick=()=>dialog.close();
  for(const [model,spec] of Object.entries(fleet)){
    const b=document.createElement("button");b.className="dv-action";b.type="button";b.dataset.model=model;
    b.style.cssText="width:100%;justify-content:flex-start;text-align:left;white-space:normal;min-height:68px";
    const detail=spec.gears?`<br>${spec.engine} ${spec.gears.length}단<br>${spec.ps} PS · 0–100 ${spec.hundred}초`:"";
    b.innerHTML=icon(model)+`<span>${spec.name}<small style="display:block;margin:4px 0 0">${spec.capacity??spec.seats.length}인승 · ${spec.kph} km/h${detail}</small></span>`;
    b.onclick=()=>{dialog.close();done(model);};
    dialog.querySelector(".dv-list").append(b);
  }
  dialog.addEventListener("close",()=>{dialog.remove();focusGame();},{once:true});
  document.body.append(dialog);dialog.showModal();
}
