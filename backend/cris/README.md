# Importação de agentes públicos do CRIS

No Windows, use Node 22 com o Edge ou Chrome instalado. Na Render, o comando `npm install` na raiz executa o `postinstall` que instala o Chromium e confirma a conexão com o navegador. Procure por `[CRIS] Navegador pronto` no log de build. Se os scripts de instalação estiverem desativados, use `npm install && npm run setup:cris`. O Dockerfile já executa essa etapa explicitamente.

Para testar a inicialização sem consultar nenhuma ficha, execute `npm run check:cris`. Para instalar e testar em outro servidor Linux, execute `npm run setup:cris`.

O leitor usa o Edge instalado no Windows, Chrome no macOS e Chromium do pacote @sparticuz/chromium no Linux. Para usar outro executável de Chromium, configure `CRIS_CHROME_PATH` no ambiente do servidor.

A rota `POST /api/ordem/cris/:id` aceita apenas o ID de 20 caracteres de um agente. O servidor abre o endereço oficial em uma sessão sem login, lê os campos públicos e fecha o navegador. Uma importação por vez é permitida por processo. A ficha só é salva no navegador do jogador após confirmação. Mudanças no layout do CRIS podem exigir ajustes nos seletores de `index.cjs`.

Para testar os seletores com HTML de exemplo, execute `node --test backend/cris/reader.test.cjs` após instalar as dependências do projeto. Para conferir a integração, use um link público em **Seus personagens → Importar ficha de Ordem Paranormal** e compare os recursos, atributos e perícias da prévia com a ficha original.
