import { useEffect, useState } from 'react';
import { Bike, Clock, Percent, CloudUpload, ShoppingBag, Crosshair, ExternalLink, Eye, EyeOff, Info, LayoutGrid, Lock, Mail, MapPin, Menu, Phone, RotateCcw, Save, Search, ShoppingCart, Store, User, X } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';
import { Toggle } from '../../components/ui';
import { useAdminApi } from '../../lib/useAdminApi';

// Design: Admin_Ui/ClickMark24 Store Settings Dashboard.png

const card = 'min-w-0 rounded-2xl bg-white/90 p-6 shadow-sm ring-1 ring-black/5';
const inputCls = 'w-full rounded-xl bg-white px-4 py-2.5 text-[17px] text-slate-900 ring-1 ring-slate-300 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent-500 disabled:bg-slate-50';

const TABS = [
  { key: 'store', label: 'Store Settings', icon: Store },
  { key: 'profile', label: 'Admin Profile', icon: User },
  { key: 'password', label: 'Change Password', icon: Lock },
];

// "08:00" -> "08:00 AM"
const time12 = (t = '00:00') => {
  const [h, m] = t.split(':').map(Number);
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

// Open now = switched on and the current time is inside opening hours.
const isOpenNow = (s, now = new Date()) => {
  if (!s.isOpen) return false;
  const mins = now.getHours() * 60 + now.getMinutes();
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const o = toMin(s.openingTime || '00:00');
  const c = toMin(s.closingTime || '23:59');
  return o <= c ? mins >= o && mins < c : mins >= o || mins < c;
};

function Label({ children, required = true, error }) {
  return (
    <p className="mb-2 text-[17px] font-semibold text-slate-900">
      {children} {required && <span className="text-rose-600">*</span>}
      {error && <span className="ml-2 text-sm font-normal text-rose-600">{error}</span>}
    </p>
  );
}

function IconInput({ icon: Icon, children }) {
  return (
    <div className="flex items-center overflow-hidden rounded-xl bg-white ring-1 ring-slate-300 focus-within:ring-2 focus-within:ring-accent-500">
      <span className="flex items-center self-stretch border-r border-slate-200 px-3.5 text-slate-700">
        <Icon className="h-5 w-5" />
      </span>
      {children}
    </div>
  );
}
const bare = 'w-full bg-transparent px-3 py-2.5 text-[17px] text-slate-900 focus:outline-none';

function TimeSelect({ value, onChange, label }) {
  return (
    <label className="relative block">
      <Clock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" />
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className={`${inputCls} appearance-none pl-11 font-medium`}>
        {TIMES.map((t) => (
          <option key={t} value={t}>
            {time12(t)}
          </option>
        ))}
      </select>
    </label>
  );
}

// "28.62730, 77.37250" -> { lat, lng }, or null when it isn't a valid position.
const parseLatLng = (text) => {
  const m = String(text || '').trim().match(/^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
};
const latLngText = (lat, lng) => (lat != null && lng != null ? `${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}` : '');

const GEO_ERRORS = {
  1: 'Location permission was refused. Allow location for this site in the browser and try again.',
  2: 'Your location could not be found. Turn on location (GPS / Wi-Fi) and try again.',
  3: 'Finding your location took too long. Try again.',
};

function StoreTab({ settings, categories, onSave }) {
  const [form, setForm] = useState({ ...settings, location: latLngText(settings.storeLat, settings.storeLng), deliveryRadiusKm: settings.deliveryRadiusKm ?? 0 });
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const point = parseLatLng(form.location);

  const useCurrentLocation = () => {
    if (!navigator.geolocation) return setErrors({ ...errors, location: 'This browser cannot share its location.' });
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setSaved(false);
        setForm((f) => ({ ...f, location: latLngText(pos.coords.latitude, pos.coords.longitude) }));
        setErrors((e) => ({ ...e, location: undefined }));
      },
      (err) => {
        setLocating(false);
        setErrors((e) => ({ ...e, location: GEO_ERRORS[err.code] || 'Could not get your location.' }));
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  };

  const set = (k) => (e) => {
    setSaved(false);
    setForm({ ...form, [k]: e.target.value });
  };
  const num = (k) => (e) => {
    setSaved(false);
    setForm({ ...form, [k]: e.target.value.replace(/\D/g, '') });
  };

  const onLogo = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) return setErrors({ ...errors, logo: 'Use JPG or PNG' });
    if (file.size > 2 * 1024 * 1024) return setErrors({ ...errors, logo: 'Max 2 MB' });
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, logo: reader.result }));
    reader.readAsDataURL(file);
    setErrors({ ...errors, logo: undefined });
  };

  const save = async () => {
    const errs = {};
    if (!form.storeName.trim()) errs.storeName = 'Required';
    if (!form.logo) errs.logo = 'Add a logo';
    if (!/^\d{10}$/.test(form.phone)) errs.phone = '10 digits';
    if (!/^\S+@\S+\.\S+$/.test(form.email || '')) errs.email = 'Enter a valid email';
    if (!form.address?.trim()) errs.address = 'Required';
    if (form.minOrderValue === '') errs.minOrderValue = 'Required';
    if (form.deliveryCharge === '') errs.deliveryCharge = 'Required';
    if (form.location?.trim() && !point) errs.location = 'Enter latitude, longitude (e.g. 28.627300, 77.372500)';
    const radius = Number(form.deliveryRadiusKm) || 0;
    if (radius > 100) errs.deliveryRadiusKm = 'Max 100 km';
    else if (radius > 0 && !point) errs.location = 'Set the shop location to use a delivery distance';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const commission = Number(form.commissionPercent) || 0;
    if (commission > 100) return setErrors({ commissionPercent: '0 to 100' });
    const { location: _l, ...rest } = form;
    setSaving(true);
    try {
      await onSave({
        ...rest,
        storeName: form.storeName.trim(),
        address: form.address.trim(),
        storeLat: point?.lat ?? null,
        storeLng: point?.lng ?? null,
        deliveryRadiusKm: radius,
        minOrderValue: Number(form.minOrderValue),
        deliveryCharge: Number(form.deliveryCharge),
        freeDeliveryAbove: Number(form.freeDeliveryAbove) || 0,
        deliveryChargeMode: form.deliveryChargeMode || 'excluded',
        commissionPercent: commission,
      });
      setSaved(true);
    } catch (e) {
      setErrors({ form: e.message });
    } finally {
      setSaving(false);
    }
  };

  const openNow = isOpenNow(form);
  const shown = [...categories].filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder).slice(0, 4);

  return (
    <>
      <div className="grid gap-5 2xl:grid-cols-[1fr_450px]">
        <section className={card}>
          <div className="mb-5 flex items-start gap-3 border-b border-slate-200 pb-4">
            <Store className="mt-1 h-9 w-9 text-[#7a2e14]" strokeWidth={1.6} />
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Store Settings</h2>
              <p className="text-slate-700">Update your store details, contact information and business configuration.</p>
            </div>
          </div>

          <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
            <div>
              <Label error={errors.storeName}>Store Name</Label>
              <input value={form.storeName} onChange={set('storeName')} className={inputCls} />
            </div>
            <div className="md:row-span-2">
              <Label error={errors.logo}>Store Logo</Label>
              <div className="flex gap-3">
                <div className="relative h-32 w-32 shrink-0">
                  {form.logo ? (
                    <>
                      <img src={form.logo} alt="Store logo" className="h-full w-full rounded-2xl bg-white object-contain p-1 ring-1 ring-slate-200" />
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, logo: '' })}
                        className="absolute -right-2 -top-2 rounded-full bg-white p-1 text-slate-900 shadow ring-1 ring-slate-200"
                        aria-label="Remove logo"
                      >
                        <X className="h-4 w-4" strokeWidth={2.5} />
                      </button>
                    </>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center rounded-2xl bg-slate-50 ring-1 ring-slate-200">
                      <ShoppingBag className="h-10 w-10 text-slate-400" />
                    </div>
                  )}
                </div>
                <label className="flex h-32 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-center hover:border-accent-500">
                  <CloudUpload className="h-7 w-7 text-slate-600" strokeWidth={1.5} />
                  <span className="font-medium text-slate-800">Upload Logo</span>
                  <span className="text-xs text-slate-600">JPG, PNG (Max 2 MB)</span>
                  <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={onLogo} />
                </label>
              </div>
            </div>
            <div className="hidden md:block" />

            <div>
              <Label error={errors.phone}>Phone Number</Label>
              <IconInput icon={Phone}>
                <span className="pl-3 text-[17px] text-slate-700">+91</span>
                <input inputMode="numeric" maxLength={10} value={form.phone} onChange={num('phone')} className={bare} />
              </IconInput>
            </div>
            <div>
              <Label error={errors.email}>Email Address</Label>
              <IconInput icon={Mail}>
                <input type="email" value={form.email || ''} onChange={set('email')} className={bare} />
              </IconInput>
            </div>

            <div className="md:col-span-2">
              <Label error={errors.address}>Store Address</Label>
              <div className="flex overflow-hidden rounded-xl bg-white ring-1 ring-slate-300 focus-within:ring-2 focus-within:ring-accent-500">
                <MapPin className="ml-3.5 mt-3 h-5 w-5 shrink-0 text-slate-700" />
                <textarea rows={2} value={form.address || ''} onChange={set('address')} className={`${bare} resize-y`} />
              </div>
            </div>

            <div>
              <Label required={false} error={errors.location}>Shop Location (GPS)</Label>
              <IconInput icon={MapPin}>
                <input value={form.location || ''} onChange={set('location')} placeholder="latitude, longitude" className={bare} aria-label="Shop location latitude, longitude" />
              </IconInput>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <button
                  type="button"
                  onClick={useCurrentLocation}
                  disabled={locating}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#fbe3d3] px-3 py-1.5 font-semibold text-[#7a2e14] hover:bg-[#f8d4bd] disabled:opacity-60"
                >
                  <Crosshair className="h-4 w-4" /> {locating ? 'Finding location…' : 'Use current location'}
                </button>
                {point && (
                  <a href={`https://www.google.com/maps?q=${point.lat},${point.lng}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-[#d9662a] hover:underline">
                    View on map <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
              <p className="mt-1 text-sm text-slate-500">Use it while you are at the shop, or paste the position from Google Maps.</p>
            </div>
            <div>
              <Label required={false} error={errors.deliveryRadiusKm}>Delivery Distance (km)</Label>
              <IconInput icon={Bike}>
                <input
                  inputMode="decimal"
                  value={form.deliveryRadiusKm ?? ''}
                  onChange={(e) => {
                    setSaved(false);
                    setForm({ ...form, deliveryRadiusKm: e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1') });
                  }}
                  placeholder="0"
                  className={bare}
                />
                <span className="pr-3 text-[17px] text-slate-700">km</span>
              </IconInput>
              <p className="mt-1 text-sm text-slate-500">
                Orders are accepted only from addresses within this distance of the shop location. 0 = no limit.
              </p>
            </div>

            <div>
              <Label error={errors.minOrderValue}>Minimum Order Value (₹)</Label>
              <IconInput icon={ShoppingCart}>
                <span className="pl-3 text-[17px]">₹</span>
                <input inputMode="numeric" value={form.minOrderValue ?? ''} onChange={num('minOrderValue')} className={bare} />
              </IconInput>
            </div>
            <div>
              <Label error={errors.deliveryCharge}>Delivery Charge (₹)</Label>
              <div className="mb-2 grid grid-cols-2 gap-2">
                {[
                  ['excluded', 'Excluded', 'Added at checkout'],
                  ['included', 'Included', 'Already in the prices'],
                ].map(([value, title, text]) => {
                  const on = (form.deliveryChargeMode || 'excluded') === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setSaved(false);
                        setForm({ ...form, deliveryChargeMode: value });
                      }}
                      className={`rounded-xl px-3 py-2 text-left ring-1 ${on ? 'bg-[#fdf0e6] ring-2 ring-accent-500' : 'bg-white ring-slate-300 hover:bg-slate-50'}`}
                    >
                      <span className="block font-semibold text-slate-900">{title}</span>
                      <span className="block text-sm text-slate-600">{text}</span>
                    </button>
                  );
                })}
              </div>
              {form.deliveryChargeMode === 'included' && <p className="mb-2 text-sm text-slate-600">No delivery charge is added to any order while this is on.</p>}
              <IconInput icon={Bike}>
                <span className="pl-3 text-[17px]">₹</span>
                <input inputMode="numeric" value={form.deliveryCharge ?? ''} onChange={num('deliveryCharge')} className={bare} />
              </IconInput>
              <p className="mt-1.5 flex flex-wrap items-center gap-2 whitespace-nowrap text-sm text-slate-600">
                Free delivery above ₹
                <input
                  inputMode="numeric"
                  value={form.freeDeliveryAbove ?? ''}
                  onChange={num('freeDeliveryAbove')}
                  placeholder="0"
                  className="w-20 rounded-md px-2 py-0.5 ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-accent-500"
                  aria-label="Free delivery above"
                />
                <span className="text-slate-400">(0 = never)</span>
              </p>
            </div>
            <div>
              <Label required={false} error={errors.commissionPercent}>
                Vendor Commission (%)
              </Label>
              <IconInput icon={Percent}>
                <input
                  inputMode="decimal"
                  value={form.commissionPercent ?? ''}
                  onChange={(e) => {
                    setSaved(false);
                    setForm({ ...form, commissionPercent: e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1') });
                  }}
                  placeholder="0"
                  aria-label="Vendor commission percent"
                  className={bare}
                />
                <span className="pr-3 text-[17px] text-slate-700">%</span>
              </IconInput>
              <p className="mt-1 text-sm text-slate-500">Your share of vendor sales, on new orders. A vendor can have a different rate in Vendors.</p>
            </div>
          </div>

          <div className="mt-5">
            <p className="mb-2 flex items-center gap-2 text-[17px] font-semibold text-slate-900">
              <Clock className="h-5 w-5" /> Store Operating Hours <span className="text-rose-600">*</span>
            </p>
            <div className="grid items-end gap-4 md:grid-cols-[1fr_1fr_1.3fr]">
              <div>
                <p className="mb-1 text-slate-700">Opening Time</p>
                <TimeSelect value={form.openingTime || '08:00'} onChange={(v) => setForm({ ...form, openingTime: v })} label="Opening time" />
              </div>
              <div>
                <p className="mb-1 text-slate-700">Closing Time</p>
                <TimeSelect value={form.closingTime || '22:00'} onChange={(v) => setForm({ ...form, closingTime: v })} label="Closing time" />
              </div>
              <div className={`rounded-xl px-4 py-2.5 ${form.isOpen ? 'bg-green-50' : 'bg-rose-50'}`}>
                <div className="flex items-center gap-3">
                  <Toggle checked={!!form.isOpen} onChange={(v) => setForm({ ...form, isOpen: v })} label="Store open" />
                  <span className={`text-[17px] font-semibold ${form.isOpen ? 'text-green-800' : 'text-rose-700'}`}>{form.isOpen ? 'Store is Open' : 'Store is Closed'}</span>
                </div>
                <p className="mt-0.5 text-sm text-slate-600">{form.isOpen ? 'Customers can place orders in opening hours.' : 'Customers cannot place orders now.'}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Preview of the customer app home */}
        <div className="space-y-5">
          <section className={card}>
            <div className="mb-4 flex items-start gap-3 border-b border-slate-200 pb-3">
              <Eye className="mt-1 h-8 w-8 text-[#7a2e14]" strokeWidth={1.6} />
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Store Preview</h2>
                <p className="text-slate-700">How your store looks to customers.</p>
              </div>
            </div>
            <div className="overflow-hidden rounded-2xl bg-[#3c1908]">
              <div className="flex items-center gap-3 px-4 py-3 text-white">
                <Menu className="h-6 w-6" />
                <span className="flex flex-1 items-center justify-center gap-2 text-xl font-bold">
                  {form.logo && <img src={form.logo} alt="" className="h-7 max-w-16 rounded-md bg-white object-contain" />}
                  <span className="truncate">{form.storeName || 'Store name'}</span>
                </span>
                <Search className="h-5 w-5" />
                <ShoppingCart className="h-5 w-5" />
              </div>
              <img src="/app-preview-banner.jpg" alt="" className="w-full" />
            </div>
            <div className="mt-4 grid grid-cols-5 gap-2 text-center">
              {shown.map((c) => (
                <div key={c.id}>
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fdf0e1] text-2xl">{c.emoji}</span>
                  <p className="mt-1 truncate text-sm font-medium text-slate-800">{c.name}</p>
                </div>
              ))}
              <div>
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fdf0e1] text-[#d9662a]">
                  <LayoutGrid className="h-7 w-7" />
                </span>
                <p className="mt-1 text-sm font-medium text-slate-800">More</p>
              </div>
            </div>
          </section>

          <section className={card}>
            <h2 className="mb-3 flex items-center gap-3 text-xl font-bold text-[#3a1605]">
              <Info className="h-7 w-7" strokeWidth={1.8} /> Quick Info
            </h2>
            <dl className="divide-y divide-slate-100 text-[16px]">
              <div className="flex items-center gap-3 py-2">
                <ShoppingCart className="h-5 w-5" />
                <dt className="flex-1">Minimum Order</dt>
                <dd className="font-medium">₹{form.minOrderValue || 0}</dd>
              </div>
              <div className="flex items-center gap-3 py-2">
                <Bike className="h-5 w-5" />
                <dt className="flex-1">Delivery Charge</dt>
                <dd className="font-medium">
                  {form.deliveryChargeMode === 'included' ? 'Included in prices' : `₹${form.deliveryCharge || 0}`}
                  {form.deliveryChargeMode !== 'included' && Number(form.freeDeliveryAbove) > 0 && <span className="text-sm text-slate-500"> (free above ₹{form.freeDeliveryAbove})</span>}
                </dd>
              </div>
              <div className="flex items-center gap-3 py-2">
                <MapPin className="h-5 w-5" />
                <dt className="flex-1">Delivery Area</dt>
                <dd className="font-medium">{Number(form.deliveryRadiusKm) > 0 && point ? `Within ${Number(form.deliveryRadiusKm)} km` : 'No distance limit'}</dd>
              </div>
              <div className="flex items-center gap-3 py-2">
                <Clock className="h-5 w-5" />
                <dt className="flex-1">Store Hours</dt>
                <dd className="font-medium">
                  {time12(form.openingTime)} – {time12(form.closingTime)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-center">
              <span className={`inline-flex items-center gap-2 rounded-lg px-4 py-1 font-semibold ${openNow ? 'bg-green-100 text-green-700' : 'bg-rose-100 text-rose-700'}`}>
                <span className={`h-2.5 w-2.5 rounded-full ${openNow ? 'bg-green-600' : 'bg-rose-600'}`} /> {openNow ? 'Open now' : 'Closed now'}
              </span>
            </p>
          </section>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-black/10 pt-5">
        <button
          type="button"
          onClick={() => {
            setForm({ ...settings, location: latLngText(settings.storeLat, settings.storeLng), deliveryRadiusKm: settings.deliveryRadiusKm ?? 0 });
            setErrors({});
            setSaved(false);
          }}
          className="flex items-center gap-2 rounded-xl bg-white px-10 py-3 text-lg font-semibold text-[#7a2e14] ring-1 ring-[#d9a58a] hover:bg-[#fdf6ef]"
        >
          <RotateCcw className="h-5 w-5" /> Reset
        </button>
        <div className="flex items-center gap-4">
          {saved && <span className="font-medium text-green-700">Saved ✓</span>}
          {errors.form ? (
            <span className="max-w-md text-sm text-rose-600">{errors.form}</span>
          ) : (
            Object.keys(errors).some((k) => errors[k]) && <span className="text-sm text-rose-600">Please fix the highlighted fields.</span>
          )}
          <button type="button" onClick={save} disabled={saving} className="flex items-center gap-3 rounded-xl bg-brand-600 px-16 py-3 text-lg font-semibold text-white shadow-md hover:bg-brand-700 disabled:opacity-60">
            <Save className="h-6 w-6" /> {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </>
  );
}

function ProfileTab({ profile, onSave }) {
  const [form, setForm] = useState(profile);
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const save = async () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Required';
    if (form.phone && !/^\d{10}$/.test(form.phone)) errs.phone = '10 digits';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    try {
      await onSave({ ...form, name: form.name.trim() });
      setSaved(true);
    } catch (e) {
      setErrors({ form: e.message });
    }
  };
  return (
    <section className={`${card} max-w-3xl`}>
      <div className="mb-5 flex items-start gap-3 border-b border-slate-200 pb-4">
        <User className="mt-1 h-9 w-9 text-[#7a2e14]" strokeWidth={1.6} />
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Admin Profile</h2>
          <p className="text-slate-700">Your name and role are shown in the top bar.</p>
        </div>
      </div>
      <div className="mb-6 flex items-center gap-4">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-600 text-3xl font-bold text-white">{(form.name || 'A')[0].toUpperCase()}</span>
        <div>
          <p className="text-xl font-bold text-slate-900">{form.name || 'Admin'}</p>
          <p className="text-slate-600">{form.role}</p>
        </div>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <Label error={errors.name}>Full Name</Label>
          <input
            value={form.name}
            onChange={(e) => {
              setSaved(false);
              setForm({ ...form, name: e.target.value });
            }}
            className={inputCls}
          />
        </div>
        <div>
          <Label required={false} error={errors.phone}>
            Mobile Number
          </Label>
          <IconInput icon={Phone}>
            <input
              inputMode="numeric"
              maxLength={10}
              value={form.phone || ''}
              onChange={(e) => {
                setSaved(false);
                setForm({ ...form, phone: e.target.value.replace(/\D/g, '') });
              }}
              className={bare}
            />
          </IconInput>
        </div>
        <div className="md:col-span-2">
          <Label required={false}>Login Email</Label>
          <IconInput icon={Mail}>
            <input value={form.email} disabled className={`${bare} text-slate-500`} />
          </IconInput>
          <p className="mt-1 text-sm text-slate-500">The login email is changed in Firebase Authentication, not here.</p>
        </div>
      </div>
      <div className="mt-6 flex items-center justify-end gap-4 border-t border-slate-200 pt-5">
        {errors.form && <span className="text-sm text-rose-600">{errors.form}</span>}
        {saved && <span className="font-medium text-green-700">Saved ✓</span>}
        <button type="button" onClick={save} className="flex items-center gap-3 rounded-xl bg-brand-600 px-10 py-3 text-lg font-semibold text-white shadow-md hover:bg-brand-700">
          <Save className="h-6 w-6" /> Save Profile
        </button>
      </div>
    </section>
  );
}

function PasswordField({ label, value, onChange, error }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <Label error={error}>{label}</Label>
      <IconInput icon={Lock}>
        <input type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} className={bare} autoComplete="off" />
        <button type="button" onClick={() => setShow(!show)} className="px-3 text-slate-600" aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </IconInput>
    </div>
  );
}

function PasswordTab() {
  const { changeAdminPassword } = useAuth();
  const [form, setForm] = useState({ next: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle'); // idle | saving | done

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.next.length < 8) errs.next = 'At least 8 characters';
    else if (!/\d/.test(form.next) || !/[a-z]/i.test(form.next)) errs.next = 'Use letters and numbers';
    if (form.confirm !== form.next) errs.confirm = 'Passwords do not match';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setState('saving');
    try {
      await changeAdminPassword(form.next);
      setForm({ next: '', confirm: '' });
      setState('done');
    } catch (err) {
      setErrors({ form: err.message });
      setState('idle');
    }
  };

  const set = (k) => (v) => {
    setState('idle');
    setForm({ ...form, [k]: v });
  };

  return (
    <form onSubmit={submit} className={`${card} max-w-2xl`}>
      <div className="mb-5 flex items-start gap-3 border-b border-slate-200 pb-4">
        <Lock className="mt-1 h-9 w-9 text-[#7a2e14]" strokeWidth={1.6} />
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Change Password</h2>
          <p className="text-slate-700">Use at least 8 characters with letters and numbers.</p>
        </div>
      </div>
      <div className="space-y-5">
        <PasswordField label="New Password" value={form.next} onChange={set('next')} error={errors.next} />
        <PasswordField label="Confirm New Password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
        {errors.form && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-rose-700">{errors.form}</p>}
      </div>
      <div className="mt-6 flex items-center justify-end gap-4 border-t border-slate-200 pt-5">
        {state === 'done' && <span className="font-medium text-green-700">Password changed ✓</span>}
        <button type="submit" disabled={state === 'saving'} className="flex items-center gap-3 rounded-xl bg-brand-600 px-10 py-3 text-lg font-semibold text-white shadow-md hover:bg-brand-700 disabled:opacity-60">
          <Lock className="h-5 w-5" /> {state === 'saving' ? 'Updating…' : 'Update Password'}
        </button>
      </div>
    </form>
  );
}

// Store settings live on the backend (/api/admin/settings): the customer app and order checks read them there.
const SERVER_FIELDS = ['storeName', 'logo', 'phone', 'email', 'address', 'storeLat', 'storeLng', 'deliveryRadiusKm', 'minOrderValue', 'deliveryCharge', 'deliveryChargeMode', 'commissionPercent', 'freeDeliveryAbove', 'openingTime', 'closingTime', 'isOpen'];

const dataUrlToFile = async (dataUrl) => {
  const blob = await (await fetch(dataUrl)).blob();
  return new File([blob], `logo.${blob.type === 'image/png' ? 'png' : 'jpg'}`, { type: blob.type });
};

function useServerSettings(localSettings, saveLocal) {
  const { call, upload } = useAdminApi();
  const [state, setState] = useState({ loading: true, settings: null, error: '' });

  useEffect(() => {
    let live = true;
    call('/api/admin/settings').then(
      (s) => live && setState({ loading: false, settings: { ...localSettings, ...s }, error: '' }),
      (e) => live && setState({ loading: false, settings: localSettings, error: e.message }),
    );
    return () => {
      live = false;
    };
  }, [call]);

  const save = async (form) => {
    if (state.error) throw new Error('The settings could not be loaded. Reload the page and try again.');
    const body = Object.fromEntries(SERVER_FIELDS.map((k) => [k, form[k]]));
    if (String(body.logo || '').startsWith('data:')) {
      const r = await upload('/api/admin/settings/logo', 'image', await dataUrlToFile(body.logo));
      body.logo = r.logo;
    }
    const s = await call('/api/admin/settings', { method: 'PUT', body });
    saveLocal(s);
    setState((x) => ({ ...x, settings: { ...x.settings, ...s } })); // so reopening this tab shows what was saved
  };

  return { ...state, save };
}

export default function Settings() {
  const { settings: localSettings, categories, adminProfile, setSettings, saveAdminProfile } = useData();
  const [tab, setTab] = useState('store');
  const server = useServerSettings(localSettings, setSettings);

  return (
    <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
      <nav className="h-fit rounded-2xl bg-white/90 p-2 shadow-sm ring-1 ring-black/5">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex w-full items-center gap-3 whitespace-nowrap rounded-xl px-4 py-3 text-left text-[17px] font-medium ${tab === key ? 'bg-[#fbe3d3] font-semibold text-[#3a1605]' : 'text-slate-800 hover:bg-slate-50'}`}
          >
            <Icon className="h-6 w-6" strokeWidth={1.7} /> {label}
          </button>
        ))}
      </nav>
      <div className="min-w-0">
        {tab === 'store' &&
          (server.loading ? (
            <p className="rounded-2xl bg-white/90 p-6 text-slate-600 shadow-sm ring-1 ring-black/5">Loading store settings…</p>
          ) : (
            <>
              {server.error && (
                <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-200">
                  Could not load the settings from the server ({server.error}). Reload the page before changing anything.
                </p>
              )}
              <StoreTab settings={server.settings} categories={categories} onSave={server.save} />
            </>
          ))}
        {tab === 'profile' && <ProfileTab profile={adminProfile} onSave={saveAdminProfile} />}
        {tab === 'password' && <PasswordTab />}
      </div>
    </div>
  );
}
