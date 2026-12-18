import * as T from "three";
import {previewSamples} from "./edge-quality.js";
import {buildHomePiece} from "./home-scene.js";
import {loadFurniture} from "./kaykit-furniture.js";
import {baseKinds,pieces} from "./home-layout.js";
import {furnishings,properties,styles} from "./economy-trade.js";
import {won} from "./economy.js";

// This module itself loads only when the catalogue opens. Its thumbnails
// are cached after one render, so let the furniture finish loading first.
await loadFurniture();

const details={
  sofa:"친구와 나란히 앉을 수 있는 2인용 소파",
  table:"커피와 책이 놓인 낮은 원목 테이블",
  bed:"폭신한 베개와 담요를 갖춘 침대",
  lamp:"은은한 빛이 감도는 주름 갓 스탠드"
};
const catalogue=[...furnishings,...baseKinds.map(kind=>({
  kind,name:pieces[kind].name,detail:details[kind],included:true
}))];

// MSAA resolves coverage to premultiplied linear RGB. Canvas ImageData needs
// straight sRGB, including along transparent silhouettes and under the legs.
const decode=Float32Array.from({length:256},(_,i)=>{
  const c=i/255;
  return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
});
const encode=Uint8ClampedArray.from({length:4097},(_,i)=>{
  const c=i/4096;
  return 255*(c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055);
});
function straightenEdges(data){
  for(let i=0;i<data.length;i+=4){
    const alpha=data[i+3];
    if(!alpha||alpha===255)continue;
    const scale=4096*255/alpha;
    for(let j=i;j<i+3;j++)data[j]=encode[Math.min(4096,Math.round(decode[data[j]]*scale))];
  }
}

// One shared render target per size. No second WebGL context or animation loop:
// only the selected angle and each small thumbnail are rendered.
function showroom(renderer,style,samples){
  const stage=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,30);
  const key=new T.DirectionalLight(0xffe4c7,1.89),rim=new T.DirectionalLight(0xfff9ed,1.05);
  key.position.set(4,7,5);rim.position.set(-3,4,-6);
  stage.add(new T.HemisphereLight(0xf7faff,0xdbbca6,1.93),key,rim);
  const models=new Map(),frames=new Map();
  function show(canvas,kind,angle){
    let model=models.get(kind);
    if(!model){
      model=buildHomePiece(kind,style);
      // The contact shadow is wider than the actual footprint.
      const bounds=new T.Box3().setFromObject(model.children[0]);
      model.userData.center=bounds.getCenter(new T.Vector3());
      model.userData.bounds=bounds;
      models.set(kind,model);
    }
    const {width,height}=canvas,context=canvas.getContext("2d");
    if(!context)return;
    let frame=frames.get(width);
    if(!frame){
      const target=new T.WebGLRenderTarget(width,height,{samples,resolveDepthBuffer:false});
      target.texture.colorSpace=T.SRGBColorSpace;
      frame={target,pixels:new Uint8Array(width*height*4),image:context.createImageData(width,height)};
      frames.set(width,frame);
    }
    const {center,bounds}=model.userData;
    camera.position.set(Math.sin(angle)*7,kind==="rug"?10:3.43,Math.cos(angle)*7).add(center);
    camera.lookAt(center);camera.updateMatrixWorld();
    const size=bounds.clone().applyMatrix4(camera.matrixWorldInverse).getSize(new T.Vector3());
    const aspect=width/height,half=.574*Math.max(size.y,size.x/aspect);
    camera.top=half;camera.bottom=-half;camera.left=-half*aspect;camera.right=half*aspect;
    camera.updateProjectionMatrix();
    const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha?.()??1;
    const previousColor=renderer.getClearColor?.(new T.Color());
    stage.add(model);
    try{
      if(previousColor)renderer.setClearColor(0x000000,0);
      else renderer.setClearAlpha?.(0);
      renderer.setRenderTarget(frame.target);
      renderer.render(stage,camera);
      renderer.readRenderTargetPixels(frame.target,0,0,width,height,frame.pixels);
    }finally{
      stage.remove(model);
      renderer.setRenderTarget(previous);
      if(previousColor)renderer.setClearColor(previousColor,alpha);
      else renderer.setClearAlpha?.(alpha);
    }
    const stride=width*4;
    for(let y=0;y<height;y++){
      const from=(height-1-y)*stride;
      frame.image.data.set(frame.pixels.subarray(from,from+stride),y*stride);
    }
    straightenEdges(frame.image.data);
    context.putImageData(frame.image,0,0);
  }
  function dispose(){
    for(const {target} of frames.values())target.dispose();
    for(const item of models.values())item.traverse(node=>{
      node.geometry?.dispose();node.material?.dispose();
    });
    models.clear();frames.clear();
  }
  return {show,dispose};
}

