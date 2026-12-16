export const OPPOSITION_SIDES = [4, 6, 8, 10, 12];
export function resolveOpposition(slots, random = Math.random) {
  const dice = ['capacity','impulse','opposition','tension'].flatMap(key => {
    const slot = slots[key];
    if (!slot || slot.sides === null) {
      if (key === 'capacity' || key === 'opposition') throw new Error('Capacidade e Oposição são obrigatórias.');
      return [];
    }
    if (!OPPOSITION_SIDES.includes(slot.sides)) throw new Error('Use dados de d4 a d12.');
    const value = slot.value == null ? Math.floor(random() * slot.sides) + 1 : Number(slot.value);
    if (!Number.isInteger(value) || value < 1 || value > slot.sides) throw new Error('Resultado fora dos limites do dado.');
    return [{ key, sides: slot.sides, value }];
  });
  const playerTotal = dice.filter(d => ['capacity','impulse'].includes(d.key)).reduce((sum,d) => sum+d.value,0);
  const oppositionTotal = dice.filter(d => ['opposition','tension'].includes(d.key)).reduce((sum,d) => sum+d.value,0);
  const margin = playerTotal-oppositionTotal;
  return { resolution:'opposition', dice:[], pressure:[], oppositionDice:dice, playerTotal, oppositionTotal, total:playerTotal, best:playerTotal, margin, outcome:margin>0?'Sucesso':margin<0?'Falha':'Impasse', type:'test' };
}

export function rollOppositionSide(slots,side='player',random=Math.random){
 if(!['player','opposition'].includes(side))throw new Error('Escolha um lado válido.');
 const keys=side==='player'?['capacity','impulse']:['opposition','tension'];
 const dice=keys.flatMap((key,index)=>{const slot=slots[key];if(!slot||!slot.sides){if(index===0)throw new Error('O dado principal é obrigatório.');return [];}if(!OPPOSITION_SIDES.includes(slot.sides))throw new Error('Use dados de d4 a d12.');const value=slot.value??Math.floor(random()*slot.sides)+1;if(!Number.isInteger(value)||value<1||value>slot.sides)throw new Error('Resultado fora dos limites do dado.');return [{key,sides:slot.sides,value}];});
 const total=dice.reduce((sum,d)=>sum+d.value,0);
 return {resolution:'opposition',type:'test',side,pendingOpposition:true,dice:[],pressure:[],oppositionDice:dice,playerTotal:side==='player'?total:null,oppositionTotal:side==='opposition'?total:null,total,best:total,margin:null,outcome:side==='player'?'Aguardando Oposição':'Oposição rolada'};
}
export function compareOppositionTotal(result,total){
 if(result.side==='opposition')throw new Error('Compare a rolagem na ficha do personagem.');
 if(total===''||total==null||!Number.isInteger(Number(total))||Number(total)<1||Number(total)>24)throw new Error('Informe a soma da Oposição entre 1 e 24.');
 const oppositionTotal=Number(total),margin=result.playerTotal-oppositionTotal;
 return {...result,oppositionTotal,margin,pendingOpposition:false,outcome:margin>0?'Sucesso':margin<0?'Falha':'Impasse'};
}
export function oppositionSummary(result){return result.pendingOpposition?(result.side==='opposition'?'Oposição · ':'Sua soma · ')+result.total:result.playerTotal+' × '+result.oppositionTotal+' · '+result.outcome;}
