// Taxi paint is fixed to ivory. Reuse its otherwise unused 22-bit colour
// seed to send the back seat occupant in the very same motion snapshot.
// Reserve a prefix, so other cars and ordinary colour seeds are untouched.
const occupied=0x39a000,flushed=0x1000,mask=0xfff;
export function taxiSeed(seed,passenger,tipsy=false){
 if(!passenger||passenger.serial<0||passenger.serial>mask)return seed&0x1fffff;
 return occupied|(tipsy?flushed:0)|passenger.serial;
}
export const taxiGuest=car=>car.cab&&(car.paintIndex&0x3fe000)===occupied?car.paintIndex&mask:null;
export const taxiBlush=car=>taxiGuest(car)!=null&&!!(car.paintIndex&flushed);
