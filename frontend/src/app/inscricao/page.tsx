'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Script from 'next/script';
import axios from 'axios';

const RECAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || '';

declare global {
  interface Window {
    grecaptcha: {
      ready: (cb: () => void) => void;
      execute: (siteKey: string, opts: { action: string }) => Promise<string>;
    };
  }
}

// ─── Opções ───────────────────────────────────────────────────────────────────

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
const IDIOMAS = ['Inglês','Português PT','Português BR','Espanhol','Francês','Mandarim','Alemão','Italiano','Japonês','Russo','Ucraniano','Grego','Hindi','Bengali','Árabe','Turco','Polaco','Criolo','Romeno','Holandês','Coreano','Norueguês','Punjabi','Tailandês'];
const DANCAS = ['Africana','Árabe','Ballet','Breakdance','Contemporânea','De Rua','Dança do Ventre','Fit dance','Flamenco','Forró','Funk','Hip Hop','Kizomba','Merengue','Oriental','Pole dance','Samba','Sapateado','Tango','Zouk','Zumba'];
const DESPORTOS = ['Andebol','Atletismo','Badminton','Basquetebol','Bilhar','Bodyboard','Corrida','Crossfit','Futsal','Futebol','Futevólei','Ginastica Acrobatica','Ginástica Artística','Ginastica Rítmica','Golf','Hóquei','Kitesurf','Mergulho livre','Natação','Padel','Patinagem','Pilates','Ténis de Mesa','Polo Aquatico','Remo','Rugby','Patinagem no Gelo','Skate','Ski','Mergulho Snorkel','Snowboard','Squash','Stand Up Pddle','Surf','Ténis','Ténis de Praia','Tiro com Arco','Triatlo','Trotinete','Vela','Voleibol','Wakeboard','Windsurf','Yoga'];
const LUTAS = ['Boxe','Esgrima','Judo','Kickbox','Kong Fu','Muay Thai','Taekwondo','Capoeira','Jiu-jitsu','Karate','Krav Maga','MMA','Sumo','Tai chi chuan'];
const MUSICA = ['Cantor/a','Acordeão','Agogô','Atabaque','Bandolim','Banjo','Bateria','Berimbau','Caixa','Castanhola','Cavaquinho','Chocalho','Clarinete','Flauta','Flauta transversal','Flautim','Harmonica','Gaita de Foles','Guitarra','Harpa','Lira','Órgão','Piano','Pífaro','Pratos','Repenique','Concertina','Saxofone','Tambor','Tamborim','Teclado','Timbalão de chão','Triângulo','Trombeta','Trombone','Trompa','Trompete','Tuba','Ukelele','Viola','Guitarra clássica','Violino','Violoncelo','Zabumba'];
const OUTRAS_HAB = ['Ator / Atriz','Bowling','Contorcionismo','Cospe-fogo','Forcado','Malabarista','Nadador salvador','Mágico','Palhaço'];
const FOTOS_CONFIG = [
  { key: 'foto_rosto_sorriso', label: '1 - Foto de Rosto a Sorrir 😁', hint: 'Sozinho/a, sem filtros, óculos escuros ou chapéu. (Máx 5MB)' },
  { key: 'foto_corpo_inteiro', label: '2 - Foto de Corpo Inteiro (de Frente)', hint: 'Sozinho/a, sem filtros, óculos escuros ou chapéu. (Máx 5MB)' },
  { key: 'foto_rosto_serio', label: '3 - Foto de Rosto Sério', hint: 'Sozinho/a, sem filtros, óculos escuros ou chapéu. (Máx 5MB)' },
  { key: 'foto_dia_a_dia_1', label: '4 - Foto do Dia a Dia', hint: 'Sozinho/a, sem filtros, óculos escuros ou chapéu. (Máx 5MB)' },
  { key: 'foto_dia_a_dia_2', label: '5 - Foto do Dia a Dia', hint: 'Sozinho/a, sem filtros, óculos escuros ou chapéu. (Máx 5MB)' },
  { key: 'foto_dia_a_dia_3', label: '6 - Foto do Dia a Dia', hint: 'Sozinho/a, sem filtros, óculos escuros ou chapéu. (Máx 5MB)' },
  { key: 'foto_dia_a_dia_4', label: '7 - Foto do Dia a Dia', hint: 'Sozinho/a, sem filtros, óculos escuros ou chapéu. (Máx 5MB)' },
  { key: 'foto_dia_a_dia_5', label: '8 - Foto do Dia a Dia', hint: 'Sozinho/a, sem filtros, óculos escuros ou chapéu. (Máx 5MB)' },
];

const inp = "w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none text-gray-900 placeholder-gray-400";
const inpErr = "w-full px-4 py-2 border border-red-400 rounded-lg focus:ring-2 focus:ring-red-400 focus:border-transparent outline-none text-gray-900 placeholder-gray-400 bg-red-50";
const codInput = "w-20 px-2 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none text-gray-900 text-center font-medium";

