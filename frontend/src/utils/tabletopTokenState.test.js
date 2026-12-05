import {tokenAppearance,missingTokenAppearance,olderTokenState,mergeTokenUpdate,mergeTokenSnapshots,tokenTransformCache,mergeDoorStates} from './tabletopTokenState';

test('mestre e jogador usam a mesma aparência compartilhada acima de preferências locais',()=>{
  const shared={image:'body.png',avatar3D:{modelUrl:'hero.glb'},animation:{enabled:true}};
  const master=tokenAppearance({tabletopTokenImage:'old.png'},shared);
  const player=tokenAppearance({avatar3D:{modelUrl:'other.glb'}},shared);
  expect(master).toEqual(player);
  expect(master.avatar3D.modelUrl).toBe('hero.glb');
});

test('publica apenas aparência ausente, sem substituir os ajustes do mestre',()=>{
  expect(missingTokenAppearance({image:'body.png',avatar3D:{modelUrl:'hero.glb'}},{scale:0.8,image:'shared.png'})).toEqual({avatar3D:{modelUrl:'hero.glb'}});
  expect(missingTokenAppearance({image:'',avatar3D:null},{scale:0.8})).toEqual({});
});

test('uma consulta atrasada não substitui uma posição mais recente',()=>{
  expect(olderTokenState({revision:10},{revision:20})).toBe(true);
  expect(olderTokenState({revision:21},{revision:20})).toBe(false);
  expect(olderTokenState({},{})).toBe(false);
});

test('mensagem compacta de movimento preserva aparência, escala e outros mapas',()=>{
  const token={id:'t1',nome:'Victoria',posicoes:{map:{image:'hero.png',scale:0.8,x:1},other:{x:50}}};
  expect(mergeTokenUpdate(token,{id:'t1',posicoes:{map:{x:2,z:3}}})).toEqual({id:'t1',nome:'Victoria',posicoes:{map:{image:'hero.png',scale:0.8,x:2,z:3},other:{x:50}}});
});

test('cache de ajustes não duplica imagens grandes nem o modelo no localStorage',()=>{
 expect(tokenTransformCache({hero:{image:'data:image/png;base64,large',avatar3D:{modelUrl:'hero.glb'},x:2,z:3,elevation:1,scale:0.8,revision:4}})).toEqual({hero:{x:2,z:3,elevation:1,scale:0.8,revision:4}});
});

test('estado antigo de uma porta não desfaz uma abertura recente nem altera outra porta',()=>{
 expect(mergeDoorStates({a:{open:true,revision:2},b:{open:false,revision:3}},{a:{open:false,revision:1}})).toEqual({a:{open:true,revision:2},b:{open:false,revision:3}});
});

test('removed tokens retain their state in the local cache for restoration',()=>{
 expect(tokenTransformCache({hero:{removed:true,x:2,z:3}})).toEqual({hero:{removed:true,x:2,z:3}});
});

test('camera refresh cannot restore an older hidden token state or lose its appearance',()=>{
 const current=[{id:'hero',ficha_id:'espiral:ana',posicoes:{map:{revision:20,image:'hero.png',removed:false,x:2}}}];
 const incoming=[{id:'hero',posicoes:{map:{revision:10,image:'',removed:true,x:0}}}];
 expect(mergeTokenSnapshots(current,incoming)).toEqual(current);
 expect(mergeTokenSnapshots(current,[{id:'hero',posicoes:{map:{revision:21,x:3}}}])[0].posicoes.map).toEqual({revision:21,image:'hero.png',removed:false,x:3});
 expect(mergeTokenSnapshots(current,[])).toEqual([]);
});
test('an empty synchronized image does not blank a character with a valid sheet image',()=>{
 expect(tokenAppearance({tabletopTokenImage:'alessandra.png'},{image:''}).image).toBe('alessandra.png');
});
