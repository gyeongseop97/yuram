const colours=[0x527c77,0xc76a59,0x6f78ac,0xa97d4b,0x6c864e,0xb67691,0x537d9b];
export function residentAppearance(serial){
  return {coat:colours[serial%colours.length],character:serial%2?"woman":"man",
    look:{hair:["short","part","bun","bob"][serial%4],outfit:["tee","puffer","coat","overalls","hanbok"][serial%5],eyes:serial%3?"soft":"round"}};
}
