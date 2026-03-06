'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { whatsappAPI, agenciadosAPI, diasFilmagemAPI } from '@/lib/api';

// ─── Types ───────────────────────────────────────────────────────────────────

interface AgenciadoInfo {
  id: number;
  email: string;
  nome_artistico?: string;
  nome_completo?: string;
  telemovel?: string;
  whatsapp?: string;
  telemovel_codigo?: string;
  whatsapp_codigo?: string;
}

interface AgenciadoDia {
  id: number;
  user_info: number;
  user_info_nome?: string;
  user_info_telemovel?: string;
  user_info_whatsapp?: string;
  estado: string;
  cachet_agenciado?: string | null;
  cachet_em_tipo_1?: string | null;
  cachet_em_tipo_2?: string | null;
}

interface MensagemEstado {
  id: number;
  agenciado_id: number;
  agenciado_nome: string;
  numero_destino: string;
  estado: string;
  erro_detalhe: string;
  enviada_em: string;
}

interface Variavel {
  key: string;
  label: string;
  exemplo: string;
}

interface Modelo {
  id: number;
  nome: string;
  conteudo: string;
  is_oficial: boolean;
  meta_template_name: string;
}

interface TemplateWA {
  id: number;
  nome: string;
  descricao: string;
  ativo: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  propostaId: number;
  propostaNome: string;
  produtora: string;
  descricao: string;
  diaFilmagemId: number;
  numeroDia: number;
  dataFilmagem: string | null;
  dataRetorno?: string | null;
  cachetAgenciado: string | null;
  emailsPreSelecao: string;
  emailsEscolhidos: string;
  agenciadosDia: AgenciadoDia[];
}

const ESTADO_ICONS: Record<string, string> = {
  enviada: '✅',
  entregue: '📬',
  lida: '👀',
  erro: '❌',
};

const ESTADO_LABELS: Record<string, string> = {
  enviada: 'Enviada',
  entregue: 'Entregue',
  lida: 'Lida',
  erro: 'Erro',
};

const AUTO_VARIAVEIS = new Set(['nome', 'projeto', 'cachet', 'trabalhos', 'variavel', 'data_filmagem', 'produtora']);

// ─── Component ───────────────────────────────────────────────────────────────

