import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,PlaneGeometry,MeshBasicMaterial,Group,Vector3} from 'three';
import {tokenFloorClick} from './tokenFloorClick.js';
function hit(x,y,z,normal=[0,1,0],data={mapCollision:true}) {
 const object=new Mesh(new PlaneGeometry(),new MeshBasicMaterial());
 object.userData=data;object.updateMatrixWorld();
 return {object,point:new Vector3(x,y,z),face:{normal:new Vector3(...normal)}};
}
test('ignora interseção perto da câmera com token ou parede e usa o piso clicado',()=>{
 const token=hit(0,2,1,[0,1,0],{tokenInteraction:true});
 const wall=hit(0,1,2,[0,0,1]);
 const floor=hit(2,.5,8);
 assert.equal(tokenFloorClick({...token,intersections:[token,wall,floor]}),floor.point);
});
test('chão real tem prioridade sobre plano invisível, inclusive em pisos inferiores',()=>{
 const stage=hit(1,0,1,[0,1,0],{tabletopPlacementFloor:true});
 const basement=hit(3,-2,7);
 assert.equal(tokenFloorClick({intersections:[stage,basement]}),basement.point);
 assert.equal(tokenFloorClick(stage),stage.point);
});
test('não coloca token em parede, teto de token, objeto oculto ou cenário não sólido',()=>{
 assert.equal(tokenFloorClick(hit(0,1,2,[0,0,1])),null);
 const token=hit(0,1,2);const parent=new Group();parent.userData.tokenInteraction=true;parent.add(token.object);
 assert.equal(tokenFloorClick(token),null);
 const hidden=hit(0,1,2);hidden.object.visible=false;
 assert.equal(tokenFloorClick(hidden),null);
 assert.equal(tokenFloorClick(hit(0,1,2,[0,1,0],{})),null);
});
