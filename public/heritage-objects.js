import {profile} from "./model-profiles.js";

export function candleForms(T){
  const socket=profile(T,[[0,.127],[.016,.134],[.034,.117],[.039,.078],[.06,.043],
    [.114,.025],[.13,.042],[.144,.04],[.163,.084],[.184,.087],[.195,.071]],{key:"prayer-brass"});
  const wax=profile(T,[[.177,.05],[.192,.053],[.437,.052],[.447,.051],[.448,.034],[.439,.014]],
    {key:"prayer-wax",sides:12,shape:(x,z,y,a)=>[x,z,y+(y>.43?.004*Math.sin(3*a):0)]});
  const flame=profile(T,[[.436,.005],[.454,.016],[.474,.022],[.502,.015,.014,.005],
    [.538,.002,.002,.014]],{key:"prayer-flame",sides:8});
  return {socket,wax,flame};
}

export function foundation(T){
  return profile(T,[[0,.475],[.072,.50],[.239,.496],[.269,.454],[.332,.445],
    [.54,.417],[.669,.374],[.782,.332],[.851,.366],[.952,.365],[1,.341]],
    {key:"stone-shoe",sides:12});
}
