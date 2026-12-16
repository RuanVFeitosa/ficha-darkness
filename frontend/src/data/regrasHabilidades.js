export const REGRAS_HABILIDADES = [
  'Use apenas o texto do nível atual. Antes de rolar, ajuste os dados na escala d4, d6, d8, d10 e d12.',
  'Use no máximo um Impulso e uma Tensão por teste. Escolha uma fonte por lado. Pressão ocupa o espaço de Impulso. Reduzir um dado adicional abaixo de d4 o anula.',
  'O Domínio concedido substitui o habitual nesse teste, mesmo sem reserva. Use apenas um Domínio. Aplique uma única conversão de resultado após a comparação, sem apagar Conflito.',
  'Resolva ataques extras separadamente, com os custos normais e sem gerar outros ataques. Integridade fica entre zero e o máximo. Recuperá-la não remove Traumas.',
].join(' ');

export function publicarHabilidade(entry) {
  return { ...entry, detail: entry.levels[0], rules: REGRAS_HABILIDADES };
}
