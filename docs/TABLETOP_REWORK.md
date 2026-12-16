# PROTOCOLO DARKNESS RPG — TABLETOP REWORK

## 1. Objetivos e restrições

Manter o Tabletop 3D existente, reduzir armazenamento, tráfego, tamanho de respostas e carga de processamento, e permitir que computadores antigos e celulares básicos participem do mesmo encontro que dispositivos potentes. Preservar fichas, campanhas, tokens, iniciativa, regras, permissões e sincronização existentes. Não contratar planos maiores nem introduzir serviços pagos obrigatórios. Não prometer paridade visual ou FPS em todo hardware; preservar paridade funcional e informação autorizada.

Stack informada: React, Node.js, Socket.IO, Supabase, Vercel e Render. Confirmar no código as bibliotecas de renderização, versões, estruturas de dados e serviços efetivamente utilizados antes de escolher implementações. Os mapas são modelos 3D prontos de terceiros, geralmente GLB, possivelmente com geometria unificada e sem metadados semânticos. Não pressupor que o mestre produza mapas do zero, nem que todos tenham interiores.

## 2. Fase 0 — diagnóstico obrigatório

- Ler AGENTS.md, README, manifests, schema, rotas, componentes e eventos existentes. Identificar o fluxo de importação, upload, carregamento, edição, salvamento e sincronização de encontros e tokens 3D.
- Medir tamanho dos maiores JSON, mensagens Socket.IO, número de escritas, downloads repetidos, egress, armazenamento, FPS, frame time, draw calls, triângulos, texturas e memória quando observável. Não inventar métricas indisponíveis.
- Investigar o erro histórico ao salvar tokens 3D: “Não foi possível salvar os encontros Darkness. Os dados anteriores foram preservados.” Verificar Base64, payloads, limites HTTP/Socket.IO, persistência e mensagens reais de erro.
- Apresentar diagnóstico, arquivos envolvidos, dependências e plano incremental. Criar baseline e testes de regressão. Não alterar produção, credenciais ou apagar dados. Trabalhar em branch isolada; preservar mudanças locais do usuário.

## 3. Fase 1 — assets, armazenamento e tráfego

- Separar binários de JSON: banco e eventos guardam IDs, versão/hash, metadados, transformações e referências, não data URLs/Base64 de imagens ou modelos. Migrar legados de maneira compatível, idempotente e reversível; validar cópias antes de remover dados antigos.
- Biblioteca de assets reutilizáveis: deduplicação SHA-256, tamanho, MIME, versão, proprietário, escopo e autorização. Manter URLs temporárias fora do estado persistente. Evitar referências órfãs e exclusão de objetos em uso.
- Considerar Cloudflare R2 como provedor opcional de objetos, sem exigir assinatura paga. Verificar cotas e condições atuais, necessidade de método de pagamento e risco de cobrança excedente. Criar interface de armazenamento e preservar provedor atual até configuração autorizada. Usar orçamento conservador (ex.: 8 GB se a cota vigente for 10 GB), limites de upload/uso, monitoramento e recusa preventiva. Limite local não garante custo zero. Se custo zero estrito não puder ser assegurado, oferecer pacotes locais e manter serviço atual dentro das cotas. Não ativar cobrança nem migrar produção sem autorização.
- Upload e download direto ao provedor quando possível (URLs pré-assinadas de curta duração, CORS, validação e autorização no backend); nunca expor credenciais administrativas no frontend. Restringir tamanho e tipo, confirmar upload e escopo. Impedir acesso cruzado entre campanhas.
- IndexedDB (Dexie ou alternativa compatível) para cache binário por ID/hash/versão, com deduplicação de downloads simultâneos, eviction LRU, limite local, tratamento de quota, falha de cache e limpeza/logout. Cache não é backup; não guardar recursos secretos indiscriminadamente.
- Opcional: Darkness Asset Pack (ZIP + manifest com hashes, versões e licenças), importado pelo mestre/jogadores, sem necessidade de armazenar todos os binários remotamente. Validar tamanho descompactado, caminhos e arquivos. Não distribuir recursos cuja licença não permita.

## 4. Fase 2 — estado e sincronização

