# Verificação de entrega

Avaliação local em 01/01/2027. Windows, PowerShell, Git 2.55, Node.js 24.18, npm 11, pnpm 10.34.11, TypeScript 5.9.3, Python 3.12 e Chromium e Firefox via Playwright. O perfil leve concentra o servidor em 127.0.0.1 e usa PGlite 0.6.4. Não depende de Docker.

## Como repetir

Siga a [instalação](../README.md). Reservar 3419, 3420 e 3436 para testes. Em uma cópia nova sem .env e com Python em .venv, execute na raiz em PowerShell.

```powershell
npm.cmd run verify
npm.cmd run contracts
git diff --exit-code -- packages/contracts
npm.cmd run storybook:build
node tools/measure.mjs
npm.cmd run report
```

Para o remoto, mantenha a demo leve em execução e 4174 livre. Rode `npm.cmd run build:remote` e `npm.cmd run test:remote`. A primeira fase deve registrar recusa de conexão. A segunda carrega a central de outro build. Ambas precisam imprimir `Isolamento OK`.

Para repetir os fluxos no Firefox após o build, execute em um PowerShell separado. O navegador fica na área local do projeto. O teste inicia um servidor próprio com banco em memória.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$PWD/.local/browsers"
npx.cmd playwright install firefox
npx.cmd playwright test --browser=firefox
```

## Resultados e alcance

|Verificação|Evidência|Resultado|
|---|---|---|
|Código|`npm run verify`|ESLint, Prettier, TypeScript estrito, Vite e testes aprovados|
|Jest, Testing Library e Supertest|[API](../apps/bff/api.spec.ts), [regras](../apps/bff/rules.spec.ts), [energia](../apps/bff/energy.spec.ts) e [UI](../apps/web/ui.spec.tsx)|17 testes em 4 suítes. Houve testes de concorrência de lotes e comandos, negação de acesso, recálculo, cache e cancelamento|
|Cobertura instrumentada do Jest|`coverage/lcov-report` após a suíte|94,82% das linhas e 72,64% dos ramos dos arquivos instrumentados, energy.ts, rules.ts e packages/ui/index.tsx. O processo separado do BFF e a aplicação completa ficam fora desse percentual|
|Python|`node tools/pytest.mjs`|5 testes, sendo 3 do simulador e 2 do experimento temporal. `python -m pip check` sem incompatibilidades|
|Chromium|[7 testes](../e2e/energy.spec.ts) e [capturas](capturas)|Fluxos com teclado e CSV em 360, 768 e 1440 px, recuperação após erro de rede, perfis, reenvio, relógio, encerramento justificado e mudança de tarifa às 17h30|
|Componentes e contrato|Storybook 10.6.11 e geração OpenAPI|Build estático concluído e tipos regenerados sem alterações. Não houve regressão visual automatizada por comparação de pixels|
|Firefox|Mesmos 7 fluxos em outro navegador|7 passaram na rodada adicional, incluindo exportação e troca de tarifa. Não somar esses casos repetidos aos 29 da suíte principal|
|Banco externo|PostgreSQL 17.12 temporário em loopback|8 testes do BFF aprovados na etapa M5. Na retomada, 11 testes em 3 suítes passaram em outro cluster local isolado, em 27,681 s, incluindo avanços concorrentes e troca de tarifa|
|Acesso|Keycloak 26.8.4, JVM 21, OIDC S256|Reader e operator entraram. Serviço impedido de ler. Cabeçalho de demo recusado em produção. Sem requisição do remoto na sessão OIDC. Ver [segurança](SEGURANCA.md)|
|Eventos|RabbitMQ 4.1.4 nativo, MQTT, AMQP, PostgreSQL|Duas execuções de `tools/queue-check.mjs` passaram, incluindo reinício, repetição, um efeito persistido e fila de revisão|
|Telemetria|Receptor HTTP OTLP local descartável|Traces e métricas recebidos. Com atraso de 250 ms, trace `d00e3ef0479e4b1798402fab18172f30` mostrou 11 ms em readings.batch e 332 ms em alerts.consume. O atraso apareceu no consumidor|
|Experimento|[Dados publicados](../packages/contracts/forecast.json) e [método](ARQUITETURA.md#experimento)|2.016 horas, divisão temporal 8/2/2 semanas. MAE de 0,14801 kWh para árvores e 0,30054 para semana anterior. Precisão 6/8, revocação 6/6. Semente 42, sem evidência de uso real|
|Infraestrutura|`npm run report` e Helm 3.19.0|120 minutos válidos, 3 kWh e R$ 2,70. Repetição sem aumento. Lint e renderização de infra/helm concluídos|

## Instalação e desempenho

Duas árvores exportadas com `git archive`, sem banco ou node_modules do projeto principal. Instalação com `pnpm install --offline --frozen-lockfile` usando cache de pacotes local e reutilizando o ambiente Python e o Chromium já instalados. A primeira em ef6a8e2 passou com 11 Jest, 3 pytest e 5 Playwright. A segunda partiu de 87735e4, reutilizou 799 pacotes em 14,8 s e revelou uma disputa entre pausa e avanço. Foi possível reproduzir a falha com dois comandos HTTP. Depois da correção em a2b39ff, sincronizamos os arquivos alterados e repetimos a suíte na cópia isolada. Isso testa isolamento de banco e de instalação JavaScript na mesma máquina.

[O medidor](../tools/measure.mjs) cria outro banco em `.local/check-*`, inicia o processo já compilado, aguarda FLOW_READY, verifica os CSVs do dia e dispara quatro séries concorrentes de dez GETs de overview. Mede do pedido à leitura do JSON, com cache de processo aquecido. Para o servidor, reinicia com os mesmos dados e verifica diretamente por SQL. Os tempos não incluem instalação nem build.

|Rodada|Primeira carga|Reinício|Erros|p50|p95|Máximo|
|---|---:|---:|---:|---:|---:|---:|
|Inicial|6.203 ms|1.922 ms|0/40|233 ms|272 ms|278 ms|
|Cópia isolada após ajuste do relógio|9.897 ms|2.771 ms|0/40|244 ms|293 ms|321 ms|
|Retomada, com suíte em paralelo|18.182 ms|8.189 ms|0/40|587 ms|658 ms|684 ms|

As rodadas ocorreram com outras tarefas locais. A amostra é curta e não permite estimar capacidade de produção. O script exige uma única execução depois do reinício e 30.230 aceitas em ambas as aberturas.

## Reconciliação do cenário fixo

Três dispositivos × 7 dias × 1.440 minutos = 30.240 intervalos. A falta de dez eventos de C deixa 30.230 únicos. O simulador reordena cinco mensagens de B e envia mais 20 repetidas, totalizando 30.250 entregas na carga inicial. Cada CSV diário tem 1.440 linhas de dados. A soma das parcelas foi comparada com a API e com o banco, usando a tarifa única original de R$ 0,90/kWh.

|05/01/2027 em Fortaleza|Minutos com potência|kWh no SQL, resumo e CSV|Custo sem arredondar|Observação|
|---|---:|---:|---:|---|
|A|1.440|3|R$ 2,70|Nenhum alerta|
|B|1.440|6|R$ 5,40|3 kWh fora do expediente entre 18h e 20h, confirmação às 18h15|
|C|1.430|1,65|R$ 1,485|99,31% no dia e 83,33% na hora das 17h. Sem comunicação de 17h até 17h10|

O total observado de 10,65 kWh é parcial. Os minutos faltantes ficam vazios no CSV e hachurados nos gráficos. A tabela horária de C preserva 50/60. O resumo mantém a precisão interna até a apresentação de R$ 1,49.

### Mudança no meio da hora

Depois de comprovar o reinício com uma só execução, o medidor cria uma segunda semana em seu banco isolado e altera a tarifa de B às 17h30. O custo do intervalo 17h–18h no CSV foi R$ 1,51755. A soma das 24 linhas horárias, o resumo da API e uma consulta SQL independente, que busca a última vigência de cada minuto, confirmaram R$ 6,23775 no dia para os mesmos 6 kWh. O SQL também confirmou os R$ 5,40 na execução original. A tabela horária agora exibe ambas as tarifas, inclusive as quatro casas decimais do exemplo.

## Interface e acessibilidade

O painel foi inspecionado no Chromium em três larguras, com ajustes de escala, foco, navegação, filtros e indicação da sala prioritária. As capturas em docs mostram a visão geral. O Playwright gera uma nova série em test-results. Para inspecionar a tabela, abra C, selecione uma hora e use Tab e seta para a direita em janela estreita.

No teste suplementar local com axe-core 4.11.1, as regras das etiquetas wcag2a, wcag2aa, wcag21a, wcag21aa e wcag22aa sinalizaram inicialmente uma área de rolagem sem foco. Após a correção, zero violações automáticas nas cinco rotas em três larguras, incluindo a tabela de previsão expandida. A ferramenta indicou verificações incompletas de contraste. Amostramos cores computadas em 360 px, em fundo branco. Eixos e hora em #536b73 atingiram razão de 5,65 para 1, link de sala em #102f37 atingiu 14,15 e cabeçalho da previsão em #16343a atingiu 13,24. Esta amostra não cobre todos os estados. O axe foi executado em instalação temporária, fora de `verify`.

## Automação

O [fluxo principal](../.github/workflows/quality.yml) instala o lockfile, verifica segredos, testa e compila, compara contratos e constrói o Storybook. [Execução aprovada de 3f1ffd0](https://github.com/Lucas-715/EnergyFlow/actions/runs/53179487148). Consulte o [histórico de execuções](https://github.com/Lucas-715/EnergyFlow/actions) para conferir o SHA de cada versão. O histórico conserva falhas de desenvolvimento no diário quando uma verificação local encontrou problemas após uma CI verde. Depois da última correção, os hashes dos arquivos em apps, packages, tools, infra e e2e foram confrontados com a cópia isolada testada, sem divergências.

O hook local é opcional. Instale pnpm e gitleaks no PATH, então execute `npm run hooks` para ativar Husky no clone. A verificação local dos commits foi feita diretamente com `gitleaks git --pre-commit --staged --redact` e a do histórico com `gitleaks git --redact`. O modelo GitLab não foi executado. Não houve espelhamento.

## Autoavaliação por critério

Escala de 0 a 10. Oito indica comportamento essencial exercitado. Nove exige evidência complementar. Dez fica reservado à demonstração de todos os casos previstos. As lacunas ficam explícitas por critério.

|Critério|Nota|Evidência|Pendência concreta|
|---|---:|---|---|
|Exatidão energética|9|Regressão decimal e confronto SQL, API e CSV da referência|Ampliar as combinações de tarifa, potência ausente e horário excepcional|
|Integridade de eventos|9|Unicidade no banco, concorrência, atraso, histórico, 30.230 únicos|Exercitar a retomada após falha do PostgreSQL durante uma transação|
|Experiência visual|9|Comparativo, episódios, falha visível e inspeção em três larguras|Validar compreensão e tempo com os três colegas|
|Acessibilidade|8|Teclado, retorno de foco, nomes, tabela, axe e amostra de contraste|Testar leitor de tela e demais estados de contraste|
|Integração do BFF|9|OpenAPI, tipos, Supertest, consulta consolidada e testes de navegador|Testar indisponibilidade prolongada do provedor de identidade|
|Segurança|8|Negativas HTTP, validação de token, papéis distintos, revisão e gitleaks|Executar revisão de imagens e casos adicionais de expiração de token|
|Testes|9|29 testes locais e ensaios independentes de OIDC, fila, telemetria e remoto|Cobrir versões móveis de navegador em dispositivo físico|
|Reprodutibilidade|9|Lockfile, instalação isolada, reinício e Actions|Executar o perfil Compose integrado em máquina com Docker|
|Resiliência|8|Queda do remoto, nova tentativa, pausa ordenada e reentrega após reinício|Simular indisponibilidade prolongada do broker e medir a recuperação|
|Documentação|9|Diagramas, ADRs, roteiro, capturas, matriz e vídeo local|Observar uma instalação guiada apenas pelo README em outro computador|

**Não verificado** é a classificação do perfil Compose completo, da imagem do BFF e da renderização em Grafana, pois Docker estava indisponível. SonarQube, GitLab, cluster Kubernetes e serviços de nuvem também não foram executados. O chart foi validado estaticamente. MongoDB ficou adiado pela ausência de ganho demonstrado. A [avaliação com três colegas](DEMO.md) aguarda participantes. Não há piloto físico ou evidência de economia no mundo real.
