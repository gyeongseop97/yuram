import {coastPoint,gyeongjuPoint,daeguPoint} from "./region-coordinates.js";

// The doorway and the public interaction point are computed from the very same
// outward normal. The six regional edges are in their original surveyed metres.
function place(kind,name,district,wall,nx,nz,setback=2.05){
  const yaw=Math.atan2(nx,nz);
  return {kind,name,district,wall,yaw,x:wall.x+Math.sin(yaw)*setback,y:wall.y+Math.cos(yaw)*setback,
    heading:(360-yaw*180/Math.PI)%360};
}
function seoul(kind,name,y){
  return place(kind,name,"세종대로",{x:543.4,y},-1,0,2.8);
}
function edge(city,district,kind,name,[x,z],[u,v]){
  return place(kind,name,district,city({x:(x+u)/2,z:(z+v)/2}),z-v,u-x);
}
const beach=(...args)=>edge(coastPoint,"영일대 해안로",...args);
const alley=(...args)=>edge(gyeongjuPoint,"황리단길 골목",...args);
export const shops={
  seoul:[
    seoul("fashion","정동 옷장",30),
    seoul("hair","한결 헤어",44),
    seoul("furniture","세종 가구",58)
  ],
  // Pohang blocks 254, 257 and 255. Use the sea-facing wall, not the existing side doors.
  pohang:[
    beach("fashion","파도 옷장",[11,-282],[15,-293]),
    beach("hair","윤슬 헤어",[17,-296],[23,-310]),
    beach("furniture","물결 가구",[25,-314],[28,-321])
  ],
  // Two facing façades and a third along Poseok-ro 1095beon-gil. Their
  // opposite elevations keep their existing entrances onto the main streets.
  daegu:[
    place("fashion","반달 옷장","동성로",daeguPoint({x:-7,z:12}),1,0),
    place("hair","교차로 헤어","동성로",daeguPoint({x:-8,z:28}),1,0),
    place("furniture","나무집 가구","동성로",daeguPoint({x:-9.5,z:46}),1,0)
  ],
  gyeongju:[
    alley("fashion","달빛 옷장",[-223.4,-352],[-208.3,-355.9]),
    alley("hair","소담 헤어",[-208.1,-345.8],[-219.8,-341.6]),
    alley("furniture","월성 가구",[-200.4,-323.6],[-209.2,-320.3])
  ]
};