- Um único estado canônico de encontro, independente do renderizador: IDs, posições 3D x/y/z, rotação, escala, andares, objetos, iniciativa, permissões e regras. Separar estado persistente, transitório e preferências locais.
- Delta synchronization via Socket.IO: eventos pequenos e validados por sala/campanha; snapshot autorizado inicial e reconciliação após reconexão ou lacunas de revisão. Não reenviar GLBs, imagens ou encontro inteiro a cada movimento.
- Durante arraste, limitar frequência e interpolar no cliente; eventos voláteis apenas para prévias descartáveis. Posição final e operações críticas confiáveis, com confirmação, controle de revisão, autorização e idempotência apropriada.
- Agrupar salvamentos sujos (ex.: 15–30 segundos, ajustável), salvar operações críticas imediatamente, evitar escritas redundantes e perdas por concorrência. Memória do Render não é fonte permanente; garantir recuperação após reinício. Não confiar exclusivamente no fechamento da página para salvar.
- A câmera e as configurações gráficas são locais. Preservar névoa, visibilidade, permissões e segredos: não enviar dados não autorizados e não usar apenas ocultação visual como segurança.

## 5. Fase 3 — Darkness Adaptive Engine / renderização 3D

- Renderizar sob demanda quando cena estática; se React Three Fiber, avaliar frameloop="demand" e invalidate() para câmera, animações e eventos remotos. Suspender loops visuais de abas ocultas sem comprometer reconciliação do estado.
- Perfis Ultra Performance, Baixo, Médio, Alto, Ultra e modo automático; persistir preferência. Medir frame time/FPS com janela e histerese, ajustar qualidade sem oscilar. Permitir override manual. Metas iniciais: 30 FPS em hardware básico e 60 FPS em hardware capaz, não garantias.
- Limitar DPR/resolução interna, sombras, pós-processamento, partículas, luzes, distância de detalhe, antialiasing e resolução de textura. Não alterar informação tática autorizada, colisões ou regras com a qualidade gráfica.
- Otimizar GLB com glTF Transform, Meshopt/Draco quando compatível, texturas KTX2/Basis ou WebP conforme suporte; gerar variantes offline/na máquina do mestre quando viável. WebP reduz download, não necessariamente VRAM. Preservar original, materiais e animações necessários; validar decodificadores.
- Instancing de objetos realmente repetidos, culling, LOD e carregamento seletivo quando estrutura permitir. Modelos unificados não oferecem automaticamente instancing, LOD ou chunks sem processamento adicional. Variantes leves devem ser baixadas sem baixar primeiro o GLB pesado pelo jogador fraco.
- Gerenciar ciclo de vida de geometrias, texturas, materiais, render targets, URLs de blob e listeners; não descartar assets compartilhados em uso. Tratar perda de contexto WebGL e fallback. Web Workers apenas para tarefas compatíveis. Medir antes/depois.
- Chunk loading apenas para modelos divididos/preprocessados; não fingir streaming de um GLB monolítico já baixado. Luz estática pré-calculada se viável; regras de luz/visão independentes do efeito visual.

## 6. Fase 4 — Darkness Map Studio: conversão de GLB prontos

Objetivo MVP: converter modelos existentes no computador do mestre em imagens estáticas isométricas e superiores, sem Blender obrigatório e sem servidor GPU. Preservar o GLB original. Não exigir separação manual de cada malha.

### 6.1 Captura

- Reutilizar carregador/renderer existente se possível, com cena de exportação isolada e sem tokens dinâmicos, interface ou segredos. Validar materiais, extensões, eixos, unidades e transformações.
- Calcular bounding box mundial e enquadrar os oito vértices no espaço da câmera, preservando aspecto e margens; câmera ortográfica, azimute 45°, elevação ~35,264° (direção normalizada 1,1,1). Vista superior ortográfica também disponível.
- Interface de prévia, escala, enquadramento, orientação, iluminação, resolução (1024/2048/4096 conforme limites e memória) e corte horizontal ajustável. Three.js clippingPlanes podem ocultar geometria acima/abaixo de alturas mesmo em malhas unificadas; não criam interiores inexistentes, podem cortar objetos, não criam superfícies de fechamento automaticamente. Permitir ajuste manual de faixas por andar e configuração opcional de cortes laterais.
- Renderizar para buffer/target isolado e exportar Blob WebP com fallback PNG, sem Base64. Capturar pixels antes de o buffer ser descartado; tratar CORS, maxTextureSize, perda de contexto, falha de exportação e liberar recursos. Para grandes mapas, gerar tiles independentes por projeção coerente, com resolução e origem registradas.
- Salvar versão do asset original, imagem, dimensões, matriz view-projection ou câmera completa (incluindo transformações), orientação, plano/altura do piso, escala, bounds, offset, tiles e versão do formato. Invalidar/regenerar representações se mapa ou configuração mudar.
- MVP: uma orientação por andar. Posteriormente quatro orientações 0/90/180/270 graus sob demanda, cada uma com projeção própria. Evitar gerar 8 versões por padrão (custo de armazenamento).

