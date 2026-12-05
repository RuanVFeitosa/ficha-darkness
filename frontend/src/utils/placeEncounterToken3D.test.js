import {placeEncounterToken3D} from './placeEncounterToken3D';
import {posicionarInimigoNoMapa,salvarEstadoToken3D} from '../services/mesaApi';
jest.mock('../services/mesaApi',()=>({posicionarInimigoNoMapa:jest.fn(),salvarEstadoToken3D:jest.fn()}));
beforeEach(()=>jest.resetAllMocks());

test.each(['npc','inimigo'])('coloca %s com imagem própria e posição 3D sincronizada',async tipo=>{
 const token={id:'token-1',ficha_id:'inimigo:guard'};
 posicionarInimigoNoMapa.mockResolvedValue(token);
 salvarEstadoToken3D.mockResolvedValue({...token,posicoes:{saved:true}});
 const result=await placeEncounterToken3D('campaign',{id:'record',inimigo_ref:'guard',tipo,dados:{nome:'Guarda',tabletopTokenImage:'body.png',fotoPerfil:'portrait.png'}},'house',[3,7],'master');
 expect(posicionarInimigoNoMapa).toHaveBeenCalledWith('campaign',expect.objectContaining({nome:'Guarda',fotoPerfil:'body.png',inimigo_ref:'guard'}),50,50,'house');
 expect(salvarEstadoToken3D).toHaveBeenCalledWith('token-1','house',expect.objectContaining({x:3,z:7,image:'body.png',portrait:'portrait.png',removed:false,hidden:false,origin:'master'}));
 expect(result.token.posicoes).toEqual({saved:true});
});

test('falha de sincronização é propagada para o escudo permitir nova tentativa',async()=>{
 posicionarInimigoNoMapa.mockResolvedValue({id:'token'});
 salvarEstadoToken3D.mockRejectedValue(new Error('Sem conexão'));
 await expect(placeEncounterToken3D('campaign',{id:'enemy'},'map',[0,0])).rejects.toThrow('Sem conexão');
});
