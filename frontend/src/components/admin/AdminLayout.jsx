import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, matchPath, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bike,
  Boxes,
  Gift,
  Images,
  MessageCircle,
  TicketPercent,
  Store,
  Package,
  Users,
  Bell,
  BellRing,
  ChartLine,
  CircleX,
  Star,
  Volume2,
  VolumeX,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Home,
  Layers,
  LogOut,
  Menu,
  RotateCcw,
  Settings,
  SquareArrowOutUpRight,
  User,
  UserCog,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useOrderAlerts } from '../../lib/useOrderAlerts';
import { timeAgo } from '../../lib/format';

// Design: Admin_Ui/ClickMark24 Chai Admin Dashboard.png (sidebar + top bar)

const NAV = [
  {
    title: 'Overview',
    links: [
      { to: '/admin', label: 'Dashboard', icon: Home, end: true },
      { to: '/admin/analytics', label: 'Analytics', icon: ChartLine },
    ],
  },
  {
    title: 'Orders',
    links: [
      { to: '/admin/orders', label: 'Orders', icon: ClipboardList, countKey: 'newOrders' },
      { to: '/admin/cancelled', label: 'Cancelled', icon: CircleX, countKey: 'cancelRequests' },
    ],
  },
  {
    title: 'Catalogue',
    links: [
      { to: '/admin/categories', label: 'Categories', icon: Layers },
      { to: '/admin/products', label: 'Products', icon: Package },
      { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
    ],
  },
  {
    title: 'Customers',
    links: [
      { to: '/admin/customers', label: 'Customers', icon: User },
      { to: '/admin/support', label: 'Support Chat', icon: MessageCircle, countKey: 'unreadChats' },
      { to: '/admin/reviews', label: 'Reviews', icon: Star },
    ],
  },
  {
    title: 'Marketing',
    links: [
      { to: '/admin/coupons', label: 'Coupons', icon: TicketPercent },
      { to: '/admin/offers', label: 'Offers', icon: Gift },
      { to: '/admin/banners', label: 'Banners', icon: Images },
      { to: '/admin/notifications', label: 'Notifications', icon: BellRing },
    ],
  },
  {
    title: 'Partners',
    links: [
      { to: '/admin/delivery-staff', label: 'Delivery Staff', icon: UserCog },
      { to: '/admin/vendors', label: 'Vendors', icon: Store },
      { to: '/admin/enquiries', label: 'Franchise Enquiries', icon: SquareArrowOutUpRight, countKey: 'newEnquiries' },
    ],
  },
  { title: 'System', links: [{ to: '/admin/settings', label: 'Settings', icon: Settings }] },
];

// Title + subtitle shown in the top bar for each page.
const PAGES = [
  { path: '/admin', title: (n) => <>Welcome back, <span className="text-brand-500">{n}</span> 👋</>, subtitle: "Here's what's happening at Click Mart 24 today." },
  { path: '/admin/orders', title: 'Orders Management', subtitle: 'View, manage and track all customer orders.', icon: ClipboardList },
  { path: '/admin/orders/:id', title: 'Order Details', subtitle: 'View complete order information, update status and manage delivery.', back: '/admin/orders' },
  { path: '/admin/categories', title: 'Category Management', subtitle: 'Add, edit and manage product categories for your store.', icon: Layers, iconClass: 'text-[#d9662a]' },
  { path: '/admin/products', title: 'Product Management', subtitle: 'Add, edit and manage all your food and beverage products.', icon: Package, iconClass: 'text-[#d9662a]' },
  { path: '/admin/products/new', title: 'Add New Product', subtitle: 'Add a new product to your store with details, price and availability.', icon: Package, iconClass: 'text-[#e07b2c]', back: '/admin/products' },
  { path: '/admin/products/:id/edit', title: 'Edit Product', subtitle: 'Update product details, price and availability.', icon: Package, iconClass: 'text-[#e07b2c]', back: '/admin/products' },
  { path: '/admin/inventory', title: 'Inventory', subtitle: 'Stock of every product. Changes save at once and show in the app.', icon: Boxes, iconClass: 'text-[#d9662a]' },
  { path: '/admin/banners', title: 'Banners', subtitle: "Pictures in the slider on the app's home screen.", icon: Images, iconClass: 'text-[#d9662a]' },
  { path: '/admin/offers', title: 'Combo Offers', subtitle: 'Let customers pick a few products for one price.', icon: Gift, iconClass: 'text-[#d9662a]' },
  { path: '/admin/coupons', title: 'Coupons', subtitle: 'Discount codes. Each customer can use a code once.', icon: TicketPercent, iconClass: 'text-[#d9662a]' },
  { path: '/admin/support', title: 'Support Chat', subtitle: 'Answer customers, delivery staff and vendors.', icon: MessageCircle, iconClass: 'text-[#d9662a]' },
  { path: '/admin/analytics', title: 'Analytics', subtitle: 'What sells, how much and how it is rated.', icon: ChartLine, iconClass: 'text-[#d9662a]' },
  { path: '/admin/cancelled', title: 'Cancelled Orders', subtitle: 'Answer cancel requests and keep track of refunds.', icon: CircleX, iconClass: 'text-[#d9662a]' },
  { path: '/admin/reviews', title: 'Reviews', subtitle: 'What customers say about the products they received.', icon: Star, iconClass: 'text-[#d9662a]' },
  { path: '/admin/notifications', title: 'Notifications', subtitle: 'Send news and offers to customers, delivery staff and vendors.', icon: BellRing, iconClass: 'text-[#d9662a]' },
  { path: '/admin/customers', title: 'Customer Management', subtitle: 'View, manage and track your customers and their orders.', icon: Users, iconClass: 'text-[#d9662a]' },
  { path: '/admin/customers/:id', title: 'Customer Details', subtitle: 'View complete information, addresses and order history of the customer.', back: '/admin/customers', icon: Users, iconClass: 'text-[#d9662a]' },
  { path: '/admin/delivery-staff', title: 'Delivery Staff Management', subtitle: 'Manage your delivery team, track performance and assign orders.', icon: Bike, iconClass: 'text-[#d9662a]' },
  { path: '/admin/vendors', title: 'Vendor Management', subtitle: 'Approve vendors, switch them on or off and check their products.', icon: Store, iconClass: 'text-[#d9662a]' },
  { path: '/admin/enquiries', title: 'Franchise Enquiries', subtitle: 'Manage and track franchise applications for Click Mart 24.', icon: Store, iconClass: 'text-[#d9662a]' },
  { path: '/admin/settings', title: 'Settings', subtitle: 'Manage your profile, store details, delivery and business settings.', icon: Settings, iconClass: 'text-[#d9662a]' },
];

function useClickOutside(ref, onOutside) {
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && onOutside();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, onOutside]);
}

