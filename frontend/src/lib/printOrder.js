import { paymentMethodLabel, paymentStatusLabel } from './constants';

// Prints an order on an 80 mm receipt printer (or any printer): the customer's bill, or the packing slip without prices.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rs = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const row = (a, b, cls = '') => `<div class="row ${cls}"><span>${esc(a)}</span><span>${esc(b)}</span></div>`;

export const printOrder = (order, settings, kind = 'bill') => {
  const bill = kind === 'bill';
  const items = order.items
    .map((i) => `<tr><td>${esc(i.name)}${i.comboName ? `<br><small>${esc(i.comboName)}</small>` : ''}</td><td class="n">${i.qty}</td>${bill ? `<td class="n">${rs(i.price * i.qty)}</td>` : ''}</tr>`)
    .join('');
  const totals = !bill
    ? ''
    : [
        row('Items', rs(order.subtotal)),
        order.discount ? row(`Coupon ${order.couponCode}`, `-${rs(order.discount)}`) : '',
        row('Delivery', order.deliveryCharge ? rs(order.deliveryCharge) : 'Free'),
        ...(order.surcharges || []).map((s) => row(s.name, rs(s.amount))),
        row('Total', rs(order.total), 'big'),
        row('Payment', `${paymentMethodLabel(order)} · ${paymentStatusLabel(order)}`),
      ].join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(order.id)}</title><style>
@page{margin:4mm}body{font:13px/1.4 system-ui,sans-serif;width:72mm;margin:0 auto;color:#000}h1{font-size:18px;margin:0;text-align:center}p{margin:2px 0}.c{text-align:center}
hr{border:0;border-top:1px dashed #000;margin:6px 0}table{width:100%;border-collapse:collapse}td,th{padding:3px 0;text-align:left;vertical-align:top}.n{text-align:right;white-space:nowrap;padding-left:6px}
.row{display:flex;justify-content:space-between;gap:8px}.big{font-size:17px;font-weight:700;margin:4px 0}</style></head><body>
<h1>${esc(settings.storeName || 'Click Mart 24')}</h1>${bill ? `<p class="c">${esc(settings.address)}</p><p class="c">${settings.phone ? `Phone ${esc(settings.phone)}` : ''}</p>` : '<p class="c"><b>PACKING SLIP</b></p>'}<hr>
${row('Order', `#${order.id}`, 'big')}${row('Date', new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))}
<p><b>${esc(order.customerName)}</b> · ${esc(order.phone)}</p><p>${esc(order.address.line)}${order.address.city ? `, ${esc(order.address.city)}` : ''} ${esc(order.address.pincode)}</p>
${order.notes ? `<p><b>Note:</b> ${esc(order.notes)}</p>` : ''}<hr><table><tr><th>Item</th><th class="n">Qty</th>${bill ? '<th class="n">Amount</th>' : ''}</tr>${items}</table><hr>${totals}${bill ? '<hr><p class="c">Thank you for shopping with us!</p>' : ''}</body></html>`;

  // A hidden frame, so no pop-up can be blocked.
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  frame.srcdoc = html;
  frame.onload = () => {
    frame.contentWindow.onafterprint = () => frame.remove();
    frame.contentWindow.focus();
    frame.contentWindow.print();
  };
  document.body.append(frame);
};
