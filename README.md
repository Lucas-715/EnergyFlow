# EnergyFlow

O EnergyFlow ajuda a investigar consumo de energia em três salas de um campus fictício. No dia 5 de janeiro, as salas A e B ligam aparelhos de mesma potência às 16h. Por que B consome o dobro? O painel mostra o período fora do expediente, a tarifa e os minutos que sustentam o cálculo. Na sala C, uma falha de comunicação limita o que podemos concluir.

![Painel com B ligada até 20h, custo extra de R$ 2,70 e lacuna de dez minutos em C](docs/capturas/painel-1440.png)

Veja também as capturas em [768 px](docs/capturas/painel-768.png) e [360 px](docs/capturas/painel-360.png).

## Executar no Windows

Abra o PowerShell na raiz. Usamos Node.js 24.18 com npm 11, Python 3.12 e pnpm 10.34.11. A primeira instalação requer internet. O perfil leve usa PostgreSQL incorporado via PGlite e funciona offline após instalar as dependências. O navegador e a API compartilham a mesma origem.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r tools/simulator/requirements.txt
npx.cmd --yes pnpm@10.34.11 install --frozen-lockfile
npx.cmd playwright install chromium
npm.cmd run demo
```

Numa instalação pronta, execute apenas `npm.cmd run demo`. Aguarde `FLOW_READY` e abra [Visão geral](http://127.0.0.1:3100/overview). O perfil inicial é Operador. O seletor no topo permite escolher Visitante para consulta. Ambos dispensam senha no modo leve. Confira também a [saúde da API](http://127.0.0.1:3100/api/v1/health).

O BFF aplica [migrations](infra/migrations), importa a semana via HTTP na primeira carga e preserva o banco em `.local/postgres`. O gerador Python termina ao concluir os lotes. A carga é sintética e não exige sensores.

No Linux, com pnpm instalado na versão indicada, use `python3 -m venv .venv`, `.venv/bin/python -m pip install -r tools/simulator/requirements.txt`, `pnpm install --frozen-lockfile`, `pnpm exec playwright install --with-deps chromium` e `pnpm demo`. Os alvos do [Makefile](Makefile) chamam os scripts do pnpm.

|Objetivo|Comando no PowerShell|
|---|---|
|Iniciar após um build já validado|`node tools/local.mjs`|
|Criar outra semana sem apagar as anteriores, com a demo ativa|`npm.cmd run reset-demo` e abrir a URL impressa|
|Parar o BFF em outro terminal|`npm.cmd run down`|
|Testar domínio, API, componentes e Python|`npm.cmd test`|
|Compilar e testar no Chromium|`npm.cmd run build` seguido de `npm.cmd run e2e`|
|Executar lint, formatação, testes, build e navegador|`npm.cmd run verify`|
|Regenerar [OpenAPI](packages/contracts/openapi.json) e tipos|`npm.cmd run contracts`|
|Abrir [Storybook](http://127.0.0.1:6006)|`npm.cmd run storybook`|
|Conferir banco, CSV, reinício e latência após o build|`node tools/measure.mjs`|

## Primeira investigação

1. Em [Visão geral](http://127.0.0.1:3100/overview?day=2027-01-05) compare 15h–21h e abra a ocorrência de B. A janela do gráfico muda a escala. Os totais da comparação são diários.
2. Em [Sala C](http://127.0.0.1:3100/rooms/C) selecione 17h–18h. Confira os 50 minutos válidos, alterne a resolução e exporte o CSV. O gráfico mantém a lacuna nas duas resoluções.
3. Em [Ocorrências](http://127.0.0.1:3100/alerts) filtre por sala e estado. Um operador pode reconhecer e encerrar com justificativa fictícia. Uma condição já encerrada fisicamente pode continuar aberta para análise.
4. Em [Simulação](http://127.0.0.1:3100/demo) crie uma reprodução a partir das 16h e avance quatro horas. Experimente também a falha em A e o cenário com ciclos de compressor. Volte à referência para repetir a análise original.
5. Em uma execução nova, altere a tarifa ou o calendário de uma sala em [Configurações](http://127.0.0.1:3100/settings). A vigência permite conferir os cálculos antes e depois da mudança.

A referência usa semente 42 e a semana de 04 a 10/01/2027 em Fortaleza. A energia em kWh é a soma de potência média em W vezes duração em segundos, dividida por 3.600.000. Para o custo, cada parcela recebe a tarifa vigente antes da soma. Os valores exibidos em reais são arredondados para centavos.

|Sala em 05/01|kWh registrados|Custo estimado|Interpretação|
|---|---:|---:|---|
|A|3,00|R$ 2,70|1.500 W por duas horas|
|B|6,00|R$ 5,40|Duas horas adicionais, R$ 2,70 a investigar|
|C|1,65|R$ 1,49|900 W das 16h às 18h com 10 minutos ausentes, total parcial|

A tarifa de R$ 0,90/kWh é ilustrativa. Não há inferência de economia real, fatura oficial ou controle de equipamentos.

## Perfis opcionais

**PostgreSQL e Keycloak** exigem Docker com Compose v2. Pare o perfil leve. Em uma cópia local de `.env.example` chamada `.env`, defina PG_PASSWORD com senha aleatória exclusiva e DATABASE_URL com protocolo postgresql, usuário energyflow, a mesma senha codificada para URL, host 127.0.0.1, porta 55432 e banco energyflow. Mantenha PORT e OIDC_ISSUER do exemplo. Execute `npm.cmd run full`. Use os usuários `reader` ou `operator` e consulte as senhas geradas em `.local/access.json` apenas na sua máquina. O segredo de ingestão é exclusivo do serviço. Pare o BFF com `npm.cmd run down` e os serviços com `docker compose --env-file .env -f infra/compose.yaml --profile full down`. Preserve o volume do banco.

**Central independente** funciona apenas na demo leve. Execute `npm.cmd run build:remote`, depois `npm.cmd run remote` e abra [Ocorrências federadas](http://127.0.0.1:3100/alerts?mf=1). Com o BFF ativo e a porta 4174 livre, `npm.cmd run test:remote` testa a queda e o retorno da central.

**Eventos, métricas e qualidade** têm [instruções próprias](docs/EVENTOS.md). A [previsão em lote](docs/ARQUITETURA.md#experimento) usa dados independentes. O relatório diário e o chart Helm estão em [Infraestrutura](docs/INFRA.md). Consulte [o que foi realmente executado](docs/VERIFICACAO.md) antes de escolher um perfil.

## Diagnóstico

- Se a porta 3100 estiver ocupada, confira a saúde e o perfil. Pare apenas o servidor que iniciou. Reinicie após alterações no BFF. Não abra duas instâncias no mesmo banco PGlite.
- Um HTTP 503 durante a carga indica inicialização. Aguarde o sinal de prontidão. Se Python falhar, confira `.venv` e os requisitos. A próxima inicialização retoma cargas incompletas.
- Se uma configuração ou ocorrência foi alterada, `reset-demo` cria outra execução. O botão de retorno à referência seleciona a execução original e preserva edições já feitas nela.
- Em conflito HTTP 409, recarregue e confira a versão antes de tentar de novo. Para falhas de login, use o endereço 127.0.0.1 e confira o emissor em 8180.
- Reserve 3419 e 3420 para os testes locais, 3436 para a medição. Use apenas bases descartáveis em TEST_DATABASE_URL. O modo leve pressupõe uma máquina pessoal confiável.

## Guia do código

O [simulador](tools/simulator/simulator.py) envia lotes para o [BFF NestJS](apps/bff/main.ts). O BFF consulta o PostgreSQL, reconcilia episódios e entrega dados ao [painel React](apps/web/main.tsx). O navegador usa o [cliente tipado](packages/contracts) e os [componentes compartilhados](packages/ui).

Para uma entrevista, comece pela [transação de ingestão](apps/bff/ingestion.ts), siga a [construção da série](apps/bff/domain.ts) até as [regras de episódios](apps/bff/rules.ts) e explique como [EnergyChart](packages/ui/index.tsx) representa a ausência sem unir os dois trechos.

Leia o [roteiro de três minutos](docs/DEMO.md), os [diagramas e exemplos HTTP](docs/ARQUITETURA.md), as [decisões](docs/DECISOES.md), o [guia visual](DESIGN.md), a [revisão de segurança](docs/SEGURANCA.md), as [referências](docs/REFERENCIAS.md), a [proposta de piloto](docs/MATERIAIS.md) e o [diário de entrega](docs/STATUS.md).
