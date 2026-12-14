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
        <div className="flex items-center gap-3">
          <img
            src="/assets/aistudio/IMG-20261214-WA0011_6f823622.jpg"
            alt="Online business logo"
            className="h-12 w-auto rounded-lg bg-black object-contain shrink-0 border border-outline-variant"
          />
          <div className="flex flex-col gap-0.5">
            <span className="font-headline text-base font-bold text-on-surface">
              Online business
            </span>
            <p className="text-xs sm:text-sm text-on-surface-variant">
              Madasha casriga ah ee dalabka shaqooyinka maamulka, ganacsiga, iyo suuqgeynta.
            </p>
          </div>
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
