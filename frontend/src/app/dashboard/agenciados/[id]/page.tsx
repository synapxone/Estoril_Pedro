'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter, useParams } from 'next/navigation';
import { agenciadosAPI, whatsappAPI, MEDIA_BASE } from '@/lib/api';
import type { ReactNode } from 'react';
import Link from 'next/link';

function photoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `${MEDIA_BASE}${url}`;
  return url;
}

interface Agenciado {
  id: number;
  numeracao: number;
  nome_completo: string;
  nome_artistico: string;
  data_nascimento: string;
  idade: number;
  genero: string;
  email: string;
  telemovel: string;
  whatsapp: string;
  instagram: string;
  morada: string;
  localidade: string;
  codigo_postal: string;
  pais_residencia: string;
  nacionalidade: string;
  nif: string;
  iban: string;
  altura: number;
  peso: number;
  cor_olhos: string;
  cor_cabelo: string;
  tipo_cabelo: string;
  tem_tattoo: boolean;
  onde_tattoo: string;
  tem_piercing: boolean;
  onde_piercing: boolean;
  carta_carro: boolean;
  carta_mota: boolean;
  carta_pesados: boolean;
  foto_perfil: string | null;
  composite: string | null;
  status: string;
  inscricao_confirmada: boolean;
  camisa: string;
  casaco: string;
  calca: string;
  sapato: string;
  etnia: string;
  ocupacao: string;
  alimentacao: string;
  observacoes_financeiro: string;
  modo_pagamento: string;
  departamentos: { id: number; nome: string }[];
  etiquetas: { id: number; nome: string }[];
  notas: { id: number; texto: string; data_criacao: string }[];
  idiomas_falas: { id: number; nome: string }[];
  habilidades_danca: { id: number; tipo: string }[];
  habilidades_desporto: { id: number; tipo: string }[];
  habilidades_luta: { id: number; tipo: string }[];
  habilidades_musica: { id: number; instrumento: string }[];
  habilidades_outros: { id: number; tipo: string }[];
  pagamentos_efetuados: { id: number; valor: number; data_pagamento: string; descricao: string }[];
  propostas_participadas: { id: number | null; nome: string; datas: string[] }[];
  propostas_por_faturar:  { id: number | null; nome: string; datas: string[]; email_financeiro_enviado?: string | null }[];
  propostas_faturadas:    { id: number | null; nome: string; datas: string[]; valor_pago?: number | null; data_pagamento?: string | null }[];
  foto_rosto_sorriso?: string | null;
  foto_corpo_inteiro?: string | null;
  foto_rosto_serio?: string | null;
  foto_dia_a_dia_1?: string | null;
  foto_dia_a_dia_2?: string | null;
  foto_dia_a_dia_3?: string | null;
  foto_dia_a_dia_4?: string | null;
  foto_dia_a_dia_5?: string | null;
  assinatura?: string | null;
  data_inscricao?: string | null;
}

