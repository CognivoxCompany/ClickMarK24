import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { CircleCheck, ClipboardList, Headset, UserRound } from 'lucide-react';
import { InboxContext, useInboxPolling } from './inbox';

// Delivery partner shell: phone width on phones, wider on tablets/desktops (cards go two-up there). Each page draws its own brown header;
// the layout adds the bottom tab bar (hidden on order details, as in the mockup).
const TABS = [
  { to: '/delivery', end: true, label: 'Orders', icon: ClipboardList },
  { to: '/delivery/history', label: 'Delivered', icon: CircleCheck },
  { to: '/delivery/support', label: 'Support', icon: Headset, count: 'messages' },
  { to: '/delivery/profile', label: 'Profile', icon: UserRound },
];

export default function DeliveryLayout() {
  const { pathname } = useLocation();
  const showNav = !pathname.startsWith('/delivery/orders/');
  const inbox = useInboxPolling();

  return (
    <InboxContext value={inbox}>
    <div className="min-h-screen md:bg-[#efe2d6]">
      <div className="mx-auto min-h-screen max-w-md bg-cream shadow-xl shadow-brand-900/10 md:max-w-3xl lg:max-w-5xl">
        <main className={showNav ? 'pb-24 md:pb-28' : 'pb-4 md:pb-8'}>
          <Outlet />
        </main>
      </div>

      {showNav && (
        <nav className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-md -translate-x-1/2 gap-1 rounded-t-3xl bg-brand-600 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:bottom-4 md:rounded-3xl md:pb-2 md:shadow-xl md:shadow-brand-900/30">
          {TABS.map(({ to, end, label, icon: Icon, count }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-2 text-sm font-medium transition ${
                  isActive ? 'bg-brand-100 text-accent-600' : 'text-white/90 hover:bg-white/10'
                }`
              }
            >
              <span className="relative">
                <Icon className="h-6 w-6" />
                {inbox[count] > 0 && <span className="absolute -right-2.5 -top-1 min-w-4 rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold leading-4 text-white">{inbox[count]}</span>}
              </span>
              {label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
    </InboxContext>
  );
}
