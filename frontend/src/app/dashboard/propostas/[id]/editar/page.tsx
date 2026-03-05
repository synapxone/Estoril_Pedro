'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { propostasAPI, diasFilmagemAPI, agenciadosAPI, horasExtraAPI, MEDIA_BASE } from '@/lib/api';
import Link from 'next/link';
import { useSelection } from '@/hooks/useSelection';

// ─── Types ───────────────────────────────────────────────────────────────────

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
  etiquetas: { id: number; nome: string }[];
  trabalhos_realizados: { id: number; descricao: string }[];
}

interface FilterState {
  genero: string; estado: string; etnia: string; departamento: string;
  camisa: string; casaco: string; calca: string;
  cor_olhos: string; cor_cabelo: string; tipo_cabelo: string;
  tem_tattoo: string; tem_piercing: string; nacionalidade: string;
  altura_min: string; altura_max: string; idade_min: string; idade_max: string;
  desportos: string[]; idiomas: string[]; musica: string[];
  dancas: string[]; lutas: string[]; outras_habilidades: string[];
}

const DEFAULT_FILTERS: FilterState = {
  genero: '', estado: '', etnia: '', departamento: '',
  camisa: '', casaco: '', calca: '',
  cor_olhos: '', cor_cabelo: '', tipo_cabelo: '',
  tem_tattoo: '', tem_piercing: '', nacionalidade: '',
  altura_min: '', altura_max: '', idade_min: '', idade_max: '',
  desportos: [], idiomas: [], musica: [], dancas: [], lutas: [], outras_habilidades: [],
};

// ─── Skill options ────────────────────────────────────────────────────────────

const SKILL_IDIOMAS = ['Inglês','Português (PT)','Português (BR)','Espanhol','Francês','Mandarim','Alemão','Italiano','Japonês','Russo','Ucraniano','Grego','Hindi','Bengali','Árabe','Turco','Polaco','Criolo','Romeno','Holandês','Coreano','Noroeguês','Punjabi','Thailandês'];
const SKILL_DANCAS = ['Africana','Árabe','Ballet','Breakdance','Contemporânea','De Rua','Dança do Ventre','Fit dance','Flamenco','Forró','Funk','Hip Hop','Kizomba','Merengue','Oriental','Pole dance','Samba','Sapateado','Tango','Zouk','Zumba'];
const SKILL_DESPORTOS = ['Andebol','Atletismo','Badminton','Basquetebol','Bilhar','Bodyboard','Corrida','Crossfit','Futsal','Futebol','Futevólei','Ginastica Acrobatica','Ginástica Artística','Ginastica Rítmica','Golf','Hóquei','Kitesurf','Mergulho livre','Natação','Padel','Patinagem','Pilates','Ténis de Mesa','Polo Aquatico','Remo','Rugby','Patinagem no Gelo','Skate','Ski','Mergulho Snorkel','Snowboard','Squash','Stand Up Pddle','Surf','Ténis','Ténis de Praia','Tiro com Arco','Triatlo','Trotinete','Vela','Voleibol','Wakeboard','Windsurf','Yoga'];
const SKILL_LUTAS = ['Boxe','Esgrima','Judo','Kickbox','Kong Fu','Muay Thai','Taekwondo','Capoeira','Jiu-jitsu','Karate','Krav Maga','MMA','Sumo','Tai chi chuan'];
const SKILL_MUSICA = ['Cantor/a','Acordeão','Agogô','Atabaque','Bandolim','Banjo','Bateria','Berimbau','Caixa','Castanhola','Cavaquinho','Chocalho','Clarinete','Flauta','Flauta transversal','Flautim','Harmonica','Gaita de Foles','Guitarra','Harpa','Lira','Órgão','Piano','Pífaro','Pratos','Repenique','Concertina','Saxofone','Tambor','Tamborim','Teclado','Timbalão de chão','Triângulo','Trombeta','Trombone','Trompa','Trompete','Tuba','Ukelele','Viola','Guitarra clássica','Violino','Violoncelo','Zabumba'];
const SKILL_OUTRAS = ['Ator / Atriz','Bowling','Contorcionismo','Cospe-fogo','Forcado','Malabarista','Nadador salvador','Mágico','Palhaço'];

interface HoraExtraEntry {
  id: number;
  user_info: number;
  user_info_nome: string;
  numero_horas_extra: number;
  valor_hora_extra: number;
  valor_total: number;
}

interface DiaEdit {
  _key: string;
  id?: number;
  _deleted: boolean;
  _changed: boolean;
  numero_dia: number;
  data_filmagem: string;
  cachet_agenciado: string;
  cachet_em: string;
  cachet_crowd: string;
  cachet_crowd_em: string;
  tipo: string;
  cachet_nota: string;
  pre_selecao_list: string[];
  escolhidos_list: string[];
  foi_list: string[];
  crowds_list: string[];
  backups_list: string[];
  horas_extra_agenciados: HoraExtraEntry[];
  horas_extra_crowds: HoraExtraEntry[];
}

interface DiaFilmagemAPI {
  id: number;
  numero_dia: number;
  data_filmagem: string | null;
  cachet_agenciado: string | null;
  cachet_em: string | null;
  cachet_crowd: string | null;
  cachet_crowd_em: string | null;
  tipo: string | null;
  cachet_nota: string | null;
  agenciados_pre_selecao: string | null;
  agenciados_escolhidos: string | null;
  agenciados_foi: string | null;
  crowds_lista: string | null;
  backups: string | null;
  horas_extra_agenciados: HoraExtraEntry[];
  horas_extra_crowds: HoraExtraEntry[];
}

interface DiaFilmagemPayload {
  [key: string]: string | number | null;
  numero_dia: number;
  tipo: string;
  cachet_nota: string;
  agenciados_pre_selecao: string;
  agenciados_escolhidos: string;
  agenciados_foi: string;
  crowds_lista: string;
  backups: string;
  data_filmagem: string | null;
  cachet_agenciado: number | null;
  cachet_em: number | null;
  cachet_crowd: number | null;
  cachet_crowd_em: number | null;
}

interface PropostaForm {
  nome: string;
  produtora: string;
  descricao: string;
  estado: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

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

const BROWSER_PAGE_SIZE = 20;

// ─── Helpers ──────────────────────────────────────────────────────────────────

let keyCounter = 0;
const nextKey = () => `dia-${++keyCounter}`;

function parseList(s: string | null | undefined): string[] {
  if (!s) return [];
  const seen = new Set<string>();
  return s.split(',').map(e => e.trim()).filter(e => {
    if (!e || seen.has(e)) return false;
    seen.add(e);
    return true;
  });
}

function serializeList(list: string[]): string {
  return list.join(', ');
}

function emptyDia(overrides: Partial<DiaEdit> = {}): DiaEdit {
  return {
    _key: nextKey(),
    _deleted: false,
    _changed: false,
    numero_dia: 0,
    data_filmagem: '',
    cachet_agenciado: '',
    cachet_em: '',
    cachet_crowd: '',
    cachet_crowd_em: '',
    tipo: '',
    cachet_nota: '',
    pre_selecao_list: [],
    escolhidos_list: [],
    foi_list: [],
    crowds_list: [],
    backups_list: [],
    horas_extra_agenciados: [],
    horas_extra_crowds: [],
    ...overrides,
  };
}

function photoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `${MEDIA_BASE}${url}`;
  return url;
}

function activeFilterCount(f: FilterState): number {
  return Object.values(f).filter(v => Array.isArray(v) ? v.length > 0 : v !== '').length;
}

// ─── Filter helpers ───────────────────────────────────────────────────────────

