// Resumos de consulta • Sobrevivendo ao Horror, pp. 48–56.
const personal = ['Padrão', 'Pessoal', 'Você', 'Cena'];
const reaction = ['Reação', 'Pessoal', 'Você', 'Instantânea'];
const sustained = ['Padrão', 'Pessoal', 'Você', 'Sustentada'];
const nearby = ['Padrão', 'Curto', 'Um ser', 'Instantânea'];
const touch = 'Afeta um ser ao toque.';
const group = 'Até cinco seres em alcance curto. Exige afinidade.';
const rituals = [
  ['Esfolar', 'SANGUE', 1, [...nearby, 'Reflexos parcial'],
    'Causa 3d4+3 de corte e sangramento. Com sucesso na resistência, o alvo sofre metade e não sangra.',
    [2, 'Explosão de 6 m em alcance médio, causando 5d4+5. Requer 2º círculo.'],
    [5, 'Explosão de 6 m em alcance longo, causando 10d4+10. Resistir não impede o sangramento.']],
  ['Sede de Adrenalina', 'SANGUE', 2, reaction,
    'Uma vez por rodada, refaça uma falha de Atletismo ou Acrobacia usando Presença, ou reduza um impacto em 20. Se o impacto for anulado, você fica atordoado por uma rodada.',
    [3, 'Redução de impacto de 40.'], [7, 'Redução de 70. Exige 4º círculo e afinidade.']],
  ['Odor da Caçada', 'SANGUE', 3, personal,
    'Ganha faro e vantagens ao perseguir um alvo pelo cheiro, incluindo +5 em Atletismo. A cena seguinte traz fome e sede.',
    [4, touch], [9, group]],
  ['Martírio de Sangue', 'SANGUE', 4, ['Padrão', 'Pessoal', 'Você', 'Permanente'],
    'Recebe 30 PV temporários, cura acelerada 10, faro e visão no escuro. Defesa, ataques e dano corpo a corpo recebem +10. Ao fim da cena, o personagem se torna uma criatura de Sangue e sai do controle do jogador.',
    [5, 'Os bônus sobem para +20 e os PV temporários para 50. Exige afinidade.']],
  ['Apagar as Luzes', 'MORTE', 1, ['Padrão', 'Pessoal', 'Você', 'Instantânea'],
    'Extingue as luzes próximas, inclusive paranormais, e permite enxergar no escuro durante a cena.',
    [2, 'Atinge fontes em alcance longo. Requer 2º círculo.'], [5, 'Também permite que até cinco outros seres enxerguem no escuro. Requer 3º círculo.']],
  ['Língua Morta', 'MORTE', 2, ['Padrão', 'Toque', 'Um cadáver', 'Sustentada'],
    'O corpo responde sobre a própria vida enquanto se decompõe. Faça uma pergunta por rodada, por até três rodadas.',
    [3, 'A conversa dura até quatro rodadas.'], [7, 'O limite passa a cinco rodadas. Exige 4º círculo e afinidade.']],
  ['Fedor Pútrido', 'MORTE', 3, sustained,
    'Assume aspecto de cadáver. Animais se afastam. Recebe +5 em Furtividade, +10 para simular a morte e −3d20 em Diplomacia. A sustentação causa 1d4 de Morte sem redução.',
    [4, 'Toque em um voluntário.'], [9, 'Até cinco voluntários próximos. Exige afinidade.']],
  ['Singularidade Temporal', 'MORTE', 4, ['Padrão', 'Curto', 'Objeto mundano Médio', 'Instantânea', 'Fortitude do usuário do objeto'],
    'Envelhece o objeto até a deterioração extrema. O mestre decide entre penalidades de uso e destruição.',
    [5, 'Permite objeto Grande.'], [10, 'Permite objeto Enorme.']],
  ['Desfazer Sinapses', 'CONHECIMENTO', 1, [...nearby, 'Vontade parcial'],
    'Um ser com cérebro sofre 2d6+2 de Conhecimento e fica frustrado por uma rodada. Resistir reduz o dano à metade e evita a condição.',
    [2, '3d6+3 contra até cinco seres em alcance longo. Requer 2º círculo.'],
    [5, 'Alcance extremo. Causa 8d6+8 e deixa o alvo esmorecido, ou frustrado se resistir.']],
  ['Aurora da Verdade', 'CONHECIMENTO', 2, ['Padrão', 'Curto', 'Esfera de raio 3 m', 'Sustentada', 'Vontade parcial'],
    'A luz denuncia seres ocultos. Dentro dela é preciso resistir para mentir, inclusive quem conjurou.',
    [3, 'Alcance médio e raio de 9 m. O conjurador fica isento.'], [7, 'Alcance longo, dura uma cena e transmite as falas da área. Exige 4º círculo e afinidade.']],
  ['Relembrar Fragmento', 'CONHECIMENTO', 3, ['Padrão', 'Toque', 'Um objeto', 'Instantânea'],
    'Um fragmento recompõe um registro danificado enquanto houver contato. Destruição paranormal impede a restauração.',
    [4, 'O registro permanece íntegro durante a missão.'], [9, 'Permite modificar o conteúdo de maneira imperceptível. Exige afinidade.']],
  ['Pronunciar Sigilo', 'CONHECIMENTO', 4, [...nearby, 'Vontade parcial'],
    'A palavra escolhida pode atordoar, afetar os sentidos ou retirar o alvo da Realidade por um período breve. A resistência varia com o sigilo.',
    [5, 'Alcance extremo.'], [10, 'Afeta até cinco seres. Exige afinidade.']],
  ['Overclock', 'ENERGIA', 1, reaction,
    'Após testar Tecnologia, tente extrair informações de um eletrônico com um desafio de estátua. O aparelho fica inutilizado mesmo se a tentativa falhar.',
    [2, 'A segunda falha encerra o desafio. Requer 2º círculo.'], [5, 'A terceira falha encerra o desafio. Requer 3º círculo.']],
  ['Tremeluzir', 'ENERGIA', 2, sustained,
    'Permite cruzar matéria sólida com 25% de chance de falhar. Sofre 1d4 de Energia por rodada e mais 1d4 se terminar a rodada dentro de um objeto.',
    [3, 'Toque em um voluntário.'], [7, 'Até cinco voluntários em alcance curto. Requer 4º círculo.']],
  ['Mutar', 'ENERGIA', 3, personal,
    'Isola sons emitidos e recebidos. Ganha +10 em Furtividade e pode reduzir aumentos de visibilidade em 1. Falar sem autorização do mestre encerra o ritual.',
    [4, touch], [9, group]],
  ['Milagre Ionizante', 'ENERGIA', 3, ['Completa', 'Toque', 'Um ser', 'Instantânea'],
    'Remove uma condição elegível, doença ou veneno. Não remove condições permanentes nem efeitos de Energia. Após a cura, uma falha em Fortitude DT 30 provoca infecção paranormal.'],
];

export const horrorRituals = rituals.map(([name, element, circle, values, summary, ...versions]) => ({
  name, element, circle, source: 'Sobrevivendo ao Horror',
  fields: values.map((value, i) => ({ label: ['Execução', 'Alcance', name === 'Aurora da Verdade' ? 'Área' : 'Alvo', 'Duração', 'Resistência'][i], value })),
  paragraphs: [summary],
  variants: versions.map(([cost, text], i) => ({
    label: (i ? 'Verdadeiro' : 'Discente') + ' (+' + cost + ' PE)', paragraphs: [text],
  })),
}));
