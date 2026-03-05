'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { agenciadosAPI, MEDIA_BASE } from '@/lib/api';
import Link from 'next/link';
import PermissionGate from '@/components/PermissionGate';
import { useSelection } from '@/hooks/useSelection';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Etiqueta { id: number; nome: string }
interface TrabalhoRealizado { id: number; descricao: string }

interface Agenciado {
  id: number;
  numeracao: number;
  nome_completo: string;
  nome_artistico: string;
  idade: number | null;
  genero: string;
  email: string;
  telemovel: string;
  foto_perfil: string | null;
  composite: string | null;
  localidade: string;
  estado: string;
  status: string;
  etiquetas: Etiqueta[];
  trabalhos_realizados: TrabalhoRealizado[];
}

interface FilterState {
  genero: string;
  estado: string;
  etnia: string;
  departamento: string;
  camisa: string;
  casaco: string;
  calca: string;
  cor_olhos: string;
  cor_cabelo: string;
  tipo_cabelo: string;
  tem_tattoo: string;
  tem_piercing: string;
  nacionalidade: string;
  altura_min: string;
  altura_max: string;
  idade_min: string;
  idade_max: string;
  desportos: string[];
  idiomas: string[];
  musica: string[];
  dancas: string[];
  lutas: string[];
  outras_habilidades: string[];
}

const DEFAULT_FILTERS: FilterState = {
  genero: '', estado: '', etnia: '', departamento: '',
  camisa: '', casaco: '', calca: '',
  cor_olhos: '', cor_cabelo: '', tipo_cabelo: '',
  tem_tattoo: '', tem_piercing: '',
  nacionalidade: '',
  altura_min: '', altura_max: '',
  idade_min: '', idade_max: '',
  desportos: [], idiomas: [], musica: [], dancas: [], lutas: [], outras_habilidades: [],
};

// ─── Constants ────────────────────────────────────────────────────────────────

const ORDERING_OPTIONS = [
  { value: '', label: 'Padrão' },
  { value: 'nome_artistico', label: 'Nome A → Z' },
  { value: '-nome_artistico', label: 'Nome Z → A' },
  { value: '-data_inscricao', label: 'Inscrição (mais recente)' },
  { value: 'data_inscricao', label: 'Inscrição (mais antiga)' },
  { value: '-numeracao', label: 'Número (↓)' },
  { value: 'numeracao', label: 'Número (↑)' },
  { value: '-idade', label: 'Idade (↓)' },
  { value: 'idade', label: 'Idade (↑)' },
  { value: '-altura', label: 'Altura (↓)' },
  { value: 'altura', label: 'Altura (↑)' },
];

const ESTADO_LABELS: Record<string, string> = {
  disponivel: 'Disponível', indisponivel: 'Indisponível', rescindido: 'Rescindido',
  apagado: 'Apagado', fazer_contacto: 'Fazer Contacto', necessita_aprovacao: 'Necessita de Aprovação',
};
const ESTADO_COLORS: Record<string, string> = {
  disponivel: 'bg-green-100 text-green-700', indisponivel: 'bg-yellow-100 text-yellow-700',
  rescindido: 'bg-red-100 text-red-700', apagado: 'bg-gray-100 text-gray-500',
  fazer_contacto: 'bg-blue-100 text-blue-700', necessita_aprovacao: 'bg-orange-100 text-orange-700',
};

const PAGE_SIZE = 20;

// ─── Skill options ────────────────────────────────────────────────────────────

