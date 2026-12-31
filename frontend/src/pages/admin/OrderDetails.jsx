import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Ban,
  CalendarDays,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  Clock,
  ExternalLink,
  History,
  Layers,
  Mail,
  MapPin,
  NotebookPen,
  PackageCheck,
  Phone,
  Printer,
  ShoppingBag,
  ShoppingCart,
  Truck,
  User,
  Wallet,
  XCircle,
  Zap,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { Button, EmptyState, Field, Modal, Textarea } from '../../components/ui';
import { NEXT_STATUS, PAYMENT_STATUS_STYLES, STATUS_STYLES, needsRefund, paymentMethodLabel, paymentStatusLabel, paymentStatusOf, statusLabel } from '../../lib/constants';
import { formatCurrency } from '../../lib/format';
import { printOrder } from '../../lib/printOrder';
import { CancelRequestActions, RefundAction } from '../../components/admin/CancelRequest';
import { ResponsiveTable } from '../../components/admin/kit';

// Design: Admin_Ui/ClickMark24 Order Details Dashboard.png

const FLOW = ['Placed', 'Accepted', 'Preparing', 'Picked Up', 'Out for Delivery', 'Delivered'];

const STATUS_ICON = {
  Placed: CheckCircle2,
  Accepted: CheckCircle2,
  Preparing: ChefHat,
  'Picked Up': PackageCheck,
  'Out for Delivery': Truck,
  Delivered: CheckCircle2,
  Rejected: XCircle,
  Cancelled: Ban,
};

const REMARK = {
  Placed: 'Order placed successfully.',
  Accepted: 'Order accepted.',
  Preparing: 'Order is being prepared.',
  'Picked Up': 'Picked up from the store.',
  'Out for Delivery': 'On the way to the customer.',
  Delivered: 'Delivered and cash collected.',
  Rejected: 'Order rejected.',
  Cancelled: 'Order cancelled.',
};

const fullDate = (iso) =>
  new Date(iso)
    .toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
    .replace(' at', ',')
    .replace(/am|pm/, (m) => m.toUpperCase());

const card = 'min-w-0 rounded-2xl bg-white/90 p-5 shadow-sm ring-1 ring-black/5';

function CardTitle({ icon: Icon, children, iconClass = 'text-[#c2410c]' }) {
  return (
    <h2 className="mb-4 flex items-center gap-3 text-xl font-bold text-slate-900">
      <Icon className={`h-7 w-7 ${iconClass}`} strokeWidth={1.8} /> {children}
    </h2>
  );
}

