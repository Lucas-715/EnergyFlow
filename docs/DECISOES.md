# Decisões de engenharia

## Primeira revisão manual

1. O visitante precisa comparar janelas locais. A semana vai de segunda 04/01/2027 00h a segunda 11/01 00h em Fortaleza. Usamos UTC no transporte e intervalos [início, fim). A e B funcionam todos os dias das 16h às 18h. Só em 05/01 B estende o uso até 20h. C usa 900 W entre 16h e 18h, com dez minutos ausentes em 05/01. A inércia térmica é ilustrativa.
2. Reproduzir uma janela exige outra execução, com relógio persistente e limite de observação. A alternativa de ocultar o futuro só na interface deixaria as leituras acessíveis pela API. Um reenvio preserva o ID. Um conflito fica separado, sem atualização da medição.
3. A cobertura usa minutos completos observáveis por grandeza. Zero entra no denominador e no numerador. Null não entra no numerador. Sem amostras úteis não se calcula energia. Somar watt-segundos e valores ponderados por tarifa antes de dividir reduz perda de precisão.
4. Sem Docker no host, PGlite permite a mesma linguagem SQL PostgreSQL com persistência local e conexão única. O servidor PostgreSQL por pg é a opção para múltiplas conexões. O BFF coordena o relógio. O gerador Python é um processo finito por carga, sem serviço extra. O navegador recebe os cálculos do BFF.

## Segunda revisão manual e ADR de micro-frontends

Um segundo build tem valor para demonstrar entrega independente quando a central falha. O perfil normal carrega o módulo local. Somente no perfil leve com mf=1, Module Federation expõe Center em uma origem fixa de loopback. A versão 1 recebe a consulta, filtros, navegação, perfil e a função HTTP autenticada. React, React DOM e cache são compartilhados. O design system é consumido na compilação e o CSS pertence ao host. A sessão fica no host. O remoto é código de confiança, com o mesmo alcance do host. Não permitir URL arbitrária.

A alternativa é ficar apenas com o módulo já compilado no painel. Essa cópia aumenta o tamanho do host, mas mantém o acesso quando a porta 4174 está fechada. O perfil OIDC ignora esse parâmetro para impedir que outro processo local leia a sessão. Os testes verificam a queda e o carregamento real separado. A extração do processador de alertas reutiliza a decisão TypeScript. Um serviço Java duplicaria o domínio sem requisito de tecnologia independente.
## ADR de autenticação

A demonstração em uma máquina pessoal deve funcionar sem conta. O modo leve aceita a seleção de papel em loopback. O risco aceito é que outra pessoa nessa máquina consiga operar o cenário. Ao trocar de perfil o iniciador confere a saúde e exige a parada do perfil anterior.

No modo completo usamos um cliente público OIDC com código e PKCE S256. O navegador guarda a sessão na aba e reinicia o login após expiração. O cliente confidencial de ingestão usa credenciais de serviço e só recebe esse papel. O BFF confere assinatura por JWKS, emissor, audiência, validade, cliente e papéis em cada operação. Desligamos a concessão ampla de papéis no realm. O custo é executar o provedor e proteger a pasta de configuração local.

## ADR de cobertura e idempotência

A alternativa de preencher ausências com zero produziria totais aparentemente completos. A série esperada vem do PostgreSQL, limitada pelo relógio observado. Cada minuto é associado à medição e à configuração vigente. A cobertura elétrica é o número de minutos com potência válida dividido pelo de minutos observáveis. Sem denominador a cobertura fica indefinida. Uma hora pode ter energia parcial e lacunas. O gráfico mantém resolução de minuto mesmo quando a tabela agrupa por hora.

A garantia de unicidade combina duas chaves por execução, uma para o evento e outra para o dispositivo e instante. O BFF bloqueia as execuções do lote em ordem estável na transação. Uma repetição idêntica preserva o valor. Um conteúdo divergente fica classificado como conflito. Isso limita o paralelismo dentro da mesma execução, um custo aceitável para três salas.

Reavaliamos a janela observada em ordem cronológica. Para consumo atípico, comparamos o mesmo minuto dos dias anteriores da sala, com pelo menos quatro valores válidos e mediana positiva. O fuso é de deslocamento fixo nesta semana. A condição exige superar 130% por 15 minutos no padrão. A identidade do episódio inclui início, sala, tipo e execução. Correções que alteram o início podem substituir o registro vigente. O antigo permanece consultável com histórico administrativo. A mudança física e a ação do operador têm tempos distintos.
