export function normalizeTokenSpeed(value) {
 const speed=Number(value);
 return Number.isFinite(speed)?Math.max(.25,Math.min(20,Math.round(speed*100)/100)):1;
}
export const adjustTokenSpeed=(value,direction)=>normalizeTokenSpeed(normalizeTokenSpeed(value)+(direction>0?.25:-.25));

export function advanceWalking(gait,traveled,delta,active=true) {
 const dt=Math.max(0,Math.min(delta,.1));
 const moving=active && dt>0 && traveled>=0 && traveled<Math.max(2,dt*26);
 const speed=moving?Math.min(1.3,traveled/dt):0;
 const smoothed=gait.speed+(speed-gait.speed)*(1-Math.exp(-18*dt));
 // Keep a readable step cadence even when crossing a large map at 20×.
 return {speed:smoothed,distance:gait.distance+(moving?Math.min(traveled,1.26*dt):0)};
}
// Smooth direction changes without adding drift after releasing the controls.
export function playerLocomotion(velocity,input,delta,speed=1) {
  const dt=Math.max(0,Math.min(delta,.1));
  const length=Math.hypot(...input);
  if(!length) return {velocity:[0,0],offset:[0,0]};
  const target=input.map(value=>value/length*.65*normalizeTokenSpeed(speed));
  const decay=Math.exp(-22*dt);
  return {
    velocity:target.map((value,i)=>value+(velocity[i]-value)*decay),
    offset:target.map((value,i)=>value*dt+(velocity[i]-value)*(1-decay)/22),
  };
}

export function walkingPose(distance,speed,weight=1) {
  const stride=distance/.42*Math.PI*2;
  const amount=Math.min(1,Math.max(0,speed/.65))*weight;
  return {lift:(1-Math.cos(stride*2))*.009*amount,roll:Math.sin(stride)*.012*amount};
}