### 6.2 Visualizador 2.5D e 2D

- Renderizador independente (PixiJS se compatível com stack, Canvas 2D para fallback); não carregar GLB nem inicializar renderizador 3D no modo leve. Lazy load do módulo e somente assets necessários. Usar imagem base + tokens/sprites + grid + ferramentas de interação.
- Compartilhar posições 3D e regras. Projetar ponto mundial em NDC usando a mesma matriz da captura: px=(ndcX+1)*width/2; py=(1-ndcY)*height/2. Para clique, inverter zoom/pan e projeção, lançar raio no plano do piso ou superfície navegável correspondente. Tratar andares e alturas. Não usar coordenadas de tela como estado canônico.
- Sincronizar movimento, rotação, iniciativa, seleção e demais ações existentes. Permitir alternar modos na mesma sessão, preservando posição e estado. Zoom/pan local e controles touch; fallback sem WebGL quando possível.
- Em primeira versão, imagens estáticas com tokens sobrepostos são aceitáveis se limitações de oclusão forem claras e não revelarem informação protegida. Porta ou móvel embutido não se torna interativo automaticamente. Não prometer equivalência de câmera livre em 2.5D.

### 6.3 Evolução — colisões, profundidade, andares e segredos

- Reutilizar colisões/navegação atuais, se houver. Caso contrário, gerar proposta por raycasting/BVH, amostragem de piso, inclinação, altura, espaço livre e obstáculos; permitir edição manual. Raios verticais sozinhos não identificam todas as paredes. Colisões e linha de visão devem ser coerentes nos modos.
- Capturar depth map alinhado à imagem (formato sem perdas e precisão apropriada, não WebP com perdas), com convenção e normalização explícitas. Usar shader para comparar profundidade de cenário e sprites/fragmentos; avaliar transparência e alturas. Alternativa: sprites/camadas de oclusão quando objetos separáveis. Depth map é evolução, não requisito do MVP.
- Separar objetos realmente dinâmicos do cenário estático, se possível. Para modelos unificados, admitir limitações e oferecer sobreposição/configuração manual. Não duplicar portas visíveis indevidamente.
- Névoa de guerra: não entregar ao jogador imagens completas contendo salas/segredos que ele não deve ver; gerar recortes/tiles ou composições autorizadas. Máscara no cliente não é proteção de informação. Validar permissões também para GLB, mapas de profundidade e caches.
- Mapas sem interiores modelados não podem ser convertidos em plantas internas automaticamente. Para estes, oferecer vista exterior, mapa 2D fornecido pelo mestre ou manter 3D quando adequado.

## 7. Critérios de aceitação e testes

- Encontros e tokens legados continuam acessíveis e editáveis; regressões cobertas. Erros de salvamento informam causa sem expor segredos e preservam dados anteriores.
- JSON e eventos não incluem binários Base64 novos. Download repetido usa cache válido. Upload inválido, quota excedida, falhas de rede e permissões incorretas são tratados.
- Dois clientes em modos distintos participam do mesmo encontro; movimentação em ambos aparece corretamente no outro; reconexão recupera estado, sem duplicação ou divergência.
- Converter ao menos um GLB com interiores expostos, um modelo fechado (limitações documentadas) e um de malha unificada. Verificar enquadramento, cortes, projeção e clique inverso, incluindo zoom/pan e diferentes pisos.
- Modo 2.5D não baixa o GLB nem executa renderização 3D contínua. Verificar no painel de rede e perfil de desempenho. Alternância de modo libera recursos. Testar celulares reais/PC fraco quando disponíveis; emulação não substitui hardware real.
- Comparar baseline e resultado: bytes transferidos, tamanho de payload, escritas, FPS/frame time, draw calls, tempo de carga e estabilidade. Não apresentar estimativas como resultados medidos.
- Verificar autorização, RLS/escopo, segredos e cache; não enviar conteúdo secreto indevidamente. Sem novas despesas obrigatórias.

## 8. Ordem sugerida e entregas

