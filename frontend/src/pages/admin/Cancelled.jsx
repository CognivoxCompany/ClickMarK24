import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, CheckCircle2, CreditCard, Hourglass, Mail, Phone } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { Badge, EmptyState } from '../../components/ui';
import { CancelRequestActions, RefundAction } from '../../components/admin/CancelRequest';
import { Pill } from '../../components/admin/promo';
import { needsRefund } from '../../lib/constants';
import { formatCurrency, formatDateTime } from '../../lib/format';
import { isStopped, stopStep } from '../../lib/sales';

const PAGE = 20;

function OrderRow({ order: o, reason, children }) {
  const { customers, products } = useData();
  const email = customers.find((c) => c.id === o.customerId)?.email;
  return (
    <li className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-[170px_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_190px]">
      <div>
        <Link to={`/admin/orders/${o.id}`} className="text-lg font-bold text-slate-900 hover:underline">
          #{o.id}
        </Link>
        <p className="text-sm text-slate-600">{formatDateTime(reason.at)}</p>
        <p className="mt-1">
          <Badge status={o.status} />
        </p>
      </div>
      <div className="min-w-0 text-sm text-slate-700">
        <p className="text-base font-semibold text-slate-900">{o.customerName}</p>
        {email && (
          <p className="flex items-center gap-1.5 break-all">
            <Mail className="h-4 w-4 shrink-0" /> {email}
          </p>
        )}
        {o.phone && (
          <a href={`tel:+91${o.phone}`} className="flex items-center gap-1.5 hover:underline">
            <Phone className="h-4 w-4 shrink-0" /> {o.phone}
          </a>
        )}
      </div>
      <ul className="space-y-2">
        {o.items.map((i, n) => {
          const image = products.find((p) => p.id === i.productId)?.image;
          return (
            <li key={n} className="flex items-center gap-2.5 text-[15px] text-slate-800">
              {image ? <img src={image} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" /> : <span className="h-9 w-9 shrink-0 rounded-lg bg-slate-100" />}
              <span>
                {i.name} <b className="text-[#c2410c]">×{i.qty}</b>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-rose-700">Reason{reason.by && ` · ${reason.by}`}</p>
        <p className="mt-1 break-words rounded-xl bg-rose-50 px-3 py-2 text-slate-800">{reason.note || 'No reason given'}</p>
      </div>
      <div className="flex flex-col items-start gap-2 xl:items-end">
        <p className="text-xl font-bold text-slate-900">{formatCurrency(o.total)}</p>
        {children}
      </div>
    </li>
  );
}

function Section({ icon: Icon, title, orders, empty, render }) {
  const [shown, setShown] = useState(PAGE);
  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2.5 text-xl font-bold text-slate-900">
        <Icon className="h-6 w-6 text-[#d9662a]" /> {title} <span className="rounded-full bg-[#fbe3d3] px-2.5 py-0.5 text-sm text-[#7a2e14]">{orders.length}</span>
      </h2>
      <div className="overflow-hidden rounded-2xl bg-white/90 shadow-sm ring-1 ring-black/5">
        {orders.length === 0 ? <EmptyState icon={CheckCircle2} {...empty} /> : <ul className="divide-y divide-slate-100">{orders.slice(0, shown).map(render)}</ul>}
        {shown < orders.length && (
          <button type="button" onClick={() => setShown((n) => n + PAGE)} className="w-full border-t border-slate-100 py-3 font-semibold text-slate-700 hover:bg-slate-50">
            Show more ({orders.length - shown} left)
          </button>
        )}
      </div>
    </section>
  );
}

export default function Cancelled() {
  const { orders } = useData();
  const requests = orders.filter((o) => o.cancelRequest?.status === 'pending').sort((a, b) => new Date(a.cancelRequest.at) - new Date(b.cancelRequest.at));
  const stopped = orders.filter(isStopped).sort((a, b) => new Date(stopStep(b).at) - new Date(stopStep(a).at));
  const online = stopped.filter((o) => o.paymentMethod === 'Online');
  // Refunds still to be sent come first.
  online.sort((a, b) => Number(needsRefund(b)) - Number(needsRefund(a)));
  const none = { title: 'No orders here', text: 'Cancelled and rejected orders will show here.' };
  return (
    <div className="space-y-8">
      <Section
        icon={Hourglass}
        title="Cancel requests"
        orders={requests}
        empty={{ title: 'All caught up!', text: 'No customer is waiting for an answer.' }}
        render={(o) => (
          <OrderRow key={o.id} order={o} reason={{ at: o.cancelRequest.at, by: 'Customer', note: o.cancelRequest.reason }}>
            <span className="text-sm font-medium text-slate-600">{o.paymentMethod === 'Online' ? 'Paid online' : 'Cash on delivery'}</span>
            <CancelRequestActions order={o} />
          </OrderRow>
        )}
      />
      <Section
        icon={CreditCard}
        title="Online payments"
        orders={online}
        empty={none}
        render={(o) => (
          <OrderRow key={o.id} order={o} reason={stopStep(o)}>
            {needsRefund(o) ? <Pill tone="amber">Refund to be sent</Pill> : <Pill tone={o.paymentStatus === 'refunded' ? 'green' : 'slate'}>{o.paymentStatus === 'refunded' ? 'Refunded' : 'Not paid'}</Pill>}
            <RefundAction order={o} />
          </OrderRow>
        )}
      />
      <Section
        icon={Banknote}
        title="Cash on delivery"
        orders={stopped.filter((o) => o.paymentMethod !== 'Online')}
        empty={none}
        render={(o) => (
          <OrderRow key={o.id} order={o} reason={stopStep(o)}>
            <span className="text-sm text-slate-600">Nothing to refund</span>
          </OrderRow>
        )}
      />
    </div>
  );
}
