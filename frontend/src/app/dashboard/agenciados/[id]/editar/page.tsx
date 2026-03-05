'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter, useParams } from 'next/navigation';
import { agenciadosAPI, MEDIA_BASE } from '@/lib/api';
import Link from 'next/link';

const GENEROS = ['Masculino', 'Feminino', 'Nao-binario'];
const ETNIAS = ['Asiatico', 'Latino', 'Africano', 'Caucasiano', 'Indiano_Medio_Oriente'];
const TIPO_CABELO = ['Afro', 'Careca', 'Encaracolado', 'Liso', 'Ondulado', 'Rastas', 'Trancas'];
const COR_CABELO = ['Branco', 'Careca', 'Castanho', 'Colorido', 'Grisalho', 'Loiro', 'Ruivo', 'Preto', 'Vermelho'];
const COR_OLHOS = ['Azuis', 'Castanhos', 'Cinzentos', 'Mel', 'Verdes', 'Pretos'];
const SAPATOS = ['15','18','20','22','25','28','30','32','34','35','36','37','38','39','40','41','42','43','44','45','46','47','48+'];
const ROUPA = ['XXS','XS','S','M','L','XL','XXL','XXXL'];
const CALCAS = ['Menor_32','34','36','38','40','42','44','46','48','50','52','54+'];
const ALIMENTACAO = [
  {value: 'Omnivoro', label: 'Omnívoro/a'},
  {value: 'Pescetariano', label: 'Pescetariano/a'},
  {value: 'Vegetariano', label: 'Vegetariano/a'},
  {value: 'Vegan', label: 'Vegan'},
  {value: 'Flexitariano', label: 'Flexitariano/a'},
  {value: 'Macrobiotico', label: 'Macrobiótico'},
];
const COMO_CONHECEU = [
  {value: 'Instagram', label: 'Instagram'},
  {value: 'Facebook', label: 'Facebook'},
  {value: 'Amigos_Familiares', label: 'Amigos ou Familiares'},
  {value: 'Google', label: 'Google'},
  {value: 'Recomendacao_Equipa', label: 'Recomendação da Nossa Equipa'},
  {value: 'Outros', label: 'Outros'},
];
const TIPO_ID = [
  {value: 'AR', label: 'AR - Autorização de Residência'},
  {value: 'CC', label: 'CC - Cartão Cidadão'},
  {value: 'Passaporte', label: 'Passaporte'},
];
const STATUS_OPTIONS = [
  {value: 'draft', label: 'Rascunho'},
  {value: 'pending', label: 'Necessita de Aprovação'},
  {value: 'approved', label: 'Aprovado'},
  {value: 'inactive', label: 'Inativo'},
];
const IDIOMAS = ['Inglês','Português PT','Português BR','Espanhol','Francês','Mandarim','Alemão','Italiano','Japonês','Russo','Ucraniano','Grego','Hindi','Bengali','Árabe','Turco','Polaco','Criolo','Romeno','Holandês','Coreano','Noroeguês','Punjabi','Thailandês'];
const DANCAS = ['Africana','Árabe','Ballet','Breakdance','Contemporânea','De Rua','Dança do Ventre','Fit dance','Flamenco','Forró','Funk','Hip Hop','Kizomba','Merengue','Oriental','Pole dance','Samba','Sapateado','Tango','Zouk','Zumba'];
const DESPORTOS = ['Andebol','Atletismo','Badminton','Basquetebol','Bilhar','Bodyboard','Corrida','Crossfit','Futsal','Futebol','Futevólei','Ginastica Acrobatica','Ginástica Artística','Ginastica Rítmica','Golf','Hóquei','Kitesurf','Mergulho livre','Natação','Padel','Patinagem','Pilates','Ténis de Mesa','Polo Aquatico','Remo','Rugby','Patinagem no Gelo','Skate','Ski','Mergulho Snorkel','Snowboard','Squash','Stand Up Pddle','Surf','Ténis','Ténis de Praia','Tiro com Arco','Triatlo','Trotinete','Vela','Voleibol','Wakeboard','Windsurf','Yoga'];
const LUTAS = ['Boxe','Esgrima','Judo','Kickbox','Kong Fu','Muay Thai','Taekwondo','Capoeira','Jiu-jitsu','Karate','Krav Maga','MMA','Sumo','Tai chi chuan'];
const MUSICA = ['Cantor/a','Acordeão','Agogô','Atabaque','Bandolim','Banjo','Bateria','Berimbau','Caixa','Castanhola','Cavaquinho','Chocalho','Clarinete','Flauta','Flauta transversal','Flautim','Harmonica','Gaita de Foles','Guitarra','Harpa','Lira','Órgão','Piano','Pífaro','Pratos','Repenique','Concertina','Saxofone','Tambor','Tamborim','Teclado','Timbalão de chão','Triângulo','Trombeta','Trombone','Trompa','Trompete','Tuba','Ukelele','Viola','Guitarra clássica','Violino','Violoncelo','Zabumba'];
const OUTRAS_HAB = ['Ator / Atriz','Bowling','Contorcionismo','Cospe-fogo','Forcado','Malabarista','Nadador salvador','Mágico','Palhaço'];