const SKILL_IDIOMAS = ['Inglês','Português (PT)','Português (BR)','Espanhol','Francês','Mandarim','Alemão','Italiano','Japonês','Russo','Ucraniano','Grego','Hindi','Bengali','Árabe','Turco','Polaco','Criolo','Romeno','Holandês','Coreano','Noroeguês','Punjabi','Thailandês'];
const SKILL_DANCAS = ['Africana','Árabe','Ballet','Breakdance','Contemporânea','De Rua','Dança do Ventre','Fit dance','Flamenco','Forró','Funk','Hip Hop','Kizomba','Merengue','Oriental','Pole dance','Samba','Sapateado','Tango','Zouk','Zumba'];
const SKILL_DESPORTOS = ['Andebol','Atletismo','Badminton','Basquetebol','Bilhar','Bodyboard','Corrida','Crossfit','Futsal','Futebol','Futevólei','Ginastica Acrobatica','Ginástica Artística','Ginastica Rítmica','Golf','Hóquei','Kitesurf','Mergulho livre','Natação','Padel','Patinagem','Pilates','Ténis de Mesa','Polo Aquatico','Remo','Rugby','Patinagem no Gelo','Skate','Ski','Mergulho Snorkel','Snowboard','Squash','Stand Up Pddle','Surf','Ténis','Ténis de Praia','Tiro com Arco','Triatlo','Trotinete','Vela','Voleibol','Wakeboard','Windsurf','Yoga'];
const SKILL_LUTAS = ['Boxe','Esgrima','Judo','Kickbox','Kong Fu','Muay Thai','Taekwondo','Capoeira','Jiu-jitsu','Karate','Krav Maga','MMA','Sumo','Tai chi chuan'];
const SKILL_MUSICA = ['Cantor/a','Acordeão','Agogô','Atabaque','Bandolim','Banjo','Bateria','Berimbau','Caixa','Castanhola','Cavaquinho','Chocalho','Clarinete','Flauta','Flauta transversal','Flautim','Harmonica','Gaita de Foles','Guitarra','Harpa','Lira','Órgão','Piano','Pífaro','Pratos','Repenique','Concertina','Saxofone','Tambor','Tamborim','Teclado','Timbalão de chão','Triângulo','Trombeta','Trombone','Trompa','Trompete','Tuba','Ukelele','Viola','Guitarra clássica','Violino','Violoncelo','Zabumba'];
const SKILL_OUTRAS = ['Ator / Atriz','Bowling','Contorcionismo','Cospe-fogo','Forcado','Malabarista','Nadador salvador','Mágico','Palhaço'];

// ─── Helper ───────────────────────────────────────────────────────────────────

function photoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `${MEDIA_BASE}${url}`;
  return url;
}

function activeFilterCount(f: FilterState): number {
  return Object.values(f).filter(v => Array.isArray(v) ? v.length > 0 : v !== '').length;
}

// ─── Select helper ────────────────────────────────────────────────────────────

function Sel({
  label, value, onChange, options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className={`px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-400 outline-none bg-white ${value === '' ? 'text-gray-500' : 'text-gray-900'}`}
      >
        <option value="">Todos</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function TextIn({
  label, value, onChange, placeholder,
}: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
      <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder ?? ''}
        className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-400 outline-none"
      />
    </div>
  );
}

function RangeIn({
  label, minVal, maxVal, onMinChange, onMaxChange, unit,
}: {
  label: string; minVal: string; maxVal: string;
  onMinChange: (v: string) => void; onMaxChange: (v: string) => void; unit?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">
        {label}{unit ? ` (${unit})` : ''}
      </label>
      <div className="flex gap-1.5 items-center">
        <input
          type="number"
          value={minVal}
          onChange={e => onMinChange(e.target.value)}
          placeholder="Mín"
          className="w-full px-2 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-400 outline-none"
        />
        <span className="text-gray-400 text-xs flex-shrink-0">–</span>
        <input
          type="number"
          value={maxVal}
          onChange={e => onMaxChange(e.target.value)}
          placeholder="Máx"
          className="w-full px-2 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-400 outline-none"
        />
      </div>
    </div>
  );
}

