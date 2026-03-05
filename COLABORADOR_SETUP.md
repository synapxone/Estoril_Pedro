# Setup — WhatsApp Meta + Google Drive

## Contexto

Este projeto e uma app de gestao de agencia de talentos (Estoril Models).
O backend e Django REST Framework, o frontend e Next.js.

Anteriormente usava **Twilio WhatsApp Sandbox** para enviar mensagens.
O Twilio foi **removido** e a integracao deve ser reimplementada com a
**Meta WhatsApp Cloud API**.

O **Google Drive** tambem foi removido (implementacao antiga) e deve ser
reimplementado. Os placeholders e estrutura ja existem.

---

## O que ja esta implementado

### Modelos (NAO alterar estrutura sem necessidade)

#### `MensagemWhatsApp` (`whatsapp/models.py`)
Regista cada mensagem enviada a um agenciado.

| Campo | Tipo | Notas |
|-------|------|-------|
| `tenant` | FK → Tenant | Multi-tenancy |
| `agenciado` | FK → UserInfo | Talento destinatario |
| `proposta` | FK → PropostaFig | Proposta associada |
| `dia_filmagem` | FK → DiaFilmagem | Dia de filmagem |
| `numero_destino` | CharField | Formato: `whatsapp:+351XXXXXXXXX` |
| `template_sid` | CharField | ID do template (adaptar para Meta template name) |
| `twilio_message_sid` | CharField | **Reutilizar para message_id da Meta** (ou renomear) |
| `estado` | CharField | `enviada` / `entregue` / `lida` / `erro` |
| `dados_enviados` | JSONField | Variaveis do template |
| `erro_detalhe` | TextField | Detalhe do erro (se houver) |
| `enviada_em` | DateTimeField | Auto |
| `enviada_por` | FK → User | Utilizador que enviou |

#### `ConversaWhatsApp` (`whatsapp/models.py`)
Regista a resposta de cada agenciado (botao + texto follow-up).

| Campo | Tipo | Notas |
|-------|------|-------|
| `tenant` | FK → Tenant | Multi-tenancy |
| `agenciado` | FK → UserInfo | |
| `mensagem_original` | FK → MensagemWhatsApp | Mensagem que originou a conversa |
| `proposta` | FK → PropostaFig | |
| `dia_filmagem` | FK → DiaFilmagem | |
| `estado` | CharField | `aguarda_botao` / `aguarda_followup` / `completa` |
| `resposta` | CharField | `disponivel` / `indisponivel` / `disponivel_parcial` |
| `data_filmagem` | CharField | Data do dia de filmagem (texto) |
| `texto_limitacao` | TextField | Resposta livre (so para `disponivel_parcial`) |
| `drive_pasta_id` | CharField | ID da pasta Google Drive |
| `drive_pasta_url` | URLField | URL da pasta |
| `drive_estado` | CharField | `pendente` / `criada` / `erro` |
| `drive_erro` | TextField | Detalhe do erro Drive |
| `drive_tentativas` | IntegerField | Numero de tentativas |

#### Campos Drive em `PropostaFig` (`proposals/models.py`)
| Campo | Tipo |
|-------|------|
| `drive_pasta_id` | CharField |
| `drive_pasta_url` | URLField |
| `drive_estado` | CharField (`pendente`/`criada`/`erro`) |

#### Campos WhatsApp em `UserInfo` (`talents/models.py`)
| Campo | Tipo |
|-------|------|
| `whatsapp` | CharField — numero de telefone |
| `whatsapp_codigo` | CharField — codigo de pais (default: `+351`) |

### Frontend (COMPLETO — nao alterar)

- **Modal de envio**: `frontend/src/components/WhatsAppModal.tsx`
- **Dashboard de respostas**: `frontend/src/app/dashboard/propostas/[id]/respostas/page.tsx`
- **Pagina da proposta**: `frontend/src/app/dashboard/propostas/[id]/page.tsx`
- **API client**: `frontend/src/lib/api.ts` (objeto `whatsappAPI`)

### Endpoints existentes (URLs e assinaturas de resposta)

O frontend ja chama estes endpoints. **Manter as mesmas URLs e formato de resposta.**

| Metodo | URL | Descricao |
|--------|-----|-----------|
| POST | `/api/whatsapp/enviar-dia/` | Envia template WhatsApp aos agenciados de um dia |
| GET | `/api/whatsapp/mensagens/?proposta_id=X` | Lista mensagens enviadas |
| GET | `/api/whatsapp/respostas/?proposta_id=X` | Lista respostas (com resumo) |
| POST | `/api/whatsapp/respostas/{id}/recriar-drive/` | Recria pasta Drive para uma conversa |
| POST/GET | `/api/whatsapp/webhook/` | Webhook para callbacks Meta |
| POST | `/api/proposals/propostas/{id}/criar-pasta-drive/` | Cria pasta Drive para proposta |

### Formato de resposta esperado pelo frontend

#### POST `/api/whatsapp/enviar-dia/`
```json
{
  "enviados": 5,
  "erros": [{"agenciado_id": 1, "nome": "...", "erro": "..."}],
  "sem_numero": [{"agenciado_id": 2, "nome": "..."}],
  "total_pre_selecao": 8,
  "total_encontrados": 7
}
```

