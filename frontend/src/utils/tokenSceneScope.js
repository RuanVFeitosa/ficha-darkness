export function tokenIsInScene(token,campaignId,sceneId,mapId) {
 if(!token) return false;
 if(token.campaignId && token.campaignId!==campaignId) return false;
 if(token.sceneId) return token.sceneId===sceneId;
 if(token.mapId) return token.mapId===mapId;
 // Legacy shared states already belong to the map from which they were read.
 return true;
}