const svg=paths=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths+'"/></svg>';
const mark=svg("M3 13V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v6M6 13a2.5 2.5 0 1 0-5 0v3a3 3 0 0 0 3 3h16a3 3 0 0 0 3-3v-3a2.5 2.5 0 1 0-5 0v2H6zM5 19v2M19 19v2");
const rotate=svg("M6.5 10C3.8 10.9 2 12.1 2 14c0 3 4.5 5 10 5s10-2 10-5c0-2.8-4-4.9-9.4-5M16 5l-4 4 4 4");
const coin=svg("M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M6.5 8l2.7 8L12 8l2.8 8 2.7-8M6 11.5h12");
const action=(label,fn,primary=false)=>{
  const button=document.createElement("button");
  button.type="button";button.textContent=label;button.onclick=fn;
  if(primary)button.className="fs-primary";
  return button;
};

export function openFurnitureShop({shop,state,city,send,renderer,openHouse,toast}){
  if(document.getElementById("furniture-shop"))return;
  const property=properties[city],home=()=>state()?.homes?.[city];
  if(!state()||!property){toast("지갑을 불러온 후 다시 시도해 주세요.");return;}
  const samples=previewSamples(renderer);
  const style=home()?.style??property.style,stage=showroom(renderer,style,samples);
  const dialog=document.createElement("dialog");
  dialog.id="furniture-shop";
  dialog.setAttribute("aria-labelledby","fs-name");
  dialog.innerHTML=`
    <div class="fs-head">
      <span class="fs-mark">${mark}</span>
      <div><span class="fs-district"></span><h2 id="fs-name"></h2></div>
      <span class="fs-wallet">${coin}<strong></strong></span>
      <button class="fs-close" aria-label="가구점 닫기" type="button">${svg("M5 5l14 14M5 19 19 5")}</button>
    </div>
    <div class="fs-body">
      <div class="fs-focus">
        <div class="fs-stage">
          <div class="fs-info"><span class="fs-style"></span><span class="fs-size"></span></div>
          <canvas width="${samples?704:832}" height="${samples?488:576}" role="img"></canvas>
          <div class="fs-turns">
            <button type="button" class="fs-left" aria-label="왼쪽으로 돌리기">${rotate}</button>
            <button type="button" class="fs-front">정면</button>
            <button type="button" class="fs-right" aria-label="오른쪽으로 돌리기">${rotate}</button>
          </div>
        </div>
        <div class="fs-info fs-title"><strong></strong><span></span></div>
        <p class="fs-detail"></p>
      </div>
      <div class="fs-list" role="group" aria-label="판매 가구와 기본 가구"></div>
    </div>
    <div class="fs-footer">
      <span class="fs-message" role="status"></span><div class="fs-actions"></div>
    </div>`;
  const find=selector=>dialog.querySelector(selector);
  const list=find(".fs-list"),canvas=find(".fs-stage canvas"),actions=find(".fs-actions"),message=find(".fs-message");
  find("#fs-name").textContent=shop.name;
  find(".fs-district").textContent=shop.district||property.city;
  find(".fs-style").textContent="3D · "+styles[style]+" 색상";
  const cards=new Map(),defaultAngle=.51;
  let item=catalogue[0],angle=defaultAngle,confirming=false,busy=false,frame=0;
  function renderPreview(){
    stage.show(canvas,item.kind,angle);
    canvas.setAttribute("aria-label",item.name+" 3D 미리보기");
  }
  function goHome(){
    dialog.close();
    openHouse();
  }
  function refresh(note=""){
    const wallet=state(),house=home(),owned=kind=>house?.furniture.includes(kind);
    find(".fs-wallet strong").textContent=won(wallet?.cash??0);
    for(const choice of catalogue){
      const card=cards.get(choice.kind),bought=owned(choice.kind);
      card.setAttribute("aria-pressed",String(item===choice));
      card.classList.toggle("fs-owned",!!bought);
      card.querySelector("small").textContent=choice.included?"기본 제공":bought?"보유 중":won(choice.price);
      card.disabled=busy;
    }
    const {w,d}=pieces[item.kind];
    find(".fs-size").textContent=Math.round(w*100)+" × "+Math.round(d*100)+" cm";
    find(".fs-title strong").textContent=item.name;
    find(".fs-title span").textContent=item.included?"기본 제공":won(item.price);
    find(".fs-detail").textContent=item.detail;
    actions.replaceChildren();
    if(busy){
      message.textContent="가구를 집에 배치하고 있어요.";
    }else if(!house){
      message.textContent="이 도시에 집을 마련하면 가구를 구입할 수 있어요.";
      actions.append(action("집 둘러보기",goHome,true));
    }else if(item.included||owned(item.kind)){
      message.textContent=note||property.name+"에 배치된 가구예요.";
      actions.append(action("내 집 보기",goHome,true));
    }else if(wallet.cash<item.price){
      message.textContent=note||"현금 "+won(item.price-wallet.cash)+"이 더 필요해요.";
      const buy=action("잔액 부족");buy.disabled=true;actions.append(buy);
    }else if(confirming){
      message.textContent=item.name+" 구입 후 잔액 "+won(wallet.cash-item.price);
      const cancel=action("취소",()=>{confirming=false;refresh();});
      const confirm=action("구매 확정",purchase,true);
      confirm.id="furniture-confirm";actions.append(cancel,confirm);
      cancel.focus({preventScroll:true});
    }else{
      message.textContent=note||property.name+"에 바로 배치돼요.";
      const buy=action(won(item.price)+" 구매",()=>{confirming=true;refresh();},true);
      buy.id="furniture-buy";actions.append(buy);
    }
  }
  async function purchase(){
    if(busy||!confirming)return;
    busy=true;confirming=false;refresh();
    try{
      const ok=await send({type:"homeFurnish",city,kind:item.kind});
      if(dialog.open){
        busy=false;
        refresh(ok?"구매 완료 · 집에서 위치를 바꿀 수 있어요.":"구매하지 못했어요. 잔액과 배치 공간을 확인해 주세요.");
      }
    }catch{
      if(dialog.open){busy=false;refresh("연결이 끊겼어요. 지갑에서 거래 내역을 확인해 주세요.");}
    }
  }
  for(const choice of catalogue){
    const card=action("",()=>{
      if(busy)return;
      item=choice;angle=defaultAngle;confirming=false;
      refresh();renderPreview();
    });
    card.dataset.kind=choice.kind;
    card.innerHTML='<canvas width="208" height="126" aria-hidden="true"></canvas><span></span><small></small>';
    card.querySelector("span").textContent=choice.name;
    list.append(card);cards.set(choice.kind,card);
  }
  find(".fs-left").onclick=()=>{angle-=Math.PI/4;renderPreview();};
  find(".fs-right").onclick=()=>{angle+=Math.PI/4;renderPreview();};
  find(".fs-front").onclick=()=>{angle=0;renderPreview();};
  find(".fs-close").onclick=()=>dialog.close();
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.onclose=()=>{
    cancelAnimationFrame(frame);
    stage.dispose();
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
  refresh();renderPreview();
  let next=0;
  function thumbnail(){
    if(!dialog.open)return;
    const {kind}=catalogue[next++];
    stage.show(cards.get(kind).querySelector("canvas"),kind,defaultAngle);
    if(next<catalogue.length)frame=requestAnimationFrame(thumbnail);
  }
  frame=requestAnimationFrame(thumbnail);
  return dialog;
}
