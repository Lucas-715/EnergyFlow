# Decisões de engenharia

## Primeira revisão manual

1. O visitante precisa comparar janelas locais. A semana vai de segunda 04/01/2027 00h a segunda 11/01 00h em Fortaleza. Usamos UTC no transporte e intervalos [início, fim). A e B funcionam todos os dias das 16h às 18h. Só em 05/01 B estende o uso até 20h. C usa 900 W entre 16h e 18h, com dez minutos ausentes em 05/01. A inércia térmica é ilustrativa.
2. Reproduzir uma janela exige outra execução, com relógio persistente e limite de observação. A alternativa de ocultar o futuro só na interface deixaria as leituras acessíveis pela API. Um reenvio preserva o ID. Um conflito fica separado, sem atualização da medição.
3. A cobertura usa minutos completos observáveis por grandeza. Zero entra no denominador e no numerador. Null não entra no numerador. Sem amostras úteis não se calcula energia. Somar watt-segundos e valores ponderados por tarifa antes de dividir reduz perda de precisão.
4. Sem Docker no host, PGlite permite a mesma linguagem SQL PostgreSQL com persistência local e conexão única. O servidor PostgreSQL por pg é a opção para múltiplas conexões. O BFF coordena o relógio. O gerador Python é um processo finito por carga, sem serviço extra. O navegador recebe os cálculos do BFF.
