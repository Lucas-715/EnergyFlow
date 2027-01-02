# Diário de entrega

## Preparação • 01/01/2027

Pasta dedicada sem histórico, remoto oficial sem referências (exit 0), main nova, leitura e envio HTTPS conferidos, identidade local da conta verificada com noreply. Git 2.55, Node 24.18, Python 3.12. Docker, psql e pnpm ausentes do PATH. Originais e dados privados excluídos com git check-ignore. Dez páginas conferidas. Sem AGENTS.md aplicável.

## Capacidades locais

Inventário de projeto, usuário, plugins e catálogo inicial sem estas skills. Instaladas no projeto em .agents/skills, sem ativação global. Conferidos nomes, descrições, licenças, referências Markdown, ausência de links e igualdade de hash dos auxiliares. Instruções acessíveis por leitura local. Na retomada, as cinco capacidades foram reconhecidas no catálogo do host, incluindo quatro módulos Superpowers e grilling. Os nove módulos estão em disco. O arquivo grill-me restringe a invocação automática e a entrada ativa é grilling. Não houve reinstalação. [Escopo e recarga](https://developers.openai.com/codex/skills/).

|Origem|Revisão|Módulos validados|Uso previsto|
|---|---|---|---|
|obra/superpowers|522986dabe61efd8bee711a6ffe30df679cf6195|writing-plans, test-driven-development, systematic-debugging, verification-before-completion|Planejamento, teste, diagnóstico e confirmação locais|
|mattpocock/skills|558baad362af1352fb24c7998d758ba15ed8d581|grill-me → grilling|Revisão manual, decisões delegadas pelo responsável|
|DietrichGebert/ponytail|c01848810e995f356b91dfcf5d1d24fa8c5dda67|ponytail|Redução de dependências|
|cloudflare/security-audit-skill|ff8913ca900023b4b50b7d0db54fb9c321d7d29f|security-audit|Revisão defensiva manual sem auditoria externa|
|pbakaus/impeccable|b6ac55db8e4d880695f2a5f03dc39e9facf0e839|impeccable, referências e NOTICE|Aplicação manual das referências, sem launcher que baixa executável|

## Matriz final das dez páginas

|Página|Prioridade|Requisito|Arquivo|Teste ou evidência|Situação|
|---|---|---|---|---|---|
|1|P0|Comparar A e B|apps/bff/energy.ts|energy.spec.ts e api.spec.ts, 3 e 6 kWh, R$ 2,70 extra|implementado e testado|
|2|P0|Cinco rotas e evidência por sala|apps/web/main.tsx|e2e/energy.spec.ts e docs/capturas, 360, 768 e 1440 px|implementado e testado|
|3|P0|Semana sintética e reenvio|tools/simulator/simulator.py|pytest e Supertest, 30.230 únicos de 30.240 esperados|implementado e testado|
|4|P0|Fluxo de ponta a ponta|apps/bff/main.ts, packages/contracts|Playwright, API e CSV conferidos por tools/measure.mjs|implementado e testado|
|5|P0|Banco, autorização e execuções|infra/migrations, apps/bff/auth.ts|PostgreSQL, PGlite, 401/403/404/409, tools/oidc-check.mjs|implementado e testado|
|6|P0|Episódios, lacunas e previsão|apps/bff/rules.ts, tools/forecast|Jest, C com 50/60 e MAE 0,14801 kWh|implementado e testado|
|7|P1|CI, central, mensageria e telemetria|.github, apps/alerts-remote, apps/bff/worker.ts|Actions, test:remote, queue-check.mjs e OTLP local|implementado e testado|
|7|P2|Perfis de infraestrutura, painel Grafana, SonarQube e modelo GitLab|infra, .gitlab-ci.yml|Arquivos presentes, sem execução integrada dos serviços|implementado sem validação|
|8|P0|Sequência e retomada|docs/STATUS.md|Histórico Git e diário abaixo|documentado|
|9|P2|Hipótese de piloto físico|docs/MATERIAIS.md|Quantidades, adaptador, referências e limites profissionais|documentado|
|10|P1|Entrega e avaliação local|README.md, docs/DEMO.md, docs/VERIFICACAO.md|Vídeo local, inicialização isolada, 40 consultas por rodada, testes e rubrica|implementado e testado|
|10|P1|Avaliação com três colegas|docs/DEMO.md|Protocolo pronto, nenhum participante ou resultado atribuído|pendente|

## Como retomar

- [x] Aplicação, perfis locais, suíte, comparação numérica e gravação.
- [x] Referências de engenharia, decisões, roteiro e [avaliação](VERIFICACAO.md).
- [ ] Validar Compose, Grafana e SonarQube com Docker disponível.
- [ ] Conduzir as três sessões de uso e testar com leitor de tela.

Primeiro execute `git status -sb` e compare `git rev-parse HEAD` com `git ls-remote origin refs/heads/main`. Confira o inventário das capacidades. Use `npm.cmd run verify` para reproduzir a suíte e `npm.cmd run demo` para abrir o painel. Os próximos passos no diário abaixo refletem o ponto de cada entrega.

## Diário dos marcos

O primeiro passo após a preparação foi escrever um teste de 120 minutos com reenvio, inicialmente vermelho.

### M1 • simulador e energia

Checkpoint de preparação 6e610f3 conferido em origin/main. Falha inicial por ausência dos dois módulos. `pnpm test` passou com Jest 1 e pytest 3, `tsc --noEmit` sem erros. 120 minutos = 3 kWh e R$ 2,70 com ou sem duplicata. 30.250 mensagens, 30.230 únicas, cinco atrasos. Próximo comando • `pnpm test:api` para validar ingestão com PostgreSQL.

### M2a • episódios

M1 confirmado em f044498. `jest --runInBand` passou em 4 testes e `tsc --noEmit` passou. apps/bff/rules.ts considera o mesmo minuto dos dias anteriores válidos, pelo menos quatro e mediana positiva. Testados ausência, igualdade, exceção, fim, disparo e duração integral. Próximo • integrar migrations e executar Supertest com o BFF.

### M2b • PostgreSQL e NestJS

M2a confirmado em 7769671. Compilação TypeScript e 8 testes Jest aprovados (22,27 s na última rodada), incluindo Supertest em processo real, PGlite isolado, migration 001, importação HTTP via Python, 30.230 únicos, custos 2,70 e 5,40, C 50/60 e 61 linhas com cabeçalho. Concorrência, 401/403/404/409, validação por item, sobreposição, vigência à meia-noite e preservação do reconhecimento após atraso cobertos. Próximo • compilar React e validar os mesmos dados na tela.

### M3–4 • operação no navegador

API confirmada em 2055ef0. Vite gerou o painel e as cinco rotas. Jest/RTL 2 testes e Playwright 5 cenários aprovados em 19,5 s contra API e banco locais. Inspeção inicial em 1440/768/360, depois segunda passagem com erros e perfis. Ajustados eixo horário, escala móvel, indicação de B e linha de navegação. Evidências em docs/capturas e e2e/energy.spec.ts. Próximo • validar Storybook, inicialização limpa, perfis e automação.

### M5 • identidades e inicialização

Painel confirmado em 00ea054. PostgreSQL nativo 17.12 em loopback, isolado, passou 8 testes do BFF em 12,27 s. Keycloak 26.8.4 na JVM 21 importou o realm gerado localmente. `node tools/oidc-check.mjs` aprovou login S256 de reader e operator, acesso de serviço e 401 do cabeçalho de demo com NODE_ENV de produção. Nova rodada em PGlite com `npm test` passou Jest 10 e pytest 3. Compose sem execução neste host. Próximo • Storybook, contratos e automação de qualidade.

### M6 • contratos, componentes e CI

M5 confirmado em 62151ca. Storybook 10.6.11 compilado após isolar cache e resolver bloqueio de leitura do empacotador. Contrato NestJS gerado e convertido em tipos para o painel. `npm run lint` passou. `npm test` passou 11 testes Jest e 3 pytest, incluindo reprodução pausada, avanço, falha injetada e isolamento. gitleaks 8.28.0 sem achados nos seis commits anteriores. Modelos GitHub, GitLab e Sonar preparados sem comprovar serviços externos. Próximo • verificar falha do remoto em build independente.

### M7A • central independente

Qualidade confirmada em 8218f18. Builds de apps/web e apps/alerts-remote concluídos. `tsc --noEmit` e `npm run test:remote` passaram. Com 4174 fechada, a recusa da conexão é esperada. Verificados aviso, nova tentativa, visão geral e detalhes. Com o módulo servido, a central v1 carregou o filtro de B no Chromium. Próximo • exercitar outbox e recuperação.

### M7B e M7C • recuperação e telemetria

M7A confirmado em fb23400. RabbitMQ 4.1.4 com plugin MQTT e PostgreSQL 17 nativos de teste. `node tools/queue-check.mjs` passou duas vezes. Repetição após reinício, 1 efeito, revisão de mensagem inválida, correlação e chegada de traces e métricas OTLP. Última amostra com atraso configurado de 250 ms mostrou 11 ms no lote e 332 ms no consumo. TypeScript e lint passaram. Painel Grafana preparado, sem renderização. Próximo • experimento temporal de 12 semanas.

### M7D • experimento independente

Eventos e telemetria confirmados em c322b22. Dois testes pytest da previsão passaram. A semente 42 gerou 2.016 horas, MAE de 0,14801 kWh contra 0,30054 da semana anterior. Seis de seis episódios encontrados entre oito indicações. Chromium exibiu a tabela das 24 horas do primeiro dia de teste. Próximo • relatório diário, Helm e verificações finais.

Correção de reprodutibilidade • o primeiro diff detectou CRLF no arquivo gerado no Windows. A saída passou a usar LF e foi formatada com Prettier.

### M7E • infraestrutura opcional

Previsão confirmada em c64bc5a. Relatório com compilação estrita, 120 amostras e repetição verificados em `npm run report` e asserção do handler. Helm 3.19.0 validou chart com lint e template sem falhas. Build do container, cluster e nuvem não executados. MongoDB adiado conforme decisão em docs/INFRA.md. Próximo • verificação de primeira inicialização, carga, documentação e revisão.

### M8a • evidências de aceitação

Infra confirmada em ef6a8e2 e [CI aprovada](https://github.com/Lucas-715/EnergyFlow/actions/runs/53176924264). Instalação offline da árvore desse commit passou 11 Jest, 3 pytest e 5 E2E. Depois, mais quatro testes de componentes/cache e um fluxo E2E de pausa, aceleração e encerramento passaram isoladamente. `node tools/measure.mjs` validou SQL, API, CSV, reinício e 40 consultas sem erro. Gravação local de 180,28 segundos. Próximo • revisão final, documentação e suíte conjunta.

### Revisão de persistência dos filtros

Evidências confirmadas em 5f9309f. Reproduzido o retorno indevido de 83,33% para 99,31% após recarregar detalhes de C. Recorte horário, resolução, escala do painel e prédio passaram à URL. TypeScript, Vite e três testes Playwright com recarga passaram em 5,5 s. Próximo • `npm run verify` para fechar a revisão conjunta.

### Revisão do gráfico horário

Retomada em 52e889e, local e remoto iguais. As três larguras falharam ao verificar o fim do recorte de C em resolução horária. O gráfico tratava um agregado como um minuto. Agora lê minutos com cache enquanto tabela e CSV mantêm o agregado. A lacuna continua explícita nas três grandezas. Build e 6 testes Playwright aprovados em 20,3 s na etapa de navegador. Próximo • validar separação entre perfis e rodar `npm run verify`.

### M8b • revisão de segurança e suíte conjunta

Commit 8d7d445 e [CI](https://github.com/Lucas-715/EnergyFlow/actions/runs/53178297495) confirmados. O iniciador aceitava o perfil leve ao solicitar o completo. Corrigido e retestado com servidor ativo. Remoto desativado sob OIDC e escopos de cliente explícitos no realm. Keycloak 26.8.4 em memória, login leitor e operador, serviço, negação do cabeçalho de teste e ausência de acesso à porta 4174 verificados. `npm run verify` passou 16 Jest, 5 pytest incluindo previsão e 6 Playwright. Contratos regenerados sem diferenças, relatório e teste do remoto passaram. Próximo • fechar documentação, matriz e repetir inicialização limpa.

### M8c • concorrência no relógio

87735e4 chegou à [CI](https://github.com/Lucas-715/EnergyFlow/actions/runs/53178661524). Em uma nova instalação congelada, o avanço após a pausa retornou 409 com um ciclo ainda em andamento. Novo teste simultâneo também reproduziu 409. A fila por execução passou a ordenar os comandos e a reler o minuto observado. Dois avanços de 120 minutos agora chegam a 2.520 e 2.640. `npm run verify` aprovado com 17 Jest, 5 pytest e 6 Playwright. Medição em banco limpo confirmou SQL, API e CSV. Próximo • corrigir foco da área rolável detectado no celular e repetir a suíte isolada.

### M8d • leitura por teclado e verificação isolada

a2b39ff confirmado. axe-core 4.11.1 sinalizou a tabela de leituras em 360 px. Atribuímos foco, nome e contorno às duas áreas de tabela. Reteste das cinco rotas em 360, 768 e 1440 px sem violações automáticas nas regras selecionadas. Verificação adicional das cores computadas em amostras de texto com contraste de 5,65 a 14,15 para 1. A cópia isolada atualizada passou `pnpm verify` com 17 Jest, 5 pytest e 6 Playwright, incluindo rolagem pela seta para a direita. Reinício com `npm run down` e `npm run demo` verificado. Próximo • conferir links, registrar matriz final e comparar hashes.

### M8 • fechamento da entrega local

b96e994 conferido na main remota. A CI de a2b39ff [passou](https://github.com/Lucas-715/EnergyFlow/actions/runs/53179102214). Suíte final na pasta principal com `npm run verify` passou em lint, build, 17 Jest, 5 pytest e 6 Playwright. Contratos regenerados sem diferenças. Conferidos 47 links locais, respostas 200 das cinco rotas e da saúde, 30.230 leituras após reinício e gitleaks sem achados no histórico anterior a este commit. Roteiro, matriz, resultados, limitações e notas publicados na documentação. Para retomar, execute `git status -sb` e siga a seção Como retomar acima. As verificações de serviços opcionais e a avaliação com pessoas permanecem separadas da entrega local.

### Retomada após M8 • tarifas por hora e validação cruzada

A main local, origin e o GitHub estavam em 3f1ffd0 com [CI aprovada](https://github.com/Lucas-715/EnergyFlow/actions/runs/53179487148). Releitura das dez páginas, prompt v4 e documentação concluída. Inventário dos nove módulos preservado. A API horária informava apenas a tarifa do primeiro minuto. O novo teste reproduziu a ausência da lista de tarifas. O contrato agora expõe os valores distintos e o painel apresenta até quatro casas na tarifa.

A suíte principal passou 17 Jest, 5 pytest e 7 Playwright no Chromium. Os mesmos 7 fluxos passaram no Firefox. Em PostgreSQL 17.12 isolado, 11 testes do backend passaram. O novo confronto de SQL, API e CSV confirmou R$ 6,23775 na sala B com vigência às 17h30 e R$ 5,40 na execução original. Foram 40 consultas sem erros e p95 de 658 ms com testes em paralelo. As cinco rotas e a saúde responderam 200 em 3100, com 30.230 leituras originais. Para retomar execute `git status -sb`, confira origin e use `npm.cmd run verify`. Permanecem as verificações dependentes de contêineres, leitor de tela e participantes.
