# Hipótese de piloto com três salas

A demonstração é inteiramente simulada. A lista serve para estimar o escopo de um estudo futuro. Não há atuação remota ou necessidade de adquirir materiais.

|Material|Quantidade de referência|Finalidade|
|---|---|---|
|Medidor digital por circuito de climatização|3|Ler potência ativa em W e energia acumulada em kWh, com protocolo documentado Modbus RTU ou TCP|
|Transformadores de corrente|Somente quando exigidos pelo medidor|Tipo, relação e quantidade dependem do projeto, das fases e do medidor|
|Sensor de temperatura e umidade|3|Um por sala, como SHT31 ou transmissor comercial, registrando posição e precisão|
|ESP32 opcional|Até 3|Coletar sinais de baixa tensão se o sensor não tiver comunicação própria|
|Gateway isolado Modbus/MQTT|Um por segmento se necessário|Adaptar protocolos e manter buffer de comunicação|
|Rede e servidor|Um conjunto compartilhado|Rede autorizada, broker, coleta, credencial individual e retenção|
|Proteções e instalação profissional|Conforme vistoria|Projeto, invólucros, fontes, proteções, materiais e mão de obra habilitada|

O adaptador converte para o contrato v1 preservando horário de medição, hora de chegada e identidade. Medições em horários distintos exigem preservar os originais antes de alinhar por minuto. Uma grandeza ausente é nula. Se houver mais de uma mensagem para o mesmo minuto, consolide antes da ingestão ou evolua o contrato. Identifique o circuito, a origem e a unidade. Use a diferença entre contadores acumulados válidos. Uma redução inesperada exige sinalizar reinicialização ou investigar a origem antes de continuar. Compare um dia agregado com o total do medidor no mesmo intervalo e registre a divergência.

Qualquer intervenção elétrica exige profissionais qualificados e autorizados. A referência oficial é a [NR-10 do Ministério do Trabalho e Emprego](https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/participacao-social/conselhos-e-orgaos-colegiados/comissao-tripartite-partitaria-permanente/normas-regulamentadora/normas-regulamentadoras-vigentes/norma-regulamentadora-no-10-nr-10). A tarifa de R$ 0,90/kWh é fictícia, sem tributos, bandeiras e demais componentes de fatura. Consulte o [ranking tarifário da ANEEL](https://www.gov.br/aneel/pt-br/assuntos/tarifas/ranking-das-tarifas).
