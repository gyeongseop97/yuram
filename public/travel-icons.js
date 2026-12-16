// Inventory art uses a common stroke and a 32-unit canvas for both bag and belt.
const art={
  coffee:'<path fill="#ebfcff" d="M5 11h20l-2 12q-1 4-8 4t-8-4z"/><path d="M25 13q9 0 1 8h-2" fill="none" stroke="#edfaff" stroke-width="3"/><ellipse cx="15" cy="11" rx="10" ry="4" fill="#a75d34"/><path d="M10 12q4-4 9-1M12 6l-1-3m7 3 1-3" fill="none" stroke="#ffe3b2"/>',
  fishingRod:'<path d="M7 25Q15 2 25 4" stroke="#ffbd66" stroke-width="3" fill="none"/><path d="M25 5v17q0 6-5 2l-1-3" fill="none" stroke="#e6faff"/><path d="M5 29l5-10" stroke="#89e2ff" stroke-width="4"/><circle cx="13" cy="22" r="4" fill="#53baf6"/><circle cx="13" cy="22" r="1" fill="#fff"/><path d="M23 14h4v5h-4z" fill="#ff705e"/>',
  surfboard:'<g transform="rotate(35 16 16)"><path d="M16 1Q5 10 11 29l5 2 5-2Q27 10 16 1Z" fill="#59d7ec"/><path d="M10 13l12-4v6l-12 4z" fill="#fff"/><path d="M10 20l12-4v4l-11 4z" fill="#ff9562"/><path d="M16 2v27" stroke="#ffffff80"/></g>',
  paraglider:'<path d="M3 13l12 13 13-13M11 10l5 16 5-16" stroke="#c0e4ff" fill="none"/><path d="M1 15C1-2 31-2 31 15Q16 6 1 15" fill="#ff875e"/><path d="M10 11Q12 0 16 3q4-2 6 8" fill="#ffeaa2"/><circle cx="16" cy="25" r="3" fill="#8eefff"/>',
  riceCake:'<g transform="rotate(-40 16 16)"><path d="M16 5v25" stroke="#e3b078" stroke-width="3"/><circle cx="16" cy="21" r="5.4" fill="#86dba5"/><circle cx="16" cy="13.7" r="5.4" fill="#fff3d5"/><circle cx="16" cy="6" r="5.4" fill="#ffa3af"/></g>',
  cake:'<path d="M4 14l16-7 8 8v11H4z" fill="#ffe598"/><path fill="#fff9eb" d="M4 14l16-7 8 8v2H4zM4 20h24v3H4z"/><path d="M15 8q4-9 8 0l-3 4z" fill="#ff6054"/>',
  sparkler:'<path d="M6 29l12-17" stroke="#c4deee" stroke-width="2"/><path d="M18 1l2 8 8-5-6 7 9 2-9 2 5 7-8-5-2 8-2-9-9 3 7-6-9-4 10 1-4-8 7 6z" fill="#ffbb55"/><circle cx="18" cy="12" r="4" fill="#fffada"/>',
  highball:'<path d="M6 6h20l-3 22H9z" fill="#c1f1ff"/><path d="M8 12h16l-2 13H10z" fill="#faae42"/><circle cx="23" cy="8" r="6" fill="#ffe267"/><path d="M10 11l7 2-2 7-6-2zm6 8 6-3 1 6-5 1" fill="#fff8cd"/>',
  churu:'<g transform="rotate(28 16 16)"><path d="M11 2h10v28H11z" fill="#fe8182"/><path d="M11 5h10v3H11zm0 19h10v3H11z" fill="#fff2ca"/><circle cx="16" cy="16" r="4" fill="#ffffea"/></g>',
  triangleRice:'<path d="M12 6q4-5 8 0l10 17q1 5-5 5H7q-6 0-5-5z" fill="#fff6dd"/><path fill="#284857" d="M10 17h12v11H10z"/><path d="M15 10l2-1m3 4 1-1" stroke="#d9be85"/>'
};
export function drawItemIcon(node,kind,fallback){
  node.dataset.item=kind;
  if(Object.hasOwn(art,kind)){
    node.innerHTML='<svg viewBox="0 0 32 32" width="26" height="26" stroke="#31261855" stroke-width="1" stroke-linejoin="round" stroke-linecap="round">'+art[kind]+'</svg>';
  }else node.textContent=fallback;
}
