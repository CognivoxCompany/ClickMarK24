import { useState } from 'react';
import { AlertCircle, Bike, CloudRain, CreditCard, Crosshair, ExternalLink, Gift, Loader2, MapPin, Plus, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { Toggle } from '../../components/ui';

// Settings → Delivery & Payments: distance rows for the delivery fee, rider payouts and minimum order, plus the
// delivery area, extra charges, payment methods and rewards. The backend applies them in lib/charges.js.

const field =
  'h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 outline-none focus:border-accent-500 focus:ring-2 focus:ring-accent-500/30';
const smallLabel = 'mb-1 block text-sm font-semibold text-slate-600';

const SECTIONS = [
  ['delivery', 'Delivery fee'],
  ['rider', 'Rider payouts'],
  ['area', 'Delivery area'],
  ['minimum', 'Minimum order'],
  ['charges', 'Extra charges'],
  ['payments', 'Payments'],
  ['rewards', 'Rewards'],
];

const BLANK = {
  deliveryChargeSlabs: { upToKm: '', amount: '', cod: true, online: true },
  riderPayoutSlabs: { upToKm: '', amount: '' },
  minOrderSlabs: { upToKm: '', minOrder: '', cutoffTime: '' },
  surcharges: { name: '', amount: '', cod: true, online: true },
};
const rowsOf = (list, key) => (list?.length ? list : [BLANK[key]]);

const GEO_ERRORS = {
  1: 'Location permission was refused. Allow location for this site in the browser and try again.',
  2: 'Your location could not be found. Turn on location (GPS / Wi-Fi) and try again.',
  3: 'Finding your location took too long. Try again.',
};

const toForm = (s) => ({
  isDeliveryChargeEnabled: s.isDeliveryChargeEnabled !== false,
  // Stores that still have one flat charge see it as the first row (the last row also covers longer distances).
  deliveryChargeSlabs: s.deliveryChargeSlabs?.length || !s.deliveryCharge ? rowsOf(s.deliveryChargeSlabs, 'deliveryChargeSlabs') : [{ ...BLANK.deliveryChargeSlabs, upToKm: 10, amount: s.deliveryCharge }],
  deliveryChargeMode: s.deliveryChargeMode || 'excluded',
  freeDeliveryAbove: s.freeDeliveryAbove ?? 0,
  riderPayoutSlabs: rowsOf(s.riderPayoutSlabs, 'riderPayoutSlabs'),
  storeLat: s.storeLat ?? '',
  storeLng: s.storeLng ?? '',
  limitDistance: s.deliveryRadiusKm > 0,
  deliveryRadiusKm: s.deliveryRadiusKm || 10,
  minOrderSlabs: rowsOf(s.minOrderSlabs, 'minOrderSlabs'),
  minOrderValue: s.minOrderValue ?? 0,
  surcharges: rowsOf(s.surcharges, 'surcharges'),
  enabledPaymentMethods: s.enabledPaymentMethods || { cod: true, online: true },
  isReferralEnabled: Boolean(s.isReferralEnabled),
  referralRewardFriend: s.referralRewardFriend ?? 50,
  referralRewardReferrer: s.referralRewardReferrer ?? 20,
  isBirthdayOfferEnabled: Boolean(s.isBirthdayOfferEnabled),
  birthdayCouponAmount: s.birthdayCouponAmount ?? 50,
});

const blank = (v) => String(v ?? '').trim() === '';

// The request body, or { error } naming the section to fix.
const toBody = (f) => {
  const fail = (section, error) => ({ section, error });
  const rows = (key, valueKey) => {
    const used = f[key].filter((r) => !blank(r.upToKm) || !blank(r[valueKey]));
    if (used.some((r) => blank(r.upToKm) || blank(r[valueKey]) || Number(r.upToKm) <= 0)) return null;
    return used.map((r) => ({ ...r, upToKm: Number(r.upToKm), [valueKey]: Number(r[valueKey]) })).sort((a, b) => a.upToKm - b.upToKm);
  };
  const fillRows = 'Fill the distance (above 0 km) and the amount in every row, or remove the row.';
  const deliveryChargeSlabs = rows('deliveryChargeSlabs', 'amount');
  if (!deliveryChargeSlabs) return fail('delivery', fillRows);
  const riderPayoutSlabs = rows('riderPayoutSlabs', 'amount');
  if (!riderPayoutSlabs) return fail('rider', fillRows);
  if (blank(f.storeLat) !== blank(f.storeLng)) return fail('area', 'Enter both the latitude and the longitude of the shop.');
  const hasShop = !blank(f.storeLat);
  if (Math.abs(f.storeLat) > 90 || Math.abs(f.storeLng) > 180) return fail('area', 'This shop location is not valid. Check the latitude and longitude.');
  const radius = Number(f.deliveryRadiusKm);
  if (f.limitDistance && !(radius > 0 && radius <= 100)) return fail('area', 'Enter a maximum delivery distance between 0.1 and 100 km.');
  if (f.limitDistance && !hasShop) return fail('area', 'Set the shop location to limit the delivery distance.');
  const minOrderSlabs = rows('minOrderSlabs', 'minOrder');
  if (!minOrderSlabs) return fail('minimum', fillRows);
  if (f.surcharges.some((s) => !blank(s.name) && blank(s.amount))) return fail('charges', 'Enter an amount for every charge.');

  return {
    body: {
      isDeliveryChargeEnabled: f.isDeliveryChargeEnabled,
      deliveryChargeSlabs,
      deliveryCharge: deliveryChargeSlabs[0]?.amount ?? 0,
      deliveryChargeMode: f.deliveryChargeMode,
      freeDeliveryAbove: Number(f.freeDeliveryAbove) || 0,
      riderPayoutSlabs,
      storeLat: hasShop ? Number(f.storeLat) : null,
      storeLng: hasShop ? Number(f.storeLng) : null,
      deliveryRadiusKm: f.limitDistance ? radius : 0,
      minOrderSlabs,
      minOrderValue: Number(f.minOrderValue) || 0,
      surcharges: f.surcharges.filter((s) => !blank(s.name)).map((s) => ({ ...s, name: s.name.trim(), amount: Number(s.amount) })),
      enabledPaymentMethods: f.enabledPaymentMethods,
      isReferralEnabled: f.isReferralEnabled,
      referralRewardFriend: Number(f.referralRewardFriend) || 0,
      referralRewardReferrer: Number(f.referralRewardReferrer) || 0,
      isBirthdayOfferEnabled: f.isBirthdayOfferEnabled,
      birthdayCouponAmount: Number(f.birthdayCouponAmount) || 0,
    },
  };
};

const scrollToSection = (id) => document.getElementById(`settings-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

export default function DeliverySettings({ settings, onSave }) {
  const [saved, setSaved] = useState(() => toForm(settings));
  const [form, setForm] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [problem, setProblem] = useState(null); // { section?, error }
  const [locating, setLocating] = useState(false);

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const set = (patch) => {
    setProblem(null);
    setJustSaved(false);
    setForm((f) => ({ ...f, ...patch }));
  };
  const setRow = (key, index, patch) => set({ [key]: form[key].map((r, i) => (i === index ? { ...r, ...patch } : r)) });
  const addRow = (key) => set({ [key]: [...form[key], BLANK[key]] });
  const removeRow = (key, index) => set({ [key]: rowsOf(form[key].filter((_, i) => i !== index), key) });

  const save = async (e) => {
    e.preventDefault();
    const { body, ...bad } = toBody(form);
    if (!body) {
      setProblem(bad);
      scrollToSection(bad.section);
      return;
    }
    setSaving(true);
    setProblem(null);
    try {
      const next = toForm(await onSave(body));
      setSaved(next);
      setForm(next);
      setJustSaved(true);
    } catch (err) {
      setProblem({ error: err.message });
    } finally {
      setSaving(false);
    }
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) return setProblem({ section: 'area', error: 'This browser cannot share its location.' });
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        set({ storeLat: Number(coords.latitude.toFixed(6)), storeLng: Number(coords.longitude.toFixed(6)) });
      },
      (err) => {
        setLocating(false);
        setProblem({ section: 'area', error: GEO_ERRORS[err.code] || 'Could not get your location.' });
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  };

  const paymentChecks = (row, onChange) => (
    <div className="flex h-11 items-center gap-3">
      {[
        ['cod', 'COD'],
        ['online', 'Online'],
      ].map(([key, label]) => (
        <label key={key} className="inline-flex cursor-pointer select-none items-center gap-1.5 text-sm font-semibold text-slate-700">
          <input type="checkbox" checked={row[key] !== false} onChange={(e) => onChange({ [key]: e.target.checked })} className="h-4 w-4 accent-brand-600" />
          {label}
        </label>
      ))}
    </div>
  );

  const rowList = (key, addLabel, renderRow) => (
    <div className="space-y-2">
      {form[key].map((row, index) => (
        <div key={index} className="flex flex-wrap items-end gap-2 rounded-2xl bg-slate-50 p-3 sm:gap-3">
          {renderRow(row, (patch) => setRow(key, index, patch))}
          <button type="button" onClick={() => removeRow(key, index)} className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Remove row" title="Remove row">
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => addRow(key)}
        className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 font-semibold text-slate-600 hover:border-accent-500 hover:text-accent-600"
      >
        <Plus className="h-4 w-4" /> {addLabel}
      </button>
    </div>
  );

  const slabRows = (key, valueKey, valueLabel, extra) =>
    rowList(key, 'Add row', (row, change) => (
      <>
        <label className="min-w-24 flex-1">
          <span className={smallLabel}>Up to (km)</span>
          <input type="number" min="0" step="0.1" inputMode="decimal" value={row.upToKm} onChange={(e) => change({ upToKm: e.target.value })} className={field} />
        </label>
        <label className="min-w-24 flex-1">
          <span className={smallLabel}>{valueLabel}</span>
          <input type="number" min="0" step="1" inputMode="numeric" value={row[valueKey]} onChange={(e) => change({ [valueKey]: e.target.value })} className={field} />
        </label>
        {extra?.(row, change)}
      </>
    ));

  const rupeeInput = (key, label, hint) => (
    <label className="block">
      <span className={smallLabel}>{label}</span>
      <span className="relative block max-w-xs">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">₹</span>
        <input type="number" min="0" step="1" inputMode="numeric" value={form[key]} onChange={(e) => set({ [key]: e.target.value })} className={`${field} pl-8`} />
      </span>
      {hint && <span className="mt-1.5 block text-sm text-slate-500">{hint}</span>}
    </label>
  );

  const included = form.deliveryChargeMode === 'included';
  const hasShop = !blank(form.storeLat) && !blank(form.storeLng);
  const { cod, online } = form.enabledPaymentMethods;
  const onlineWorks = online && settings.onlinePaymentsReady !== false;
  const errorIn = (id) => problem?.section === id && <Alert>{problem.error}</Alert>;

  return (
    <form onSubmit={save} noValidate className="max-w-3xl space-y-5">
      <nav className="flex flex-wrap gap-2" aria-label="Settings sections">
        {SECTIONS.map(([id, label]) => (
          <button key={id} type="button" onClick={() => scrollToSection(id)} className="shrink-0 rounded-full bg-white/70 px-4 py-1.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-white hover:text-slate-900">
            {label}
          </button>
        ))}
      </nav>

      <SettingsCard
        id="delivery"
        icon={Truck}
        title="Delivery fee"
        description="What customers pay for delivery, by distance. Example: up to 10 km ₹50, up to 50 km ₹100."
        toggle={<Toggle checked={form.isDeliveryChargeEnabled} onChange={(v) => set({ isDeliveryChargeEnabled: v })} label="Charge for delivery" />}
      >
        {errorIn('delivery')}
        <fieldset disabled={!form.isDeliveryChargeEnabled} className={form.isDeliveryChargeEnabled ? '' : 'pointer-events-none opacity-50'}>
          {slabRows('deliveryChargeSlabs', 'amount', 'Amount (₹)', (row, change) => paymentChecks(row, change))}
          <p className="mt-2 text-sm text-slate-500">Longer distances pay the last row. Without a customer location, the first row is used.</p>
          <div className="mt-5 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
            <div>
              <p className={smallLabel}>Delivery charge is</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ['excluded', 'Excluded', 'Added at checkout'],
                  ['included', 'Included', 'Already in the prices'],
                ].map(([value, title, text]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={form.deliveryChargeMode === value}
                    onClick={() => set({ deliveryChargeMode: value })}
                    className={`rounded-xl px-3 py-2 text-left ring-1 ${form.deliveryChargeMode === value ? 'bg-[#fdf0e6] ring-2 ring-accent-500' : 'bg-white ring-slate-300 hover:bg-slate-50'}`}
                  >
                    <span className="block font-semibold text-slate-900">{title}</span>
                    <span className="block text-sm text-slate-600">{text}</span>
                  </button>
                ))}
              </div>
            </div>
            {rupeeInput('freeDeliveryAbove', 'Free delivery above', '0 = never free.')}
          </div>
        </fieldset>
        {!form.isDeliveryChargeEnabled ? (
          <p className="mt-2 text-sm text-slate-600">Delivery is currently free for everyone.</p>
        ) : (
          included && <p className="mt-2 text-sm text-slate-600">No delivery charge is added to any order while "Included" is on.</p>
        )}
      </SettingsCard>

      <SettingsCard id="rider" icon={Bike} title="Rider payouts" description="Added to the rider's earnings for each delivered order, based on the delivery distance.">
        {errorIn('rider')}
        {slabRows('riderPayoutSlabs', 'amount', 'Amount (₹)')}
      </SettingsCard>

      <SettingsCard id="area" icon={MapPin} title="Delivery area" description="Your shop's location. Customer distance is measured from here.">
        {errorIn('area')}
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ['storeLat', 'Shop latitude'],
            ['storeLng', 'Shop longitude'],
          ].map(([key, label]) => (
            <label key={key} className="block">
              <span className={smallLabel}>{label}</span>
              <input type="number" step="any" inputMode="decimal" value={form[key]} onChange={(e) => set({ [key]: e.target.value })} className={field} />
            </label>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <button type="button" onClick={useCurrentLocation} disabled={locating} className="inline-flex items-center gap-1.5 rounded-lg bg-[#fbe3d3] px-3 py-1.5 font-semibold text-[#7a2e14] hover:bg-[#f8d4bd] disabled:opacity-60">
            <Crosshair className="h-4 w-4" /> {locating ? 'Finding location…' : 'Use current location'}
          </button>
          {hasShop && (
            <a href={`https://www.google.com/maps?q=${encodeURIComponent(`${form.storeLat},${form.storeLng}`)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-accent-600 hover:underline">
              Check this location on Google Maps <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
        {!hasShop && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-800">The shop location is not set, so distances can't be measured: every order uses the first row of each list.</p>}

        <div className="mt-5 border-t border-slate-200 pt-5">
          <ToggleRow label="Limit delivery distance" hint="Block checkout for customers who are too far from the shop." checked={form.limitDistance} onChange={(v) => set({ limitDistance: v })} />
          <label className={`mt-3 block ${form.limitDistance ? '' : 'pointer-events-none opacity-50'}`}>
            <span className={smallLabel}>Maximum delivery distance</span>
            <span className="relative block max-w-xs">
              <input type="number" min="0" step="0.1" inputMode="decimal" disabled={!form.limitDistance} value={form.deliveryRadiusKm} onChange={(e) => set({ deliveryRadiusKm: e.target.value })} className={`${field} pr-12`} />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">km</span>
            </span>
          </label>
        </div>
      </SettingsCard>

      <SettingsCard id="minimum" icon={ShoppingBag} title="Minimum order & last order time" description="By distance. Example: up to 10 km, minimum ₹300, last order at 9:00 PM. Leave time empty for no cut-off.">
        {errorIn('minimum')}
        {slabRows('minOrderSlabs', 'minOrder', 'Minimum order (₹)', (row, change) => (
          <label className="min-w-32 flex-1">
            <span className={smallLabel}>Last order time</span>
            <input type="time" value={row.cutoffTime || ''} onChange={(e) => change({ cutoffTime: e.target.value })} className={field} />
          </label>
        ))}
        <div className="mt-5">{rupeeInput('minOrderValue', 'Fallback minimum order', 'Used for every distance while there are no rows above.')}</div>
      </SettingsCard>

      <SettingsCard id="charges" icon={CloudRain} title="Extra charges" description="Seasonal or operational charges added to every order, e.g. rain or festival charges. Rows without a name are not saved.">
        {errorIn('charges')}
        {rowList('surcharges', 'Add charge', (row, change) => (
          <>
            <label className="min-w-36 flex-2">
              <span className={smallLabel}>Name shown to customer</span>
              <input type="text" maxLength={60} placeholder="e.g. Rain charge" value={row.name} onChange={(e) => change({ name: e.target.value })} className={field} />
            </label>
            <label className="w-28">
              <span className={smallLabel}>Amount (₹)</span>
              <input type="number" min="0" step="1" inputMode="numeric" value={row.amount} onChange={(e) => change({ amount: e.target.value })} className={field} />
            </label>
            {paymentChecks(row, change)}
          </>
        ))}
      </SettingsCard>

      <SettingsCard id="payments" icon={CreditCard} title="Payment methods" description="Choose how customers can pay at checkout. Keep at least one on.">
        <div className="space-y-3">
          <ToggleRow label="Cash on delivery" hint="Customer pays the rider in cash." checked={cod} onChange={(v) => set({ enabledPaymentMethods: { cod: v, online } })} />
          <ToggleRow label="Online (UPI / card)" hint="Paid at checkout through Razorpay." checked={online} onChange={(v) => set({ enabledPaymentMethods: { cod, online: v } })} />
          {online && !onlineWorks && <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-800">Razorpay is not set up on the server, so customers don't see online payment yet.</p>}
          {!cod && !onlineWorks && <Alert>Customers have no way to pay, so they can't place any order.</Alert>}
        </div>
      </SettingsCard>

      <SettingsCard id="rewards" icon={Gift} title="Rewards" description="Referral discounts and the birthday coupon.">
        <ToggleRow label="Refer a friend" hint="Customers share their code. It works on a friend's first order; when that order is delivered, the person who shared it gets a coupon." checked={form.isReferralEnabled} onChange={(v) => set({ isReferralEnabled: v })} />
        <div className={`mt-3 grid gap-3 sm:grid-cols-2 ${form.isReferralEnabled ? '' : 'pointer-events-none opacity-50'}`}>
          {rupeeInput('referralRewardFriend', "New user's discount (referred friend)")}
          {rupeeInput('referralRewardReferrer', 'Reward for the person who referred')}
        </div>
        <div className="mt-5 border-t border-slate-200 pt-5">
          <ToggleRow label="Birthday coupon" hint='On their birthday, customers can use the "BIRTHDAY" coupon once, until 11:59 PM.' checked={form.isBirthdayOfferEnabled} onChange={(v) => set({ isBirthdayOfferEnabled: v })} />
          <div className={`mt-3 ${form.isBirthdayOfferEnabled ? '' : 'pointer-events-none opacity-50'}`}>{rupeeInput('birthdayCouponAmount', 'Birthday coupon value')}</div>
        </div>
      </SettingsCard>

      <div className="sticky bottom-3 z-20 rounded-2xl bg-white p-2 pl-4 shadow-xl ring-1 ring-slate-200">
        <div className="flex flex-wrap items-center justify-end gap-3">
          <p role="status" className={`min-w-0 flex-1 font-semibold ${problem ? 'text-rose-700' : dirty ? 'text-amber-700' : justSaved ? 'text-green-700' : 'text-slate-500'}`}>
            {problem?.error || (dirty ? 'You have unsaved changes' : justSaved ? 'Settings saved ✓' : 'All changes saved')}
          </p>
          {dirty && (
            <button
              type="button"
              onClick={() => {
                setForm(saved);
                setProblem(null);
              }}
              className="h-11 rounded-xl px-4 font-semibold text-slate-600 hover:bg-slate-100"
            >
              Discard
            </button>
          )}
          <button type="submit" disabled={saving || !dirty} className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save changes
          </button>
        </div>
      </div>
    </form>
  );
}

function Alert({ children }) {
  return (
    <p role="alert" className="mb-3 flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-sm font-semibold text-rose-700">
      <AlertCircle className="h-4 w-4 shrink-0" /> {children}
    </p>
  );
}

function SettingsCard({ id, icon: Icon, title, description, toggle, children }) {
  return (
    <section id={`settings-${id}`} className="scroll-mt-28 rounded-2xl bg-white/90 p-4 shadow-sm ring-1 ring-black/5 sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fbe3d3] text-[#7a2e14]">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
          <p className="text-slate-600">{description}</p>
        </div>
        {toggle}
      </div>
      {children}
    </section>
  );
}

function ToggleRow({ label, hint, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3">
      <div className="min-w-0">
        <p className="font-semibold text-slate-900">{label}</p>
        <p className="text-sm text-slate-600">{hint}</p>
      </div>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  );
}