const today = new Date().toISOString().split('T')[0];
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function InscricaoPage() {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [aceitouDireitos, setAceitouDireitos] = useState(false);
  const [aceitouRegras, setAceitouRegras] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSig, setHasSig] = useState(false);

  // ─── Security: timestamp + reCAPTCHA ────────────────────────────────────
  const formTimestamp = useRef(Math.floor(Date.now() / 1000));
  const [recaptchaReady, setRecaptchaReady] = useState(false);
  const getRecaptchaToken = useCallback(async (): Promise<string> => {
    if (!recaptchaReady || !window.grecaptcha) return '';
    try {
      return await window.grecaptcha.execute(RECAPTCHA_SITE_KEY, { action: 'inscricao' });
    } catch { return ''; }
  }, [recaptchaReady]);

  const [form, setForm] = useState({
    nome_artistico: '', nome_completo: '', data_nascimento: '',
    tipo_identificacao: '', numero_identificacao: '',
    nome_responsavel: '', nif_responsavel: '',
    nif: '', iban: '',
    genero: '', etnia: '',
    email: '',
    telemovel_codigo: '+351', telemovel: '',
    whatsapp_codigo: '+351', whatsapp: '',
    instagram: '', como_conheceu_agencia: '',
    morada: '', localidade: '', codigo_postal: '', pais_residencia: 'Portugal',
    ocupacao: '', outras_agencias: '',
    altura: '', peso: '',
    tipo_cabelo: '', cor_cabelo: '', cor_olhos: '',
    sapato: '', camisa: '', casaco: '', calca: '',
    tem_tattoo: false, onde_tattoo: '',
    tem_piercing: false, onde_piercing: '',
    alimentacao: '',
    carta_carro: false, carta_mota: false, carta_mota_125cc: false, carta_pesados: false, carta_patrao_local: false,
    idiomas_falas: [] as string[],
    habilidades_luta: [] as string[],
    habilidades_danca: [] as string[],
    habilidades_desporto: [] as string[],
    habilidades_musica: [] as string[],
    habilidades_outros: [] as string[],
    outras_habilidades: '',
  });

  const [fotos, setFotos] = useState<Record<string, File | null>>({
    foto_rosto_sorriso: null, foto_corpo_inteiro: null, foto_rosto_serio: null,
    foto_dia_a_dia_1: null, foto_dia_a_dia_2: null, foto_dia_a_dia_3: null,
    foto_dia_a_dia_4: null, foto_dia_a_dia_5: null,
  });
  const [fotoPreviews, setFotoPreviews] = useState<Record<string, string>>({});

  const set = (field: string, value: string | boolean | string[] | File | null) => {
    setForm(prev => ({...prev, [field]: value}));
    if (errors[field]) setErrors(prev => ({...prev, [field]: ''}));
  };

  const toggleArray = (field: string, value: string) => {
    setForm(prev => {
      const arr = prev[field as keyof typeof prev] as string[];
      return {...prev, [field]: arr.includes(value) ? arr.filter(v => v !== value) : [...arr, value]};
    });
  };

  // ─── Tattoo / Piercing choice ────────────────────────────────────────────
  const [tattooQ, setTattooQ] = useState<boolean | null>(null);
  const [piercingQ, setPiercingQ] = useState<boolean | null>(null);

  // ─── Lookup automático de código postal ──────────────────────────────────
  const [cpLoading, setCpLoading] = useState(false);
  const [cpNotFound, setCpNotFound] = useState(false);
  const cpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const cp = form.codigo_postal.trim();
    if (!/^\d{4}-\d{3}$/.test(cp)) {
      setCpNotFound(false);
      return;
    }

    if (cpTimer.current) clearTimeout(cpTimer.current);
    setCpLoading(true);
    setCpNotFound(false);

    cpTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://www.cttcodigopostal.pt/api/v1/${process.env.NEXT_PUBLIC_CTT_API_KEY}/${encodeURIComponent(cp)}`
        );
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const entry = data[0];
          const loc =
            entry.Localidade || entry.localidade ||
            entry.Designacao || entry.designacao ||
            entry.Municipio || entry.municipio || '';
          if (loc) {
            set('localidade', loc);
            setCpNotFound(false);
          } else {
            setCpNotFound(true);
          }
        } else {
          setCpNotFound(true);
        }
      } catch {
        // falha silenciosa — utilizador pode preencher manualmente
      } finally {
        setCpLoading(false);
      }
    }, 600);

    return () => { if (cpTimer.current) clearTimeout(cpTimer.current); };
  }, [form.codigo_postal]);

  const handleFotoChange = (key: string, file: File | null) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setErrors(prev => ({...prev, [key]: 'Máximo 5MB.'})); return; }
    setFotos(prev => ({...prev, [key]: file}));
    const reader = new FileReader();
    reader.onload = e => setFotoPreviews(prev => ({...prev, [key]: e.target?.result as string}));
    reader.readAsDataURL(file);
    if (errors[key]) setErrors(prev => ({...prev, [key]: ''}));
  };

  // ─── Validações ───────────────────────────────────────────────────────────

  const validateStep1 = () => {
    const e: Record<string, string> = {};
    if (!form.nome_artistico.trim()) e.nome_artistico = 'Campo obrigatório';
    if (!form.nome_completo.trim()) e.nome_completo = 'Campo obrigatório';
    if (!form.data_nascimento) e.data_nascimento = 'Campo obrigatório';
    else if (form.data_nascimento > today) e.data_nascimento = 'Data não pode ser no futuro';
    if (!form.tipo_identificacao) e.tipo_identificacao = 'Campo obrigatório';
    if (!form.numero_identificacao.trim()) e.numero_identificacao = 'Campo obrigatório';
    if (!form.nif.trim()) e.nif = 'Campo obrigatório';
    else if (!/^\d{9}$/.test(form.nif)) e.nif = 'NIF deve ter exatamente 9 dígitos numéricos';
    if (!form.iban.trim()) e.iban = 'Campo obrigatório';
    else if (form.iban.length > 34) e.iban = 'IBAN não pode ter mais de 34 caracteres';
    if (!form.genero) e.genero = 'Campo obrigatório';
    if (!form.etnia) e.etnia = 'Campo obrigatório';
    if (!form.email.trim()) e.email = 'Campo obrigatório';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Formato de email inválido';
    if (!form.telemovel.trim()) e.telemovel = 'Campo obrigatório';
    else if (!/^\d{1,11}$/.test(form.telemovel)) e.telemovel = 'Apenas números, máximo 11 dígitos';
    if (!form.whatsapp.trim()) e.whatsapp = 'Campo obrigatório';
    else if (!/^\d{1,11}$/.test(form.whatsapp)) e.whatsapp = 'Apenas números, máximo 11 dígitos';
    if (!form.como_conheceu_agencia) e.como_conheceu_agencia = 'Campo obrigatório';
    if (!form.ocupacao.trim()) e.ocupacao = 'Campo obrigatório';
    if (!form.morada.trim()) e.morada = 'Campo obrigatório';
    if (!form.localidade.trim()) e.localidade = 'Campo obrigatório';
    if (!form.codigo_postal.trim()) e.codigo_postal = 'Campo obrigatório';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateStep2 = () => {
    const e: Record<string, string> = {};
    if (!form.altura) e.altura = 'Campo obrigatório';
    else if (!/^\d{1,3}$/.test(form.altura)) e.altura = 'Máximo 3 dígitos numéricos';
    if (!form.peso) e.peso = 'Campo obrigatório';
    else if (!/^\d{1,3}$/.test(form.peso)) e.peso = 'Máximo 3 dígitos numéricos';
    if (!form.tipo_cabelo) e.tipo_cabelo = 'Campo obrigatório';
    if (!form.cor_cabelo) e.cor_cabelo = 'Campo obrigatório';
    if (!form.cor_olhos) e.cor_olhos = 'Campo obrigatório';
    if (!form.sapato) e.sapato = 'Campo obrigatório';
    if (!form.camisa) e.camisa = 'Campo obrigatório';
    if (!form.casaco) e.casaco = 'Campo obrigatório';
    if (!form.calca) e.calca = 'Campo obrigatório';
    if (!form.alimentacao) e.alimentacao = 'Campo obrigatório';
    if (tattooQ === null) e.onde_tattoo = 'Por favor responde à pergunta';
    else if (tattooQ === true && !form.onde_tattoo.trim()) e.onde_tattoo = 'Campo obrigatório';
    if (piercingQ === null) e.onde_piercing = 'Por favor responde à pergunta';
    else if (piercingQ === true && !form.onde_piercing.trim()) e.onde_piercing = 'Campo obrigatório';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateStep3 = () => {
    const e: Record<string, string> = {};
    if (form.idiomas_falas.length === 0) e.idiomas_falas = 'Seleciona pelo menos um idioma';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateStep4 = () => {
    const e: Record<string, string> = {};
    FOTOS_CONFIG.forEach(f => { if (!fotos[f.key]) e[f.key] = 'Foto obrigatória'; });
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateStep5 = () => {
    const e: Record<string, string> = {};
    if (!hasSig) e.assinatura = 'Assinatura obrigatória';
    if (!aceitouDireitos) e.direitos = 'Deves aceitar os Direitos de Imagem';
    if (!aceitouRegras) e.regras = 'Deves aceitar as Regras de Agenciamento';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleNext = () => {
    let valid = true;
    if (step === 1) valid = validateStep1();
    if (step === 2) valid = validateStep2();
    if (step === 3) valid = validateStep3();
    if (step === 4) valid = validateStep4();
    if (!valid) { window.scrollTo({top: 0, behavior: 'smooth'}); return; }
    setStep(s => s + 1);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleSubmit = async () => {
    if (!validateStep5()) { window.scrollTo({top: 0, behavior: 'smooth'}); return; }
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

      Object.entries(fotos).forEach(([key, file]) => {
        if (file) formData.append(key, file);
      });

      if (canvasRef.current && hasSig) {
        const blob = await new Promise<Blob | null>(resolve => {
          canvasRef.current!.toBlob(b => resolve(b), 'image/png');
        });
        if (blob) formData.append('assinatura', blob, 'assinatura.png');
      }

      // ── Security fields ──
      const honeypot = (document.getElementById('website') as HTMLInputElement)?.value || '';
      if (honeypot) formData.append('website', honeypot);
      formData.append('_form_timestamp', String(formTimestamp.current));
      const recaptchaToken = await getRecaptchaToken();
      if (recaptchaToken) formData.append('recaptcha_token', recaptchaToken);

      await axios.post(`${API_URL}/inscricao/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setSubmitted(true);
      window.scrollTo({top: 0, behavior: 'smooth'});
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string; errors?: Record<string, string> } } };
      const data = axiosErr.response?.data;
      if (data?.errors) {
        setErrors(data.errors);
        setGlobalError('Por favor corrige os campos assinalados.');
      } else {
        setGlobalError(
          data?.error ||
          'Erro ao enviar inscrição. Tenta novamente.'
        );
      }
      window.scrollTo({top: 0, behavior: 'smooth'});
    } finally {
      setSaving(false);
    }
  };

  // ─── Canvas de assinatura ─────────────────────────────────────────────────

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSig(true);
  };

  const stopDraw = () => setIsDrawing(false);

  const clearSig = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSig(false);
  };

  const gerarPDFDireitos = async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const jspdfModule: any = await import('jspdf');
    const jsPDF = jspdfModule.default ?? jspdfModule.jsPDF;
    const doc = new jsPDF();
    const dataAtual = new Date().toLocaleDateString('pt-PT', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('DECLARAÇÃO DE AUTORIZAÇÃO E CEDÊNCIA DOS DIREITOS', 105, 40, { align: 'center' });
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    const texto = `Eu, ${form.nome_artistico || '[Nome Artístico]'}, com NIF ${form.nif || '[NIF]'} autorizo, a agência ESTORIL MODELS com NIF 506932818, e nos mais amplos termos por direito permitidos, a me representar perante as produtoras, diretores de castings e demais clientes, a assinar por mim os devidos contratos, autorizações de imagem, e demais documentos necessários para que eu posso realizar os trabalhos por ela assim contratados.\n\nEsta autorização será por tempo ilimitado enquanto eu, estiver agenciado.`;
    const linhas = doc.splitTextToSize(texto, 160);
    doc.text(linhas, 25, 70);
    if (canvasRef.current && hasSig) {
      const sigData = canvasRef.current.toDataURL('image/png');
      doc.addImage(sigData, 'PNG', 65, 160, 80, 40);
    }
    doc.text(`Estoril Models, ${dataAtual}`, 25, 220);
    doc.save(`${form.nome_artistico || 'Declaracao'} - Declaração de Autorização.pdf`);
  };

  // ─── Sucesso ──────────────────────────────────────────────────────────────

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-brand-50 to-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-10 max-w-lg w-full text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-800 mb-3">Obrigado, {form.nome_artistico}!</h1>
          <p className="text-gray-600 text-lg mb-5">A tua inscrição foi recebida com sucesso!</p>
          <div className="bg-brand-50 border border-brand-100 rounded-xl p-4 mb-6 text-left">
            <p className="text-brand-800 font-medium mb-1">📧 Atenção ao teu email:</p>
            <p className="text-brand-700 font-bold text-lg">{form.email}</p>
            <p className="text-brand-600 text-sm mt-1">É por este email que vamos responder à tua inscrição.</p>
          </div>
          <p className="text-gray-500 text-sm">
            A nossa equipa irá analisar a tua candidatura e entrar em contacto em breve.
          </p>
        </div>
      </div>
    );
  }

  // ─── Formulário ───────────────────────────────────────────────────────────

  const hasErrors = Object.values(errors).some(e => e !== '');
  const stepLabels = ['Informação Pessoal', 'Características Físicas', 'Habilidades', 'Fotos', 'Documentos'];

  return (
    <div className="inscricao-form min-h-screen bg-gray-50">
      {/* reCAPTCHA v3 */}
      <Script
        src={`https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`}
        onReady={() => {
          window.grecaptcha.ready(() => setRecaptchaReady(true));
        }}
      />

      {/* Honeypot — invisible to humans, bots fill it */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', top: '-9999px', opacity: 0, height: 0, overflow: 'hidden' }}>
        <label htmlFor="website">Website</label>
        <input type="text" id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {/* Header standalone */}
      <header className="bg-brand-600 shadow-lg">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center">
            <img src="/logo.jpg" alt="Estoril Models" className="h-10 object-contain" />
          </div>
          <span className="text-white/70 text-sm">Formulário de Inscrição</span>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-8">

        {/* Steps */}
        <div className="flex items-center justify-center mb-8 gap-1 flex-wrap">
          {stepLabels.map((label, i) => (
            <div key={i} className="flex items-center">
              <div className={`flex items-center gap-1 px-3 py-2 rounded-full text-xs font-medium transition ${
                step === i+1 ? 'bg-brand-600 text-white' :
                step > i+1 ? 'bg-green-500 text-white' :
                'bg-gray-200 text-gray-500'
              }`}>
                <span>{step > i+1 ? '✓' : i+1}</span>
                <span className="hidden md:block">{label}</span>
              </div>
              {i < 4 && <div className="w-4 h-0.5 bg-gray-300 mx-1"/>}
            </div>
          ))}
        </div>

        {globalError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
            {globalError}
          </div>
        )}
        {hasErrors && (
          <div className="bg-orange-50 border border-orange-200 text-orange-700 px-4 py-3 rounded-lg mb-6">
            ⚠️ Por favor preenche todos os campos obrigatórios assinalados a vermelho.
          </div>
        )}

        <div className="bg-white rounded-xl shadow-lg p-8">

          {/* STEP 1 - Informação Pessoal */}
          {step === 1 && (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-gray-800 border-b pb-4">Informação Pessoal</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <F label="Nome Artístico *" error={errors.nome_artistico} hint="Nome usado pela agência para comunicar contigo">
                  <input className={errors.nome_artistico ? inpErr : inp} value={form.nome_artistico} onChange={e => set('nome_artistico', e.target.value)} placeholder="Ex: Pedro M"/>
                </F>
                <F label="Nome Completo *" error={errors.nome_completo}>
                  <input className={errors.nome_completo ? inpErr : inp} value={form.nome_completo} onChange={e => set('nome_completo', e.target.value)} placeholder="Nome completo"/>
                </F>
                <F label="Data de Nascimento *" error={errors.data_nascimento} hint={(() => {
                  if (!form.data_nascimento) return undefined;
                  const d = new Date(form.data_nascimento);
                  const hoje = new Date();
                  const anos = hoje.getFullYear() - d.getFullYear() -
                    ((hoje.getMonth() + 1) * 100 + hoje.getDate() < (d.getMonth() + 1) * 100 + d.getDate() ? 1 : 0);
                  return `Idade: ${anos} anos`;
                })()}>
                  <input className={errors.data_nascimento ? inpErr : inp} type="date" max={today} value={form.data_nascimento} onChange={e => set('data_nascimento', e.target.value)}/>
                </F>
                <F label="Tipo de Identificação *" error={errors.tipo_identificacao}>
                  <select className={errors.tipo_identificacao ? inpErr : inp} value={form.tipo_identificacao} onChange={e => set('tipo_identificacao', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {TIPO_ID.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </F>
                <F label="Número do Documento *" error={errors.numero_identificacao}>
                  <input className={errors.numero_identificacao ? inpErr : inp} value={form.numero_identificacao} onChange={e => set('numero_identificacao', e.target.value)} placeholder="Número do documento"/>
                </F>
                <F label="NIF *" error={errors.nif} hint="9 dígitos numéricos">
                  <input className={errors.nif ? inpErr : inp} value={form.nif} onChange={e => set('nif', e.target.value.replace(/\D/g, '').slice(0, 9))} placeholder="123456789" maxLength={9}/>
                </F>
                <F label="IBAN *" error={errors.iban} hint="Para receber pagamentos (máx 34 caracteres)">
                  <input className={errors.iban ? inpErr : inp} value={form.iban} onChange={e => set('iban', e.target.value.slice(0, 34))} placeholder="PT50 0000 0000 0000" maxLength={34}/>
                </F>
                <F label="Género *" error={errors.genero}>
                  <select className={errors.genero ? inpErr : inp} value={form.genero} onChange={e => set('genero', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {GENEROS.map(g => <option key={g} value={g}>{g === 'Nao-binario' ? 'Não-binário' : g}</option>)}
                  </select>
                </F>
                <F label="Etnia *" error={errors.etnia}>
                  <select className={errors.etnia ? inpErr : inp} value={form.etnia} onChange={e => set('etnia', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {ETNIAS.map(e => <option key={e} value={e}>{e === 'Indiano_Medio_Oriente' ? 'Indiano / Médio Oriente' : e}</option>)}
                  </select>
                </F>
                <F label="Email *" error={errors.email}>
                  <input className={errors.email ? inpErr : inp} type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="meunome@gmail.com"/>
                </F>
                <F label="Telemóvel *" error={errors.telemovel}>
                  <div className="flex gap-2">
                    <input className={codInput} value={form.telemovel_codigo} onChange={e => set('telemovel_codigo', e.target.value)} placeholder="+351" maxLength={5}/>
                    <input className={`${errors.telemovel ? inpErr : inp} flex-1`} value={form.telemovel} onChange={e => set('telemovel', e.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="912 345 678" maxLength={11}/>
                  </div>
                </F>
                <F label="Contacto WhatsApp *" error={errors.whatsapp}>
                  <div className="flex gap-2">
                    <input className={codInput} value={form.whatsapp_codigo} onChange={e => set('whatsapp_codigo', e.target.value)} placeholder="+351" maxLength={5}/>
                    <input className={`${errors.whatsapp ? inpErr : inp} flex-1`} value={form.whatsapp} onChange={e => set('whatsapp', e.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="912 345 678" maxLength={11}/>
                  </div>
                </F>
                <F label="Instagram">
                  <input className={inp} value={form.instagram} onChange={e => set('instagram', e.target.value)} placeholder="@meuinstagram"/>
                </F>
                <F label="Como ficou a conhecer a nossa Agência? *" error={errors.como_conheceu_agencia}>
                  <select className={errors.como_conheceu_agencia ? inpErr : inp} value={form.como_conheceu_agencia} onChange={e => set('como_conheceu_agencia', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {COMO_CONHECEU.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </F>
                <F label="Ocupação *" error={errors.ocupacao} hint="O que fazes no dia-a-dia">
                  <input className={errors.ocupacao ? inpErr : inp} value={form.ocupacao} onChange={e => set('ocupacao', e.target.value)} placeholder="Estudante, Empregado..."/>
                </F>
                <F label="Estás inscrito em mais alguma agência?" hint="Se não estiveres em nenhuma, deixa em branco">
                  <input className={inp} value={form.outras_agencias} onChange={e => set('outras_agencias', e.target.value)} placeholder="Bendita, Valente, Plural, etc"/>
                </F>
              </div>

              <h3 className="text-lg font-semibold text-gray-700 border-b pb-2 mt-6">Morada</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <F label="Morada *" error={errors.morada}>
                    <input className={errors.morada ? inpErr : inp} value={form.morada} onChange={e => set('morada', e.target.value)} placeholder="Rua, número, andar"/>
                  </F>
                </div>
                <F label="Código Postal *" error={errors.codigo_postal}>
                  <input
                    className={errors.codigo_postal ? inpErr : inp}
                    value={form.codigo_postal}
                    onChange={e => {
                      // Aceita só dígitos, insere o traço automaticamente após 4 dígitos
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 7);
                      const formatted = digits.length > 4
                        ? `${digits.slice(0, 4)}-${digits.slice(4)}`
                        : digits;
                      set('codigo_postal', formatted);
                      set('localidade', '');
                    }}
                    placeholder="1000-001"
                    maxLength={8}
                    inputMode="numeric"
                  />
                </F>
                <F
                  label="Localidade *"
                  error={errors.localidade}
                  hint={cpLoading ? '🔍 A procurar localidade...' : cpNotFound ? 'Código postal não encontrado.' : undefined}
                >
                  <div className="relative">
                    <input
                      className={`${errors.localidade ? inpErr : inp} bg-gray-50 cursor-not-allowed ${cpLoading ? 'pr-10' : ''}`}
                      value={form.localidade}
                      readOnly
                      placeholder="Preenchida automaticamente pelo código postal"
                    />
                    {cpLoading && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2">
                        <svg className="w-4 h-4 animate-spin text-brand-500" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                        </svg>
                      </span>
                    )}
                  </div>
                </F>
                <F label="País de Residência">
                  <input className={inp} value={form.pais_residencia} onChange={e => set('pais_residencia', e.target.value)}/>
                </F>
              </div>

              <h3 className="text-lg font-semibold text-gray-700 border-b pb-2 mt-6">Se menor de idade</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <F label="Nome do Responsável" hint="Preenche apenas se menor de idade">
                  <input className={inp} value={form.nome_responsavel} onChange={e => set('nome_responsavel', e.target.value)} placeholder="Nome completo do responsável"/>
                </F>
                <F label="NIF do Responsável" hint="Preenche apenas se menor de idade">
                  <input className={inp} value={form.nif_responsavel} onChange={e => set('nif_responsavel', e.target.value.replace(/\D/g, '').slice(0, 9))} placeholder="123456789" maxLength={9}/>
                </F>
              </div>

            </div>
          )}

          {/* STEP 2 - Características Físicas */}
          {step === 2 && (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-gray-800 border-b pb-4">Características Físicas</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <F label="Altura (cm) *" error={errors.altura} hint="Ex: 180 (máx 3 dígitos)">
                  <input className={errors.altura ? inpErr : inp} type="number" min="1" max="999" value={form.altura} onChange={e => set('altura', e.target.value.slice(0, 3))} placeholder="180"/>
                </F>
                <F label="Peso (kg) *" error={errors.peso} hint="Ex: 70 (máx 3 dígitos)">
                  <input className={errors.peso ? inpErr : inp} type="number" min="1" max="999" value={form.peso} onChange={e => set('peso', e.target.value.slice(0, 3))} placeholder="70"/>
                </F>
                <F label="Tipo de Cabelo *" error={errors.tipo_cabelo}>
                  <select className={errors.tipo_cabelo ? inpErr : inp} value={form.tipo_cabelo} onChange={e => set('tipo_cabelo', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {TIPO_CABELO.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </F>
                <F label="Cor do Cabelo *" error={errors.cor_cabelo}>
                  <select className={errors.cor_cabelo ? inpErr : inp} value={form.cor_cabelo} onChange={e => set('cor_cabelo', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {COR_CABELO.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </F>
                <F label="Cor dos Olhos *" error={errors.cor_olhos}>
                  <select className={errors.cor_olhos ? inpErr : inp} value={form.cor_olhos} onChange={e => set('cor_olhos', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {COR_OLHOS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </F>
                <F label="Tamanho de Sapato *" error={errors.sapato}>
                  <select className={errors.sapato ? inpErr : inp} value={form.sapato} onChange={e => set('sapato', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {SAPATOS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </F>
                <F label="Tamanho de Camisa *" error={errors.camisa}>
                  <select className={errors.camisa ? inpErr : inp} value={form.camisa} onChange={e => set('camisa', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {ROUPA.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </F>
                <F label="Tamanho de Casaco *" error={errors.casaco}>
                  <select className={errors.casaco ? inpErr : inp} value={form.casaco} onChange={e => set('casaco', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {ROUPA.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </F>
                <F label="Tamanho de Calça *" error={errors.calca}>
                  <select className={errors.calca ? inpErr : inp} value={form.calca} onChange={e => set('calca', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {CALCAS.map(c => <option key={c} value={c}>{c.replace('Menor_', 'Menor que ')}</option>)}
                  </select>
                </F>
                <F label="Alimentação *" error={errors.alimentacao}>
                  <select className={errors.alimentacao ? inpErr : inp} value={form.alimentacao} onChange={e => set('alimentacao', e.target.value)}>
                    <option value="">Escolhe uma opção</option>
                    {ALIMENTACAO.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                  </select>
                </F>
              </div>
              <F label="Tens Tattoo? *" error={errors.onde_tattoo}>
                <div className="flex gap-3">
                  {[{ val: false, label: 'Não' }, { val: true, label: 'Sim' }].map(({ val, label }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setTattooQ(val);
                        set('tem_tattoo', val);
                        set('onde_tattoo', val ? '' : 'Não');
                        if (errors.onde_tattoo) setErrors(prev => ({ ...prev, onde_tattoo: '' }));
                      }}
                      className={`flex-1 py-2 rounded-lg border text-sm font-medium transition ${
                        tattooQ === val
                          ? 'bg-brand-600 border-brand-600 text-white'
                          : 'bg-white border-gray-300 text-gray-700 hover:border-brand-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {tattooQ === true && (
                  <input
                    className={`${errors.onde_tattoo ? inpErr : inp} mt-3`}
                    value={form.onde_tattoo}
                    onChange={e => set('onde_tattoo', e.target.value)}
                    placeholder="Ex: braço, costas, perna..."
                  />
                )}
              </F>
              <F label="Tens Piercing? *" error={errors.onde_piercing}>
                <div className="flex gap-3">
                  {[{ val: false, label: 'Não' }, { val: true, label: 'Sim' }].map(({ val, label }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setPiercingQ(val);
                        set('tem_piercing', val);
                        set('onde_piercing', val ? '' : 'Não');
                        if (errors.onde_piercing) setErrors(prev => ({ ...prev, onde_piercing: '' }));
                      }}
                      className={`flex-1 py-2 rounded-lg border text-sm font-medium transition ${
                        piercingQ === val
                          ? 'bg-brand-600 border-brand-600 text-white'
                          : 'bg-white border-gray-300 text-gray-700 hover:border-brand-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {piercingQ === true && (
                  <input
                    className={`${errors.onde_piercing ? inpErr : inp} mt-3`}
                    value={form.onde_piercing}
                    onChange={e => set('onde_piercing', e.target.value)}
                    placeholder="Ex: orelha, nariz, sobrancelha..."
                  />
                )}
              </F>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">Licenças de Condução</label>
                <div className="flex flex-wrap gap-6">
                  {[['carta_carro','Carro'],['carta_mota','Mota'],['carta_mota_125cc','125cc'],['carta_pesados','Pesados'],['carta_patrao_local','Marinheiro']].map(([field, label]) => (
                    <label key={field} className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={form[field as keyof typeof form] as boolean} onChange={e => set(field, e.target.checked)} className="w-5 h-5 text-brand-600 rounded"/>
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
              <div>
                <CG titulo="Que idiomas falas? *" items={IDIOMAS} selected={form.idiomas_falas} field="idiomas_falas" toggle={(f, v) => { toggleArray(f, v); if (errors.idiomas_falas) setErrors(prev => ({ ...prev, idiomas_falas: '' })); }}/>
                {errors.idiomas_falas && <p className="mt-2 text-sm text-red-600">{errors.idiomas_falas}</p>}
              </div>
              <CG titulo="Que desportos de Luta praticas?" items={LUTAS} selected={form.habilidades_luta} field="habilidades_luta" toggle={toggleArray}/>
              <CG titulo="Que Danças praticas?" items={DANCAS} selected={form.habilidades_danca} field="habilidades_danca" toggle={toggleArray}/>
              <CG titulo="Que Desportos praticas?" items={DESPORTOS} selected={form.habilidades_desporto} field="habilidades_desporto" toggle={toggleArray}/>
              <CG titulo="Que instrumentos Musicais tocas/praticas?" items={MUSICA} selected={form.habilidades_musica} field="habilidades_musica" toggle={toggleArray}/>
              <CG titulo="Outras Habilidades" items={OUTRAS_HAB} selected={form.habilidades_outros} field="habilidades_outros" toggle={toggleArray}/>
              <F label="Outras habilidades não mencionadas">
                <textarea className={inp} rows={3} value={form.outras_habilidades} onChange={e => set('outras_habilidades', e.target.value)} placeholder="Descreve outras habilidades..."/>
              </F>
            </div>
          )}

          {/* STEP 4 - Fotos */}
          {step === 4 && (
            <div className="space-y-8">
              <div>
                <h2 className="text-2xl font-bold text-gray-800 border-b pb-4">Fotos</h2>
                <p className="text-gray-600 mt-2">Precisamos de <strong>8 fotos</strong>. Deve estar sozinho/a, sem filtros, óculos escuros ou chapéu.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {FOTOS_CONFIG.map(foto => (
                  <div key={foto.key} className={`border-2 border-dashed rounded-xl p-4 transition ${errors[foto.key] ? 'border-red-400 bg-red-50' : fotoPreviews[foto.key] ? 'border-green-400 bg-green-50' : 'border-gray-300 hover:border-brand-400'}`}>
                    <p className="font-semibold text-gray-800 mb-1">{foto.label} *</p>
                    <p className="text-xs text-gray-500 mb-3">{foto.hint}</p>
                    {fotoPreviews[foto.key] ? (
                      <div className="relative">
                        <img src={fotoPreviews[foto.key]} alt={foto.label} className="w-full h-48 object-cover rounded-lg"/>
                        <button onClick={() => { setFotos(prev => ({...prev, [foto.key]: null})); setFotoPreviews(prev => ({...prev, [foto.key]: ''})); }} className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-7 h-7 flex items-center justify-center text-sm hover:bg-red-600">✕</button>
                        <p className="text-green-600 text-xs mt-2 font-medium">✅ Foto carregada com sucesso</p>
                      </div>
                    ) : (
                      <label className="cursor-pointer block">
                        <div className="flex flex-col items-center justify-center h-32 bg-white rounded-lg border border-dashed border-gray-300 hover:bg-gray-50 transition">
                          <span className="text-3xl mb-2">📷</span>
                          <span className="text-sm text-gray-500">Clica para fazer upload</span>
                          <span className="text-xs text-gray-400">JPG, PNG (máx 5MB)</span>
                        </div>
                        <input type="file" accept="image/*" className="hidden" onChange={e => handleFotoChange(foto.key, e.target.files?.[0] || null)}/>
                      </label>
                    )}
                    {errors[foto.key] && <p className="text-red-500 text-xs mt-1">⚠️ {errors[foto.key]}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 5 - Documentos */}
          {step === 5 && (
            <div className="space-y-8">
              <h2 className="text-2xl font-bold text-gray-800 border-b pb-4">Documentos e Assinatura</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Assinatura *</label>
                <p className="text-xs text-gray-500 mb-3">Assina com o rato ou dedo no espaço abaixo</p>
                <div className="border-2 border-gray-300 rounded-xl overflow-hidden bg-gray-50">
                  <canvas
                    ref={canvasRef}
                    width={600}
                    height={200}
                    className="w-full cursor-crosshair touch-none"
                    onMouseDown={startDraw}
                    onMouseMove={draw}
                    onMouseUp={stopDraw}
                    onMouseLeave={stopDraw}
                    onTouchStart={startDraw}
                    onTouchMove={draw}
                    onTouchEnd={stopDraw}
                  />
                  <p className="text-center text-gray-400 text-xs pb-2">Assina em cima</p>
                </div>
                <div className="flex items-center gap-4 mt-2">
                  <button onClick={clearSig} className="text-sm text-red-500 hover:text-red-700 underline">Limpar assinatura</button>
                  {hasSig && <span className="text-green-600 text-sm">✅ Assinatura registada</span>}
                </div>
                {errors.assinatura && <p className="text-red-500 text-xs mt-1">⚠️ {errors.assinatura}</p>}
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-700">Documentos para revisão</h3>
                <div className="flex items-center justify-between bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <div>
                    <p className="font-medium text-gray-800">Direitos de Imagem</p>
                    <p className="text-xs text-gray-500">Declaração de autorização com a tua assinatura</p>
                  </div>
                  <button onClick={gerarPDFDireitos} className="bg-brand-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-brand-700 transition">
                    📄 Ver / Descarregar PDF
                  </button>
                </div>
                <div className="flex items-center justify-between bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <div>
                    <p className="font-medium text-gray-800">Regras de Agenciamento</p>
                    <p className="text-xs text-gray-500">Regras da Estoril Models 2025</p>
                  </div>
                  <a href="https://32d022f3516eb22d6260d5407e782b76.cdn.bubble.io/f1768846451238x881269995369795100/Regras_de_agenciamento_EstorilModels%20%281%29.pdf" target="_blank" rel="noopener noreferrer" className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition">
                    📄 Ver PDF
                  </a>
                </div>
              </div>

              <div className="space-y-4 border-t pt-6">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={aceitouDireitos} onChange={e => setAceitouDireitos(e.target.checked)} className="w-5 h-5 mt-0.5 text-brand-600 rounded flex-shrink-0"/>
                  <span className="text-gray-700">
                    Li e concordo com os <button onClick={gerarPDFDireitos} className="text-brand-600 underline hover:text-brand-800">Direitos de Imagem</button>. *
                  </span>
                </label>
                {errors.direitos && <p className="text-red-500 text-xs ml-8">⚠️ {errors.direitos}</p>}

                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={aceitouRegras} onChange={e => setAceitouRegras(e.target.checked)} className="w-5 h-5 mt-0.5 text-brand-600 rounded flex-shrink-0"/>
                  <span className="text-gray-700">
                    Li e concordo com as <a href="https://32d022f3516eb22d6260d5407e782b76.cdn.bubble.io/f1768846451238x881269995369795100/Regras_de_agenciamento_EstorilModels%20%281%29.pdf" target="_blank" rel="noopener noreferrer" className="text-brand-600 underline hover:text-brand-800">Regras de Agenciamento</a>. *
                  </span>
                </label>
                {errors.regras && <p className="text-red-500 text-xs ml-8">⚠️ {errors.regras}</p>}
              </div>
            </div>
          )}

          {/* Botões de navegação */}
          <div className="flex justify-between mt-8 pt-6 border-t">
            {step > 1 ? (
              <button
                onClick={() => { setStep(s => s - 1); setErrors({}); window.scrollTo({top:0,behavior:'smooth'}); }}
                className="bg-gray-200 text-gray-700 px-6 py-3 rounded-lg hover:bg-gray-300 transition font-medium"
              >
                ← Anterior
              </button>
            ) : (
              <div />
            )}
            {step < 5 ? (
              <button onClick={handleNext} className="bg-brand-600 text-white px-6 py-3 rounded-lg hover:bg-brand-700 transition font-medium">
                Seguinte →
              </button>
            ) : (
              <button onClick={handleSubmit} disabled={saving} className="bg-green-600 text-white px-8 py-3 rounded-lg hover:bg-green-700 transition font-medium disabled:opacity-50">
                {saving ? 'A enviar...' : '✅ Submeter Inscrição'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Componentes auxiliares ───────────────────────────────────────────────────

function F({ label, hint, error, children, className = '' }: {
  label: string; hint?: string; error?: string; children: React.ReactNode; className?: string;
}) {
  return (
    <div className={className}>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
      {hint && !error && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
      {error && <p className="text-xs text-red-500 mt-1">⚠️ {error}</p>}
    </div>
  );
}

function CG({ titulo, items, selected, field, toggle }: {
  titulo: string; items: string[]; selected: string[]; field: string; toggle: (f: string, v: string) => void;
}) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">{titulo}</h3>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
        {items.map(item => (
          <label key={item} className="flex items-center gap-2 cursor-pointer text-sm hover:bg-gray-50 p-1 rounded">
            <input type="checkbox" checked={selected.includes(item)} onChange={() => toggle(field, item)} className="w-4 h-4 text-brand-600 rounded"/>
            <span className="text-gray-700">{item}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
