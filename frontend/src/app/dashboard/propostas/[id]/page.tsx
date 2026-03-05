'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter, useParams } from 'next/navigation';
import { propostasAPI, agenciadosAPI, whatsappAPI } from '@/lib/api';
import Link from 'next/link';
import WhatsAppModal from '@/components/WhatsAppModal';
import SettingsDrawer from '@/components/SettingsDrawer';

// ─── Types ───────────────────────────────────────────────────────────────────

interface AgenciadoDia {
  id: number;
  user_info: number;
  user_info_nome: string;
  user_info_foto: string | null;
  user_info_telemovel?: string;
  user_info_whatsapp?: string;
  estado: string;
  cachet_agenciado: string | null;
  cachet_em_tipo_1: string | null;
  cachet_em_tipo_2: string | null;
  num_horas_extra: string | null;
  valor_horas_extra: string | null;
  is_backup: boolean;
  foi_filmagem: boolean;
}

interface CrowdDia {
  id: number;
  user_info: number;
  user_info_nome: string;
  cachet_crowd: string | null;
  cachet_em: string | null;
  num_horas_extra: string | null;
  valor_horas_extra: string | null;
}

interface AgenciadoResult {
  id: number;
  email: string;
  nome_artistico?: string;
  nome_completo?: string;
  data_nascimento?: string;
  nif?: string;
  numero_identificacao?: string;
  composite?: string;
}

interface DiaFilmagem {
  id: number;
  numero_dia: number;
  data_filmagem: string | null;
  data_retorno: string | null;
  cachet_agenciado: string | null;
  cachet_em: string | null;
  cachet_crowd: string | null;
  cachet_crowd_em: string | null;
  tipo: string;
  cachet_nota: string;
  num_horas_extra: string | null;
  num_horas_extra_crowd: string | null;
  valor_hora_extra: string;
  valor_hora_extra_em: string;
  valor_hora_extra_crowd: string;
  valor_hora_extra_crowd_em: string;
  data_check: string;
  data_check_crowd: string;
  agenciados_pre_selecao: string;
  agenciados_escolhidos: string;
  agenciados_foi: string;
  agenciados_sos: string;
  backups: string;
  crowds_lista: string;
  sos_nao_agenciados: string;
  totais: Record<string, string>;
  crowds: CrowdDia[];
  agenciados: AgenciadoDia[];
}

interface PropostaDetail {
  id: number;
  nome: string;
  produtora: string;
  descricao: string;
  estado: string;
  tenant_nome: string;
  data_criacao: string;
  data_atualizacao: string;
  data_criacao_original: string | null;
  data_modificacao_original: string | null;
  // Financial
  valor_total_pago_c_iva: string;
  total_valor_iva_todas_faturas: string;
  total_valor_recebido_todas_faturas: string;
  lucro_total_em: string;
  total_lucro_em: string;
  finance_valor_agenciados_pago: string;
  // Payment
  data_pagamento: string;
  data_ultimo_pagamento: string;
  ultimo_valor_pago: string;
  agenciado_pago: string;
  agenciados_todos_pagos: string;
  todos_user_infos_pagaram: string;
  comprovativo_pagamento: string;
  // Invoices
  nome_factura_1: string; data_emissao_factura_1: string; valor_s_iva_factura_1: string; valor_iva_factura_1: string; valor_total_factura_1: string;
  nome_factura_2: string; data_emissao_factura_2: string; valor_s_iva_factura_2: string; valor_iva_factura_2: string; valor_total_factura_2: string;
  nome_factura_3: string; data_emissao_factura_3: string; valor_s_iva_factura_3: string; valor_iva_factura_3: string; valor_total_factura_3: string;
  nome_factura_4: string; data_emissao_factura_4: string; valor_s_iva_factura_4: string; valor_iva_factura_4: string; valor_total_factura_4: string;
  data_pagamento_faturas: string;
  // Extras
  email_enviado: string;
  pdf_fecho: string;
  pdf_fecho_pro: string;
  observacoes_financeiro: string;
  facturas_notas: string;
  participantes_adicionados: string;
  // Crowds externos
  crowd1_data: string; crowd1_quem_foi: string; crowd1_valor: string;
  crowd2_data: string; crowd2_quem_foi: string; crowd2_valor: string;
  crowd3_data: string; crowd3_quem_foi: string; crowd3_valor: string;
  // Google Drive
  drive_pasta_id: string;
  drive_pasta_url: string;
  drive_estado: string;
  // Totais JSON
  totais: Record<string, string>;
  // Related
  dias_filmagem: DiaFilmagem[];
  notas: { id: number; texto: string; data_criacao: string; criado_por_nome: string }[];
  emails_enviados: { id: number; destinatarios: string; assunto: string; corpo: string; data_envio: string; enviado_por_nome: string }[];
}

// ─── Constants ───────────────────────────────────────────────────────────────

const ESTADO_BADGES: Record<string, string> = {
  aguardar_inf: 'bg-gray-100 text-gray-700',
  aguardar_selecao: 'bg-blue-100 text-blue-800',
  em_producao: 'bg-yellow-100 text-yellow-800',
  faturado: 'bg-purple-100 text-purple-800',
  fecho_enviado: 'bg-indigo-100 text-indigo-800',
  filmagem_concluida: 'bg-teal-100 text-teal-800',
  pago_concluido: 'bg-green-100 text-green-800',
  sem_selecionados: 'bg-orange-100 text-orange-800',
  orcamento: 'bg-gray-100 text-gray-800',
  pre_selecao: 'bg-blue-100 text-blue-800',
  selecao: 'bg-yellow-100 text-yellow-800',
  confirmado: 'bg-green-100 text-green-800',
  concluido: 'bg-teal-100 text-teal-800',
  cancelado: 'bg-red-100 text-red-800',
};

