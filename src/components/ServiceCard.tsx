import { useEffect, useState } from 'react';
import {
  Briefcase,
  Check,
  Megaphone,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  getCachedJobImageUrl,
  resolveJobImageFallbackUrl,
} from '../services/catalogService';
import { ServicePackage } from '../types/order';

interface ServiceCardProps {
  service: ServicePackage;
  onSelect: (serviceId: string) => void;
}

function getCategoryIcon(serviceId: string) {
  switch (serviceId) {
    case 'maamulka-kooxda':
      return Users;
    case 'istiraatiijiyadda-ganacsiga':
      return TrendingUp;
    case 'ololaha-suuqgeynta':
      return Megaphone;
    case 'xisaabaadka-miisaaniyadda':
      return Wallet;
    case 'dhisidda-summada':
      return Briefcase;
    case 'taageerada-macaamiisha':
      return ShieldCheck;
    default:
      return Briefcase;
  }
}

export function ServiceCard({ service, onSelect }: ServiceCardProps) {
  const [imgError, setImgError] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState<string | undefined>(() =>
    getCachedJobImageUrl(service.imageUrl),
  );
  const [triedFallback, setTriedFallback] = useState(false);
  const Icon = getCategoryIcon(service.id);

  useEffect(() => {
    setImgError(false);
    setTriedFallback(false);
    setResolvedSrc(getCachedJobImageUrl(service.imageUrl));
  }, [service.imageUrl]);

  const handleImageError = () => {
    if (!triedFallback && service.imageUrl?.startsWith('/api/job-images/')) {
      setTriedFallback(true);
      void resolveJobImageFallbackUrl(service.imageUrl).then((fallbackDataUrl) => {
        if (fallbackDataUrl) {
          setResolvedSrc(fallbackDataUrl);
          setImgError(false);
        } else {
          setImgError(true);
        }
      });
      return;
    }
    setImgError(true);
  };

  return (
    <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-primary/60">
      <div className="flex flex-col">
        {resolvedSrc && !imgError ? (
          <div className="w-full bg-surface-container-low border-b border-outline-variant overflow-hidden">
            <img
              src={resolvedSrc}
              alt={service.imageAlt || service.title}
              referrerPolicy="no-referrer"
              onError={handleImageError}
              className="w-full h-auto block"
            />
          </div>
        ) : service.imageUrl && imgError ? (
          <div className="w-full py-10 bg-surface-container-low border-b border-outline-variant flex flex-col items-center justify-center gap-2 p-6 text-center">
            <span className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-secondary-container text-on-secondary-container">
              <Icon className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-headline text-sm font-bold text-on-surface">
              {service.title}
            </span>
          </div>
        ) : null}

        <div className="p-4 sm:p-5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            {!service.imageUrl && (
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-secondary-container text-on-secondary-container shrink-0">
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
            )}
            <div className="flex items-center gap-2 text-xs font-medium text-on-surface-variant">
              <span>{service.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{service.durationDays}</span>
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <h3 className="font-headline text-base font-bold text-on-surface leading-snug">
              {service.title}
            </h3>
            <p className="text-xs text-on-surface-variant">
              {service.subtitle ? `${service.subtitle} · ` : ''}
              {service.expertName}
            </p>
          </div>

          <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
            {service.description}
          </p>

          <ul className="pt-1 flex flex-col gap-1.5">
            {service.deliverables.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-xs text-on-surface"
              >
                <Check
                  className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <footer className="px-4 sm:px-5 py-3 border-t border-outline-variant bg-surface/60">
        <button
          type="button"
          onClick={() => onSelect(service.id)}
          className="w-full inline-flex items-center justify-center px-4 py-2 rounded-md bg-primary text-on-primary text-xs sm:text-sm font-semibold hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors min-h-[38px]"
        >
          Dalbo hadda
        </button>
      </footer>
    </article>
  );
}
