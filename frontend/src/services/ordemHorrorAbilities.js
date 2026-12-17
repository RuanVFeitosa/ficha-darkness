// Dados de consulta do capítulo de personagens. Os efeitos condicionais são resolvidos na mesa.
export const horrorOrigins = {
  'Amigo dos Animais': [['Adestramento', 'Percepção'], 'Companheiro Animal', 'Comunique-se com animais e conte com um companheiro aliado definido com o mestre.'],
  Astronauta: [['Ciências', 'Fortitude'], 'Acostumado ao Extremo', 'Reduza dano mental, de fogo ou frio em 5 por 1 PE. Cada repetição na cena aumenta o custo em 1 PE.'],
  'Chef do Outro Lado': [['Ocultismo', 'Profissão'], 'Fome do Outro Lado', 'Use Profissão (cozinheiro) para preparar uma refeição especial no interlúdio com ingredientes de criaturas.'],
  Colegial: [['Atualidades', 'Tecnologia'], 'Poder da Amizade', 'Escolha um amigo. A presença dele dá +2 nos testes de perícia, mas perdê-lo tem consequências para sua sanidade.'],
  Cosplayer: [['Artes', 'Vontade'], 'Não é fantasia, é cosplay!', 'Ao interpretar um personagem com o traje adequado, ganhe +2 nos testes relacionados à especialidade dele.'],
  Diplomata: [['Atualidades', 'Diplomacia'], 'Conexões', 'Ganhe +2 em Diplomacia e use a perícia para obter a ajuda de um contato com a competência necessária.'],
  Explorador: [['Fortitude', 'Sobrevivência'], 'Manual do Sobrevivente', 'Receba +5 por 2 PE para enfrentar perigos naturais nas circunstâncias da origem. Descansa melhor em ambientes precários.'],
  Experimento: [['Atletismo', 'Fortitude'], 'Mutação', 'RD 2 e +2 em uma perícia de AGI, FOR ou VIG. Sofre −1d20 em Diplomacia.'],
  'Fanático por Criaturas': [['Investigação', 'Ocultismo'], 'Conhecimento Oculto', 'Seu estudo permite reconhecer criaturas e obter vantagens após identificá-las.'],
  Fotógrafo: [['Artes', 'Percepção'], 'Através da Lente', 'Ao investigar por meio da câmera, invista 2 PE para obter +5 no teste aplicável.'],
  'Inventor Paranormal': [['Profissão', 'Vontade'], 'Invenção Paranormal', 'Sua invenção reproduz um ritual básico mediante um teste de Profissão (engenheiro). A DT aumenta com o uso.'],
  'Jovem Místico': [['Ocultismo', 'Religião'], 'A Culpa é das Estrelas', 'Por 1 PE no início da cena, role 1d6. Acertar seu número concede +2 em perícias na cena. Cada erro permite escolher mais um número até acertar.'],
  'Legista do Turno da Noite': [['Ciências', 'Medicina'], 'Luto Habitual', 'Receba metade do dano mental ligado à rotina forense. Por 2 PE, some +5 em primeiros socorros ou necropsia.'],
  Mateiro: [['Percepção', 'Sobrevivência'], 'Mapa Celeste', 'Oriente-se em locais conhecidos. Por 2 PE, repita Sobrevivência e fique com o melhor resultado. Sono precário conta como normal.'],
  Mergulhador: [['Atletismo', 'Fortitude'], 'Fôlego de Nadador', 'Some 5 PV e aplique os benefícios da origem ao prender a respiração e nadar.'],
  Motorista: [['Pilotagem', 'Reflexos'], 'Mãos no Volante', 'Enquanto dirige, use 2 PE para obter +5 em Pilotagem ou resistência nas situações previstas pela origem.'],
  'Nerd Entusiasta': [['Ciências', 'Tecnologia'], 'O Inteligentão', 'A leitura no interlúdio concede um dado extra de bônus.'],
  Profetizado: [['Vontade'], 'Luta ou Fuga', 'Escolha outra perícia ligada à premonição. Ganhe +2 em Vontade e 2 PE temporários ao reconhecer um sinal do destino.'],
  Psicólogo: [['Intuição', 'Profissão'], 'Terapia', 'Use Profissão (psicólogo) como Diplomacia. Uma vez por rodada, por 2 PE, tente substituir uma resistência falha contra dano mental sua ou de aliado próximo.'],
  'Repórter Investigativo': [['Atualidades', 'Investigação'], 'Encontrar a Verdade', 'Use Investigação para persuadir ou mudar atitudes. Ganhe +5 em Investigação por 2 PE.'],
};

