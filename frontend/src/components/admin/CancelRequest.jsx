import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { Button, ConfirmDialog, Field, Modal, Textarea } from '../ui';
import { formatCurrency } from '../../lib/format';
import { needsRefund } from '../../lib/constants';

const DECLINE_REASONS = ['The order is already prepared', 'The order is already packed', 'The rider is on the way to pick it up'];

// Approve / decline buttons for an order the customer asked to cancel.
export function CancelRequestActions({ order }) {
  const { answerCancelRequest } = useData();
  const [ask, setAsk] = useState(null); // 'approve' | 'decline'
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const close = () => setAsk(null);
  const answer = async (approve) => {
    setBusy(true);
    await answerCancelRequest(order.id, approve, note.trim());
    setBusy(false);
    close();
  };
  const paidOnline = order.paymentMethod === 'Online' && order.paymentStatus === 'paid';
  return (
    <>
      <span className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => setAsk('approve')}>
          <Check className="h-4 w-4" /> Approve
        </Button>
        <Button
          disabled={busy}
          variant="secondary"
          onClick={() => {
            setNote('');
            setAsk('decline');
          }}
        >
          <X className="h-4 w-4" /> Decline
        </Button>
      </span>
      <ConfirmDialog
        open={ask === 'approve'}
        title={`Cancel order #${order.id}?`}
        message={`The order will be cancelled and the customer told.${paidOnline ? ` It was paid online, so you will have to refund ${formatCurrency(order.total)} from the Razorpay dashboard.` : ''}`}
        confirmLabel="Cancel order"
        onClose={close}
        onConfirm={() => answer(true)}
      />
      <Modal
        open={ask === 'decline'}
        onClose={close}
        title="Decline the cancel request"
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Back
            </Button>
            <Button disabled={busy || !note.trim()} onClick={() => answer(false)}>
              Decline request
            </Button>
          </>
        }
      >
        <div className="mb-3 flex flex-wrap gap-2">
          {DECLINE_REASONS.map((r) => (
            <button key={r} type="button" onClick={() => setNote(r)} className="rounded-full bg-[#fdf0e6] px-3 py-1.5 text-sm font-medium text-[#7a2e14] hover:bg-[#fbe3d3]">
              {r}
            </button>
          ))}
        </div>
        <Field label="Reason (shown to the customer)">
          <Textarea value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </Modal>
    </>
  );
}

// "Refund pending" with a button to note that the money was sent back in Razorpay.
export function RefundAction({ order }) {
  const { markRefunded } = useData();
  const [asking, setAsking] = useState(false);
  if (!needsRefund(order)) return null;
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setAsking(true)}>
        Mark as refunded
      </Button>
      <ConfirmDialog
        open={asking}
        danger={false}
        title="Have you sent the refund?"
        message={`This does not move any money. First refund ${formatCurrency(order.total)} in the Razorpay dashboard${order.razorpayPaymentId ? ` (payment ${order.razorpayPaymentId})` : ''}, then confirm here. The customer will be told that the refund was sent.`}
        confirmLabel="Yes, refund sent"
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          markRefunded(order.id);
        }}
      />
    </>
  );
}
