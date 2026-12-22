// Projected metres. The bus lay-by is on the last public access road.
// Keep the crest shared by the terrain and server-side roof validation
// without making room or movement code load the entire west geometry.
export const crestLevel=-23.35;
export const westParking={x:-11541.75,z:3195.99,name:"강정보 디아크 주차장"};
export const serviceStations=[
  [-9266.19,1977.06,"성서 서쪽"],[-9205.54,1980.39,"성서 동쪽"],
  [-8050.78,1955.67,"산단 동쪽"],[-8080.76,1952.56,"산단 서쪽"],[-7007.79,2125.22,"이곡"]
].map(([x,z,name])=>({x,z,name:name+" 주유소",radius:18}));