const classOptions = {
  Combatente: [
    ['Apego Angustiado', 'Permaneça consciente ao ficar morrendo. Ao terminar a rodada assim, perca 2 SAN.'],
    ['Caminho para Forca', 'Por 1 PE, melhore o auxílio em sacrifício na perseguição ou reduza em 2 a visibilidade dos aliados próximos ao chamar atenção.'],
    ['Ciente das Cicatrizes', 'Se treinado em Luta ou Pontaria, use a perícia para investigar pistas sobre ferimentos ou armamentos.'],
    ['Correria Desesperada', 'Deslocamento +3 m e +1d20 para escapar em perseguições.'],
    ['Engolir o Choro', 'Ignore penalidades de condições ao fugir ou testar Furtividade.'],
    ['Instinto de Fuga', 'Treino em Intuição. Some +2 às perícias durante perseguições e situações semelhantes.'],
    ['Mochileiro', 'VIG 2. Ganhe 5 espaços de carga e aproveite mais uma vestimenta.'],
    ['Paranoia Defensiva', 'Uma vez por cena, dedique uma rodada e 3 PE. Cada integrante escolhe +5 na Defesa contra o próximo ataque ou +5 em uma perícia na cena.'],
    ['Sacrificar os Joelhos', 'Treino em Atletismo. Uma vez por perseguição, passe no esforço extra por 2 PE.'],
    ['Sem Tempo, Irmão', 'Uma vez por investigação, ajude os aliados com sucesso automático em troca do risco de um evento.'],
    ['Valentão', 'Intimidação pode usar FOR. Uma vez por cena, gaste 1 PE para intimidar como ação livre.'],
  ],
  Especialista: [
    ['Acolher o Terror', 'Uma entrega adicional ao medo por sessão.'],
    ['Contatos Oportunos', 'Treino em Crime. Recrute um aliado local em um interlúdio, sujeito à disponibilidade. Só um por vez até o fim da missão.'],
    ['Disfarce Sutil', 'PRE 2 e treino em Enganação. Por 1 PE, prepare o disfarce em uma ação completa sem kit. Com kit, ganhe +5.'],
    ['Esconderijo Desesperado', 'Mover-se normalmente não penaliza Furtividade. Esconder-se com sucesso reduz a visibilidade em 2.'],
    ['Especialista Diletante', 'NEX 30%. Escolha um poder de outra classe atendendo aos requisitos. Exclui trilhas e poderes paranormais.'],
    ['Flashback', 'Receba a habilidade de uma origem diferente da sua.'],
    ['Leitura Fria', 'Treino em Intuição. Observe um NPC durante o interlúdio e faça perguntas pessoais ao mestre. Cada resposta omitida concede 2 PE temporários na missão.'],
    ['Mãos Firmes', 'Treino em Furtividade. Por 2 PE, ganhe +1d20 para se esconder ou agir discretamente.'],
    ['Plano de Fuga', 'Use INT para criar obstáculos em perseguição. Uma vez por cena, 2 PE garantem sucesso nessa ação.'],
    ['Remoer Memórias', 'INT 1. Uma vez por cena, troque um teste de perícia de INT ou PRE por um de Intelecto DT 15 pagando 2 PE.'],
    ['Resistir à Pressão', 'Treino em Investigação. Gaste 5 PE para prolongar a investigação em uma rodada com +2 em perícias para o grupo nessa rodada.'],
  ],
  Ocultista: [
    ['Deixe os Sussurros Guiarem', 'Uma rodada e 2 PE dão +2 para investigar na cena. Enquanto escuta, cada falha em perícia custa 1 SAN.'],
    ['Domínio Esotérico', 'INT 3. Combine dois catalisadores diferentes em uma conjuração.'],
    ['Estalos Macabros', 'Invista 1 PE para distrair usando Ocultismo. Contra pessoas e animais, receba +5.'],
    ['Minha Dor me Impulsiona', 'VIG 2. Se faltam pelo menos 5 PV, pague 1 PE para somar 1d6 a Acrobacia, Atletismo ou Furtividade.'],
    ['Nos Olhos do Monstro', 'Uma rodada encarando a criatura e 3 PE garantem +5 contra ela na cena, exceto em ataques.'],
    ['Olhar Sinistro', 'PRE 1. Use Presença para Ocultismo e a perícia para coagir.'],
    ['Sentido Premonitório', 'Antecipe eventos e ações em uma rodada fora de combate. Ative com 3 PE e mantenha com 1 PE por rodada.'],
    ['Sincronia Paranormal', 'PRE 2. Vincule aliados com experiências paranormais em comum por 2 PE. Distribua dados de perícia de INT ou PRE conforme sua Presença. Manutenção de 1 PE por rodada.'],
    ['Traçado Conjuratório', 'Por 1 PE, desenhe um símbolo que dura a cena. Dentro dele, some +2 a Ocultismo, resistências e DT dos seus rituais.'],
  ],
};