const ESTADO_LABELS: Record<string, string> = {
  aguardar_inf: 'Aguardar INF Filmagem',
  aguardar_selecao: 'Aguardar Seleção',
  em_producao: 'Em Produção',
  faturado: 'Faturado',
  fecho_enviado: 'Fecho Enviado',
  filmagem_concluida: 'Filmagem Concluída',
  pago_concluido: 'Pago / Concluído',
  sem_selecionados: 'Sem Selecionados',
  orcamento: 'Orçamento', pre_selecao: 'Pré-Seleção', selecao: 'Seleção',
  confirmado: 'Confirmado', concluido: 'Concluído', cancelado: 'Cancelado',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fmtDate = (v: string | null | undefined) => {
  if (!v) return null;
  try { return new Date(v + (v.includes('T') ? '' : 'T00:00:00')).toLocaleDateString('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' }); }
  catch { return v; }
};
const fmtEur = (v: string | null | undefined) => {
  if (!v || v === '0') return null;
  const n = parseFloat(v);
  return isNaN(n) ? v : `${n.toLocaleString('pt-PT')} €`;
};
const hasVal = (v: string | null | undefined) => !!v && v !== '0' && v.trim() !== '';
const emailList = (s: string) => s.split(',').map(e => e.trim()).filter(Boolean);

function StatCard({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 text-center">
      <p className={`text-2xl font-bold ${accent ? 'text-brand-600' : 'text-gray-800'}`}>{value}</p>
      <p className="text-xs text-gray-500 uppercase font-medium mt-1">{label}</p>
    </div>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-0.5">{label}</p>
      <p className="text-sm text-gray-800">{value}</p>
    </div>
  );
}

