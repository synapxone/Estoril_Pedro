"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import {
  Menu,
  X,
  ArrowRight,
  ChevronDown,
  Mail,
  MapPin,
  Phone,
  Instagram,
  Facebook,
  Youtube,
  ArrowUpRight,
  MessageCircle,
  Users,
  CreditCard,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { destaqueImages, galeriaImages } from "@/lib/images"
import { websitePublicAPI } from "@/lib/api"

// ─── Animation Variants ───────────────────────────────────────────────────────

const fadeIn = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
}

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
}

const itemFadeIn = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
}

// ─── FAQ Data ─────────────────────────────────────────────────────────────────

const faqInscricao = [
  {
    id: "i1",
    q: "Como me inscrevo na Estoril Models?",
    a: 'Basta aceder ao site estorilmodels.com, clicar na opção "Inscreve-te" e preencher o formulário de inscrição.',
  },
  {
    id: "i2",
    q: "O que vai acontecer a seguir?",
    a: "Após submissão da inscrição, se todos os campos estiverem preenchidos, inclusivamente com fotos suficientes, irás receber um e-mail com os termos da agência e a confirmação da inscrição.",
  },
  {
    id: "i3",
    q: "Será que eu tenho o perfil da agência?",
    a: 'A Estoril Models é uma agência de "real talent" — pessoas reais. Todos os perfis são bem-vindos, com toda a sua diversidade.',
  },
  {
    id: "i4",
    q: "Existe alguma limitação de idade para ser agenciado?",
    a: "Não existe limite de idade. Estamos abertos a talentos de todas as idades.",
  },
  {
    id: "i5",
    q: "Eu preciso pagar alguma coisa?",
    a: "Não! A inscrição é completamente gratuita.",
  },
  {
    id: "i6",
    q: "É preciso fazer um book?",
    a: "É importante ter fotos de qualidade que mostrem a tua personalidade. Precisas de pelo menos uma foto de corpo inteiro, meia corpo, perfil e face. Fundos neutros é o melhor. Não envies fotos com filtros ou muito maquilhadas. As fotos devem ser recentes.",
  },
  {
    id: "i7",
    q: "Como serei selecionado(a) para os trabalhos?",
    a: "Nós contactamos todos os agenciados por meio das nossas plataformas digitais e pelo WhatsApp para que fiques alerta dos castings e trabalhos disponíveis o mais rápido possível.",
  },
  {
    id: "i8",
    q: "E se eu não quiser fazer determinado trabalho?",
    a: "Não há problema! Qualquer casting fora das tuas preferências ou disponibilidade é totalmente compreendido. Pedimos apenas que comuniques atempadamente qualquer indisponibilidade.",
  },
]

const faqPagamento = [
  {
    id: "p1",
    q: "Como funciona o pagamento?",
    a: "O pagamento por cada trabalho realizado fica normalmente disponível entre 60 a 90 dias após a data de realização. A agência envia um e-mail ao agenciado com todos os detalhes dos contratos realizados. O pagamento é feito via transferência bancária para o agenciado.",
  },
  {
    id: "p2",
    q: "O recibo vem em meu nome?",
    a: "Entre em contacto com a agência para esclarecimentos sobre a emissão de recibos e documentação fiscal.",
  },
  {
    id: "p3",
    q: "Qual a diferença entre Recibo Verde e Isolado?",
    a: "Recibo Verde — Para emitir recibo verde é preciso ter atividade aberta nas Finanças, permitindo emitir um ou mais recibos dentro das diferentes atividades.\n\nRecibo Isolado — Para emitir um recibo isolado não é necessário ter atividade aberta; a declaração é entregue uma vez por ano às Finanças.",
  },
  {
    id: "p4",
    q: "Qual o valor dos cachets?",
    a: "Os cachets variam para cada casting. Estes valores são definidos pelo cliente e informados ao talento na convocatória para o casting. Em caso de qualquer dúvida, contacta-nos para estorilmodels@estorilmodels.pt.",
  },
]

// ─── FAQ Accordion Item ───────────────────────────────────────────────────────

