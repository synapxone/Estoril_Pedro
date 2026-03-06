# Log de Alterações - Projeto Estoril Pedro

Este documento regista o progresso das intervenções feitas no sistema, correções de bugs, configurações de ambiente e os próximos passos planeados.

## 🛠️ Intervenções Realizadas

### 1. Correção do Webhook de WhatsApp (Modo Synapx)
- **Problema:** Ao enviar mensagens usando o modo "Synapx (API Oficial)", o sistema não disparava o webhook interno configurado para as propostas.
- **Solução:** Identifiquei que a função `enviar_dia` no ficheiro `whatsapp/views.py` possuía caminhos distintos para cada fornecedor. O bloco da Synapx não continha a chamada para o despacho do webhook. Adicionei a chamada à função `_dispatch_webhook` dentro da condicional da Synapx.
- **Status:** Testado localmente e integrado no código.

### 2. Gestão de Repositório e Deployment
- **Ações:** Inicializei um novo repositório Git local para organizar o versionamento, fiz o commit das alterações do webhook e configurei o acesso ao repositório `synapxone/Estoril_Pedro` no GitHub.
- **Status:** Código atualizado e disponível no repositório remoto.

### 3. Configuração do Ambiente de Desenvolvimento Local
- **Backend (Django):** Configurei o ambiente virtual Python (`venv`), instalei as dependências e resolvi conflitos nos ficheiros de migração (falta de `__init__.py` na aplicação `website`).
- **Servidor:** O backend está operacional em `localhost:8000` e o frontend (Next.js) em `localhost:3000`.
- **Acesso Admin:** Recriei o utilizador superuser local e associei o perfil ao `Tenant` correto para garantir acesso total ao painel administrativo.

### 4. Conexão em Tempo Real (Supabase)
- **Desafio:** Configurar a conexão direta entre o servidor local e a base de dados de produção.
- **Ação:** Atualizei o ficheiro `.env` com a string de conexão correta. Foi necessário aplicar o URL-encoding no caractere `@` da password (`%40`) para evitar erros de autenticação no PostgreSQL e configurar a conexão direta (porta 5432).
- **Status:** O sistema local já lê e escreve dados reais (propostas, agenciados, etc.) diretamente no Supabase.

### 5. Backup Geral de Segurança (Snapshot Local)
- **Ação:** Como medida de precaução antes de testes intensivos, realizei a exportação completa de todas as 48 tabelas do banco de dados para ficheiros JSON locais. 
- **O que foi salvo:** Todas as propostas, perfis de agenciados, faturas, logs e configurações de webhook.
- **Localização:** Pasta `backups/backup_[data_hora]/`.

### 6. Aba "WhatsApp API" — Templates e Variáveis Pré-Preenchidas
- **Problema:** A aba "WhatsApp API" no modal de envio de mensagens utilizava um editor de texto legado e não mostrava os templates registados.
- **Solução Backend:**
  - Corrigi a lógica de cachet por agenciado. Antes, todos os talentos recebiam o mesmo valor global do dia; agora, cada um recebe o seu cachet individual de `agenciado_dia`.
  - Enriqueci o webhook interno (`_dispatch_webhook`) para enviar o mesmo payload estruturado da Synapx, incluindo `template_variables`, `phone`, `whatsapp`, `meta_template_name`.
- **Solução Frontend:**
  - Substitui o editor de texto antigo por um seletor de templates (`TemplateWhatsApp`).
  - Adicionei campos de variáveis pré-preenchidos automaticamente (nome, projeto, cachet, data, dia da semana, data de retorno), todos vindos diretamente do banco de dados.
  - Implementei a mesma tabela de destinatários que a aba Synapx utiliza, usando registos de `AgenciadoDia`.
  - O botão de envio agora redireciona para o mesmo fluxo de payload da Synapx, garantindo consistência.
- **Status:** Implementado e pronto para teste.

## 🚀 Próximos Passos

1. **Validação Final do Webhook:** Realizar o teste de envio real através do dashboard local para confirmar se o webhook externo recebe os dados agora que a conexão com a base de dados real está ativa.
2. **Sincronização de Storage:** Avaliar se as imagens carregadas no Supabase Storage estão a ser lidas corretamente pelo ambiente local.
3. **Mapeamento para Hostinger:** Preparar a estrutura final e o plano de migração para o ambiente de produção definitivo na Hostinger.

---
*Atualizado por: Dev Team*
