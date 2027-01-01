# Decisões de engenharia

## Primeira revisão manual

1. O visitante precisa comparar janelas locais. A semana vai de segunda 04/01/2027 00h a segunda 11/01 00h em Fortaleza. Usamos UTC no transporte e intervalos [início, fim). A e B funcionam todos os dias das 16h às 18h. Só em 05/01 B estende o uso até 20h. C usa 900 W entre 16h e 18h, com dez minutos ausentes em 05/01. A inércia térmica é ilustrativa.
2. Reproduzir uma janela exige outra execução, com relógio persistente e limite de observação. A alternativa de ocultar o futuro só na interface deixaria as leituras acessíveis pela API. Um reenvio preserva o ID. Um conflito fica separado, sem atualização da medição.
3. A cobertura usa minutos completos observáveis por grandeza. Zero entra no denominador e no numerador. Null não entra no numerador. Sem amostras úteis não se calcula energia. Somar watt-segundos e valores ponderados por tarifa antes de dividir reduz perda de precisão.
4. Sem Docker no host, PGlite permite a mesma linguagem SQL PostgreSQL com persistência local e conexão única. O servidor PostgreSQL por pg é a opção para múltiplas conexões. O BFF coordena o relógio. O gerador Python é um processo finito por carga, sem serviço extra. O navegador recebe os cálculos do BFF.

## Segunda revisão manual e ADR de micro-frontends

Um segundo build tem valor para demonstrar entrega independente quando a central falha. O perfil normal carrega o módulo local. Com mf=1, Module Federation expõe Center em uma origem fixa de loopback. A versão 1 recebe a consulta, filtros, navegação, perfil e a função HTTP autenticada. React, React DOM e cache são compartilhados. O design system é consumido na compilação e o CSS pertence ao host. A sessão fica no host. O remoto é código de confiança, com o mesmo alcance do host. Não permitir URL arbitrária.

A alternativa é ficar apenas com o módulo já compilado no painel. Essa cópia aumenta o tamanho do host, mas mantém o acesso quando a porta 4174 está fechada. Os testes verificam a queda e o carregamento real separado. A extração do processador de alertas reutiliza a decisão TypeScript. Um serviço Java duplicaria o domínio sem requisito de tecnologia independente.