1. Diagnóstico, testes e baseline.
2. Remover Base64 dos fluxos novos e preparar migração compatível; deduplicação/cache e provedor opcional.
3. Deltas e persistência; corrigir erro de token.
4. Renderização sob demanda, presets, DPR, limpeza de memória e otimizações compatíveis.
5. MVP Map Studio: captura isométrica/superior, corte, metadados e visualizador 2.5D sincronizado.
6. Oclusão, navegação, múltiplas orientações, chunks e packs, conforme necessidade e testes.

Implementar por entregas pequenas, testáveis e reversíveis. Em cada etapa registrar arquivos alterados, decisões, comandos/testes e resultados, limitações, rollback e pendências. Manter arquitetura existente quando possível; não reescrever o projeto inteiro, não inventar APIs nem substituir funcionalidades sem justificativa. Atualizar este documento conforme descobertas e progresso. Configuração de serviços externos e alterações de produção exigem autorização explícita.

## 9. Referências técnicas para verificar conforme versões instaladas

- Three.js: https://threejs.org/docs/
- React Three Fiber: https://r3f.docs.pmnd.rs/advanced/scaling-performance
- PixiJS: https://pixijs.com/
- glTF Transform: https://gltf-transform.dev/
- Socket.IO: https://socket.io/docs/v4/
- Dexie: https://dexie.org/
- Cloudflare R2: https://developers.cloudflare.com/r2/pricing/
- Supabase: https://supabase.com/docs

Este documento é uma consolidação das propostas discutidas, não uma auditoria do repositório. Prioridades e escolhas concretas devem ser ajustadas após inspeção. Não há garantia de custo zero, performance universal nem conversão semântica perfeita de qualquer GLB.

## 10. Auditoria local de 12/12/2026

Branch `codex/tabletop-diagnostico`, criada a partir de main com alterações locais preexistentes, inclusive no editor Darkness, compressão e testes. Não há AGENTS.md no projeto. README, docs/PUBLICACAO_TABLETOP.md, manifests e migrações descrevem ambientes possíveis. Não houve consulta à produção nem confirmação das migrações aplicadas. Node local 24.14.1, alvo 22.x. Instalados React 19.2.0, Three 0.186.1, Fiber 9.8.1, Supabase JS 2.112.3 e Socket.IO 4.8.3.

### Caminhos críticos e compatibilidade

