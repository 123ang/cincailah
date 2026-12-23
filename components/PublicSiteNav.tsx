'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import DarkModeToggle from '@/components/DarkModeToggle';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import SoundToggle from '@/components/SoundToggle';
import { useT } from '@/components/LocaleProvider';

function navLinkClass(isActive: boolean, extra = '') {
  return [
    'rounded-full px-3 py-2 text-sm font-black transition sm:px-4',
    isActive
      ? 'bg-white text-sambal shadow-sm shadow-sambal/10 dark:bg-white/10 dark:text-orange-200'
      : 'text-slate hover:bg-white/80 hover:text-sambal dark:text-gray-100 dark:hover:bg-white/10 dark:hover:text-orange-200',
    extra,
  ].join(' ');
}

export default function PublicSiteNav() {
  const pathname = usePathname();
  const t = useT();

  return (
    <nav
      aria-label="Primary navigation"
      className="sticky top-0 z-50 border-b border-white/70 bg-cream/90 backdrop-blur-xl transition-colors dark:border-gray-800 dark:bg-gray-950/90"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-1.5 px-3 py-3 sm:gap-2 sm:px-4">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="Cincailah home">
          <Image
            src="/brand/cincailah-logo.jpeg"
            alt=""
            width={44}
            height={44}
            className="brand-logo h-11 w-11 shrink-0 rounded-2xl"
            priority
          />
          <div className="hidden sm:block">
            <p className="text-lg font-black leading-none tracking-tight text-slate dark:text-white">
              cincailah
            </p>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-sambal dark:text-orange-300">
              makan roulette
            </p>
          </div>
        </Link>

        {/* One line high: what does not fit on a small phone wraps out of sight. The empty
            `before` keeps the line, so even the first button wraps instead of being cut. */}
        <div className="flex h-9 min-w-0 flex-1 flex-wrap content-start items-center justify-end gap-x-1.5 overflow-hidden before:h-9 before:content-[''] sm:gap-x-2">
          {pathname === '/solo' && <SoundToggle />}
          <DarkModeToggle />
          <Link href="/solo" className={navLinkClass(pathname === '/solo')}>
            {t('Solo')}
          </Link>
          <Link href="/about" className={navLinkClass(pathname === '/about', 'hidden md:inline-flex')}>
            {t('About')}
          </Link>
        </div>

        <LanguageSwitcher />
        <Link href="/login" className={navLinkClass(pathname === '/login', 'shrink-0')}>
          {t('Log in')}
        </Link>
        <Link
          href="/register"
          className={[
            'btn-cincai shrink-0 rounded-full px-3.5 py-2 text-sm font-black text-white sm:px-5',
            pathname === '/register' ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-cream dark:ring-offset-gray-950' : '',
          ].join(' ')}
        >
          {t('Start')}
        </Link>
      </div>
    </nav>
  );
}