function MultiCheckFilter({
  label, options, selected, onChange,
}: {
  label: string; options: string[]; selected: string[]; onChange: (vals: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const wrapperRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as Node;
      if (!wrapperRef.current?.contains(target) && !dropdownRef.current?.contains(target)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const handleOpen = () => {
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setDropdownStyle({
        position: 'fixed',
        top: rect.bottom + 4,
        left: rect.left,
        width: Math.max(rect.width, 224),
        zIndex: 9999,
      });
    }
    setOpen(v => !v);
  };

  const toggle = (val: string) =>
    onChange(selected.includes(val) ? selected.filter(v => v !== val) : [...selected, val]);

  const dropdown = open ? createPortal(
    <div
      ref={dropdownRef}
      style={dropdownStyle}
      className="bg-white border border-gray-200 rounded-lg shadow-lg max-h-52 overflow-y-auto p-1.5"
    >
      {options.map(opt => (
        <label key={opt} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-gray-50 cursor-pointer text-sm text-gray-700">
          <input
            type="checkbox"
            checked={selected.includes(opt)}
            onChange={() => toggle(opt)}
            className="w-3.5 h-3.5 accent-brand-600 flex-shrink-0"
          />
          <span className="leading-tight">{opt}</span>
        </label>
      ))}
    </div>,
    document.body,
  ) : null;

  return (
    <div ref={wrapperRef} className="flex flex-col gap-1">
      <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
      <button
        ref={btnRef}
        type="button"
        onClick={handleOpen}
        className={`px-3 py-2 border rounded-lg text-sm text-left focus:ring-2 focus:ring-brand-400 outline-none flex items-center justify-between gap-2 ${
          selected.length > 0
            ? 'border-brand-400 bg-brand-50 text-brand-700'
            : 'border-gray-200 bg-white text-gray-500'
        }`}
      >
        <span className="truncate">
          {selected.length === 0 ? 'Todos' : selected.join(', ')}
        </span>
        {selected.length > 0 && (
          <span className="bg-brand-600 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 font-bold">
            {selected.length}
          </span>
        )}
      </button>
      {dropdown}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AgenciadosPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [agenciados, setAgenciados] = useState<Agenciado[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Search & order (top bar — applied immediately on button/ordering change)
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [ordering, setOrdering] = useState('');

  // Advanced filters (pending until "Pesquisar")
  const [pending, setPending] = useState<FilterState>(DEFAULT_FILTERS);
  const [applied, setApplied] = useState<FilterState>(DEFAULT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);

  // Seleção de agenciados para email
  const { selectedIds, selectAllRef, toggleSelect, toggleSelectAll, clearSelection, syncIndeterminate, pageSelectionState } = useSelection();

  // Pagination
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const activeCount = activeFilterCount(applied);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  const loadAgenciados = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const params: Record<string, string | number> = { page };
      if (ordering) params.ordering = ordering;
      if (appliedSearch) params.search = appliedSearch;
      // Advanced filters
      const f = applied;
      if (f.genero) params.genero = f.genero;
      if (f.estado) params.estado = f.estado;
      if (f.etnia) params.etnia = f.etnia;
      if (f.departamento) params.departamento = f.departamento;
      if (f.camisa) params.camisa = f.camisa;
      if (f.casaco) params.casaco = f.casaco;
      if (f.calca) params.calca = f.calca;
      if (f.cor_olhos) params.cor_olhos = f.cor_olhos;
      if (f.cor_cabelo) params.cor_cabelo = f.cor_cabelo;
      if (f.tipo_cabelo) params.tipo_cabelo = f.tipo_cabelo;
      if (f.tem_tattoo) params.tem_tattoo = f.tem_tattoo;
      if (f.tem_piercing) params.tem_piercing = f.tem_piercing;
      if (f.nacionalidade) params.nacionalidade = f.nacionalidade;
      if (f.altura_min) params.altura_min = f.altura_min;
      if (f.altura_max) params.altura_max = f.altura_max;
      if (f.idade_min) params.idade_min = f.idade_min;
      if (f.idade_max) params.idade_max = f.idade_max;
      if (f.desportos.length) params.desportos = f.desportos.join(',');
      if (f.idiomas.length) params.idiomas = f.idiomas.join(',');
      if (f.musica.length) params.musica = f.musica.join(',');
      if (f.dancas.length) params.dancas = f.dancas.join(',');
      if (f.lutas.length) params.lutas = f.lutas.join(',');
      if (f.outras_habilidades.length) params.outras_habilidades = f.outras_habilidades.join(',');

      const data = await agenciadosAPI.getAll(params);
      if (data.results !== undefined) {
        setAgenciados(data.results);
        setTotalCount(data.count);
        setHasNext(!!data.next);
        setHasPrev(!!data.previous);
      } else {
        setAgenciados(data);
        setTotalCount(data.length);
        setHasNext(false);
        setHasPrev(false);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingData(false);
    }
  }, [user, page, ordering, appliedSearch, applied]);

  useEffect(() => { loadAgenciados(); }, [loadAgenciados]);

  // Apply search + advanced filters
  const handleSearch = () => {
    setAppliedSearch(searchInput);
    setApplied(pending);
    setPage(1);
  };
  const handleKeyDown = (e: React.KeyboardEvent) => { if (e.key === 'Enter') handleSearch(); };

  // Ordering: immediate
  const handleOrdering = (val: string) => { setOrdering(val); setPage(1); };

  // Clear all advanced filters
  const handleClearFilters = () => {
    setPending(DEFAULT_FILTERS);
    setApplied(DEFAULT_FILTERS);
    setPage(1);
  };

  // Seleção
  const pageIds = agenciados.map(a => a.id);
  const { allPageSelected, somePageSelected } = pageSelectionState(pageIds);

  useEffect(() => { syncIndeterminate(pageIds); }, [somePageSelected, allPageSelected]);

  const setF = (key: keyof FilterState) => (val: string) =>
    setPending(prev => ({ ...prev, [key]: val }));

  const setFA = (key: keyof FilterState) => (vals: string[]) =>
    setPending(prev => ({ ...prev, [key]: vals }));

  // Constrói os params dos filtros actuais para enviar ao endpoint de email
  const buildFilterParams = () => {
    const params: Record<string, string | number> = {};
    if (appliedSearch) params.search = appliedSearch;
    if (ordering) params.ordering = ordering;
    const f = applied;
    if (f.genero) params.genero = f.genero;
    if (f.estado) params.estado = f.estado;
    if (f.etnia) params.etnia = f.etnia;
    if (f.departamento) params.departamento = f.departamento;
    if (f.camisa) params.camisa = f.camisa;
    if (f.casaco) params.casaco = f.casaco;
    if (f.calca) params.calca = f.calca;
    if (f.cor_olhos) params.cor_olhos = f.cor_olhos;
    if (f.cor_cabelo) params.cor_cabelo = f.cor_cabelo;
    if (f.tipo_cabelo) params.tipo_cabelo = f.tipo_cabelo;
    if (f.tem_tattoo) params.tem_tattoo = f.tem_tattoo;
    if (f.tem_piercing) params.tem_piercing = f.tem_piercing;
    if (f.nacionalidade) params.nacionalidade = f.nacionalidade;
    if (f.altura_min) params.altura_min = f.altura_min;
    if (f.altura_max) params.altura_max = f.altura_max;
    if (f.idade_min) params.idade_min = f.idade_min;
    if (f.idade_max) params.idade_max = f.idade_max;
    if (f.desportos.length) params.desportos = f.desportos.join(',');
    if (f.idiomas.length) params.idiomas = f.idiomas.join(',');
    if (f.musica.length) params.musica = f.musica.join(',');
    if (f.dancas.length) params.dancas = f.dancas.join(',');
    if (f.lutas.length) params.lutas = f.lutas.join(',');
    if (f.outras_habilidades.length) params.outras_habilidades = f.outras_habilidades.join(',');
    return params;
  };

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center text-gray-400">A carregar...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-3">
              <Link href="/dashboard"><img src="/logo.jpg" alt="Estoril Models" className="h-10 object-contain" /></Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">Agenciados</span>
            </div>
            <PermissionGate modulo="agenciados" acao="criar">
              <Link
                href="/inscricao"
                className="bg-white text-brand-600 px-4 py-2 rounded-lg hover:bg-white/90 transition text-sm font-medium"
              >
                + Novo Agenciado
              </Link>
            </PermissionGate>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* ── Filter bar ── */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 mb-6 overflow-hidden">

          {/* Top row */}
          <div className="flex gap-3 flex-wrap p-4">
            <input
              type="text"
              placeholder="Pesquisar por nome, email..."
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 min-w-48 px-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-400 outline-none"
            />

            {/* Ordenar */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 whitespace-nowrap">Ordenar por</span>
              <select
                value={ordering}
                onChange={e => handleOrdering(e.target.value)}
                className={`px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-400 outline-none bg-white ${ordering === '' ? 'text-gray-500' : 'text-gray-900'}`}
              >
                {ORDERING_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            {/* Toggle filtros avançados */}
            <button
              onClick={() => setShowFilters(v => !v)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition ${
                showFilters || activeCount > 0
                  ? 'border-brand-400 text-brand-700 bg-brand-50'
                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4 2A1 1 0 017 21v-7.586L3.293 6.707A1 1 0 013 6V4z" />
              </svg>
              Filtros
              {activeCount > 0 && (
                <span className="bg-brand-600 text-white text-[11px] w-5 h-5 rounded-full flex items-center justify-center font-bold">
                  {activeCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setShowEmailModal(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 hover:border-gray-300 transition"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              Enviar Email
              {selectedIds.size > 0 && (
                <span className="bg-brand-600 text-white text-[11px] px-1.5 py-0.5 rounded-full leading-none">
                  {selectedIds.size}
                </span>
              )}
            </button>

            <button
              onClick={handleSearch}
              className="bg-brand-600 text-white px-5 py-2 rounded-lg hover:bg-brand-700 transition text-sm font-medium"
            >
              Pesquisar
            </button>
          </div>

          {/* Advanced filter panel */}
          {showFilters && (
            <div className="border-t border-gray-100 px-4 pt-4 pb-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mb-4">
                <Sel label="Estado" value={pending.estado} onChange={setF('estado')} options={[
                  { value: 'disponivel', label: 'Disponível' },
                  { value: 'indisponivel', label: 'Indisponível' },
                  { value: 'rescindido', label: 'Rescindido' },
                  { value: 'fazer_contacto', label: 'Fazer Contacto' },
                  { value: 'necessita_aprovacao', label: 'Necessita Aprovação' },
                  { value: 'apagado', label: 'Apagado' },
                ]} />

                <Sel label="Género" value={pending.genero} onChange={setF('genero')} options={[
                  { value: 'Masculino', label: 'Masculino' },
                  { value: 'Feminino', label: 'Feminino' },
                  { value: 'Nao-binario', label: 'Não-binário' },
                ]} />

                <Sel label="Etnia" value={pending.etnia} onChange={setF('etnia')} options={[
                  { value: 'Caucasiano', label: 'Caucasiano' },
                  { value: 'Africano', label: 'Africano' },
                  { value: 'Latino', label: 'Latino' },
                  { value: 'Asiatico', label: 'Asiático' },
                  { value: 'Indiano_Medio_Oriente', label: 'Indiano / Médio Oriente' },
                ]} />

                <Sel label="Departamento" value={pending.departamento} onChange={setF('departamento')} options={[
                  { value: 'Figuração', label: 'Figuração' },
                  { value: 'Figuração Especial', label: 'Figuração Especial' },
                  { value: 'Real People', label: 'Real People' },
                  { value: 'Atores', label: 'Atores' },
                ]} />

                <Sel label="Camisa" value={pending.camisa} onChange={setF('camisa')} options={
                  ['XXS','XS','S','M','L','XL','XXL','XXXL'].map(v => ({ value: v, label: v }))
                } />

                <Sel label="Casaco" value={pending.casaco} onChange={setF('casaco')} options={
                  ['XXS','XS','S','M','L','XL','XXL','XXXL'].map(v => ({ value: v, label: v }))
                } />

                <Sel label="Calça" value={pending.calca} onChange={setF('calca')} options={
                  ['34','36','38','40','42','44','46','48','50','52','54+'].map(v => ({ value: v, label: v }))
                } />

                <Sel label="Cor dos Olhos" value={pending.cor_olhos} onChange={setF('cor_olhos')} options={
                  ['Azuis','Castanhos','Cinzentos','Mel','Verdes','Pretos'].map(v => ({ value: v, label: v }))
                } />

                <Sel label="Cor do Cabelo" value={pending.cor_cabelo} onChange={setF('cor_cabelo')} options={
                  ['Branco','Careca','Castanho','Colorido','Grisalho','Loiro','Preto','Ruivo','Vermelho'].map(v => ({ value: v, label: v }))
                } />

                <Sel label="Tipo de Cabelo" value={pending.tipo_cabelo} onChange={setF('tipo_cabelo')} options={[
                  { value: 'Afro', label: 'Afro' },
                  { value: 'Careca', label: 'Careca' },
                  { value: 'Encaracolado', label: 'Encaracolado' },
                  { value: 'Liso', label: 'Liso' },
                  { value: 'Ondulado', label: 'Ondulado' },
                  { value: 'Rastas', label: 'Rastas' },
                  { value: 'Trancas', label: 'Tranças' },
                ]} />

                <Sel label="Tattoo" value={pending.tem_tattoo} onChange={setF('tem_tattoo')} options={[
                  { value: 'true', label: 'Com tattoo' },
                  { value: 'false', label: 'Sem tattoo' },
                ]} />

                <Sel label="Piercing" value={pending.tem_piercing} onChange={setF('tem_piercing')} options={[
                  { value: 'true', label: 'Com piercing' },
                  { value: 'false', label: 'Sem piercing' },
                ]} />

                <TextIn
                  label="Nacionalidade"
                  value={pending.nacionalidade}
                  onChange={setF('nacionalidade')}
                  placeholder="ex: Portugal"
                />

                <RangeIn
                  label="Idade"
                  unit="anos"
                  minVal={pending.idade_min}
                  maxVal={pending.idade_max}
                  onMinChange={setF('idade_min')}
                  onMaxChange={setF('idade_max')}
                />

                <RangeIn
                  label="Altura"
                  unit="cm"
                  minVal={pending.altura_min}
                  maxVal={pending.altura_max}
                  onMinChange={setF('altura_min')}
                  onMaxChange={setF('altura_max')}
                />
              </div>

              {/* Habilidades */}
              <div className="border-t border-gray-100 pt-4 mb-4">
                <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-3">Habilidades</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                  <MultiCheckFilter
                    label="Desportos"
                    options={SKILL_DESPORTOS}
                    selected={pending.desportos}
                    onChange={setFA('desportos')}
                  />
                  <MultiCheckFilter
                    label="Idiomas"
                    options={SKILL_IDIOMAS}
                    selected={pending.idiomas}
                    onChange={setFA('idiomas')}
                  />
                  <MultiCheckFilter
                    label="Música"
                    options={SKILL_MUSICA}
                    selected={pending.musica}
                    onChange={setFA('musica')}
                  />
                  <MultiCheckFilter
                    label="Dança"
                    options={SKILL_DANCAS}
                    selected={pending.dancas}
                    onChange={setFA('dancas')}
                  />
                  <MultiCheckFilter
                    label="Artes Marciais"
                    options={SKILL_LUTAS}
                    selected={pending.lutas}
                    onChange={setFA('lutas')}
                  />
                  <MultiCheckFilter
                    label="Outras Habilidades"
                    options={SKILL_OUTRAS}
                    selected={pending.outras_habilidades}
                    onChange={setFA('outras_habilidades')}
                  />
                </div>
              </div>

              {/* Actions inside panel */}
              <div className="flex gap-3 justify-end border-t border-gray-100 pt-3">
                {activeCount > 0 && (
                  <button
                    onClick={handleClearFilters}
                    className="text-sm text-gray-500 hover:text-red-500 transition px-4 py-2 rounded-lg border border-gray-200 hover:border-red-200"
                  >
                    Limpar filtros
                  </button>
                )}
                <button
                  onClick={handleSearch}
                  className="bg-brand-600 text-white px-6 py-2 rounded-lg hover:bg-brand-700 transition text-sm font-medium"
                >
                  Aplicar filtros
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Header count */}
        <div className="flex justify-between items-center mb-5">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-base font-semibold text-gray-700">
              {loadingData
                ? 'A carregar...'
                : `${totalCount.toLocaleString('pt-PT')} agenciado${totalCount !== 1 ? 's' : ''}`
              }
              {activeCount > 0 && (
                <span className="ml-2 text-xs text-brand-600 font-normal">
                  ({activeCount} filtro{activeCount !== 1 ? 's' : ''} activo{activeCount !== 1 ? 's' : ''})
                </span>
              )}
            </h2>

            {agenciados.length > 0 && (
              <label className="flex items-center gap-1.5 text-sm text-gray-500 cursor-pointer select-none">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allPageSelected}
                  onChange={() => toggleSelectAll(pageIds)}
                  className="w-4 h-4 accent-brand-600 cursor-pointer"
                />
                Seleccionar página
              </label>
            )}

            {selectedIds.size > 0 && (
              <span className="flex items-center gap-2 text-sm text-brand-700 font-medium bg-brand-50 px-3 py-1 rounded-full border border-brand-200">
                {selectedIds.size} seleccionado{selectedIds.size !== 1 ? 's' : ''}
                <button
                  onClick={clearSelection}
                  className="text-brand-400 hover:text-brand-700 transition"
                  title="Limpar seleção"
                >
                  ✕
                </button>
              </span>
            )}
          </div>

          {totalPages > 1 && (
            <span className="text-sm text-gray-400">Pág. {page} / {totalPages}</span>
          )}
        </div>

        {/* Grid */}
        {loadingData ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-100 p-5 h-36 animate-pulse flex gap-4">
                <div className="w-20 h-20 rounded-full bg-gray-100 flex-shrink-0" />
                <div className="flex-1 space-y-2.5 pt-1">
                  <div className="h-4 bg-gray-100 rounded w-2/3" />
                  <div className="h-3 bg-gray-100 rounded w-1/3" />
                  <div className="h-3 bg-gray-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : agenciados.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-gray-400 text-lg mb-4">Nenhum agenciado encontrado</p>
            {activeCount > 0 && (
              <button
                onClick={handleClearFilters}
                className="text-sm text-brand-600 hover:underline"
              >
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {agenciados.map(ag => (
                <AgenciadoCard
                  key={ag.id}
                  agenciado={ag}
                  selected={selectedIds.has(ag.id)}
                  onToggle={() => toggleSelect(ag.id)}
                />
              ))}
            </div>
            {totalPages > 1 && (
              <Pagination
                page={page} totalPages={totalPages}
                hasNext={hasNext} hasPrev={hasPrev}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </div>

      {showEmailModal && (
        <EmailModal
          recipientCount={selectedIds.size > 0 ? selectedIds.size : totalCount}
          selectedIds={selectedIds.size > 0 ? Array.from(selectedIds) : undefined}
          onClose={() => setShowEmailModal(false)}
        />
      )}
    </div>
  );
}

// ─── Card ─────────────────────────────────────────────────────────────────────

function AgenciadoCard({
  agenciado, selected, onToggle,
}: {
  agenciado: Agenciado;
  selected: boolean;
  onToggle: () => void;
}) {
  const foto = photoUrl(agenciado.foto_perfil);
  const composite = photoUrl(agenciado.composite);
  const inicial = (agenciado.nome_artistico || agenciado.nome_completo || '?')[0].toUpperCase();
  const estadoLabel = ESTADO_LABELS[agenciado.estado] ?? agenciado.estado ?? '';
  const estadoColor = ESTADO_COLORS[agenciado.estado] ?? 'bg-gray-100 text-gray-500';

  return (
    <div
      className={`rounded-xl border shadow-sm hover:shadow-md transition-all duration-200 p-5 flex gap-3 ${
        selected
          ? 'border-brand-400 bg-brand-50/40'
          : 'bg-white border-gray-100'
      }`}
    >
      {/* Checkbox de seleção */}
      <div className="flex items-start pt-1 flex-shrink-0">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          onClick={e => e.stopPropagation()}
          className="w-4 h-4 accent-brand-600 cursor-pointer rounded"
        />
      </div>

      <div className="flex-shrink-0">
        {foto
          ? <img src={foto} alt="" className="w-20 h-20 rounded-full object-cover border border-gray-100" />
          : (
            <div className="w-20 h-20 rounded-full bg-brand-100 flex items-center justify-center border border-brand-200">
              <span className="text-brand-600 font-bold text-2xl">{inicial}</span>
            </div>
          )}
      </div>

      <div className="flex-1 min-w-0">
        {/* Nome + estado */}
        <div className="flex items-start justify-between gap-2 mb-1">
          <Link href={`/dashboard/agenciados/${agenciado.id}`} className="group min-w-0">
            <h3 className="font-bold text-gray-900 text-[15px] leading-tight group-hover:text-brand-600 transition-colors truncate">
              {agenciado.nome_artistico || agenciado.nome_completo}
            </h3>
          </Link>
          {estadoLabel && (
            <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium whitespace-nowrap flex-shrink-0 ${estadoColor}`}>
              {estadoLabel}
            </span>
          )}
        </div>

        {/* Meta */}
        <div className="flex gap-3 text-xs text-gray-400 mb-2.5">
          {agenciado.idade != null && <span>{agenciado.idade} anos</span>}
          {agenciado.localidade && <span className="truncate">📍 {agenciado.localidade}</span>}
        </div>

        {/* Etiquetas */}
        {agenciado.etiquetas?.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-1.5">
            {agenciado.etiquetas.slice(0, 5).map(e => (
              <span key={e.id} className="bg-brand-50 text-brand-700 text-[11px] px-2 py-0.5 rounded-full border border-brand-100 leading-tight">
                {e.nome}
              </span>
            ))}
            {agenciado.etiquetas.length > 5 && (
              <span className="text-[11px] text-gray-400 py-0.5">+{agenciado.etiquetas.length - 5}</span>
            )}
          </div>
        )}

        {/* Trabalhos */}
        {agenciado.trabalhos_realizados?.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-2.5">
            {agenciado.trabalhos_realizados.slice(0, 3).map(t => (
              <span key={t.id} className="bg-gray-100 text-gray-600 text-[11px] px-2 py-0.5 rounded-full leading-tight">
                {t.descricao}
              </span>
            ))}
            {agenciado.trabalhos_realizados.length > 3 && (
              <span className="text-[11px] text-gray-400 py-0.5">+{agenciado.trabalhos_realizados.length - 3}</span>
            )}
          </div>
        )}

        {/* Contactos */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
          {agenciado.email && (
            <a href={`mailto:${agenciado.email}`} className="hover:text-brand-600 transition-colors truncate max-w-44">
              ✉ {agenciado.email}
            </a>
          )}
          {agenciado.telemovel && (
            <a href={`tel:${agenciado.telemovel}`} className="hover:text-brand-600 transition-colors whitespace-nowrap">
              📞 {agenciado.telemovel}
            </a>
          )}
          {composite && (
            <a href={composite} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-600 border border-indigo-200 px-2 py-0.5 rounded-full hover:bg-indigo-100 transition-colors whitespace-nowrap font-medium">
              🖼 Composite
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Pagination ───────────────────────────────────────────────────────────────

function Pagination({
  page, totalPages, hasNext, hasPrev, onPageChange,
}: {
  page: number; totalPages: number; hasNext: boolean; hasPrev: boolean;
  onPageChange: (p: number) => void;
}) {
  const btn = 'px-3 py-2 rounded-lg border border-gray-400 text-sm text-gray-700 font-medium transition hover:bg-gray-100 hover:border-gray-500 disabled:opacity-30 disabled:cursor-not-allowed';
  const active = 'bg-brand-600 text-white border-brand-600 hover:bg-brand-700 hover:border-brand-700';

  let start = Math.max(1, page - 3);
  const end = Math.min(totalPages, start + 6);
  start = Math.max(1, end - 6);
  const pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);

  return (
    <div className="flex justify-center items-center gap-1.5 mt-10 flex-wrap">
      <button onClick={() => onPageChange(1)} disabled={page === 1} className={btn} title="Primeira">«</button>
      <button onClick={() => onPageChange(page - 1)} disabled={!hasPrev} className={btn}>‹ Anterior</button>

      {start > 1 && <>
        <button onClick={() => onPageChange(1)} className={btn}>1</button>
        {start > 2 && <span className="px-1 text-gray-400 text-sm">…</span>}
      </>}

      {pages.map(n => (
        <button key={n} onClick={() => onPageChange(n)} className={`${btn} ${n === page ? active : ''}`}>{n}</button>
      ))}

      {end < totalPages && <>
        {end < totalPages - 1 && <span className="px-1 text-gray-400 text-sm">…</span>}
        <button onClick={() => onPageChange(totalPages)} className={btn}>{totalPages}</button>
      </>}

      <button onClick={() => onPageChange(page + 1)} disabled={!hasNext} className={btn}>Seguinte ›</button>
      <button onClick={() => onPageChange(totalPages)} disabled={page === totalPages} className={btn} title="Última">»</button>
    </div>
  );
}

// ─── Email Modal ──────────────────────────────────────────────────────────────

function EmailModal({
  recipientCount,
  selectedIds,
  onClose,
}: {
  recipientCount: number;
  selectedIds?: number[];
  onClose: () => void;
}) {
  const [assunto, setAssunto] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ type: 'success' | 'partial' | 'error'; msg: string } | null>(null);

  const isSelection = selectedIds && selectedIds.length > 0;

  const handleSend = async () => {
    if (!assunto.trim() || !mensagem.trim()) return;
    setSending(true);
    setResult(null);
    try {
      const data = await agenciadosAPI.enviarEmail(
        assunto.trim(),
        mensagem.trim(),
        isSelection ? selectedIds : undefined,
      );
      if (data.erros > 0 && data.enviados > 0) {
        setResult({ type: 'partial', msg: `Enviado para ${data.enviados} de ${data.total} agenciados — ${data.erros} com erro` });
      } else if (data.erros > 0 && data.enviados === 0) {
        setResult({ type: 'error', msg: `Falha no envio para todos os ${data.total} agenciados.` });
      } else {
        setResult({ type: 'success', msg: `Email enviado para ${data.enviados} agenciado${data.enviados !== 1 ? 's' : ''}` });
        setTimeout(() => onClose(), 2000);
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      const msg = axiosErr?.response?.data?.error ?? 'Erro ao enviar email. Tenta novamente.';
      setResult({ type: 'error', msg });
    } finally {
      setSending(false);
    }
  };

  const handleBackdrop = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  const resultStyles = {
    success: 'bg-green-50 border border-green-200 text-green-700',
    partial: 'bg-yellow-50 border border-yellow-200 text-yellow-700',
    error: 'bg-red-50 border border-red-200 text-red-700',
  };
  const resultIcons = { success: '✓', partial: '⚠', error: '✕' };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={handleBackdrop}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-brand-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <h2 className="text-base font-bold text-gray-900">Enviar Email</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 flex flex-col gap-4">
          {/* Destinatários */}
          <div className="flex items-center gap-2 bg-brand-50 border border-brand-100 rounded-lg px-4 py-2.5">
            <svg className="w-4 h-4 text-brand-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="text-sm text-brand-700">
              Será enviado a{' '}
              <strong>{recipientCount.toLocaleString('pt-PT')}</strong>{' '}
              agenciado{recipientCount !== 1 ? 's' : ''}{' '}
              {isSelection ? 'seleccionado' : 'com os filtros actuais'}{recipientCount !== 1 && isSelection ? 's' : ''}
            </span>
          </div>

          {/* Assunto */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Assunto</label>
            <input
              type="text"
              value={assunto}
              onChange={e => setAssunto(e.target.value)}
              placeholder="Assunto do email..."
              disabled={sending || result?.type === 'success'}
              className="px-4 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-brand-400 outline-none disabled:bg-gray-50 disabled:text-gray-400"
            />
          </div>

          {/* Mensagem */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Mensagem</label>
            <textarea
              value={mensagem}
              onChange={e => setMensagem(e.target.value)}
              placeholder="Escreve a tua mensagem aqui..."
              rows={7}
              disabled={sending || result?.type === 'success'}
              className="px-4 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-brand-400 outline-none resize-none disabled:bg-gray-50 disabled:text-gray-400"
            />
          </div>

          {/* Resultado */}
          {result && (
            <div className={`flex items-start gap-2 px-4 py-3 rounded-lg text-sm ${resultStyles[result.type]}`}>
              <span>{resultIcons[result.type]}</span>
              <span>{result.msg}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-100">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition font-medium"
          >
            {result?.type === 'success' ? 'Fechar' : 'Cancelar'}
          </button>
          {result?.type !== 'success' && (
            <button
              onClick={handleSend}
              disabled={sending || !assunto.trim() || !mensagem.trim()}
              className="px-5 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {sending && (
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
              )}
              {sending ? 'A enviar...' : 'Enviar Email'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
