// Dasa and Gangjeongbon-gil, road-centre grades in the Daegu datum.
// Fitted using GLO-30 centre and shoulder samples (n35/e128), excluding
// the canopy on Jukgoksan and the upper Ring Expressway carriageway.
// The last descent eases back into the level apron shared with the levee.
const ramp=[
  [1480,480,-21],[1516,520,-20.3],[1551,560,-18.9],[1587,600,-17.6],[1605,630,-17.5],
  [1635,619,-17.5],[1664,622,-17.5],[1758,611,-17.3],[1783,607,-17.35],[1918,582,-16.9],
  [1997,571,-17.05],[2036,568,-17.45],[2056,562,-17.94],[2069,554,-18.15],[2095,503,-18.36],
  [2133,501,-19.54],[2176,500,-20.9],[2188,500,-21.06],[2226,505,-21.29],[2258,517,-21.64],
  [2277,526,-22.14],[2293,529,-22.59],[2314,525,-22.94],[2364,509,-23.08],
  [2436,493,-22.05],[2457,490,-21.95],[2525,475,-21.96],[2578,461,-21.85],
  [2609,450,-21.58],[2630,444,-21.51],[2672,427,-21.57],[2702,411,-21.89],
  [2712,403,-22.1],[2764,363,-23.66],[2811,329,-25.65],[2844,301,-26.72],
  [2856,288,-26.94],[2865,279,-27],[2920,271,-27]
];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// A row lookup keeps this off the inner loop of the rest of the city.
const rows=[];
for(let i=1;i<ramp.length;i++){
  const [z0,x0,h0]=ramp[i-1],[z1,x1,h1]=ramp[i];
  for(let j=z0;j<z1;j++)rows[j-1480]={z0,x0,h0,dx:(x1-x0)/(z1-z0),dh:(h1-h0)/(z1-z0)};
}
export function dasaGrade(x,z,base){
  const row=rows[Math.floor(z)-1480];
  if(!row)return base;
  const d=z-row.z0,u=x+12000,axis=row.x0+d*row.dx;
  const h=row.h0+d*row.dh;
  const wide=1-ease((z-2110)/175);
  const flank=7.6+5.4*(1-ease((z-2360)/54))+13*wide;
  const blend=1-ease((Math.abs(u-axis)-flank)/(35+48*wide));
  let y=base+(h-base)*blend;
  // Carry the flat junction across the tight curve at the foot of the
  // four-lane ramp. The southbound residential lane then turns sharply.
  const link=ease((u-239)/115)*ease((602-u)/36)*ease((z-1996)/68)*ease((2142-z)/64);
  y+=(-18.36-y)*link;
  // Return traffic takes the diagonally opposite branch across the
  // neighbourhood. Tie its low western edge into the same junction.
  const block=ease((u-223)/80)*ease((axis-u+8)/27)*ease((z-1996)/85)*ease((2396-z)/51);
  y+=(-18.36-4.69*Math.max(0,Math.min(1,(z-2095)/269))-y)*block;
  return base+(y-base)*ease((z-1480)/69)*ease((2920-z)/42);
}

// Daesil crest and farmland. OSM contributors, ODbL 1.0, same Geofabrik
// extract and metric grid as daegu-west-geometry.js. Polygon offsets in
// metres from (-12000,2000), simplified from ways 308904208, 575987987,
// 6097334{22,27,29,31,34,36} and the 609538822–45 farmland block.
export const wood=[384,199,342,213,336,279,310,306,296,372,259,360,243,452,261,458,254,506,
  261,521,244,532,220,524,289,597,313,617,313,636,299,645,293,678,297,702,323,719,
  352,719,398,689,415,670,445,593,459,525,457,422,438,276,425,251];
export const daesilPark=[564,-411,598,-380,609,-355,597,-267,566,-269,564,-235,529,-239,537,-398];
const fields=[
  [453,271,500,359,487,359,489,416,467,416,456,396,441,276],
  [463,421,460,504,471,507,490,420],
  [166,831,157,882,131,882,114,863,127,826],
  [192,757,167,828,131,823,174,750],
  [150,739,172,750,130,809,108,791],
  [155,708,204,726,192,755,141,733],
  [215,724,243,728,243,769,204,755],
  [228,681,253,683,246,727,216,723],
  [192,668,217,673,218,685,206,723,165,707,162,701],
  [359,784,303,852,359,841],
  [361,780,410,790,397,827,359,817],
  [359,841,400,834,397,827,359,817],
  [410,790,433,793,426,811,454,822,400,834],
  [433,793,460,801,454,822,426,811],
  [460,801,486,809,485,815,454,822],
  [343,939,342,978,491,985,496,940,348,929],
  [280,880,294,863,374,848,362,908,346,910,342,978,336,977,327,1043,270,1035,260,1025,
    263,1006,293,1010,299,978,268,975],
  [193,933,246,938,242,967,190,959],
  [217,883,216,907,251,908,252,898,265,899,267,873],
  [379,846,366,908,496,928,507,832],
  [346,910,407,916,406,922,496,931,496,940,348,929],
  [471,622,448,714,417,705,439,659,456,615]
];
export function dasaPaving(g,x,z,s,n){
  const left=x+12000,top=z-2000;
  g.save();g.scale(s,s);g.translate(-left,-top);
  function plot(points,color,stripe=0){
    let minX=1e5,minZ=1e5,maxX=-1e5,maxZ=-1e5;
    for(let i=0;i<points.length;i+=2){
      minX=Math.min(minX,points[i]);maxX=Math.max(maxX,points[i]);
      minZ=Math.min(minZ,points[i+1]);maxZ=Math.max(maxZ,points[i+1]);
    }
    if(minX>left+n||minZ>top+n||maxX<left||maxZ<top)return;
    g.beginPath();g.moveTo(points[0],points[1]);
    for(let j=2;j<points.length;j+=2)g.lineTo(points[j],points[j+1]);
    g.closePath();g.fillStyle=color;g.fill();
    if(!stripe)return;
    g.strokeStyle="#b4a071";g.lineWidth=1;g.stroke();
    if(s<1)return;
    g.save();g.clip();g.translate((minX+maxX)/2,(minZ+maxZ)/2);
    g.rotate(stripe%3===0?-.19:stripe%3===1?.27:-1.42);
    const r=Math.hypot(maxX-minX,maxZ-minZ)*.5;
    g.fillStyle="rgba(77,81,42,.24)";
    for(let i=-r;i<r;i+=2.4)g.fillRect(i,-r,1.13,r*2);
    g.restore();
  }
  plot(wood,"#668248");
  plot(daesilPark,"#8cab6a");
  plot([538,-210,535,-173,541,-167,559,-171,584,-212,579,-216,552,-218,551,-209],"#788d78");
  plot([535,-135,524,46,539,56,549,46,554,-54,567,-133],"#77906c");
  plot([529,120,545,124,540,198,529,197,524,193],"#618e91");
  plot([515,229,535,221,554,211,553,254,528,265],"#819878");
  for(let i=0;i<fields.length;i++)plot(fields[i],["#98a159","#799653","#afa675","#92a564"][i%4],i+1);
  g.restore();
}
