import logging

logger = logging.getLogger(__name__)


class GoogleDriveService:
    """
    TODO: Implementar integracao com Google Drive API

    Documentacao: https://developers.google.com/drive/api/v3/reference

    Bibliotecas necessarias (instalar):
        pip install google-api-python-client google-auth google-auth-httplib2

    Variaveis de ambiente necessarias (ver .env):
        GOOGLE_SERVICE_ACCOUNT_JSON — caminho para o ficheiro JSON da Service Account
        GOOGLE_DRIVE_ROOT_FOLDER_ID — ID da pasta raiz no Drive

    Configuracao:
        1. Criar Service Account no Google Cloud Console
        2. Ativar Google Drive API
        3. Descarregar ficheiro JSON de credenciais
        4. Partilhar a pasta raiz do Drive com o email da Service Account
    """

    def __init__(self):
        """
        TODO: Inicializar cliente Google Drive

        Exemplo:
            from google.oauth2 import service_account
            from googleapiclient.discovery import build

            creds_path = settings.GOOGLE_SERVICE_ACCOUNT_JSON
            credentials = service_account.Credentials.from_service_account_file(
                creds_path, scopes=['https://www.googleapis.com/auth/drive']
            )
            self.service = build('drive', 'v3', credentials=credentials)
            self.root_folder_id = settings.GOOGLE_DRIVE_ROOT_FOLDER_ID
        """
        pass

    def criar_pasta_proposta(self, nome_proposta, produtora):
        """
        TODO: Criar pasta no Google Drive para uma proposta

        Nome da pasta: "{nome_proposta} - {produtora}"
        Parent: GOOGLE_DRIVE_ROOT_FOLDER_ID

        Deve atualizar Proposta.drive_pasta_id,
        Proposta.drive_pasta_url, Proposta.drive_estado

        A falha NUNCA deve bloquear a criacao da proposta.

        Retorna: {'id': folder_id, 'webViewLink': url}
        """
        raise NotImplementedError("Implementacao Google Drive pendente — ver TODO acima")

    def criar_pasta(self, nome, parent_id):
        """
        TODO: Criar pasta (ou retornar existente) dentro de um parent

        Retorna: {'id': folder_id, 'webViewLink': url}
        """
        raise NotImplementedError("Implementacao Google Drive pendente")

    def get_ou_criar_subpasta(self, nome, parent_id):
        """
        TODO: Obter ou criar subpasta (Disponiveis / Indisponiveis / Disponiveis Parcialmente)

        Retorna: {'id': folder_id, 'webViewLink': url}
        """
        raise NotImplementedError("Implementacao Google Drive pendente")

    def upload_file(self, file_path, nome, parent_id):
        """
        TODO: Upload de ficheiro local para uma pasta do Drive

        Retorna: {'id': file_id, 'webViewLink': url}
        """
        raise NotImplementedError("Implementacao Google Drive pendente")

    def criar_ficheiro_texto(self, nome, conteudo, parent_id):
        """
        TODO: Criar ficheiro .txt dentro de uma pasta

        Retorna: {'id': file_id, 'webViewLink': url}
        """
        raise NotImplementedError("Implementacao Google Drive pendente")

    def pasta_existe(self, nome, parent_id):
        """
        TODO: Verificar se pasta existe dentro de um parent

        Retorna: {'id': folder_id, 'webViewLink': url} ou None
        """
        raise NotImplementedError("Implementacao Google Drive pendente")
