import { useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Bike,
  Check,
  CircleCheck,
  Clock,
  Copy,
  Hourglass,
  MapPin,
  Package,
  Phone,
  ShoppingBag,
  SquareCheck,
  StickyNote,
  Store,
  UserRound,
  WalletMinimal,
} from 'lucide-react';
import { ConfirmDialog, ProductThumb } from '../../components/ui';
import { useApiData, useDeliveryRequest } from '../../components/delivery/useDeliveryApi';
import { BackButton, LoadError, Loading, Sheet, StatusChip, TopBar, formatStamp, fullAddress, historyAt, mapsLink, riderStatus } from '../../components/delivery/kit';
import { formatCurrency, phoneFmt } from '../../lib/format';

// The rider moves the order: Preparing -> Picked Up -> Out for Delivery -> Delivered.
const STEPS = [
  { status: 'Picked Up', from: 'Preparing', label: 'Picked Up', icon: SquareCheck },
  { status: 'Out for Delivery', from: 'Picked Up', label: 'Out for Delivery', icon: Bike },
  { status: 'Delivered', from: 'Out for Delivery', label: 'Delivered', icon: CircleCheck },
];
const FLOW = ['Placed', 'Accepted', 'Preparing', 'Picked Up', 'Out for Delivery', 'Delivered'];

const TIMELINE = [
  { label: 'Order Placed', status: 'Placed' },
  { label: 'Assigned to You', status: 'Accepted' },
  { label: 'Picked Up from Store', status: 'Picked Up' },
  { label: 'Out for Delivery', status: 'Out for Delivery' },
  { label: 'Delivered', status: 'Delivered' },
];

