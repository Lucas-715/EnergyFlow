# Fronteiras e modelo de acesso

Dados sintéticos, tarifas fictícias e texto livre de justificativa. Evitar nomes e dados pessoais. Confiamos na máquina local, no BFF e no banco privado. Navegador, lotes, identificadores, tempo, filtros e mensagens de broker atravessam fronteiras de confiança. Uma execução escopa eventos, configurações, alertas e histórico. O identificador da execução compõe o filtro no servidor. Os perfis de campus podem consultar as execuções do mesmo campus.

Visitante consulta, operador altera calendário e estado administrativo, serviço só entrega leituras. O servidor valida cada rota. No modo leve os usuários da máquina podem escolher uma identidade de teste. Escuta apenas em loopback, com verificação de origem e de host, sem CORS global. Este modo pressupõe máquina individual confiável. Fora do modo local os tokens devem ser verificados no servidor. Não habilitar simulação em produção. O log operacional exclui token, lote e justificativa.

## Revisão defensiva local de 01/01/2027

Prioridade alta indica risco de autorização indevida ou perda de integridade. Média indica exposição local ou observabilidade insuficiente. A revisão cobre este projeto e dados sintéticos.

|Controle e evidência|Risco|Prioridade|Correção ou mitigação|Teste|Situação|
|---|---|---|---|---|---|
|Perfis em tools/local.mjs e apps/bff/main.ts|Reutilizar sessão leve ao pedir login|Alta|Conferir ready, local e simulated. Produção ignora os dois sinalizadores de demonstração|Com leve ativo, `node tools/local.mjs full` recusou a troca. NODE_ENV=production e FLOW_LOCAL=1 exigiram login|Corrigido e testado|
|OIDC em apps/bff/auth.ts e infra/realm.mjs|Cliente com permissão indevida|Alta|PKCE S256, RS256, issuer, audience, exp, iat, sub, azp e escopos separados. Full scope desativado para os dois clientes|`node tools/oidc-check.mjs` com dois logins e credencial de serviço, incluindo 401 e 403|Testado no Keycloak local|
|Importação de código na sessão em apps/web/main.tsx|Outro processo ocupar 4174|Alta|Módulo remoto restrito ao perfil leve e a uma origem fixa|O teste OIDC acrescenta mf=1 e exige zero requisições a 4174|Corrigido e testado|
|Autorização no servidor e isolamento por execução|Alterar alerta alheio ou perder histórico|Alta|Papel por rota, filtro de execução, transação, versão e justificativa|apps/bff/api.spec.ts valida 401, 403, 404 entre execuções e 409 por versão|Testado|
|Validação em main.ts e ingestion.ts|Lote excessivo ou incoerente|Alta|Host e origem permitidos, 1 MB, 1 a 1.000 itens, validação individual e unicidade SQL|Supertest negou origem, host, serviço sem bearer e 1.001 itens. Concorrência aceitou uma vez|Testado nos casos descritos|
|CSV em queries.ts|Interpretar fórmula de texto livre|Média|Cabeçalho constante, datas ISO do servidor, números ou vazio. Nome limitado à sala. Sem justificativa ou identificador livre|Comparação de CSV, JSON e SQL em tools/measure.mjs|Testado sem abrir em planilha|
|Segredos e registros|Expor tokens ou dados pessoais|Alta|Credenciais aleatórias ignoradas pelo Git. Telemetria com nome, duração e trace_id. Restringir acesso do sistema à pasta .local|git check-ignore, revisão de logs de teste e gitleaks com redação|Revisado localmente|
|Dependências e contêineres|Deriva de versões ou portas públicas|Média|Lockfile pnpm, requisitos Python fixados, build restrito, usuário node e portas do Compose em loopback|Instalação congelada, revisão de Dockerfile e Compose|Execução dos contêineres pendente|

### Limites e reprodução

O login foi testado com o emissor em 8180 e BFF em 3430, banco de teste já populado e perfil de produção. No perfil completo da demo, configure FLOW_TEST_URL para http://127.0.0.1:3100 e execute `npm run oidc` numa base de teste com ocorrência aberta. O teste envia um item propositalmente inválido. O código HTTP 201 indica processamento do lote. Verifique as contagens individuais na ingestão.

Para o modo leve, deixe a porta 4174 livre ou inicie apenas o remoto deste projeto. Evite máquinas compartilhadas. O perfil completo de demonstração permite um token interno para o gerador, desativado em produção. A sessão do navegador fica em sessionStorage. Use apenas justificativas fictícias. Não há segregação multicliente, cofre, TLS de produção ou controle de retenção. A montagem do realm deve permanecer local e somente leitura. Um realm existente não é atualizado automaticamente pelo gerador.

O exame de dependências não incluiu varredura externa de vulnerabilidades ou imagens. Os testes não esgotam combinações de claims nem a segurança de sistemas operacionais. Esta revisão não certifica o sistema.
