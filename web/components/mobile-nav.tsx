'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IconGift, IconGrid, IconMessage, IconTrophy, IconUser } from './icons';

/** Barra inferior no celular — a sidebar some abaixo de lg. */
const ITEMS = [
  { href: '/catalogo', label: 'Catálogo', icon: IconGrid },
  { href: '/comunidade', label: 'Comunidad', icon: IconMessage },
  { href: '/ranking', label: 'Ranking', icon: IconTrophy },
  { href: '/perfil', label: 'Perfil', icon: IconUser },
];

/** Só aparece para administradoras, como na sidebar. */
const ADMIN_ITEM = { href: '/recompensas', label: 'Recompensas', icon: IconGift };

export function MobileNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname();
  const items = isAdmin ? [...ITEMS.slice(0, -1), ADMIN_ITEM, ...ITEMS.slice(-1)] : ITEMS;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-[var(--border)] bg-[var(--bg-elevated)] pb-[env(safe-area-inset-bottom)] lg:hidden">
      {items.map((item) => {
        const Icon = item.icon;
        const active = pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-2.5 text-[10.5px] font-medium transition ${
              active ? 'text-[var(--brand)]' : 'text-[var(--text-faint)]'
            }`}
          >
            <Icon className="h-[21px] w-[21px]" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
