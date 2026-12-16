export const normalizarMidiasCena = (cena = {}) => {
  // Durante a edição existem, ao mesmo tempo, os campos vindos do Supabase
  // (imagens_cena/mapas_batalha) e os campos usados pela interface
  // (imagensCena/mapasBatalha). A interface precisa ter prioridade, inclusive
  // quando o array está vazio, para que adicionar/remover mídias seja persistido.
  const temImagensDaInterface = Object.prototype.hasOwnProperty.call(cena, "imagensCena");
  const temMapasDaInterface = Object.prototype.hasOwnProperty.call(cena, "mapasBatalha");
  const imagensOrigem = temImagensDaInterface ? cena.imagensCena : cena.imagens_cena;
  const mapasOrigem = temMapasDaInterface ? cena.mapasBatalha : cena.mapas_batalha;
  const imagens = Array.isArray(imagensOrigem) ? imagensOrigem : [];
  const mapas = Array.isArray(mapasOrigem) ? mapasOrigem : [];
  const imagemAntiga = cena.imagemUrl || cena.imagem_url;
  const mapaAntigo = cena.mapaUrl || cena.mapa_url;
  return {
    ...cena,
    visualizarTodos: cena.visualizar_todos ?? cena.visualizarTodos ?? true,
    jogadoresVisiveis: Array.isArray(cena.jogadores_visiveis)
      ? cena.jogadores_visiveis.map(String)
      : Array.isArray(cena.jogadoresVisiveis)
        ? cena.jogadoresVisiveis.map(String)
        : [],
    dificuldades: cena.dificuldades || {ambiente:4,combateAmbiente:4,conflitos:4},
    lojaDisponivel: Boolean(cena.loja_disponivel ?? cena.lojaDisponivel),
    cenaEspecial: Object.prototype.hasOwnProperty.call(cena,'cenaEspecial') ? cena.cenaEspecial : (cena.cena_especial || null),
    imagensCena: imagens.length ? imagens : imagemAntiga ? [{ id: `cena-${cena.id || "nova"}-1`, nome: "Cena principal", url: imagemAntiga }] : [],
    mapasBatalha: mapas.length ? mapas : mapaAntigo ? [{ id: `mapa-${cena.id || "nova"}-1`, nome: "Mapa principal", url: mapaAntigo, larguraGrade: cena.largura_grade || cena.larguraGrade || 12, alturaGrade: cena.altura_grade || cena.alturaGrade || 8 }] : [],
  };
};