export default function WhatsAppModal({
  isOpen,
  onClose,
  propostaId,
  propostaNome,
  produtora,
  descricao,
  diaFilmagemId,
  numeroDia,
  dataFilmagem,
  dataRetorno: dataRetornoProp,
  cachetAgenciado,
  emailsPreSelecao,
  emailsEscolhidos,
  agenciadosDia,
}: Props) {
  const [step, setStep] = useState<'form' | 'sending' | 'result'>('form');

  // Mode
  const [modoEnvio, setModoEnvio] = useState<'livre' | 'api' | 'synapx'>('synapx');
  const [grupoDestinatarios, setGrupoDestinatarios] = useState<'pre_selecao' | 'escolhidos'>('pre_selecao');

  // Templates (ModeloMensagem — legacy)
  const [modelos, setModelos] = useState<Modelo[]>([]);
  const [selectedModeloId, setSelectedModeloId] = useState<number | ''>('');
  const [textoMensagem, setTextoMensagem] = useState('');

  // Templates WhatsApp (Synapx)
  const [templates, setTemplates] = useState<TemplateWA[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [dataRetorno, setDataRetorno] = useState('');
  const [mensagemSynapx, setMensagemSynapx] = useState('');

  // Variables
  const [variaveis, setVariaveis] = useState<Variavel[]>([]);
  const [variaveisSearch, setVariaveisSearch] = useState('');
  const [variaveisManuais, setVariaveisManuais] = useState<Record<string, string>>({});

  // Recipients (legacy — from emails)
  const [agenciados, setAgenciados] = useState<AgenciadoInfo[]>([]);
  const [loadingAgenciados, setLoadingAgenciados] = useState(true);

  // Sending state
  const [sendingProgress, setSendingProgress] = useState('');
  const [resultado, setResultado] = useState<{
    enviados: number;
    erros: { agenciado_id: number; nome: string; erro: string }[];
    sem_numero: { agenciado_id: number; nome: string }[];
    total_pre_selecao: number;
  } | null>(null);

  // Message history
  const [mensagens, setMensagens] = useState<MensagemEstado[]>([]);
  const [loadingMensagens, setLoadingMensagens] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const emailsPreArr = (emailsPreSelecao || '').split(',').map(e => e.trim()).filter(Boolean);
  const emailsEscArr = (emailsEscolhidos || '').split(',').map(e => e.trim()).filter(Boolean);
  const activeEmails = grupoDestinatarios === 'escolhidos' ? emailsEscArr : emailsPreArr;

  // ─── Synapx recipients ──────────────────────────────────────────────────────
  // Use AgenciadoDia FK records if available, otherwise fall back to email-loaded agenciados
  const synapxEstadoFilter = grupoDestinatarios === 'escolhidos' ? 'escolhido' : 'pre_selecao';
  const filteredFKAgenciados = agenciadosDia.filter(ad => ad.estado === synapxEstadoFilter);
  const preSelecaoFKAgenciados = agenciadosDia.filter(ad => ad.estado === 'pre_selecao');
  const escolhidosFKAgenciados = agenciadosDia.filter(ad => ad.estado === 'escolhido');
  const useFKRecords = filteredFKAgenciados.length > 0;

  // When using FK records
  const synapxFKComNumero = filteredFKAgenciados.filter(ad => {
    const tel = ad.user_info_whatsapp || ad.user_info_telemovel;
    return tel && tel.trim().length > 0;
  });
  const synapxFKSemNumero = filteredFKAgenciados.filter(ad => {
    const tel = ad.user_info_whatsapp || ad.user_info_telemovel;
    return !tel || tel.trim().length === 0;
  });

  // When using email-loaded agenciados (fallback)
  const synapxEmailComNumero = agenciados.filter(a => a.whatsapp || a.telemovel);
  const synapxEmailSemNumero = agenciados.filter(a => !a.whatsapp && !a.telemovel);

  // Pick the right source
  const synapxComNumeroCount = useFKRecords ? synapxFKComNumero.length : synapxEmailComNumero.length;
  const synapxSemNumeroCount = useFKRecords ? synapxFKSemNumero.length : synapxEmailSemNumero.length;
  const synapxTotalCount = useFKRecords ? filteredFKAgenciados.length : agenciados.length;

  // Load agenciados from active emails (used by legacy AND synapx fallback)
  const loadAgenciados = useCallback(async () => {
    setLoadingAgenciados(true);
    const found: AgenciadoInfo[] = [];
    const emails = activeEmails;
    const BATCH = 5;
    for (let i = 0; i < emails.length; i += BATCH) {
      const batch = emails.slice(i, i + BATCH);
      await Promise.all(
        batch.map(async email => {
          try {
            const data = await agenciadosAPI.getAll({ search: email, page: 1 });
            const results = data.results ?? data;
            const ag = results.find((a: AgenciadoInfo) => a.email === email);
            if (ag) found.push(ag);
          } catch { /* skip */ }
        }),
      );
    }
    setAgenciados(found);
    setLoadingAgenciados(false);
  }, [emailsPreSelecao, emailsEscolhidos, grupoDestinatarios]);

  // Load variables and modelos on open
  useEffect(() => {
    if (!isOpen) return;
    setStep('form');
    setResultado(null);
    setMensagens([]);
    setTextoMensagem('');
    setSelectedModeloId('');
    setVariaveisManuais({});
    setModoEnvio('synapx');
    setGrupoDestinatarios('pre_selecao');
    setSelectedTemplate('');
    setDataRetorno(dataRetornoProp || '');
    setMensagemSynapx('');

    // Load variables
    whatsappAPI.getVariaveis({ proposta_id: propostaId, dia_filmagem_id: diaFilmagemId })
      .then(data => setVariaveis(data.variaveis || []))
      .catch(() => {
        setVariaveis([
          { key: 'nome', label: 'Nome do Talento', exemplo: '' },
          { key: 'projeto', label: 'Nome do Projeto', exemplo: propostaNome },
          { key: 'cachet', label: 'Total de Cachet', exemplo: cachetAgenciado ? `${cachetAgenciado} EUR` : '' },
          { key: 'data_filmagem', label: 'Data de Filmagem', exemplo: dataFilmagem || '' },
          { key: 'produtora', label: 'Produtora', exemplo: produtora },
        ]);
      });

    // Load modelos (legacy)
    whatsappAPI.getModelos()
      .then(data => setModelos(data))
      .catch(() => setModelos([]));

    // Load templates (Synapx)
    whatsappAPI.getTemplates()
      .then(data => setTemplates((data as TemplateWA[]).filter(t => t.ativo)))
      .catch(() => setTemplates([]));

    loadAgenciados();
  }, [isOpen, propostaId, diaFilmagemId]);

  // Reload agenciados when grupo or mode changes
  useEffect(() => {
    if (isOpen) loadAgenciados();
  }, [grupoDestinatarios, modoEnvio]);

  const comNumero = agenciados.filter(a => a.whatsapp || a.telemovel);
  const semNumero = agenciados.filter(a => !a.whatsapp && !a.telemovel);

  // Filtered modelos by mode
  const filteredModelos = modelos.filter(m =>
    modoEnvio === 'api' ? m.is_oficial : !m.is_oficial
  );

  // Handle modelo selection
  const handleModeloSelect = (modeloId: number | '') => {
    setSelectedModeloId(modeloId);
    if (modeloId) {
      const modelo = modelos.find(m => m.id === modeloId);
      if (modelo) {
        setTextoMensagem(modelo.conteudo);
        detectManualVars(modelo.conteudo);
      }
    }
  };

  // Detect variables in text that aren't auto-resolved
  const detectManualVars = (text: string) => {
    const matches = text.match(/\{\{(\w+)\}\}/g) || [];
    const manualKeys = matches
      .map(m => m.replace(/\{\{|\}\}/g, ''))
      .filter(k => !AUTO_VARIAVEIS.has(k));

    const newManuais: Record<string, string> = {};
    for (const key of manualKeys) {
      newManuais[key] = variaveisManuais[key] || '';
    }
    setVariaveisManuais(newManuais);
  };

  // Insert variable at cursor
  const insertVariable = (key: string) => {
    if (modoEnvio === 'api') return;
    const textarea = textareaRef.current;
    if (!textarea) {
      setTextoMensagem(prev => prev + `{{${key}}}`);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textoMensagem;
    const insert = `{{${key}}}`;
    const newText = text.substring(0, start) + insert + text.substring(end);
    setTextoMensagem(newText);
    setTimeout(() => {
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = start + insert.length;
    }, 0);
  };

  // Preview: resolve variables with example values
  const getPreviewText = () => {
    if (!textoMensagem) return '';
    let text = textoMensagem;
    for (const v of variaveis) {
      text = text.replace(new RegExp(`\\{\\{${v.key}\\}\\}`, 'g'), v.exemplo || `[${v.label}]`);
    }
    for (const [key, val] of Object.entries(variaveisManuais)) {
      text = text.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), val || `[${key}]`);
    }
    return text;
  };

  const exampleTalentName = variaveis.find(v => v.key === 'nome')?.exemplo || 'Talento Exemplo';

  // Filtered variables for search
  const filteredVars = variaveis.filter(v =>
    !variaveisSearch || v.key.includes(variaveisSearch.toLowerCase()) || v.label.toLowerCase().includes(variaveisSearch.toLowerCase())
  );

  // Manual variable keys in current text
  const manualVarKeys = Object.keys(variaveisManuais);

  // Handle text change
  const handleTextoChange = (text: string) => {
    setTextoMensagem(text);
    if (modoEnvio === 'api') {
      detectManualVars(text);
    }
  };

  // Handle data_retorno change (also persists to backend)
  const handleDataRetornoChange = (val: string) => {
    setDataRetorno(val);
    if (val) {
      diasFilmagemAPI.update(diaFilmagemId, { data_retorno: val }).catch(() => { });
    }
  };

  // Send messages
  const handleEnviar = async () => {
    console.log('[WhatsApp] handleEnviar called, modoEnvio:', modoEnvio, 'template:', selectedTemplate, 'grupo:', grupoDestinatarios);
    setStep('sending');

    if (modoEnvio === 'synapx' || modoEnvio === 'api') {
      const modeLabel = modoEnvio === 'synapx' ? 'Synapx' : 'WhatsApp API';
      setSendingProgress(`A enviar para ${synapxComNumeroCount} agenciados via ${modeLabel}...`);
      try {
        const payload = {
          proposta_id: propostaId,
          dia_filmagem_id: diaFilmagemId,
          template_nome: selectedTemplate,
          mensagem: mensagemSynapx,
          data_retorno: dataRetorno || undefined,
          grupo_destinatarios: grupoDestinatarios,
        };
        console.log(`[WhatsApp] ${modeLabel} payload:`, payload);
        const data = await whatsappAPI.enviarDia(payload);
        console.log(`[WhatsApp] ${modeLabel} response:`, data);
        setResultado(data);
        setStep('result');
        loadMensagens();
      } catch (err: unknown) {
        const errObj = err as { response?: { data?: { erro?: string } } };
        const msg = errObj?.response?.data?.erro || (err instanceof Error ? err.message : 'Erro desconhecido');
        setResultado({
          enviados: 0,
          erros: [{ agenciado_id: 0, nome: 'Sistema', erro: msg }],
          sem_numero: [],
          total_pre_selecao: synapxTotalCount,
        });
        setStep('result');
      }
      return;
    }

    // Legacy flow
    setSendingProgress(`A enviar para ${comNumero.length} agenciados...`);
    try {
      const data = await whatsappAPI.enviarDia({
        proposta_id: propostaId,
        dia_filmagem_id: diaFilmagemId,
        modo_envio: modoEnvio,
        modelo_id: selectedModeloId ? Number(selectedModeloId) : undefined,
        texto_mensagem: textoMensagem,
        grupo_destinatarios: grupoDestinatarios,
        variaveis_manuais: variaveisManuais,
      });
      setResultado(data);
      setStep('result');
      loadMensagens();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      setResultado({
        enviados: 0,
        erros: [{ agenciado_id: 0, nome: 'Sistema', erro: msg }],
        sem_numero: [],
        total_pre_selecao: activeEmails.length,
      });
      setStep('result');
    }
  };

  const loadMensagens = async () => {
    setLoadingMensagens(true);
    try {
      const data = await whatsappAPI.getMensagens({
        proposta_id: propostaId,
        dia_filmagem_id: diaFilmagemId,
      });
      setMensagens(data);
    } catch { /* skip */ }
    setLoadingMensagens(false);
  };

  // Drag handlers
  const handleDragStart = (e: React.DragEvent, key: string) => {
    e.dataTransfer.setData('text/plain', `{{${key}}}`);
  };

  const handleDrop = (e: React.DragEvent) => {
    if (modoEnvio === 'api') return;
    e.preventDefault();
    const text = e.dataTransfer.getData('text/plain');
    if (text) {
      setTextoMensagem(prev => prev + text);
    }
  };

  // Can send?
  const canSendSynapx = selectedTemplate && synapxComNumeroCount > 0;
  const canSendLivre = synapxComNumeroCount > 0 && textoMensagem.trim();
  const canSendApi = selectedTemplate && synapxComNumeroCount > 0;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden mx-4 flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-green-50 rounded-t-2xl shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-2xl">📲</span>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Enviar Mensagem</h2>
              <p className="text-sm text-gray-500">
                Dia {numeroDia} — {dataFilmagem
                  ? new Date(dataFilmagem + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' })
                  : 'Sem data'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">
            &times;
          </button>
        </div>

        {/* Mode tabs */}
        <div className="flex border-b border-gray-200 px-6 shrink-0">
          <button
            onClick={() => setModoEnvio('synapx')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition ${modoEnvio === 'synapx' ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
          >
            Synapx (API Oficial)
          </button>
          <button
            onClick={() => setModoEnvio('livre')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition ${modoEnvio === 'livre' ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
          >
            Modo Livre
          </button>
          <button
            onClick={() => setModoEnvio('api')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition ${modoEnvio === 'api' ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
          >
            WhatsApp API
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {/* ── Step: Form ──────────────────────────────────────────────── */}
          {step === 'form' && modoEnvio === 'synapx' && (
            <div className="flex flex-col lg:flex-row min-h-0">
              {/* Left: Config */}
              <div className="flex-1 p-5 space-y-4 overflow-y-auto">
                {/* Template selector */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">
                    Template Meta WhatsApp *
                  </label>
                  <select
                    value={selectedTemplate}
                    onChange={e => setSelectedTemplate(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="">-- Selecione um template --</option>
                    {templates.map(t => (
                      <option key={t.id} value={t.nome}>{t.nome}</option>
                    ))}
                  </select>
                  {templates.length === 0 && (
                    <p className="text-xs text-orange-500 mt-1">
                      Nenhum template ativo. Crie templates em Definicoes &gt; Templates.
                    </p>
                  )}
                </div>

                {/* Data retorno */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">
                    Data Limite de Retorno
                  </label>
                  <input
                    type="date"
                    value={dataRetorno}
                    onChange={e => handleDataRetornoChange(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                {/* Mensagem */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">
                    Mensagem
                  </label>
                  <textarea
                    value={mensagemSynapx}
                    readOnly
                    rows={5}
                    className="w-full border border-gray-200 bg-gray-50 text-gray-500 rounded-lg px-3 py-2 text-sm resize-y cursor-default"
                    placeholder="O texto da mensagem e definido pelo template Meta selecionado."
                  />
                </div>

                {/* Destinatarios selector */}
                <div>
                  <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">Destinatarios</h3>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="synapx_grupo"
                        checked={grupoDestinatarios === 'pre_selecao'}
                        onChange={() => setGrupoDestinatarios('pre_selecao')}
                        className="text-green-600 focus:ring-green-500"
                      />
                      <span className="text-sm text-gray-700">Pre-Selecao ({preSelecaoFKAgenciados.length || emailsPreArr.length})</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="synapx_grupo"
                        checked={grupoDestinatarios === 'escolhidos'}
                        onChange={() => setGrupoDestinatarios('escolhidos')}
                        className="text-green-600 focus:ring-green-500"
                      />
                      <span className="text-sm text-gray-700">Escolhidos ({escolhidosFKAgenciados.length || emailsEscArr.length})</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Right: Recipients table */}
              <div className="w-full lg:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-gray-200 p-5 overflow-y-auto">
                <h3 className="text-xs font-semibold text-gray-500 uppercase mb-3">
                  Destinatarios ({grupoDestinatarios === 'escolhidos' ? 'Escolhidos' : 'Pre-Selecao'})
                </h3>

                {loadingAgenciados ? (
                  <p className="text-sm text-gray-400 text-center py-6">A carregar agenciados...</p>
                ) : synapxTotalCount === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-6">
                    Nenhum agenciado {grupoDestinatarios === 'escolhidos' ? 'escolhido' : 'em pre-selecao'} neste dia.
                  </p>
                ) : (
                  <>
                    <div className="bg-green-50 rounded-lg px-3 py-2 mb-3 text-sm text-green-800">
                      Vai enviar para <span className="font-bold">{synapxComNumeroCount}</span> de {synapxTotalCount} agenciados
                    </div>

                    {synapxSemNumeroCount > 0 && (
                      <div className="bg-orange-50 rounded-lg px-3 py-2 mb-3 text-sm text-orange-700">
                        {synapxSemNumeroCount} agenciado{synapxSemNumeroCount !== 1 ? 's' : ''} sem numero de telefone
                      </div>
                    )}

                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-gray-50 text-left text-xs text-gray-500">
                            <th className="px-3 py-2 font-medium">Nome</th>
                            <th className="px-3 py-2 font-medium">Telemovel</th>
                            <th className="px-3 py-2 font-medium w-16">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {useFKRecords ? (
                            filteredFKAgenciados.map(ad => {
                              const tel = ad.user_info_whatsapp || ad.user_info_telemovel;
                              const hasNumber = tel && tel.trim().length > 0;
                              return (
                                <tr key={ad.id} className={hasNumber ? '' : 'bg-orange-50/50'}>
                                  <td className="px-3 py-2 text-gray-800">
                                    {ad.user_info_nome || `ID ${ad.user_info}`}
                                  </td>
                                  <td className="px-3 py-2 text-gray-600 font-mono text-xs">
                                    {hasNumber ? tel : <span className="text-orange-500">—</span>}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    {hasNumber
                                      ? <span className="text-green-600" title="Com numero">✅</span>
                                      : <span className="text-orange-500" title="Sem numero">⚠️</span>
                                    }
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            agenciados.map(ag => {
                              const tel = ag.whatsapp || ag.telemovel;
                              const hasNumber = tel && tel.trim().length > 0;
                              return (
                                <tr key={ag.id} className={hasNumber ? '' : 'bg-orange-50/50'}>
                                  <td className="px-3 py-2 text-gray-800">
                                    {ag.nome_artistico || ag.nome_completo || ag.email}
                                  </td>
                                  <td className="px-3 py-2 text-gray-600 font-mono text-xs">
                                    {hasNumber ? tel : <span className="text-orange-500">—</span>}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    {hasNumber
                                      ? <span className="text-green-600" title="Com numero">✅</span>
                                      : <span className="text-orange-500" title="Sem numero">⚠️</span>
                                    }
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ── Step: Form (Modo Livre) ────────────────────────────────── */}
          {step === 'form' && modoEnvio === 'livre' && (
            <div className="flex flex-col lg:flex-row min-h-0">
              {/* Left: Modelo + Variables + Message */}
              <div className="flex-1 p-5 space-y-4 overflow-y-auto">
                {/* Modelo selector */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">
                    Modelo de Mensagem
                  </label>
                  <select
                    value={selectedModeloId}
                    onChange={e => handleModeloSelect(e.target.value ? Number(e.target.value) : '')}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="">-- Selecione um modelo (opcional) --</option>
                    {filteredModelos.map(m => (
                      <option key={m.id} value={m.id}>{m.nome}</option>
                    ))}
                  </select>
                </div>

                {/* Variables chips */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">
                    Variaveis
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {variaveis.map(v => (
                      <button
                        key={v.key}
                        onClick={() => insertVariable(v.key)}
                        draggable
                        onDragStart={e => handleDragStart(e, v.key)}
                        className="px-2 py-1 rounded-md border border-gray-200 text-xs font-mono text-green-700 hover:bg-green-50 hover:border-green-200 transition"
                        title={`${v.label}${v.exemplo ? ` — Ex: ${v.exemplo}` : ''}`}
                      >
                        {`{{${v.key}}}`}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-gray-400 mt-1">Clique para inserir no texto.</p>
                </div>

                {/* Textarea */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">
                    Texto da Mensagem *
                  </label>
                  <textarea
                    ref={textareaRef}
                    value={textoMensagem}
                    onChange={e => handleTextoChange(e.target.value)}
                    onDrop={handleDrop}
                    onDragOver={e => e.preventDefault()}
                    rows={6}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-y focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="Escreva a sua mensagem aqui..."
                  />
                </div>
              </div>

              {/* Right: Recipients table */}
              <div className="w-full lg:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-gray-200 p-5 overflow-y-auto">
                <h3 className="text-xs font-semibold text-gray-500 uppercase mb-3">
                  Destinatarios (Pre-Selecao)
                </h3>

                {loadingAgenciados ? (
                  <p className="text-sm text-gray-400 text-center py-6">A carregar agenciados...</p>
                ) : synapxTotalCount === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-6">
                    Nenhum agenciado em pre-selecao neste dia.
                  </p>
                ) : (
                  <>
                    <div className="bg-green-50 rounded-lg px-3 py-2 mb-3 text-sm text-green-800">
                      Vai enviar para <span className="font-bold">{synapxComNumeroCount}</span> de {synapxTotalCount} agenciados
                    </div>

                    {synapxSemNumeroCount > 0 && (
                      <div className="bg-orange-50 rounded-lg px-3 py-2 mb-3 text-sm text-orange-700">
                        {synapxSemNumeroCount} agenciado{synapxSemNumeroCount !== 1 ? 's' : ''} sem numero de telefone
                      </div>
                    )}

                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-gray-50 text-left text-xs text-gray-500">
                            <th className="px-3 py-2 font-medium">Nome</th>
                            <th className="px-3 py-2 font-medium">Telemovel</th>
                            <th className="px-3 py-2 font-medium w-16">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {useFKRecords ? (
                            filteredFKAgenciados.map(ad => {
                              const tel = ad.user_info_whatsapp || ad.user_info_telemovel;
                              const hasNumber = tel && tel.trim().length > 0;
                              return (
                                <tr key={ad.id} className={hasNumber ? '' : 'bg-orange-50/50'}>
                                  <td className="px-3 py-2 text-gray-800">
                                    {ad.user_info_nome || `ID ${ad.user_info}`}
                                  </td>
                                  <td className="px-3 py-2 text-gray-600 font-mono text-xs">
                                    {hasNumber ? tel : <span className="text-orange-500">—</span>}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    {hasNumber
                                      ? <span className="text-green-600" title="Com numero">✅</span>
                                      : <span className="text-orange-500" title="Sem numero">⚠️</span>
                                    }
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            agenciados.map(ag => {
                              const tel = ag.whatsapp || ag.telemovel;
                              const hasNumber = tel && tel.trim().length > 0;
                              return (
                                <tr key={ag.id} className={hasNumber ? '' : 'bg-orange-50/50'}>
                                  <td className="px-3 py-2 text-gray-800">
                                    {ag.nome_artistico || ag.nome_completo || ag.email}
                                  </td>
                                  <td className="px-3 py-2 text-gray-600 font-mono text-xs">
                                    {hasNumber ? tel : <span className="text-orange-500">—</span>}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    {hasNumber
                                      ? <span className="text-green-600" title="Com numero">✅</span>
                                      : <span className="text-orange-500" title="Sem numero">⚠️</span>
                                    }
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ── Step: Form (WhatsApp API) ──────────────────────────────── */}
          {step === 'form' && modoEnvio === 'api' && (
            <div className="flex flex-col lg:flex-row min-h-0">
              {/* Left: Config */}
              <div className="flex-1 p-5 space-y-4 overflow-y-auto">
                {/* Template selector */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">
                    Template Meta WhatsApp *
                  </label>
                  <select
                    value={selectedTemplate}
                    onChange={e => setSelectedTemplate(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="">-- Selecione um template --</option>
                    {templates.map(t => (
                      <option key={t.id} value={t.nome}>{t.nome}</option>
                    ))}
                  </select>
                  {templates.length === 0 && (
                    <p className="text-xs text-orange-500 mt-1">
                      Nenhum template ativo. Crie templates em Definicoes &gt; Templates.
                    </p>
                  )}
                </div>

                {/* Pre-filled variable fields (read-only) */}
                {selectedTemplate && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-2">
                      Variáveis do Template (pré-preenchidas)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        { key: 'nome', label: 'Nome', value: '(por agenciado)' },
                        { key: 'projeto', label: 'Projeto', value: propostaNome },
                        { key: 'cachet', label: 'Cachet', value: cachetAgenciado ? `${cachetAgenciado} €` : '(por agenciado)' },
                        { key: 'data', label: 'Data Filmagem', value: dataFilmagem ? new Date(dataFilmagem + 'T00:00:00').toLocaleDateString('pt-PT') : '—' },
                        { key: 'semana', label: 'Dia da Semana', value: dataFilmagem ? new Date(dataFilmagem + 'T00:00:00').toLocaleDateString('pt-PT', { weekday: 'long' }) : '—' },
                        { key: 'data_retorno', label: 'Data Retorno', value: dataRetorno ? new Date(dataRetorno + 'T00:00:00').toLocaleDateString('pt-PT') : '—' },
                      ].map(v => (
                        <div key={v.key} className="bg-gray-50 rounded-lg px-3 py-2">
                          <div className="text-[10px] font-semibold text-gray-400 uppercase">{v.label}</div>
                          <div className="text-sm text-gray-700 font-mono">{v.value}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Data retorno */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">
                    Data Limite de Retorno
                  </label>
                  <input
                    type="date"
                    value={dataRetorno}
                    onChange={e => handleDataRetornoChange(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>

                {/* Destinatarios selector */}
                <div>
                  <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">Destinatarios</h3>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="api_grupo"
                        checked={grupoDestinatarios === 'pre_selecao'}
                        onChange={() => setGrupoDestinatarios('pre_selecao')}
                        className="text-green-600 focus:ring-green-500"
                      />
                      <span className="text-sm text-gray-700">Pre-Selecao ({preSelecaoFKAgenciados.length || emailsPreArr.length})</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="api_grupo"
                        checked={grupoDestinatarios === 'escolhidos'}
                        onChange={() => setGrupoDestinatarios('escolhidos')}
                        className="text-green-600 focus:ring-green-500"
                      />
                      <span className="text-sm text-gray-700">Escolhidos ({escolhidosFKAgenciados.length || emailsEscArr.length})</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Right: Recipients table */}
              <div className="w-full lg:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-gray-200 p-5 overflow-y-auto">
                <h3 className="text-xs font-semibold text-gray-500 uppercase mb-3">
                  Destinatarios ({grupoDestinatarios === 'escolhidos' ? 'Escolhidos' : 'Pre-Selecao'})
                </h3>

                {loadingAgenciados ? (
                  <p className="text-sm text-gray-400 text-center py-6">A carregar agenciados...</p>
                ) : synapxTotalCount === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-6">
                    Nenhum agenciado {grupoDestinatarios === 'escolhidos' ? 'escolhido' : 'em pre-selecao'} neste dia.
                  </p>
                ) : (
                  <>
                    <div className="bg-green-50 rounded-lg px-3 py-2 mb-3 text-sm text-green-800">
                      Vai enviar para <span className="font-bold">{synapxComNumeroCount}</span> de {synapxTotalCount} agenciados
                    </div>

                    {synapxSemNumeroCount > 0 && (
                      <div className="bg-orange-50 rounded-lg px-3 py-2 mb-3 text-sm text-orange-700">
                        {synapxSemNumeroCount} agenciado{synapxSemNumeroCount !== 1 ? 's' : ''} sem numero de telefone
                      </div>
                    )}

                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-gray-50 text-left text-xs text-gray-500">
                            <th className="px-3 py-2 font-medium">Nome</th>
                            <th className="px-3 py-2 font-medium">Telemovel</th>
                            <th className="px-3 py-2 font-medium w-16">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {useFKRecords ? (
                            filteredFKAgenciados.map(ad => {
                              const tel = ad.user_info_whatsapp || ad.user_info_telemovel;
                              const hasNumber = tel && tel.trim().length > 0;
                              return (
                                <tr key={ad.id} className={hasNumber ? '' : 'bg-orange-50/50'}>
                                  <td className="px-3 py-2 text-gray-800">
                                    {ad.user_info_nome || `ID ${ad.user_info}`}
                                  </td>
                                  <td className="px-3 py-2 text-gray-600 font-mono text-xs">
                                    {hasNumber ? tel : <span className="text-orange-500">—</span>}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    {hasNumber
                                      ? <span className="text-green-600" title="Com numero">✅</span>
                                      : <span className="text-orange-500" title="Sem numero">⚠️</span>
                                    }
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            agenciados.map(ag => {
                              const tel = ag.whatsapp || ag.telemovel;
                              const hasNumber = tel && tel.trim().length > 0;
                              return (
                                <tr key={ag.id} className={hasNumber ? '' : 'bg-orange-50/50'}>
                                  <td className="px-3 py-2 text-gray-800">
                                    {ag.nome_artistico || ag.nome_completo || ag.email}
                                  </td>
                                  <td className="px-3 py-2 text-gray-600 font-mono text-xs">
                                    {hasNumber ? tel : <span className="text-orange-500">—</span>}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    {hasNumber
                                      ? <span className="text-green-600" title="Com numero">✅</span>
                                      : <span className="text-orange-500" title="Sem numero">⚠️</span>
                                    }
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ── Step: Sending ───────────────────────────────────────────── */}
          {step === 'sending' && (
            <div className="text-center py-16">
              <div className="animate-spin w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full mx-auto mb-4" />
              <p className="text-gray-700 font-medium">{sendingProgress}</p>
            </div>
          )}

          {/* ── Step: Result ────────────────────────────────────────────── */}
          {step === 'result' && resultado && (
            <div className="p-6 space-y-6">
              {/* Summary */}
              {resultado.erros.length === 0 && resultado.enviados > 0 ? (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-green-800 text-sm">
                  Enviado com sucesso para {resultado.enviados} agenciado{resultado.enviados !== 1 ? 's' : ''}
                </div>
              ) : resultado.enviados > 0 && resultado.erros.length > 0 ? (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-yellow-800 text-sm">
                  Enviado para {resultado.enviados} de {resultado.enviados + resultado.erros.length} — {resultado.erros.length} com erro
                </div>
              ) : (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800 text-sm">
                  Erro no envio: {resultado.erros[0]?.erro || 'Erro desconhecido'}
                </div>
              )}

              {/* Errors */}
              {resultado.erros.length > 0 && resultado.enviados > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-red-700 mb-2">Erros</h3>
                  <div className="space-y-1">
                    {resultado.erros.map((e, i) => (
                      <div key={i} className="text-sm text-red-600 bg-red-50 rounded px-3 py-1.5">
                        {e.nome}: {e.erro}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Message states */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold text-gray-700">Estado das Mensagens</h3>
                  <button
                    onClick={loadMensagens}
                    disabled={loadingMensagens}
                    className="text-xs text-green-600 hover:text-green-700"
                  >
                    {loadingMensagens ? 'A atualizar...' : 'Atualizar'}
                  </button>
                </div>
                {mensagens.length > 0 ? (
                  <div className="border border-gray-200 rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50 text-left text-xs text-gray-500">
                          <th className="px-3 py-2 font-medium">Agenciado</th>
                          <th className="px-3 py-2 font-medium">Numero</th>
                          <th className="px-3 py-2 font-medium">Estado</th>
                          <th className="px-3 py-2 font-medium">Hora</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {mensagens.map(m => (
                          <tr key={m.id}>
                            <td className="px-3 py-2 text-gray-800">{m.agenciado_nome}</td>
                            <td className="px-3 py-2 text-gray-600 font-mono text-xs">
                              {m.numero_destino.replace('whatsapp:', '')}
                            </td>
                            <td className="px-3 py-2">
                              <span className="text-xs">
                                {ESTADO_ICONS[m.estado] || '?'} {ESTADO_LABELS[m.estado] || m.estado}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-xs text-gray-400">
                              {new Date(m.enviada_em).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : loadingMensagens ? (
                  <p className="text-sm text-gray-400">A carregar...</p>
                ) : (
                  <p className="text-sm text-gray-400">Nenhuma mensagem registada.</p>
                )}

                {resultado.sem_numero.length > 0 && (
                  <div className="mt-3">
                    {resultado.sem_numero.map((s, i) => (
                      <div key={i} className="text-xs text-orange-600 flex items-center gap-1 py-0.5">
                        {s.nome} — sem numero
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 px-6 py-3 flex justify-end gap-3 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 border border-gray-200 rounded-lg hover:bg-gray-50 transition"
          >
            {step === 'result' ? 'Fechar' : 'Cancelar'}
          </button>
          {step === 'form' && (
            <button
              onClick={handleEnviar}
              disabled={
                modoEnvio === 'synapx' ? !canSendSynapx
                  : modoEnvio === 'livre' ? !canSendLivre
                    : !canSendApi
              }
              className="px-6 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {modoEnvio === 'synapx'
                ? `Enviar via Synapx (${synapxComNumeroCount})`
                : modoEnvio === 'api'
                  ? `Enviar via WhatsApp API (${synapxComNumeroCount})`
                  : `Enviar Mensagem (${synapxComNumeroCount})`
              }
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
