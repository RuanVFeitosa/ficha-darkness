// Sobrevivendo ao Horror, cap. 1. Resumos para consulta na ficha.
export const trailLevels = [10, 40, 65, 99];

const trails = {
  Combatente: {
    'Agente Secreto': [
      ['Carteirada', 'Treine Diplomacia ou Enganação, ou ganhe +2 na escolhida se já tiver treino. Sua agência fornece credenciais por missão. O mestre define os privilégios e quem elas cobrem.'],
      ['O Sorriso', 'Ganhe +2 em Diplomacia e Enganação. Por 2 PE, repita uma falha nessas perícias uma vez e aceite o novo resultado. Uma vez por cena, use Diplomacia para se acalmar.'],
      ['Método Investigativo', 'Investigações ganham uma rodada de urgência. Anule um evento por 2 PE. Cada repetição na cena custa mais 2 PE que a anterior.'],
      ['Multifacetado', 'Uma vez por cena, pague 5 SAN para usar até o fim da cena os poderes até NEX 65% de uma trilha de Combatente ou Especialista. Respeite os pré-requisitos e não repita a trilha na missão.'],
    ],
    'Caçador': [
      ['Rastrear o Paranormal', 'Treine Sobrevivência ou ganhe +2 se já tiver treino. Use-a para identificar criaturas e localizar sinais, pistas ou seres paranormais.'],
      ['Estudar Fraquezas', 'No interlúdio, estude uma pista ligada ao alvo. Descubra uma informação por pista e acumule +1 por pista nos testes contra ele até terminar a missão.'],
      ['Atacar das Sombras', 'O deslocamento normal não penaliza Furtividade. Em ataques silenciosos, a penalidade na rodada cai para −1d20. Comece cenas de furtividade com visibilidade reduzida em 1.'],
      ['Estudar a Presa', 'Ao estudar uma criatura ou cultista, marque um tipo de presa por vez. Contra ele, ganhe +1d20 nas perícias, +1 na margem e no multiplicador de crítico e RD 5.'],
    ],
    Monstruoso: [
      ['Ser Amaldiçoado', 'Treine Ocultismo ou receba +2 se já tiver treino. Escolha um elemento, que também determinará sua afinidade. A etapa ritualística diária ativa benefícios e penalidades próprios do elemento. Ignorá-la causa fome e sede.'],
      ['Ser Macabro', 'Ao cumprir a etapa diária, a resistência da trilha sobe para 10 e a penalidade nas perícias afetadas passa a −2d20. Aplique também as mudanças do elemento escolhido.'],
      ['Ser Assustador', 'Reduza Presença permanentemente em 1. A etapa ritualística concede resistência 15 e novos efeitos conforme o elemento da maldição.'],
      ['Ser Aterrorizante', 'Os efeitos da transformação tornam-se permanentes. A resistência chega a 20 e itens e habilidades tratam você como criatura paranormal. A etapa diária ainda evita fome e sede. Consulte os efeitos finais de seu elemento.'],
    ],
  },
  Especialista: {
    Bibliotecário: [
      ['Conhecimento Prático', 'Por 2 PE, use Intelecto em um teste de perícia, exceto Luta e Pontaria. Se tiver Conhecimento Aplicado, reduza o custo dele em 1 PE em vez disso.'],
      ['Leitor Contumaz', 'Os dados concedidos por ler passam a d8 e valem para qualquer perícia. Ao usar o bônus, pague 2 PE para acrescentar outro d8.'],
      ['Rato de Biblioteca', 'Uma vez por cena, em um local rico em livros, obtenha o benefício de ler ou revisar o caso. Leva alguns minutos, ou uma rodada durante uma investigação.'],
      ['A Força do Saber', 'Aumente Intelecto em 1, acrescente seu Intelecto ao máximo de PE e escolha uma perícia que passará a usar esse atributo.'],
    ],
    Muambeiro: [
      ['Mascate', 'Treine uma das Profissões da trilha, ganhe 5 espaços de carga e reduza em 10 a DT de fabricação improvisada em lugar da redução habitual de 5.'],
      ['Fabricação Própria', 'O tempo de fabricação de equipamentos mundanos cai pela metade. A vantagem não se aplica a itens modificados ou paranormais.'],
      ['Laboratório de Campo', 'Treine uma Profissão da trilha ou receba +5 em uma já treinada. A fabricação em campo passa a abranger reparos e criação de itens paranormais. Criar um requer três ações de interlúdio, que podem ser separadas.'],
      ['Achado Conveniente', 'Com uma ação completa e 5 PE, apresente um item mundano de categoria até III com justificativa aceita pelo mestre. Ele funciona somente até a cena terminar.'],
    ],
    Perseverante: [
      ['Soluções Improvisadas', 'Uma vez por teste, gaste 2 PE logo após a rolagem para repetir um dado e conservar o melhor resultado.'],
      ['Fuga Obstinada', 'Ganhe +1d20 nas perícias usadas para escapar. Quando perseguido, seu limite passa a quatro falhas antes da captura.'],
      ['Determinação Inquestionável', 'Uma vez por cena, gaste uma ação padrão e 5 PE para se livrar de uma condição mental, de medo ou de paralisia. O mestre pode restringir o efeito conforme a causa.'],
      ['Só Mais um Passo...', 'Uma vez por rodada, se um dano fosse zerar seus PV, pague 5 PE para permanecer com 1 PV. Não se aplica a dano massivo.'],
    ],
  },
  Ocultista: {
    Exorcista: [
      ['Revelação do Mal', 'Treine Religião ou ganhe +2 se já tiver treino. Use Religião no lugar de Ocultismo e para investigar ou perceber indícios e seres paranormais.'],
      ['Poder da Fé', 'Torne-se veterano em Religião ou receba +1d20 nela se já for veterano. Após falhar numa resistência, pague 2 PE para tentar com Religião e aceitar o novo resultado.'],
      ['Parareligiosidade', 'Ao conjurar um ritual, invista mais 2 PE para aplicar o benefício de um catalisador ritualístico escolhido por você.'],
      ['Chagas da Resistência', 'Quando sua SAN cair a zero, sacrifique 10 PV para conservar 1 SAN.'],
    ],
    Parapsicólogo: [
      ['Terapia', 'Profissão (psicólogo) pode substituir Diplomacia. Uma vez por rodada, por 2 PE, teste essa Profissão para substituir uma resistência falha a dano mental sua ou de aliado próximo em alcance curto. Se já tiver Terapia, reduza o custo em 1 PE e ganhe +2 na Profissão.'],
      ['Palavras-chave', 'Ao acalmar alguém com sucesso, gaste PE até seu limite. Cada ponto recupera 1 SAN do alvo, ou 1 PD se a mesa usa Determinação.'],
      ['Reprogramação Mental', 'Por 5 PE, você e um voluntário em alcance curto gastam uma ação de interlúdio cada. Até o interlúdio seguinte, ele escolhe um poder geral, da própria classe ou inicial de outra trilha, respeitando os pré-requisitos.'],
      ['A Sanidade Está Lá Fora', 'Gaste uma ação de movimento e 5 PE para eliminar todas as condições mentais e de medo de si ou de uma pessoa adjacente.'],
    ],
    Possuído: [
      ['Poder Não Desejado', 'Novos poderes de Ocultista dão lugar a Transcender. Sua reserva tem 3 PP mais 2 por Transcender. Por turno, gaste até sua Presença em PP. Cada ponto recupera 10 PV ou 2 PE. Dormir recupera 1 PP.'],
      ['As Sombras Dentro de Mim', 'Dormir recupera 2 PP. Por 2 PE, durante uma rodada ganhe +1d20 em Acrobacia, Atletismo e Furtividade. Em cenas de furtividade, cada ação aumenta sua visibilidade em 1 a menos.'],
      ['Ele Me Ensina', 'Escolha entre transcender e aprender a habilidade inicial de outra trilha de Ocultista para a qual cumpra os requisitos.'],
      ['Tornamo-nos Um', 'Sua afinidade determina o dom da entidade. Sangue permite regeneração e altera perícias, Morte concede um turno extra, Conhecimento empresta um poder e Energia permite teletransporte. Consulte os limites e riscos do seu dom no suplemento.'],
    ],
  },
};

export const horrorTrails = Object.fromEntries(Object.entries(trails).map(([classe, groups]) => [classe, Object.keys(groups)]));
export const horrorPowers = Object.entries(trails).flatMap(([category, groups]) =>
  Object.entries(groups).flatMap(([group, powers]) => powers.map(([name, detail], index) => ({
    category, group, name, detail, nex: trailLevels[index], tag: 'Classe', source: 'Sobrevivendo ao Horror',
  }))));