const paranormal = {
  Sangue: [
    ['Espreitar da Besta', 'Furtividade +5, ou +10 com afinidade. Permite perseguir com Furtividade e agir discretamente sem a penalidade usual.'],
    ['Instintos Sanguinários', 'Receba faro e visão no escuro. A afinidade melhora a reação a ameaças e impede que fique desprevenido ou flanqueado.'],
  ],
  Morte: [
    ['Antecipar Vitalidade', 'Aceite uma carga por +1d20 em um teste, até o limite do Vigor. Dormir elimina uma carga no lugar da cura. Afinidade amplia a reserva e a recuperação.'],
    ['Aura de Pavor', 'Por 2 PE e uma ação de movimento, apavore uma pessoa ou animal a alcance médio. Resistir com Vontade reduz a condição a abalado.'],
  ],
  Conhecimento: [
    ['Absorver Conhecimento', 'Uma ação completa e 1 PE permitem consultar diretamente uma informação armazenada em uma fonte que você segura. Melhora a leitura no interlúdio.'],
    ['Apatia Herege', 'Conhecimento 1. Repita por 2 PE um teste contra medo, aceitando a nova rolagem. Com afinidade, escolha o melhor resultado depois de conhecer o primeiro.'],
  ],
  Energia: [
    ['Conexão Empática', 'Energia 1. Por 2 PE e uma ação completa, converse com um aparelho ligado enquanto o toca na cena. Afinidade dá +5 em perícias de INT ou PRE com ele.'],
    ['Valer-se do Caos', 'Role um d20 extra. Falhar ou tirar até 5 nesse dado custa 1d4 SAN. Com afinidade, o limite passa a 2.'],
  ],
};

const general = [
  ['Acrobático', 'AGI 2', 'Acrobacia', 'Terreno difícil não impede investidas.'],
  ['Ás do Volante', 'AGI 2', 'Pilotagem', 'Uma vez por rodada, teste Pilotagem para evitar dano ao veículo.'],
  ['Atlético', 'FOR 2', 'Atletismo', 'Deslocamento +3 m.'],
  ['Atraente', 'PRE 2', '', 'Some +5 em Artes, Diplomacia, Enganação e Intimidação diante de alguém suscetível à sua atração.'],
  ['Dedos Ágeis', 'AGI 2', 'Crime', 'Diminui o tempo necessário para ações de Crime.'],
  ['Detector de Mentiras', 'PRE 2', 'Intuição', 'Quem tenta mentir para você sofre −10 em Enganação.'],
  ['Especialista em Emergências', 'INT 2', 'Medicina', 'Use uma ação de movimento para aplicar medicamentos ou cicatrizantes e saque um deles livremente uma vez por rodada.'],
  ['Estigmado', '', '', 'Permite trocar dano mental de medo por perda de PV.'],
  ['Foco em Perícia', 'Treino na perícia', '', 'Some 1d20 à perícia escolhida, exceto Luta ou Pontaria.'],
  ['Inventário Organizado', 'INT 2', '', 'Adicione INT à carga máxima. Itens de meio espaço passam a ocupar um quarto.'],
  ['Informado', 'INT 2', 'Atualidades', 'Com aprovação do mestre, use Atualidades para obter informações de outras áreas.'],
  ['Interrogador', 'FOR 2', 'Intimidação', 'Facilita insistir em uma tentativa de coação.'],
  ['Mentiroso Nato', 'PRE 2', 'Enganação', 'Reduz a penalidade de mentiras difíceis de acreditar.'],
  ['Observador', 'INT 2', 'Investigação', 'Adicione INT aos testes de Intuição.'],
  ['Pai de Pet', 'PRE 2', 'Adestramento', 'Receba o apoio de um animal de estimação.'],
  ['Palavras de Devoção', 'PRE 2', 'Religião', 'Conceda resistência mental 5 por meio da fé.'],
  ['Parceiro', 'Diplomacia treinada e NEX 30%', '', 'Escolha um aliado para acompanhar suas missões.'],
  ['Pensamento Tático', 'INT 2', 'Tática', 'Analise o terreno para dar ao grupo próximo uma ação de movimento extra no início do próximo combate ali.'],
  ['Personalidade Esotérica', 'INT 2', 'Ocultismo', 'Receba 3 PE adicionais.'],
  ['Persuasivo', 'PRE 2', 'Diplomacia', 'Reduz a penalidade de persuasão em pedidos difíceis.'],
  ['Pesquisador Científico', 'INT 2', 'Ciências', 'Use Ciências na identificação de criaturas e em tarefas de sobrevivência previstas pelo poder.'],
  ['Proativo', 'AGI 2', 'Iniciativa', 'Um 19 ou 20 em qualquer dado de Iniciativa concede mais uma ação padrão no primeiro turno.'],
  ['Provisões de Emergência', '', '', 'Uma vez por missão, recupere seu estoque de emergência no interlúdio.'],
  ['Racionalidade Inflexível', 'INT 3', '', 'Use INT em vez de PRE para Vontade e para determinar PE.'],
  ['Rato de Computador', 'INT 2', 'Tecnologia', 'Com um computador, procure pistas sem consumir uma rodada uma vez por investigação.'],
  ['Resposta Rápida', 'AGI 2', 'Reflexos', 'Permite reagir à falha em Percepção para evitar ficar desprevenido.'],
  ['Talentoso', 'PRE 2', 'Artes', 'Use apresentações para impressionar um público.'],
  ['Teimosia Obstinada', 'PRE 2', 'Vontade', 'Por 2 PE, ganhe +5 para resistir a condições mentais ou mudanças de atitude.'],
  ['Tenacidade', 'VIG 2', 'Fortitude', 'Ao morrer, tente estabilizar-se com Fortitude DT 20. Cada nova tentativa na cena aumenta a DT em 10.'],
  ['Sentidos Aguçados', 'PRE 2', 'Percepção', 'Permite repetir o dado de falha por camuflagem.'],
  ['Sobrevivencialista', 'INT 2', 'Sobrevivência', 'Resista ao clima com +2 e atravesse terreno natural difícil sem perder deslocamento.'],
  ['Sorrateiro', 'AGI 2', 'Furtividade', 'Movimente-se normalmente em segredo e siga alvos sem depender de esconderijos.'],
  ['Vitalidade Reforçada', 'VIG 2', '', 'Fortitude +2 e mais 1 PV por nível ou 5% de NEX.'],
  ['Vontade Inabalável', 'PRE 2', '', 'Vontade +2 e mais 1 PE por dois níveis ou 10% de NEX.'],
];