export default function AgenciadoDetailPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const [agenciado, setAgenciado] = useState<Agenciado | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [activeTab, setActiveTab] = useState('info');
  const [fotoModal, setFotoModal] = useState<{url: string, label: string} | null>(null);
  const [generatingInfoPdf, setGeneratingInfoPdf] = useState(false);
  const [showEmailFinanceiro, setShowEmailFinanceiro] = useState(false);

  // Emails tab state
  const [emailsData, setEmailsData] = useState<{
    id: number;
    tipo: string;
    assunto: string;
    proposta_id: number | null;
    proposta_nome: string | null;
    valor_total: string | null;
    data_participacao: string | null;
    enviado_em: string | null;
    enviado_por_nome: string | null;
    estado: string;
  }[]>([]);
  const [emailsLoading, setEmailsLoading] = useState(false);
  const [emailsLoaded, setEmailsLoaded] = useState(false);
  const [emailsTipoFilter, setEmailsTipoFilter] = useState<'' | 'financeiro' | 'geral'>('');

  // WhatsApp tab state
  const [whatsappMensagens, setWhatsappMensagens] = useState<{
    id: number;
    proposta_id: number;
    proposta_nome: string;
    agenciado_nome: string;
    numero_destino: string;
    estado: string;
    erro_detalhe: string;
    enviada_em: string;
    modo_envio: string;
    texto_enviado: string;
  }[]>([]);
  const [whatsappLoading, setWhatsappLoading] = useState(false);
  const [whatsappLoaded, setWhatsappLoaded] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  const loadAgenciado = useCallback(async () => {
    try {
      const data = await agenciadosAPI.getById(Number(params.id));
      setAgenciado(data);
    } catch (error) {
      console.error('Erro ao carregar agenciado:', error);
      router.push('/dashboard/agenciados');
    } finally {
      setLoadingData(false);
    }
  }, [params.id, router]);

  useEffect(() => {
    if (user && params.id) loadAgenciado();
  }, [user, params.id, loadAgenciado]);

  // Load emails when tab is activated
  const loadEmails = useCallback(async (tipo?: string) => {
    if (!agenciado) return;
    setEmailsLoading(true);
    try {
      const p: Record<string, unknown> = {};
      if (tipo) p.tipo = tipo;
      const data = await agenciadosAPI.getEmails(agenciado.id, p);
      setEmailsData(data);
      setEmailsLoaded(true);
    } catch {
      /* ignore */
    } finally {
      setEmailsLoading(false);
    }
  }, [agenciado]);

  const loadWhatsappMensagens = useCallback(async () => {
    if (!agenciado) return;
    setWhatsappLoading(true);
    try {
      const data = await whatsappAPI.getMensagens({ agenciado_id: agenciado.id });
      setWhatsappMensagens(data);
      setWhatsappLoaded(true);
    } catch {
      /* ignore */
    } finally {
      setWhatsappLoading(false);
    }
  }, [agenciado]);

  useEffect(() => {
    if (activeTab === 'emails' && agenciado && !emailsLoaded) {
      loadEmails(emailsTipoFilter || undefined);
    }
  }, [activeTab, agenciado, emailsLoaded, emailsTipoFilter, loadEmails]);

  useEffect(() => {
    if (activeTab === 'whatsapp' && agenciado && !whatsappLoaded) {
      loadWhatsappMensagens();
    }
  }, [activeTab, agenciado, whatsappLoaded, loadWhatsappMensagens]);

  const handleEmailsTipoChange = (tipo: '' | 'financeiro' | 'geral') => {
    setEmailsTipoFilter(tipo);
    loadEmails(tipo || undefined);
  };

  const handleGerarInfoCasting = async () => {
    if (!agenciado) return;
    setGeneratingInfoPdf(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const jspdfModule: any = await import('jspdf');
      const jsPDF = jspdfModule.default ?? jspdfModule.jsPDF;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = 210;
      const margin = 20;

      const toBase64 = (url: string): Promise<string> =>
        fetch(url).then(r => r.blob()).then(blob => new Promise((res, rej) => {
          const reader = new FileReader();
          reader.onloadend = () => res(reader.result as string);
          reader.onerror = rej;
          reader.readAsDataURL(blob);
        }));

      // ── Logo ──────────────────────────────────────────────────────
      let y = 15;
      try {
        const logoData = await toBase64('/logo.jpg');
        doc.addImage(logoData, 'JPEG', margin, y, 38, 15);
        y = 38;
      } catch { y = 25; }

      // ── Título ────────────────────────────────────────────────────
      const nomeArtistico = agenciado.nome_artistico || agenciado.nome_completo || '';
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text(`Info Pessoal (${nomeArtistico})`, pageWidth / 2, y, { align: 'center' });
      y += 7;

      // ── Separador ─────────────────────────────────────────────────
      doc.setLineWidth(0.4);
      doc.line(margin, y, pageWidth - margin, y);
      y += 10;

      // ── Layout: foto (esquerda) + campos (direita) ────────────────
      const photoW = 45;
      const photoH = 56;
      const fieldsX = margin + photoW + 8;
      const fieldsW = pageWidth - fieldsX - margin;
      const bodyY = y;

      const fotoUrl = photoUrl(agenciado.foto_perfil);
      if (fotoUrl) {
        try {
          const fotoData = await toBase64(fotoUrl);
          const ext = fotoUrl.split('?')[0].split('.').pop()?.toUpperCase() ?? 'JPEG';
          const fmt = ext === 'PNG' ? 'PNG' : 'JPEG';
          // Manter proporção original dentro da caixa photoW × photoH
          const { w: imgW, h: imgH } = await new Promise<{ w: number; h: number }>((res) => {
            const img = new Image();
            img.onload = () => res({ w: img.naturalWidth, h: img.naturalHeight });
            img.onerror = () => res({ w: 1, h: 1 });
            img.src = fotoData;
          });
          const ratio = imgW / imgH;
          let drawW = photoW;
          let drawH = photoH;
          if (ratio > photoW / photoH) {
            drawH = photoW / ratio;
          } else {
            drawW = photoH * ratio;
          }
          const ox = margin + (photoW - drawW) / 2;
          const oy = bodyY + (photoH - drawH) / 2;
          doc.addImage(fotoData, fmt, ox, oy, drawW, drawH);
        } catch {}
      }

      // ── Campos ────────────────────────────────────────────────────
      const fields: { label: string; value: string | null | undefined }[] = [
        { label: 'Nome Completo',       value: agenciado.nome_completo },
        { label: 'Idade',               value: agenciado.idade ? `${agenciado.idade} anos` : null },
        { label: 'Altura',              value: agenciado.altura ? `${agenciado.altura} cm` : null },
        { label: 'Camisa',              value: agenciado.camisa || null },
        { label: 'Casaco',              value: agenciado.casaco || null },
        { label: 'Calça',               value: agenciado.calca || null },
        { label: 'Sapato',              value: agenciado.sapato || null },
        { label: 'Local Residência',     value: agenciado.localidade || null },
      ];

      let fy = bodyY + 7;
      doc.setFontSize(11);
      for (const field of fields) {
        if (!field.value) continue;
        doc.setFont('helvetica', 'bold');
        doc.text(`${field.label}:`, fieldsX, fy);
        doc.setFont('helvetica', 'normal');
        const lines: string[] = doc.splitTextToSize(String(field.value), fieldsW - 38);
        doc.text(lines, fieldsX + 38, fy);
        fy += 9 * lines.length;
      }

      const safeName = nomeArtistico.replace(/[/\\:*?"<>|]/g, '_');
      doc.save(`Info_Pessoal_${safeName}.pdf`);
    } catch (err) {
      console.error('Erro ao gerar PDF Info Pessoal:', err);
    } finally {
      setGeneratingInfoPdf(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const config: Record<string, { bg: string; label: string }> = {
      approved: { bg: 'bg-green-100 text-green-800', label: 'Aprovado' },
      pending: { bg: 'bg-yellow-100 text-yellow-800', label: 'Pendente' },
      draft: { bg: 'bg-gray-100 text-gray-800', label: 'Rascunho' },
      inactive: { bg: 'bg-red-100 text-red-800', label: 'Inativo' },
    };
    const c = config[status] || { bg: 'bg-gray-100', label: status };
    return (
      <span className={`px-3 py-1 rounded-full text-sm font-medium ${c.bg}`}>
        {c.label}
      </span>
    );
  };

  const tabs = [
  { id: 'info', label: 'Informação Pessoal' },
  { id: 'fisico', label: 'Características Físicas' },
  { id: 'skills', label: 'Habilidades' },
  { id: 'financeiro', label: 'Financeiro' },
  { id: 'fotos', label: 'Fotos' },
  { id: 'notas', label: 'Notas' },
  { id: 'emails', label: `Emails Enviados${emailsLoaded ? ` (${emailsData.length})` : ''}` },
  { id: 'whatsapp', label: `WhatsApp${whatsappLoaded ? ` (${whatsappMensagens.length})` : ''}` },
];

  if (loading || !user || loadingData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-xl text-gray-600">A carregar...</div>
      </div>
    );
  }

  if (!agenciado) return null;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-2 text-sm">
              <Link href="/dashboard"><img src="/logo.jpg" alt="Estoril Models" className="h-10 object-contain" /></Link>
              <span className="text-white/40">/</span>
              <Link href="/dashboard/agenciados" className="text-white/70 hover:text-white">Agenciados</Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">{agenciado.nome_artistico || agenciado.nome_completo}</span>
            </div>
            <div className="flex items-center space-x-3">
              <Link
                href={`/dashboard/agenciados/${agenciado.id}/editar`}
                className="bg-white text-brand-600 px-4 py-2 rounded-lg hover:bg-white/90 transition text-sm font-medium"
              >
                ✏️ Editar
              </Link>
              <Link
                href="/dashboard/agenciados"
                className="bg-white/20 text-white px-4 py-2 rounded-lg hover:bg-white/30 transition text-sm"
              >
                ← Voltar
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header Card */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
            {/* Foto */}
            <div className="flex-shrink-0">
              {agenciado.foto_perfil ? (
                <img
                  src={photoUrl(agenciado.foto_perfil)!}
                  alt={agenciado.nome_artistico}
                  className="w-28 h-28 rounded-full object-cover border-4 border-brand-200"
                />
              ) : (
                <div className="w-28 h-28 rounded-full bg-brand-200 flex items-center justify-center border-4 border-brand-300">
                  <span className="text-brand-600 font-bold text-4xl">
                    {(agenciado.nome_artistico || agenciado.nome_completo || '?')[0].toUpperCase()}
                  </span>
                </div>
              )}
            </div>

            {/* Info Principal */}
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-gray-800">
                  {agenciado.nome_artistico || agenciado.nome_completo}
                </h1>
                <span className="text-gray-500 text-lg">#{agenciado.numeracao}</span>
                {getStatusBadge(agenciado.status)}
              </div>
              {agenciado.nome_artistico && (
                <p className="text-gray-600 mb-2">{agenciado.nome_completo}</p>
              )}
              <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                {agenciado.idade && <span>🎂 {agenciado.idade} anos</span>}
                {agenciado.genero && <span>👤 {agenciado.genero}</span>}
                {agenciado.nacionalidade && <span>🌍 {agenciado.nacionalidade}</span>}
                {agenciado.ocupacao && <span>💼 {agenciado.ocupacao}</span>}
              </div>
              {/* Etiquetas */}
              {agenciado.etiquetas?.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {agenciado.etiquetas.map(e => (
                    <span key={e.id} className="bg-brand-100 text-brand-700 px-2 py-1 rounded-full text-xs">
                      {e.nome}
                    </span>
                  ))}
                </div>
              )}
              {/* Departamentos */}
              {agenciado.departamentos?.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {agenciado.departamentos.map(d => (
                    <span key={d.id} className="bg-blue-100 text-blue-700 px-2 py-1 rounded-full text-xs">
                      {d.nome}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Contactos Rápidos */}
            <div className="flex flex-col gap-2 text-sm min-w-48">
              {agenciado.email && (
                <a href={`mailto:${agenciado.email}`} className="flex items-center gap-2 text-gray-600 hover:text-brand-600">
                  📧 {agenciado.email}
                </a>
              )}
              {agenciado.telemovel && (
                <a href={`tel:${agenciado.telemovel}`} className="flex items-center gap-2 text-gray-600 hover:text-brand-600">
                  📱 {agenciado.telemovel}
                </a>
              )}
              {agenciado.whatsapp && (
                <span className="flex items-center gap-2 text-gray-600">
                  💬 {agenciado.whatsapp}
                </span>
              )}
              {agenciado.instagram && (
                <a
                  href={"https://instagram.com/" + agenciado.instagram.replace('@', '')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-gray-600 hover:text-brand-600"
                >
                  📷 {agenciado.instagram}
                </a>
              )}
              <button
                onClick={handleGerarInfoCasting}
                disabled={generatingInfoPdf}
                className="mt-1 flex items-center gap-2 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-700 transition disabled:opacity-60 disabled:cursor-not-allowed self-start"
              >
                {generatingInfoPdf ? 'A gerar...' : '📄 Info Pessoal Casting'}
              </button>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="border-b border-gray-200">
            <div className="flex overflow-x-auto">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-6 py-4 text-sm font-medium whitespace-nowrap transition ${
                    activeTab === tab.id
                      ? 'border-b-2 border-brand-600 text-brand-600 bg-brand-50'
                      : 'text-gray-600 hover:text-brand-600 hover:bg-gray-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6">
            {/* TAB: Informação Pessoal */}
            {activeTab === 'info' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <InfoField label="Nome Completo" value={agenciado.nome_completo} />
                <InfoField label="Nome Artístico" value={agenciado.nome_artistico} />
                <InfoField label="Data de Nascimento" value={agenciado.data_nascimento ? new Date(agenciado.data_nascimento).toLocaleDateString('pt-PT') : null} />
                <InfoField label="Idade" value={agenciado.idade ? `${agenciado.idade} anos` : null} />
                <InfoField label="Género" value={agenciado.genero} />
                <InfoField label="Nacionalidade" value={agenciado.nacionalidade} />
                <InfoField label="País de Residência" value={agenciado.pais_residencia} />
                <InfoField label="Morada" value={agenciado.morada} />
                <InfoField label="Localidade" value={agenciado.localidade} />
                <InfoField label="Código Postal" value={agenciado.codigo_postal} />
                <InfoField label="NIF" value={agenciado.nif} />
                <InfoField label="IBAN" value={agenciado.iban} />
                <InfoField label="Ocupação" value={agenciado.ocupacao} />
                <InfoField label="Alimentação" value={agenciado.alimentacao} />

                {/* Cartas de Condução */}
                <div className="col-span-full">
                  <h3 className="text-sm font-medium text-gray-500 uppercase mb-3">Cartas de Condução</h3>
                  <div className="flex flex-wrap gap-3">
                    <CartaBadge label="Carro" tem={agenciado.carta_carro} />
                    <CartaBadge label="Mota" tem={agenciado.carta_mota} />
                    <CartaBadge label="Pesados" tem={agenciado.carta_pesados} />
                  </div>
                </div>
              </div>
            )}

            {/* TAB: Características Físicas */}
            {activeTab === 'fisico' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <InfoField label="Altura" value={agenciado.altura ? `${agenciado.altura} cm` : null} />
                <InfoField label="Peso" value={agenciado.peso ? `${agenciado.peso} kg` : null} />
                <InfoField label="Cor dos Olhos" value={agenciado.cor_olhos} />
                <InfoField label="Cor do Cabelo" value={agenciado.cor_cabelo} />
                <InfoField label="Tipo de Cabelo" value={agenciado.tipo_cabelo} />
                <InfoField label="Etnia" value={agenciado.etnia} />

                <div className="col-span-full border-t pt-4">
                  <h3 className="text-sm font-medium text-gray-500 uppercase mb-3">Tamanhos de Roupa</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <InfoField label="Camisa" value={agenciado.camisa} />
                    <InfoField label="Casaco" value={agenciado.casaco} />
                    <InfoField label="Calça" value={agenciado.calca} />
                    <InfoField label="Sapato" value={agenciado.sapato} />
                  </div>
                </div>

                <div className="col-span-full border-t pt-4">
                  <h3 className="text-sm font-medium text-gray-500 uppercase mb-3">Tattoos e Piercings</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-gray-500">Tattoo</p>
                      <p className="font-medium">{agenciado.tem_tattoo ? `✅ Sim${agenciado.onde_tattoo ? ` - ${agenciado.onde_tattoo}` : ''}` : '❌ Não'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Piercing</p>
                      <p className="font-medium">{agenciado.tem_piercing ? `✅ Sim${agenciado.onde_piercing ? ` - ${agenciado.onde_piercing}` : ''}` : '❌ Não'}</p>
                    </div>
                  </div>
                </div>

                {/* Composite */}
                {agenciado.composite && (
                  <div className="col-span-full border-t pt-4">
                    <h3 className="text-sm font-medium text-gray-500 uppercase mb-3">Composite</h3>
                    <img
                      src={photoUrl(agenciado.composite)!}
                      alt="Composite"
                      className="max-w-xs rounded-lg shadow"
                    />
                  </div>
                )}
              </div>
            )}

            {/* TAB: Habilidades */}
            {activeTab === 'skills' && (
              <div className="space-y-6">
                <HabilidadeSection
                  titulo="Idiomas"
                  items={agenciado.idiomas_falas?.map(i => i.nome)}
                  cor="blue"
                />
                <HabilidadeSection
                  titulo="Dança"
                  items={agenciado.habilidades_danca?.map(h => h.tipo)}
                  cor="pink"
                />
                <HabilidadeSection
                  titulo="Desporto"
                  items={agenciado.habilidades_desporto?.map(h => h.tipo)}
                  cor="green"
                />
                <HabilidadeSection
                  titulo="Artes Marciais / Luta"
                  items={agenciado.habilidades_luta?.map(h => h.tipo)}
                  cor="red"
                />
                <HabilidadeSection
                  titulo="Música"
                  items={agenciado.habilidades_musica?.map(h => h.instrumento)}
                  cor="yellow"
                />
                <HabilidadeSection
                  titulo="Outras Habilidades"
                  items={agenciado.habilidades_outros?.map(h => h.tipo)}
                  cor="purple"
                />
              </div>
            )}

            {/* TAB: Financeiro */}
            {activeTab === 'financeiro' && (
              <div className="space-y-6">
                <div className="flex justify-end gap-3">
                  {(agenciado.propostas_por_faturar || []).length > 0 && (
                    <button
                      onClick={() => setShowEmailFinanceiro(true)}
                      className="flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 transition"
                    >
                      📧 Email Financeiro
                    </button>
                  )}
                  <Link
                    href={`/dashboard/agenciados/${agenciado.id}/pagamentos`}
                    className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition"
                  >
                    💳 Pagamentos
                  </Link>
                </div>

                {showEmailFinanceiro && (
                  <EmailFinanceiroPopup
                    agenciadoId={agenciado.id}
                    agenciadoNome={agenciado.nome_artistico || agenciado.nome_completo}
                    agenciadoEmail={agenciado.email}
                    onClose={() => setShowEmailFinanceiro(false)}
                  />
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <InfoField label="Modo de Pagamento" value={agenciado.modo_pagamento} />
                  <InfoField label="IBAN" value={agenciado.iban} />
                  <div className="col-span-full">
                    <InfoField label="Observações Financeiras" value={agenciado.observacoes_financeiro} />
                  </div>
                </div>

                {agenciado.pagamentos_efetuados?.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 uppercase mb-3">Histórico de Pagamentos</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full border rounded-lg overflow-hidden">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Valor</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Descrição</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {agenciado.pagamentos_efetuados.map(p => (
                            <tr key={p.id}>
                              <td className="px-4 py-2 text-sm">{new Date(p.data_pagamento).toLocaleDateString('pt-PT')}</td>
                              <td className="px-4 py-2 text-sm font-medium text-green-600">€{p.valor}</td>
                              <td className="px-4 py-2 text-sm text-gray-600">{p.descricao || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* ── Propostas ── */}
                <PropostaDenoSection
                  title="Propostas Participadas"
                  items={agenciado.propostas_participadas || []}
                  emptyText="Sem propostas participadas"
                />
                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase mb-3">
                    Propostas por Faturar
                    <span className="ml-2 text-xs font-normal normal-case text-gray-400">({(agenciado.propostas_por_faturar || []).length})</span>
                  </h3>
                  {(agenciado.propostas_por_faturar || []).length === 0 ? (
                    <p className="text-sm text-gray-400 py-2">Nenhuma proposta por faturar</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border rounded-lg overflow-hidden text-sm">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Nome</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Datas de Filmagem</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Email Financeiro</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {(agenciado.propostas_por_faturar || []).map((p, i) => (
                            <tr key={p.id ?? i} className="hover:bg-gray-50">
                              <td className="px-4 py-2 font-medium">
                                {p.id ? (
                                  <a href={`/dashboard/propostas/${p.id}`} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">
                                    {p.nome}
                                  </a>
                                ) : (
                                  <span className="text-gray-600">{p.nome}</span>
                                )}
                              </td>
                              <td className="px-4 py-2 text-gray-600">
                                {p.datas.length > 0
                                  ? p.datas.map(d => new Date(d + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })).join(', ')
                                  : '—'}
                              </td>
                              <td className="px-4 py-2">
                                {p.email_financeiro_enviado ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 text-xs font-medium rounded-full border border-green-200">
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                    Enviado {new Date(p.email_financeiro_enviado).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                                  </span>
                                ) : (
                                  <span className="text-xs text-gray-400">—</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
                {/* Propostas Faturadas — com Valor Pago e Data Pagamento */}
                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase mb-3">
                    Propostas Faturadas
                    <span className="ml-2 text-xs font-normal normal-case text-gray-400">({(agenciado.propostas_faturadas || []).length})</span>
                  </h3>
                  {(agenciado.propostas_faturadas || []).length === 0 ? (
                    <p className="text-sm text-gray-400 py-2">Nenhuma proposta faturada</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border rounded-lg overflow-hidden text-sm">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Nome</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Datas de Filmagem</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Valor Pago</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Data Pagamento</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {(agenciado.propostas_faturadas || []).map((p, i) => (
                            <tr key={p.id ?? i} className="hover:bg-gray-50">
                              <td className="px-4 py-2 font-medium">
                                {p.id ? (
                                  <a
                                    href={`/dashboard/propostas/${p.id}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-brand-600 hover:underline"
                                  >
                                    {p.nome}
                                  </a>
                                ) : (
                                  <span className="text-gray-600">{p.nome}</span>
                                )}
                              </td>
                              <td className="px-4 py-2 text-gray-600">
                                {p.datas.length > 0
                                  ? p.datas.map(d =>
                                      new Date(d + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
                                    ).join(', ')
                                  : '—'}
                              </td>
                              <td className="px-4 py-2 font-medium text-green-600">
                                {p.valor_pago != null ? `€${Number(p.valor_pago).toFixed(2)}` : '—'}
                              </td>
                              <td className="px-4 py-2 text-gray-600">
                                {p.data_pagamento
                                  ? new Date(p.data_pagamento + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
                                  : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {/* Tab: Fotos */}
{activeTab === 'fotos' && (
  <div className="space-y-6">

    {/* Modal de Foto */}
    {fotoModal && (
      <div
        className="fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center p-4"
        onClick={() => setFotoModal(null)}
      >
        <button
          onClick={(e) => { e.stopPropagation(); setFotoModal(null); }}
          className="absolute top-4 right-4 text-white text-4xl font-bold hover:text-gray-300 transition z-10 w-12 h-12 flex items-center justify-center"
        >
          ×
        </button>
        <div className="relative max-w-6xl max-h-[90vh] w-full" onClick={(e) => e.stopPropagation()}>
          <img src={fotoModal.url} alt={fotoModal.label} className="w-full h-full object-contain" />
          <p className="text-white text-center mt-4 text-lg font-medium">{fotoModal.label}</p>
        </div>
      </div>
    )}

    {/* Foto de Perfil & Composite */}
    {(agenciado.foto_perfil || agenciado.composite) && (
      <div>
        <h3 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">Foto de Perfil & Composite</h3>
        <div className="flex flex-wrap gap-6">
          {agenciado.foto_perfil && (
            <div className="cursor-pointer group" onClick={() => setFotoModal({ url: photoUrl(agenciado.foto_perfil)!, label: 'Foto de Perfil' })}>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Foto de Perfil</p>
              <img src={photoUrl(agenciado.foto_perfil)!} alt="Foto de Perfil" className="h-56 w-auto rounded-xl object-cover border-2 border-gray-200 shadow-sm group-hover:border-brand-400 group-hover:shadow-md transition-all" />
            </div>
          )}
          {agenciado.composite && (
            <div className="cursor-pointer group" onClick={() => setFotoModal({ url: photoUrl(agenciado.composite)!, label: 'Composite' })}>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Composite</p>
              <img src={photoUrl(agenciado.composite)!} alt="Composite" className="h-56 w-auto rounded-xl object-cover border-2 border-gray-200 shadow-sm group-hover:border-brand-400 group-hover:shadow-md transition-all" />
            </div>
          )}
        </div>
      </div>
    )}

    <h3 className="text-lg font-semibold text-gray-700 border-b pb-2">Fotos do Formulário de Inscrição</h3>

    {/* Grid de fotos */}
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {[
        { field: 'foto_rosto_sorriso', label: '1. Rosto a Sorrir 😁' },
        { field: 'foto_corpo_inteiro', label: '2. Corpo Inteiro' },
        { field: 'foto_rosto_serio', label: '3. Rosto Sério' },
        { field: 'foto_dia_a_dia_1', label: '4. Dia a Dia' },
        { field: 'foto_dia_a_dia_2', label: '5. Dia a Dia' },
        { field: 'foto_dia_a_dia_3', label: '6. Dia a Dia' },
        { field: 'foto_dia_a_dia_4', label: '7. Dia a Dia' },
        { field: 'foto_dia_a_dia_5', label: '8. Dia a Dia' },
      ].map(foto => {
        const rawUrl = agenciado[foto.field as keyof Agenciado] as string | null | undefined;
        const fotoUrl = photoUrl(rawUrl);
        return fotoUrl ? (
          <div key={foto.field} className="border-2 border-gray-200 rounded-xl overflow-hidden shadow-sm hover:shadow-lg hover:border-brand-400 transition-all group cursor-pointer"
            onClick={() => setFotoModal({ url: fotoUrl, label: foto.label })}>
            <div className="relative overflow-hidden">
              <img src={fotoUrl} alt={foto.label} className="w-full h-56 object-cover group-hover:scale-105 transition-transform duration-300" />
            </div>
            <div className="p-3 bg-gradient-to-br from-gray-50 to-white">
              <p className="text-sm font-semibold text-gray-700 text-center">{foto.label}</p>
            </div>
          </div>
        ) : (
          <div key={foto.field} className="border-2 border-dashed border-gray-300 rounded-xl p-6 flex flex-col items-center justify-center h-64 bg-gray-50">
            <span className="text-4xl text-gray-300 mb-2">📷</span>
            <p className="text-sm text-gray-400 text-center">{foto.label}</p>
            <p className="text-xs text-gray-300 mt-1">Não disponível</p>
          </div>
        );
      })}
    </div>

    {/* Assinatura */}
    {agenciado.assinatura && (
      <div className="mt-8 pt-6 border-t">
        <h3 className="text-lg font-semibold text-gray-700 mb-4">📝 Assinatura Digital</h3>
        <div className="border-2 border-brand-200 rounded-xl p-6 bg-gradient-to-br from-brand-50 to-white inline-block shadow-sm">
          <img src={photoUrl(agenciado.assinatura)!} alt="Assinatura" className="h-24 max-w-md" />
          <p className="text-xs text-gray-500 mt-2 text-center">
            Assinada em {agenciado.data_inscricao ? new Date(agenciado.data_inscricao).toLocaleDateString('pt-PT') : 'Data desconhecida'}
          </p>
        </div>
      </div>
    )}
  </div>
)}

            {/* TAB: Notas */}
            {activeTab === 'notas' && (
              <div>
                {agenciado.notas?.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">Nenhuma nota registada</p>
                ) : (
                  <div className="space-y-4">
                    {agenciado.notas?.map(nota => (
                      <div key={nota.id} className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r-lg">
                        <p className="text-gray-800">{nota.texto}</p>
                        <p className="text-xs text-gray-400 mt-2">
                          {new Date(nota.data_criacao).toLocaleDateString('pt-PT')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB: Emails Enviados */}
            {activeTab === 'emails' && (
              <div>
                {!agenciado.email ? (
                  <div className="py-12 text-center">
                    <p className="text-amber-600 text-sm font-medium">
                      ⚠️ Este agenciado não tem email registado — não é possível associar emails históricos
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Tipo filter pills */}
                    <div className="flex gap-2 mb-4">
                      {(['', 'financeiro', 'geral'] as const).map(t => (
                        <button
                          key={t}
                          onClick={() => handleEmailsTipoChange(t)}
                          className={`px-4 py-1.5 rounded-full text-sm font-medium transition ${
                            emailsTipoFilter === t
                              ? 'bg-brand-600 text-white'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          {t === '' ? 'Todos' : t === 'financeiro' ? 'Financeiro' : 'Geral'}
                        </button>
                      ))}
                    </div>

                    {emailsLoading ? (
                      <div className="py-12 text-center text-gray-400">A carregar...</div>
                    ) : emailsData.length === 0 ? (
                      <div className="py-12 text-center">
                        <svg className="mx-auto w-12 h-12 text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                        <p className="text-gray-400 text-sm">Nenhum email enviado para este agenciado</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tipo</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Assunto</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Proposta</th>
                              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Valor</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data Part.</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Enviado Em</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Enviado Por</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {emailsData.map(row => (
                              <tr key={row.id} className="hover:bg-gray-50 transition">
                                <td className="px-4 py-3">
                                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                    row.tipo === 'financeiro'
                                      ? 'bg-[#7B1C4E]/10 text-[#7B1C4E]'
                                      : 'bg-blue-50 text-blue-700'
                                  }`}>
                                    {row.tipo === 'financeiro' ? 'Financeiro' : 'Geral'}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-gray-700 max-w-[200px] truncate" title={row.assunto}>
                                  {row.assunto.length > 60 ? row.assunto.slice(0, 60) + '...' : row.assunto}
                                </td>
                                <td className="px-4 py-3">
                                  {row.proposta_id && row.proposta_nome ? (
                                    <Link
                                      href={`/dashboard/propostas/${row.proposta_id}`}
                                      className="text-brand-600 hover:underline"
                                    >
                                      {row.proposta_nome}
                                    </Link>
                                  ) : (
                                    <span className="text-gray-400">—</span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right text-gray-700 whitespace-nowrap">
                                  {row.valor_total != null && row.valor_total !== ''
                                    ? `${parseFloat(row.valor_total).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
                                    : '—'}
                                </td>
                                <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                                  {row.data_participacao
                                    ? new Date(row.data_participacao + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
                                    : '—'}
                                </td>
                                <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                                  {row.enviado_em
                                    ? (() => {
                                        const d = new Date(row.enviado_em);
                                        return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
                                          + ' ' + d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
                                      })()
                                    : '—'}
                                </td>
                                <td className="px-4 py-3 text-gray-600 text-xs">{row.enviado_por_nome || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {activeTab === 'whatsapp' && (
              <div>
                {whatsappLoading ? (
                  <div className="py-12 text-center text-gray-400">A carregar...</div>
                ) : whatsappMensagens.length === 0 ? (
                  <div className="py-12 text-center">
                    <svg className="mx-auto w-12 h-12 text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    <p className="text-gray-400 text-sm">Nenhuma mensagem WhatsApp enviada para este agenciado</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data/Hora</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Proposta</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Modo</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Estado</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Texto</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {whatsappMensagens.map(msg => (
                          <tr key={msg.id} className="hover:bg-gray-50 transition">
                            <td className="px-4 py-3 text-gray-600 whitespace-nowrap text-xs">
                              {msg.enviada_em
                                ? (() => {
                                    const d = new Date(msg.enviada_em);
                                    return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
                                      + ' ' + d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
                                  })()
                                : '—'}
                            </td>
                            <td className="px-4 py-3">
                              {msg.proposta_id && msg.proposta_nome ? (
                                <Link href={`/dashboard/propostas/${msg.proposta_id}`} className="text-brand-600 hover:underline text-sm">
                                  {msg.proposta_nome}
                                </Link>
                              ) : (
                                <span className="text-gray-400">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                                msg.modo_envio === 'api' ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-600'
                              }`}>
                                {msg.modo_envio === 'api' ? 'API' : 'Livre'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                                msg.estado === 'lida' ? 'bg-green-50 text-green-700'
                                : msg.estado === 'entregue' ? 'bg-blue-50 text-blue-700'
                                : msg.estado === 'erro' ? 'bg-red-50 text-red-700'
                                : 'bg-gray-100 text-gray-600'
                              }`}>
                                {msg.estado === 'enviada' ? 'Enviada' : msg.estado === 'entregue' ? 'Entregue' : msg.estado === 'lida' ? 'Lida' : msg.estado === 'erro' ? 'Erro' : msg.estado}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-gray-500 text-xs max-w-[200px] truncate" title={msg.texto_enviado}>
                              {msg.texto_enviado ? (msg.texto_enviado.length > 60 ? msg.texto_enviado.slice(0, 60) + '...' : msg.texto_enviado) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Propostas denormalizadas ─────────────────────────────────────────────────

function PropostaDenoSection({ title, items, emptyText = 'Nenhuma proposta' }: {
  title: string;
  items: { id: number | null; nome: string; datas: string[] }[];
  emptyText?: string;
}) {
  return (
    <div>
      <h3 className="text-sm font-medium text-gray-500 uppercase mb-3">
        {title}
        <span className="ml-2 text-xs font-normal normal-case text-gray-400">({items.length})</span>
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-gray-400 py-2">{emptyText}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border rounded-lg overflow-hidden text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Nome</th>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Datas de Filmagem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {items.map((p, i) => (
                <tr key={p.id ?? i} className="hover:bg-gray-50">
                  <td className="px-4 py-2 font-medium">
                    {p.id ? (
                      <a
                        href={`/dashboard/propostas/${p.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand-600 hover:underline"
                      >
                        {p.nome}
                      </a>
                    ) : (
                      <span className="text-gray-600">{p.nome}</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-gray-600">
                    {p.datas.length > 0
                      ? p.datas.map(d =>
                          new Date(d + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
                        ).join(', ')
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Componentes auxiliares
function InfoField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium text-gray-400 uppercase mb-1">{label}</p>
      <p className="text-gray-800 font-medium">{value || <span className="text-gray-300">—</span>}</p>
    </div>
  );
}

function CartaBadge({ label, tem }: { label: string; tem: boolean }) {
  return (
    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
      tem ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'
    }`}>
      {tem ? '✅' : '❌'} {label}
    </span>
  );
}

// ─── Email Financeiro Popup ──────────────────────────────────────────────────

interface DiaDetalhe {
  dia_filmagem_id: number;
  data: string | null;
  cachet: number;
  horas_extra: number;
  valor_hora_extra: number;
  total: number;
}

interface PropostaDetalhe {
  id: number | null;
  nome: string;
  dias: DiaDetalhe[];
  total: number;
}

function IndeterminateCheckbox({
  checked, indeterminate, onChange, className = '',
}: {
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate && !checked;
  }, [indeterminate, checked]);
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      className={`w-4 h-4 accent-brand-600 flex-shrink-0 ${className}`}
    />
  );
}

const fmtDatePopup = (v: string | null | undefined) => {
  if (!v) return '—';
  try {
    return new Date(v + (v.includes('T') ? '' : 'T00:00:00'))
      .toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch { return String(v); }
};

const fmtEurPopup = (v: number | string | null | undefined) => {
  if (v === null || v === undefined || v === '') return '—';
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return isNaN(n) ? String(v) : `${n.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
};

function EmailFinanceiroPopup({
  agenciadoId,
  agenciadoNome,
  agenciadoEmail,
  onClose,
}: {
  agenciadoId: number;
  agenciadoNome: string;
  agenciadoEmail: string;
  onClose: () => void;
}) {
  const [propostas, setPropostas] = useState<PropostaDetalhe[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [expandedPropostas, setExpandedPropostas] = useState<Set<number>>(new Set());
  const [selectedDias, setSelectedDias] = useState<Set<number>>(new Set());
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    agenciadosAPI.getDiasPorFaturar(agenciadoId)
      .then(data => setPropostas(data))
      .catch(() => {})
      .finally(() => setLoadingData(false));
  }, [agenciadoId]);

  // Selection helpers
  const diasDeProposta = (p: PropostaDetalhe) => p.dias.map(d => d.dia_filmagem_id);

  const propostaEstado = (p: PropostaDetalhe): 'none' | 'some' | 'all' => {
    const ids = diasDeProposta(p);
    if (ids.length === 0) return 'none';
    const checked = ids.filter(id => selectedDias.has(id));
    if (checked.length === 0) return 'none';
    if (checked.length === ids.length) return 'all';
    return 'some';
  };

  const toggleProposta = (p: PropostaDetalhe) => {
    const ids = diasDeProposta(p);
    const estado = propostaEstado(p);
    setSelectedDias(prev => {
      const next = new Set(prev);
      if (estado === 'all') {
        ids.forEach(id => next.delete(id));
      } else {
        ids.forEach(id => next.add(id));
      }
      return next;
    });
  };

  const toggleDia = (diaId: number) => {
    setSelectedDias(prev => {
      const next = new Set(prev);
      if (next.has(diaId)) next.delete(diaId); else next.add(diaId);
      return next;
    });
  };

  const toggleExpand = (propostaId: number) => {
    setExpandedPropostas(prev => {
      const next = new Set(prev);
      if (next.has(propostaId)) next.delete(propostaId); else next.add(propostaId);
      return next;
    });
  };

  // Calculate total
  const calcTotal = () => {
    let total = 0;
    for (const p of propostas) {
      for (const d of p.dias) {
        if (selectedDias.has(d.dia_filmagem_id)) total += d.total;
      }
    }
    return total;
  };

  // Build payload
  const buildPayload = () => {
    const dias: { proposta_id: number | null; proposta_nome: string; dia_filmagem_id: number; data_filmagem: string | null; valor: number; horas_extra: number }[] = [];
    for (const p of propostas) {
      for (const d of p.dias) {
        if (selectedDias.has(d.dia_filmagem_id)) {
          dias.push({
            proposta_id: p.id,
            proposta_nome: p.nome,
            dia_filmagem_id: d.dia_filmagem_id,
            data_filmagem: d.data,
            valor: d.cachet,
            horas_extra: d.horas_extra * d.valor_hora_extra,
          });
        }
      }
    }
    return dias;
  };

  // Selected proposal names
  const nomesPropostasSelecionadas = () => {
    const nomes: string[] = [];
    const seen = new Set<string>();
    for (const p of propostas) {
      if (p.dias.some(d => selectedDias.has(d.dia_filmagem_id)) && !seen.has(p.nome)) {
        nomes.push(p.nome);
        seen.add(p.nome);
      }
    }
    return nomes.join(', ');
  };

  const handleSend = async () => {
    setSending(true);
    setToast(null);
    try {
      const payload = buildPayload();
      const result = await agenciadosAPI.enviarEmailFinanceiro(agenciadoId, payload);
      setToast({ type: 'ok', text: `Email enviado para ${result.email}` });
      setTimeout(() => onClose(), 2000);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      setToast({ type: 'err', text: axiosErr.response?.data?.error || 'Erro ao enviar email.' });
    } finally {
      setSending(false);
    }
  };

  const total = calcTotal();
  const numDias = selectedDias.size;
  const semEmail = !agenciadoEmail || agenciadoEmail.includes('placeholder');

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-brand-50">
          <h2 className="text-lg font-bold text-brand-800">Enviar Email Financeiro</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
        </div>

        <div className="p-6 space-y-6">
          {/* Toast */}
          {toast && (
            <div className={`px-4 py-3 rounded-lg text-sm font-medium ${
              toast.type === 'ok' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
            }`}>
              {toast.type === 'ok' ? '✅' : '❌'} {toast.text}
            </div>
          )}

          {/* Section 1: Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Selecionar Propostas e Dias
            </label>

            {loadingData ? (
              <p className="text-sm text-gray-400">A carregar...</p>
            ) : propostas.length === 0 ? (
              <p className="text-sm text-gray-400 italic">Não há projetos por faturar.</p>
            ) : (
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                {propostas.map((p, pi) => {
                  if (p.id === null) return (
                    <div key={pi} className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 opacity-50 last:border-0">
                      <input type="checkbox" disabled className="w-4 h-4 flex-shrink-0" />
                      <span className="text-sm text-gray-500">{p.nome} — ID não encontrado</span>
                    </div>
                  );

                  const estado = propostaEstado(p);
                  const expanded = expandedPropostas.has(p.id);
                  const totalProposta = p.dias.reduce((s, d) => s + d.total, 0);
                  const totalSelecionadoProposta = p.dias
                    .filter(d => selectedDias.has(d.dia_filmagem_id))
                    .reduce((s, d) => s + d.total, 0);

                  return (
                    <div key={p.id} className={`border-b border-gray-100 last:border-0 ${estado !== 'none' ? 'bg-brand-50/40' : ''}`}>
                      <div className="flex items-center gap-3 px-4 py-3">
                        <IndeterminateCheckbox
                          checked={estado === 'all'}
                          indeterminate={estado === 'some'}
                          onChange={() => toggleProposta(p)}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-800 truncate">{p.nome}</p>
                          {p.dias.length > 0 && (
                            <p className="text-xs text-gray-400 mt-0.5">
                              {p.dias.length} dia{p.dias.length > 1 ? 's' : ''}
                              {' · '}
                              {fmtDatePopup(p.dias[0].data)}
                              {p.dias.length > 1 && ` … ${fmtDatePopup(p.dias[p.dias.length - 1].data)}`}
                            </p>
                          )}
                        </div>
                        <div className="text-right flex-shrink-0 min-w-[90px]">
                          {estado !== 'none' && totalSelecionadoProposta > 0 && (
                            <p className="text-sm font-bold text-brand-700">{fmtEurPopup(totalSelecionadoProposta)}</p>
                          )}
                          {totalProposta > 0 && (
                            <p className={`text-xs ${estado !== 'none' ? 'text-gray-400' : 'text-gray-500'}`}>
                              {estado !== 'none' ? 'de ' : ''}{fmtEurPopup(totalProposta)}
                            </p>
                          )}
                        </div>
                        {p.dias.length > 0 && (
                          <button
                            type="button"
                            onClick={() => toggleExpand(p.id!)}
                            className="text-gray-400 hover:text-gray-600 transition ml-1 flex-shrink-0"
                          >
                            <svg className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
                              fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                          </button>
                        )}
                      </div>

                      {/* Expanded days */}
                      {expanded && p.dias.length > 0 && (
                        <div className="border-t border-gray-100 bg-white">
                          {p.dias.map((d, di) => {
                            const checked = selectedDias.has(d.dia_filmagem_id);
                            return (
                              <label
                                key={d.dia_filmagem_id}
                                className={`flex items-center gap-3 pl-10 pr-4 py-2.5 cursor-pointer transition
                                  ${di < p.dias.length - 1 ? 'border-b border-gray-50' : ''}
                                  ${checked ? 'bg-brand-50' : 'hover:bg-gray-50'}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleDia(d.dia_filmagem_id)}
                                  className="w-3.5 h-3.5 accent-brand-600 flex-shrink-0"
                                />
                                <div className="flex-1 min-w-0">
                                  <span className="text-sm text-gray-700">{fmtDatePopup(d.data)}</span>
                                  {d.horas_extra > 0 && (
                                    <span className="text-xs text-gray-400 ml-2">
                                      + {d.horas_extra}h × {fmtEurPopup(d.valor_hora_extra)}
                                    </span>
                                  )}
                                </div>
                                <div className="text-right flex-shrink-0 min-w-[80px]">
                                  {d.cachet > 0 && (
                                    <p className="text-xs text-gray-500">cachet: {fmtEurPopup(d.cachet)}</p>
                                  )}
                                  {d.total > 0 && (
                                    <p className={`text-sm font-semibold ${checked ? 'text-brand-700' : 'text-gray-600'}`}>
                                      {fmtEurPopup(d.total)}
                                    </p>
                                  )}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 2: Summary */}
          <div className="bg-gray-50 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-gray-700">Resumo do Email</h3>

            {semEmail && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-2 text-sm text-yellow-700">
                ⚠️ Este agenciado não tem email registado
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 text-sm">
              <span className="text-gray-500">Propostas:</span>
              <span className="font-medium text-gray-800">{numDias > 0 ? nomesPropostasSelecionadas() : '—'}</span>

              <span className="text-gray-500">Dias selecionados:</span>
              <span className="font-medium text-gray-800">{numDias}</span>

              <span className="text-gray-500">Total a receber:</span>
              <span className="font-bold text-brand-700">{numDias > 0 ? fmtEurPopup(total) : '—'}</span>

              <span className="text-gray-500">Email destino:</span>
              <span className="font-medium text-gray-800">{agenciadoEmail || '—'}</span>
            </div>
          </div>

          {/* Send button */}
          <div className="flex justify-end gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition"
            >
              Cancelar
            </button>
            <button
              onClick={handleSend}
              disabled={sending || numDias === 0 || semEmail}
              className="px-6 py-2 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {sending ? 'A enviar...' : 'Enviar Email'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Helper Components ───────────────────────────────────────────────────────

function HabilidadeSection({ titulo, items, cor }: { titulo: string; items: string[]; cor: string }) {
  const cores: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-700',
    pink: 'bg-pink-100 text-pink-700',
    green: 'bg-green-100 text-green-700',
    red: 'bg-red-100 text-red-700',
    yellow: 'bg-yellow-100 text-yellow-700',
    purple: 'bg-brand-100 text-brand-700',
  };

  return (
    <div>
      <h3 className="text-sm font-medium text-gray-500 uppercase mb-3">{titulo}</h3>
      {items?.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item, i) => (
            <span key={i} className={`px-3 py-1 rounded-full text-sm font-medium ${cores[cor]}`}>
              {item}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-gray-400 text-sm">Nenhuma registada</p>
      )}
      
    </div>
  );
}