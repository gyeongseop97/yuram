import {apparel,catalog,owned} from "./fashion.js";
import {garmentColors,LOOK_OPTIONS} from "./look-options.js";
import {won} from "./economy.js";

const hairSwatches=[null,"#201f25","#38252a","#775439","#914b33","#a94023","#c78739","#f4cf8b","#998e8c","#673361","#f295ac"];
const hairNames=["기본","블랙","다크 브라운","브라운","밤색","적갈색","허니","블론드","애쉬","플럼","핑크"];
const dyeNames=["기본","아이보리","차콜","블루 그레이","네이비","하늘","민트","청록","세이지","노랑","카멜","레드","로즈","라벤더","브라운"];
const $=id=>document.getElementById("fit-"+id);
const button=(label,fn)=>{
  const el=document.createElement("button");el.type="button";el.textContent=label;el.onclick=fn;return el;
};
const yes=(el,b)=>el.setAttribute("aria-pressed",String(!!b));
const sets=["shorts","dress","hanbok","overalls"];
function normalized(look){
  const legacy=["coat","puffer","varsity","jacket"].includes(look.outfit);
  return {...look,outer:legacy&&(!look.outer||look.outer==="auto")?look.outfit:
    !look.outer||look.outer==="auto"?"none":look.outer,outfit:legacy?"tee":look.outfit};
}
export function checkCloset(look,state){
  const patch={};
  for(const item of catalog)if(look[item.slot]===item.id&&!owned(state,item)){
    patch[item.slot]=({headwear:"none",back:"none",outer:"none",shoes:"auto",outfit:"tee",hair:"short",pants:"straight"})[item.slot];
  }
  return patch;
}

