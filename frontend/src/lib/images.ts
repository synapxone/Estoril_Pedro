/**
 * Centralized image paths — all local images served from /imagens/.
 * When migrating to Cloudinary, only update the BASE_URL and paths here.
 */

const BASE = "/imagens";
const PUB = `${BASE}/publicidades`;

// ─── Destaque (Featured) section — 5 publicidades ───────────────────────────
export const destaqueImages = {
  hero: { src: `${PUB}/Euro-2024.jpg`, alt: "Campanha Euro 2024 — Continente x FPF", tag: "NACIONAL", title: "Euro 2024\nContinente x FPF" },
  items: [
    { src: `${PUB}/Site-FPF-919x613_pp.webp`, alt: "Partilha a Paixão — Portugal Store", tag: "NACIONAL", title: "Partilha a Paixão — FPF" },
    { src: `${PUB}/TAHIANE_LIBORIO_NIKE.jpeg`, alt: "Tahiane Libório — Nike", tag: "INTERNACIONAL", title: "Tahiane Libório — Nike" },
    { src: `${PUB}/lotaria-de-Natal.jpg`, alt: "Lotaria de Natal — Lotaria Clássica", tag: "NACIONAL", title: "Lotaria de Natal" },
    { src: `${PUB}/continente_40anos_moises_cardoso.jpg`, alt: "Continente 40 Anos — Moisés Cardoso", tag: "NACIONAL", title: "Continente 40 Anos" },
  ],
};

// ─── Galeria section — 8 talent images ───────────────────────────────────────
export const galeriaImages = [
  { src: `${BASE}/MURAL_TALENTS.jpg`, title: "Os Nossos Talentos", span: "col-span-2 row-span-2", h: "h-[420px] md:h-auto" },
  { src: `${BASE}/Captura-de-ecra-2024-03-15-as-11.23.16-scaled.jpg`, title: "Campanhas", span: "", h: "h-[200px]" },
  { src: `${BASE}/IMG_3838-scaled.jpg`, title: "Book", span: "", h: "h-[200px]" },
  { src: `${BASE}/IMG_9413-scaled.jpeg`, title: "Retrato", span: "", h: "h-[200px]" },
  { src: `${BASE}/processed-c1ac8307-fdd3-468b-9a4f-259ae48f6971_dpHPMH1y-scaled.jpeg`, title: "Editorial", span: "", h: "h-[200px]" },
  { src: `${BASE}/IMG_2960.jpg`, title: "Ficção", span: "col-span-2", h: "h-[260px]" },
  { src: `${BASE}/image00008.jpeg`, title: "Casting", span: "", h: "h-[260px]" },
  { src: `${BASE}/WhatsApp-Image-2024-02-21-at-21.15.06-8.jpeg`, title: "Moda", span: "", h: "h-[260px]" },
];

// ─── Projetos page — ALL publicidades ────────────────────────────────────────
export const projetosImages = [
  { src: `${PUB}/Euro-2024.jpg`, alt: "Euro 2024 — Continente x FPF" },
  { src: `${PUB}/Site-FPF-919x613_pp.webp`, alt: "Partilha a Paixão — Portugal Store" },
  { src: `${PUB}/TAHIANE_LIBORIO_NIKE.jpeg`, alt: "Tahiane Libório — Nike" },
  { src: `${PUB}/lotaria-de-Natal.jpg`, alt: "Lotaria de Natal" },
  { src: `${PUB}/continente_40anos_moises_cardoso.jpg`, alt: "Continente 40 Anos" },
  { src: `${PUB}/olx.jpg`, alt: "OLX — Camila Baudi e Simão Pires" },
  { src: `${PUB}/POSTS-SITE-TALENTS (1).jpg`, alt: "Stefan Persson — Continente / BPI" },
  { src: `${PUB}/POSTS-SITE-TALENTS.jpg`, alt: "Gémeos Maria — Continente" },
  { src: `${PUB}/POSTS-SITE-TALENTS-1.jpg`, alt: "Danísio Cruz — Auchan" },
  { src: `${PUB}/POSTS-SITE-TALENTS-2.jpg`, alt: "Wells — Maite, Julia, Lucia" },
  { src: `${PUB}/POSTS-SITE-TALENTS-3.jpg`, alt: "Sophia Lopes — McDonald's" },
  { src: `${PUB}/POSTS-SITE-TALENTS-4.jpg`, alt: "Bruno Moreira — Universo+" },
  { src: `${PUB}/TAINA-GARMENDIA.jpg`, alt: "Tainá Garmendia — Izidoro" },
  { src: `${PUB}/Leroy-Merlin.jpg`, alt: "Leroy Merlin" },
  { src: `${PUB}/RAFAEL-VALENTINI-30-x-20-cm.jpg`, alt: "Rafael Valentini" },
  { src: `${PUB}/CASTELOES_ALEXANDRA.jpg`, alt: "Castelões Alexandra" },
  { src: `${PUB}/continente_folheto_promocoes_Page1-1.jpg`, alt: "Continente Folheto Promoções" },
  { src: `${PUB}/pseudo-STREAMER.jpg`, alt: "Campanha Streamer" },
  { src: `${PUB}/EFBD619C-CC8F-44D4-8670-F065464EBA88.jpg`, alt: "Campanha Publicitária" },
  { src: `${PUB}/9x16-nutricionista.jpg`, alt: "Campanha Nutricionista" },
  { src: `${PUB}/1.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/2.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/5.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/6.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/7.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/8.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/9-1.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/10.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/11.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/13.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/14.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/15.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/16.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/18.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/18-1.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/20.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/20-1.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/23.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/27.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/28.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/WhatsApp-Image-2024-05-29-at-12.28.44.jpeg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/WhatsApp-Image-2025-03-10-at-18.23.542.jpeg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/WhatsApp-Image-2025-03-10-at-18.23.543.jpeg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/WhatsApp-Image-2025-03-10-at-18.29.54.jpeg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/WhatsApp-Image-2025-03-11-at-13.00.48.jpeg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/WhatsApp-Image-2025-03-11-at-13.09.22.jpeg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/WhatsApp-Image-2025-03-11-at-15.26.54.jpeg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/WhatsApp-Image-2025-03-11-at-15.54.07.jpeg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Captura-de-ecra-2025-03-10-as-18.02.21.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Captura-de-ecra-2025-03-10-as-18.04.18.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Captura-de-ecra-2025-03-10-as-18.06.07.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Captura-de-ecra-2025-03-10-as-18.07.38.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Captura-de-ecra-2025-03-11-as-18.24.51.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Captura-de-ecra-2025-03-11-as-18.49.53.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Captura-de-ecra-2025-05-13-as-16.21.16.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Screenshot-2025-03-11-at-15-42-30-Instagram.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Screenshot-2025-03-11-at-16-03-20-Instagram.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Screenshot-2025-03-11-at-16-11-02-Instagram.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Screenshot-2025-03-11-at-17-00-16-Instagram.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Screenshot-2025-03-11-at-18-08-15-Instagram.jpg`, alt: "Trabalho Publicitário" },
  { src: `${PUB}/Screenshot-2025-03-11-at-18-14-27-Instagram.jpg`, alt: "Trabalho Publicitário" },
];