export default function DeliveryOrderDetails() {
  const { id } = useParams();
  const request = useDeliveryRequest();
  const details = useApiData(`/api/delivery/orders/${encodeURIComponent(id)}`, { pollMs: 20000 });
  const [confirmDeliver, setConfirmDeliver] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(null); // status being saved
  const [saveError, setSaveError] = useState('');
  const order = details.data?.order;

  const header = (
    <TopBar left={<BackButton />}>
      <h1 className="relative z-10 mt-3 text-2xl font-bold">Order Details</h1>
    </TopBar>
  );

  if (!order) {
    return (
      <>
        {header}
        <Sheet>
          {details.loading ? (
            <Loading text="Loading order…" />
          ) : details.error?.status === 404 ? (
            <div className="rounded-2xl bg-white px-6 py-10 text-center ring-1 ring-slate-200">
              <p className="font-semibold text-slate-800">Order not found</p>
              <p className="mt-1 text-sm text-slate-500">This order is not assigned to you.</p>
            </div>
          ) : (
            <LoadError error={details.error} onRetry={details.reload} />
          )}
        </Sheet>
      </>
    );
  }

  const { items, pickup, vendors = [] } = details.data;
  const asked = order.cancelRequest?.status === 'pending';
  const ownItems = items.some((i) => !i.vendor);

  const setStatus = async (next) => {
    setSaving(next);
    setSaveError('');
    try {
      await request(`/api/delivery/orders/${encodeURIComponent(order.id)}/status`, { method: 'PATCH', body: { status: next } });
    } catch (err) {
      setSaveError(err.message); // e.g. 409 when the admin changed the order meanwhile
    } finally {
      await details.reload();
      setSaving(null);
    }
  };

  const status = riderStatus(order.status);
  const flowIdx = FLOW.indexOf(order.status);
  const stopped = flowIdx === -1; // Cancelled / Rejected
  const itemCount = order.items.reduce((s, i) => s + i.qty, 0);
  const statusIcon = { Assigned: Package, 'Picked Up': SquareCheck, 'Out for Delivery': Bike, Delivered: CircleCheck }[status];

  const advance = (step) => {
    if (step.status === 'Delivered') setConfirmDeliver(true);
    else setStatus(step.status);
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(order.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard not allowed */
    }
  };

  return (
    <>
      {header}
      <Sheet className="grid items-start gap-3 lg:grid-cols-2 lg:gap-5">
        <div className="min-w-0 space-y-3">
          {asked && (
            <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 ring-1 ring-rose-200" role="alert">
              The customer asked to cancel this order{order.cancelRequest.reason ? ` (“${order.cancelRequest.reason}”)` : ''}. Wait for the store to decide before you pick it up.
            </p>
          )}
          {/* Order ID + status */}
          <section className="flex items-center gap-3 rounded-2xl bg-brand-50 p-3 ring-1 ring-brand-100">
            <span className="rounded-xl bg-accent-400/20 p-2.5">
              <ShoppingBag className="h-7 w-7 text-accent-600" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-600">Order ID</p>
              <p className="flex items-center gap-1.5 text-lg font-bold text-brand-900">
                {order.id}
                <button aria-label="Copy order ID" onClick={copyId} className="text-slate-700">
                  {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                </button>
              </p>
            </div>
            <div className="border-l border-slate-300 pl-3">
              <p className="mb-1 text-xs text-slate-600">Order Status</p>
              <StatusChip status={status} icon={statusIcon} className="text-sm" />
            </div>
          </section>

          {/* Customer */}
          <section className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="rounded-xl bg-brand-50 p-2">
                  <UserRound className="h-5 w-5 text-brand-900" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-brand-900">Customer Name</p>
                  <p className="font-bold leading-tight text-slate-900">{order.customerName}</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="rounded-xl bg-brand-50 p-2">
                  <Phone className="h-5 w-5 text-brand-900" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-brand-900">Mobile Number</p>
                  <p className="whitespace-nowrap font-bold text-slate-900">{phoneFmt(order.phone)}</p>
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-start gap-2.5 border-t border-slate-100 pt-3">
              <span className="rounded-xl bg-brand-50 p-2">
                <MapPin className="h-5 w-5 text-brand-900" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-brand-900">Delivery Address</p>
                <p className="text-sm text-slate-800">{fullAddress(order.address)}</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <a
                href={`tel:${order.phone}`}
                className="flex items-center justify-center gap-2 rounded-xl border border-green-600 bg-green-50 py-2.5 text-sm font-semibold text-green-700"
              >
                <Phone className="h-4 w-4" /> Call
              </a>
              <a
                href={mapsLink(order.address)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl border border-accent-500 bg-white py-2.5 text-sm font-semibold text-accent-600"
              >
                <MapPin className="h-4 w-4 text-rose-500" /> Open in Maps
              </a>
            </div>
            {order.notes && (
              <p className="mt-3 flex gap-2 rounded-xl bg-amber-50 p-2.5 text-sm text-amber-900">
                <StickyNote className="mt-0.5 h-4 w-4 shrink-0" /> {order.notes}
              </p>
            )}
          </section>

          {/* Items */}
          <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
            <h2 className="flex items-center gap-2 border-b border-slate-100 px-3 py-3 font-bold text-brand-900">
              <span className="rounded-lg bg-accent-400/15 p-1.5">
                <Package className="h-5 w-5 text-accent-600" />
              </span>
              Ordered Products ({itemCount} {itemCount === 1 ? 'Item' : 'Items'})
            </h2>
            <ul className="divide-y divide-slate-100 px-3">
              {items.map((i) => {
                const category = i.category;
                return (
                  <li key={`${i.productId}|${i.size || ""}`} className="flex items-center gap-3 py-2.5">
                    <ProductThumb product={i.image ? { image: i.image, name: i.name } : null} emoji={category?.emoji} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900">{i.name}</p>
                      <p className="text-xs text-slate-500">{[i.vendor?.shopName || category?.name || 'Item', i.comboName].filter(Boolean).join(' · ')}</p>
                    </div>
                    <p className="whitespace-nowrap text-sm text-slate-600">
                      Qty: <span className="font-bold text-slate-900">{i.qty}</span>
                    </p>
                    <p className="w-14 text-right font-bold text-slate-900">{formatCurrency(i.qty * i.price)}</p>
                  </li>
                );
              })}
              {order.deliveryCharge > 0 && (
                <li className="flex justify-between py-2 text-sm text-slate-600">
                  <span>Delivery charge</span>
                  <span className="font-semibold text-slate-900">{formatCurrency(order.deliveryCharge)}</span>
                </li>
              )}
              {order.discount > 0 && (
                <li className="flex justify-between py-2 text-sm text-green-700">
                  <span>Coupon ({order.couponCode})</span>
                  <span className="font-semibold">−{formatCurrency(order.discount)}</span>
                </li>
              )}
              {order.surcharges?.map((s) => (
                <li key={s.name} className="flex justify-between py-2 text-sm text-slate-600">
                  <span>{s.name}</span>
                  <span className="font-semibold text-slate-900">{formatCurrency(s.amount)}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* COD */}
          <section className="flex items-center gap-3 rounded-2xl bg-accent-400/20 px-4 py-3.5">
            <WalletMinimal className="h-7 w-7 text-brand-600" />
            {order.paymentMethod === 'Online' ? (
              <>
                <p className="flex-1 font-bold text-brand-900">Paid online. Do not collect cash</p>
                <p className="text-2xl font-extrabold text-green-700">{formatCurrency(0)}</p>
              </>
            ) : (
              <>
                <p className="flex-1 font-bold text-brand-900">{order.status === 'Delivered' ? 'COD Amount Collected' : 'COD Amount to Collect'}</p>
                <p className="text-2xl font-extrabold text-accent-600">{formatCurrency(order.total)}</p>
              </>
            )}
          </section>
          {order.riderPayout > 0 && (
            <p className="flex justify-between rounded-2xl bg-green-50 px-4 py-3 font-bold text-green-800">
              <span>Your earning for this delivery</span> <span>{formatCurrency(order.riderPayout)}</span>
            </p>
          )}
        </div>

        <div className="min-w-0 space-y-3">
          {/* Pickup */}
          <section className="flex flex-wrap items-center gap-3 rounded-2xl bg-violet-50 p-3 ring-1 ring-violet-100">
            <span className="rounded-xl bg-white p-2">
              <Store className="h-6 w-6 text-violet-700" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-slate-900">Pickup Details</p>
              <p className="text-sm text-slate-700">{pickup.storeName} – Main Store{!ownItems && vendors.length > 0 && ' (items from the shop below)'}</p>
            </div>
            <a
              href={`tel:${pickup.phone}`}
              className="flex basis-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-violet-500 bg-white px-3 py-2 text-sm font-semibold text-violet-700 sm:basis-auto"
            >
              <Phone className="h-4 w-4" /> {phoneFmt(pickup.phone)}
            </a>
          </section>

          {/* Shops whose items are in this order */}
          {vendors.map((v) => (
            <section key={v.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-100">
              <span className="rounded-xl bg-white p-2">
                <Store className="h-6 w-6 text-amber-700" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-900">{v.shopName}</p>
                <p className="text-sm text-slate-700">
                  {items.filter((i) => i.vendor?.id === v.id).map((i) => `${i.qty} × ${i.name}`).join(', ')}
                  {v.area && ` · ${v.area}`}
                </p>
              </div>
              {v.phone && (
                <a
                  href={`tel:${v.phone}`}
                  className="flex basis-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-500 bg-white px-3 py-2 text-sm font-semibold text-amber-800 sm:basis-auto"
                >
                  <Phone className="h-4 w-4" /> {phoneFmt(v.phone)}
                </a>
              )}
            </section>
          ))}

          {/* Status buttons */}
          {stopped ? (
            <p className="rounded-2xl bg-slate-100 px-4 py-3 text-center text-sm font-medium text-slate-600">
              This order was {order.status.toLowerCase()} by the store. No delivery needed.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {STEPS.map((step) => {
                  const done = flowIdx >= FLOW.indexOf(step.status);
                  const next = order.status === step.from;
                  const Icon = step.icon;
                  return (
                    <button
                      key={step.status}
                      disabled={!next || saving !== null}
                      onClick={() => advance(step)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2.5 text-sm font-bold transition ${
                        done
                          ? 'border-2 border-green-600 bg-green-50 text-green-700'
                          : next
                            ? 'bg-linear-to-b from-accent-500 to-accent-600 text-white shadow-lg shadow-accent-600/30 active:scale-[0.98]'
                            : 'border-2 border-slate-300 bg-slate-100 text-slate-500'
                      } ${saving === step.status ? 'animate-pulse' : ''}`}
                    >
                      <Icon className="h-6 w-6" />
                      <span className="leading-tight">{saving === step.status ? 'Saving…' : step.label}</span>
                    </button>
                  );
                })}
              </div>
              {saveError && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{saveError}</p>}
              {order.status === 'Accepted' && (
                <p className="text-center text-sm text-slate-500">The store is about to prepare this order. Pick it up once it is ready.</p>
              )}
            </>
          )}

          {/* Timeline */}
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
            <h2 className="flex items-center gap-2 bg-brand-50 px-3 py-3 font-bold text-brand-900">
              <Clock className="h-6 w-6" /> Order Status History
            </h2>
            <ol className="px-3 py-1">
              {TIMELINE.map((t, i) => {
                const at = historyAt(order, t.status);
                const done = Boolean(at) || (!stopped && flowIdx >= FLOW.indexOf(t.status));
                const current = !done && !stopped && TIMELINE.slice(0, i).every((p) => historyAt(order, p.status) || flowIdx >= FLOW.indexOf(p.status));
                const last = i === TIMELINE.length - 1;
                return (
                  <li key={t.status} className="relative flex items-center gap-3 py-2.5">
                    {!last && <span className={`absolute left-[11px] top-1/2 h-full w-0.5 ${done ? 'bg-blue-500' : 'bg-slate-300'}`} />}
                    <span
                      className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        done ? 'bg-blue-500 text-white' : current ? 'border-[3px] border-accent-500 bg-white' : 'border-[3px] border-slate-400 bg-white'
                      }`}
                    >
                      {done && <Check className="h-4 w-4" strokeWidth={3} />}
                    </span>
                    <div className="min-w-0 flex-1 border-b border-slate-100 pb-1">
                      <p className="font-semibold text-slate-900">{t.label}</p>
                      <p className="text-xs text-slate-500">{at ? formatStamp(at) : done ? 'Done' : 'Pending'}</p>
                    </div>
                    {done ? (
                      <span className="flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">
                        <Check className="h-3.5 w-3.5" /> Completed
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 rounded-full bg-accent-400/15 px-2.5 py-1 text-xs font-semibold text-accent-600">
                        <Hourglass className="h-3.5 w-3.5" /> Pending
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmDeliver}
        onClose={() => setConfirmDeliver(false)}
        title="Mark as delivered?"
        message={
          order.paymentMethod === 'Online'
            ? `Confirm you have handed over the order to ${order.customerName}. It is paid online: collect no cash.`
            : `Confirm you have collected ${formatCurrency(order.total)} in cash from ${order.customerName} and handed over the order.`
        }
        confirmLabel="Yes, delivered"
        danger={false}
        onConfirm={() => setStatus('Delivered')}
      />
    </>
  );
}