const FOTOS_CONFIG = [
  { key: 'foto_rosto_sorriso', label: '1 - Rosto a Sorrir' },
  { key: 'foto_corpo_inteiro', label: '2 - Corpo Inteiro' },
  { key: 'foto_rosto_serio', label: '3 - Rosto Sério' },
  { key: 'foto_dia_a_dia_1', label: '4 - Dia a Dia' },
  { key: 'foto_dia_a_dia_2', label: '5 - Dia a Dia' },
  { key: 'foto_dia_a_dia_3', label: '6 - Dia a Dia' },
  { key: 'foto_dia_a_dia_4', label: '7 - Dia a Dia' },
  { key: 'foto_dia_a_dia_5', label: '8 - Dia a Dia' },
];

const inp = 'w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none text-gray-900';
const codInput = 'w-20 px-2 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none text-gray-900 text-center font-medium';

const STEP_LABELS = ['Informação Pessoal', 'Características Físicas', 'Habilidades', 'Fotos & Estado'];

interface IdiomaItem {
  nome: string;
}

interface HabilidadeLutaDancaDesportoItem {
  tipo: string;
}

interface HabilidadeMusicaItem {
  instrumento: string;
}

type FormValue = string | boolean | string[];

export default function EditarAgenciadoPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [step, setStep] = useState(1);
  const [loadingData, setLoadingData] = useState(true);
  const [saving, setSaving] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    status: 'draft',
    nome_artistico: '', nome_completo: '', data_nascimento: '',
    tipo_identificacao: '', numero_identificacao: '',
    nome_responsavel: '', nif_responsavel: '',
    nif: '', iban: '',
    genero: '', etnia: '',
    email: '',
    telemovel_codigo: '+351', telemovel: '',
    whatsapp_codigo: '+351', whatsapp: '',
    instagram: '', como_conheceu_agencia: '',
    morada: '', localidade: '', codigo_postal: '', pais_residencia: '',
    ocupacao: '', outras_agencias: '',
    altura: '', peso: '',
    tipo_cabelo: '', cor_cabelo: '', cor_olhos: '',
    sapato: '', camisa: '', casaco: '', calca: '',
    tem_tattoo: false, onde_tattoo: '',
    tem_piercing: false, onde_piercing: '',
    alimentacao: '',
    carta_carro: false, carta_mota: false, carta_pesados: false,
    idiomas_falas: [] as string[],
    habilidades_luta: [] as string[],
    habilidades_danca: [] as string[],
    habilidades_desporto: [] as string[],
    habilidades_musica: [] as string[],
    outras_habilidades: '',
  });

  // New photo files selected by user
  const [newFotos, setNewFotos] = useState<Record<string, File | null>>({});
  const [newFotoPreviews, setNewFotoPreviews] = useState<Record<string, string>>({});
  // Current photos from server
  const [currentFotos, setCurrentFotos] = useState<Record<string, string>>({});
  const [newFotoPerfil, setNewFotoPerfil] = useState<File | null>(null);
  const [fotoPerfil, setFotoPerfil] = useState<string | null>(null);
  const [newComposite, setNewComposite] = useState<File | null>(null);
  const [compositePreview, setCompositePreview] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  const loadAgenciado = useCallback(async () => {
    try {
      const data = await agenciadosAPI.getById(id);
      setForm({
        status: data.status || 'draft',
        nome_artistico: data.nome_artistico || '',
        nome_completo: data.nome_completo || '',
        data_nascimento: data.data_nascimento || '',
        tipo_identificacao: data.tipo_identificacao || '',
        numero_identificacao: data.numero_identificacao || '',
        nome_responsavel: data.nome_responsavel || '',
        nif_responsavel: data.nif_responsavel || '',
        nif: data.nif || '',
        iban: data.iban || '',
        genero: data.genero || '',
        etnia: data.etnia || '',
        email: data.email || '',
        telemovel_codigo: data.telemovel_codigo || '+351',
        telemovel: data.telemovel || '',
        whatsapp_codigo: data.whatsapp_codigo || '+351',
        whatsapp: data.whatsapp || '',
        instagram: data.instagram || '',
        como_conheceu_agencia: data.como_conheceu_agencia || '',
        morada: data.morada || '',
        localidade: data.localidade || '',
        codigo_postal: data.codigo_postal || '',
        pais_residencia: data.pais_residencia || '',
        ocupacao: data.ocupacao || '',
        outras_agencias: data.outras_agencias || '',
        altura: data.altura ? String(data.altura) : '',
        peso: data.peso ? String(data.peso) : '',
        tipo_cabelo: data.tipo_cabelo || '',
        cor_cabelo: data.cor_cabelo || '',
        cor_olhos: data.cor_olhos || '',
        sapato: data.sapato || '',
        camisa: data.camisa || '',
        casaco: data.casaco || '',
        calca: data.calca || '',
        tem_tattoo: data.tem_tattoo || false,
        onde_tattoo: data.onde_tattoo || '',
        tem_piercing: data.tem_piercing || false,
        onde_piercing: data.onde_piercing || '',
        alimentacao: data.alimentacao || '',
        carta_carro: data.carta_carro || false,
        carta_mota: data.carta_mota || false,
        carta_pesados: data.carta_pesados || false,
        idiomas_falas: data.idiomas_falas?.map((i: IdiomaItem) => i.nome) || [],
        habilidades_luta: data.habilidades_luta?.map((h: HabilidadeLutaDancaDesportoItem) => h.tipo) || [],
        habilidades_danca: data.habilidades_danca?.map((h: HabilidadeLutaDancaDesportoItem) => h.tipo) || [],
        habilidades_desporto: data.habilidades_desporto?.map((h: HabilidadeLutaDancaDesportoItem) => h.tipo) || [],
        habilidades_musica: data.habilidades_musica?.map((h: HabilidadeMusicaItem) => h.instrumento) || [],
        outras_habilidades: data.outras_habilidades || '',
      });
      setFotoPerfil(data.foto_perfil || null);
      setCompositePreview(data.composite || null);
      const fotos: Record<string, string> = {};
      FOTOS_CONFIG.forEach(f => { if (data[f.key]) fotos[f.key] = data[f.key]; });
      setCurrentFotos(fotos);
    } catch {
      router.push('/dashboard/agenciados');
    } finally {
      setLoadingData(false);
    }
  }, [id, router]);

  useEffect(() => {
    if (user && id) loadAgenciado();
  }, [user, id, loadAgenciado]);

  const set = (field: string, value: FormValue) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const toggleArray = (field: string, value: string) => {
    setForm(prev => {
      const arr = prev[field as keyof typeof prev] as string[];
      return { ...prev, [field]: arr.includes(value) ? arr.filter(v => v !== value) : [...arr, value] };
    });
  };

  const handleFotoChange = (key: string, file: File | null) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setErrors(prev => ({ ...prev, [key]: 'Máximo 5MB.' })); return; }
    setNewFotos(prev => ({ ...prev, [key]: file }));
    const reader = new FileReader();
    reader.onload = e => setNewFotoPreviews(prev => ({ ...prev, [key]: e.target?.result as string }));
    reader.readAsDataURL(file);
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: '' }));
  };

  const handleFotoPerfilChange = (file: File | null) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setErrors(prev => ({ ...prev, foto_perfil: 'Máximo 5MB.' })); return; }
    setNewFotoPerfil(file);
    const reader = new FileReader();
    reader.onload = e => setFotoPerfil(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleCompositeChange = (file: File | null) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setErrors(prev => ({ ...prev, composite: 'Máximo 10MB.' })); return; }
    setNewComposite(file);
    const reader = new FileReader();
    reader.onload = e => setCompositePreview(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const validateStep1 = () => {
    const e: Record<string, string> = {};
    if (!form.nome_artistico.trim()) e.nome_artistico = 'Campo obrigatório';
    if (!form.nome_completo.trim()) e.nome_completo = 'Campo obrigatório';
    if (!form.email.trim()) e.email = 'Campo obrigatório';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Formato de email inválido';
    if (!form.telemovel.trim()) e.telemovel = 'Campo obrigatório';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleNext = () => {
    let valid = true;
    if (step === 1) valid = validateStep1();
    if (!valid) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    setStep(s => s + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async () => {
    setSaving(true);
    setGlobalError('');
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (Array.isArray(value)) {
          value.forEach(v => formData.append(key, v));
        } else {
          formData.append(key, String(value));
        }
      });
      if (newFotoPerfil) formData.append('foto_perfil', newFotoPerfil);
      if (newComposite) formData.append('composite', newComposite);
      Object.entries(newFotos).forEach(([key, file]) => { if (file) formData.append(key, file); });

      await agenciadosAPI.patchForm(id, formData);
      router.push(`/dashboard/agenciados/${id}`);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: unknown } };
      setGlobalError(axiosErr.response?.data ? JSON.stringify(axiosErr.response.data) : 'Erro ao guardar alterações.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !user || loadingData) {
    return <div className="min-h-screen flex items-center justify-center">A carregar...</div>;
  }

  const hasErrors = Object.values(errors).some(e => e !== '');

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-sm">
            <Link href="/dashboard"><img src="/logo.jpg" alt="Estoril Models" className="h-10 object-contain" /></Link>
            <span className="text-white/40">/</span>
            <Link href="/dashboard/agenciados" className="text-white/70 hover:text-white">Agenciados</Link>
            <span className="text-white/40">/</span>
            <Link href={`/dashboard/agenciados/${id}`} className="text-white/70 hover:text-white">
              {form.nome_artistico || form.nome_completo || id}
            </Link>
            <span className="text-white/40">/</span>
            <span className="text-white font-medium">Editar</span>
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Steps */}
        <div className="flex items-center justify-center mb-8 gap-1 flex-wrap">
          {STEP_LABELS.map((label, i) => (
            <div key={i} className="flex items-center">
              <button
                onClick={() => setStep(i + 1)}
                className={`flex items-center gap-1 px-3 py-2 rounded-full text-xs font-medium transition ${
                  step === i + 1 ? 'bg-brand-600 text-white' : step > i + 1 ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-500'
                }`}
              >
                <span>{step > i + 1 ? '✓' : i + 1}</span>
                <span className="hidden md:block">{label}</span>
              </button>
              {i < STEP_LABELS.length - 1 && <div className="w-4 h-0.5 bg-gray-300 mx-1" />}
            </div>
          ))}
        </div>

        {globalError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">{globalError}</div>
        )}
        {hasErrors && (
          <div className="bg-orange-50 border border-orange-200 text-orange-700 px-4 py-3 rounded-lg mb-6">
            Por favor corrige os campos assinalados a vermelho.
          </div>
        )}

        <div className="bg-white rounded-xl shadow-lg p-8">

          {/* STEP 1 - Informação Pessoal */}
          {step === 1 && (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-gray-800 border-b pb-4">Informação Pessoal</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <F label="Nome Artístico *" error={errors.nome_artistico}>
                  <input className={errors.nome_artistico ? inp + ' border-red-400 bg-red-50' : inp} value={form.nome_artistico} onChange={e => set('nome_artistico', e.target.value)} />
                </F>
                <F label="Nome Completo *" error={errors.nome_completo}>
                  <input className={errors.nome_completo ? inp + ' border-red-400 bg-red-50' : inp} value={form.nome_completo} onChange={e => set('nome_completo', e.target.value)} />
                </F>
                <F label="Data de Nascimento">
                  <input className={inp} type="date" value={form.data_nascimento} onChange={e => set('data_nascimento', e.target.value)} />
                </F>
                <F label="Tipo de Identificação">
                  <select className={inp} value={form.tipo_identificacao} onChange={e => set('tipo_identificacao', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {TIPO_ID.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </F>
                <F label="Número do Documento">
                  <input className={inp} value={form.numero_identificacao} onChange={e => set('numero_identificacao', e.target.value)} />
                </F>
                <F label="NIF">
                  <input className={inp} value={form.nif} onChange={e => set('nif', e.target.value.replace(/\D/g, '').slice(0, 9))} maxLength={9} />
                </F>
                <F label="IBAN">
                  <input className={inp} value={form.iban} onChange={e => set('iban', e.target.value.slice(0, 34))} maxLength={34} />
                </F>
                <F label="Género">
                  <select className={inp} value={form.genero} onChange={e => set('genero', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {GENEROS.map(g => <option key={g} value={g}>{g === 'Nao-binario' ? 'Não-binário' : g}</option>)}
                  </select>
                </F>
                <F label="Etnia">
                  <select className={inp} value={form.etnia} onChange={e => set('etnia', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {ETNIAS.map(e => <option key={e} value={e}>{e === 'Indiano_Medio_Oriente' ? 'Indiano / Médio Oriente' : e}</option>)}
                  </select>
                </F>
                <F label="Email *" error={errors.email}>
                  <input className={errors.email ? inp + ' border-red-400 bg-red-50' : inp} type="email" value={form.email} onChange={e => set('email', e.target.value)} />
                </F>
                <F label="Telemóvel *" error={errors.telemovel}>
                  <div className="flex gap-2">
                    <input className={codInput} value={form.telemovel_codigo} onChange={e => set('telemovel_codigo', e.target.value)} maxLength={5} />
                    <input className={`${errors.telemovel ? inp + ' border-red-400 bg-red-50' : inp} flex-1`} value={form.telemovel} onChange={e => set('telemovel', e.target.value.replace(/\D/g, '').slice(0, 11))} maxLength={11} />
                  </div>
                </F>
                <F label="WhatsApp">
                  <div className="flex gap-2">
                    <input className={codInput} value={form.whatsapp_codigo} onChange={e => set('whatsapp_codigo', e.target.value)} maxLength={5} />
                    <input className={`${inp} flex-1`} value={form.whatsapp} onChange={e => set('whatsapp', e.target.value.replace(/\D/g, '').slice(0, 11))} maxLength={11} />
                  </div>
                </F>
                <F label="Instagram">
                  <input className={inp} value={form.instagram} onChange={e => set('instagram', e.target.value)} placeholder="@meuinstagram" />
                </F>
                <F label="Como conheceu a agência?">
                  <select className={inp} value={form.como_conheceu_agencia} onChange={e => set('como_conheceu_agencia', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {COMO_CONHECEU.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </F>
              </div>

              <h3 className="text-lg font-semibold text-gray-700 border-b pb-2 mt-6">Morada</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <F label="Morada">
                    <input className={inp} value={form.morada} onChange={e => set('morada', e.target.value)} />
                  </F>
                </div>
                <F label="Localidade">
                  <input className={inp} value={form.localidade} onChange={e => set('localidade', e.target.value)} />
                </F>
                <F label="Código Postal">
                  <input className={inp} value={form.codigo_postal} onChange={e => set('codigo_postal', e.target.value)} />
                </F>
                <F label="País de Residência">
                  <input className={inp} value={form.pais_residencia} onChange={e => set('pais_residencia', e.target.value)} />
                </F>
              </div>

              <h3 className="text-lg font-semibold text-gray-700 border-b pb-2 mt-6">Se menor de idade</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <F label="Nome do Responsável">
                  <input className={inp} value={form.nome_responsavel} onChange={e => set('nome_responsavel', e.target.value)} />
                </F>
                <F label="NIF do Responsável">
                  <input className={inp} value={form.nif_responsavel} onChange={e => set('nif_responsavel', e.target.value.replace(/\D/g, '').slice(0, 9))} maxLength={9} />
                </F>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <F label="Ocupação">
                  <input className={inp} value={form.ocupacao} onChange={e => set('ocupacao', e.target.value)} />
                </F>
                <F label="Outras agências">
                  <input className={inp} value={form.outras_agencias} onChange={e => set('outras_agencias', e.target.value)} />
                </F>
              </div>
            </div>
          )}

          {/* STEP 2 - Características Físicas */}
          {step === 2 && (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-gray-800 border-b pb-4">Características Físicas</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <F label="Altura (cm)">
                  <input className={inp} type="number" min="1" max="999" value={form.altura} onChange={e => set('altura', e.target.value)} />
                </F>
                <F label="Peso (kg)">
                  <input className={inp} type="number" min="1" max="999" value={form.peso} onChange={e => set('peso', e.target.value)} />
                </F>
                <F label="Tipo de Cabelo">
                  <select className={inp} value={form.tipo_cabelo} onChange={e => set('tipo_cabelo', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {TIPO_CABELO.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </F>
                <F label="Cor do Cabelo">
                  <select className={inp} value={form.cor_cabelo} onChange={e => set('cor_cabelo', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {COR_CABELO.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </F>
                <F label="Cor dos Olhos">
                  <select className={inp} value={form.cor_olhos} onChange={e => set('cor_olhos', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {COR_OLHOS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </F>
                <F label="Tamanho de Sapato">
                  <select className={inp} value={form.sapato} onChange={e => set('sapato', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {SAPATOS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </F>
                <F label="Tamanho de Camisa">
                  <select className={inp} value={form.camisa} onChange={e => set('camisa', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {ROUPA.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </F>
                <F label="Tamanho de Casaco">
                  <select className={inp} value={form.casaco} onChange={e => set('casaco', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {ROUPA.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </F>
                <F label="Tamanho de Calça">
                  <select className={inp} value={form.calca} onChange={e => set('calca', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {CALCAS.map(c => <option key={c} value={c}>{c.replace('Menor_', 'Menor que ')}</option>)}
                  </select>
                </F>
                <F label="Alimentação">
                  <select className={inp} value={form.alimentacao} onChange={e => set('alimentacao', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {ALIMENTACAO.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                  </select>
                </F>
              </div>

              <F label="Tattoo (onde, ou 'Não')">
                <input className={inp} value={form.onde_tattoo} onChange={e => { set('onde_tattoo', e.target.value); set('tem_tattoo', e.target.value.toLowerCase() !== 'não' && e.target.value !== ''); }} />
              </F>
              <F label="Piercing (onde, ou 'Não')">
                <input className={inp} value={form.onde_piercing} onChange={e => { set('onde_piercing', e.target.value); set('tem_piercing', e.target.value.toLowerCase() !== 'não' && e.target.value !== ''); }} />
              </F>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">Licenças de Condução</label>
                <div className="flex flex-wrap gap-6">
                  {[['carta_carro', 'Carro'], ['carta_mota', 'Mota'], ['carta_pesados', 'Pesados']].map(([field, label]) => (
                    <label key={field} className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={form[field as keyof typeof form] as boolean} onChange={e => set(field, e.target.checked)} className="w-5 h-5 text-brand-600 rounded" />
                      <span className="text-gray-700 font-medium">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3 - Habilidades */}
          {step === 3 && (
            <div className="space-y-8">
              <h2 className="text-2xl font-bold text-gray-800 border-b pb-4">Habilidades</h2>
              <CG titulo="Idiomas" items={IDIOMAS} selected={form.idiomas_falas} field="idiomas_falas" toggle={toggleArray} />
              <CG titulo="Artes Marciais / Luta" items={LUTAS} selected={form.habilidades_luta} field="habilidades_luta" toggle={toggleArray} />
              <CG titulo="Dança" items={DANCAS} selected={form.habilidades_danca} field="habilidades_danca" toggle={toggleArray} />
              <CG titulo="Desporto" items={DESPORTOS} selected={form.habilidades_desporto} field="habilidades_desporto" toggle={toggleArray} />
              <CG titulo="Música / Instrumentos" items={MUSICA} selected={form.habilidades_musica} field="habilidades_musica" toggle={toggleArray} />
              <CG titulo="Outras Habilidades" items={OUTRAS_HAB} selected={[]} field="_" toggle={() => {}} />
              <F label="Outras habilidades não mencionadas">
                <textarea className={inp} rows={3} value={form.outras_habilidades} onChange={e => set('outras_habilidades', e.target.value)} />
              </F>
            </div>
          )}

          {/* STEP 4 - Fotos & Estado */}
          {step === 4 && (
            <div className="space-y-8">
              {/* Estado */}
              <div>
                <h2 className="text-2xl font-bold text-gray-800 border-b pb-4">Estado</h2>
                <div className="mt-4 max-w-xs">
                  <F label="Estado do agenciado">
                    <select className={inp} value={form.status} onChange={e => set('status', e.target.value)}>
                      {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                  </F>
                </div>
              </div>

              {/* Foto de Perfil */}
              <div>
                <h2 className="text-xl font-bold text-gray-800 border-b pb-3">Foto de Perfil</h2>
                <div className="mt-4 flex items-start gap-6">
                  <div className="flex-shrink-0">
                    {fotoPerfil ? (
                      <img src={fotoPerfil.startsWith('http') || fotoPerfil.startsWith('data') ? fotoPerfil : `${MEDIA_BASE}${fotoPerfil}`} alt="Perfil" className="w-28 h-28 rounded-full object-cover border-4 border-brand-200" />
                    ) : (
                      <div className="w-28 h-28 rounded-full bg-brand-100 flex items-center justify-center text-brand-400 text-4xl border-4 border-brand-200">?</div>
                    )}
                  </div>
                  <div>
                    <label className="cursor-pointer inline-block bg-brand-50 border border-brand-300 text-brand-700 px-4 py-2 rounded-lg hover:bg-brand-100 transition text-sm font-medium">
                      {fotoPerfil ? 'Alterar foto de perfil' : 'Adicionar foto de perfil'}
                      <input type="file" accept="image/*" className="hidden" onChange={e => handleFotoPerfilChange(e.target.files?.[0] || null)} />
                    </label>
                    {errors.foto_perfil && <p className="text-red-500 text-xs mt-1">{errors.foto_perfil}</p>}
                  </div>
                </div>
              </div>

              {/* Composite */}
              <div>
                <h2 className="text-xl font-bold text-gray-800 border-b pb-3">Composite</h2>
                <div className="mt-4 flex items-start gap-6">
                  <div className="flex-shrink-0">
                    {compositePreview ? (
                      <img
                        src={compositePreview.startsWith('http') || compositePreview.startsWith('data') ? compositePreview : `${MEDIA_BASE}${compositePreview}`}
                        alt="Composite"
                        className="h-40 w-auto rounded-xl object-contain border-2 border-gray-200 bg-gray-50"
                      />
                    ) : (
                      <div className="h-40 w-32 rounded-xl bg-gray-100 flex items-center justify-center border-2 border-dashed border-gray-300 text-gray-300 text-4xl">🖼</div>
                    )}
                  </div>
                  <div>
                    <label className="cursor-pointer inline-block bg-brand-50 border border-brand-300 text-brand-700 px-4 py-2 rounded-lg hover:bg-brand-100 transition text-sm font-medium">
                      {compositePreview ? 'Alterar composite' : 'Adicionar composite'}
                      <input type="file" accept="image/*" className="hidden" onChange={e => handleCompositeChange(e.target.files?.[0] || null)} />
                    </label>
                    {errors.composite && <p className="text-red-500 text-xs mt-1">{errors.composite}</p>}
                  </div>
                </div>
              </div>

              {/* Fotos */}
              <div>
                <h2 className="text-xl font-bold text-gray-800 border-b pb-3">Fotos de Inscrição</h2>
                <p className="text-sm text-gray-500 mt-1 mb-4">Clica numa foto para a substituir. Fotos sem alteração mantêm-se.</p>
                <div className="grid grid-cols-2 gap-4">
                  {FOTOS_CONFIG.map(foto => {
                    const preview = newFotoPreviews[foto.key];
                    const current = currentFotos[foto.key];
                    const displayUrl = preview || (current ? (current.startsWith('http') ? current : `${MEDIA_BASE}${current}`) : null);

                    return (
                      <div key={foto.key} className={`border-2 border-dashed rounded-xl overflow-hidden transition ${preview ? 'border-green-400' : current ? 'border-gray-300' : 'border-gray-200'}`}>
                        {displayUrl ? (
                          <label className="cursor-pointer block">
                            <div className="relative">
                              <img src={displayUrl} alt={foto.label} className="w-full h-72 object-contain bg-gray-50" />
                              {preview && (
                                <span className="absolute top-2 right-2 bg-green-500 text-white text-xs px-2 py-1 rounded">Nova</span>
                              )}
                            </div>
                            <p className="text-xs text-gray-500 text-center py-2 px-1">{foto.label}</p>
                            <input type="file" accept="image/*" className="hidden" onChange={e => handleFotoChange(foto.key, e.target.files?.[0] || null)} />
                          </label>
                        ) : (
                          <label className="cursor-pointer flex flex-col items-center justify-center h-72 bg-gray-50 hover:bg-gray-100 transition">
                            <span className="text-4xl text-gray-300 mb-2">📷</span>
                            <span className="text-xs text-gray-400 text-center px-2">{foto.label}</span>
                            <span className="text-xs text-gray-300 mt-1">Adicionar</span>
                            <input type="file" accept="image/*" className="hidden" onChange={e => handleFotoChange(foto.key, e.target.files?.[0] || null)} />
                          </label>
                        )}
                        {errors[foto.key] && <p className="text-red-500 text-xs px-2 pb-2">{errors[foto.key]}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex justify-between mt-8 pt-6 border-t">
            {step > 1 ? (
              <button onClick={() => { setStep(s => s - 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="bg-gray-200 text-gray-700 px-6 py-3 rounded-lg hover:bg-gray-300 transition font-medium">
                ← Anterior
              </button>
            ) : (
              <Link href={`/dashboard/agenciados/${id}`} className="bg-gray-200 text-gray-700 px-6 py-3 rounded-lg hover:bg-gray-300 transition font-medium">
                Cancelar
              </Link>
            )}
            {step < STEP_LABELS.length ? (
              <button onClick={handleNext} className="bg-brand-600 text-white px-6 py-3 rounded-lg hover:bg-brand-700 transition font-medium">
                Seguinte →
              </button>
            ) : (
              <button onClick={handleSubmit} disabled={saving} className="bg-green-600 text-white px-8 py-3 rounded-lg hover:bg-green-700 transition font-medium disabled:opacity-50">
                {saving ? 'A guardar...' : 'Guardar Alterações'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function F({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
      {hint && !error && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
      {error && <p className="text-xs text-red-500 mt-1">⚠️ {error}</p>}
    </div>
  );
}

function CG({ titulo, items, selected, field, toggle }: { titulo: string; items: string[]; selected: string[]; field: string; toggle: (f: string, v: string) => void }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">{titulo}</h3>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
        {items.map(item => (
          <label key={item} className="flex items-center gap-2 cursor-pointer text-sm hover:bg-gray-50 p-1 rounded">
            <input type="checkbox" checked={selected.includes(item)} onChange={() => toggle(field, item)} className="w-4 h-4 text-brand-600 rounded" />
            <span className="text-gray-700">{item}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
