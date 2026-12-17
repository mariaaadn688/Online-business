import { Phone } from 'lucide-react';
import { AppView } from './Header';

interface FooterProps {
  onNavigate: (view: AppView) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const go = (view: AppView) => {
    onNavigate(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-surface-container-lowest border-t border-outline-variant py-6">
      <div className="max-w-6xl mx-auto px-4 sm:px-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/376f2aa4-1050-40a1-b6c4-e868bd74aea3_d1120cc7.jpeg"
              alt="Online business logo"
              className="h-10 w-auto object-contain rounded-md bg-white border border-outline-variant/60 px-1 py-0.5 shrink-0"
            />
            <span className="font-headline text-base font-bold text-on-surface">
              Online business
            </span>
          </div>
          <p className="text-xs sm:text-sm text-on-surface-variant">
            Madasha casriga ah ee dalabka shaqooyinka maamulka, ganacsiga, iyo suuqgeynta.
          </p>
          <a
            href="tel:619577978"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-primary hover:underline w-fit pt-0.5"
          >
            <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Kala soo xiriir: 619577978</span>
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => go('home')}
            className="text-sm text-on-surface-variant hover:text-primary transition-colors whitespace-nowrap"
          >
            Bogga hore
          </button>
          <button
            type="button"
            onClick={() => go('catalog')}
            className="text-sm text-on-surface-variant hover:text-primary transition-colors whitespace-nowrap"
          >
            Adeegyada
          </button>
          <button
            type="button"
            onClick={() => go('admin')}
            className="text-sm text-on-surface-variant hover:text-primary transition-colors whitespace-nowrap"
          >
            Diwaanka (Maamulka)
          </button>
        </div>

        <span className="text-xs font-medium text-on-surface-variant">
          © 2026 Online business. Xuquuqda oo dhan way dhowran tahay.
        </span>
      </div>
    </footer>
  );
}
