import { useState } from 'react';
import { Menu, X } from 'lucide-react';

export type AppView = 'home' | 'catalog' | 'admin';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'home', label: 'Bogga hore' },
  { id: 'catalog', label: 'Adeegyada' },
  { id: 'admin', label: 'Diwaanka' },
];

export function Header({ activeView, onNavigate }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-surface-container-lowest border-b border-outline-variant">
      <div className="max-w-6xl mx-auto px-4 sm:px-5 h-14 md:h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Logo & Title */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-primary rounded-md"
        >
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-primary text-on-primary shrink-0">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 7C4 5.34315 5.34315 4 7 4H17C18.6569 4 20 5.34315 20 7V11H14C12.3431 11 11 12.3431 11 14V20H7C5.34315 20 4 18.6569 4 17V7Z"
                fill="currentColor"
              />
              <rect
                x="13"
                y="13"
                width="7"
                height="7"
                rx="2"
                fill="currentColor"
                fillOpacity="0.55"
              />
            </svg>
          </span>
          <span className="font-headline text-base md:text-lg font-bold text-on-surface tracking-tight">
            Online business
          </span>
        </button>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav
          className="hidden md:flex items-center gap-6"
          aria-label="Hagidda bogga"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 py-1 text-sm font-semibold transition-colors border-b-2 ${
                  isActive
                    ? 'text-primary border-primary'
                    : 'text-on-surface-variant border-transparent hover:text-primary hover:border-outline-variant'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Mobile Menu Toggle */}
        <div className="flex items-center gap-2 shrink-0 md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Xir liiska' : 'Fur liiska'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex items-center justify-center w-11 h-11 rounded-md bg-surface-container-low text-on-surface hover:bg-surface-container transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Nav */}
      {mobileMenuOpen && (
        <nav
          className="md:hidden px-4 py-4 bg-surface border-t border-outline-variant flex flex-col gap-1"
          aria-label="Liiska taleefanka"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-md text-sm font-semibold transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
