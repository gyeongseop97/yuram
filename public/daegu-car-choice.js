import {carSpecs} from "./daegu-car.js";

// Side silhouettes in the same scale as the actual fleet. Reuse the normal
// in-game dialog instead of allocating another 3D renderer for the chooser.
const outlines={
  suv:["#54c6f8","M4 30 7 11Q8 7 15 7H58Q64 7 68 12L79 22 94 24Q99 25 99 32V39H4Z",
    "M11 11H29V22H9ZM32 11H48V22H32ZM51 11H61L74 22H51Z"],
  sedan:["#c5d7ef","M2 32 4 24 19 22 37 12Q42 10 59 10Q64 10 79 22L99 25Q105 26 106 33V38H2Z",
    "M26 22 41 14H49V22ZM52 14H61L74 22H52Z"],
  sport:["#ff7458","M2 29 3 22 30 20 37 22H54L49 12H52L66 22Q94 23 106 31V38H3Z",
    "M52 14 63 22H57ZM34 22 31 14Q35 11 38 16L41 22Z"]
};
export function thumbnail(model,colour,rim=0){
  const [base,shell,glass]=outlines[model],paint=colour??base;
  const tyres=[20,model==="suv"?80:86].map(x=>
    '<circle cx="'+x+'" cy="36" r="10" fill="#101f31"/><circle cx="'+x+'" cy="36" r="6.5" stroke="#93a1b2" fill="'+["#bdccda","#303747","#d2a568"][rim]+'"/>'+
    (rim?Array.from({length:rim===1?5:9},(_,i)=>'<path d="M'+x+' 36v-6" stroke="'+(rim===1?'#b5c3ce':'#574c3b')+'" stroke-width="1.2" transform="rotate('+(i*(rim===1?72:40))+' '+x+' 36)"/>').join(""):'')+
    '<circle cx="'+x+'" cy="36" r="2" fill="#42627a"/>').join("");
  return `<svg aria-hidden="true" viewBox="0 0 110 50" style="width:clamp(64px,21vw,106px);flex-shrink:0">
    <ellipse cx="54" cy="44" rx="51" ry="3.1" fill="#07182e" opacity=".65"/>
    <path fill="${paint}" d="${shell}"/><path fill="#16334b" d="${glass}"/>
    <path stroke="#fff" opacity=".66" d="M8 26H95"/><path stroke="#101d33" opacity=".35" stroke-width="3" d="M8 36H97"/>
    <path stroke="#ff665b" stroke-width="3" d="M5 27H13"/><path stroke="#fff6cb" stroke-width="3" d="M89 29H98"/>
    ${tyres}</svg>`;
}
export function chooseCar(done,focusGame){
  const dialog=document.createElement("dialog");dialog.className="dv-dialog";
  dialog.id="daegu-car-choice";dialog.setAttribute("aria-labelledby","rental-title");
  dialog.innerHTML=`<div class="dv-head"><div><span class="dv-tag">대구 · 무료 대여</span><h2 id="rental-title">렌터카 선택</h2></div>
    <button class="dv-close" type="button" aria-label="닫기">×</button></div>
    <p class="dv-description">친구는 정차한 차 옆에서 ‘동승하기’를 누르면 돼요.</p><div class="dv-list"></div>`;
  dialog.querySelector(".dv-close").onclick=()=>dialog.close();
  for(const [model,spec] of Object.entries(carSpecs)){
    const b=document.createElement("button");b.className="dv-action";b.type="button";b.dataset.model=model;
    b.style.cssText="width:100%;justify-content:flex-start;text-align:left;white-space:normal;min-height:68px";
    b.innerHTML=thumbnail(model)+`<span>${spec.name}<small style="display:block;margin:4px 0 0">${spec.capacity}인승 · ${spec.kph} km/h</small></span>`;
    b.onclick=()=>{dialog.close();done(model);};
    dialog.querySelector(".dv-list").append(b);
  }
  dialog.addEventListener("close",()=>{dialog.remove();focusGame();},{once:true});
  document.body.append(dialog);dialog.showModal();
}
