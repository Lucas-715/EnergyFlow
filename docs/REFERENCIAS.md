# Referências de engenharia

Leitura seletiva dos README nas revisões indicadas e das licenças acessíveis na raiz. Os links fixam a revisão consultada. Não foram incorporados trechos dos exemplos, imagens, dados de edifícios ou credenciais. As bibliotecas realmente instaladas constam no manifesto e no lockfile.

|Fonte e revisão|Licença observada|Ideia e adaptação|Como conferir|
|---|---|---|---|
|[OpenEMS](https://github.com/OpenEMS/openems/tree/0d967b4bb538137b82a3c9d26d2ebe250818ed75)|README menciona EPL e AGPL. Arquivo de raiz não confirmado|Separar equipamento e gestão. Python e MQTT entregam o mesmo evento v1 ao BFF, sem comando físico|`tools/queue-check.mjs` confere a ingestão MQTT e a persistência. `apps/bff/api.spec.ts` cobre a entrada HTTP|
|[BuildingsBench](https://github.com/NatLabRockies/BuildingsBench/tree/4652f161b42b90404e60dd832e2315095e400c15)|BSD-3-Clause|Comparar previsão com referência temporal simples em série sintética própria|`tools/forecast/experiment.py` e `packages/contracts/forecast.json`|
|[Apache ECharts](https://github.com/apache/echarts/tree/698472b00863092297a406cb459b01f2776ce35e)|Apache 2.0|Série descontínua e zoom temporal implementados em SVG local com tabela equivalente|`e2e/energy.spec.ts` verifica hachuras, fim do eixo, recorte e recarga|
|[Storybook MealDrop](https://github.com/storybookjs/mealdrop/tree/5ee1b204675b2d9eaf64fb33424384477946f369)|Arquivo de raiz não confirmado|Histórias de estados relevantes de componentes, incluindo ausência e consulta|`packages/ui/Console.stories.tsx`, `npm run storybook:build` e `apps/web/ui.spec.tsx`|
|[Module Federation para Vite](https://github.com/module-federation/vite/tree/1046526149a48ebd2268c576f5eb7f6ec536d6e0)|MIT|Central v1 compilada à parte com React e cache compartilhados, retorno ao módulo local|`npm run test:remote`|
|[Keycloak Quickstarts](https://github.com/keycloak/keycloak-quickstarts/tree/a26131eb2d8d7f54508ac919321b9c4fa7daa27b)|Apache 2.0|Clientes com papéis separados, PKCE e segredo gerado localmente|`tools/oidc-check.mjs` e negação de alteração para leitor em `apps/bff/api.spec.ts`|
|[RabbitMQ Tutorials](https://github.com/rabbitmq/rabbitmq-tutorials/tree/70aefe603ab92c47a8c188bbaff4ba78763f4ce7)|Arquivo de raiz não confirmado|Confirmação após transação e consumidor idempotente|`tools/queue-check.mjs` encerra o consumidor de teste e repete a mensagem|
|[OpenTelemetry Demo](https://github.com/open-telemetry/opentelemetry-demo/tree/a062719f847b8875b3ca0ce4fdf9b83f7ec5adbc)|Apache 2.0|Propagação do contexto entre lote, outbox e consumidor|`tools/queue-check.mjs` correlaciona trace e comprova recepção OTLP|

As referências brasileiras de tarifa e instalação profissional estão em [Materiais](MATERIAIS.md). As origens e revisões das capacidades de desenvolvimento estão no [diário](STATUS.md).
