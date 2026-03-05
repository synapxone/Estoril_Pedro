'use client';

import Link from 'next/link';

export default function ForbiddenPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-gray-300 mb-4">403</h1>
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Sem permissao</h2>
        <p className="text-gray-600 mb-8">
          Nao tem permissao para aceder a esta pagina. Contacte o administrador.
        </p>
        <Link
          href="/dashboard"
          className="bg-brand-600 text-white px-6 py-3 rounded-lg hover:bg-brand-700 transition"
        >
          Voltar ao Dashboard
        </Link>
      </div>
    </div>
  );
}
