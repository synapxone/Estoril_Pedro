'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { propostasAPI } from '@/lib/api';
import Link from 'next/link';

// ─── Types ───────────────────────────────────────────────────────────────────

interface DiaForm {
  data_filmagem: string;
  cachet_agenciado: string;
  cachet_em: string;
  cachet_crowd: string;
  cachet_crowd_em: string;
  tipo: string;
  cachet_nota: string;
}

interface PropostaForm {
  nome: string;
  produtora: string;
  descricao: string;
  estado: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function emptyDia(): DiaForm {
  return {
    data_filmagem: '',
    cachet_agenciado: '',
    cachet_em: '',
    cachet_crowd: '',
    cachet_crowd_em: '',
    tipo: '',
    cachet_nota: '',
  };
}

const ESTADOS = [
  { value: 'aguardar_inf', label: 'Aguardar INF Filmagem' },
  { value: 'aguardar_selecao', label: 'Aguardar Seleção' },
  { value: 'em_producao', label: 'Em Produção' },
  { value: 'faturado', label: 'Faturado' },
  { value: 'fecho_enviado', label: 'Fecho Enviado' },
  { value: 'filmagem_concluida', label: 'Filmagem Concluída' },
  { value: 'pago_concluido', label: 'Pago / Concluído' },
  { value: 'sem_selecionados', label: 'Sem Selecionados' },
];

// ─── Component ───────────────────────────────────────────────────────────────

export default function NovaPropostaPage() {
  const { user } = useAuth();
  const router = useRouter();

  const [form, setForm] = useState<PropostaForm>({
    nome: '',
    produtora: '',
    descricao: '',
    estado: 'aguardar_inf',
  });

  const [dias, setDias] = useState<DiaForm[]>([emptyDia()]);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // ── Proposta form handlers ──────────────────────────────────────────────

  function handleFormChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  }

  // ── Dia handlers ───────────────────────────────────────────────────────

  function handleDiaChange(index: number, field: keyof DiaForm, value: string) {
    setDias((prev) => prev.map((d, i) => (i === index ? { ...d, [field]: value } : d)));
  }

  function addDia() {
    setDias((prev) => [...prev, emptyDia()]);
  }

  function removeDia(index: number) {
    setDias((prev) => prev.filter((_, i) => i !== index));
  }

