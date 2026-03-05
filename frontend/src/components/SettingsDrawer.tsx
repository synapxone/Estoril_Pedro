'use client';

import { useCallback, useEffect, useState } from 'react';
import { whatsappAPI } from '@/lib/api';

interface Modelo {
  id: number;
  nome: string;
  conteudo: string;
  is_oficial: boolean;
  meta_template_name: string;
  criado_em: string;
  atualizado_em: string;
}

interface TemplateWA {
  id: number;
  nome: string;
  descricao: string;
  ativo: boolean;
  criado_em: string;
}

interface WebhookConfigData {
  id: number;
  url: string;
  ativo: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

type Tab = 'modelos' | 'webhook' | 'templates';

export default function SettingsDrawer({ isOpen, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('modelos');

  // Modelos state
  const [modelos, setModelos] = useState<Modelo[]>([]);
  const [loadingModelos, setLoadingModelos] = useState(false);
  const [showModeloForm, setShowModeloForm] = useState(false);
  const [editingModelo, setEditingModelo] = useState<Modelo | null>(null);
  const [modeloForm, setModeloForm] = useState({ nome: '', conteudo: '', is_oficial: false, meta_template_name: '' });
  const [savingModelo, setSavingModelo] = useState(false);

  // Webhook state
  const [webhookUrl, setWebhookUrl] = useState('');
  const [loadingWebhook, setLoadingWebhook] = useState(false);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [webhookSaved, setWebhookSaved] = useState(false);

  // Templates WhatsApp state
  const [templates, setTemplates] = useState<TemplateWA[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<TemplateWA | null>(null);
  const [templateForm, setTemplateForm] = useState({ nome: '', descricao: '', ativo: true });
  const [savingTemplate, setSavingTemplate] = useState(false);

  const loadModelos = useCallback(async () => {
    setLoadingModelos(true);
    try {
      const data = await whatsappAPI.getModelos();
      setModelos(data);
    } catch (err) {
      console.error('Erro ao carregar modelos:', err);
    }
    setLoadingModelos(false);
  }, []);

  const loadWebhook = useCallback(async () => {
    setLoadingWebhook(true);
    try {
      const data = await whatsappAPI.getWebhookConfig();
      setWebhookUrl(data.url || '');
    } catch (err) {
      console.error('Erro ao carregar webhook:', err);
    }
    setLoadingWebhook(false);
  }, []);

  const loadTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const data = await whatsappAPI.getTemplates();
      setTemplates(data);
    } catch (err) {
      console.error('Erro ao carregar templates:', err);
    }
    setLoadingTemplates(false);
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadModelos();
      loadWebhook();
      loadTemplates();
    }
  }, [isOpen, loadModelos, loadWebhook, loadTemplates]);

  const handleSaveModelo = async () => {
    if (!modeloForm.nome.trim() || !modeloForm.conteudo.trim()) return;
    setSavingModelo(true);
    try {
      if (editingModelo) {
        await whatsappAPI.updateModelo(editingModelo.id, modeloForm);
      } else {
        await whatsappAPI.createModelo(modeloForm);
      }
      setShowModeloForm(false);
      setEditingModelo(null);
      setModeloForm({ nome: '', conteudo: '', is_oficial: false, meta_template_name: '' });
      await loadModelos();
    } catch (err) {
      console.error('Erro ao guardar modelo:', err);
    }
    setSavingModelo(false);
  };

  const handleDeleteModelo = async (id: number) => {
    if (!confirm('Tem a certeza que deseja eliminar este modelo?')) return;
    try {
      await whatsappAPI.deleteModelo(id);
      await loadModelos();
    } catch (err) {
      console.error('Erro ao eliminar modelo:', err);
    }
  };

  const handleEditModelo = (modelo: Modelo) => {
    setEditingModelo(modelo);
    setModeloForm({
      nome: modelo.nome,
      conteudo: modelo.conteudo,
      is_oficial: modelo.is_oficial,
      meta_template_name: modelo.meta_template_name,
    });
    setShowModeloForm(true);
  };

  const handleSaveWebhook = async () => {
    setSavingWebhook(true);
    try {
      await whatsappAPI.updateWebhookConfig({ url: webhookUrl });
      setWebhookSaved(true);
      setTimeout(() => setWebhookSaved(false), 3000);
    } catch (err) {
      console.error('Erro ao guardar webhook:', err);
    }
    setSavingWebhook(false);
  };

  const handleSaveTemplate = async () => {
    if (!templateForm.nome.trim()) return;
    setSavingTemplate(true);
    try {
      if (editingTemplate) {
        await whatsappAPI.updateTemplate(editingTemplate.id, templateForm);
      } else {
        await whatsappAPI.createTemplate(templateForm);
      }
      setShowTemplateForm(false);
      setEditingTemplate(null);
      setTemplateForm({ nome: '', descricao: '', ativo: true });
      await loadTemplates();
    } catch (err) {
      console.error('Erro ao guardar template:', err);
    }
    setSavingTemplate(false);
  };

  const handleDeleteTemplate = async (id: number) => {
    if (!confirm('Tem a certeza que deseja eliminar este template?')) return;
    try {
      await whatsappAPI.deleteTemplate(id);
      await loadTemplates();
    } catch (err) {
      console.error('Erro ao eliminar template:', err);
    }
  };

  const handleEditTemplate = (t: TemplateWA) => {
    setEditingTemplate(t);
    setTemplateForm({ nome: t.nome, descricao: t.descricao, ativo: t.ativo });
    setShowTemplateForm(true);
  };

  const handleToggleTemplateAtivo = async (t: TemplateWA) => {
    try {
      await whatsappAPI.updateTemplate(t.id, { ativo: !t.ativo });
      await loadTemplates();
    } catch (err) {
      console.error('Erro ao atualizar template:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose} />

      {/* Drawer */}
      <div className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-lg bg-white shadow-2xl flex flex-col animate-slide-in-right">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-bold text-gray-900">Definicoes</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">
            &times;
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 px-6">
          <button
            onClick={() => setTab('modelos')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition ${
              tab === 'modelos'
                ? 'border-green-600 text-green-700'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Modelos de Mensagens
          </button>
          <button
            onClick={() => setTab('templates')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition ${
              tab === 'templates'
                ? 'border-green-600 text-green-700'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Templates
          </button>
          <button
            onClick={() => setTab('webhook')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition ${
              tab === 'webhook'
                ? 'border-green-600 text-green-700'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Webhook
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* ─── Tab: Modelos ─────────────────────────────────────────── */}
          {tab === 'modelos' && (
            <div className="space-y-4">
              <button
                onClick={() => {
                  setEditingModelo(null);
                  setModeloForm({ nome: '', conteudo: '', is_oficial: false, meta_template_name: '' });
                  setShowModeloForm(true);
                }}
                className="w-full px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition"
              >
                + Novo Modelo
              </button>

              {/* Form */}
              {showModeloForm && (
                <div className="bg-gray-50 rounded-lg p-4 space-y-3 border border-gray-200">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">NOME DO MODELO</label>
                    <input
                      type="text"
                      value={modeloForm.nome}
                      onChange={e => setModeloForm(p => ({ ...p, nome: e.target.value }))}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      placeholder="Ex: Convite Filmagem"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="is_oficial"
                      checked={modeloForm.is_oficial}
                      onChange={e => setModeloForm(p => ({ ...p, is_oficial: e.target.checked }))}
                      className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                    />
                    <label htmlFor="is_oficial" className="text-sm text-gray-700">
                      Template Oficial do WhatsApp Meta
                    </label>
                  </div>

                  {modeloForm.is_oficial && (
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        NOME OFICIAL NO META (TEMPLATE NAME)
                      </label>
                      <input
                        type="text"
                        value={modeloForm.meta_template_name}
                        onChange={e => setModeloForm(p => ({ ...p, meta_template_name: e.target.value }))}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        placeholder="Ex: disponibilidade_cachet_pt"
                      />
                      <p className="text-xs text-gray-400 mt-1">
                        O nome deve ser exatamente igual ao registado no painel do Meta Business.
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">CONTEUDO DA MENSAGEM</label>
                    <textarea
                      value={modeloForm.conteudo}
                      onChange={e => setModeloForm(p => ({ ...p, conteudo: e.target.value }))}
                      rows={5}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 resize-y"
                      placeholder="Boa noite, {{nome}}. Foste convocado(a)..."
                    />
                    <p className="text-xs text-gray-400 mt-1">
                      Use {'{{nome}}'} para o nome do agenciado, {'{{trabalhos}}'} para os cachets, {'{{projeto}}'} para o nome da proposta.
                    </p>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => {
                        setShowModeloForm(false);
                        setEditingModelo(null);
                      }}
                      className="px-3 py-1.5 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={handleSaveModelo}
                      disabled={savingModelo || !modeloForm.nome.trim() || !modeloForm.conteudo.trim()}
                      className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:opacity-50"
                    >
                      {savingModelo ? 'A guardar...' : editingModelo ? 'Atualizar Modelo' : 'Guardar Modelo'}
                    </button>
                  </div>
                </div>
              )}

              {/* Modelos list */}
              {loadingModelos ? (
                <p className="text-sm text-gray-400 text-center py-4">A carregar modelos...</p>
              ) : modelos.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-4">Nenhum modelo criado.</p>
              ) : (
                <div className="space-y-3">
                  {modelos.map(m => (
                    <div key={m.id} className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-semibold text-gray-800 truncate">{m.nome}</h4>
                          {m.is_oficial && m.meta_template_name && (
                            <p className="text-xs text-blue-600 mt-0.5">Meta API: {m.meta_template_name}</p>
                          )}
                          <p className="text-xs text-gray-500 mt-1 line-clamp-2">{m.conteudo}</p>
                        </div>
                        <div className="flex items-center gap-1 ml-2 shrink-0">
                          <button
                            onClick={() => handleEditModelo(m)}
                            className="p-1.5 text-gray-400 hover:text-blue-600 transition"
                            title="Editar"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleDeleteModelo(m.id)}
                            className="p-1.5 text-gray-400 hover:text-red-600 transition"
                            title="Eliminar"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ─── Tab: Templates WhatsApp ─────────────────────────────── */}
          {tab === 'templates' && (
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                Templates Meta WhatsApp registados na conta Business. Estes templates sao usados no envio via Synapx.
              </p>

              <button
                onClick={() => {
                  setEditingTemplate(null);
                  setTemplateForm({ nome: '', descricao: '', ativo: true });
                  setShowTemplateForm(true);
                }}
                className="w-full px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition"
              >
                + Novo Template
              </button>

              {/* Template Form */}
              {showTemplateForm && (
                <div className="bg-gray-50 rounded-lg p-4 space-y-3 border border-gray-200">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">NOME DO TEMPLATE META</label>
                    <input
                      type="text"
                      value={templateForm.nome}
                      onChange={e => setTemplateForm(p => ({ ...p, nome: e.target.value }))}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      placeholder="Ex: disponibilidade_cachet_pt"
                    />
                    <p className="text-xs text-gray-400 mt-1">
                      O nome deve ser exatamente igual ao registado no painel do Meta Business.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">DESCRICAO (OPCIONAL)</label>
                    <textarea
                      value={templateForm.descricao}
                      onChange={e => setTemplateForm(p => ({ ...p, descricao: e.target.value }))}
                      rows={2}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 resize-y"
                      placeholder="Descricao breve do template..."
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="template_ativo"
                      checked={templateForm.ativo}
                      onChange={e => setTemplateForm(p => ({ ...p, ativo: e.target.checked }))}
                      className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                    />
                    <label htmlFor="template_ativo" className="text-sm text-gray-700">Ativo</label>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => { setShowTemplateForm(false); setEditingTemplate(null); }}
                      className="px-3 py-1.5 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={handleSaveTemplate}
                      disabled={savingTemplate || !templateForm.nome.trim()}
                      className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:opacity-50"
                    >
                      {savingTemplate ? 'A guardar...' : editingTemplate ? 'Atualizar' : 'Guardar'}
                    </button>
                  </div>
                </div>
              )}

              {/* Templates list */}
              {loadingTemplates ? (
                <p className="text-sm text-gray-400 text-center py-4">A carregar templates...</p>
              ) : templates.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-4">Nenhum template criado.</p>
              ) : (
                <div className="space-y-3">
                  {templates.map(t => (
                    <div key={t.id} className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-semibold text-gray-800 truncate">{t.nome}</h4>
                            <span className={`inline-block text-xs px-1.5 py-0.5 rounded ${t.ativo ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                              {t.ativo ? 'Ativo' : 'Inativo'}
                            </span>
                          </div>
                          {t.descricao && (
                            <p className="text-xs text-gray-500 mt-1 line-clamp-2">{t.descricao}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 ml-2 shrink-0">
                          <button
                            onClick={() => handleToggleTemplateAtivo(t)}
                            className={`p-1.5 transition ${t.ativo ? 'text-green-500 hover:text-gray-400' : 'text-gray-400 hover:text-green-500'}`}
                            title={t.ativo ? 'Desativar' : 'Ativar'}
                          >
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleEditTemplate(t)}
                            className="p-1.5 text-gray-400 hover:text-blue-600 transition"
                            title="Editar"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleDeleteTemplate(t.id)}
                            className="p-1.5 text-gray-400 hover:text-red-600 transition"
                            title="Eliminar"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ─── Tab: Webhook ─────────────────────────────────────────── */}
          {tab === 'webhook' && (
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                Configure o URL do webhook para enviar notificacoes para servicos externos (ex: Make, Zapier, n8n).
              </p>

              {loadingWebhook ? (
                <p className="text-sm text-gray-400">A carregar...</p>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">URL DO WEBHOOK</label>
                    <input
                      type="url"
                      value={webhookUrl}
                      onChange={e => setWebhookUrl(e.target.value)}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      placeholder="https://hooks.example.com/trigger"
                    />
                  </div>

                  <button
                    onClick={handleSaveWebhook}
                    disabled={savingWebhook}
                    className="px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition disabled:opacity-50"
                  >
                    {savingWebhook ? 'A guardar...' : 'Guardar'}
                  </button>

                  {webhookSaved && (
                    <p className="text-sm text-green-600">Webhook guardado com sucesso.</p>
                  )}
                </>
              )}

              <div className="mt-6 space-y-2">
                <p className="text-sm text-gray-600">
                  O webhook sera acionado quando clicar em &quot;Enviar Mensagem&quot; numa proposta.
                </p>
                <div>
                  <p className="text-xs font-medium text-gray-500 mb-1">Formato do Payload:</p>
                  <pre className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-700 overflow-x-auto">
{`{
  "proposal_id": "uuid-da-proposta",
  "proposal_name": "Nome da Proposta",
  "proposal_type": "figuracao",
  "production_company": "Nome da Produtora",
  "info": "",
  "meta_template_name": "disponibilidade_cachet_pt",
  "talents": [
    {
      "talent_id": "uuid-do-agenciado",
      "name": "Nome Artístico",
      "phone": "351911234567",
      "whatsapp": "351911234567",
      "variable": [],
      "cachet": 120,
      "message": "Texto da mensagem",
      "template_variables": {
        "nome": "Nome Artístico",
        "projeto": "Nome da Proposta",
        "cachet": "120,00 €",
        "variavel": "",
        "trabalhos": "120,00 €",
        "data": "27/02/2026",
        "semana": "sexta",
        "data_retorno": "27/02/2026"
      },
      "template_variables_array": [
        "Nome Artístico",
        "Nome da Proposta",
        "27/02/2026",
        "sexta",
        "120,00 €",
        "27/02/2026"
      ]
    }
  ]
}`}
                  </pre>
                </div>
                <div className="space-y-1 text-xs text-gray-500">
                  <p>&bull; &quot;info&quot; e &quot;variavel&quot; reservados para implementacao futura</p>
                  <p>&bull; &quot;variable&quot; enviado sempre como array vazio</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        @keyframes slide-in-right {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .animate-slide-in-right {
          animation: slide-in-right 0.2s ease-out;
        }
      `}</style>
    </>
  );
}
