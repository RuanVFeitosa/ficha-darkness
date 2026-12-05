// A click may first intersect a token, a facade or an invisible stage.
// Placement must use the point belonging to an actual walkable map surface.
export function tokenFloorClick(event) {
 const hits=event.intersections?.length ? event.intersections : [event];
 let fallback=null;
 for(const hit of hits) {
  if(!hit.point || !hit.face?.normal)continue;
  let solid=false,stage=false,blocked=false;
  for(let node=hit.object;node;node=node.parent) {
   if(node.visible===false || node.userData?.tokenInteraction)blocked=true;
   if(node.userData?.mapCollision===true)solid=true;
   if(node.userData?.tabletopPlacementFloor)stage=true;
  }
  if(blocked || (!solid && !stage))continue;
  const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  if(Math.abs(normal.y)<Math.cos(55*Math.PI/180))continue;
  if(solid)return hit.point;
  if(stage && !fallback)fallback=hit.point;
 }
 return fallback;
}
