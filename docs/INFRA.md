# Fronteira de infraestrutura

O relatório diário compatível com Lambda recebe leituras já validadas e enriquecidas com a tarifa vigente. Ele reutiliza o cálculo do domínio. Execute `npm run report`. Em nuvem seria necessário um invólucro para carregar arquivos de objeto, validar origem, autorizar leituras e garantir idempotência por data, sala e execução. Nenhuma função foi publicada.

O Dockerfile é para o BFF em produção, PostgreSQL externo e emissor configurado. Construa a partir da raiz com `docker build -f infra/Dockerfile -t energyflow-bff:1.0.0 .`. O chart exige imagem local, Secret existente com URL de PostgreSQL e emissor válido. Foi desenhado para acesso restrito por port-forward em 3100, sem Ingress ou exposição pública. Verifique `helm lint infra/helm` e `helm template demo infra/helm`. Não use endereços de exemplo como uma instalação pronta.

Em uma futura publicação, hospedar arquivos estáticos versionados em S3 privado e restringir leitura ao CloudFront com controle de acesso à origem. Roteamento SPA, cache por hash e encaminhamento da API com TLS precisam de configuração própria. Armazenar imagem por digest em ECR. Para EKS seriam necessários ingress, política de rede, autenticação, configuração de hosts permitidos e binding interno, migração única e banco administrado com backup. Verificar custos de cluster, nós, NAT, tráfego, CDN, logs, banco, armazenamento, requisições e retenção antes de qualquer autorização.

Reversão prevista com versão estática anterior, troca do digest e rollback Helm, validando compatibilidade do esquema. Restaurar backup somente com autorização. Para remover recursos futuros, retirar DNS e distribuição, excluir balanceadores e volumes somente após inventário, validar retenção de dados, remover imagens, cluster e logs e conferir faturamento. Não houve provisionamento ou cálculo de preço.

MongoDB adiado. Com três dispositivos, contrato único e junções temporais, não se demonstrou vantagem para manter outro banco de mensagens brutas. JSONB já preserva contexto de alertas e calendário. Uma comparação futura exige sensores heterogêneos, retenção definida e benchmark pareado.
