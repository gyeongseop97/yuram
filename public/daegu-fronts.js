// Surveyed edges in local metres. Endpoints run left to right from the
// pavement. The sign, interactive doorway and approach share this frame.
function front(footprint,kind,name,[x,z],[u,v],setback=2.05){
  const span=Math.hypot(v-z,u-x),nx=(z-v)/span,nz=(u-x)/span;
  const wall={x:(x+u)/2,z:(z+v)/2},yaw=Math.atan2(nx,nz);
  return {footprint,kind,name,wall,nx,nz,yaw,span,
    access:{x:wall.x+nx*setback,z:wall.z+nz*setback,heading:(360-yaw*180/Math.PI)%360}};
}
export const retail=[
  // Dongseong-ro 25 and Dongseong-ro 6-gil 12-13, with fictional shop names.
  front(6280,"fashion","반달 옷장",[-22.3,-29],[-17.5,-35.8]),
  front(9888,"hair","교차로 헤어",[-10.5,30.3],[-9.7,19.9]),
  front(9890,"furniture","나무집 가구",[-12.7,53.5],[-11.9,41.5]),
  front(2193,"fashion","스튜디오 옷장",[7.9,46.9],[5.9,57.7])
];
export const pulse=front(10373,"club","펄스 클럽",[322,156.1],[324.7,143.7]);
export const cafe=front(6286,"cafe","광장 커피",[-4.3,-17.4],[-12.8,-18.9]);
export const studio=front(10230,"home","동성로 스튜디오",[1.8,29.8],[.9,41.1]);
export const streetFronts=new Map([...retail,pulse,cafe,studio].map(p=>[p.footprint,p]));
