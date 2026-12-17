// Metadados para os cards e rolagens da ficha. Categorias e carga das tabelas do suplemento.
const weapons = [
  ['Pregador pneumático', '0', '1d4', 'x4', 'Curto', 'P', 1, 'Pontaria'],
  ['Estilingue', '0', '1d4', 'x2', 'Curto', 'I', 1, 'Pontaria'],
  ['Revólver compacto', 'I', '2d4', '19/x3', 'Curto', 'P', 1, 'Pontaria'],
  ['Baioneta', '0', '1d4', '19', '—', 'P', 1, 'Luta'],
  ['Faca tática', 'I', '1d6', '19', 'Curto', 'C', 1, 'Luta'],
  ['Gancho de carne', '0', '1d4', 'x4', '—', 'P', 1, 'Luta'],
  ['Bastão policial', 'I', '1d6', 'x2', 'Curto', 'I', 1, 'Luta'],
  ['Picareta', '0', '1d6', 'x4', '—', 'P', 1, 'Luta'],
  ['Shuriken', 'I', '1d4', 'x2', 'Curto', 'P', .5, 'Pontaria'],
  ['Pistola pesada', 'I', '2d8', '18', 'Curto', 'B', 1, 'Pontaria'],
  ['Espingarda de cano duplo', 'II', '4d6', 'x3', 'Curto', 'B', 2, 'Pontaria'],
];

const general = [
  ['Amuleto sagrado', '0', 1, '+2 em Religião e Vontade.'],
  ['Celular', '0', 1, 'Permite comunicação e pesquisa com acesso à rede.'],
  ['Chave de fenda universal', '0', 1, '+2 ao criar ou reparar objetos.'],
  ['Chaves', '0', 1, 'Ajudam a distrair em cenas de furtividade.'],
  ['Documentos falsos', 'I', 1, 'Bônus social quando a identidade apresentada for relevante.'],
  ['Manual operacional', 'I', 1, 'Leitura de interlúdio para auxiliar uma perícia específica.'],
  ['Notebook', '0', 2, 'Auxílio em pesquisa e obtenção de informações.'],
  ['Dinamite', 'I', 1, 'Consumível de área.'],
  ['Explosivo plástico', 'I', 1, 'Consumível de área.'],
  ['Galão vermelho', '0', 2, 'Item de cenário com efeito de fogo.'],
  ['Granada de gás sonífero', 'I', 1, 'Efeito de sono em área.'],
  ['Granada de PEM', 'I', 1, 'Interfere em itens eletrônicos e criaturas de Energia.'],
  ['Alarme de movimento', '0', 1, 'Sinaliza movimento na área monitorada.'],
  ['Alimento energético', 'II', 1, 'Recuperação de 1d4 PE.'],
  ['Aplicador de medicamentos', 'I', 1, 'Armazena uma dose para aplicação rápida.'],
  ['Braçadeira reforçada', 'I', 1, '+2 na RD de bloqueio.'],
  ['Coldre saque rápido', 'I', 1, 'Permite saque rápido uma vez na rodada.'],
  ['Equipamento de escuta', 'I', 1, 'Capta sons próximos.'],
  ['Estrepes (saco)', '0', 1, 'Obstáculo em perseguições.'],
  ['Faixa de pregos', 'I', 2, 'Obstáculo em cenas com veículos.'],
  ['Isqueiro', '0', .5, 'Fonte portátil de chama e luz.'],
  ...['Antibiótico', 'Antídoto', 'Antiemético', 'Antihistamínico', 'Anti-inflamatório', 'Antitérmico', 'Broncodilatador', 'Coagulante']
    .map(name => [name, 'I', .5, 'Medicamento de uso único. Consulte o efeito na p. 43 do suplemento.']),
  ['Óculos de visão noturna', 'I', 1, 'Visão no escuro com penalidade contra luz intensa.'],
  ['Óculos escuros', '0', 1, 'Evita a condição ofuscado.'],
  ['Pá', '0', 2, '+5 em Força para escavar ou remover entulho.'],
  ['Paraquedas', 'I', 2, 'Pode anular dano de queda.'],
  ['Traje de mergulho', 'I', 2, 'Proteção e reserva de ar para exploração subaquática.'],
  ['Traje espacial', 'II', 5, 'Vestimenta para ambientes de vácuo.'],
];

