import {tokenIsInScene} from './tokenSceneScope';

test('lojista permanece na loja mesmo quando outra cena usa o mesmo mapa',()=>{
 const shopkeeper={campaignId:'campaign',sceneId:'shop',mapId:'town'};
 expect(tokenIsInScene(shopkeeper,'campaign','shop','town')).toBe(true);
 expect(tokenIsInScene(shopkeeper,'campaign','street','town')).toBe(false);
 expect(tokenIsInScene(shopkeeper,'campaign','shop','town')).toBe(true);
 expect(tokenIsInScene(shopkeeper,'other','shop','town')).toBe(false);
});
test('token legado com mapa fica restrito a ele; ausência de estado não cria NPC',()=>{
 expect(tokenIsInScene({mapId:'shop'},'campaign','scene','shop')).toBe(true);
 expect(tokenIsInScene({mapId:'shop'},'campaign','scene','forest')).toBe(false);
 expect(tokenIsInScene(null,'campaign','scene','forest')).toBe(false);
});
