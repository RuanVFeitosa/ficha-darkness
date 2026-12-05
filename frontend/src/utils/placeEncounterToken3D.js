import {posicionarInimigoNoMapa,salvarEstadoToken3D} from '../services/mesaApi';

export async function placeEncounterToken3D(campaignId,record,mapId,position,origin,sceneId) {
 const enemy={...record.dados,...record};
 const image=enemy.tabletopTokenImage || enemy.fotoPerfil || enemy.imagem || enemy.imagem_url || '/OAbsoluto.webp';
 const token=await posicionarInimigoNoMapa(campaignId,{...enemy,nome:enemy.nome || enemy.name,fotoPerfil:image},50,50,mapId || 'mapa-principal');
 const state={campaignId,sceneId:sceneId || mapId,mapId,x:position[0],z:position[1],elevation:0,scale:.35,image,portrait:enemy.fotoPerfil || image,hidden:false,removed:false,audience:null,origin,revision:Date.now(),...(enemy.avatar3D?{avatar3D:enemy.avatar3D}:{})};
 const saved=await salvarEstadoToken3D(token.id,mapId,state);
 return {token:saved || token,state};
}