const paranormal = [
  ['Catalisador ampliador', 'I', .5, 'Aumenta o alcance em um passo ou duplica a área.'],
  ['Catalisador perturbador', 'I', .5, '+2 na DT do ritual.'],
  ['Catalisador potencializador', 'I', .5, 'Acrescenta um dado de dano ao ritual.'],
  ['Catalisador prolongador', 'I', .5, 'Duplica a duração de um ritual compatível.'],
  ['Ligação Direta Infernal', 'II', 1, 'Altera a condução de veículos por meios paranormais.'],
  ['Medidor de Condição Vertebral', 'II', 1, 'Indicador paranormal do estado físico do agente.'],
  ['Pé de Morto', 'II', 1, '+5 em Furtividade e menor visibilidade ao se mover.'],
  ['Pendrive selado', 'II', .5, 'Protege arquivos da influência da Energia.'],
  ['Valete da Salvação', 'I', .5, 'Revela uma saída próxima ou garante um atalho na perseguição. Uso único.'],
];

const cursed = [
  ['Ampulheta do Tempo Sofrido', 'II', 1, 'Morte', 'Por 5 PE, antecipe uma ação de interlúdio e devolva o tempo depois.'],
  ['Arreio Neural', 'II', 1, 'Energia', 'Converte parte dos estímulos elétricos em PE.'],
  ['Câmera Obscura', 'III', 1, 'Conhecimento', 'Versão amaldiçoada da câmera de aura paranormal.'],
  ['Centrifugador Existencial', 'III', 1, 'Energia', 'Um desdobramento temporal proporciona outro turno, com risco para o usuário.'],
  ['Conector de Membros', 'III', 1, 'Sangue', 'Reconecta uma parte perdida com possíveis efeitos adversos.'],
  ['Dose d’A Praga', 'III', 1, 'Sangue', 'Concede poderes temporários de Sangue com consequências ao fim da cena.'],
  ['Enxame Fantasmagórico', 'III', 1, 'Conhecimento', 'Manto de invisibilidade que causa 1 de dano mental por turno.'],
  ['Espelho Refletor', 'II', 1, 'Energia', 'Permite observar lugares fora do campo de visão.'],
  ['Fuzil Alheio', 'IV', 2, 'Energia', 'Dano de Energia sem consumo de munição.'],
  ['Injeção de Lodo', 'II', .5, 'Morte', 'Evita a próxima queda a zero PV na cena, mas impõe vulnerabilidades.'],
  ['Instantâneo Mortal', 'II', .5, 'Morte', 'Fotografia que auxilia a procura de pistas por 1 PE.'],
  ['Mandíbula Agonizante', 'II', 1, 'Sangue', 'Cria uma distração sonora paranormal.'],
  ['A Primeira Adaga', 'III', 1, 'Medo', 'Componente ritualístico com custo em vitalidade.'],
  ['Projétil de Lodo curto', 'I', 1, 'Morte', 'Munição amaldiçoada.'],
  ['Projétil de Lodo longo', 'II', 1, 'Morte', 'Munição amaldiçoada.'],
  ['Rádio Chiador', 'II', 1, 'Morte', 'O chiado denuncia a proximidade de criaturas.'],
  ['Repositório do Fracasso', 'II', 1, 'Conhecimento', 'Troque uma carga por 1d4 PE e sofra uma penalidade cumulativa em Vontade.'],
  ['Retalho Tenebroso', 'II', 1, 'Sangue', 'Confere faro e visão no escuro, com vulnerabilidade a Morte.'],
  ['Tábula do Saber Custoso', 'II', 1, 'Conhecimento', 'Concede conhecimento temporário com custo mental.'],
];

export const horrorEquipment = [
  ...weapons.map(([name, category, damage, critical, range, type, spaces, skill]) => ({
    name, category, spaces, group: 'Armas', damage, skill,
    stats: ['Dano ' + damage, 'Crítico ' + critical, 'Alcance ' + range, 'Tipo ' + type],
  })),
  ...[...general, ...paranormal].map(([name, category, spaces, effect], index) => ({
    name, category, spaces, group: index < general.length ? 'Equipamentos' : 'Itens paranormais', stats: ['Efeito ' + effect],
  })),
  ...cursed.map(([name, category, spaces, element, effect]) => ({
    name, category, spaces, group: 'Itens amaldiçoados', stats: ['Elemento ' + element, 'Efeito ' + effect],
  })),
].map(({ stats, ...item }) => ({
  ...item, source: 'Sobrevivendo ao Horror',
  detail: ['Categoria ' + item.category, ...stats, 'Espaços ' + item.spaces.toLocaleString('pt-BR')].join(' · '),
}));
