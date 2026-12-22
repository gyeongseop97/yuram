import {chooseRental} from "./daegu-car-choice.js";
import {riverFleet} from "./daegu-river.js";

const silhouettes={
  cart:`<path stroke="#a9cad5" stroke-width="3" d="M20 34V8H72L82 31"/>
    <path fill="#fff5dd" d="M10 6Q10 4 16 4H75Q82 4 82 9H10ZM18 18H22V26H38V30H18ZM46 18H50V26H66V30H46Z"/>
    <path fill="#17b5ae" d="M9 25H21V32H71L76 24H90Q95 24 96 29L98 38H9Z"/>
    <path fill="#fff1a3" d="M90 27H95L96 31H90Z"/>`,
  formula:`<path fill="#141d2a" d="M12 11H18L24 33H86L105 37V40H10ZM40 26V16Q53 13 63 28Z"/>
    <path fill="#f43f37" d="M4 9H25V15H4ZM16 28L33 14H44L47 23L58 26L63 23L101 34L104 38H12Z"/>
    <path fill="#fff3d8" d="M24 24L40 21L55 30L79 32L61 34L38 32ZM90 33H106V38H90Z"/>`,
  moto:`<path stroke="#dda64c" stroke-width="4" d="M80 10L91 34M16 34L46 32M29 16L49 34"/>
    <path fill="#182435" d="M9 10L48 15Q64 2 73 14L65 36H45L34 20L11 15Z"/>
    <path fill="#3473eb" d="M5 8L37 12L49 17Q67 6 72 14L83 5L92 17L78 20L67 37H55L61 24L26 18L6 12Z"/>
    <path stroke="#65e8e4" stroke-width="3" d="M20 13L51 21L81 14"/><path fill="#ffecab" d="M83 12H89L93 17H87Z"/>`,
  tandem:`<g stroke-linecap="round" stroke-linejoin="round">
    <path stroke="#4cdac7" stroke-width="3" d="M16 34L31 19L40 35H63L76 18H32M40 34L51 19L63 34M76 18L92 34"/>
    <path stroke="#ebf3f6" stroke-width="2" d="M32 20L29 14M52 20L49 14M76 20L74 10H81M43 10H49L46 18"/>
    <path stroke="#edb35a" stroke-width="4" d="M24 13H33M44 13H53"/></g>`
};
function profile(kind){
  const cycle=kind==="tandem",radius=kind==="cart"?8.8:10.8;
  const wheels=(kind==="cart"?[24,81]:[16,92]).map(x=>
    `<circle cx="${x}" cy="34" r="${radius}" fill="${cycle?"none":"#111f2f"}" stroke="#a1bbca" stroke-width="1.25"/>
    <circle cx="${x}" cy="34" r="${cycle?2:5.8}" fill="#304055" stroke="${kind==="formula"?"#f4af33":"#c3dae6"}" stroke-width="1.5"/>
    <circle cx="${x}" cy="34" r="1.7" fill="#cee5ed"/>`).join("");
  return `<svg viewBox="0 0 110 50" aria-hidden="true" style="width:clamp(60px,20vw,99px);flex-shrink:0" fill="none">
    <ellipse cx="54" cy="44" rx="51" ry="3" fill="#07182e" opacity=".68"/>${silhouettes[kind]}${wheels}</svg>`;
}
export function chooseRiver(done,focusGame){
  chooseRental({id:"daegu-river-choice",tag:"강정보 · 무료 대여",title:"강변 탈것 선택",
    description:"함께 탈 친구는 멈춘 탈것 옆에서 ‘동승하기’를 누르세요.",
    fleet:riverFleet,icon:profile},done,focusGame);
}