function FaqItem({
  id,
  q,
  a,
  isOpen,
  onToggle,
}: {
  id: string
  q: string
  a: string
  isOpen: boolean
  onToggle: () => void
}) {
  return (
    <div className="border-b border-white/10 last:border-0">
      <button
        onClick={onToggle}
        className="flex w-full items-center justify-between py-5 text-left text-sm font-medium text-white hover:text-[#B8962E] transition-colors"
      >
        <span className="pr-4 leading-snug">{q}</span>
        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="shrink-0"
        >
          <ChevronDown className="h-4 w-4 text-[#B8962E]" />
        </motion.div>
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <p className="pb-5 text-sm text-white/60 whitespace-pre-line leading-relaxed">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ApiProjeto = { id: number; nome: string; descricao: string; tipo: string; universo: string; imagens: { url: string | null; imagem_principal: boolean; legenda: string }[] }

export function EstorilModelsLanding() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [scrollY, setScrollY] = useState(0)
  const [openFaq, setOpenFaq] = useState<string | null>(null)

  // API-driven data with static fallback
  const [destaqueData, setDestaqueData] = useState<ApiProjeto[]>([])
  const [galeriaData, setGaleriaData] = useState<ApiProjeto[]>([])
  const [contactForm, setContactForm] = useState({ nome: '', email: '', telefone: '', assunto: '', mensagem: '' })
  const [contactStatus, setContactStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [lightboxProjeto, setLightboxProjeto] = useState<ApiProjeto | null>(null)

  useEffect(() => {
    const handleScroll = () => setScrollY(window.scrollY)
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  useEffect(() => {
    websitePublicAPI.getDestaque().then(data => {
      if (Array.isArray(data) && data.length > 0) setDestaqueData(data)
    }).catch(() => {})
    websitePublicAPI.getGaleria().then(data => {
      if (Array.isArray(data) && data.length > 0) setGaleriaData(data)
    }).catch(() => {})
  }, [])

  // Helper to get primary image URL from a project
  const getProjetoImg = (p: ApiProjeto) => {
    const principal = p.imagens?.find(i => i.imagem_principal)
    return principal?.url || p.imagens?.[0]?.url || null
  }

  const getProjetoTag = (p: ApiProjeto) => {
    const u = p.universo?.toUpperCase()
    return u || 'NACIONAL'
  }

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!contactForm.nome || !contactForm.email || !contactForm.assunto || !contactForm.mensagem) return
    setContactStatus('loading')
    try {
      await websitePublicAPI.enviarContacto(contactForm)
      setContactStatus('success')
      setContactForm({ nome: '', email: '', telefone: '', assunto: '', mensagem: '' })
    } catch {
      setContactStatus('error')
    }
  }

  // Use API data if available, fallback to static
  const useApiDestaque = destaqueData.length > 0
  const useApiGaleria = galeriaData.length > 0

  const navItems = [
    { label: "A Agência", href: "#agencia" },
    { label: "No Ar", href: "https://www.youtube.com/channel/UCzxjUl-JXjXv3D_bZLaswAA", external: true },
    { label: "Galeria", href: "#galeria" },
    { label: "Talents", href: "#talents" },
    { label: "FAQ", href: "#faq" },
    { label: "Contacto", href: "#contacto" },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* ══════════════════════════════════════════════
          HEADER
      ══════════════════════════════════════════════ */}
      <motion.header
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.5 }}
        className="sticky top-0 z-50 w-full"
        style={{ backgroundColor: "#7B1C4E" }}
      >
        <div className="h-1 w-full" style={{ backgroundColor: "#B8962E" }} />
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-8">
          {/* Logo */}
          <Link href="/" className="flex items-center">
            <Image
              src="/logo/Estoril_Models-logo_negativo.png"
              alt="Estoril Models"
              width={160}
              height={60}
              className="h-12 w-auto object-contain"
              priority
            />
          </Link>

          {/* Tagline – hidden on small */}
          <p
            className="hidden lg:block text-[10px] tracking-[0.3em] uppercase italic"
            style={{ color: "#B8962E" }}
          >
            Uma Agência de Pessoas
          </p>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-6">
            {navItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="text-[11px] font-medium tracking-widest text-white/80 uppercase transition-colors hover:text-[#B8962E]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* CTA */}
          <Button
            className="hidden md:flex rounded-none text-xs tracking-widest px-6 text-white"
            style={{ backgroundColor: "#B8962E" }}
            asChild
          >
            <Link href="https://estorilmodels.pt/inscricao_estorilmodels" target="_blank" rel="noopener noreferrer">INSCREVE-TE</Link>
          </Button>

          {/* Mobile toggle */}
          <button
            className="flex md:hidden text-white"
            onClick={() => setIsMenuOpen(true)}
            aria-label="Abrir menu"
          >
            <Menu className="h-6 w-6" />
          </button>
        </div>
        <div className="h-0.5 w-full" style={{ backgroundColor: "#B8962E", opacity: 0.5 }} />
      </motion.header>

      {/* ══════════════════════════════════════════════
          MOBILE MENU
      ══════════════════════════════════════════════ */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, x: "100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: "100%" }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-50 flex flex-col md:hidden"
            style={{ backgroundColor: "#7B1C4E" }}
          >
            <div className="h-1 w-full" style={{ backgroundColor: "#B8962E" }} />
            <div className="flex items-center justify-between px-6 h-16">
              <div className="flex items-center">
                <Image
                  src="/logo/Estoril_Models-logo_negativo.png"
                  alt="Estoril Models"
                  width={140}
                  height={52}
                  className="h-11 w-auto object-contain"
                />
              </div>
              <button
                onClick={() => setIsMenuOpen(false)}
                className="text-white"
                aria-label="Fechar menu"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="h-0.5 w-full" style={{ backgroundColor: "#B8962E", opacity: 0.4 }} />
            <nav className="flex flex-col p-10 gap-7">
              {navItems.map((item, i) => (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06 }}
                >
                  <Link
                    href={item.href}
                    {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="text-xl font-semibold tracking-widest text-white/80 uppercase hover:text-[#B8962E] transition-colors"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    {item.label}
                  </Link>
                </motion.div>
              ))}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: navItems.length * 0.06 }}
                className="mt-4"
              >
                <Button
                  className="w-full rounded-none tracking-widest text-white"
                  style={{ backgroundColor: "#B8962E" }}
                  asChild
                >
                  <Link href="https://estorilmodels.pt/inscricao_estorilmodels" target="_blank" rel="noopener noreferrer" onClick={() => setIsMenuOpen(false)}>
                    INSCREVE-TE
                  </Link>
                </Button>
              </motion.div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1">
        {/* ══════════════════════════════════════════════
            HERO
        ══════════════════════════════════════════════ */}
        <section className="relative flex min-h-[88vh] w-full items-center justify-center overflow-hidden">
          {/* Background */}
          <div className="absolute inset-0">
            <Image
              src="https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=1920&q=80"
              alt="Hero — projetor de cinema vintage"
              fill
              className="object-cover"
              priority
            />
            <div className="absolute inset-0" style={{ backgroundColor: "rgba(26,10,16,0.58)" }} />
          </div>

          {/* Content */}
          <div className="relative z-10 mx-auto max-w-4xl px-4 text-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.9 }}
            >
              {/* Logo mark */}
              <div className="mb-8 flex items-center justify-center">
                <Image
                  src="/logo/Estoril_Models-logo_negativo.png"
                  alt="Estoril Models"
                  width={480}
                  height={180}
                  className="h-40 w-auto object-contain"
                  priority
                />
              </div>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.6 }}
                className="mb-5 text-xs uppercase tracking-[0.45em]"
                style={{ color: "#B8962E" }}
              >
                Uma Agência de Pessoas
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.7 }}
                className="mb-6 text-5xl font-bold leading-tight text-white md:text-7xl"
                style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
              >
                Talentos Reais.
                <br />
                <span style={{ color: "#B8962E" }}>Pessoas Reais.</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7, duration: 0.6 }}
                className="mx-auto mb-10 max-w-2xl text-lg text-white/75 md:text-xl"
              >
                Representamos talentos portugueses com toda a sua diversidade.
                <br />
                Inscreve-te gratuitamente e faz parte da nossa família.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9, duration: 0.6 }}
                className="flex items-center justify-center"
              >
                <Button
                  size="lg"
                  className="rounded-none px-14 py-6 text-sm tracking-widest text-white"
                  style={{ backgroundColor: "#B8962E" }}
                  asChild
                >
                  <Link href="https://estorilmodels.pt/inscricao_estorilmodels" target="_blank" rel="noopener noreferrer">INSCREVE-TE</Link>
                </Button>
              </motion.div>
            </motion.div>
          </div>

          {/* Gold bottom stripe */}
          <div
            className="absolute bottom-0 left-0 right-0 h-1"
            style={{ backgroundColor: "#B8962E" }}
          />
        </section>

        {/* ══════════════════════════════════════════════
            STATS BAR
        ══════════════════════════════════════════════ */}
        <section className="w-full py-10" style={{ backgroundColor: "#1A0A10" }}>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={staggerContainer}
            className="mx-auto grid max-w-5xl grid-cols-2 gap-8 px-4 md:grid-cols-4"
          >
            {[
              { value: "2020", label: "Fundada em" },
              { value: "3000+", label: "Talentos Agenciados" },
              { value: "100+", label: "Marcas Parceiras" },
              { value: "1000+", label: "Trabalhos Realizados" },
            ].map((stat, i) => (
              <motion.div key={i} variants={itemFadeIn} className="text-center">
                <div
                  className="text-3xl font-bold md:text-4xl"
                  style={{ color: "#B8962E", fontFamily: "Georgia, serif" }}
                >
                  {stat.value}
                </div>
                <div className="mt-1 text-xs uppercase tracking-widest text-white/50">
                  {stat.label}
                </div>
              </motion.div>
            ))}
          </motion.div>
        </section>

        {/* ══════════════════════════════════════════════
            NO AR — CONTEÚDO EM DESTAQUE
        ══════════════════════════════════════════════ */}
        <section id="no-ar" className="w-full py-20" style={{ backgroundColor: "#111111" }}>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeIn}
            className="mx-auto max-w-7xl px-4 md:px-8"
          >
            {/* Section heading */}
            <div className="mb-14 text-center">
              <p
                className="mb-3 text-xs uppercase tracking-[0.45em]"
                style={{ color: "#B8962E" }}
              >
                Últimos Trabalhos
              </p>
              <h2
                className="text-4xl font-bold tracking-widest text-white md:text-5xl"
                style={{ fontFamily: "Georgia, serif" }}
              >
                CONTEÚDO EM DESTAQUE
              </h2>
              <div className="mx-auto mt-6 h-0.5 w-24" style={{ backgroundColor: "#B8962E" }} />
            </div>

            {/* Bento Grid */}
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              className="grid grid-cols-1 gap-3 md:grid-cols-4 md:grid-rows-2"
            >
              {useApiDestaque ? (
                <>
                  {/* Hero from API */}
                  {destaqueData[0] && (
                    <motion.div
                      variants={itemFadeIn}
                      whileHover={{ scale: 1.02 }}
                      className="group relative h-[400px] cursor-pointer overflow-hidden md:col-span-2 md:row-span-2 md:min-h-[420px]"
                    >
                      {getProjetoImg(destaqueData[0]) ? (
                        <img
                          src={getProjetoImg(destaqueData[0])!}
                          alt={destaqueData[0].nome}
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full bg-gray-800" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-6">
                        <div className="mb-2 inline-block px-3 py-1 text-[10px] tracking-widest text-white" style={{ backgroundColor: "#B8962E" }}>
                          {getProjetoTag(destaqueData[0])}
                        </div>
                        <h3 className="text-xl font-bold text-white whitespace-pre-line">{destaqueData[0].nome}</h3>
                        <Link href="/projetos" className="mt-3 flex items-center gap-2 text-xs tracking-widest transition-all hover:gap-3" style={{ color: "#B8962E" }}>
                          VER PROJETO <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </motion.div>
                  )}
                  {/* Remaining items from API */}
                  {destaqueData.slice(1, 5).map((p, i) => (
                    <motion.div key={p.id || i} variants={itemFadeIn} whileHover={{ scale: 1.02 }} className="group relative h-[200px] cursor-pointer overflow-hidden">
                      {getProjetoImg(p) ? (
                        <img src={getProjetoImg(p)!} alt={p.nome} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                      ) : (
                        <div className="w-full h-full bg-gray-800" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-4">
                        <div className="mb-1 inline-block px-2 py-0.5 text-[9px] tracking-widest text-white" style={{ backgroundColor: "#B8962E" }}>{getProjetoTag(p)}</div>
                        <h3 className="text-sm font-bold leading-snug text-white">{p.nome}</h3>
                        <Link href="/projetos" className="mt-1 flex items-center gap-1 text-[10px] tracking-widest" style={{ color: "#B8962E" }}>
                          VER PROJETO <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </motion.div>
                  ))}
                </>
              ) : (
                <>
                  {/* Static fallback — hero */}
                  <motion.div
                    variants={itemFadeIn}
                    whileHover={{ scale: 1.02 }}
                    className="group relative h-[400px] cursor-pointer overflow-hidden md:col-span-2 md:row-span-2 md:h-auto"
                  >
                    <Image src={destaqueImages.hero.src} alt={destaqueImages.hero.alt} fill className="object-cover transition-transform duration-500 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-6">
                      <div className="mb-2 inline-block px-3 py-1 text-[10px] tracking-widest text-white" style={{ backgroundColor: "#B8962E" }}>{destaqueImages.hero.tag}</div>
                      <h3 className="text-xl font-bold text-white whitespace-pre-line">{destaqueImages.hero.title}</h3>
                      <Link href="/projetos" className="mt-3 flex items-center gap-2 text-xs tracking-widest transition-all hover:gap-3" style={{ color: "#B8962E" }}>
                        VER PROJETO <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </motion.div>
                  {/* Static fallback — smaller items */}
                  {destaqueImages.items.map((item, i) => (
                    <motion.div key={i} variants={itemFadeIn} whileHover={{ scale: 1.02 }} className="group relative h-[200px] cursor-pointer overflow-hidden">
                      <Image src={item.src} alt={item.alt} fill className="object-cover transition-transform duration-500 group-hover:scale-105" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-4">
                        <div className="mb-1 inline-block px-2 py-0.5 text-[9px] tracking-widest text-white" style={{ backgroundColor: "#B8962E" }}>{item.tag}</div>
                        <h3 className="text-sm font-bold leading-snug text-white">{item.title}</h3>
                        <Link href="/projetos" className="mt-1 flex items-center gap-1 text-[10px] tracking-widest" style={{ color: "#B8962E" }}>
                          VER PROJETO <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </motion.div>
                  ))}
                </>
              )}
            </motion.div>

            <div className="mt-10 flex justify-center">
              <Link href="/projetos">
                <Button
                  variant="outline"
                  className="rounded-none tracking-widest"
                  style={{ borderColor: "#B8962E", color: "#B8962E" }}
                >
                  VER TODOS OS TRABALHOS
                </Button>
              </Link>
            </div>
          </motion.div>
        </section>

        {/* ══════════════════════════════════════════════
            A AGÊNCIA
        ══════════════════════════════════════════════ */}
        <section id="agencia" className="w-full bg-white py-24">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeIn}
            className="mx-auto max-w-7xl px-4 md:px-8"
          >
            {/* Heading */}
            <div className="mb-14 text-center">
              <p className="mb-3 text-xs uppercase tracking-[0.45em]" style={{ color: "#B8962E" }}>
                Quem Somos
              </p>
              <h2
                className="text-4xl font-bold tracking-widest md:text-5xl"
                style={{ color: "#7B1C4E", fontFamily: "Georgia, serif" }}
              >
                A AGÊNCIA
              </h2>
              <div className="mx-auto mt-6 h-0.5 w-24" style={{ backgroundColor: "#B8962E" }} />
            </div>

            {/* Story */}
            <div className="mx-auto mb-20 max-w-3xl text-center">
              <p className="text-lg leading-relaxed text-gray-700">
                A{" "}
                <strong style={{ color: "#7B1C4E" }}>ESTORIL MODELS</strong> nasceu no início de
                2020 da união de duas amigas que profissionalmente se complementavam: uma na
                fotografia e outra na publicidade. Ambas com vasta experiência nas suas áreas de
                atuação identificaram uma necessidade de mercado em Portugal — as pessoas precisavam
                de ser representadas por agências que querem trabalhar com pessoas reais, com toda a
                sua diversidade.
              </p>
              <p className="mt-5 text-lg leading-relaxed text-gray-700">
                Desde logo, a agência{" "}
                <strong style={{ color: "#7B1C4E" }}>ESTORIL MODELS</strong> tem como principal
                objetivo ser uma <em>"Agência de Pessoas"</em>.
              </p>
            </div>

            {/* Team */}
            <div className="grid gap-16 md:grid-cols-2">
              {/* Teresa Correia */}
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="flex flex-col gap-8 sm:flex-row"
              >
                <div className="relative mx-auto h-72 w-52 shrink-0 sm:mx-0">
                  <Image
                    src="/imagens/teresa-correia.jpg"
                    alt="Teresa Correia"
                    fill
                    className="object-cover"
                  />
                  <div
                    className="absolute bottom-0 left-0 right-0 h-1"
                    style={{ backgroundColor: "#B8962E" }}
                  />
                </div>
                <div>
                  <p
                    className="mb-1 text-[10px] uppercase tracking-[0.35em]"
                    style={{ color: "#B8962E" }}
                  >
                    Co-Fundadora
                  </p>
                  <h3
                    className="mb-4 text-2xl font-bold"
                    style={{ color: "#7B1C4E", fontFamily: "Georgia, serif" }}
                  >
                    Teresa Correia
                  </h3>
                  <p className="text-sm leading-relaxed text-gray-600">
                    Fotógrafa com 30 anos de experiência, Teresa é uma das referências do mercado
                    fotográfico português, nomeadamente no lançamento de produtos de grandes empresas,
                    coberturas de eventos e estúdio. No seu portfólio conta com fotografias de
                    diversas celebridades, tendo trabalhado com muitas das marcas mais conhecidas a
                    nível nacional.
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-gray-600">
                    Com a sua crítica e reflexão, Teresa criou os livros digitais da agência e mostra,
                    através das suas lentes, a melhor prestação possível dentro de cada talento.
                  </p>
                </div>
              </motion.div>

              {/* Fabiana Avelar */}
              <motion.div
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="flex flex-col gap-8 sm:flex-row"
              >
                <div className="relative mx-auto h-72 w-52 shrink-0 sm:mx-0">
                  <Image
                    src="/imagens/fabiana-avelar.jpg"
                    alt="Fabiana Avelar"
                    fill
                    className="object-cover"
                  />
                  <div
                    className="absolute bottom-0 left-0 right-0 h-1"
                    style={{ backgroundColor: "#B8962E" }}
                  />
                </div>
                <div>
                  <p
                    className="mb-1 text-[10px] uppercase tracking-[0.35em]"
                    style={{ color: "#B8962E" }}
                  >
                    Co-Fundadora
                  </p>
                  <h3
                    className="mb-4 text-2xl font-bold"
                    style={{ color: "#7B1C4E", fontFamily: "Georgia, serif" }}
                  >
                    Fabiana Avelar
                  </h3>
                  <p className="text-sm leading-relaxed text-gray-600">
                    Actriz e empresária, Fabiana representou em várias novelas da TV Globo no Brasil,
                    além de expressar o seu trabalho em diversas campanhas publicitárias pelo mundo.
                    Em Portugal, ficou conhecida pelo título "O Milagre Segundo Salomé" — o Titanic
                    Português — e pelo seu programa de humor "Tiffó".
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-gray-600">
                    Com o seu know-how em gestão de pessoas e carreiras, Fabiana tem o toque final
                    que torna a Estoril Models um projeto de sucesso.
                  </p>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* ══════════════════════════════════════════════
            GALERIA
        ══════════════════════════════════════════════ */}
        <section id="galeria" className="w-full py-24" style={{ backgroundColor: "#FDF8F0" }}>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeIn}
            className="mx-auto max-w-7xl px-4 md:px-8"
          >
            <div className="mb-14 text-center">
              <p className="mb-3 text-xs uppercase tracking-[0.45em]" style={{ color: "#B8962E" }}>
                Portfólio
              </p>
              <h2
                className="text-4xl font-bold tracking-widest md:text-5xl"
                style={{ color: "#7B1C4E", fontFamily: "Georgia, serif" }}
              >
                GALERIA
              </h2>
              <div className="mx-auto mt-6 h-0.5 w-24" style={{ backgroundColor: "#B8962E" }} />
              <p className="mx-auto mt-6 max-w-xl text-gray-600">
                Algumas das campanhas e projetos em que os nossos talentos participaram
              </p>
            </div>

            <motion.div
              variants={staggerContainer}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              className="grid grid-cols-2 gap-3 md:grid-cols-4"
            >
              {useApiGaleria ? (
                galeriaData.map((p, i) => {
                  const imgUrl = getProjetoImg(p)
                  // First item spans 2 cols and rows, matching static layout
                  const span = i === 0 ? 'col-span-2 row-span-2' : (i >= 6 ? 'col-span-2' : '')
                  const h = i === 0 ? 'h-[420px] md:min-h-[420px]' : (i >= 6 ? 'h-[260px]' : 'h-[200px]')
                  return (
                    <motion.div
                      key={p.id || i}
                      variants={itemFadeIn}
                      whileHover={{ scale: 1.02 }}
                      onClick={() => setLightboxProjeto(p)}
                      className={`group relative cursor-pointer overflow-hidden ${span} ${h}`}
                    >
                      {imgUrl ? (
                        <img src={imgUrl} alt={p.nome} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                      ) : (
                        <div className="w-full h-full bg-gray-300" />
                      )}
                      <div
                        className="absolute inset-0 flex items-center justify-center opacity-0 transition-all duration-300 group-hover:opacity-100"
                        style={{ backgroundColor: "rgba(123,28,78,0.72)" }}
                      >
                        <div className="text-center">
                          <ArrowUpRight className="mx-auto mb-2 h-7 w-7" style={{ color: "#B8962E" }} />
                          <p className="text-sm font-medium tracking-widest text-white">{p.nome}</p>
                        </div>
                      </div>
                    </motion.div>
                  )
                })
              ) : (
                galeriaImages.map((item, i) => (
                  <motion.div
                    key={i}
                    variants={itemFadeIn}
                    whileHover={{ scale: 1.02 }}
                    className={`group relative cursor-pointer overflow-hidden ${item.span} ${item.h}`}
                  >
                    <Image src={item.src} alt={item.title} fill className="object-cover transition-transform duration-500 group-hover:scale-110" />
                    <div
                      className="absolute inset-0 flex items-center justify-center opacity-0 transition-all duration-300 group-hover:opacity-100"
                      style={{ backgroundColor: "rgba(123,28,78,0.72)" }}
                    >
                      <div className="text-center">
                        <ArrowUpRight className="mx-auto mb-2 h-7 w-7" style={{ color: "#B8962E" }} />
                        <p className="text-sm font-medium tracking-widest text-white">{item.title}</p>
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </motion.div>
          </motion.div>
        </section>

        {/* ══════════════════════════════════════════════
            LIGHTBOX — Projeto da Galeria
        ══════════════════════════════════════════════ */}
        <AnimatePresence>
          {lightboxProjeto && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 md:p-8"
              onClick={() => setLightboxProjeto(null)}
            >
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.92, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="relative w-full max-w-5xl max-h-[90vh] overflow-hidden bg-white shadow-2xl"
                onClick={e => e.stopPropagation()}
              >
                {/* Close */}
                <button
                  onClick={() => setLightboxProjeto(null)}
                  className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center bg-black/50 text-white transition-colors hover:bg-black/70"
                >
                  <X className="h-5 w-5" />
                </button>

                <div className="flex flex-col md:flex-row max-h-[90vh]">
                  {/* Image */}
                  <div className="relative w-full md:w-2/3 bg-black flex-shrink-0">
                    {(() => {
                      const allImgs = lightboxProjeto.imagens?.filter(i => i.url) || []
                      const mainImg = allImgs.find(i => i.imagem_principal) || allImgs[0]
                      return mainImg ? (
                        <img
                          src={mainImg.url!}
                          alt={mainImg.legenda || lightboxProjeto.nome}
                          className="w-full h-[300px] md:h-[520px] object-contain"
                        />
                      ) : (
                        <div className="w-full h-[300px] md:h-[520px] flex items-center justify-center text-white/40 text-sm">
                          Sem imagem
                        </div>
                      )
                    })()}
                  </div>

                  {/* Info */}
                  <div className="w-full md:w-1/3 p-6 md:p-8 overflow-y-auto" style={{ backgroundColor: "#FDF8F0" }}>
                    <div
                      className="mb-2 inline-block px-3 py-1 text-[10px] uppercase tracking-widest text-white"
                      style={{ backgroundColor: "#B8962E" }}
                    >
                      {lightboxProjeto.universo?.toUpperCase() || 'NACIONAL'}
                    </div>

                    <h3
                      className="mt-3 text-2xl font-bold tracking-wide"
                      style={{ color: "#7B1C4E", fontFamily: "Georgia, serif" }}
                    >
                      {lightboxProjeto.nome}
                    </h3>

                    <div className="mt-2 flex items-center gap-2">
                      <span
                        className="inline-block px-2 py-0.5 text-[10px] uppercase tracking-widest rounded-full"
                        style={{ backgroundColor: "#7B1C4E", color: "white" }}
                      >
                        {lightboxProjeto.tipo || 'Publicidade'}
                      </span>
                    </div>

                    {lightboxProjeto.descricao && (
                      <p className="mt-5 text-sm leading-relaxed text-gray-600 whitespace-pre-line">
                        {lightboxProjeto.descricao}
                      </p>
                    )}

                    {/* Thumbnail strip */}
                    {lightboxProjeto.imagens && lightboxProjeto.imagens.filter(i => i.url).length > 1 && (
                      <div className="mt-6">
                        <p className="mb-2 text-[10px] uppercase tracking-widest text-gray-400">
                          Imagens do Projeto
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {lightboxProjeto.imagens.filter(i => i.url).map((img, idx) => (
                            <div key={idx} className="relative h-16 overflow-hidden cursor-pointer hover:opacity-80 transition">
                              <img
                                src={img.url!}
                                alt={img.legenda || ''}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ══════════════════════════════════════════════
            TALENTS
        ══════════════════════════════════════════════ */}
        <section id="talents" className="w-full bg-white py-24">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeIn}
            className="mx-auto max-w-7xl px-4 md:px-8"
          >
            <div className="mb-14 text-center">
              <p className="mb-3 text-xs uppercase tracking-[0.45em]" style={{ color: "#B8962E" }}>
                Os Nossos
              </p>
              <h2
                className="text-4xl font-bold tracking-widest md:text-5xl"
                style={{ color: "#7B1C4E", fontFamily: "Georgia, serif" }}
              >
                TALENTS
              </h2>
              <div className="mx-auto mt-6 h-0.5 w-24" style={{ backgroundColor: "#B8962E" }} />
              <p className="mx-auto mt-6 max-w-3xl text-lg text-gray-600">
                Representamos talentos portugueses com toda a sua diversidade — modelos, atores,
                figurantes, influenciadores e muito mais. Pessoas reais para projetos reais.
              </p>
            </div>

            {/* Talent portrait grid */}
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              className="mx-auto mb-16 grid max-w-5xl grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6"
            >
              {[
                "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&q=80",
                "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&q=80",
                "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=200&q=80",
                "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&q=80",
                "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&q=80",
                "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80",
                "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=200&q=80",
                "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&q=80",
                "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&q=80",
                "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=200&q=80",
                "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&q=80",
                "https://images.unsplash.com/photo-1520813792240-56fc4a3765a7?w=200&q=80",
              ].map((img, i) => (
                <motion.div
                  key={i}
                  variants={itemFadeIn}
                  whileHover={{ scale: 1.05, zIndex: 10 }}
                  className="group relative aspect-square cursor-pointer overflow-hidden"
                >
                  <Image
                    src={img}
                    alt={`Talent ${i + 1}`}
                    fill
                    className="object-cover transition-all duration-300 group-hover:brightness-75"
                  />
                  <div
                    className="absolute inset-0 border-2 border-transparent transition-colors duration-300 group-hover:border-[#B8962E]"
                    style={{}}
                  />
                </motion.div>
              ))}
            </motion.div>

            {/* Brands */}
            <div className="mx-auto max-w-5xl p-10" style={{ backgroundColor: "#FDF8F0" }}>
              <p
                className="mb-8 text-center text-[10px] uppercase tracking-[0.4em]"
                style={{ color: "#B8962E" }}
              >
                Marcas que Trabalharam com os Nossos Talentos
              </p>
              <motion.div
                variants={staggerContainer}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6"
              >
                {["Wells", "Loba", "Yamaha", "Maloclinic", "RTP", "Fanta"].map((brand, i) => (
                  <motion.div
                    key={i}
                    variants={itemFadeIn}
                    whileHover={{ scale: 1.05 }}
                    className="flex items-center justify-center border p-4 transition-colors"
                    style={{ borderColor: "rgba(184,150,46,0.35)" }}
                  >
                    <span
                      className="text-sm font-bold tracking-widest"
                      style={{ color: "#7B1C4E" }}
                    >
                      {brand}
                    </span>
                  </motion.div>
                ))}
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* ══════════════════════════════════════════════
            FAQ
        ══════════════════════════════════════════════ */}
        <section id="faq" className="w-full py-24" style={{ backgroundColor: "#7B1C4E" }}>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeIn}
            className="mx-auto max-w-7xl px-4 md:px-8"
          >
            <div className="mb-14 text-center">
              <p className="mb-3 text-xs uppercase tracking-[0.45em]" style={{ color: "#B8962E" }}>
                Tens Dúvidas?
              </p>
              <h2
                className="text-4xl font-bold tracking-widest text-white md:text-5xl"
                style={{ fontFamily: "Georgia, serif" }}
              >
                PERGUNTAS & RESPOSTAS
              </h2>
              <div className="mx-auto mt-6 h-0.5 w-24" style={{ backgroundColor: "#B8962E" }} />
            </div>

            <div className="grid gap-10 md:grid-cols-2 md:gap-16">
              {/* Inscrição */}
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
              >
                <h3
                  className="mb-6 flex items-center gap-3 text-sm font-bold uppercase tracking-widest"
                  style={{ color: "#B8962E" }}
                >
                  <Users className="h-5 w-5" />
                  Inscrição
                </h3>
                <div className="px-6 py-2" style={{ backgroundColor: "rgba(255,255,255,0.05)" }}>
                  {faqInscricao.map((item) => (
                    <FaqItem
                      key={item.id}
                      id={item.id}
                      q={item.q}
                      a={item.a}
                      isOpen={openFaq === item.id}
                      onToggle={() => setOpenFaq(openFaq === item.id ? null : item.id)}
                    />
                  ))}
                </div>
              </motion.div>

              {/* Pagamento */}
              <motion.div
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
              >
                <h3
                  className="mb-6 flex items-center gap-3 text-sm font-bold uppercase tracking-widest"
                  style={{ color: "#B8962E" }}
                >
                  <CreditCard className="h-5 w-5" />
                  Pagamento
                </h3>
                <div className="px-6 py-2" style={{ backgroundColor: "rgba(255,255,255,0.05)" }}>
                  {faqPagamento.map((item) => (
                    <FaqItem
                      key={item.id}
                      id={item.id}
                      q={item.q}
                      a={item.a}
                      isOpen={openFaq === item.id}
                      onToggle={() => setOpenFaq(openFaq === item.id ? null : item.id)}
                    />
                  ))}
                </div>

                {/* CTA box */}
                <div
                  className="mt-8 p-6"
                  style={{ border: "1px solid rgba(184,150,46,0.35)", backgroundColor: "rgba(255,255,255,0.04)" }}
                >
                  <p className="mb-4 text-sm text-white/70">
                    Tens outras dúvidas? Fala connosco diretamente!
                  </p>
                  <Button
                    className="rounded-none tracking-widest text-white"
                    style={{ backgroundColor: "#B8962E" }}
                    asChild
                  >
                    <Link href="mailto:estorilmodels@estorilmodels.pt">
                      ENVIA-NOS UM EMAIL
                    </Link>
                  </Button>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* ══════════════════════════════════════════════
            CONTACTO
        ══════════════════════════════════════════════ */}
        <section id="contacto" className="w-full bg-white py-24">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeIn}
            className="mx-auto max-w-7xl px-4 md:px-8"
          >
            <div className="mb-14 text-center">
              <p className="mb-3 text-xs uppercase tracking-[0.45em]" style={{ color: "#B8962E" }}>
                Fala Connosco
              </p>
              <h2
                className="text-4xl font-bold tracking-widest md:text-5xl"
                style={{ color: "#7B1C4E", fontFamily: "Georgia, serif" }}
              >
                CONTACTO
              </h2>
              <div className="mx-auto mt-6 h-0.5 w-24" style={{ backgroundColor: "#B8962E" }} />
              <p className="mx-auto mt-6 max-w-2xl text-gray-600">
                Temos a nossa carteira para representar o seu produto, a sua marca e o seu negócio.
                Temos muito gosto em mostrar-lhe os nossos agenciados.
              </p>
            </div>

            <div className="grid gap-14 lg:grid-cols-2">
              {/* Info */}
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="space-y-8"
              >
                <h3
                  className="text-lg font-bold tracking-widest uppercase"
                  style={{ color: "#7B1C4E" }}
                >
                  EQUIPA DE BOOKERS
                </h3>

                <div className="space-y-5">
                  {[
                    {
                      icon: <MessageCircle className="h-5 w-5" style={{ color: "#B8962E" }} />,
                      label: "WhatsApp — Figuração",
                      value: "915 280 721",
                      href: "https://wa.me/351915280721",
                    },
                    {
                      icon: <MessageCircle className="h-5 w-5" style={{ color: "#B8962E" }} />,
                      label: "WhatsApp — Casting",
                      value: "913 397 144",
                      href: "https://wa.me/351913397144",
                    },
                    {
                      icon: <Mail className="h-5 w-5" style={{ color: "#B8962E" }} />,
                      label: "Email",
                      value: "estorilmodels@estorilmodels.pt",
                      href: "mailto:estorilmodels@estorilmodels.pt",
                    },
                    {
                      icon: <MapPin className="h-5 w-5" style={{ color: "#B8962E" }} />,
                      label: "Endereço",
                      value: "Av. Gago Coutinho 67A, 2765-326 Estoril",
                      href: null,
                    },
                  ].map((info, i) => (
                    <motion.div
                      key={i}
                      whileHover={{ x: 5 }}
                      className="flex items-start gap-4"
                    >
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center"
                        style={{ backgroundColor: "#7B1C4E" }}
                      >
                        {info.icon}
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-widest text-gray-500">
                          {info.label}
                        </p>
                        {info.href ? (
                          <a
                            href={info.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold transition-colors hover:text-[#B8962E]"
                            style={{ color: "#7B1C4E" }}
                          >
                            {info.value}
                          </a>
                        ) : (
                          <p className="text-gray-600">{info.value}</p>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>

                {/* Social */}
                <div>
                  <p className="mb-4 text-[10px] uppercase tracking-[0.35em] text-gray-400">
                    Redes Sociais
                  </p>
                  <div className="flex gap-3">
                    {[
                      { icon: <Facebook className="h-4 w-4" />, label: "Facebook", href: "https://www.facebook.com/estorilmodels/" },
                      { icon: <Instagram className="h-4 w-4" />, label: "Instagram", href: "https://www.instagram.com/estoril_models/" },
                      { icon: <Youtube className="h-4 w-4" />, label: "YouTube", href: "https://www.youtube.com/channel/UCzxjUl-JXjXv3D_bZLaswAA" },
                    ].map((s, i) => (
                      <motion.a
                        key={i}
                        href={s.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        whileHover={{ y: -3, scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        className="flex h-10 w-10 items-center justify-center transition-colors"
                        style={{ backgroundColor: "#7B1C4E", color: "#B8962E" }}
                        aria-label={s.label}
                      >
                        {s.icon}
                      </motion.a>
                    ))}
                  </div>
                </div>
              </motion.div>

              {/* Form */}
              <motion.div
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="p-8"
                style={{ backgroundColor: "#FDF8F0" }}
              >
                <h3
                  className="mb-1 text-base font-bold uppercase tracking-widest"
                  style={{ color: "#7B1C4E" }}
                >
                  Envia-nos uma Mensagem
                </h3>
                <p className="mb-6 text-sm text-gray-500">
                  Preenche o formulário e entraremos em contacto.
                </p>
                <form className="space-y-4" onSubmit={handleContactSubmit}>
                  {contactStatus === 'success' && (
                    <div className="p-3 bg-green-50 border border-green-200 rounded text-sm text-green-800">
                      Mensagem enviada com sucesso! Entraremos em contacto brevemente.
                    </div>
                  )}
                  {contactStatus === 'error' && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-800">
                      Ocorreu um erro. Por favor tente novamente.
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-medium uppercase tracking-widest text-gray-600">
                        Nome
                      </label>
                      <Input
                        placeholder="O teu nome"
                        value={contactForm.nome}
                        onChange={e => setContactForm(f => ({ ...f, nome: e.target.value }))}
                        className="rounded-none border-[#B8962E]/30 focus-visible:ring-[#7B1C4E]"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-medium uppercase tracking-widest text-gray-600">
                        Telefone
                      </label>
                      <Input
                        type="tel"
                        placeholder="+351 9XX XXX XXX"
                        value={contactForm.telefone}
                        onChange={e => setContactForm(f => ({ ...f, telefone: e.target.value }))}
                        className="rounded-none border-[#B8962E]/30 focus-visible:ring-[#7B1C4E]"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-medium uppercase tracking-widest text-gray-600">
                      Email
                    </label>
                    <Input
                      type="email"
                      placeholder="O teu email"
                      value={contactForm.email}
                      onChange={e => setContactForm(f => ({ ...f, email: e.target.value }))}
                      className="rounded-none border-[#B8962E]/30 focus-visible:ring-[#7B1C4E]"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-medium uppercase tracking-widest text-gray-600">
                      Assunto
                    </label>
                    <Input
                      placeholder="Inscrição / Casting / Outro"
                      value={contactForm.assunto}
                      onChange={e => setContactForm(f => ({ ...f, assunto: e.target.value }))}
                      className="rounded-none border-[#B8962E]/30 focus-visible:ring-[#7B1C4E]"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-medium uppercase tracking-widest text-gray-600">
                      Mensagem
                    </label>
                    <Textarea
                      placeholder="A tua mensagem..."
                      value={contactForm.mensagem}
                      onChange={e => setContactForm(f => ({ ...f, mensagem: e.target.value }))}
                      className="min-h-[100px] rounded-none border-[#B8962E]/30 focus-visible:ring-[#7B1C4E]"
                      required
                    />
                  </div>
                  <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                    <Button
                      type="submit"
                      disabled={contactStatus === 'loading'}
                      className="w-full rounded-none tracking-widest text-white"
                      style={{ backgroundColor: "#7B1C4E" }}
                    >
                      {contactStatus === 'loading' ? 'A ENVIAR...' : 'ENVIAR MENSAGEM'}
                    </Button>
                  </motion.div>
                </form>
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* ══════════════════════════════════════════════
            CTA BANNER
        ══════════════════════════════════════════════ */}
        <section className="relative w-full overflow-hidden py-20" style={{ backgroundColor: "#1A0A10" }}>
          <div className="absolute inset-0 opacity-15">
            <Image
              src="https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1920&q=80"
              alt=""
              fill
              className="object-cover"
              aria-hidden
            />
          </div>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="relative z-10 mx-auto max-w-2xl px-4 text-center"
          >
            <p className="mb-3 text-xs uppercase tracking-[0.45em]" style={{ color: "#B8962E" }}>
              Junta-te a Nós
            </p>
            <h2
              className="mb-5 text-4xl font-bold text-white md:text-5xl"
              style={{ fontFamily: "Georgia, serif" }}
            >
              Pronto para começar?
            </h2>
            <p className="mb-10 text-lg text-white/65">
              Inscreve-te gratuitamente e faz parte da maior agência de pessoas de Portugal.
            </p>
            <Button
              size="lg"
              className="rounded-none px-14 py-6 text-sm tracking-widest text-white"
              style={{ backgroundColor: "#B8962E" }}
              asChild
            >
              <Link href="https://estorilmodels.pt/inscricao_estorilmodels" target="_blank" rel="noopener noreferrer">INSCREVE-TE AGORA</Link>
            </Button>
          </motion.div>
        </section>
      </main>

      {/* ══════════════════════════════════════════════
          FOOTER
      ══════════════════════════════════════════════ */}
      <footer style={{ backgroundColor: "#7B1C4E" }}>
        <div className="h-1 w-full" style={{ backgroundColor: "#B8962E" }} />
        <div className="mx-auto max-w-7xl px-4 py-14 md:px-8">
          <div className="grid gap-10 grid-cols-1 sm:grid-cols-2 md:grid-cols-4">
            {/* Brand */}
            <div className="space-y-4">
              <Link href="/" className="flex items-center">
                <Image
                  src="/logo/Estoril_Models-logo_negativo.png"
                  alt="Estoril Models"
                  width={150}
                  height={56}
                  className="h-12 w-auto object-contain"
                />
              </Link>
              <p className="text-xs italic" style={{ color: "#B8962E" }}>
                Uma Agência de Pessoas
              </p>
              <p className="text-xs leading-relaxed text-white/50">
                Representamos talentos portugueses com toda a sua diversidade, desde 2020.
              </p>
              <div className="flex gap-3 pt-1">
                {[
                  { icon: <Facebook className="h-4 w-4" />, label: "Facebook", href: "https://www.facebook.com/estorilmodels/" },
                  { icon: <Instagram className="h-4 w-4" />, label: "Instagram", href: "https://www.instagram.com/estoril_models/" },
                  { icon: <Youtube className="h-4 w-4" />, label: "YouTube", href: "https://www.youtube.com/channel/UCzxjUl-JXjXv3D_bZLaswAA" },
                ].map((s, i) => (
                  <motion.a
                    key={i}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    whileHover={{ y: -3 }}
                    className="flex h-8 w-8 items-center justify-center border transition-colors"
                    style={{ borderColor: "rgba(184,150,46,0.45)", color: "#B8962E" }}
                    aria-label={s.label}
                  >
                    {s.icon}
                  </motion.a>
                ))}
              </div>
            </div>

            {/* Navigation */}
            <div>
              <h3
                className="mb-5 text-[10px] font-medium uppercase tracking-[0.35em]"
                style={{ color: "#B8962E" }}
              >
                Navegação
              </h3>
              <nav className="flex flex-col gap-2.5">
                {navItems.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="text-sm text-white/55 transition-colors hover:text-[#B8962E]"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            {/* Services */}
            <div>
              <h3
                className="mb-5 text-[10px] font-medium uppercase tracking-[0.35em]"
                style={{ color: "#B8962E" }}
              >
                Serviços
              </h3>
              <div className="flex flex-col gap-2.5">
                {[
                  "Figuração",
                  "Casting",
                  "Modelos",
                  "Atores",
                  "Influenciadores",
                  "Eventos",
                ].map((item) => (
                  <span key={item} className="text-sm text-white/55">
                    {item}
                  </span>
                ))}
              </div>
            </div>

            {/* Contact */}
            <div>
              <h3
                className="mb-5 text-[10px] font-medium uppercase tracking-[0.35em]"
                style={{ color: "#B8962E" }}
              >
                Contacto
              </h3>
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "#B8962E" }} />
                  <p className="text-sm text-white/55">Av. Gago Coutinho 67A, 2765-326 Estoril</p>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0" style={{ color: "#B8962E" }} />
                  <a
                    href="https://wa.me/351915280721"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-white/55 transition-colors hover:text-[#B8962E]"
                  >
                    915 280 721 (Figuração)
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0" style={{ color: "#B8962E" }} />
                  <a
                    href="https://wa.me/351913397144"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-white/55 transition-colors hover:text-[#B8962E]"
                  >
                    913 397 144 (Casting)
                  </a>
                </div>
                <div className="flex items-start gap-2">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "#B8962E" }} />
                  <a
                    href="mailto:estorilmodels@estorilmodels.pt"
                    className="break-all text-xs text-white/55 transition-colors hover:text-[#B8962E]"
                  >
                    estorilmodels@estorilmodels.pt
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="h-px w-full" style={{ backgroundColor: "rgba(184,150,46,0.3)" }} />
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 md:flex-row md:px-8">
          <p className="text-xs text-white/35">
            © {new Date().getFullYear()} Estoril Models. Todos os direitos reservados.
          </p>
          <p className="text-xs text-white/35">Desenvolvido em Portugal</p>
        </div>
        <div className="h-1 w-full" style={{ backgroundColor: "#B8962E" }} />
      </footer>
    </div>
  )
}
