import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { CATEGORY_OPTIONS } from '../services/catalogService';
import { ServicePackage } from '../types/order';
import { ServiceCard } from './ServiceCard';

interface CatalogPageProps {
  services: ServicePackage[];
  initialSearch?: string;
  onSelectService: (serviceId: string) => void;
}

export function CatalogPage({
  services,
  initialSearch = '',
  onSelectService,
}: CatalogPageProps) {
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const categoryTabs = useMemo(() => {
    const tabs: Array<{ id: string; label: string }> = [
      { id: 'all', label: 'Dhammaan' },
    ];
    const seenLabels = new Set<string>();

    for (const opt of CATEGORY_OPTIONS) {
      if (opt.id === 'all') continue;
      const key = opt.label.trim().toLowerCase();
      seenLabels.add(key);
      tabs.push({ id: key, label: opt.label });
    }

    for (const svc of services) {
      const label = (svc.categoryLabel || '').trim();
      if (!label) continue;
      const key = label.toLowerCase();
      if (!seenLabels.has(key)) {
        seenLabels.add(key);
        tabs.push({ id: key, label });
      }
    }

    return tabs;
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return services.filter((pkg) => {
      const pkgLabelKey = (pkg.categoryLabel || '').trim().toLowerCase();
      const matchesCat =
        activeCategory === 'all' || pkgLabelKey === activeCategory;
      const matchesQuery =
        q === '' ||
        pkg.title.toLowerCase().includes(q) ||
        pkg.subtitle.toLowerCase().includes(q) ||
        pkg.description.toLowerCase().includes(q) ||
        pkg.categoryLabel.toLowerCase().includes(q) ||
        pkg.expertName.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [services, searchQuery, activeCategory]);

  return (
    <div className="flex flex-col">
      {/* Header & Filter Bar */}
      <section className="bg-surface border-b border-outline-variant py-6 md:py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-5 flex flex-col gap-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div className="flex flex-col gap-1 max-w-xl">
              <h1 className="font-headline text-xl sm:text-2xl font-bold text-on-surface text-balance">
                Liiska shaqooyinka &amp; adeegyada
              </h1>
              <p className="text-sm text-on-surface-variant">
                Xulo shaqada aad rabto kadibna buuxi foomka dalabka si aan kuugu billowno hawsha.
              </p>
            </div>
            <span className="font-mono text-xs sm:text-sm font-medium text-primary tabular-nums whitespace-nowrap">
              {filteredServices.length} adeeg oo diyaar ah
            </span>
          </div>

          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
            <label className="w-full lg:w-96 relative flex items-center">
              <span className="sr-only">Raadi adeeg</span>
              <Search
                className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Raadi: koox, suuqgeyn, xisaabaad..."
                className="w-full pl-10 pr-4 py-2.5 rounded-md bg-surface-container-lowest border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary min-h-[44px]"
              />
            </label>

            {/* Category Filter Controls */}
            <div
              className="flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="Qaybaha adeegyada"
            >
              {categoryTabs.map((cat) => {
                const isSelected = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`whitespace-nowrap shrink-0 px-4 py-2 rounded-lg text-sm font-semibold transition-colors min-h-[40px] ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-lowest text-on-surface-variant border border-outline-variant hover:border-primary hover:text-on-surface'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Grid */}
      <section className="bg-background py-7 md:py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-5">
          {filteredServices.length === 0 ? (
            <div className="bg-surface-container-low border border-outline-variant rounded-xl p-8 text-center flex flex-col items-center gap-3">
              <p className="font-headline text-base font-bold text-on-surface">
                Adeeg la mid ah raadintaada lama helin
              </p>
              <p className="text-xs sm:text-sm text-on-surface-variant max-w-md">
                Isku day erey kale ama dib u eeg dhammaan adeegyada diyaarsan.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('all');
                }}
                className="px-4 py-2 rounded-md bg-primary text-on-primary text-xs sm:text-sm font-semibold hover:bg-primary-container transition-colors"
              >
                Muuji dhammaan adeegyada
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
              {filteredServices.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  onSelect={onSelectService}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
