export const LOCALIZED_MODEL='localized-v1';
export const LOCALIZED_THRESHOLD=10;
export const LOCALIZED_REGIONS=['Cabeça','Torso','Braço esquerdo','Braço direito','Perna esquerda','Perna direita'];
export const regionCondition=(sheet,region)=>(sheet.injuries||[]).find(item=>item.region===region&&['Ferida','Comprometida'].includes(item.severity))?.severity||'Saudável';
export const localizedCritical=sheet=>(sheet.injuries||[]).some(item=>['Cabeça','Torso'].includes(item.region)&&item.severity==='Comprometida');
export function localizedEffect(region,severity){
 if(severity==='Saudável')return 'Sem penalidade.';
 if(severity==='Comprometida')return ['Cabeça','Torso'].includes(region)?'Estado Crítico. A região não funciona normalmente; faça os testes de sobrevivência.':'A região não pode ser usada normalmente.';
 return /^Braço/.test(region)?'−1 dado para atacar, manipular objetos ou sustentar equipamentos com este braço.':/^Perna/.test(region)?'−1 dado para correr, saltar ou manter o equilíbrio com esta perna.':region==='Cabeça'?'−1 dado para perceber ou se concentrar.':'−1 dado em esforço físico.';
}
const clean=text=>String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function regionalProtection(protections,region){
 const target=clean(region),family=target.split(' ')[0];
 // Multiple pieces on the same location do not multiply their protection.
 return Math.max(0,...(protections||[]).filter(item=>{
  const coverage=clean(item.region).split(/[,;/]+/).map(value=>value.trim());
  return coverage.some(value=>value==='corpo inteiro'||value===target||value===family||value===family+'s'||(!/esquerd|direit/.test(value)&&value.includes(family)));
 }).map(item=>Math.max(0,Math.floor(Number(item.value)||0))));
}
export function migrateLocalizedInjuries(sheet){
 if(sheet.localizedInjuryModel===LOCALIZED_MODEL)return sheet;
 const original=sheet.injuries||[],byRegion=new Map();
 for(const item of original){
  if(!LOCALIZED_REGIONS.includes(item.region))continue;
  const severity=['Ferida','Comprometida'].includes(item.severity)?item.severity:item.severity==='Superficial'?null:item.severity==='Moderada'?'Ferida':'Comprometida';
  if(!severity)continue;
  const prior=byRegion.get(item.region);
  if(!prior||severity==='Comprometida')byRegion.set(item.region,{id:'localized-'+item.region,region:item.region,severity,note:item.note||'',model:LOCALIZED_MODEL});
 }
 return {...sheet,localizedInjuryModel:LOCALIZED_MODEL,injuries:[...byRegion.values()],...(original.length?{legacyInjuryArchive:sheet.legacyInjuryArchive||original}: {})};
}
export function localizedDamagePreview(sheet,{region,damage,protection=0,reduction=0}){
 if(!LOCALIZED_REGIONS.includes(region))throw new Error('Escolha uma região válida.');
 if([damage,protection,reduction].some(value=>value===''||!Number.isInteger(Number(value))||Number(value)<0))throw new Error('Informe valores inteiros a partir de zero.');
 const impact=Math.max(0,Number(damage)-Number(protection)-Number(reduction));
 const current=regionCondition(sheet,region);
 const severity=impact<LOCALIZED_THRESHOLD?current:current==='Saudável'?'Ferida':'Comprometida';
 return {impact,current,severity,integrity:Math.max(0,(Number(sheet.integrity)||0)-impact),critical:['Cabeça','Torso'].includes(region)&&severity==='Comprometida'};
}
export function applyLocalizedDamage(sheet,input){
 const source=migrateLocalizedInjuries(sheet),result=localizedDamagePreview(source,input);
 let injuries=source.injuries;
 if(result.impact>=LOCALIZED_THRESHOLD){
  const previous=injuries.find(item=>item.region===input.region);
  const record={...previous,id:previous?.id||'localized-'+input.region,region:input.region,severity:result.severity,note:input.note||previous?.note||'',model:LOCALIZED_MODEL,lastDamage:result.impact,hits:(previous?.hits||0)+1};
  injuries=[...injuries.filter(item=>item.region!==input.region),record];
 }
 return {...source,integrity:result.integrity,injuries};
}
export function recoverLocalizedIntegrity(sheet,amount,maximum){
 if(!Number.isInteger(Number(amount))||Number(amount)<=0)throw new Error('Informe uma cura maior que zero.');
 return {...sheet,integrity:Math.min(maximum,Math.max(0,Number(sheet.integrity)||0)+Number(amount))};
}
export function treatLocalizedRegion(sheet,region,restCompleted=false){
 const source=migrateLocalizedInjuries(sheet),current=regionCondition(source,region);
 if(current==='Saudável'||(current==='Comprometida'&&!restCompleted))return source;
 return {...source,injuries:source.injuries.flatMap(item=>item.region!==region?[item]:current==='Comprometida'?[{...item,severity:'Ferida'}]:[])};
}
export const localizedTestPenalty=(sheet,region)=>regionCondition(sheet,region)==='Ferida'?-1:0;
