import { FormEvent, useState } from 'react';
import {
  ArrowRight,
  Search,
} from 'lucide-react';
import { ServicePackage } from '../types/order';
import { AppView } from './Header';
import { ServiceCard } from './ServiceCard';

interface HomePageProps {
  services: ServicePackage[];
  onSelectService: (serviceId: string) => void;
  onSearchCatalog: (query: string) => void;
  onNavigate: (view: AppView) => void;
}

export function HomePage({
  services,
  onSelectService,
  onSearchCatalog,
  onNavigate,
}: HomePageProps) {
  const [heroQuery, setHeroQuery] = useState('');
  const [heroImgError, setHeroImgError] = useState(false);

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    onSearchCatalog(heroQuery.trim());
  };

  const featuredServices = services.slice(0, 3);

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="bg-background py-8 md:py-11">
        <div className="max-w-6xl mx-auto px-4 sm:px-5 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          <div className="lg:col-span-6 flex flex-col justify-center gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/376f2aa4-1050-40a1-b6c4-e868bd74aea3_d1120cc7.jpeg"
                alt="Online business logo"
                className="h-11 sm:h-12 w-auto object-contain rounded-lg bg-white border border-outline-variant p-1 shrink-0"
              />
              <p className="text-xs font-semibold tracking-wide text-primary">
                Khubaro diyaar ah maanta · Adeegyo ganacsi oo la hubiyey
              </p>
            </div>

            <h1 className="font-headline text-2xl sm:text-3xl lg:text-4xl font-extrabold text-on-surface leading-[1.15] tracking-tight text-balance">
              Shaqooyinka ganacsigaaga si degdeg ah u dalbo
            </h1>

            <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed max-w-prose">
              Online business waxay kugu xireysaa khubaro ku takhasusay maamulka kooxaha, horumarinta ganacsiga, iyo suuqgeynta dhijitaalka ah. Dooro shaqada aad rabto kadibna buuxi foomka dalabka.
            </p>

            {/* Quick Search Bar */}
            <form
              onSubmit={handleHeroSearch}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-lg"
            >
              <label className="flex-1 relative flex items-center">
                <span className="sr-only">Raadi adeeg ama shaqo</span>
                <Search
                  className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Raadi: maamulka kooxda, suuqgeyn, qorshe..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-md bg-surface-container-lowest border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary min-h-[40px]"
                />
              </label>
              <button
                type="submit"
                className="whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors min-h-[40px]"
              >
                <span>Raadi shaqo</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            {/* Trust Metrics Strip */}
            <div className="pt-4 border-t border-outline-variant grid grid-cols-3 gap-3 max-w-md">
              <div className="flex flex-col gap-0.5">
                <span className="font-headline text-lg sm:text-xl font-bold text-primary tabular-nums">
                  1,450+
                </span>
                <span className="text-xs text-on-surface-variant">
                  Shaqo la dhammeeyey
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-headline text-lg sm:text-xl font-bold text-primary tabular-nums">
                  98.4%
                </span>
                <span className="text-xs text-on-surface-variant">
                  Qanacsanaanta
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-headline text-lg sm:text-xl font-bold text-primary tabular-nums">
                  24 saac
                </span>
                <span className="text-xs text-on-surface-variant">
                  Bilaabidda hawsha
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="w-full rounded-2xl overflow-hidden border border-outline-variant bg-surface flex flex-col justify-between">
              {!heroImgError ? (
                <div className="w-full bg-surface-container-low overflow-hidden">
                  <img
                    src="/src/assets/images/hero_business_team_1797171545175.jpg"
                    alt="Koox ganacsi oo ka wada shaqaynaysa qorsheynta iyo maamulka shaqada"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-auto block"
                  />
                </div>
              ) : (
                <div className="w-full py-12 bg-white flex flex-col items-center justify-center gap-3 p-8 text-center">
                  <img
                    src="/assets/aistudio/376f2aa4-1050-40a1-b6c4-e868bd74aea3_d1120cc7.jpeg"
                    alt="Online business logo"
                    className="h-24 w-auto object-contain"
                  />
                  <p className="font-headline text-lg font-bold text-on-surface">
                    Kooxaha khubarada ee Online business
                  </p>
                </div>
              )}

              <div className="p-4 bg-surface-container-lowest border-t border-outline-variant flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src="/assets/aistudio/376f2aa4-1050-40a1-b6c4-e868bd74aea3_d1120cc7.jpeg"
                    alt="Online business"
                    className="h-10 w-auto object-contain rounded-md bg-white border border-outline-variant/60 px-1 py-0.5 shrink-0"
                  />
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-on-surface">
                      Kooxaha la hubiyey
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      Maamul, suuqgeyn, iyo la-talin ganacsi
                    </span>
                  </div>
                </div>
                <span className="font-mono text-sm font-semibold text-primary tabular-nums whitespace-nowrap">
                  4.9 / 5.0
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Services Section */}
      <section className="bg-surface py-9 md:py-11 border-y border-outline-variant">
        <div className="max-w-6xl mx-auto px-4 sm:px-5 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div className="flex flex-col gap-1 max-w-xl">
              <h2 className="font-headline text-xl sm:text-2xl font-bold text-on-surface text-balance">
                Adeegyada aad dalban karto
              </h2>
              <p className="text-sm text-on-surface-variant">
                Dooro qaybta shaqada aad u baahan tahay, eeg muddada, kadibna si toos ah u buuxi foomka dalabka.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onNavigate('catalog');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="self-start md:self-auto whitespace-nowrap shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-surface-container-lowest border border-outline-variant text-xs sm:text-sm font-semibold text-primary hover:bg-surface-container-low transition-colors min-h-[38px]"
            >
              <span>Eeg dhammaan {services.length} adeeg</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {featuredServices.map((service) => (
              <ServiceCard
                key={service.id}
                service={service}
                onSelect={onSelectService}
              />
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-background py-9 md:py-11">
        <div className="max-w-6xl mx-auto px-4 sm:px-5 flex flex-col gap-6">
          <div className="flex flex-col gap-1 max-w-xl">
            <h2 className="font-headline text-xl sm:text-2xl font-bold text-on-surface text-balance">
              Sida dalabku u shaqeeyo
            </h2>
            <p className="text-sm text-on-surface-variant">
              Saddex tallaabo oo fudud oo aad ku dalban karto shaqo kasta.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col gap-2">
              <span className="font-mono text-xs font-semibold text-primary">
                01.
              </span>
              <h3 className="font-headline text-base font-bold text-on-surface">
                Dooro shaqada aad rabto
              </h3>
              <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                Ka xulo liiska adeegyada qaybta ku habboon baahida kooxdaada ama ganacsigaaga.
              </p>
            </article>

            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col gap-2">
              <span className="font-mono text-xs font-semibold text-primary">
                02.
              </span>
              <h3 className="font-headline text-base font-bold text-on-surface">
                Buuxi foomka dalabka
              </h3>
              <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                Geli magacaaga, goobta, lambarka taleefanka, lambarka WhatsApp, iyo faahfaahin kooban.
              </p>
            </article>

            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col gap-2">
              <span className="font-mono text-xs font-semibold text-primary">
                03.
              </span>
              <h3 className="font-headline text-base font-bold text-on-surface">
                Xiriir degdeg ah
              </h3>
              <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                Khabiirkeenna ayaa kula soo xiriiraya WhatsApp ama taleefan muddo ka yar 2 saacadood si hawsha loo bilaabo.
              </p>
            </article>
          </div>
        </div>
      </section>

    </div>
  );
}
