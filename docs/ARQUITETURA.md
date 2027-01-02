# Arquitetura

## C4 • contexto

```mermaid
flowchart LR
  O[Operador] -->|Investiga e justifica| E[EnergyFlow]
  V[Visitante] -->|Consulta| E
  I[IdP local opcional] -->|Identidade| E
  S[Campus simulado] -->|Medições de três salas| E
```

## C4 • contêineres

```mermaid
flowchart LR
  W[React no navegador] -->|REST v1| B[NestJS e arquivos locais]
  W -. Código e PKCE .-> K[Keycloak]
  K -. Chaves públicas .-> B
  W -. Contrato v1 .-> F[Central remota]
  S[Simulador Python] -->|Lote de até 1000| B
  B --> P[(PostgreSQL ou PGlite)]
  M[Broker MQTT] -.-> A[Adaptador no worker]
  A -. Lote v1 .-> B
  P -. Outbox .-> J[Worker Node]
  J <-->|Publicação e confirmação| Q[RabbitMQ]
  J -. Transação de alertas .-> P
  B -. OTLP .-> T[Coletor local]
  J -. OTLP .-> T
  T --> G[Grafana]
  X[Experimento Python] -->|JSON agregado no build| W
```

O perfil leve mantém um único processo servidor. Python termina após enviar os lotes. O servidor acumula minutos observáveis em runs e controla quando invocar o gerador em novas janelas. A classe Clock também pode alimentar a geração em Python de forma independente. Um ciclo do servidor é solicitado a cada segundo e o ciclo seguinte aguarda a importação anterior. Não é relógio de tempo real garantido.

## Sequência de leitura, falha e reenvio

```mermaid
sequenceDiagram
  participant S as Simulador
  participant B as BFF
  participant P as Banco
  participant W as Web
  S->>B: POST readings/batch
  B->>P: BEGIN e bloqueio de runs em ordem estável
  B->>P: Validar IDs e minutos, inserir inéditas e motivos
  P-->>B: COMMIT
  B--xS: Resposta perdida
  S->>B: Reenvio com IDs originais
  B->>P: Comparar conteúdo
  B-->>S: Duplicatas ou conflitos
  Note over S,B: C não mede entre 17h e 17h10
  B->>P: Liberar janela e reconciliar ou gravar outbox
  W->>B: GET overview e series
  B->>P: Série esperada LEFT JOIN medições
  B-->>W: Zero medido, lacuna nula e evidência
```

## Modelo relacional

```mermaid
erDiagram
  rooms ||--|| devices : equipa
  devices ||--o{ readings : mede
  runs ||--o{ readings : isola
  rooms ||--o{ tariffs : precifica
  rooms ||--o{ schedules : organiza
  runs ||--o{ schedules : configura
  runs ||--o{ tariffs : configura
  runs ||--o{ alerts : registra
  rooms ||--o{ alerts : origina
  alerts ||--o{ alert_history : audita
  runs ||--o{ outbox : agenda
  outbox ||--o{ processed_events : confirma
```

Os motivos de rejeição ficam em rejections, sem conteúdo livre do lote. Uma execução desconhecida pode aparecer ali. As migrations ordenadas são aplicadas uma vez por banco. Inicie o BFF antes do worker. Cada sala tem um dispositivo de mesmo identificador nesta versão.

## Contrato de consulta

[OpenAPI](../packages/contracts/openapi.json) e [exemplos de item](../packages/contracts/examples.json) acompanham o cliente. Execute `npm run contracts` após editar DTOs ou respostas. Envie um array JSON para `POST /api/v1/readings/batch` com o bearer do serviço. Uma leitura aceita retorna, por exemplo, `{"accepted":1,"duplicates":0,"conflicts":0,"invalid":0,"items":[{"status":"accepted"}]}`. Um item inválido recebe motivo próprio. O limite é de 1 MB por requisição. No modo leve o simulador recebe a identidade interna em variável de ambiente.

```sh
curl -H "x-demo-role: reader" "http://127.0.0.1:3100/api/v1/overview?run_id=demo-42&from=2027-01-05T03:00:00Z&to=2027-01-06T03:00:00Z&building=Bloco%201"
curl -H "x-demo-role: reader" "http://127.0.0.1:3100/api/v1/rooms/C/series?run_id=demo-42&from=2027-01-05T20:00:00Z&to=2027-01-05T21:00:00Z&resolution=minute&format=csv"
```

No PowerShell use curl.exe. Resumo da resposta da primeira consulta para B, omitindo a série e os demais campos, `{"id":"B","kwh":6,"cost":5.4,"valid":1440,"expected":1440}`. Os campos de tempo da série são milissegundos UTC. A resolução horária agrupa blocos de até 60 minutos a partir de from, com média apenas sobre valores válidos. Consulte a resolução minuto para localizar a falha com precisão.

Na série horária, `rate` preserva a tarifa no início do bloco para compatibilidade. `rates` lista as tarifas distintas na ordem em que apareceram. O custo soma os minutos com suas respectivas tarifas. Uma mudança às 17h30, de R$ 0,90 para R$ 1,1234 por kWh, divide a hora em duas parcelas de 0,75 kWh para B. O valor de R$ 1,51755 aparece como R$ 1,52 no resumo dessa hora. O CSV mantém o custo sem arredondamento para centavos.

GET alerts aceita run_id, room, state, kind, page, size e janela. Use archived=1 para registros substituídos. PATCH alerts/{id} exige a versão lida, run_id, state igual a ack ou closed e reason obrigatório no encerramento. Para um alerta na versão 1 o corpo de exemplo é `{"run_id":"demo-42","version":1,"state":"closed","reason":"Aula extraordinária confirmada"}`. Conflitos HTTP 409 exigem nova consulta.

GET e POST settings/{id} unem tarifa e calendário por sala e vigência. Cada nova entrada assume o período até a próxima e guarda a versão anterior. O expediente aceita vários pares em minutos locais por dia, domingo no índice zero. Exceções substituem o dia. O fuso escolhido rege o calendário. A exibição permanece em Fortaleza. Os deslocamentos foram limitados aos fusos oferecidos e à semana fixa de janeiro de 2027.

## Experimento

Execute `python -m pip install -r tools/forecast/requirements.txt` em ambiente virtual e `python tools/forecast/experiment.py` antes do build. As semanas 1–8 treinam ExtraTrees com hora, dia da semana, clima previsto e agenda. As semanas 9–10 selecionam a profundidade por MAE e o percentil 99 dos resíduos de validação. O teste 11–12 usa previsão de uma hora e compara cada instante com a observação de 168 horas antes. As medições da semana 11 já são passadas ao prever a 12. Rótulos entram apenas na avaliação.

Um resíduo positivo além do limiar marca a hora. Horas seguidas formam um episódio. Por ordem cronológica cada previsão consome no máximo um rótulo ainda livre com interseção temporal positiva. Há 6 acertos, 2 falsos positivos e 0 omissões entre 336 horas de teste. Uma única semente e seis falhas artificiais não validam generalização. O painel exibe amostras de teste pré-calculadas. Não há inferência online.