function StatusPill({ status, size = 'sm', raw = false }) {
  const Icon = STATUS_ICON[status] || Clock;
  const big = size === 'lg';
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg font-semibold ${STATUS_STYLES[status]} ${big ? 'px-4 py-2 text-xl' : 'px-3 py-1 text-[15px]'}`}>
      <Icon className={big ? 'h-6 w-6' : 'h-4 w-4'} /> {raw ? status : statusLabel(status)}
    </span>
  );
}

function SelectRow({ icon, value, onChange, children, disabled, badge }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">{icon}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="w-full appearance-none rounded-xl bg-white py-3 pl-12 pr-28 text-[16px] font-medium text-slate-900 shadow-sm ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-accent-500 disabled:bg-slate-50 disabled:text-slate-500"
      >
        {children}
      </select>
      {badge && <span className="pointer-events-none absolute right-11 top-1/2 -translate-y-1/2 rounded-md bg-green-100 px-2 py-0.5 text-sm text-green-700">{badge}</span>}
      <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" />
    </div>
  );
}

export default function OrderDetails() {
  const { id } = useParams();
  const { orders, customers, products, categories, deliveryStaff, settings, updateOrderStatus, assignDelivery } = useData();
  const [closeAs, setCloseAs] = useState(null); // 'Rejected' | 'Cancelled'
  const [reason, setReason] = useState('');

  const order = orders.find((o) => o.id === id);
  if (!order) {
    return (
      <div className={card}>
        <EmptyState icon={ShoppingBag} title="Order not found" text={`No order with ID #${id}.`} />
        <p className="text-center">
          <Link to="/admin/orders" className="font-medium text-brand-600 hover:underline">
            Back to orders
          </Link>
        </p>
      </div>
    );
  }

  const customer = customers.find((c) => c.id === order.customerId);
  const person = deliveryStaff.find((d) => d.id === order.deliveryPersonId);
  const next = NEXT_STATUS[order.status];
  const closed = next.length === 0;
  const isDefaultAddress = customer?.addresses?.[0]?.line === order.address.line;
  const initials = order.customerName
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const itemCount = order.items.reduce((s, i) => s + i.qty, 0);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${order.address.line}, ${order.address.city} ${order.address.pincode}`)}`;

  const thumb = (productId) => {
    const p = products.find((x) => x.id === productId);
    const c = categories.find((x) => x.id === p?.categoryId);
    if (p?.image) return <img src={p.image} alt="" className="h-12 w-14 rounded-lg object-cover" />;
    if (c?.image) return <img src={c.image} alt="" className="h-12 w-14 rounded-lg object-cover" />;
    return <span className="flex h-12 w-14 items-center justify-center rounded-lg bg-[#fbe3d3] text-2xl">{c?.emoji || '🛍️'}</span>;
  };

  const changeStatus = (status) => {
    if (status === order.status) return;
    if (status === 'Rejected' || status === 'Cancelled') {
      setReason('');
      setCloseAs(status);
    } else {
      updateOrderStatus(order.id, status);
    }
  };

  // Timeline: the normal flow, or the steps taken then the closing step.
  const reached = (s) => order.history.find((h) => h.status === s);
  const timeline = order.status === 'Rejected' || order.status === 'Cancelled' ? order.history.map((h) => h.status) : FLOW;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={() => printOrder(order, settings, 'slip')}>
          <Printer className="h-4 w-4" /> Packing slip
        </Button>
        <Button variant="secondary" onClick={() => printOrder(order, settings)}>
          <Printer className="h-4 w-4" /> Print bill
        </Button>
      </div>
      {order.cancelRequest?.status === 'pending' && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <div>
            <p className="font-bold text-slate-900">The customer wants to cancel this order</p>
            <p className="text-slate-700">{order.cancelRequest.reason || 'No reason given'}</p>
          </div>
          <CancelRequestActions order={order} />
        </div>
      )}
      {/* Summary strip */}
      <div className="grid gap-4 rounded-2xl bg-white/90 p-5 shadow-sm ring-1 ring-black/5 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-slate-200">
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#fbe3d3] text-[#c2410c]">
            <ShoppingBag className="h-8 w-8" strokeWidth={1.6} />
          </span>
          <div>
            <p className="text-slate-700">Order ID</p>
            <p className="text-2xl font-bold text-slate-900 sm:text-3xl">#{order.id}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 lg:pl-8">
          <CalendarDays className="h-8 w-8 text-[#c2410c]" strokeWidth={1.6} />
          <div>
            <p className="text-slate-700">Order Date</p>
            <p className="text-lg text-slate-900">{fullDate(order.createdAt)}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 lg:pl-8">
          <Wallet className="h-8 w-8 text-[#c2410c]" strokeWidth={1.6} />
          <div>
            <p className="text-slate-700">Payment</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="inline-block rounded-lg bg-[#fde8c8] px-3 py-0.5 text-lg font-bold text-[#7a2e14]">{paymentMethodLabel(order)}</span>
              <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold ring-1 ${PAYMENT_STATUS_STYLES[paymentStatusOf(order)]}`}>
                {paymentStatusLabel(order)}
              </span>
            </div>
          </div>
        </div>
        <div className="lg:pl-8">
          <p className="mb-1 text-slate-700">Current Status</p>
          <StatusPill status={order.status} size="lg" />
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-12">
        {/* Left two columns */}
        <div className="grid min-w-0 gap-5 md:grid-cols-2 xl:col-span-8">
          <div className="min-w-0 space-y-5">
            <section className={card}>
              <CardTitle icon={User} iconClass="text-slate-800">
                Customer Information
              </CardTitle>
              <div className="flex items-start gap-4">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#fbe3d3] text-xl font-bold text-slate-900">{initials}</span>
                <div className="min-w-0 flex-1 space-y-1">
                  {customer ? (
                    <Link to={`/admin/customers/${customer.id}`} className="text-lg font-bold text-slate-900 hover:text-brand-600">
                      {order.customerName}
                    </Link>
                  ) : (
                    <p className="text-lg font-bold text-slate-900">{order.customerName}</p>
                  )}
                  <p className="flex items-center gap-2 text-slate-800">
                    <Phone className="h-4 w-4 text-slate-500" /> +91 {order.phone.slice(0, 5)} {order.phone.slice(5)}
                  </p>
                  {customer?.email && (
                    <p className="flex items-center gap-2 truncate text-slate-800">
                      <Mail className="h-4 w-4 shrink-0 text-slate-500" /> {customer.email}
                    </p>
                  )}
                </div>
                <a href={`tel:${order.phone}`} className="shrink-0 rounded-xl bg-[#fde8c8] p-3 text-[#c2410c] hover:bg-[#fbdcae]" aria-label="Call customer">
                  <Phone className="h-5 w-5" />
                </a>
              </div>
            </section>

            <section className={card}>
              <CardTitle icon={MapPin}>Delivery Address</CardTitle>
              <div className="flex items-center justify-between">
                <p className="text-lg font-bold text-slate-900">{order.address.label}</p>
                {isDefaultAddress && <span className="rounded-md bg-green-100 px-2 py-0.5 text-sm text-green-700">Default</span>}
              </div>
              <p className="mt-1 text-slate-800">
                {order.address.line},
                <br />
                {order.address.city} – {order.address.pincode}
              </p>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 flex items-center gap-3 rounded-xl bg-[#fdf0e1] px-4 py-3 font-semibold text-[#7a2e14] hover:bg-[#fbe5cc]"
              >
                <MapPin className="h-5 w-5 text-[#c2410c]" /> <span className="flex-1">Open in Maps</span> <ExternalLink className="h-5 w-5 text-[#c2410c]" />
              </a>
            </section>

            <section className={card}>
              <CardTitle icon={NotebookPen}>Order Notes</CardTitle>
              <p className={`rounded-xl px-4 py-3 ${order.notes ? 'bg-slate-100 text-slate-900' : 'bg-slate-50 text-slate-500'}`}>{order.notes || 'No notes from the customer.'}</p>
            </section>
          </div>

          <div className="min-w-0 space-y-5">
            <section className={card}>
              <CardTitle icon={ShoppingCart}>Ordered Items ({itemCount})</CardTitle>
              <table className="w-full text-[15px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-900">
                    <th className="rounded-l-lg px-3 py-2 text-left font-semibold">Item</th>
                    <th className="px-2 py-2 text-center font-semibold">Qty</th>
                    <th className="px-2 py-2 text-right font-semibold">Price</th>
                    <th className="rounded-r-lg px-3 py-2 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {order.items.map((i) => (
                    <tr key={`${i.productId}|${i.size || ""}`}>
                      <td className="px-1 py-2">
                        <span className="flex items-center gap-3 font-semibold text-slate-900">
                          {thumb(i.productId)} {i.name}
                          {i.comboName && <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800">{i.comboName}</span>}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-center">{i.qty}</td>
                      <td className="px-2 py-2 text-right">{formatCurrency(i.price)}</td>
                      <td className="px-3 py-2 text-right font-medium">{formatCurrency(i.price * i.qty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className={card}>
              <CardTitle icon={Layers}>Price Breakdown</CardTitle>
              <dl className="space-y-3 border-t border-slate-200 pt-4 text-lg">
                <div className="flex justify-between text-slate-800">
                  <dt>Items Total</dt>
                  <dd>{formatCurrency(order.subtotal)}</dd>
                </div>
                <div className="flex justify-between text-slate-800">
                  <dt>Delivery Charge</dt>
                  <dd>{order.deliveryCharge ? formatCurrency(order.deliveryCharge) : 'Free'}</dd>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-green-700">
                    <dt>Coupon ({order.couponCode})</dt>
                    <dd>−{formatCurrency(order.discount)}</dd>
                  </div>
                )}
                {order.surcharges?.map((s) => (
                  <div key={s.name} className="flex justify-between text-slate-800">
                    <dt>{s.name}</dt>
                    <dd>{formatCurrency(s.amount)}</dd>
                  </div>
                ))}
                <div className="flex justify-between rounded-xl bg-[#fdf0e1] px-4 py-3 text-xl font-bold text-[#3a1605]">
                  <dt>Total Amount</dt>
                  <dd>{formatCurrency(order.total)}</dd>
                </div>
              </dl>
              <dl className="mt-4 space-y-1.5 border-t border-slate-200 pt-3 text-sm text-slate-700">
                <div className="flex justify-between gap-3">
                  <dt>Payment</dt>
                  <dd className="font-semibold text-slate-900">
                    {paymentMethodLabel(order) === 'Online' ? 'Paid online (Razorpay)' : 'Cash on Delivery'} · {paymentStatusLabel(order)}
                  </dd>
                </div>
                {order.distanceKm != null && (
                  <div className="flex justify-between gap-3">
                    <dt>Distance from shop</dt>
                    <dd className="font-semibold text-slate-900">{order.distanceKm} km</dd>
                  </div>
                )}
                {order.riderPayout > 0 && (
                  <div className="flex justify-between gap-3">
                    <dt>Rider payout</dt>
                    <dd className="font-semibold text-slate-900">{formatCurrency(order.riderPayout)}</dd>
                  </div>
                )}
                {order.razorpayPaymentId && (
                  <div className="flex justify-between gap-3">
                    <dt>Razorpay payment</dt>
                    <dd className="break-all font-mono text-xs text-slate-900">{order.razorpayPaymentId}</dd>
                  </div>
                )}
                {order.razorpayOrderId && (
                  <div className="flex justify-between gap-3">
                    <dt>Razorpay order</dt>
                    <dd className="break-all font-mono text-xs text-slate-900">{order.razorpayOrderId}</dd>
                  </div>
                )}
              </dl>
              {needsRefund(order) && (
                <div className="mt-3 space-y-2 rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 ring-1 ring-rose-200">
                  <p>This order was paid online and is {order.status.toLowerCase()}. Refund it from the Razorpay dashboard.</p>
                  <RefundAction order={order} />
                </div>
              )}
            </section>
          </div>

          {/* Order history spans both columns */}
          <section className={`${card} md:col-span-2`}>
            <CardTitle icon={History}>Order History</CardTitle>
            <ResponsiveTable className="min-w-full text-[15px]">
                <thead>
                  <tr className="bg-slate-100 text-left text-slate-900">
                    <th className="rounded-l-lg px-3 py-2 font-semibold">#</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 font-semibold">Updated By</th>
                    <th className="px-3 py-2 font-semibold">Date &amp; Time</th>
                    <th className="rounded-r-lg px-3 py-2 font-semibold">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {order.history.map((h, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2.5">{i + 1}</td>
                      <td className="px-3 py-2.5">
                        <StatusPill status={h.status} raw />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">{h.by === 'Customer' ? 'Customer (App)' : h.by}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{fullDate(h.at)}</td>
                      <td className="px-3 py-2.5">{h.note || REMARK[h.status]}</td>
                    </tr>
                  ))}
                </tbody>
              </ResponsiveTable>
          </section>
        </div>

        {/* Right column */}
        <div className="min-w-0 space-y-5 xl:col-span-4">
          <section className={card}>
            <CardTitle icon={Zap} iconClass="text-accent-500">
              Order Status &amp; Actions
            </CardTitle>
            {order.status === 'Placed' && (
              <div className="mb-5 grid grid-cols-2 gap-3">
                <button
                  onClick={() => updateOrderStatus(order.id, 'Accepted')}
                  className="flex items-center justify-center gap-2 rounded-xl bg-green-700 py-3 text-[17px] font-semibold text-white shadow-sm hover:bg-green-800"
                >
                  <Check className="h-5 w-5" /> Accept Order
                </button>
                <button
                  onClick={() => changeStatus('Rejected')}
                  className="flex items-center justify-center gap-2 rounded-xl bg-white py-3 text-[17px] font-semibold text-rose-600 ring-1 ring-rose-300 hover:bg-rose-50"
                >
                  <XCircle className="h-5 w-5" /> Reject Order
                </button>
              </div>
            )}

            <p className="mb-2 font-semibold text-slate-900">Update Order Status</p>
            <SelectRow
              icon={(() => {
                const I = STATUS_ICON[order.status] || Clock;
                return <I className="h-5 w-5 text-[#c2410c]" />;
              })()}
              value={order.status}
              onChange={changeStatus}
              disabled={closed}
            >
              {[order.status, ...next].map((s) => (
                <option key={s} value={s}>
                  {statusLabel(s)}
                </option>
              ))}
            </SelectRow>
            {closed && <p className="mt-1 text-sm text-slate-500">This order is closed.</p>}

            <p className="mb-2 mt-5 font-semibold text-slate-900">Assign Delivery Person</p>
            <SelectRow
              icon={<span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">{person ? person.name[0] : '?'}</span>}
              value={order.deliveryPersonId || ''}
              onChange={(v) => assignDelivery(order.id, v || null)}
              disabled={['Delivered', 'Rejected', 'Cancelled'].includes(order.status)}
              badge={person ? 'Assigned' : null}
            >
              <option value="">Not assigned</option>
              {deliveryStaff
                .filter((d) => d.active || d.id === order.deliveryPersonId)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
            </SelectRow>
            {person && (
              <a href={`tel:${person.phone}`} className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-brand-600">
                <Phone className="h-3.5 w-3.5" /> {person.phone}
              </a>
            )}
          </section>

          <section className={card}>
            <CardTitle icon={Clock}>Order Timeline</CardTitle>
            <ol className="border-t border-slate-200 pt-3">
              {timeline.map((step, i) => {
                const hit = reached(step);
                const isCurrent = step === order.status;
                const bad = step === 'Rejected' || step === 'Cancelled';
                const last = i === timeline.length - 1;
                const nextHit = !last && reached(timeline[i + 1]);
                return (
                  <li key={step} className={`relative flex items-center gap-4 rounded-xl px-3 py-2.5 ${isCurrent && !bad && step !== 'Delivered' ? 'bg-[#fdf0e1]' : ''}`}>
                    {!last && <span className={`absolute left-[27px] top-9 h-full w-0.5 ${nextHit ? 'bg-green-600' : hit ? 'bg-[#e07b2c]' : 'bg-slate-300'}`} />}
                    <span
                      className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        bad ? 'bg-rose-600 text-white' : isCurrent && step !== 'Delivered' ? 'bg-[#e07b2c] text-white' : hit ? 'bg-green-600 text-white' : 'bg-white ring-2 ring-slate-300'
                      }`}
                    >
                      {bad ? <XCircle className="h-5 w-5" /> : isCurrent && step !== 'Delivered' ? (() => { const I = STATUS_ICON[step]; return <I className="h-4 w-4" />; })() : hit ? <Check className="h-5 w-5" /> : null}
                    </span>
                    <span className={`flex-1 text-[17px] font-semibold ${bad ? 'text-rose-700' : isCurrent && step !== 'Delivered' ? 'text-[#c2410c]' : 'text-slate-900'}`}>{step}</span>
                    <span className="text-right text-sm text-slate-700">{hit ? fullDate(hit.at) : 'Pending'}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </div>

      {closeAs && (
        <Modal
          open
          onClose={() => setCloseAs(null)}
          title={closeAs === 'Rejected' ? 'Reject order' : 'Cancel order'}
          footer={
            <>
              <Button variant="secondary" onClick={() => setCloseAs(null)}>
                Back
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  updateOrderStatus(order.id, closeAs, reason.trim() || undefined);
                  setCloseAs(null);
                }}
              >
                {closeAs === 'Rejected' ? 'Reject order' : 'Cancel order'}
              </Button>
            </>
          }
        >
          <Field label="Reason (shown to customer)" hint="For example: item not available, outside delivery area.">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
          </Field>
        </Modal>
      )}
    </div>
  );
}
