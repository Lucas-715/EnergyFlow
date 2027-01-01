# Três minutos com o EnergyFlow

Inicie com `npm.cmd run demo`, aguarde FLOW_READY e abra [05/01/2027](http://127.0.0.1:3100/overview?day=2027-01-05). Use Operador, sem alterações prévias nas tarifas. Se a base foi editada, use o link de uma nova execução gerada com `npm.cmd run reset-demo`. Para a apresentação, deixe aberto [o teste de energia](../apps/bff/energy.spec.ts).

|Tempo|Ação|Ponto a explicar|
|---|---|---|
|0–30 s|Mostre o dia inteiro, o fuso e a faixa de expediente.|Três salas enviam uma média de potência por minuto. O painel ajuda a escolher onde investigar. Os dados são simulados.|
|30–70 s|Selecione 15h–21h. Abra a ocorrência de B e feche com Escape.|A e B usam 1.500 W às 16h. A desliga às 18h. B continua até 20h. O limite de 15 minutos confirma o alerta às 18h15 e inclui o começo do episódio. Os 3 kWh extras custam R$ 2,70 na tarifa fictícia.|
|70–110 s|Abra C e escolha 17h–18h. Mostre a hachura e a tabela. Compare com o zero medido em A após as 18h.|C retorna às 17h10. Há 50 minutos válidos de 60, ou 83,33%. Falta evidência para saber o que ocorreu nos outros dez minutos.|
|110–150 s|Em Simulação, clique em Reenviar lote de B. Confira as 20 repetições e volte ao total. Mostre o teste e a [execução de CI](https://github.com/Lucas-715/EnergyFlow/actions/runs/53178297495).|O lote preserva os IDs. O banco protege evento e minuto. O teste repete a última amostra de 120 minutos e confirma 3 kWh e R$ 2,70.|
|150–180 s|Volte ao comparativo e localize o BFF no [diagrama](ARQUITETURA.md).|Uma consulta traz o resumo das três salas. O servidor aplica o calendário e a tarifa. Um piloto exigiria calibrar o adaptador e conferir as medições com a equipe técnica.|

Para repetir apenas o teste no terminal, execute `npx.cmd jest --runInBand apps/bff/energy.spec.ts`. Para mostrar o relógio, crie uma reprodução às 16h em uma execução separada, pause, avance quatro horas e compare a condição física com o estado da ocorrência.

## Gravação local

A captura feita no Chromium tem 180,28 s, 1440 × 1180, legendas em português e nenhum áudio. A cópia local está em `.local/videos/EnergyFlow-demo.webm` e fica fora do Git. Para gerar outra, deixe a referência original ativa e execute `node tools/video.mjs`. O script roda Jest, exibe o resultado do teste e salva um WebM no caminho que imprime ao final. A gravação reenvia eventos e incrementa o contador de repetições.

## Protocolo com três colegas

Status pendente. Convide três participantes individualmente, com consentimento. Não colete nomes, documentos ou imagens. Use os códigos P1, P2 e P3. Para cada pessoa, abra uma execução nova, sem demonstrar as respostas.

1. Peça que identifique em até 30 segundos qual sala exige investigação por custo, em qual período e por qual valor.
2. Peça que explique por que a cobertura da sala C muda ao selecionar uma hora e se os dez minutos ausentes indicam desligamento.
3. Peça que exporte o CSV da hora e encontre a primeira leitura depois da falha. Em seguida, peça que reenvie o lote e confira o consumo.
4. Pergunte onde houve dúvida e que texto ou sinal ajudaria. Registre por tarefa o tempo, a resposta, o uso de ajuda e se houve erro. Considere sucesso independente apenas quando a pessoa concluir sem dica e interpretar os dados corretamente.

Use uma linha por tarefa e participante, sem preencher antes da sessão.

|Código|Largura|Tarefa|Tempo|Concluiu sem ajuda?|Erro ou dúvida|Mudança a reavaliar|
|---|---|---|---|---|---|---|

Priorize qualquer interpretação de ausência como zero e qualquer erro de sala ou valor. Após a correção, repita a tarefa e registre o resultado separadamente. Três observações têm valor exploratório.
