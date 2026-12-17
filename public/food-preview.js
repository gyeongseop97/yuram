import {foodHint} from "./food-effects.js";

// Add only when building a row. Equipment keeps its existing label and height.
export function appendFoodHint(container,kind){
  const text=foodHint(kind);
  if(!text)return;
  const hint=document.createElement("small");
  hint.className="food-hint";
  hint.textContent=text;
  container.append(hint);
}
