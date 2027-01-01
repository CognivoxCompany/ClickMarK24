import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, Headset, IndianRupee, LogOut, Mail, MapPin, Phone, Volume2 } from 'lucide-react';
import { Toggle } from '../../components/ui';
import { setVoice, voiceOn } from '../../components/delivery/inbox';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';
import { useApiData } from '../../components/delivery/useDeliveryApi';
import { BackButton, Sheet, TopBar } from '../../components/delivery/kit';
import { formatCurrency, formatDate, initials, phoneFmt } from '../../lib/format';

// Small profile screen (not in the mockups) so the bottom "Profile" tab and logout have a home.
export default function DeliveryProfile() {
  const { delivery, logout } = useAuth();
  const navigate = useNavigate();
  const meReq = useApiData('/api/delivery/me');
  const summary = useApiData('/api/delivery/summary');
  const [voice, setVoiceState] = useState(voiceOn);
  const [helpPhone, setHelpPhone] = useState('');
  useEffect(() => {
    apiFetch('/api/customer/store')
      .then((s) => setHelpPhone(s.phone))
      .catch(() => {});
  }, []);
  const me = meReq.data || delivery;
  const delivered = summary.data?.totalDelivered ?? '–';

  const rows = [
    { icon: Mail, label: 'Email', value: me.email },
    me.phone && { icon: Phone, label: 'Mobile', value: phoneFmt(me.phone) },
    me.area && { icon: MapPin, label: 'Area', value: me.area },
    me.joinedAt && { icon: CalendarDays, label: 'Joined', value: formatDate(me.joinedAt) },
    summary.data && { icon: IndianRupee, label: 'Earned', value: `${formatCurrency(summary.data.totalEarnings)} in total` },
  ].filter(Boolean);

  return (
    <>
      <TopBar left={<BackButton />}>
        <div className="relative z-10 mt-4 flex flex-col items-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-linear-to-br from-accent-400 to-accent-600 text-2xl font-extrabold ring-4 ring-accent-400/60">
            {initials(me.name)}
          </div>
          <p className="mt-2 text-xl font-bold">{me.name}</p>
          <p className="text-sm text-brand-100">Delivery Partner · {delivered} deliveries</p>
        </div>
      </TopBar>
      <Sheet className="mx-auto w-full space-y-3 md:max-w-2xl md:rounded-3xl md:px-6 md:pb-8 md:pt-6">
        <ul className="divide-y divide-slate-100 rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          {rows.map(({ icon: Icon, label, value }) => (
            <li key={label} className="flex items-center gap-3 px-4 py-3">
              <Icon className="h-5 w-5 text-brand-600" />
              <span className="w-16 text-sm text-slate-500">{label}</span>
              <span className="min-w-0 flex-1 truncate font-medium text-slate-900">{value}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-slate-200">
          <Volume2 className="h-5 w-5 text-brand-600" />
          <span className="flex-1 font-medium text-slate-900">Read new orders aloud</span>
          <Toggle
            checked={voice}
            label="Read new orders aloud"
            onChange={(on) => {
              setVoice(on);
              setVoiceState(on);
            }}
          />
        </div>
        <Link to="/delivery/support" className="flex items-center gap-3 rounded-2xl border border-accent-500/60 bg-brand-50 px-4 py-3 font-semibold text-brand-900">
          <Headset className="h-5 w-5 text-accent-600" /> Need Help? Chat with the store
        </Link>
        <a
          href={helpPhone ? `tel:${helpPhone}` : undefined}
          className="flex items-center gap-3 rounded-2xl border border-accent-500/60 bg-brand-50 px-4 py-3 font-semibold text-brand-900"
        >
          <Phone className="h-5 w-5 text-accent-600" /> Call the store
        </a>
        <button
          onClick={() => {
            logout('delivery');
            navigate('/delivery/login');
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-50 py-3 font-semibold text-rose-700 ring-1 ring-rose-200"
        >
          <LogOut className="h-5 w-5" /> Logout
        </button>
      </Sheet>
    </>
  );
}