const survival = [
  ['Classe', 'Empenho', 1, 'Some +2 a uma perícia gastando 1 PE.'],
  ['Classe', 'Aumento de Atributo', 3, 'Eleve um atributo e recalcule as estatísticas afetadas.'],
  ['Classe', 'Cicatrizado', 5, 'Um trauma prejudica a resistência ao perigo escolhido. Uma vez por sessão, sacrifique permanentemente PV ou PE para resistir a uma adversidade.'],
  ['Durão', 'Durão', 2, 'Receba 4 PV adicionais no estágio 2 e mais 2 PV no estágio 3.'],
  ['Durão', 'Pancada Forte', 4, 'Gaste 1 PE para rolar mais um d20 no ataque.'],
  ['Esperto', 'Esperto', 2, 'Treine mais uma perícia à sua escolha.'],
  ['Esperto', 'Entendido', 4, 'Escolha duas perícias treinadas fora de Luta e Pontaria. Por 1 PE, some 1d4 ao resultado de uma delas.'],
  ['Esotérico', 'Esotérico', 2, 'Use uma ação padrão e 1 PE para perceber energias do Outro Lado.'],
  ['Esotérico', 'Iniciado', 4, 'Aprenda um ritual do primeiro círculo.'],
];

export const horrorParanormal = Object.fromEntries(Object.values(paranormal).flat());
export const horrorAbilities = [
  ...Object.entries(classOptions).flatMap(([category, list]) => list.map(([name, detail]) =>
    ({ name, detail, category, group: 'Poderes de ' + category, tag: 'Classe', nex: 15 }))),
  ...Object.entries(paranormal).flatMap(([group, list]) => list.map(([name, detail]) =>
    ({ name, detail, category: 'Poderes paranormais', group, tag: 'Paranormal' }))),
  ...general.map(([name, requirement, skill, effect]) => ({
    name, category: 'Poderes gerais', group: requirement || 'Sem pré-requisito', tag: 'Geral',
    detail: [requirement && 'Requisito · ' + requirement + '.', skill && 'Treino em ' + skill + ' ou +2 se já treinado.', effect].filter(Boolean).join(' '),
  })),
  ...survival.map(([group, name, stage, text]) => ({
    name, group, stage, category: 'Sobrevivente', tag: 'Classe', detail: 'Estágio ' + stage + ' · ' + text,
  })),
].map(entry => ({ ...entry, source: 'Sobrevivendo ao Horror' }));