function Sel({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className={`px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-400 outline-none bg-white ${value === '' ? 'text-gray-500' : 'text-gray-900'}`}>
        <option value="">Todos</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function TextIn({ label, value, onChange, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
      <input type="text" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder ?? ''}
        className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-400 outline-none" />
    </div>
  );
}

function RangeIn({ label, minVal, maxVal, onMinChange, onMaxChange, unit }: {
  label: string; minVal: string; maxVal: string;
  onMinChange: (v: string) => void; onMaxChange: (v: string) => void; unit?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">
        {label}{unit ? ` (${unit})` : ''}
      </label>
      <div className="flex gap-1.5 items-center">
        <input type="number" value={minVal} onChange={e => onMinChange(e.target.value)} placeholder="Mín"
          className="w-full px-2 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-400 outline-none" />
        <span className="text-gray-400 text-xs flex-shrink-0">–</span>
        <input type="number" value={maxVal} onChange={e => onMaxChange(e.target.value)} placeholder="Máx"
          className="w-full px-2 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-400 outline-none" />
      </div>
    </div>
  );
}

function MultiCheckFilter({ label, options, selected, onChange }: {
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
          <input type="checkbox" checked={selected.includes(opt)} onChange={() => toggle(opt)}
            className="w-3.5 h-3.5 accent-brand-600 flex-shrink-0" />
          <span className="leading-tight">{opt}</span>
        </label>
      ))}
    </div>,
    document.body,
  ) : null;

  return (
    <div ref={wrapperRef} className="flex flex-col gap-1">
      <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
      <button ref={btnRef} type="button" onClick={handleOpen}
        className={`px-3 py-2 border rounded-lg text-sm text-left focus:ring-2 focus:ring-brand-400 outline-none flex items-center justify-between gap-2 ${
          selected.length > 0 ? 'border-brand-400 bg-brand-50 text-brand-700' : 'border-gray-200 bg-white text-gray-500'
        }`}>
        <span className="truncate">{selected.length === 0 ? 'Todos' : selected.join(', ')}</span>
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

// ─── Main component ───────────────────────────────────────────────────────────

export default function EditarPropostaPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [form, setForm] = useState<PropostaForm>({ nome: '', produtora: '', descricao: '', estado: 'aguardar_inf' });
  const [dias, setDias] = useState<DiaEdit[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [emailToName, setEmailToName] = useState<Map<string, string>>(new Map());
  const [identifierToId, setIdentifierToId] = useState<Map<string, number>>(new Map());

  useEffect(() => { if (!loading && !user) router.push('/login'); }, [user, loading, router]);

  useEffect(() => { if (user && id) load(); }, [user, id]);

  // Resolve emails → artistic names via API (batched parallel requests)
  const resolveParticipantNames = useCallback(async (emails: string[]) => {
    const unique = [...new Set(emails)].filter(Boolean).slice(0, 100);
    if (unique.length === 0) return;
    const nameUpdates = new Map<string, string>();
    const idUpdates = new Map<string, number>();
    const BATCH = 5;
    for (let i = 0; i < unique.length; i += BATCH) {
      const batch = unique.slice(i, i + BATCH);
      await Promise.all(batch.map(async (email) => {
        try {
          const data = await agenciadosAPI.getAll({ search: email, page: 1 });
          const results: Agenciado[] = data.results ?? data;
          const ag = results.find((a: Agenciado) => a.email === email);
          if (ag) {
            nameUpdates.set(email, ag.nome_artistico || ag.nome_completo || email);
            idUpdates.set(email, ag.id);
          }
        } catch {}
      }));
    }
    if (nameUpdates.size > 0) {
      setEmailToName(prev => {
        const next = new Map(prev);
        nameUpdates.forEach((name, email) => next.set(email, name));
        return next;
      });
    }
    if (idUpdates.size > 0) {
      setIdentifierToId(prev => {
        const next = new Map(prev);
        idUpdates.forEach((id, email) => next.set(email, id));
        return next;
      });
    }
  }, []);

  const handleNameMapUpdate = useCallback((updates: Map<string, string>) => {
    setEmailToName(prev => {
      const next = new Map(prev);
      updates.forEach((name, email) => next.set(email, name));
      return next;
    });
  }, []);

  const handleIdMapUpdate = useCallback((updates: Map<string, number>) => {
    setIdentifierToId(prev => {
      const next = new Map(prev);
      updates.forEach((id, identifier) => next.set(identifier, id));
      return next;
    });
  }, []);

  const load = async () => {
    try {
      const data = await propostasAPI.getById(id);
      setForm({ nome: data.nome || '', produtora: data.produtora || '', descricao: data.descricao || '', estado: data.estado || 'aguardar_inf' });
      const parsedDias = (data.dias_filmagem ?? [] as DiaFilmagemAPI[])
        .sort((a: DiaFilmagemAPI, b: DiaFilmagemAPI) => a.numero_dia - b.numero_dia)
        .map((d: DiaFilmagemAPI) => emptyDia({
          id: d.id,
          numero_dia: d.numero_dia,
          data_filmagem: d.data_filmagem ?? '',
          cachet_agenciado: d.cachet_agenciado ?? '',
          cachet_em: d.cachet_em ?? '',
          cachet_crowd: d.cachet_crowd ?? '',
          cachet_crowd_em: d.cachet_crowd_em ?? '',
          tipo: d.tipo ?? '',
          cachet_nota: d.cachet_nota ?? '',
          pre_selecao_list: parseList(d.agenciados_pre_selecao),
          escolhidos_list: parseList(d.agenciados_escolhidos),
          foi_list: parseList(d.agenciados_foi),
          crowds_list: parseList(d.crowds_lista),
          backups_list: parseList(d.backups),
          horas_extra_agenciados: d.horas_extra_agenciados ?? [],
          horas_extra_crowds: d.horas_extra_crowds ?? [],
          _changed: false,
        }));
      setDias(parsedDias);
      // Resolve names for all participant emails already stored
      const allEmails = parsedDias.flatMap((d: DiaEdit) => [...d.pre_selecao_list, ...d.escolhidos_list, ...d.foi_list, ...d.crowds_list, ...d.backups_list]);
      if (allEmails.length > 0) resolveParticipantNames(allEmails);
    } catch {
      setErrors({ _global: 'Erro ao carregar proposta.' });
    } finally {
      setLoadingData(false);
    }
  };

  // ── Handlers ──────────────────────────────────────────────────────────────

  function handleFormChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  }

  const handleDiaChange = useCallback((key: string, field: string, value: string) => {
    setDias(prev => prev.map(d => d._key === key ? { ...d, [field]: value, _changed: !!d.id } : d));
  }, []);

  function addDia() { setDias(prev => [...prev, emptyDia()]); }

  function removeDia(key: string) {
    setDias(prev => prev.reduce<DiaEdit[]>((acc, d) => {
      if (d._key !== key) { acc.push(d); return acc; }
      if (d.id) acc.push({ ...d, _deleted: true });
      return acc;
    }, []));
  }

  function moveDia(key: string, dir: 'up' | 'down') {
    setDias(prev => {
      const visible = prev.filter(d => !d._deleted);
      const idx = visible.findIndex(d => d._key === key);
      const target = dir === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= visible.length) return prev;
      const newVisible = [...visible];
      [newVisible[idx], newVisible[target]] = [newVisible[target], newVisible[idx]];
      return [...newVisible, ...prev.filter(d => d._deleted)];
    });
  }

  // ── Participant management ────────────────────────────────────────────────

  function addToPreSelecao(dayKey: string, emails: string[]) {
    setDias(prev => prev.map(d => {
      if (d._key !== dayKey) return d;
      const existing = new Set(d.pre_selecao_list);
      const toAdd = emails.filter(e => !existing.has(e) && !d.escolhidos_list.includes(e));
      if (toAdd.length === 0) return d;
      return { ...d, pre_selecao_list: [...d.pre_selecao_list, ...toAdd], _changed: !!d.id };
    }));
  }

  function removeFromPre(dayKey: string, email: string) {
    setDias(prev => prev.map(d =>
      d._key !== dayKey ? d : { ...d, pre_selecao_list: d.pre_selecao_list.filter(e => e !== email), _changed: !!d.id }
    ));
  }

  function moveToEscolhidos(dayKey: string, email: string) {
    setDias(prev => prev.map(d => {
      if (d._key !== dayKey) return d;
      if (d.escolhidos_list.includes(email)) return d;
      return {
        ...d,
        escolhidos_list: [...d.escolhidos_list, email],
        _changed: !!d.id,
      };
    }));
  }

  function moveAllToEscolhidos(dayKey: string) {
    setDias(prev => prev.map(d => {
      if (d._key !== dayKey) return d;
      const combined = [...d.escolhidos_list];
      for (const e of d.pre_selecao_list) { if (!combined.includes(e)) combined.push(e); }
      return { ...d, escolhidos_list: combined, _changed: !!d.id };
    }));
  }

  function removeFromEscolhidos(dayKey: string, email: string) {
    setDias(prev => prev.map(d =>
      d._key !== dayKey ? d : { ...d, escolhidos_list: d.escolhidos_list.filter(e => e !== email), _changed: !!d.id }
    ));
  }

  function addToFoi(dayKey: string, email: string) {
    setDias(prev => prev.map(d => {
      if (d._key !== dayKey) return d;
      if (d.foi_list.includes(email)) return d;
      return { ...d, foi_list: [...d.foi_list, email], _changed: !!d.id };
    }));
  }

  function removeFromFoi(dayKey: string, email: string) {
    setDias(prev => prev.map(d =>
      d._key !== dayKey ? d : { ...d, foi_list: d.foi_list.filter(e => e !== email), _changed: !!d.id }
    ));
  }

  function addToBackups(dayKey: string, emails: string[]) {
    setDias(prev => prev.map(d => {
      if (d._key !== dayKey) return d;
      const existing = new Set(d.backups_list);
      const toAdd = emails.filter(e => !existing.has(e));
      if (toAdd.length === 0) return d;
      return { ...d, backups_list: [...d.backups_list, ...toAdd], _changed: !!d.id };
    }));
  }

  function removeFromBackups(dayKey: string, email: string) {
    setDias(prev => prev.map(d =>
      d._key !== dayKey ? d : { ...d, backups_list: d.backups_list.filter(e => e !== email), _changed: !!d.id }
    ));
  }

  function addToCrowds(dayKey: string, emails: string[]) {
    setDias(prev => prev.map(d => {
      if (d._key !== dayKey) return d;
      const existing = new Set(d.crowds_list);
      const toAdd = emails.filter(e => !existing.has(e));
      if (toAdd.length === 0) return d;
      return { ...d, crowds_list: [...d.crowds_list, ...toAdd], _changed: !!d.id };
    }));
  }

  function removeFromCrowds(dayKey: string, email: string) {
    setDias(prev => prev.map(d =>
      d._key !== dayKey ? d : { ...d, crowds_list: d.crowds_list.filter(e => e !== email), _changed: !!d.id }
    ));
  }

  // ── Horas Extra ───────────────────────────────────────────────────────────

  async function handleAddAgenciadoHoraExtra(dayKey: string, diaId: number, userId: number, numHoras: number, valorHora: number) {
    const data = await diasFilmagemAPI.addAgenciadoHoraExtra(diaId, {
      user_info: userId,
      numero_horas_extra: numHoras,
      valor_hora_extra: valorHora,
    });
    setDias(prev => prev.map(d => {
      if (d._key !== dayKey) return d;
      const exists = d.horas_extra_agenciados.find(h => h.user_info === userId);
      const updated = exists
        ? d.horas_extra_agenciados.map(h => h.user_info === userId ? data : h)
        : [...d.horas_extra_agenciados, data];
      return { ...d, horas_extra_agenciados: updated };
    }));
  }

  async function handleRemoveAgenciadoHoraExtra(dayKey: string, horaExtraId: number) {
    await horasExtraAPI.deleteAgenciado(horaExtraId);
    setDias(prev => prev.map(d =>
      d._key !== dayKey ? d : { ...d, horas_extra_agenciados: d.horas_extra_agenciados.filter(h => h.id !== horaExtraId) }
    ));
  }

  async function handleAddCrowdHoraExtra(dayKey: string, diaId: number, userId: number, numHoras: number, valorHora: number) {
    const data = await diasFilmagemAPI.addCrowdHoraExtra(diaId, {
      user_info: userId,
      numero_horas_extra: numHoras,
      valor_hora_extra: valorHora,
    });
    setDias(prev => prev.map(d => {
      if (d._key !== dayKey) return d;
      const exists = d.horas_extra_crowds.find(h => h.user_info === userId);
      const updated = exists
        ? d.horas_extra_crowds.map(h => h.user_info === userId ? data : h)
        : [...d.horas_extra_crowds, data];
      return { ...d, horas_extra_crowds: updated };
    }));
  }

  async function handleRemoveCrowdHoraExtra(dayKey: string, horaExtraId: number) {
    await horasExtraAPI.deleteCrowd(horaExtraId);
    setDias(prev => prev.map(d =>
      d._key !== dayKey ? d : { ...d, horas_extra_crowds: d.horas_extra_crowds.filter(h => h.id !== horaExtraId) }
    ));
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const newErrors: Record<string, string> = {};
    if (!form.nome.trim()) newErrors.nome = 'O nome é obrigatório.';
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }

    setSubmitting(true);
    try {
      await propostasAPI.update(id, {
        nome: form.nome.trim(),
        produtora: form.produtora.trim(),
        descricao: form.descricao.trim(),
        estado: form.estado,
      });

      for (const dia of dias.filter(d => d._deleted && d.id)) {
        await diasFilmagemAPI.delete(dia.id!);
      }

      const activeDias = dias.filter(d => !d._deleted);
      for (let i = 0; i < activeDias.length; i++) {
        const dia = activeDias[i];
        const payload: DiaFilmagemPayload = {
          numero_dia: i + 1,
          tipo: dia.tipo,
          cachet_nota: dia.cachet_nota,
          agenciados_pre_selecao: serializeList(dia.pre_selecao_list),
          agenciados_escolhidos: serializeList(dia.escolhidos_list),
          agenciados_foi: serializeList(dia.foi_list),
          crowds_lista: serializeList(dia.crowds_list),
          backups: serializeList(dia.backups_list),
          data_filmagem: dia.data_filmagem || null,
          cachet_agenciado: dia.cachet_agenciado ? parseFloat(dia.cachet_agenciado) : null,
          cachet_em: dia.cachet_em ? parseFloat(dia.cachet_em) : null,
          cachet_crowd: dia.cachet_crowd ? parseFloat(dia.cachet_crowd) : null,
          cachet_crowd_em: dia.cachet_crowd_em ? parseFloat(dia.cachet_crowd_em) : null,
        };

        if (dia.id) {
          await diasFilmagemAPI.update(dia.id, payload);
        } else {
          await propostasAPI.addDiaFilmagem(id, payload);
        }
      }

      router.push(`/dashboard/propostas/${id}`);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: unknown } };
      const detail = axiosErr?.response?.data;
      if (detail && typeof detail === 'object' && !Array.isArray(detail)) {
        const fieldErrors: Record<string, string> = {};
        for (const [k, v] of Object.entries(detail as Record<string, unknown>)) {
          fieldErrors[k] = Array.isArray(v) ? v.join(' ') : String(v);
        }
        setErrors(fieldErrors);
      } else {
        setErrors({ _global: 'Erro ao guardar proposta. Tente novamente.' });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center">A carregar...</div>;
  if (loadingData) return <div className="min-h-screen flex items-center justify-center">A carregar proposta...</div>;

  const activeDias = dias.filter(d => !d._deleted);
  const deletedCount = dias.filter(d => d._deleted && d.id).length;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-2 text-sm">
              <Link href="/dashboard"><img src="/logo.jpg" alt="Logo" className="h-10 object-contain" /></Link>
              <span className="text-white/40">/</span>
              <Link href="/dashboard/propostas" className="text-white/70 hover:text-white">Propostas</Link>
              <span className="text-white/40">/</span>
              <Link href={`/dashboard/propostas/${id}`} className="text-white/70 hover:text-white truncate max-w-xs">
                {form.nome || '…'}
              </Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">Editar</span>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <form onSubmit={handleSubmit} noValidate>

          {errors._global && (
            <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{errors._global}</div>
          )}

          {/* ── Informação da Proposta ─────────────────────────────────── */}
          <section className="bg-white rounded-xl shadow p-6 mb-6">
            <h2 className="text-base font-bold text-gray-800 mb-5 pb-2 border-b border-gray-100">Informação da Proposta</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Nome <span className="text-red-500">*</span></label>
                <input type="text" name="nome" value={form.nome} onChange={handleFormChange}
                  className={`w-full px-4 py-2 border rounded-lg text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent ${errors.nome ? 'border-red-400 bg-red-50' : 'border-gray-300'}`} />
                {errors.nome && <p className="mt-1 text-sm text-red-500">{errors.nome}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Produtora</label>
                <input type="text" name="produtora" value={form.produtora} onChange={handleFormChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
                <select name="estado" value={form.estado} onChange={handleFormChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent">
                  {ESTADOS.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Descrição</label>
                <textarea name="descricao" value={form.descricao} onChange={handleFormChange} rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent resize-none" />
              </div>
            </div>
          </section>

          {/* ── Dias de Filmagem ──────────────────────────────────────── */}
          <section className="bg-white rounded-xl shadow p-6 mb-6">
            <div className="flex items-center justify-between mb-5 pb-2 border-b border-gray-100">
              <h2 className="text-base font-bold text-gray-800">
                Dias de Filmagem
                <span className="ml-2 text-sm font-normal text-gray-400">
                  ({activeDias.length} {activeDias.length === 1 ? 'dia' : 'dias'}
                  {deletedCount > 0 && <span className="text-red-400"> · {deletedCount} a remover</span>})
                </span>
              </h2>
              <button type="button" onClick={addDia}
                className="inline-flex items-center gap-1.5 bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 transition text-sm font-medium">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Adicionar Dia
              </button>
            </div>

            {activeDias.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <p className="text-sm">Nenhum dia activo.</p>
                <button type="button" onClick={addDia} className="mt-2 text-brand-600 text-sm underline">Adicionar dia</button>
              </div>
            ) : (
              <div className="space-y-4">
                {activeDias.map((dia, visibleIdx) => (
                  <EditDiaCard
                    key={dia._key}
                    dia={dia}
                    index={visibleIdx}
                    total={activeDias.length}
                    onChange={handleDiaChange}
                    onRemove={removeDia}
                    onMove={moveDia}
                    onRemoveFromPre={removeFromPre}
                    onMoveToEscolhidos={moveToEscolhidos}
                    onMoveAllToEscolhidos={moveAllToEscolhidos}
                    onRemoveFromEscolhidos={removeFromEscolhidos}
                    onAddToFoi={addToFoi}
                    onRemoveFromFoi={removeFromFoi}
                    onRemoveFromCrowds={removeFromCrowds}
                    onAddToBackups={addToBackups}
                    onRemoveFromBackups={removeFromBackups}
                    emailToName={emailToName}
                    identifierToId={identifierToId}
                    onAddAgenciadoHoraExtra={handleAddAgenciadoHoraExtra}
                    onRemoveAgenciadoHoraExtra={handleRemoveAgenciadoHoraExtra}
                    onAddCrowdHoraExtra={handleAddCrowdHoraExtra}
                    onRemoveCrowdHoraExtra={handleRemoveCrowdHoraExtra}
                  />
                ))}
              </div>
            )}

            {activeDias.length > 0 && (
              <button type="button" onClick={addDia}
                className="mt-4 w-full py-2.5 border-2 border-dashed border-gray-300 rounded-lg text-gray-400 hover:border-brand-400 hover:text-brand-600 transition text-sm font-medium">
                + Adicionar Dia de Filmagem
              </button>
            )}
          </section>

          {/* ── Agenciados Browser ────────────────────────────────────── */}
          <AgenciadosBrowser activeDias={activeDias} onAddToPreSelecao={addToPreSelecao} onAddToCrowds={addToCrowds} onAddToBackups={addToBackups} onNameMapUpdate={handleNameMapUpdate} onIdMapUpdate={handleIdMapUpdate} />

          {/* ── Actions ──────────────────────────────────────────────── */}
          <div className="flex items-center justify-between gap-4 mt-6">
            <Link href={`/dashboard/propostas/${id}`}
              className="px-6 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition font-medium text-sm">
              Cancelar
            </Link>
            <button type="submit" disabled={submitting}
              className="px-8 py-2.5 bg-brand-600 text-white rounded-lg hover:bg-brand-700 transition font-medium disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2 text-sm">
              {submitting ? (
                <>
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                  </svg>
                  A guardar...
                </>
              ) : 'Guardar Alterações'}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}

// ─── EditDiaCard ──────────────────────────────────────────────────────────────

interface EditDiaCardProps {
  dia: DiaEdit;
  index: number;
  total: number;
  onChange: (key: string, field: string, value: string) => void;
  onRemove: (key: string) => void;
  onMove: (key: string, dir: 'up' | 'down') => void;
  onRemoveFromPre: (key: string, email: string) => void;
  onMoveToEscolhidos: (key: string, email: string) => void;
  onMoveAllToEscolhidos: (key: string) => void;
  onRemoveFromEscolhidos: (key: string, email: string) => void;
  onAddToFoi: (key: string, email: string) => void;
  onRemoveFromFoi: (key: string, email: string) => void;
  onRemoveFromCrowds: (key: string, email: string) => void;
  onAddToBackups: (key: string, emails: string[]) => void;
  onRemoveFromBackups: (key: string, email: string) => void;
  emailToName: Map<string, string>;
  identifierToId: Map<string, number>;
  onAddAgenciadoHoraExtra: (key: string, diaId: number, userId: number, numHoras: number, valorHora: number) => Promise<void>;
  onRemoveAgenciadoHoraExtra: (key: string, horaExtraId: number) => Promise<void>;
  onAddCrowdHoraExtra: (key: string, diaId: number, userId: number, numHoras: number, valorHora: number) => Promise<void>;
  onRemoveCrowdHoraExtra: (key: string, horaExtraId: number) => Promise<void>;
}

function EditDiaCard({ dia, index, total, onChange, onRemove, onMove, onRemoveFromPre, onMoveToEscolhidos, onMoveAllToEscolhidos, onRemoveFromEscolhidos, onAddToFoi, onRemoveFromFoi, onRemoveFromCrowds, onAddToBackups, onRemoveFromBackups, emailToName, identifierToId, onAddAgenciadoHoraExtra, onRemoveAgenciadoHoraExtra, onAddCrowdHoraExtra, onRemoveCrowdHoraExtra }: EditDiaCardProps) {
  const n = index + 1;
  const isNew = !dia.id;
  const [showParticipants, setShowParticipants] = useState(false);
  const [showHorasExtra, setShowHorasExtra] = useState(false);
  const totalParticipants = dia.pre_selecao_list.length + dia.escolhidos_list.length + dia.foi_list.length + dia.crowds_list.length + dia.backups_list.length;
  const totalHorasExtra = dia.horas_extra_agenciados.length + dia.horas_extra_crowds.length;

  return (
    <div className={`border rounded-xl overflow-hidden ${isNew ? 'border-brand-200 bg-brand-50/30' : 'border-gray-200'}`}>
      {/* Header */}
      <div className="flex items-center justify-between bg-gray-50 px-4 py-2.5 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gray-700">Dia {n}</span>
          {isNew && <span className="text-xs text-brand-600 bg-brand-100 px-2 py-0.5 rounded-full">Novo</span>}
          {dia._changed && !isNew && <span className="text-xs text-yellow-600 bg-yellow-100 px-2 py-0.5 rounded-full">Alterado</span>}
          {dia.data_filmagem && (
            <span className="text-xs text-gray-400">
              — {new Date(dia.data_filmagem + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' })}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onMove(dia._key, 'up')} disabled={index === 0}
            className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed rounded text-xs">▲</button>
          <button type="button" onClick={() => onMove(dia._key, 'down')} disabled={index === total - 1}
            className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed rounded text-xs">▼</button>
          <button type="button" onClick={() => onRemove(dia._key)}
            className="ml-1 p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition" title="Remover dia">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Fields */}
      <div className="p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        <div className="col-span-2 sm:col-span-1">
          <label className="block text-xs font-medium text-gray-500 mb-1">Data de Filmagem</label>
          <input type="date" value={dia.data_filmagem} onChange={e => onChange(dia._key, 'data_filmagem', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Tipo</label>
          <input type="text" value={dia.tipo} placeholder="Ex: SEGURO" onChange={e => onChange(dia._key, 'tipo', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Cachet Agenciado (€)</label>
          <input type="number" min="0" step="0.01" value={dia.cachet_agenciado} placeholder="0"
            onChange={e => onChange(dia._key, 'cachet_agenciado', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Cachet EM (€)</label>
          <input type="number" min="0" step="0.01" value={dia.cachet_em} placeholder="0"
            onChange={e => onChange(dia._key, 'cachet_em', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Cachet Crowd (€)</label>
          <input type="number" min="0" step="0.01" value={dia.cachet_crowd} placeholder="0"
            onChange={e => onChange(dia._key, 'cachet_crowd', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Cachet Crowd EM (€)</label>
          <input type="number" min="0" step="0.01" value={dia.cachet_crowd_em} placeholder="0"
            onChange={e => onChange(dia._key, 'cachet_crowd_em', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent" />
        </div>
        <div className="col-span-2 sm:col-span-3 lg:col-span-4">
          <label className="block text-xs font-medium text-gray-500 mb-1">Notas do dia</label>
          <textarea value={dia.cachet_nota} rows={2} placeholder="Observações, instruções especiais..."
            onChange={e => onChange(dia._key, 'cachet_nota', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent resize-none" />
        </div>
      </div>

      {/* Participants toggle */}
      <div className="border-t border-gray-200">
        <button type="button" onClick={() => setShowParticipants(v => !v)}
          className="w-full flex items-center justify-between px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50 transition">
          <span className="flex items-center gap-2 font-medium">
            Participantes
            {totalParticipants > 0 && (
              <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full">
                {dia.pre_selecao_list.length} pré-sel. · {dia.escolhidos_list.length} escolhidos{dia.foi_list.length > 0 ? ` · ${dia.foi_list.length} foram` : ''}{dia.crowds_list.length > 0 ? ` · ${dia.crowds_list.length} crowds` : ''}{dia.backups_list.length > 0 ? ` · ${dia.backups_list.length} backups` : ''}
              </span>
            )}
          </span>
          <svg className={`w-4 h-4 transition-transform ${showParticipants ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {showParticipants && (
          <div className="px-4 pb-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Pré-Seleção */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wider">
                  Pré-Seleção ({dia.pre_selecao_list.length})
                </h4>
                {dia.pre_selecao_list.length > 0 && (
                  <button type="button" onClick={() => onMoveAllToEscolhidos(dia._key)}
                    className="text-xs text-brand-600 hover:text-brand-800 font-medium border border-brand-200 px-2 py-1 rounded-lg hover:bg-brand-50 transition">
                    Mover todos → Escolhidos
                  </button>
                )}
              </div>
              {dia.pre_selecao_list.length === 0 ? (
                <div className="text-center py-4 text-xs text-gray-400 border border-dashed border-gray-200 rounded-lg">
                  Nenhum agenciado em pré-seleção
                </div>
              ) : (
                <ul className="space-y-1 max-h-52 overflow-y-auto">
                  {dia.pre_selecao_list.map(email => (
                    <li key={String(identifierToId.get(email) ?? email)} className="flex items-center justify-between gap-2 bg-blue-50 border border-blue-100 rounded-lg px-3 py-1.5 text-xs">
                      <span className="text-blue-800 truncate flex-1" title={email}>{emailToName.get(email) ?? email}</span>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button type="button" onClick={() => onMoveToEscolhidos(dia._key, email)} title="Mover para Escolhidos"
                          className="text-green-600 hover:text-green-800 hover:bg-green-100 px-1.5 py-0.5 rounded transition font-medium whitespace-nowrap">
                          → Escolhido
                        </button>
                        <button type="button" onClick={() => onRemoveFromPre(dia._key, email)} title="Remover"
                          className="text-red-400 hover:text-red-600 hover:bg-red-100 px-1.5 py-0.5 rounded transition">
                          ✕
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Escolhidos */}
            <div>
              <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wider mb-2">
                Escolhidos ({dia.escolhidos_list.length})
              </h4>
              {dia.escolhidos_list.length === 0 ? (
                <div className="text-center py-4 text-xs text-gray-400 border border-dashed border-gray-200 rounded-lg">
                  Nenhum agenciado escolhido
                </div>
              ) : (
                <ul className="space-y-1 max-h-52 overflow-y-auto">
                  {dia.escolhidos_list.map(email => {
                    const jáFoi = dia.foi_list.includes(email);
                    return (
                      <li key={String(identifierToId.get(email) ?? email)} className="flex items-center justify-between gap-2 bg-green-50 border border-green-100 rounded-lg px-3 py-1.5 text-xs">
                        <span className="text-green-800 truncate flex-1" title={email}>{emailToName.get(email) ?? email}</span>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => jáFoi ? onRemoveFromFoi(dia._key, email) : onAddToFoi(dia._key, email)}
                            title={jáFoi ? 'Clica para remover de "Foi à Filmagem"' : 'Confirmar que foi à filmagem'}
                            className={`px-1.5 py-0.5 rounded transition font-medium whitespace-nowrap ${
                              jáFoi
                                ? 'text-emerald-700 bg-emerald-100 hover:text-red-600 hover:bg-red-100'
                                : 'text-gray-400 hover:text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {jáFoi ? '✓ Foi' : '✓'}
                          </button>
                          <button type="button" onClick={() => onRemoveFromEscolhidos(dia._key, email)} title="Remover"
                            className="text-red-400 hover:text-red-600 hover:bg-red-100 px-1.5 py-0.5 rounded transition">
                            ✕
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Crowds */}
            <div className="lg:col-span-2">
              <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wider mb-2">
                Crowds ({dia.crowds_list.length})
              </h4>
              {dia.crowds_list.length === 0 ? (
                <div className="text-center py-4 text-xs text-gray-400 border border-dashed border-gray-200 rounded-lg">
                  Nenhum crowd adicionado — usa o painel de pesquisa abaixo
                </div>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-52 overflow-y-auto">
                  {dia.crowds_list.map(email => (
                    <li key={String(identifierToId.get(email) ?? email)} className="flex items-center justify-between gap-2 bg-purple-50 border border-purple-200 rounded-lg px-3 py-1.5 text-xs">
                      <span className="text-purple-800 truncate flex-1" title={email}>{emailToName.get(email) ?? email}</span>
                      <button type="button" onClick={() => onRemoveFromCrowds(dia._key, email)} title="Remover"
                        className="text-red-400 hover:text-red-600 hover:bg-red-100 px-1.5 py-0.5 rounded transition flex-shrink-0">
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Backups */}
            <div className="lg:col-span-2">
              <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wider mb-2">
                Backups ({dia.backups_list.length})
              </h4>
              {dia.backups_list.length === 0 ? (
                <div className="text-center py-4 text-xs text-gray-400 border border-dashed border-gray-200 rounded-lg">
                  Nenhum backup adicionado — usa o painel de pesquisa abaixo
                </div>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-52 overflow-y-auto">
                  {dia.backups_list.map(email => (
                    <li key={String(identifierToId.get(email) ?? email)} className="flex items-center justify-between gap-2 bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-1.5 text-xs">
                      <span className="text-yellow-800 truncate flex-1" title={email}>{emailToName.get(email) ?? email}</span>
                      <button type="button" onClick={() => onRemoveFromBackups(dia._key, email)} title="Remover"
                        className="text-red-400 hover:text-red-600 hover:bg-red-100 px-1.5 py-0.5 rounded transition flex-shrink-0">
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Foi à Filmagem */}
            <div className="lg:col-span-2">
              <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wider mb-2">
                Foi à Filmagem ({dia.foi_list.length})
              </h4>
              {dia.foi_list.length === 0 ? (
                <div className="text-center py-4 text-xs text-gray-400 border border-dashed border-gray-200 rounded-lg">
                  Nenhum agenciado confirmado — clica ✓ nos escolhidos para confirmar
                </div>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-52 overflow-y-auto">
                  {dia.foi_list.map(email => (
                    <li key={String(identifierToId.get(email) ?? email)} className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 text-xs">
                      <span className="text-emerald-800 truncate flex-1" title={email}>{emailToName.get(email) ?? email}</span>
                      <button type="button" onClick={() => onRemoveFromFoi(dia._key, email)} title="Remover"
                        className="text-red-400 hover:text-red-600 hover:bg-red-100 px-1.5 py-0.5 rounded transition flex-shrink-0">
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Horas Extra toggle — only for saved dias */}
      {!isNew && (
        <div className="border-t border-gray-200">
          <button type="button" onClick={() => setShowHorasExtra(v => !v)}
            className="w-full flex items-center justify-between px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50 transition">
            <span className="flex items-center gap-2 font-medium">
              Horas Extra
              {totalHorasExtra > 0 && (
                <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full">
                  {dia.horas_extra_agenciados.length > 0 ? `${dia.horas_extra_agenciados.length} ag.` : ''}
                  {dia.horas_extra_agenciados.length > 0 && dia.horas_extra_crowds.length > 0 ? ' · ' : ''}
                  {dia.horas_extra_crowds.length > 0 ? `${dia.horas_extra_crowds.length} crowd` : ''}
                </span>
              )}
            </span>
            <svg className={`w-4 h-4 transition-transform ${showHorasExtra ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {showHorasExtra && (
            <div className="px-4 pb-4 grid grid-cols-1 lg:grid-cols-2 gap-6">
              <HorasExtraSection
                label="Agenciados"
                colorClass="orange"
                entries={dia.horas_extra_agenciados}
                participants={dia.foi_list}
                identifierToId={identifierToId}
                emailToName={emailToName}
                diaId={dia.id!}
                dayKey={dia._key}
                onAdd={onAddAgenciadoHoraExtra}
                onRemove={onRemoveAgenciadoHoraExtra}
              />
              <HorasExtraSection
                label="Crowds"
                colorClass="purple"
                entries={dia.horas_extra_crowds}
                participants={dia.crowds_list}
                identifierToId={identifierToId}
                emailToName={emailToName}
                diaId={dia.id!}
                dayKey={dia._key}
                onAdd={onAddCrowdHoraExtra}
                onRemove={onRemoveCrowdHoraExtra}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── HorasExtraSection ────────────────────────────────────────────────────────

function HorasExtraSection({ label, colorClass, entries, participants, identifierToId, emailToName, diaId, dayKey, onAdd, onRemove }: {
  label: string;
  colorClass: 'orange' | 'purple';
  entries: HoraExtraEntry[];
  participants: string[];
  identifierToId: Map<string, number>;
  emailToName: Map<string, string>;
  diaId: number;
  dayKey: string;
  onAdd: (key: string, diaId: number, userId: number, numHoras: number, valorHora: number) => Promise<void>;
  onRemove: (key: string, horaExtraId: number) => Promise<void>;
}) {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [numHoras, setNumHoras] = useState('');
  const [valorHora, setValorHora] = useState('');
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const selectAllRef = useRef<HTMLInputElement>(null);

  const options = participants
    .map(email => ({ userId: identifierToId.get(email), name: emailToName.get(email) ?? email }))
    .filter((o): o is { userId: number; name: string } => o.userId != null);

  const entriesByUserId = new Map(entries.map(e => [e.user_info, e]));
  const allSelected = options.length > 0 && options.every(o => selectedIds.has(o.userId));
  const someSelected = options.some(o => selectedIds.has(o.userId));

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected && !allSelected;
    }
  }, [someSelected, allSelected]);

  function toggleUser(userId: number) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(userId) ? next.delete(userId) : next.add(userId);
      return next;
    });
  }

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(options.map(o => o.userId)));
    }
  }

  async function handleApply() {
    if (selectedIds.size === 0 || !numHoras || !valorHora) return;
    setAdding(true);
    setError('');
    try {
      for (const userId of selectedIds) {
        await onAdd(dayKey, diaId, userId, parseFloat(numHoras), parseFloat(valorHora));
      }
      setNumHoras('');
      setValorHora('');
      setSelectedIds(new Set());
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setError(axiosErr?.response?.data?.detail ?? 'Erro ao guardar horas extra.');
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove(id: number) {
    setRemovingId(id);
    try {
      await onRemove(dayKey, id);
    } catch {
      // silent
    } finally {
      setRemovingId(null);
    }
  }

  const headerColor = colorClass === 'orange' ? 'text-orange-700' : 'text-purple-700';
  const total = entries.reduce((s, e) => s + Number(e.valor_total), 0);
  const emptyLabel = label === 'Agenciados'
    ? 'Marca agenciados como "Foi à filmagem" para registar horas extra.'
    : 'Adiciona crowds para registar horas extra.';

  return (
    <div>
      <h5 className={`text-xs font-bold uppercase tracking-wider mb-2 ${headerColor}`}>
        Horas Extra {label} ({entries.length})
      </h5>

      {options.length === 0 ? (
        <p className="text-xs text-gray-400 italic mb-2">{emptyLabel}</p>
      ) : (
        <div className="border border-gray-200 rounded-lg overflow-hidden mb-3">
          {/* Participant checklist */}
          <div className="max-h-44 overflow-y-auto">
            {/* Select-all header */}
            <label className="flex items-center gap-2 px-3 py-2 bg-gray-50 border-b border-gray-200 cursor-pointer select-none">
              <input
                ref={selectAllRef}
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                className="w-3.5 h-3.5 accent-brand-600 flex-shrink-0"
              />
              <span className="text-xs font-medium text-gray-500">
                {someSelected
                  ? `${selectedIds.size} selecionado${selectedIds.size !== 1 ? 's' : ''}`
                  : 'Selecionar todos'}
              </span>
            </label>

            {options.map(o => {
              const existing = entriesByUserId.get(o.userId);
              return (
                <label
                  key={o.userId}
                  className="flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 cursor-pointer border-b border-gray-50 last:border-0 select-none"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.has(o.userId)}
                    onChange={() => toggleUser(o.userId)}
                    className="w-3.5 h-3.5 accent-brand-600 flex-shrink-0"
                  />
                  <span className="text-xs text-gray-800 flex-1 truncate">{o.name}</span>
                  {existing && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded flex-shrink-0 ${colorClass === 'orange' ? 'bg-orange-50 text-orange-600' : 'bg-purple-50 text-purple-600'}`}>
                      {existing.numero_horas_extra}h @ {Number(existing.valor_hora_extra).toFixed(2)}€
                    </span>
                  )}
                </label>
              );
            })}
          </div>

          {/* Bulk apply bar */}
          <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 border-t border-gray-200">
            <input
              type="number" min="0" step="0.5"
              value={numHoras}
              onChange={e => setNumHoras(e.target.value)}
              placeholder="Nº horas"
              className="w-24 px-2 py-1.5 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-brand-400 outline-none"
            />
            <input
              type="number" min="0" step="0.01"
              value={valorHora}
              onChange={e => setValorHora(e.target.value)}
              placeholder="€/hora"
              className="w-24 px-2 py-1.5 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-brand-400 outline-none"
            />
            <button
              type="button"
              onClick={handleApply}
              disabled={selectedIds.size === 0 || !numHoras || !valorHora || adding}
              className="ml-auto px-3 py-1.5 bg-brand-600 text-white text-xs font-medium rounded hover:bg-brand-700 transition disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {adding ? '...' : `Aplicar${selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}`}
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-xs text-red-500 mb-2">{error}</p>}

      {entries.length === 0 ? (
        <div className="text-center py-3 text-xs text-gray-400 border border-dashed border-gray-200 rounded-lg">
          Sem horas extra registadas
        </div>
      ) : (
        <table className="w-full text-xs">
          <thead>
            <tr className="text-gray-500 border-b border-gray-100">
              <th className="text-left py-1 font-medium">Nome</th>
              <th className="text-right py-1 font-medium">Horas</th>
              <th className="text-right py-1 font-medium">€/h</th>
              <th className="text-right py-1 font-medium">Total</th>
              <th className="py-1 w-6"></th>
            </tr>
          </thead>
          <tbody>
            {entries.map(entry => (
              <tr key={entry.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                <td className="py-1.5 text-gray-800 truncate max-w-[120px]">{entry.user_info_nome}</td>
                <td className="py-1.5 text-right text-gray-600">{entry.numero_horas_extra}h</td>
                <td className="py-1.5 text-right text-gray-600">{Number(entry.valor_hora_extra).toFixed(2)}€</td>
                <td className="py-1.5 text-right font-semibold text-gray-800">{Number(entry.valor_total).toFixed(2)}€</td>
                <td className="py-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleRemove(entry.id)}
                    disabled={removingId === entry.id}
                    className="text-red-400 hover:text-red-600 px-1 rounded transition disabled:opacity-40"
                    title="Remover"
                  >
                    {removingId === entry.id ? '…' : '✕'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          {entries.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={3} className="pt-2 text-right text-xs font-medium text-gray-500">Total:</td>
                <td className="pt-2 text-right text-xs font-bold text-gray-900">{total.toFixed(2)}€</td>
                <td></td>
              </tr>
            </tfoot>
          )}
        </table>
      )}
    </div>
  );
}

// ─── AgenciadosBrowser ────────────────────────────────────────────────────────

interface AgenciadosBrowserProps {
  activeDias: DiaEdit[];
  onAddToPreSelecao: (dayKey: string, emails: string[]) => void;
  onAddToCrowds: (dayKey: string, emails: string[]) => void;
  onAddToBackups: (dayKey: string, emails: string[]) => void;
  onNameMapUpdate: (updates: Map<string, string>) => void;
  onIdMapUpdate: (updates: Map<string, number>) => void;
}

function AgenciadosBrowser({ activeDias, onAddToPreSelecao, onAddToCrowds, onAddToBackups, onNameMapUpdate, onIdMapUpdate }: AgenciadosBrowserProps) {
  const [open, setOpen] = useState(false);
  const [agenciados, setAgenciados] = useState<Agenciado[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [ordering, setOrdering] = useState('');
  const [pending, setPending] = useState<FilterState>(DEFAULT_FILTERS);
  const [applied, setApplied] = useState<FilterState>(DEFAULT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);
  const { selectedIds, selectAllRef, toggleSelect, toggleSelectAll, clearSelection, syncIndeterminate, pageSelectionState } = useSelection();
  const [targetDayKey, setTargetDayKey] = useState<string>('');
  const [emailMap, setEmailMap] = useState<Map<number, string>>(new Map());

  const totalPages = Math.ceil(totalCount / BROWSER_PAGE_SIZE);
  const activeCount = activeFilterCount(applied);

  // Keep targetDayKey always pointing to a valid day
  useEffect(() => {
    if (activeDias.length === 0) {
      setTargetDayKey('');
      return;
    }
    const validKeys = new Set(activeDias.map(d => d._key));
    setTargetDayKey(prev => (!prev || !validKeys.has(prev) ? activeDias[0]._key : prev));
  }, [activeDias]);

  const loadAgenciados = useCallback(async () => {
    setLoadingData(true);
    try {
      const params: Record<string, string | number> = { page };
      if (ordering) params.ordering = ordering;
      if (appliedSearch) params.search = appliedSearch;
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
      let results: Agenciado[];
      if (data.results !== undefined) {
        results = data.results;
        setTotalCount(data.count);
        setHasNext(!!data.next);
        setHasPrev(!!data.previous);
      } else {
        results = data;
        setTotalCount(data.length);
        setHasNext(false);
        setHasPrev(false);
      }
      setAgenciados(results);
      // Build identifier map: prefer email, fallback to artistic name
      const identifierUpdates = new Map<number, string>();
      const nameUpdates = new Map<string, string>();
      const idUpdates = new Map<string, number>();
      for (const ag of results) {
        const identifier = ag.email || ag.nome_artistico || ag.nome_completo;
        const name = ag.nome_artistico || ag.nome_completo;
        if (identifier) {
          identifierUpdates.set(ag.id, identifier);
          if (name) nameUpdates.set(identifier, name);
          idUpdates.set(identifier, ag.id);
        }
      }
      setEmailMap(prev => {
        const next = new Map(prev);
        identifierUpdates.forEach((identifier, id) => next.set(id, identifier));
        return next;
      });
      if (nameUpdates.size > 0) onNameMapUpdate(nameUpdates);
      if (idUpdates.size > 0) onIdMapUpdate(idUpdates);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingData(false);
    }
  }, [page, ordering, appliedSearch, applied]);

  useEffect(() => { if (open) loadAgenciados(); }, [open, loadAgenciados]);

  const handleSearch = () => {
    setAppliedSearch(searchInput);
    setApplied(pending);
    setPage(1);
  };

  const handleClearFilters = () => {
    setPending(DEFAULT_FILTERS);
    setApplied(DEFAULT_FILTERS);
    setPage(1);
  };

  const pageIds = agenciados.map(a => a.id);
  const { allPageSelected, somePageSelected } = pageSelectionState(pageIds);

  useEffect(() => { syncIndeterminate(pageIds); }, [somePageSelected, allPageSelected]);

  const setF = (key: keyof FilterState) => (val: string) =>
    setPending(prev => ({ ...prev, [key]: val }));

  const setFA = (key: keyof FilterState) => (vals: string[]) =>
    setPending(prev => ({ ...prev, [key]: vals }));

  function resolveSelectedIdentifiers(): string[] {
    return Array.from(selectedIds).map(id => {
      const fromMap = emailMap.get(id);
      if (fromMap) return fromMap;
      const ag = agenciados.find(a => a.id === id);
      return ag?.email || ag?.nome_artistico || ag?.nome_completo;
    }).filter(Boolean) as string[];
  }

  function resolveTargetKey(): string {
    if (targetDayKey) return targetDayKey;
    return activeDias[0]?._key ?? '';
  }

  function handleAddToPreSelecao() {
    if (selectedIds.size === 0 || activeDias.length === 0) return;
    const key = resolveTargetKey();
    if (!key) return;
    const emails = resolveSelectedIdentifiers();
    if (emails.length === 0) return;
    onAddToPreSelecao(key, emails);
    clearSelection();
  }

  function handleAddToCrowds() {
    if (selectedIds.size === 0 || activeDias.length === 0) return;
    const key = resolveTargetKey();
    if (!key) return;
    const emails = resolveSelectedIdentifiers();
    if (emails.length === 0) return;
    onAddToCrowds(key, emails);
    clearSelection();
  }

  function handleAddToBackups() {
    if (selectedIds.size === 0 || activeDias.length === 0) return;
    const key = resolveTargetKey();
    if (!key) return;
    const emails = resolveSelectedIdentifiers();
    if (emails.length === 0) return;
    onAddToBackups(key, emails);
    clearSelection();
  }

  return (
    <section className="bg-white rounded-xl shadow mb-6">
      {/* Toggle header */}
      <button type="button" onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-6 py-4 border-b border-gray-100 text-left">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-brand-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <h2 className="text-base font-bold text-gray-800">Pesquisar Agenciados</h2>
          {selectedIds.size > 0 && (
            <span className="text-xs bg-brand-100 text-brand-700 px-2 py-0.5 rounded-full font-medium">
              {selectedIds.size} seleccionado{selectedIds.size !== 1 ? 's' : ''}
            </span>
          )}
        </div>
        <svg className={`w-5 h-5 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="p-6">
          {/* Add-to-day bar — always visible */}
          <div className="flex flex-wrap items-center gap-3 bg-brand-50 border border-brand-200 rounded-xl px-4 py-3 mb-5">
            {activeDias.length === 0 ? (
              <p className="text-sm text-yellow-700 font-medium">
                ⚠️ Adiciona pelo menos um dia de filmagem (acima) para poder associar agenciados.
              </p>
            ) : (
              <>
                <span className="text-sm text-brand-700 font-medium">
                  {selectedIds.size > 0
                    ? `${selectedIds.size} agenciado${selectedIds.size !== 1 ? 's' : ''} seleccionado${selectedIds.size !== 1 ? 's' : ''}`
                    : 'Seleciona agenciados para adicionar'}
                </span>
                <div className="flex items-center gap-2 ml-auto flex-wrap">
                  <span className="text-sm text-brand-600">Adicionar ao</span>
                  <select value={targetDayKey} onChange={e => setTargetDayKey(e.target.value)}
                    className="px-3 py-1.5 border border-brand-300 rounded-lg text-sm bg-white text-gray-900 focus:ring-2 focus:ring-brand-400 outline-none">
                    {activeDias.map((d, i) => (
                      <option key={d._key} value={d._key}>
                        Dia {i + 1}{d.data_filmagem
                          ? ` — ${new Date(d.data_filmagem + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })}`
                          : ''}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={handleAddToPreSelecao} disabled={selectedIds.size === 0}
                    className="px-4 py-1.5 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition disabled:opacity-40 disabled:cursor-not-allowed">
                    + Pré-Seleção
                  </button>
                  <button type="button" onClick={handleAddToCrowds} disabled={selectedIds.size === 0}
                    className="px-4 py-1.5 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition disabled:opacity-40 disabled:cursor-not-allowed">
                    + Crowds
                  </button>
                  <button type="button" onClick={handleAddToBackups} disabled={selectedIds.size === 0}
                    className="px-4 py-1.5 bg-yellow-500 text-white text-sm font-medium rounded-lg hover:bg-yellow-600 transition disabled:opacity-40 disabled:cursor-not-allowed">
                    + Backups
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Filter bar */}
          <div className="bg-gray-50 rounded-xl border border-gray-100 mb-5 overflow-hidden">
            <div className="flex gap-3 flex-wrap p-4">
              <input type="text" placeholder="Pesquisar por nome, email..." value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleSearch(); }}
                className="flex-1 min-w-48 px-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-400 outline-none bg-white" />
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 whitespace-nowrap">Ordenar por</span>
                <select value={ordering} onChange={e => { setOrdering(e.target.value); setPage(1); }}
                  className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white text-gray-900 focus:ring-2 focus:ring-brand-400 outline-none">
                  {ORDERING_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <button type="button" onClick={() => setShowFilters(v => !v)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition ${showFilters || activeCount > 0 ? 'border-brand-400 text-brand-700 bg-brand-50' : 'border-gray-200 text-gray-600 hover:bg-gray-100'}`}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4 2A1 1 0 017 21v-7.586L3.293 6.707A1 1 0 013 6V4z" />
                </svg>
                Filtros
                {activeCount > 0 && (
                  <span className="bg-brand-600 text-white text-[11px] w-5 h-5 rounded-full flex items-center justify-center font-bold">{activeCount}</span>
                )}
              </button>
              <button type="button" onClick={handleSearch}
                className="bg-brand-600 text-white px-5 py-2 rounded-lg hover:bg-brand-700 transition text-sm font-medium">
                Pesquisar
              </button>
            </div>

            {showFilters && (
              <div className="border-t border-gray-200 px-4 pt-4 pb-5">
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
                  <Sel label="Camisa" value={pending.camisa} onChange={setF('camisa')} options={['XXS','XS','S','M','L','XL','XXL','XXXL'].map(v => ({ value: v, label: v }))} />
                  <Sel label="Casaco" value={pending.casaco} onChange={setF('casaco')} options={['XXS','XS','S','M','L','XL','XXL','XXXL'].map(v => ({ value: v, label: v }))} />
                  <Sel label="Calça" value={pending.calca} onChange={setF('calca')} options={['34','36','38','40','42','44','46','48','50','52','54+'].map(v => ({ value: v, label: v }))} />
                  <Sel label="Cor dos Olhos" value={pending.cor_olhos} onChange={setF('cor_olhos')} options={['Azuis','Castanhos','Cinzentos','Mel','Verdes','Pretos'].map(v => ({ value: v, label: v }))} />
                  <Sel label="Cor do Cabelo" value={pending.cor_cabelo} onChange={setF('cor_cabelo')} options={['Branco','Careca','Castanho','Colorido','Grisalho','Loiro','Preto','Ruivo','Vermelho'].map(v => ({ value: v, label: v }))} />
                  <Sel label="Tipo de Cabelo" value={pending.tipo_cabelo} onChange={setF('tipo_cabelo')} options={[
                    { value: 'Afro', label: 'Afro' }, { value: 'Careca', label: 'Careca' },
                    { value: 'Encaracolado', label: 'Encaracolado' }, { value: 'Liso', label: 'Liso' },
                    { value: 'Ondulado', label: 'Ondulado' }, { value: 'Rastas', label: 'Rastas' },
                    { value: 'Trancas', label: 'Tranças' },
                  ]} />
                  <Sel label="Tattoo" value={pending.tem_tattoo} onChange={setF('tem_tattoo')} options={[
                    { value: 'true', label: 'Com tattoo' }, { value: 'false', label: 'Sem tattoo' },
                  ]} />
                  <Sel label="Piercing" value={pending.tem_piercing} onChange={setF('tem_piercing')} options={[
                    { value: 'true', label: 'Com piercing' }, { value: 'false', label: 'Sem piercing' },
                  ]} />
                  <TextIn label="Nacionalidade" value={pending.nacionalidade} onChange={setF('nacionalidade')} placeholder="ex: Portugal" />
                  <RangeIn label="Idade" unit="anos" minVal={pending.idade_min} maxVal={pending.idade_max} onMinChange={setF('idade_min')} onMaxChange={setF('idade_max')} />
                  <RangeIn label="Altura" unit="cm" minVal={pending.altura_min} maxVal={pending.altura_max} onMinChange={setF('altura_min')} onMaxChange={setF('altura_max')} />
                </div>

                {/* Habilidades */}
                <div className="border-t border-gray-100 pt-4 mb-4">
                  <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-3">Habilidades</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                    <MultiCheckFilter label="Desportos" options={SKILL_DESPORTOS} selected={pending.desportos} onChange={setFA('desportos')} />
                    <MultiCheckFilter label="Idiomas" options={SKILL_IDIOMAS} selected={pending.idiomas} onChange={setFA('idiomas')} />
                    <MultiCheckFilter label="Música" options={SKILL_MUSICA} selected={pending.musica} onChange={setFA('musica')} />
                    <MultiCheckFilter label="Dança" options={SKILL_DANCAS} selected={pending.dancas} onChange={setFA('dancas')} />
                    <MultiCheckFilter label="Artes Marciais" options={SKILL_LUTAS} selected={pending.lutas} onChange={setFA('lutas')} />
                    <MultiCheckFilter label="Outras Habilidades" options={SKILL_OUTRAS} selected={pending.outras_habilidades} onChange={setFA('outras_habilidades')} />
                  </div>
                </div>

                <div className="flex gap-3 justify-end border-t border-gray-100 pt-3">
                  {activeCount > 0 && (
                    <button type="button" onClick={handleClearFilters}
                      className="text-sm text-gray-500 hover:text-red-500 transition px-4 py-2 rounded-lg border border-gray-200 hover:border-red-200">
                      Limpar filtros
                    </button>
                  )}
                  <button type="button" onClick={handleSearch}
                    className="bg-brand-600 text-white px-6 py-2 rounded-lg hover:bg-brand-700 transition text-sm font-medium">
                    Aplicar filtros
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Header count + select all */}
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-3 flex-wrap">
              <h3 className="text-sm font-semibold text-gray-700">
                {loadingData ? 'A carregar...' : `${totalCount.toLocaleString('pt-PT')} agenciado${totalCount !== 1 ? 's' : ''}`}
                {activeCount > 0 && (
                  <span className="ml-2 text-xs text-brand-600 font-normal">
                    ({activeCount} filtro{activeCount !== 1 ? 's' : ''} activo{activeCount !== 1 ? 's' : ''})
                  </span>
                )}
              </h3>
              {agenciados.length > 0 && (
                <label className="flex items-center gap-1.5 text-sm text-gray-500 cursor-pointer select-none">
                  <input ref={selectAllRef} type="checkbox" checked={allPageSelected} onChange={() => toggleSelectAll(pageIds)}
                    className="w-4 h-4 accent-brand-600 cursor-pointer" />
                  Seleccionar página
                </label>
              )}
              {selectedIds.size > 0 && (
                <span className="flex items-center gap-2 text-sm text-brand-700 font-medium bg-brand-50 px-3 py-1 rounded-full border border-brand-200">
                  {selectedIds.size} seleccionado{selectedIds.size !== 1 ? 's' : ''}
                  <button type="button" onClick={clearSelection}
                    className="text-brand-400 hover:text-brand-700 transition">✕</button>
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
                <div key={i} className="bg-white rounded-xl border border-gray-100 p-5 h-32 animate-pulse flex gap-4">
                  <div className="w-16 h-16 rounded-full bg-gray-200 flex-shrink-0" />
                  <div className="flex-1 space-y-2.5 pt-1">
                    <div className="h-4 bg-gray-200 rounded w-2/3" />
                    <div className="h-3 bg-gray-200 rounded w-1/3" />
                    <div className="h-3 bg-gray-200 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : agenciados.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-sm">Nenhum agenciado encontrado</p>
              {activeCount > 0 && (
                <button type="button" onClick={handleClearFilters} className="mt-2 text-sm text-brand-600 hover:underline">Limpar filtros</button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {agenciados.map(ag => (
                  <BrowserAgenciadoCard
                    key={ag.id}
                    agenciado={ag}
                    selected={selectedIds.has(ag.id)}
                    onToggle={() => toggleSelect(ag.id)}
                  />
                ))}
              </div>
              {totalPages > 1 && (
                <BrowserPagination page={page} totalPages={totalPages} hasNext={hasNext} hasPrev={hasPrev} onPageChange={setPage} />
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

// ─── BrowserAgenciadoCard ─────────────────────────────────────────────────────

function BrowserAgenciadoCard({ agenciado, selected, onToggle }: {
  agenciado: Agenciado; selected: boolean; onToggle: () => void;
}) {
  const foto = photoUrl(agenciado.foto_perfil);
  const inicial = (agenciado.nome_artistico || agenciado.nome_completo || '?')[0].toUpperCase();
  const estadoLabel = ESTADO_LABELS[agenciado.estado] ?? agenciado.estado ?? '';
  const estadoColor = ESTADO_COLORS[agenciado.estado] ?? 'bg-gray-100 text-gray-500';

  return (
    <div
      className={`rounded-xl border shadow-sm hover:shadow-md transition-all duration-200 p-4 flex gap-3 cursor-pointer ${selected ? 'border-brand-400 bg-brand-50/40' : 'bg-white border-gray-100'}`}
      onClick={onToggle}
    >
      <div className="flex items-start pt-1 flex-shrink-0">
        <input type="checkbox" checked={selected} onChange={onToggle} onClick={e => e.stopPropagation()}
          className="w-4 h-4 accent-brand-600 cursor-pointer rounded" />
      </div>
      <div className="flex-shrink-0">
        {foto
          ? <img src={foto} alt="" className="w-16 h-16 rounded-full object-cover border border-gray-100" />
          : (
            <div className="w-16 h-16 rounded-full bg-brand-100 flex items-center justify-center border border-brand-200">
              <span className="text-brand-600 font-bold text-xl">{inicial}</span>
            </div>
          )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 mb-1">
          <a
            href={`/dashboard/agenciados/${agenciado.id}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={e => e.stopPropagation()}
            className="font-bold text-gray-900 text-sm leading-tight truncate hover:text-brand-600 hover:underline"
          >
            {agenciado.nome_artistico || agenciado.nome_completo}
          </a>
          {estadoLabel && (
            <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium whitespace-nowrap flex-shrink-0 ${estadoColor}`}>
              {estadoLabel}
            </span>
          )}
        </div>
        <div className="flex gap-2 text-xs text-gray-400 mb-1.5">
          {agenciado.idade != null && <span>{agenciado.idade} anos</span>}
          {agenciado.localidade && <span className="truncate">📍 {agenciado.localidade}</span>}
        </div>
        {agenciado.etiquetas?.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-1.5">
            {agenciado.etiquetas.slice(0, 4).map(e => (
              <span key={e.id} className="bg-brand-50 text-brand-700 text-[10px] px-1.5 py-0.5 rounded-full border border-brand-100">
                {e.nome}
              </span>
            ))}
            {agenciado.etiquetas.length > 4 && (
              <span className="text-[10px] text-gray-400 py-0.5">+{agenciado.etiquetas.length - 4}</span>
            )}
          </div>
        )}
        {agenciado.email && (
          <p className="text-xs text-gray-500 truncate">✉ {agenciado.email}</p>
        )}
      </div>
    </div>
  );
}

// ─── BrowserPagination ────────────────────────────────────────────────────────

function BrowserPagination({ page, totalPages, hasNext, hasPrev, onPageChange }: {
  page: number; totalPages: number; hasNext: boolean; hasPrev: boolean;
  onPageChange: (p: number) => void;
}) {
  const btn = 'px-3 py-2 rounded-lg border border-gray-300 text-sm text-gray-700 font-medium transition hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed';
  const active = 'bg-brand-600 text-white border-brand-600 hover:bg-brand-700';
  let start = Math.max(1, page - 2);
  const end = Math.min(totalPages, start + 4);
  start = Math.max(1, end - 4);
  const pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);

  return (
    <div className="flex justify-center items-center gap-1.5 mt-6 flex-wrap">
      <button onClick={() => onPageChange(page - 1)} disabled={!hasPrev} className={btn}>‹ Anterior</button>
      {pages.map(n => (
        <button key={n} onClick={() => onPageChange(n)} className={`${btn} ${n === page ? active : ''}`}>{n}</button>
      ))}
      <button onClick={() => onPageChange(page + 1)} disabled={!hasNext} className={btn}>Seguinte ›</button>
    </div>
  );
}
