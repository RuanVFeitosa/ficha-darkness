import {campaignSystem, sheetSystem, campaignSheetOptions, removedCampaignSheets} from './campaignSystem';
test('campanhas antigas usam Absoluto e fichas ESPIRAL são identificadas pelo vínculo',()=>{
 expect(campaignSystem({})).toBe('absoluto');
 expect(campaignSystem({sistema:'espiral'})).toBe('espiral');
 expect(sheetSystem({ficha_id:'espiral:ana'})).toBe('espiral');
 expect(sheetSystem({sistema:'darkness'})).toBe('absoluto');
});

test('exibe vínculos ausentes e incompatíveis, sem duplicar fichas e inclui Darkness em campanhas ESPIRAL',()=>{
 const campaign={sistema:'espiral',membros:[
  {ficha_id:'antiga',nome:'Ellie'},
  {ficha_id:'espiral:ana',nome:'Ana'},
  {ficha_id:'antiga',nome:'Ellie'},
 ]};
 const options=campaignSheetOptions([
  {fichaId:'espiral:ana',sistema:'espiral',personagem:{nome:'Ana atualizada'}},
  {fichaId:'outra',sistema:'darkness'},
 ],campaign);
 expect(options.map(sheet=>sheet.fichaId)).toEqual(['espiral:ana','outra','antiga']);
 expect(options[0].personagem.nome).toBe('Ana atualizada');
 expect(options[2]).toMatchObject({indisponivel:true,personagem:{nome:'Ellie'}});
 expect(removedCampaignSheets(campaign,['espiral:ana'])).toEqual(['antiga']);
 expect(removedCampaignSheets(campaign,[])).toEqual(['antiga','espiral:ana']);
});

test('campanha ESPIRAL oferece Darkness nativo e legado; Ordem continua separado',()=>{
 const available=[{fichaId:'espiral_darkness-123',sistema:'darkness'},{fichaId:'123',sistema:'darkness'},{fichaId:'espiral:ana',sistema:'espiral'},{fichaId:'ordem:lia',sistema:'ordem'}];
 expect(campaignSheetOptions(available,{sistema:'espiral'}).map(sheet=>sheet.fichaId)).toEqual(['espiral_darkness-123','123','espiral:ana']);
 expect(campaignSheetOptions(available,{sistema:'ordem'}).map(sheet=>sheet.fichaId)).toEqual(['ordem:lia']);
});