#### GET `/api/whatsapp/respostas/`
```json
{
  "respostas": [
    {
      "id": 1,
      "agenciado_id": 10,
      "agenciado_nome": "Nome Artistico",
      "estado": "completa",
      "resposta": "disponivel",
      "data_filmagem": "15/03/2026",
      "texto_limitacao": "",
      "drive_pasta_url": "https://drive.google.com/...",
      "drive_estado": "criada",
      "drive_erro": "",
      "criada_em": "2026-03-01T10:00:00Z",
      "atualizada_em": "2026-03-01T10:05:00Z"
    }
  ],
  "resumo": {
    "total_enviados": 10,
    "disponivel": 5,
    "indisponivel": 2,
    "parcial": 1,
    "pendente": 1,
    "sem_resposta": 1,
    "erro_drive": 0
  }
}
```

---

## O que falta implementar

### 1. WhatsApp Meta Cloud API

**Ficheiro**: `whatsapp/services.py`

A classe `WhatsAppService` tem dois metodos placeholder:

#### `enviar_template()`
- Enviar template via POST `https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages`
- Registar resultado em `MensagemWhatsApp`
- Retornar o `message_id` da Meta

#### `enviar_followup()`
- Enviar mensagem de texto simples (nao template)
- Pergunta: "Qual a limitacao de horario no dia {data}?"

#### Webhook (`whatsapp/views.py` — funcao `webhook`)
- Implementar verificacao GET (hub.verify_token)
- Adaptar parsing do payload POST para formato Meta
- Manter a logica existente de `_handle_button` e `_handle_text`

**Templates Meta**:
- Criar templates na conta Meta Business com botoes de resposta rapida:
  - Botao 1: "Disponivel"
  - Botao 2: "Indisponivel"
  - Botao 3: "Disponivel Parcialmente"

### 2. Google Drive

**Ficheiro**: `whatsapp/drive_service.py`

A classe `GoogleDriveService` tem metodos placeholder:

#### `criar_pasta_proposta(nome, produtora)`
- Criar pasta `"{nome} - {produtora}"` dentro da pasta raiz
- Retornar `{'id': folder_id, 'webViewLink': url}`

#### `criar_pasta(nome, parent_id)`
- Criar pasta (ou retornar existente)

#### `get_ou_criar_subpasta(nome, parent_id)`
- Subpastas: `Disponiveis` / `Indisponiveis` / `Disponiveis Parcialmente`

#### `upload_file(file_path, nome, parent_id)`
- Upload de ficheiro local (foto de perfil)

#### `criar_ficheiro_texto(nome, conteudo, parent_id)`
- Criar .txt (limitacao de horario)

#### Signal `post_save` (`proposals/signals.py`)
- Ja esta configurado — chama `GoogleDriveService().criar_pasta_proposta()`
- Funciona automaticamente quando a implementacao estiver pronta
- A falha NUNCA bloqueia a criacao da proposta

**Estrutura de pastas no Drive:**
```
[Pasta Raiz]/
  [Proposta - Produtora]/
    Disponiveis/
      [Nome Artistico]/
        foto_perfil.jpg
    Indisponiveis/
      [Nome Artistico]/
        foto_perfil.jpg
    Disponiveis Parcialmente/
      [Nome Artistico]/
        foto_perfil.jpg
        limitacao_horario.txt
```

**Bibliotecas a instalar:**
```bash
pip install google-api-python-client google-auth google-auth-httplib2
```

---

## Variaveis de ambiente (`.env`)

```env
# META WHATSAPP
WHATSAPP_API_TOKEN=           # Bearer token da Meta
WHATSAPP_PHONE_NUMBER_ID=     # ID do numero de telefone Meta
WHATSAPP_BUSINESS_ACCOUNT_ID= # ID da conta Business
WHATSAPP_WEBHOOK_VERIFY_TOKEN= # Token de verificacao do webhook

# GOOGLE DRIVE
GOOGLE_SERVICE_ACCOUNT_JSON=  # Caminho para o JSON da Service Account
GOOGLE_DRIVE_ROOT_FOLDER_ID=  # ID da pasta raiz no Drive
```

---

## Como correr o projeto

```bash
# Backend (Django)
cd /caminho/para/talent-agency-app
source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver  # http://localhost:8000

# Frontend (Next.js) — noutra janela
cd frontend
npm install
npm run dev  # http://localhost:3000
```

## Webhook Meta — expor localhost

Para testar webhooks localmente, usar ngrok:
```bash
ngrok http 8000
```
Depois configurar o URL do webhook na Meta Business:
`https://XXXXX.ngrok-free.app/api/whatsapp/webhook/`

---

## Restricoes

- **NAO alterar** ficheiros de frontend
- **NAO eliminar** modelos nem campos da BD
- **NAO apagar** migrations existentes
- **NAO quebrar** endpoints que o frontend ja chama
- Trabalhar num **branch separado** e submeter via **Pull Request**