- App.js, TabletopSheetGate e pages/mesa.jsx controlam acesso, ficha e mesa 2D. pages/Tabletop3D.jsx incorpora ferramentas de sessão e alterna entre Canvas normal e TacticalTabletop. Este último também usa Fiber, OrbitControls e PlacedAssets. A opção tática atual ainda requer WebGL e modelos. Preservar rotas, CSS, fichas, painéis, turnos, cenas, música, pistas UV e permissões. Usar preferência local para a vista, mantendo tabletop_tipo 2d/3d e restrição de criação pelo proprietário (034 e 20261125).
- mesaApi.js carrega campanhas e sete coleções. ouvirCampanha assina oito tabelas via postgres_changes. O palco e ferramentas podem assinar separadamente. A demo usa localCampaignStorage, localTokenSync e eventos entre abas. backend/socket.js trata parties, sem ligação encontrada com a mesa em server.js. Não há tráfego Socket.IO da mesa para medir neste caminho. Não iniciar outro transporte antes de definir identidade, revisão e reconciliação. Conservar Realtime durante a transição.
- 2D usa chave cena:mídia e RPC mover_token_tabletop com fallback. 3D usa posicoes[__estado:tabletop3d:<mapa>] com x/z e elevation. Há consolidação por ficha, mescla de snapshots e fila por token/mapa. A fila agrupa patches pendentes no cliente, mas cada lote remoto lê e regrava posicoes inteiro, inclusive imagens antigas. Risco de sobrescrita entre abas. Portas também regravam mapas_3d. A câmera transmitida pelo mestre escreve clima_3d com intervalo mínimo de 400 ms. Preservar essa função separando transmissão efêmera da preferência local.
- DarknessEncounters → imageCompression → writeEspiralEncounter lê, normaliza e reserializa a biblioteca v1 no localStorage. WebP e recorte reduzem o token a até 80 KiB de data URL, mas retratos, cópias e encounterOrigin somam espaço. A falha do setItem precede HTTP. O limite de 5 × 1024² caracteres em backend/server.js não rege esta gravação. Quota, acesso bloqueado ou arquivo inválido são causas possíveis. A mensagem histórica literal não está mais nesta versão. O editor ainda substitui o detalhe por aviso genérico e registra exceções e chaves no console.
- placeEncounterToken3D → posicionarInimigoNoMapa → salvarEstadoToken3D faz duas leituras e duas escritas online no caminho normal. A primeira grava imagem_url diretamente. A segunda externaliza apenas o patch quando há endpoint. Possível gravação parcial. mediaStorage.js já calcula SHA-256 e compartilha promessas de imagens, mas mantém strings grandes como chaves. Não enviar automaticamente imagens privadas ao Worker.
- MapEditor3D → enviarModelo3DMapa aceita GLB ou GLTF e dependências. A demo guarda referências locais em IndexedDB e resolve blobs. Online exige R2 multipart (8 MiB por parte, 512 MiB por arquivo), apesar do bucket Supabase legado de 50 MiB (036). salvarMapas3DCampanha persiste a coleção JSONB (035). RemoteAsset resolve dependências, clona, prepara materiais e portas, centraliza, ancora no piso e normaliza o maior eixo do mapa para 12. Reaproveitar essa transformação na captura, inclusive transformações da instância. O carregador é criado por instância, sem configuração explícita de Draco, Meshopt ou KTX2. Cancelar o efeito não cancela o download. Há limpeza de materiais, mas falta auditar recursos compartilhados.
- DPR 1, limite de 1920×1080, tentativa WebGL econômica, fallback 2D, carregamento lazy e suspensão do Canvas em cenas estáticas já existem. Sombras, useFrame, relógio de 250 ms, obstrução, colisões, clima e animações exigem medição antes de ativar demand. RealisticAvatar3D solicita três GLBs em conjunto e usa partes de modelos diferentes. Seleção parcial deve respeitar essas combinações.
- Risco prioritário de confidencialidade. A migração 013 concede acesso amplo a anon em várias tabelas. O Worker serve GET público imutável antes da autenticação de escrita. Filtros por campanha e ocultação no cliente são insuficientes para segredos. Validar identidade e escopo no servidor antes de cache persistente ou mapas derivados. Testar com duas campanhas isoladas. Não aplicar SQL automaticamente.
- [Preços R2](https://developers.cloudflare.com/r2/pricing/) e [faturamento](https://developers.cloudflare.com/billing/troubleshoot/resolve-cannot-remove-payment-method/) consultados em 12/12/2026. Standard inclui por mês 10 GB-mês, 1 milhão de operações A e 10 milhões B, com saída gratuita e excedentes faturáveis. Assinatura por uso pode exigir retenção de meio de pagamento. Não verificada a conta. Orçamento de 8 GB não limita operações nem garante custo zero. Manter opção local.

### Linha de base

- Leitura agregada de backend/data/*.json, sem exibir conteúdo. 34 arquivos, 4.073.048 bytes, maior 655.964 bytes, 26 com data:image e 3.520.003 caracteres de URLs de imagem Base64. São dados locais de fichas, não uma amostra de campanhas remotas. Maior JSON em frontend/src/data com 877.983 bytes (ordemRulebook).
- Cabeçalhos GLB locais de Harper, Maya e Sam em frontend/public/tabletop/characters com 18.791.812, 20.601.480 e 21.109.796 bytes, respectivamente. Primitivas com 101.414, 102.036 e 91.610 triângulos e 10, 11 e 11 entradas de textura. Não equivalem a triângulos renderizados ou VRAM. Não há GLB de cenário nos arquivos versionados examinados.
- useTabletopTokenSync busca a campanha completa a cada 4 s visíveis e no foco/retorno online, descartando tudo exceto tokens. Oito consultas por ciclo bem-sucedido. Até 120 por minuto por cliente só no temporizador, cálculo sem sobreposição. Já evita concorrência e aba oculta.
- Pendentes de sessão controlada com mapa e dois clientes: HAR sem credenciais, bytes comprimidos, downloads frios/quentes, eventos e escritas por minuto, egress e uso real do provedor, tempo até interação, FPS, p50/p95 de frame, gl.info, heap, perda de contexto e liberação ao alternar. Repetir em repouso, movimento, mudança de mapa e reconexão, inclusive em hardware básico. Não extrapolar medições de Node para GPU.
- Antes das alterações, CI=true e `npm.cmd run test --workspace frontend -- --watchAll=false --runInBand tabletop Encounters mesaApi mediaStorage espiralEncounter localTokenSync localCampaignStorage` passou 366/370 testes. Falhas em DarknessEncounters (equipamentos e êxitos), tabletopScene (identificador de apresentação) e App.tabletop (novo mestre). Node --test em worker, multipart, tabletopCollision, tabletopMaterials e tabletopDoors passou 42/42.

### Checklist incremental

- [x] Mapear fluxos, dependências, compatibilidade, limites e riscos. Registrar baseline local.
- [x] Reproduzir falha de cota simulada, preservar rascunho e informar causa segura. Medir consultas com cliente simulado e reduzir a verificação periódica sem alterar eventos.
- [ ] Medir sessão real controlada e resolver divergências da suíte inicial.
- [ ] Definir autorização de assets e persistência local durável separada do cache. Tirar binários novos de retrato, token, imagem_url e patches. Verificar cópias e manter leitura v1 e rollback. Deduplicar por escopo/hash, limitar armazenamento e testar quota, logout, expiração e falhas.
- [ ] Adaptar posições antigas para x, altura, z por mapa/andar com calibração de imagens 2D e isométricas fornecidas pelo mestre. Preservar mapas sem calibração. Testar ida e volta, permissões e iniciativa.
- [ ] Atualização atômica com revisão, deltas autorizados, confirmação final e ressincronização após lacunas. Medir antes de agrupar escritas. Preservar recuperação após reinício.
- [ ] Perfis, invalidação, recursos compartilhados e variantes leves. Testar câmera, movimento, portas, colisões, luz e animações.
- [ ] Captura isolada ortográfica superior/isométrica, cortes, Blob e matriz por andar. Validar três cenários da seção 7. Canvas 2D independente com inversão de clique, toque, zoom e pan, sem Three ou GLB. Testar dois modos simultâneos e recortes autorizados.
- [ ] Avaliar profundidade, navegação, orientações, tiles, chunks e packs após MVP. Comparar com baseline antes de publicar.

### Entrega 0.1 — diagnóstico e primeiras correções locais

1. Executar `node scripts/tabletop-baseline.mjs` na raiz para reproduzir os totais de JSON e GLB acima. O script somente lê arquivos e imprime agregados. As URLs Base64 correspondem a 86,4% dos bytes da amostra local. Não usar essa fração como previsão de economia da mesa.
2. Em components/espiral/DarknessEncounters.jsx e utils/espiralEncounters.js, o editor exibe erro de cota, bloqueio de acesso ou arquivo inválido no próprio diálogo. Retirados logs de exceções e chaves e uma normalização redundante. Teste dirigido com DarknessEncounters e espiralEncounters, filtro `preserva|corrompido|envia, salva`, 6/6 passaram. DarknessEncounters.test.jsx injeta exceções, verifica o conteúdo anterior, o rascunho e nova tentativa. A causa da ocorrência histórica permanece sem confirmação. O formato v1 e os binários antigos continuam intactos. O limite de armazenamento ainda pode ser atingido.
3. Em services/mesaApi.js e components/tabletop/useTabletopTokenSync.js, a leitura periódica usa a relação de 001 com os IDs de cena e mídia de 005. A demo não resolve mapas ou documentos nessa leitura. Os testes mesaApi.polling e useTabletopTokenSync passaram 3/3. O cliente simulado contou 8 chamadas de tabela antes e 1 depois, redução de 87,5% nesse caminho. Ainda busca todas as linhas de token da campanha. Não mede bytes de rede ou custo SQL. Em esquema legado sem relação ou coluna de mídia há uma tentativa adicional antes da leitura completa. Recusa de acesso não aciona fallback. mesaApi.test.js compara também os tokens locais.
4. Corrigido o padrão numérico do teste de ID em utils/tabletopScene.test.js. Repetido o comando React da linha de base, 372/375 passaram em 71 suítes. Persistem três falhas anteriores. App.tabletop espera um link chamado exatamente “Meus personagens”, mas o cabeçalho inclui o nome do mestre. DarknessEncounters espera detalhes antigos do dano e o botão “Rolar teste”, enquanto o componente exibe o total e usa “Preparar oposição”. Conferir os requisitos dessas telas antes de modificar os testes ou o comportamento. Nenhuma falha nova. git diff --check nos arquivos rastreados editados não indicou erros de espaços.

Rollback independente, sem migração de dados. Para desfazer a leitura reduzida, voltar o hook para buscarCampanhaPorCodigo e consumir campaign.tokens, revertendo os trechos correspondentes do serviço e testes. Para desfazer os avisos, reverter apenas os trechos desta entrega no editor e utilitário. Evitar restaurar arquivos inteiros, pois há trabalho local anterior. Nenhuma publicação, alteração de conta, serviço, schema ou credencial.