function Dropdown({ button, children, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false));
  return (
    <div className="relative" ref={ref}>
      {button(open, () => setOpen((o) => !o))}
      {open && (
        <div
          className={`absolute top-full z-40 mt-2 min-w-56 lg:min-w-72 overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-black/5 ${align === 'right' ? 'right-0' : 'left-0'}`}
          onClick={() => setOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}

function Sidebar({ counts, onNavigate }) {
  return (
    <div className="relative flex h-full flex-col overflow-hidden" style={{ background: 'linear-gradient(180deg,#3c1908 0%,#3d2115 55%,#3d1e0f 100%)' }}>
      <img src="/admin-sidebar.jpg" alt="" className="pointer-events-none absolute bottom-0 left-0 w-full opacity-25" />
      <div className="pointer-events-none absolute inset-x-0 bottom-[38%] h-24 bg-gradient-to-b from-[#3d2115] to-transparent" />

      <Link to="/admin" onClick={onNavigate} className="relative flex items-center gap-3 px-6 pb-6 pt-5">
        <img src="/logo-mark.png" alt="" className="h-12 w-12 shrink-0 rounded-xl" />
        <div>
          <p className="whitespace-nowrap text-2xl font-bold leading-none text-white">
            Click Mart <span className="text-accent-400">24</span>
          </p>
          <p className="mt-1 text-sm text-white/80">Daily Needs, Delivered</p>
        </div>
      </Link>

      <nav className="relative min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-6">
        {NAV.map((group) => (
          <div key={group.title} className="pb-2">
            <p className="px-4 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-white/60">{group.title}</p>
            {group.links.map(({ to, label, icon: Icon, end, countKey }) => {
              const count = countKey ? counts[countKey] : 0;
              return (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `flex items-center gap-3.5 rounded-xl px-4 py-2.5 text-control transition ${
                      isActive ? 'bg-gradient-to-r from-[#cc640f] to-[#ba560b] font-semibold text-white shadow-lg shadow-black/20' : 'text-white/90 hover:bg-white/10'
                    }`
                  }
                >
                  <Icon className="h-5.5 w-5.5 shrink-0" strokeWidth={1.8} />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  {count > 0 && <span className="rounded-full bg-[#fe2b32] px-2 py-0.5 text-xs font-bold text-white">{count}</span>}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );
}

export default function AdminLayout() {
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const { admin: user, logout } = useAuth();
  const { orders, enquiries, adminProfile, unreadChats, status, loadError, reload } = useData();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const newOrders = orders.filter((o) => o.status === 'Placed');
  const cancelRequests = orders.filter((o) => o.cancelRequest?.status === 'pending');
  const [voice, setVoice] = useOrderAlerts(orders, status === 'ready');
  const counts = { newOrders: newOrders.length, cancelRequests: cancelRequests.length, newEnquiries: enquiries.filter((e) => e.status === 'New').length, unreadChats };

  const page = [...PAGES].reverse().find((p) => matchPath({ path: p.path, end: true }, pathname)) || PAGES[0];
  const firstName = (adminProfile?.name || 'Admin').split(' ')[0];
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  const handleLogout = () => {
    logout('admin');
    navigate('/admin/login');
  };

  const toggleMenu = () => (window.innerWidth >= 1280 ? setCollapsed((c) => !c) : setDrawer(true));

  return (
    <div className={`admin-ui min-h-screen bg-cream transition-[padding] ${collapsed ? 'xl:pl-0' : 'xl:pl-(--admin-sidebar)'}`}>
      <aside className={`fixed inset-y-0 left-0 z-30 hidden w-(--admin-sidebar) transition-transform xl:block ${collapsed ? '-translate-x-full' : ''}`}>
        <Sidebar counts={counts} />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-50 xl:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px]">
            <Sidebar counts={counts} onNavigate={() => setDrawer(false)} />
          </aside>
          <button onClick={() => setDrawer(false)} className="absolute left-[292px] top-4 rounded-lg bg-white p-1.5" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Top bar */}
      <header className="sticky top-0 z-20 flex items-center gap-2 bg-cream/95 px-3 py-3 backdrop-blur sm:gap-3 sm:px-6 lg:gap-4 lg:py-4">
        <button onClick={toggleMenu} className="shrink-0 rounded-lg p-2 text-slate-800 hover:bg-black/5" aria-label="Toggle menu">
          <Menu className="h-6 w-6 sm:h-7 sm:w-7" />
        </button>
        {page.back && (
          <button onClick={() => navigate(page.back)} className="shrink-0 rounded-lg p-1.5 text-slate-800 hover:bg-black/5" aria-label="Back">
            <ArrowLeft className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={1.8} />
          </button>
        )}
        {page.icon && <page.icon className={`hidden h-9 w-9 shrink-0 md:block ${page.iconClass || 'text-slate-800'}`} strokeWidth={1.6} />}
        <div className="min-w-0 flex-1">
          <h1 className="line-clamp-2 text-lg font-bold leading-tight text-slate-900 sm:text-2xl xl:text-3xl">{typeof page.title === 'function' ? page.title(firstName) : page.title}</h1>
          <p className="mt-0.5 hidden text-sm text-slate-600 sm:line-clamp-2 lg:text-base">{page.subtitle}</p>
        </div>

        <div className="hidden shrink-0 items-center gap-2.5 rounded-xl bg-white px-4 py-2.5 shadow-sm ring-1 ring-black/5 xl:flex">
          <CalendarDays className="h-5 w-5 text-slate-700" />
          <span className="whitespace-nowrap text-base text-slate-800">Today, {today}</span>
        </div>

        <Dropdown
          button={(open, toggle) => (
            <button onClick={toggle} className="relative shrink-0 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-black/5 hover:bg-slate-50" aria-label="Notifications">
              <Bell className="h-6 w-6 text-slate-800" />
              {newOrders.length + cancelRequests.length > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-[#fe2b32] ring-2 ring-white" />}
            </button>
          )}
        >
          <p className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">New orders</p>
          {newOrders.length === 0 ? (
            <p className="px-4 py-4 text-sm text-slate-500">No new orders.</p>
          ) : (
            newOrders.slice(0, 5).map((o) => (
              <Link key={o.id} to={`/admin/orders/${o.id}`} className="block px-4 py-2.5 text-sm hover:bg-slate-50">
                <span className="font-medium text-slate-900">#{o.id}</span> · {o.customerName}
                <span className="block text-xs text-slate-500">{timeAgo(o.createdAt)}</span>
              </Link>
            ))
          )}
          {cancelRequests.length > 0 && (
            <Link to="/admin/cancelled" className="block border-t border-slate-100 px-4 py-3 text-sm font-semibold text-rose-700 hover:bg-rose-50">
              {cancelRequests.length} cancel {cancelRequests.length === 1 ? 'request' : 'requests'} waiting
            </Link>
          )}
          <button type="button" onClick={() => setVoice(!voice)} className="flex w-full items-center gap-2 border-t border-slate-100 px-4 py-3 text-left text-sm text-slate-700 hover:bg-slate-50">
            {voice ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} Voice alert for new orders: {voice ? 'on' : 'off'}
          </button>
        </Dropdown>

        <div className="hidden h-10 w-px shrink-0 bg-black/10 lg:block" />

        <Dropdown
          button={(open, toggle) => (
            <button onClick={toggle} className="flex shrink-0 items-center gap-3 rounded-xl p-1 hover:bg-black/5 lg:pr-2" aria-label="Account menu">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-lg font-bold text-white sm:h-11 sm:w-11">{firstName[0].toUpperCase()}</span>
              <span className="hidden text-left lg:block">
                <span className="block text-lg font-bold leading-tight text-slate-900">{firstName}</span>
                <span className="block text-slate-500">{adminProfile?.role || 'Super Admin'}</span>
              </span>
              <ChevronDown className={`hidden h-5 w-5 text-slate-700 transition lg:block ${open ? 'rotate-180' : ''}`} />
            </button>
          )}
        >
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="font-semibold text-slate-900">{adminProfile?.name || user?.name}</p>
            <p className="text-sm text-slate-500">{adminProfile?.email || user?.email}</p>
          </div>
          <Link to="/admin/settings" className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
            <Settings className="h-4 w-4" /> Settings
          </Link>
          <button onClick={handleLogout} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50">
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </Dropdown>
      </header>

      <main className="px-3 pb-8 pt-2 sm:px-6">
        {status === 'ready' ? (
          <Outlet />
        ) : status === 'error' ? (
          <div className="rounded-2xl bg-white/90 p-8 text-center shadow-sm ring-1 ring-black/5">
            <p className="text-lg font-semibold text-slate-900">Could not load the admin data</p>
            <p className="mt-1 text-slate-600">{loadError}</p>
            <button onClick={reload} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 font-semibold text-white hover:bg-brand-700">
              <RotateCcw className="h-4 w-4" /> Try again
            </button>
          </div>
        ) : (
          <p className="rounded-2xl bg-white/90 p-8 text-center text-slate-600 shadow-sm ring-1 ring-black/5">Loading…</p>
        )}
      </main>
    </div>
  );
}
