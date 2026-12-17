import { FormEvent, useEffect, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  MessageSquare,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { COMMON_LOCATIONS } from '../services/catalogService';
import { useAuth } from '../context/AuthContext';
import { createJobOrder, validateOrderInput } from '../services/orderService';
import {
  JobOrder,
  ORDER_CONSTRAINTS,
  ServicePackage,
} from '../types/order';

interface OrderModalProps {
  service: ServicePackage | null;
  services: ServicePackage[];
  onClose: () => void;
}

export function OrderModal({ service, services, onClose }: OrderModalProps) {
  const { user } = useAuth();
  const [customerName, setCustomerName] = useState('');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [sameAsPhone, setSameAsPhone] = useState(false);
  const [brief, setBrief] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<JobOrder | null>(null);

  useEffect(() => {
    setFormError(null);
    setConfirmedOrder(null);
  }, [service?.id]);

  useEffect(() => {
    if (sameAsPhone) {
      setWhatsapp(phone);
    }
  }, [sameAsPhone, phone]);

  useEffect(() => {
    if (!service) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [service, onClose]);

  if (!service) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const input = {
      serviceId: service.id,
      speedTier: 'caadi' as const,
      customerName,
      location,
      phone,
      whatsapp: sameAsPhone ? phone : whatsapp,
      companyName: '',
      brief,
    };

    const validationError = validateOrderInput(input);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const created = await createJobOrder(input, services, user);
      setConfirmedOrder(created);
      setCustomerName('');
      setLocation('');
      setPhone('');
      setWhatsapp('');
      setSameAsPhone(false);
      setBrief('');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Dalabka lama diiwaangelin karin xilligan. Fadlan hubi xogta oo mar kale isku day.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 z-10 bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/aistudio/376f2aa4-1050-40a1-b6c4-e868bd74aea3_d1120cc7.jpeg"
              alt="Online business logo"
              className="h-10 w-auto object-contain rounded-md bg-white border border-outline-variant/70 px-1 py-0.5 shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-primary">
                {service.categoryLabel} · {service.durationDays}
              </span>
              <h2
                id="order-modal-title"
                className="font-headline text-base sm:text-lg font-bold text-on-surface truncate"
              >
                {confirmedOrder ? 'Dalabkaaga waa la diiwaangeliyey' : service.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Xir foomka"
            className="inline-flex items-center justify-center w-10 h-10 rounded-md text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="p-6 sm:p-8 flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-secondary-container text-primary shrink-0">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <span className="font-mono text-xs font-semibold text-primary">
                  {confirmedOrder.orderCode}
                </span>
                <p className="text-sm text-on-surface-variant">
                  Mahadsanid <strong className="text-on-surface">{confirmedOrder.customerName}</strong>! Dalabkaagu wuxuu si toos ah ugu dhacay Diwaanka.
                </p>
              </div>
            </div>

            <div className="bg-surface border border-outline-variant rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="flex flex-col gap-0.5 sm:col-span-2">
                <span className="text-xs text-on-surface-variant">Shaqada</span>
                <span className="font-semibold text-on-surface">{confirmedOrder.serviceName}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-on-surface-variant">Goobta</span>
                <span className="font-medium text-on-surface">{confirmedOrder.location}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-on-surface-variant">Taleefanka &amp; WhatsApp</span>
                <span className="font-mono text-on-surface">
                  {confirmedOrder.phone} / {confirmedOrder.whatsapp}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full inline-flex items-center justify-center px-5 py-3 rounded-md bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors min-h-[44px]"
            >
              Xir
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 flex flex-col gap-5">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-on-surface">
                Magacaaga buuxa <span className="text-error">*</span>
              </span>
              <input
                type="text"
                required
                maxLength={ORDER_CONSTRAINTS.customerName.maxLength}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Tusaale: Cali Maxamed"
                className="w-full px-3.5 py-2.5 rounded-md bg-surface-container-lowest border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary min-h-[44px]"
              />
            </label>

            <div className="flex flex-col gap-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-on-surface">
                  Goobta (Magaalada / Degmada) <span className="text-error">*</span>
                </span>
                <div className="relative flex items-center">
                  <MapPin
                    className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    required
                    maxLength={ORDER_CONSTRAINTS.location.maxLength}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Geli magaalada ama degmada aad joogto"
                    className="w-full pl-10 pr-4 py-2.5 rounded-md bg-surface-container-lowest border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary min-h-[44px]"
                  />
                </div>
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {COMMON_LOCATIONS.slice(0, 6).map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setLocation(city)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      location === city
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low text-on-surface-variant hover:text-primary'
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-on-surface">
                  Lambarka taleefanka <span className="text-error">*</span>
                </span>
                <div className="relative flex items-center">
                  <Phone
                    className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="tel"
                    required
                    maxLength={ORDER_CONSTRAINTS.phone.maxLength}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+252 61 500 0000"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-md bg-surface-container-lowest border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary min-h-[44px]"
                  />
                </div>
              </label>

              <div className="flex flex-col gap-1.5">
                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-semibold text-on-surface">
                    Lambarka WhatsApp <span className="text-error">*</span>
                  </span>
                  <div className="relative flex items-center">
                    <MessageSquare
                      className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="tel"
                      required
                      disabled={sameAsPhone}
                      maxLength={ORDER_CONSTRAINTS.whatsapp.maxLength}
                      value={sameAsPhone ? phone : whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="+252 61 500 0000"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-md bg-surface-container-lowest border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:bg-surface-container-low min-h-[44px]"
                    />
                  </div>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={sameAsPhone}
                    onChange={(e) => setSameAsPhone(e.target.checked)}
                    className="rounded text-primary focus:ring-primary"
                  />
                  <span>La mid ah taleefanka</span>
                </label>
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-on-surface">
                  Faahfaahin kooban <span className="text-error">*</span>
                </span>
                <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                  {brief.length} / {ORDER_CONSTRAINTS.brief.maxLength}
                </span>
              </div>
              <textarea
                rows={3}
                required
                maxLength={ORDER_CONSTRAINTS.brief.maxLength}
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                placeholder="Noo sharax shaqada aad rabto..."
                className="w-full px-3.5 py-2.5 rounded-md bg-surface-container-lowest border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>

            {formError && (
              <p
                role="alert"
                className="p-3 rounded-md bg-error-container text-on-error-container text-sm font-medium"
              >
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center px-5 py-3 rounded-md bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-60 transition-colors min-h-[44px]"
            >
              {submitting ? 'Waa la dirayaa...' : 'Xaqiiji oo dir dalabka'}
            </button>

            <div className="flex items-start gap-2 text-xs text-on-surface-variant">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Kooxdayada ayaa kugula soo xiriiri doonta WhatsApp ama taleefan si hawsha loo bilaabo.
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