  function moveDia(index: number, direction: 'up' | 'down') {
    const newDias = [...dias];
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= newDias.length) return;
    [newDias[index], newDias[target]] = [newDias[target], newDias[index]];
    setDias(newDias);
  }

  // ── Submit ─────────────────────────────────────────────────────────────

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    // Validate
    const newErrors: Record<string, string> = {};
    if (!form.nome.trim()) newErrors.nome = 'O nome é obrigatório.';
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSubmitting(true);
    try {
      // 1. Create proposta
      const proposta = await propostasAPI.create({
        nome: form.nome.trim(),
        produtora: form.produtora.trim(),
        descricao: form.descricao.trim(),
        estado: form.estado,
      });

      // 2. Create each dia de filmagem (unlimited)
      const diasComDados = dias.filter((d) =>
        d.data_filmagem || d.cachet_agenciado || d.cachet_em || d.cachet_crowd || d.cachet_crowd_em || d.tipo || d.cachet_nota
      );

      for (let i = 0; i < diasComDados.length; i++) {
        const dia = diasComDados[i];
        const payload: Record<string, string | number> = {
          numero_dia: i + 1,
        };
        if (dia.data_filmagem) payload.data_filmagem = dia.data_filmagem;
        if (dia.cachet_agenciado) payload.cachet_agenciado = parseFloat(dia.cachet_agenciado);
        if (dia.cachet_em) payload.cachet_em = parseFloat(dia.cachet_em);
        if (dia.cachet_crowd) payload.cachet_crowd = parseFloat(dia.cachet_crowd);
        if (dia.cachet_crowd_em) payload.cachet_crowd_em = parseFloat(dia.cachet_crowd_em);
        if (dia.tipo) payload.tipo = dia.tipo.trim();
        if (dia.cachet_nota) payload.cachet_nota = dia.cachet_nota.trim();

        await propostasAPI.addDiaFilmagem(proposta.id, payload);
      }

      router.push('/dashboard/propostas');
    } catch (err: unknown) {
      console.error('Erro ao criar proposta:', err);
      const axiosErr = err as { response?: { data?: Record<string, unknown> } };
      const detail = axiosErr?.response?.data;
      if (detail && typeof detail === 'object') {
        const fieldErrors: Record<string, string> = {};
        for (const [k, v] of Object.entries(detail)) {
          fieldErrors[k] = Array.isArray(v) ? v.join(' ') : String(v);
        }
        setErrors(fieldErrors);
      } else {
        setErrors({ _global: 'Erro ao criar proposta. Tente novamente.' });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-4">
              <Link href="/dashboard">
                <img src="/logo.jpg" alt="Logo" className="h-10 object-contain" />
              </Link>
              <span className="text-white/40">/</span>
              <Link href="/dashboard/propostas" className="text-white/80 hover:text-white transition">
                Propostas
              </Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">Nova Proposta</span>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <form onSubmit={handleSubmit} noValidate>

          {/* Global error */}
          {errors._global && (
            <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
              {errors._global}
            </div>
          )}

          {/* ── Informação Básica ─────────────────────────────────────────── */}
          <section className="bg-white rounded-xl shadow p-6 mb-6">
            <h2 className="text-lg font-bold text-gray-800 mb-5 pb-2 border-b border-gray-100">
              Informação da Proposta
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Nome */}
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nome <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="nome"
                  value={form.nome}
                  onChange={handleFormChange}
                  placeholder="Ex: 2025_PINGO DOCE"
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent transition ${
                    errors.nome ? 'border-red-400 bg-red-50' : 'border-gray-300'
                  }`}
                />
                {errors.nome && <p className="mt-1 text-sm text-red-500">{errors.nome}</p>}
              </div>

              {/* Produtora */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Produtora</label>
                <input
                  type="text"
                  name="produtora"
                  value={form.produtora}
                  onChange={handleFormChange}
                  placeholder="Ex: 78 FILMS"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                />
              </div>

              {/* Estado */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
                <select
                  name="estado"
                  value={form.estado}
                  onChange={handleFormChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                >
                  {ESTADOS.map((e) => (
                    <option key={e.value} value={e.value}>{e.label}</option>
                  ))}
                </select>
              </div>

              {/* Descrição */}
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Descrição</label>
                <textarea
                  name="descricao"
                  value={form.descricao}
                  onChange={handleFormChange}
                  rows={3}
                  placeholder="Notas ou descrição adicional..."
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent resize-none"
                />
              </div>
            </div>
          </section>

          {/* ── Dias de Filmagem ──────────────────────────────────────────── */}
          <section className="bg-white rounded-xl shadow p-6 mb-6">
            <div className="flex items-center justify-between mb-5 pb-2 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-800">
                Dias de Filmagem
                <span className="ml-2 text-sm font-normal text-gray-400">({dias.length} {dias.length === 1 ? 'dia' : 'dias'})</span>
              </h2>
              <button
                type="button"
                onClick={addDia}
                className="inline-flex items-center gap-1.5 bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 transition text-sm font-medium"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Adicionar Dia
              </button>
            </div>

            {dias.length === 0 ? (
              <div className="text-center py-10 text-gray-400">
                <p className="text-sm">Nenhum dia adicionado.</p>
                <button
                  type="button"
                  onClick={addDia}
                  className="mt-3 text-brand-600 hover:text-brand-800 text-sm font-medium underline"
                >
                  Adicionar primeiro dia
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {dias.map((dia, index) => (
                  <DiaCard
                    key={index}
                    index={index}
                    total={dias.length}
                    dia={dia}
                    onChange={handleDiaChange}
                    onRemove={removeDia}
                    onMove={moveDia}
                  />
                ))}
              </div>
            )}

            {dias.length > 0 && (
              <button
                type="button"
                onClick={addDia}
                className="mt-4 w-full py-2.5 border-2 border-dashed border-gray-300 rounded-lg text-gray-400 hover:border-brand-400 hover:text-brand-600 transition text-sm font-medium"
              >
                + Adicionar Dia de Filmagem
              </button>
            )}
          </section>

          {/* ── Actions ───────────────────────────────────────────────────── */}
          <div className="flex items-center justify-end gap-4">
            <Link
              href="/dashboard/propostas"
              className="px-6 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition font-medium"
            >
              Cancelar
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="px-8 py-2.5 bg-brand-600 text-white rounded-lg hover:bg-brand-700 transition font-medium disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                  </svg>
                  A criar...
                </>
              ) : (
                'Criar Proposta'
              )}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}

// ─── DiaCard ─────────────────────────────────────────────────────────────────

interface DiaCardProps {
  index: number;
  total: number;
  dia: DiaForm;
  onChange: (index: number, field: keyof DiaForm, value: string) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, dir: 'up' | 'down') => void;
}

function DiaCard({ index, total, dia, onChange, onRemove, onMove }: DiaCardProps) {
  const n = index + 1;

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between bg-gray-50 px-4 py-2.5 border-b border-gray-200">
        <span className="text-sm font-semibold text-gray-700">
          Dia {n}
          {dia.data_filmagem && (
            <span className="ml-2 font-normal text-gray-400">
              — {new Date(dia.data_filmagem + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' })}
            </span>
          )}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onMove(index, 'up')}
            disabled={index === 0}
            className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed rounded"
            title="Mover para cima"
          >
            ▲
          </button>
          <button
            type="button"
            onClick={() => onMove(index, 'down')}
            disabled={index === total - 1}
            className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed rounded"
            title="Mover para baixo"
          >
            ▼
          </button>
          <button
            type="button"
            onClick={() => onRemove(index)}
            className="ml-1 p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition"
            title="Remover dia"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {/* Data */}
        <div className="col-span-2 sm:col-span-1">
          <label className="block text-xs font-medium text-gray-500 mb-1">Data de Filmagem</label>
          <input
            type="date"
            value={dia.data_filmagem}
            onChange={(e) => onChange(index, 'data_filmagem', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent"
          />
        </div>

        {/* Tipo */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Tipo</label>
          <input
            type="text"
            value={dia.tipo}
            onChange={(e) => onChange(index, 'tipo', e.target.value)}
            placeholder="Ex: SEGURO"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent"
          />
        </div>

        {/* Cachet Agenciado */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Cachet Agenciado (€)</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={dia.cachet_agenciado}
            onChange={(e) => onChange(index, 'cachet_agenciado', e.target.value)}
            placeholder="0"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent"
          />
        </div>

        {/* Cachet EM */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Cachet EM (€)</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={dia.cachet_em}
            onChange={(e) => onChange(index, 'cachet_em', e.target.value)}
            placeholder="0"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent"
          />
        </div>

        {/* Cachet Crowd */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Cachet Crowd (€)</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={dia.cachet_crowd}
            onChange={(e) => onChange(index, 'cachet_crowd', e.target.value)}
            placeholder="0"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent"
          />
        </div>

        {/* Cachet Crowd EM */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Cachet Crowd EM (€)</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={dia.cachet_crowd_em}
            onChange={(e) => onChange(index, 'cachet_crowd_em', e.target.value)}
            placeholder="0"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent"
          />
        </div>

        {/* Notas */}
        <div className="col-span-2 sm:col-span-3 lg:col-span-4">
          <label className="block text-xs font-medium text-gray-500 mb-1">Notas do dia</label>
          <textarea
            value={dia.cachet_nota}
            onChange={(e) => onChange(index, 'cachet_nota', e.target.value)}
            rows={2}
            placeholder="Observações, instruções especiais..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent resize-none"
          />
        </div>
      </div>
    </div>
  );
}