function Section({ title, children, defaultOpen = true, onToggle }: { title: string; children: React.ReactNode; defaultOpen?: boolean; onToggle?: (isOpen: boolean) => void }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-white rounded-xl shadow overflow-hidden">
      <button
        onClick={() => {
          const next = !open;
          setOpen(next);
          onToggle?.(next);
        }}
        className="w-full flex items-center justify-between px-6 py-4 border-b border-gray-100 hover:bg-gray-50 transition"
      >
        <h2 className="text-base font-bold text-gray-800">{title}</h2>
        <span className="text-gray-400 text-sm">{open ? '▲' : '▼'}</span>
      </button>
      {open && <div className="p-6">{children}</div>}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function PropostaDetailPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [proposta, setProposta] = useState<PropostaDetail | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState('');
  const [emailToName, setEmailToName] = useState<Map<string, string>>(new Map());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [whatsappHistorico, setWhatsappHistorico] = useState<{
    id: number;
    agenciado_nome: string;
    numero_destino: string;
    estado: string;
    enviada_em: string;
    modo_envio: string;
    texto_enviado: string;
  }[]>([]);
  const [whatsappHistoricoOpen, setWhatsappHistoricoOpen] = useState(false);
  const [whatsappHistoricoLoaded, setWhatsappHistoricoLoaded] = useState(false);
  const [generatingContactosPdf, setGeneratingContactosPdf] = useState(false);

  useEffect(() => { if (!loading && !user) router.push('/login'); }, [user, loading, router]);
  useEffect(() => { if (user && id) load(); }, [user, id]);

  const resolveParticipantNames = useCallback(async (emails: string[]) => {
    const unique = [...new Set(emails)].filter(Boolean).slice(0, 100);
    if (unique.length === 0) return;
    const updates = new Map<string, string>();
    const BATCH = 5;
    for (let i = 0; i < unique.length; i += BATCH) {
      const batch = unique.slice(i, i + BATCH);
      await Promise.all(batch.map(async (email) => {
        try {
          const data = await agenciadosAPI.getAll({ search: email, page: 1 });
          const results: AgenciadoResult[] = data.results ?? data;
          const ag = results.find((a: AgenciadoResult) => a.email === email);
          if (ag) updates.set(email, ag.nome_artistico || ag.nome_completo || email);
        } catch {}
      }));
    }
    if (updates.size > 0) {
      setEmailToName(prev => {
        const next = new Map(prev);
        updates.forEach((name, email) => next.set(email, name));
        return next;
      });
    }
  }, []);

  const load = async () => {
    try {
      const data = await propostasAPI.getById(id);
      setProposta(data);
      // Resolve names for all participant email lists
      const allEmails = (data.dias_filmagem ?? []).flatMap((d: DiaFilmagem) => [
        ...(d.agenciados_pre_selecao ?? '').split(','),
        ...(d.agenciados_escolhidos ?? '').split(','),
        ...(d.agenciados_foi ?? '').split(','),
        ...(d.agenciados_sos ?? '').split(','),
        ...(d.backups ?? '').split(','),
        ...(d.crowds_lista ?? '').split(','),
      ].map((e: string) => e.trim()).filter(Boolean));
      if (allEmails.length > 0) resolveParticipantNames(allEmails);
    } catch {
      setError('Erro ao carregar proposta.');
    } finally {
      setLoadingData(false);
    }
  };

  const loadWhatsappHistorico = async () => {
    try {
      const data = await whatsappAPI.getMensagens({ proposta_id: Number(id) });
      setWhatsappHistorico(data);
      setWhatsappHistoricoLoaded(true);
    } catch { /* ignore */ }
  };

  const handleGerarContactos = async () => {
    if (!proposta) return;
    setGeneratingContactosPdf(true);
    try {
      const jspdfModule = await import('jspdf');
      const jsPDF = jspdfModule.default;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 15;
      const contentWidth = pageWidth - 2 * margin;
      const rowH = 8;

      // Logo
      let logoBottom = 15;
      try {
        const resp = await fetch('/logo.jpg');
        const blob = await resp.blob();
        const logoData: string = await new Promise(resolve => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
        doc.addImage(logoData, 'JPEG', margin, 12, 38, 15);
        logoBottom = 30;
      } catch {}

      // Title
      doc.setFontSize(15);
      doc.setFont('helvetica', 'bold');
      doc.text(proposta.nome, pageWidth / 2, logoBottom + 4, { align: 'center' });

      let y = logoBottom + 12;

      for (const dia of proposta.dias_filmagem) {
        // Collect escolhidos for this dia
        let escolhidos: { nome: string; telemovel: string }[] = [];

        // Modern: use dia.agenciados with estado === 'escolhido'
        const modernEscolhidos = dia.agenciados.filter(a => a.estado === 'escolhido');
        if (modernEscolhidos.length > 0) {
          escolhidos = modernEscolhidos.map(a => ({
            nome: a.user_info_nome,
            telemovel: a.user_info_telemovel || 'Sem contacto',
          }));
        } else if (hasVal(dia.agenciados_escolhidos)) {
          // Legacy fallback: parse emails
          const emails = emailList(dia.agenciados_escolhidos);
          const resolved = await Promise.all(emails.map(async (email) => {
            try {
              const data = await agenciadosAPI.getAll({ search: email });
              const results: AgenciadoResult[] = data.results ?? data;
              const match = results.find((a: AgenciadoResult) => a.email === email);
              if (!match) return null;
              const detail = await agenciadosAPI.getById(match.id);
              return {
                nome: detail.nome_artistico || detail.nome_completo || email,
                telemovel: (detail as Record<string, string>).telemovel || 'Sem contacto',
              };
            } catch { return null; }
          }));
          escolhidos = resolved.filter((a): a is { nome: string; telemovel: string } => a !== null);
        }

        if (escolhidos.length === 0) continue;

        const dateStr = dia.data_filmagem
          ? new Date(dia.data_filmagem + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
          : 'Sem data';

        // Check if we need a new page for the section header + header row + at least 1 data row
        if (y + 6 + rowH * 2 > pageHeight - margin) {
          doc.addPage();
          y = margin;
        }

        // Section title
        y += 6;
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text(`Contactos agenciados dia ${dateStr}`, margin, y);
        y += 4;

        // Table columns: Nome (~100mm), Contacto (~60mm)
        const colWidths = [100, contentWidth - 100];
        const colX = [margin, margin + colWidths[0]];
        const headers = ['Nome', 'Contacto'];

        // Header row
        doc.setFillColor(220, 220, 220);
        doc.rect(margin, y, contentWidth, rowH, 'F');
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        headers.forEach((h, i) => doc.text(h, colX[i] + 2, y + 5.5));
        y += rowH;

        // Data rows
        doc.setFont('helvetica', 'normal');
        escolhidos.forEach((ag, idx) => {
          if (y + rowH > pageHeight - margin) {
            doc.addPage();
            y = margin;
          }
          if (idx % 2 === 1) {
            doc.setFillColor(248, 248, 248);
            doc.rect(margin, y, contentWidth, rowH, 'F');
          }
          const vals = [ag.nome, ag.telemovel];
          vals.forEach((v, i) => {
            const text = doc.splitTextToSize(String(v), colWidths[i] - 4)[0] ?? '';
            doc.text(text, colX[i] + 2, y + 5.5);
          });
          y += rowH;
        });
      }

      doc.save(`${proposta.nome} - Contactos.pdf`);
    } catch (err) {
      console.error('Erro ao gerar PDF Contactos:', err);
    } finally {
      setGeneratingContactosPdf(false);
    }
  };

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center">A carregar...</div>;
  if (loadingData) return <div className="min-h-screen flex items-center justify-center">A carregar proposta...</div>;
  if (error || !proposta) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error || 'Proposta não encontrada.'}</p>
          <Link href="/dashboard/propostas" className="text-brand-600 hover:underline">Voltar</Link>
        </div>
      </div>
    );
  }

  const faturas = [1, 2, 3, 4].map(n => ({
    n,
    nome: proposta[`nome_factura_${n}` as keyof PropostaDetail] as string,
    data: proposta[`data_emissao_factura_${n}` as keyof PropostaDetail] as string,
    s_iva: proposta[`valor_s_iva_factura_${n}` as keyof PropostaDetail] as string,
    iva: proposta[`valor_iva_factura_${n}` as keyof PropostaDetail] as string,
    total: proposta[`valor_total_factura_${n}` as keyof PropostaDetail] as string,
  })).filter(f => hasVal(f.nome) || hasVal(f.total));

  const crowdsExt = [
    { data: proposta.crowd1_data, quem: proposta.crowd1_quem_foi, valor: proposta.crowd1_valor },
    { data: proposta.crowd2_data, quem: proposta.crowd2_quem_foi, valor: proposta.crowd2_valor },
    { data: proposta.crowd3_data, quem: proposta.crowd3_quem_foi, valor: proposta.crowd3_valor },
  ].filter(c => hasVal(c.quem) || hasVal(c.valor));

  const totalAgenciados = new Set(proposta.dias_filmagem.flatMap(d => d.agenciados.map(a => a.user_info))).size;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-2 text-sm">
              <Link href="/dashboard"><img src="/logo.jpg" alt="Logo" className="h-10 object-contain" /></Link>
              <span className="text-white/40">/</span>
              <Link href="/dashboard/propostas" className="text-white/70 hover:text-white">Propostas</Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium truncate max-w-xs">{proposta.nome}</span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/dashboard/propostas/${proposta.id}/respostas`}
                className="bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition text-sm font-medium"
              >
                Respostas WhatsApp
              </Link>
              <Link
                href={`/dashboard/propostas/${proposta.id}/editar`}
                className="bg-white text-brand-600 px-4 py-2 rounded-lg hover:bg-white/90 transition text-sm font-medium"
              >
                Editar
              </Link>
              <button
                onClick={() => setSettingsOpen(true)}
                className="text-white/80 hover:text-white transition p-2"
                title="Definicoes"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <SettingsDrawer isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{proposta.nome}</h1>
              {proposta.produtora && <p className="text-gray-500 mt-0.5">{proposta.produtora}</p>}
              <div className="flex flex-wrap gap-2 mt-3">
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${ESTADO_BADGES[proposta.estado] ?? 'bg-gray-100 text-gray-700'}`}>
                  {ESTADO_LABELS[proposta.estado] ?? proposta.estado}
                </span>
                {proposta.email_enviado === 'yes' && (
                  <span className="px-3 py-1 rounded-full text-sm font-medium bg-green-50 text-green-700">✓ Email enviado</span>
                )}
                {proposta.participantes_adicionados === 'yes' && (
                  <span className="px-3 py-1 rounded-full text-sm font-medium bg-blue-50 text-blue-700">✓ Participantes adicionados</span>
                )}
              </div>
              {proposta.descricao && <p className="mt-3 text-sm text-gray-600 whitespace-pre-wrap">{proposta.descricao}</p>}
            </div>
            <div className="text-sm text-gray-500 space-y-1 text-right">
              {proposta.data_criacao_original && <p>{fmtDate(proposta.data_criacao_original)}</p>}
              <p className="text-xs">Atualizado: {fmtDate(proposta.data_atualizacao)}</p>
              {proposta.tenant_nome && <p className="font-medium text-gray-700">{proposta.tenant_nome}</p>}
              <button
                onClick={handleGerarContactos}
                disabled={generatingContactosPdf}
                className="mt-2 px-3 py-1 text-xs bg-brand-600 text-white rounded hover:bg-brand-700 disabled:opacity-50"
              >
                {generatingContactosPdf ? 'A gerar...' : 'Contactos'}
              </button>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-gray-100">
            <StatCard label="Dias de filmagem" value={String(proposta.dias_filmagem.length)} accent />
            <StatCard label="Agenciados" value={String(totalAgenciados)} accent />
            {hasVal(proposta.valor_total_pago_c_iva) && (
              <StatCard label="Total Pago c/ IVA" value={fmtEur(proposta.valor_total_pago_c_iva)!} accent />
            )}
            {(hasVal(proposta.lucro_total_em) || hasVal(proposta.total_lucro_em)) && (
              <StatCard label="Lucro EM" value={fmtEur(proposta.lucro_total_em || proposta.total_lucro_em)!} />
            )}
          </div>
        </div>

        {/* ── Dias de Filmagem ───────────────────────────────────────────── */}
        <Section title={`Dias de Filmagem (${proposta.dias_filmagem.length})`}>
          {proposta.dias_filmagem.length === 0 ? (
            <p className="text-gray-400 text-sm italic">Nenhum dia de filmagem registado.</p>
          ) : (
            <div className="space-y-4">
              {proposta.dias_filmagem.map(dia => (
                <DiaCard key={dia.id} dia={dia} emailToName={emailToName} propostaNome={proposta.nome} propostaId={proposta.id} produtora={proposta.produtora} descricao={proposta.descricao || ''} />
              ))}
            </div>
          )}
        </Section>

        {/* ── Financeiro ─────────────────────────────────────────────────── */}
        {(hasVal(proposta.valor_total_pago_c_iva) || faturas.length > 0 || hasVal(proposta.agenciado_pago) || hasVal(proposta.observacoes_financeiro)) && (
          <Section title="Financeiro">
            <div className="space-y-6">
              {/* Totais gerais */}
              {Object.keys(proposta.totais).length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">Totais Gerais</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {hasVal(proposta.totais.total_geral_selecionado) && (
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500 mb-1">Selecionado</p>
                        <p className="font-semibold text-gray-800">{fmtEur(proposta.totais.total_geral_selecionado)}</p>
                      </div>
                    )}
                    {hasVal(proposta.totais.total_geral_faturado) && (
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500 mb-1">Faturado</p>
                        <p className="font-semibold text-gray-800">{fmtEur(proposta.totais.total_geral_faturado)}</p>
                      </div>
                    )}
                    {hasVal(proposta.totais.total_geral_EM_selecionado) && (
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500 mb-1">EM Selecionado</p>
                        <p className="font-semibold text-gray-800">{fmtEur(proposta.totais.total_geral_EM_selecionado)}</p>
                      </div>
                    )}
                    {hasVal(proposta.valor_total_pago_c_iva) && (
                      <div className="bg-green-50 rounded-lg p-3">
                        <p className="text-xs text-green-600 mb-1">Pago c/ IVA</p>
                        <p className="font-semibold text-green-800">{fmtEur(proposta.valor_total_pago_c_iva)}</p>
                      </div>
                    )}
                    {hasVal(proposta.total_valor_iva_todas_faturas) && (
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500 mb-1">IVA Total</p>
                        <p className="font-semibold text-gray-800">{fmtEur(proposta.total_valor_iva_todas_faturas)}</p>
                      </div>
                    )}
                    {hasVal(proposta.lucro_total_em || proposta.total_lucro_em) && (
                      <div className="bg-brand-50 rounded-lg p-3">
                        <p className="text-xs text-brand-600 mb-1">Lucro EM</p>
                        <p className="font-semibold text-brand-800">{fmtEur(proposta.lucro_total_em || proposta.total_lucro_em)}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Pagamento agenciados */}
              {(hasVal(proposta.agenciado_pago) || hasVal(proposta.data_pagamento) || hasVal(proposta.finance_valor_agenciados_pago)) && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">Pagamento Agenciados</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                    {hasVal(proposta.agenciado_pago) && <Field label="Agenciado pago?" value={proposta.agenciado_pago} />}
                    {hasVal(proposta.agenciados_todos_pagos) && <Field label="Todos pagos?" value={proposta.agenciados_todos_pagos} />}
                    {hasVal(proposta.data_pagamento) && <Field label="Data pagamento" value={proposta.data_pagamento} />}
                    {hasVal(proposta.data_ultimo_pagamento) && <Field label="Último pagamento" value={proposta.data_ultimo_pagamento} />}
                    {hasVal(proposta.ultimo_valor_pago) && <Field label="Último valor pago" value={`${proposta.ultimo_valor_pago} €`} />}
                    {hasVal(proposta.finance_valor_agenciados_pago) && <Field label="Total pago agenc." value={`${proposta.finance_valor_agenciados_pago} €`} />}
                  </div>
                </div>
              )}

              {/* Faturas */}
              {faturas.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">Faturas</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {faturas.map(f => (
                      <div key={f.n} className="border border-gray-200 rounded-lg p-4 text-sm space-y-2">
                        <div className="flex justify-between items-start">
                          <span className="font-semibold text-gray-800 font-mono">{f.nome || `Fatura ${f.n}`}</span>
                          {hasVal(f.total) && <span className="font-bold text-gray-900">{fmtEur(f.total)}</span>}
                        </div>
                        {hasVal(f.data) && <p className="text-gray-500 text-xs">{f.data}</p>}
                        <div className="flex gap-4 text-gray-600 text-xs">
                          {hasVal(f.s_iva) && <span>S/ IVA: {fmtEur(f.s_iva)}</span>}
                          {hasVal(f.iva) && <span>IVA: {fmtEur(f.iva)}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                  {hasVal(proposta.data_pagamento_faturas) && (
                    <p className="mt-2 text-xs text-gray-500">Data pagamento faturas: {proposta.data_pagamento_faturas}</p>
                  )}
                </div>
              )}

              {/* Crowds externos */}
              {crowdsExt.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">Pagamentos Crowds Externos</h3>
                  <div className="space-y-2">
                    {crowdsExt.map((c, i) => (
                      <div key={i} className="flex flex-wrap gap-4 text-sm text-gray-700 bg-gray-50 rounded-lg px-4 py-2">
                        {hasVal(c.quem) && <span className="font-medium">{c.quem}</span>}
                        {hasVal(c.valor) && <span>{fmtEur(c.valor)}</span>}
                        {hasVal(c.data) && <span className="text-gray-400">{c.data}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notas financeiras */}
              {(hasVal(proposta.observacoes_financeiro) || hasVal(proposta.facturas_notas)) && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">Observações</h3>
                  {hasVal(proposta.observacoes_financeiro) && (
                    <p className="text-sm text-gray-700 whitespace-pre-wrap bg-yellow-50 rounded-lg p-3 mb-2">{proposta.observacoes_financeiro}</p>
                  )}
                  {hasVal(proposta.facturas_notas) && (
                    <p className="text-sm text-gray-700 whitespace-pre-wrap bg-gray-50 rounded-lg p-3">{proposta.facturas_notas}</p>
                  )}
                </div>
              )}

              {/* PDFs */}
              {(hasVal(proposta.pdf_fecho) || hasVal(proposta.pdf_fecho_pro)) && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">Documentos</h3>
                  <div className="flex flex-wrap gap-3">
                    {hasVal(proposta.pdf_fecho) && (
                      <a href={proposta.pdf_fecho} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-50 text-red-700 rounded-lg text-sm hover:bg-red-100 transition">
                        📄 PDF Fecho
                      </a>
                    )}
                    {hasVal(proposta.pdf_fecho_pro) && (
                      <a href={proposta.pdf_fecho_pro} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-50 text-red-700 rounded-lg text-sm hover:bg-red-100 transition">
                        📄 PDF Fecho PRO
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Section>
        )}

        {/* ── Notas ──────────────────────────────────────────────────────── */}
        {proposta.notas.length > 0 && (
          <Section title={`Notas (${proposta.notas.length})`} defaultOpen={false}>
            <div className="space-y-3">
              {proposta.notas.map(nota => (
                <div key={nota.id} className="bg-gray-50 rounded-lg p-4">
                  <p className="text-gray-800 whitespace-pre-wrap text-sm">{nota.texto}</p>
                  <p className="text-xs text-gray-400 mt-2">{nota.criado_por_nome} · {new Date(nota.data_criacao).toLocaleString('pt-PT')}</p>
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* ── Emails Enviados ─────────────────────────────────────────────── */}
        {proposta.emails_enviados.length > 0 && (
          <Section title={`Emails Enviados (${proposta.emails_enviados.length})`} defaultOpen={false}>
            <div className="space-y-3">
              {proposta.emails_enviados.map(email => (
                <div key={email.id} className="border border-gray-100 rounded-lg p-4">
                  <div className="flex flex-wrap justify-between gap-2 mb-2">
                    <p className="font-medium text-gray-800 text-sm">{email.assunto}</p>
                    <p className="text-xs text-gray-400">{email.enviado_por_nome} · {new Date(email.data_envio).toLocaleString('pt-PT')}</p>
                  </div>
                  <p className="text-xs text-gray-500 mb-2"><span className="font-medium">Para:</span> {email.destinatarios}</p>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{email.corpo}</p>
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* ── Historico WhatsApp ──────────────────────────────────────────── */}
        <Section title={`Historico WhatsApp${whatsappHistoricoLoaded ? ` (${whatsappHistorico.length})` : ''}`} defaultOpen={false} onToggle={(isOpen) => {
          if (isOpen && !whatsappHistoricoLoaded) loadWhatsappHistorico();
        }}>
          {!whatsappHistoricoLoaded ? (
            <p className="text-sm text-gray-400 text-center py-4">A carregar...</p>
          ) : whatsappHistorico.length === 0 ? (
            <p className="text-sm text-gray-400 italic">Nenhuma mensagem WhatsApp enviada nesta proposta.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Data/Hora</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Agenciado</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Modo</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Estado</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Texto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {whatsappHistorico.map(msg => (
                    <tr key={msg.id} className="hover:bg-gray-50">
                      <td className="px-3 py-2 text-gray-600 whitespace-nowrap text-xs">
                        {new Date(msg.enviada_em).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-3 py-2 text-gray-800 text-sm">{msg.agenciado_nome}</td>
                      <td className="px-3 py-2">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                          msg.modo_envio === 'api' ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-600'
                        }`}>
                          {msg.modo_envio === 'api' ? 'API' : 'Livre'}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                          msg.estado === 'lida' ? 'bg-green-50 text-green-700'
                          : msg.estado === 'entregue' ? 'bg-blue-50 text-blue-700'
                          : msg.estado === 'erro' ? 'bg-red-50 text-red-700'
                          : 'bg-gray-100 text-gray-600'
                        }`}>
                          {msg.estado === 'enviada' ? 'Enviada' : msg.estado === 'entregue' ? 'Entregue' : msg.estado === 'lida' ? 'Lida' : msg.estado === 'erro' ? 'Erro' : msg.estado}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-gray-500 text-xs max-w-[200px] truncate" title={msg.texto_enviado}>
                        {msg.texto_enviado ? (msg.texto_enviado.length > 50 ? msg.texto_enviado.slice(0, 50) + '...' : msg.texto_enviado) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

      </div>
    </div>
  );
}

// ─── DiaCard ─────────────────────────────────────────────────────────────────

function DiaCard({ dia, emailToName, propostaNome, propostaId, produtora, descricao }: { dia: DiaFilmagem; emailToName: Map<string, string>; propostaNome: string; propostaId: number; produtora: string; descricao: string }) {
  const [open, setOpen] = useState(true);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [downloadingComposites, setDownloadingComposites] = useState(false);
  const [whatsappModalOpen, setWhatsappModalOpen] = useState(false);
  const hasParticipantLists = hasVal(dia.agenciados_pre_selecao) || hasVal(dia.agenciados_escolhidos) || hasVal(dia.agenciados_foi) || hasVal(dia.backups) || hasVal(dia.crowds_lista) || hasVal(dia.agenciados_sos) || hasVal(dia.sos_nao_agenciados);

  const handleGerarSeguro = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setGeneratingPdf(true);
    try {
      let details: AgenciadoResult[];
      if (dia.agenciados.length > 0) {
        details = await Promise.all(dia.agenciados.map(ag => agenciadosAPI.getById(ag.user_info)));
      } else {
        // Fallback: resolver emails dos campos de texto legados
        const legacyField = dia.agenciados_foi || dia.agenciados_escolhidos || dia.agenciados_pre_selecao || '';
        const emails = emailList(legacyField);
        if (emails.length === 0) { setGeneratingPdf(false); return; }
        // Primeiro encontrar IDs via listagem, depois buscar detalhe completo (com nif, data_nascimento, etc.)
        const resolved = await Promise.all(emails.map(async (email) => {
          try {
            const data = await agenciadosAPI.getAll({ search: email });
            const results: AgenciadoResult[] = data.results ?? data;
            const match = results.find((a: AgenciadoResult) => a.email === email);
            if (!match) return null;
            return await agenciadosAPI.getById(match.id);
          } catch { return null; }
        }));
        details = resolved.filter((a): a is AgenciadoResult => a !== null);
        if (details.length === 0) { setGeneratingPdf(false); return; }
      }

      const dateStr = dia.data_filmagem
        ? new Date(dia.data_filmagem + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
        : 'Sem data';
      const dateForFilename = dateStr.replace(/\//g, '-');

      const jspdfModule = await import('jspdf');
      const jsPDF = jspdfModule.default;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      const pageWidth = 210;
      const margin = 15;
      const contentWidth = pageWidth - 2 * margin;

      // Logo
      let logoBottom = 15;
      try {
        const resp = await fetch('/logo.jpg');
        const blob = await resp.blob();
        const logoData: string = await new Promise(resolve => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
        doc.addImage(logoData, 'JPEG', margin, 12, 38, 15);
        logoBottom = 30;
      } catch {}

      // Title
      doc.setFontSize(15);
      doc.setFont('helvetica', 'bold');
      doc.text(propostaNome, pageWidth / 2, logoBottom + 4, { align: 'center' });

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`Data de Filmagem: ${dateStr}`, pageWidth / 2, logoBottom + 11, { align: 'center' });

      doc.setLineWidth(0.4);
      const sepY = logoBottom + 15;
      doc.line(margin, sepY, pageWidth - margin, sepY);

      // Table setup
      const colWidths = [63, 28, 35, contentWidth - 63 - 28 - 35];
      const colX: number[] = [margin];
      for (let i = 0; i < colWidths.length - 1; i++) colX.push(colX[i] + colWidths[i]);
      const rowH = 8;
      const headers = ['Nome Artístico', 'NIF', 'Data de Nascimento', 'Nº Doc. Identificação'];
      let y = sepY + 4;

      // Header row
      doc.setFillColor(220, 220, 220);
      doc.rect(margin, y, contentWidth, rowH, 'F');
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      headers.forEach((h, i) => doc.text(h, colX[i] + 2, y + 5.5));
      y += rowH;

      // Data rows
      doc.setFont('helvetica', 'normal');
      details.forEach((ag: AgenciadoResult, idx: number) => {
        if (idx % 2 === 1) {
          doc.setFillColor(248, 248, 248);
          doc.rect(margin, y, contentWidth, rowH, 'F');
        }
        const dataNasc = ag.data_nascimento
          ? new Date(ag.data_nascimento + 'T00:00:00').toLocaleDateString('pt-PT')
          : '';
        const vals = [
          ag.nome_artistico || ag.nome_completo || '',
          ag.nif || '',
          dataNasc,
          ag.numero_identificacao || '',
        ];
        vals.forEach((v, i) => {
          const text = doc.splitTextToSize(String(v), colWidths[i] - 4)[0] ?? '';
          doc.text(text, colX[i] + 2, y + 5.5);
        });
        y += rowH;
      });

      // Table border + grid lines
      const tableTop = sepY + 4;
      const tableHeight = rowH * (1 + details.length);
      doc.setLineWidth(0.3);
      doc.rect(margin, tableTop, contentWidth, tableHeight, 'S');
      colX.slice(1).forEach(x => doc.line(x, tableTop, x, tableTop + tableHeight));
      for (let i = 1; i <= details.length; i++) {
        doc.line(margin, tableTop + i * rowH, pageWidth - margin, tableTop + i * rowH);
      }

      doc.save(`${propostaNome}_${dateForFilename} - Seguro.pdf`);
    } catch (err) {
      console.error('Erro ao gerar PDF Seguro:', err);
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleDownloadComposites = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hasVal(dia.agenciados_pre_selecao)) return;
    setDownloadingComposites(true);
    try {
      const emails = emailList(dia.agenciados_pre_selecao);

      const agenciadosData = await Promise.all(emails.map(async (email) => {
        try {
          const data = await agenciadosAPI.getAll({ search: email, page: 1 });
          const results: AgenciadoResult[] = data.results ?? data;
          return results.find((a: AgenciadoResult) => a.email === email) ?? null;
        } catch { return null; }
      }));

      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();

      const dateStr = dia.data_filmagem
        ? new Date(dia.data_filmagem + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')
        : 'Sem-data';
      const folderName = `${propostaNome} - ${dateStr}`;
      const folder = zip.folder(folderName)!;

      await Promise.all(agenciadosData.map(async (ag: AgenciadoResult | null) => {
        if (!ag?.composite) return;
        const nome = (ag.nome_artistico || ag.nome_completo || `agenciado_${ag.id}`).replace(/[/\\:*?"<>|]/g, '_');
        const urlPath = ag.composite.split('?')[0];
        const ext = urlPath.split('.').pop()?.toLowerCase() || 'jpg';
        try {
          const resp = await fetch(ag.composite);
          const blob = await resp.blob();
          folder.file(`${nome}.${ext}`, blob);
        } catch {}
      }));

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${folderName}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Erro ao gerar ZIP composites:', err);
    } finally {
      setDownloadingComposites(false);
    }
  };

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <div
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between bg-gray-50 px-5 py-3 border-b border-gray-200 hover:bg-gray-100 transition text-left cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <span className="bg-brand-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">Dia {dia.numero_dia}</span>
          <span className="text-gray-700 font-medium text-sm">
            {dia.data_filmagem ? fmtDate(dia.data_filmagem) : <span className="text-gray-400 italic">Sem data</span>}
          </span>
          {hasVal(dia.tipo) && <span className="text-xs text-gray-400 bg-white border border-gray-200 px-2 py-0.5 rounded">{dia.tipo}</span>}
        </div>
        <div className="flex items-center gap-3 text-xs text-gray-400">
          {dia.agenciados.length > 0 && <span>{dia.agenciados.length} agenciado{dia.agenciados.length !== 1 ? 's' : ''}</span>}
          {(dia.crowds.length > 0 || hasVal(dia.crowds_lista)) && (
            <span className="text-purple-500">
              {Math.max(dia.crowds.length, emailList(dia.crowds_lista).length)} crowd{Math.max(dia.crowds.length, emailList(dia.crowds_lista).length) !== 1 ? 's' : ''}
            </span>
          )}
          {hasVal(dia.backups) && (
            <span className="text-yellow-500">
              {emailList(dia.backups).length} backup{emailList(dia.backups).length !== 1 ? 's' : ''}
            </span>
          )}
          {(dia.agenciados.length > 0 || hasVal(dia.agenciados_foi) || hasVal(dia.agenciados_escolhidos) || hasVal(dia.agenciados_pre_selecao)) && (
            <button
              onClick={handleGerarSeguro}
              disabled={generatingPdf}
              className="flex items-center gap-1 px-2.5 py-1 bg-blue-600 text-white rounded-md text-xs font-medium hover:bg-blue-700 transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {generatingPdf ? 'A gerar...' : 'Seguro'}
            </button>
          )}
          {hasVal(dia.agenciados_pre_selecao) && (
            <button
              onClick={handleDownloadComposites}
              disabled={downloadingComposites}
              className="flex items-center gap-1 px-2.5 py-1 bg-emerald-600 text-white rounded-md text-xs font-medium hover:bg-emerald-700 transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {downloadingComposites ? 'A descarregar...' : 'Download Composite'}
            </button>
          )}
          {hasVal(dia.agenciados_pre_selecao) && (
            <button
              onClick={(e) => { e.stopPropagation(); setWhatsappModalOpen(true); }}
              className="flex items-center gap-1 px-2.5 py-1 bg-green-600 text-white rounded-md text-xs font-medium hover:bg-green-700 transition"
            >
              Enviar WhatsApp 📲
            </button>
          )}
          <span>{open ? '▲' : '▼'}</span>
        </div>
      </div>

      <WhatsAppModal
        isOpen={whatsappModalOpen}
        onClose={() => setWhatsappModalOpen(false)}
        propostaId={propostaId}
        propostaNome={propostaNome}
        produtora={produtora}
        descricao={descricao}
        diaFilmagemId={dia.id}
        numeroDia={dia.numero_dia}
        dataFilmagem={dia.data_filmagem}
        dataRetorno={dia.data_retorno}
        cachetAgenciado={dia.cachet_agenciado}
        emailsPreSelecao={dia.agenciados_pre_selecao}
        emailsEscolhidos={dia.agenciados_escolhidos || ''}
        agenciadosDia={dia.agenciados}
      />

      {open && (
        <div className="p-5 space-y-5">
          {/* Cachets */}
          {(hasVal(dia.cachet_agenciado) || hasVal(dia.cachet_em) || hasVal(dia.cachet_crowd) || hasVal(dia.cachet_crowd_em)) && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {hasVal(dia.cachet_agenciado) && (
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500">Cachet Agenciado</p>
                  <p className="font-semibold text-gray-800 mt-0.5">{fmtEur(dia.cachet_agenciado)}</p>
                </div>
              )}
              {hasVal(dia.cachet_em) && (
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500">Cachet EM</p>
                  <p className="font-semibold text-gray-800 mt-0.5">{fmtEur(dia.cachet_em)}</p>
                </div>
              )}
              {hasVal(dia.cachet_crowd) && (
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500">Cachet Crowd</p>
                  <p className="font-semibold text-gray-800 mt-0.5">{fmtEur(dia.cachet_crowd)}</p>
                </div>
              )}
              {hasVal(dia.cachet_crowd_em) && (
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500">Cachet Crowd EM</p>
                  <p className="font-semibold text-gray-800 mt-0.5">{fmtEur(dia.cachet_crowd_em)}</p>
                </div>
              )}
            </div>
          )}

          {/* Participant lists from JSON */}
          {hasParticipantLists && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {hasVal(dia.agenciados_pre_selecao) && (
                <ParticipantList label="Agenciados (pré-seleção)" emails={emailList(dia.agenciados_pre_selecao)} color="gray" emailToName={emailToName} />
              )}
              {hasVal(dia.agenciados_escolhidos) && (
                <ParticipantList label="Escolhidos pelo cliente" emails={emailList(dia.agenciados_escolhidos)} color="blue" emailToName={emailToName} />
              )}
              {hasVal(dia.agenciados_foi) && (
                <ParticipantList label="Foram à filmagem" emails={emailList(dia.agenciados_foi)} color="green" emailToName={emailToName} />
              )}
              {hasVal(dia.agenciados_sos) && (
                <ParticipantList label="SOS" emails={emailList(dia.agenciados_sos)} color="orange" emailToName={emailToName} />
              )}
              {hasVal(dia.backups) && (
                <ParticipantList label="Backups" emails={emailList(dia.backups)} color="yellow" emailToName={emailToName} />
              )}
              {hasVal(dia.crowds_lista) && (
                <ParticipantList label="Crowds" emails={emailList(dia.crowds_lista)} color="purple" emailToName={emailToName} />
              )}
              {hasVal(dia.sos_nao_agenciados) && (
                <ParticipantList label="SOS / Não agenciados" emails={emailList(dia.sos_nao_agenciados)} color="red" emailToName={emailToName} />
              )}
            </div>
          )}

          {/* Nested agenciados */}
          {dia.agenciados.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Agenciados (registados)</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                      <th className="pb-2 pr-4 font-medium">Nome</th>
                      <th className="pb-2 pr-4 font-medium">Estado</th>
                      <th className="pb-2 pr-4 font-medium">Cachet</th>
                      <th className="pb-2 pr-4 font-medium">Presente</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {dia.agenciados.map(ag => (
                      <tr key={ag.id} className="hover:bg-gray-50">
                        <td className="py-2 pr-4">
                          <Link href={`/dashboard/agenciados/${ag.user_info}`} className="text-brand-600 hover:text-brand-800 font-medium">
                            {ag.user_info_nome}
                          </Link>
                          {ag.is_backup && <span className="ml-1 text-xs text-orange-500">(backup)</span>}
                        </td>
                        <td className="py-2 pr-4 text-gray-600 text-xs">{ag.estado}</td>
                        <td className="py-2 pr-4 text-gray-600">{ag.cachet_agenciado ? `${ag.cachet_agenciado} €` : '-'}</td>
                        <td className="py-2">{ag.foi_filmagem ? <span className="text-green-600">✓</span> : <span className="text-gray-300">—</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Nested crowds */}
          {dia.crowds.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-purple-600 uppercase tracking-wide mb-2">Crowds (registados)</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                      <th className="pb-2 pr-4 font-medium">Nome</th>
                      <th className="pb-2 pr-4 font-medium">Cachet Crowd</th>
                      <th className="pb-2 font-medium">Cachet EM</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {dia.crowds.map(c => (
                      <tr key={c.id} className="hover:bg-purple-50">
                        <td className="py-2 pr-4 font-medium text-purple-800">
                          <Link href={`/dashboard/agenciados/${c.user_info}`} className="hover:text-purple-600">
                            {c.user_info_nome}
                          </Link>
                        </td>
                        <td className="py-2 pr-4 text-gray-600">{c.cachet_crowd ? `${c.cachet_crowd} €` : '-'}</td>
                        <td className="py-2 text-gray-600">{c.cachet_em ? `${c.cachet_em} €` : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Notas do dia */}
          {hasVal(dia.cachet_nota) && (
            <div className="bg-yellow-50 rounded-lg px-4 py-3 text-sm text-gray-700 whitespace-pre-wrap">
              <span className="font-medium text-yellow-800">Notas: </span>{dia.cachet_nota}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── ParticipantList ──────────────────────────────────────────────────────────

const COLOR_MAP: Record<string, string> = {
  gray: 'bg-gray-50 border-gray-200 text-gray-600',
  blue: 'bg-blue-50 border-blue-200 text-blue-700',
  green: 'bg-green-50 border-green-200 text-green-700',
  orange: 'bg-orange-50 border-orange-200 text-orange-700',
  yellow: 'bg-yellow-50 border-yellow-200 text-yellow-700',
  purple: 'bg-purple-50 border-purple-200 text-purple-700',
  red: 'bg-red-50 border-red-200 text-red-700',
};

function ParticipantList({ label, emails, color, emailToName }: { label: string; emails: string[]; color: string; emailToName: Map<string, string> }) {
  const cls = COLOR_MAP[color] ?? COLOR_MAP.gray;
  return (
    <div className={`border rounded-lg p-3 ${cls}`}>
      <p className="text-xs font-semibold uppercase tracking-wide mb-2 opacity-70">{label} ({emails.length})</p>
      <ul className="space-y-0.5">
        {emails.map((e, i) => (
          <li key={i} className="text-xs truncate" title={e}>{emailToName.get(e) ?? e}</li>
        ))}
      </ul>
    </div>
  );
}