export function bindFitting({state,send,me,session,world,apply,toast}){
  const dialog=$("room"),portrait=$("preview");
  let shop,look,section,yaw,drag,redraw=0,busy=false,uncover=false;
  const pending=()=>catalog.filter(p=>look[p.slot]===p.id&&!owned(state(),p));
  const preview=()=>{
    if(redraw)return;
    redraw=requestAnimationFrame(()=>{
      redraw=0;
      if(!dialog.open)return;
      const hair=section==="hair",layer=hair?"headwear":"outer";
      $("layer").hidden=!(hair||section==="outfit")||look[layer]==="none";
      $("layer").textContent=(hair?"모자":"외투")+(uncover?" 함께 보기":" 숨기기");
      const view=uncover?{...look,[layer]:"none"}:look;
      world()?.previewWalker(portrait,{...me,look:view,nickname:session()?.nickname,coat:session()?.coat},yaw,hair||section==="headwear");
    });
  };
  function dyes(){
    const kind=apparel[section].color;
    const wrap=$("colors");wrap.replaceChildren();wrap.hidden=!kind;
    if(!kind)return;
    const hair=kind==="hairColor";
    const keys=hair?LOOK_OPTIONS.hairColor:garmentColors;
    keys.forEach((value,i)=>{
      const chip=button("",()=>{
        if(busy)return;
        look[kind]=value;dyes();preview();receipt();
      });
      chip.dataset.color=value;
      chip.title=hair?hairNames[i]:dyeNames[i];
      chip.setAttribute("aria-label",chip.title);
      chip.style.setProperty("--swatch",i?(hair?hairSwatches[i]:value):"linear-gradient(135deg,#f3eae1 47%,#ed7455 48% 54%,#f3eae1 55%)");
      yes(chip,look[kind]===value);
      wrap.append(chip);
    });
  }
  function receipt(){
    const items=pending(),total=items.reduce((s,p)=>s+p.price,0);
    $("cash").textContent=won(state().cash);
    $("confirm").disabled=busy||total>state().cash;
    $("confirm").textContent=total>state().cash?"잔액 부족":total?won(total)+" 구매 · 적용":"적용하기";
    const help=section==="headwear"&&me.plushHead||section==="back"&&me.plushBack?
      "겹쳐 착용한 인형은 가방에서 벗을 수 있어요.":section==="pants"&&sets.includes(look.outfit)?
      "바지를 고르면 세트 대신 기본 티셔츠를 입어요.":"무료로 색을 바꾸고 다시 입을 수 있어요.";
    const note=uncover&&section==="outfit"&&look.outer!=="none"?"미리보기에서만 외투를 숨겼어요.":help;
    $("receipt").textContent=items.length?items.map(p=>p.name).join(" · "):note;
    for(const b of $("tabs").children){
      b.toggleAttribute("data-new",items.some(p=>p.slot===b.dataset.slot));
    }
  }
  function show(slot){
    if(busy)return;
    section=slot;
    for(const b of $("tabs").children)yes(b,b.dataset.slot===slot);
    yaw=slot==="back"?160:8;
    uncover=slot==="outfit"||slot==="hair";
    const list=$("choices");list.replaceChildren();
    for(const item of catalog.filter(p=>p.slot===slot)){
      if(!shop&&!owned(state(),item))continue;
      const pick=button(item.name,()=>{
        if(busy)return;
        look[slot]=item.id;
        if(slot==="pants"&&sets.includes(look.outfit))look.outfit="tee";
        if(slot==="outfit"&&sets.includes(item.id)){
          look.outer="none";
          look.pants=normalized(me.look).pants;
        }
        if(slot==="outer"&&item.id!=="none"&&sets.includes(look.outfit))look.outfit="tee";
        for(const sibling of list.children)yes(sibling,sibling===pick);
        preview();receipt();
      });
      pick.dataset.design=item.id;
      const cost=document.createElement("small");
      cost.textContent=!item.price?"기본":owned(state(),item)?"보유":won(item.price);
      pick.append(cost);yes(pick,item.id===look[slot]);list.append(pick);
    }
    list.scrollTop=0;dyes();receipt();preview();
  }
  function open(site){
    if(!state()||!world())return toast("지갑과 캐릭터를 불러오는 중이에요.");
    shop=site;look=normalized(me.look);
    const salon=shop?.kind==="hair";
    $("title").textContent=shop?.name??"내 옷장";
    $("location").textContent=shop?shop.district+"  /  "+(salon?"미용실":"옷가게"):"무료 · 구매한 디자인";
    const tabs=$("tabs");tabs.replaceChildren();
    for(const [slot,piece] of Object.entries(apparel)){
      if(shop&&(slot==="hair")!==salon)continue;
      const b=button(piece.label,()=>show(slot));b.dataset.slot=slot;tabs.append(b);
    }
    tabs.hidden=salon;
    dialog.showModal();show(salon?"hair":"outfit");
  }
  $("confirm").onclick=async()=>{
    const buy=pending();
    if(busy||!dialog.open)return;
    if(buy.length&&(!shop||buy.some(p=>p.store!==shop.kind)))return;
    if(buy.length){
      busy=true;receipt();
      const ok=await send({type:"fashionBuy",skus:buy.map(p=>p.sku)});
      busy=false;
      if(!ok){receipt();$("receipt").textContent="매장 위치와 잔액을 확인하고 다시 시도해 주세요.";return;}
    }
    apply(shop?.kind==="hair"?{hair:look.hair,hairColor:look.hairColor}:look);dialog.close();
    toast(buy.length?buy.length+"종을 구매해 옷장에 보관했어요.":"새로운 모습으로 바꿨어요.");
  };
  $("reset").onclick=()=>{if(!busy){look=normalized(me.look);show(section);}};
  $("close").onclick=()=>{if(!busy)dialog.close();};
  dialog.oncancel=e=>{if(busy)e.preventDefault();};
  $("turn").onclick=()=>{yaw=(yaw+180)%360;preview();};
  $("layer").onclick=()=>{uncover=!uncover;preview();receipt();};
  portrait.onpointerdown=e=>{drag={id:e.pointerId,x:e.clientX,yaw};portrait.setPointerCapture(e.pointerId);};
  portrait.onlostpointercapture=()=>{drag=null;};
  portrait.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    yaw=drag.yaw-(e.clientX-drag.x)*1.45;preview();
  };
  return {open};
}
