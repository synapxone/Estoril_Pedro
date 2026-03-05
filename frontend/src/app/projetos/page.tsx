"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { ArrowLeft, X } from "lucide-react"
import { projetosImages } from "@/lib/images"
import { websitePublicAPI } from "@/lib/api"

type ApiProjeto = {
  id: number
  nome: string
  descricao: string
  tipo: string
  universo: string
  imagens: { url: string | null; imagem_principal: boolean; legenda: string }[]
}

const TIPO_LABELS: Record<string, string> = {
  publicidade: "Publicidade",
  novela: "Novela",
  filme: "Filme",
  serie: "Série",
  videoclipe: "Videoclipe",
  evento: "Evento",
  outro: "Outro",
}

const fadeIn = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
}

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
}

const itemFadeIn = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
}

export default function ProjetosPage() {
  const [projetos, setProjetos] = useState<ApiProjeto[]>([])
  const [lightbox, setLightbox] = useState<ApiProjeto | null>(null)

  useEffect(() => {
    websitePublicAPI.getAtivos()
      .then(data => {
        if (Array.isArray(data) && data.length > 0) setProjetos(data)
      })
      .catch(() => {})
  }, [])

  const getImg = (p: ApiProjeto) => {
    const principal = p.imagens?.find(i => i.imagem_principal)
    return principal?.url || p.imagens?.[0]?.url || null
  }

  const useApi = projetos.length > 0

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#FDF8F0" }}>
      {/* Header */}
      <header className="w-full" style={{ backgroundColor: "#7B1C4E" }}>
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 md:px-8">
          <Link href="/" className="flex items-center gap-3">
            <Image
              src="/logo/Estoril_Models-logo_negativo.png"
              alt="Estoril Models"
              width={160}
              height={50}
              className="h-10 w-auto"
            />
          </Link>
          <Link
            href="/"
            className="flex items-center gap-2 text-sm tracking-widest text-white/80 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            VOLTAR
          </Link>
        </div>
      </header>

      {/* Title */}
      <motion.div
        initial="hidden"
        animate="visible"
        variants={fadeIn}
        className="mx-auto max-w-7xl px-4 pt-16 pb-10 text-center md:px-8"
      >
        <p className="mb-3 text-xs uppercase tracking-[0.45em]" style={{ color: "#B8962E" }}>
          Portfólio
        </p>
        <h1
          className="text-4xl font-bold tracking-widest md:text-5xl"
          style={{ color: "#7B1C4E", fontFamily: "Georgia, serif" }}
        >
          OS NOSSOS PROJETOS
        </h1>
        <div className="mx-auto mt-6 h-0.5 w-24" style={{ backgroundColor: "#B8962E" }} />
        <p className="mx-auto mt-6 max-w-xl text-gray-600">
          Campanhas publicitárias, ficção, moda e muito mais — conheça os trabalhos realizados pelos nossos talentos.
        </p>
      </motion.div>

      {/* Grid */}
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="mx-auto max-w-7xl px-4 pb-24 md:px-8"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {useApi ? (
            projetos.map((p) => {
              const imgUrl = getImg(p)
              return (
                <motion.div
                  key={p.id}
                  variants={itemFadeIn}
                  onClick={() => setLightbox(p)}
                  className="group relative cursor-pointer overflow-hidden rounded-lg bg-white shadow-sm"
                >
                  <div className="relative aspect-[4/3]">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={p.nome}
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gray-200 flex items-center justify-center text-gray-400 text-sm">
                        Sem imagem
                      </div>
                    )}
                    <div
                      className="absolute inset-0 flex items-end opacity-0 transition-all duration-300 group-hover:opacity-100"
                      style={{ background: "linear-gradient(to top, rgba(123,28,78,0.85) 0%, transparent 60%)" }}
                    >
                      <div className="p-4">
                        <span
                          className="mb-1 inline-block px-2 py-0.5 text-[9px] uppercase tracking-widest text-white"
                          style={{ backgroundColor: "#B8962E" }}
                        >
                          {TIPO_LABELS[p.tipo] || p.tipo}
                        </span>
                        <p className="text-sm font-medium tracking-wide text-white">{p.nome}</p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )
            })
          ) : (
            projetosImages.map((item, i) => (
              <motion.div
                key={i}
                variants={itemFadeIn}
                className="group relative cursor-pointer overflow-hidden rounded-lg bg-white shadow-sm"
              >
                <div className="relative aspect-[4/3]">
                  <Image
                    src={item.src}
                    alt={item.alt}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                  <div
                    className="absolute inset-0 flex items-end opacity-0 transition-all duration-300 group-hover:opacity-100"
                    style={{ background: "linear-gradient(to top, rgba(123,28,78,0.85) 0%, transparent 60%)" }}
                  >
                    <p className="p-4 text-sm font-medium tracking-wide text-white">{item.alt}</p>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </motion.div>

      {/* Lightbox */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 md:p-8"
            onClick={() => setLightbox(null)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="relative w-full max-w-5xl max-h-[90vh] overflow-hidden bg-white shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <button
                onClick={() => setLightbox(null)}
                className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center bg-black/50 text-white transition-colors hover:bg-black/70"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="flex flex-col md:flex-row max-h-[90vh]">
                <div className="relative w-full md:w-2/3 bg-black flex-shrink-0">
                  {(() => {
                    const allImgs = lightbox.imagens?.filter(i => i.url) || []
                    const mainImg = allImgs.find(i => i.imagem_principal) || allImgs[0]
                    return mainImg ? (
                      <img
                        src={mainImg.url!}
                        alt={mainImg.legenda || lightbox.nome}
                        className="w-full h-[300px] md:h-[520px] object-contain"
                      />
                    ) : (
                      <div className="w-full h-[300px] md:h-[520px] flex items-center justify-center text-white/40 text-sm">
                        Sem imagem
                      </div>
                    )
                  })()}
                </div>

                <div className="w-full md:w-1/3 p-6 md:p-8 overflow-y-auto" style={{ backgroundColor: "#FDF8F0" }}>
                  <div
                    className="mb-2 inline-block px-3 py-1 text-[10px] uppercase tracking-widest text-white"
                    style={{ backgroundColor: "#B8962E" }}
                  >
                    {lightbox.universo?.toUpperCase() || "NACIONAL"}
                  </div>

                  <h3
                    className="mt-3 text-2xl font-bold tracking-wide"
                    style={{ color: "#7B1C4E", fontFamily: "Georgia, serif" }}
                  >
                    {lightbox.nome}
                  </h3>

                  <div className="mt-2 flex items-center gap-2">
                    <span
                      className="inline-block px-2 py-0.5 text-[10px] uppercase tracking-widest rounded-full"
                      style={{ backgroundColor: "#7B1C4E", color: "white" }}
                    >
                      {TIPO_LABELS[lightbox.tipo] || lightbox.tipo}
                    </span>
                  </div>

                  {lightbox.descricao && (
                    <p className="mt-5 text-sm leading-relaxed text-gray-600 whitespace-pre-line">
                      {lightbox.descricao}
                    </p>
                  )}

                  {lightbox.imagens && lightbox.imagens.filter(i => i.url).length > 1 && (
                    <div className="mt-6">
                      <p className="mb-2 text-[10px] uppercase tracking-widest text-gray-400">
                        Imagens do Projeto
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {lightbox.imagens.filter(i => i.url).map((img, idx) => (
                          <div key={idx} className="relative h-16 overflow-hidden cursor-pointer hover:opacity-80 transition">
                            <img
                              src={img.url!}
                              alt={img.legenda || ""}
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

      {/* Footer */}
      <footer className="w-full py-8 text-center" style={{ backgroundColor: "#7B1C4E" }}>
        <Link href="/" className="text-sm tracking-widest text-white/60 transition hover:text-white">
          &copy; {new Date().getFullYear()} Estoril Models — Todos os direitos reservados
        </Link>
      </footer>
    </div>
  )
}
