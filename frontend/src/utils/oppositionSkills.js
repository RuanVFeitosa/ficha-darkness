import {resolveOpposition,rollOppositionSide,compareOppositionTotal,OPPOSITION_SIDES} from './opposition';
export const SKILLS=['Combate','Atletismo','Furtividade','Percepção','Investigação','Técnica','Medicina','Sobrevivência','Influência','Manipulação','Controle Mental','Propósito'];

const legacySkillNames = {
  Combate: ['Armas', 'Pontaria'],
  Furtividade: ['Subterfúgio'],
  Técnica: ['Tecnologia', 'Condução'],
  Manipulação: ['Dissimulação'],
};

export function migrateLegacySkills(resources, existingSkills) {
  const skills = { ...existingSkills };
  for (const name of SKILLS) {
    if (Object.prototype.hasOwnProperty.call(skills, name)) continue;
    const ranks = [name, ...(legacySkillNames[name] || [])]
      .map(key => Number(resources?.[key]))
      .filter(Number.isFinite);
    const rank = Math.min(5, Math.floor(Math.max(0, ...ranks)));
    if (!rank) continue;
    skills[name] = {
      domain: 'Rerrolagem',
      domainCost: 1,
      domainMax: rank,
      domainRemaining: rank,
      impulseMax: rank,
      impulseRemaining: rank,
      impulseSides: 4,
    };
  }
  return skills;
}
export const DOMAINS=['Rerrolagem','Espelhamento','Maximização','Consistência','Contenção','Compreensão','Superação'];
export const DIFFICULTY_NAMES={4:'Fácil',6:'Moderada',8:'Difícil',10:'Severa',12:'Extrema'};
export const domainUseCost = mode => mode === 'Maximização' ? 2 : 1;
export const DOMAIN_HELP={Rerrolagem:'Rerrole a Capacidade depois do teste e aceite o novo resultado.',Espelhamento:'Substitua a Capacidade por (máximo + 1) − resultado.',Maximização:'Substitua a Capacidade pelo máximo do dado.',Consistência:'A Capacidade fica, no mínimo, na metade do dado + 1.',Contenção:'Converta Falha em Impasse se a Oposição não superar o máximo da Capacidade + Impulso rolado.',Compreensão:'Antes do teste, reduza a Oposição em uma categoria, até d4.',Superação:'Antes do teste, aumente a Capacidade em uma categoria, até d12.'};
const integer=(value,max=99)=>Math.max(0,Math.min(max,Math.floor(Number(value)||0)));
export function skillState(sheet,name){const s=sheet?.oppositionSkills?.[name]||{};const domainMax=integer(s.domainMax),impulseMax=integer(s.impulseMax);return {domain:DOMAINS.includes(s.domain)?s.domain:'Rerrolagem',domainMax,domainCost:sheet?.ruleset === 'protocolo-darkness-v1' ? domainUseCost(s.domain) : (integer(s.domainCost) || domainUseCost(s.domain)),domainRemaining:Math.min(domainMax,integer(s.domainRemaining)),impulseMax,impulseRemaining:Math.min(impulseMax,integer(s.impulseRemaining)),impulseSides:OPPOSITION_SIDES.includes(s.impulseSides)?s.impulseSides:4};}
export function consumeSkill(sheet,name,kind){const s=skillState(sheet,name),key=kind==='domain'?'domainRemaining':'impulseRemaining';const cost=kind==='domain'?s.domainCost:1;if(!SKILLS.includes(name)||s[key]<cost)throw new Error('Reserva de '+kind+' esgotada.');return {...sheet,oppositionSkills:{...sheet.oppositionSkills,[name]:{...s,[key]:s[key]-cost}}};}
export function recalculateOpposition(result,dice){const slots=Object.fromEntries(dice.map(d=>[d.key,{sides:d.sides,value:d.value}]));if(result.side){const next={...result,...rollOppositionSide(slots,result.side),oppositionDice:dice};return !result.pendingOpposition&&result.side==='player'?compareOppositionTotal(next,result.oppositionTotal):next;}return {...result,...resolveOpposition(slots),oppositionDice:dice};}
export function applyDomain(result,mode,random=Math.random){
 if(result.domainApplied||!DOMAINS.includes(mode)||['Compreensão','Superação'].includes(mode))throw new Error('Domínio indisponível neste momento.');
 const c=result.oppositionDice.find(d=>d.key==='capacity'),i=result.oppositionDice.find(d=>d.key==='impulse');
 let value=c.value;
 if(mode==='Rerrolagem')value=Math.floor(random()*c.sides)+1;
 if(mode==='Espelhamento')value=c.sides+1-c.value;
 if(mode==='Maximização')value=c.sides;
 if(mode==='Consistência')value=Math.max(value,c.sides/2+1);
 if(mode==='Contenção'){if(result.pendingOpposition||result.margin>=0||result.oppositionTotal>c.sides+(i?.value||0))throw new Error('A Oposição ultrapassa o alcance da Contenção.');value=result.oppositionTotal-(i?.value||0);}
 return {...recalculateOpposition(result,result.oppositionDice.map(d=>d.key==='capacity'?{...d,value}:d)),domainApplied:mode,originalCapacity:result.originalCapacity??c.value,pressureConflict:result.pressureConflict};
}
export function recordRupture(sheet){const previous=integer(sheet.oppositionPressure?.accumulated,2),cycle=previous+1>=3,max=Math.max(0,(Number.isFinite(Number(sheet.sanityMax))?Number(sheet.sanityMax):10)-(cycle?2:0));return {...sheet,sanityMax:max,sanity:Math.min(max,Math.max(0,Number(sheet.sanity)-5)),oppositionPressure:{...sheet.oppositionPressure,accumulated:cycle?0:previous+1}};}
