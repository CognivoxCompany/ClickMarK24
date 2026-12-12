import { useMemo, useState } from 'react';
import { CalendarDays, ChevronDown, CircleCheck, Eye, FilePlus2, Filter, MapPin, MessageSquareText, Phone, Store, Trash2 } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { Button, ConfirmDialog, EmptyState, Field, Modal, Textarea } from '../../components/ui';
import { Avatar, BigStat, Pagination, SearchBox, SelectBox, tableCard, theadRow } from '../../components/admin/kit';
import { phoneFmt } from '../../lib/format';
import { ENQUIRY_STATUSES } from '../../lib/constants';

// Design: Admin_Ui/ClickMark24 Franchise Enquiries Dashboard.png

const PAGE_SIZE = 8;
const DAY = 24 * 60 * 60 * 1000;

const STATUS_TONE = {
  New: { pill: 'bg-blue-50 text-blue-700', dot: 'bg-blue-600' },
  Contacted: { pill: 'bg-green-50 text-green-700', dot: 'bg-green-600' },
  Closed: { pill: 'bg-violet-50 text-violet-700', dot: 'bg-violet-600' },
};

const PERIODS = {
  all: { label: 'All Time', days: Infinity },
  today: { label: 'Today', days: 1 },
  week: { label: 'Last 7 Days', days: 7 },
  month: { label: 'Last 30 Days', days: 30 },
};

const dateTime = (iso) =>
  new Date(iso)
    .toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
    .replace(' at', ',')
    .replace(/am|pm/, (m) => m.toUpperCase());

const place = (e) => [e.city, e.state].filter(Boolean).join(', ');

function StatusSelect({ value, onChange, className = '' }) {
  const tone = STATUS_TONE[value] || STATUS_TONE.New;
  return (
    <label className={`relative inline-block ${className}`}>
      <span className={`pointer-events-none absolute left-3.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full ${tone.dot}`} />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-40 appearance-none rounded-xl py-1.5 pl-9 pr-9 font-semibold focus:outline-none focus:ring-2 focus:ring-accent-500 ${tone.pill}`}
        aria-label="Enquiry status"
      >
        {ENQUIRY_STATUSES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-800" />
    </label>
  );
}

function EnquiryModal({ enquiry, onClose, onSave, onDelete }) {
  const [status, setStatus] = useState(enquiry.status);
  const [notes, setNotes] = useState(enquiry.notes || '');
  return (
    <Modal
      open
      onClose={onClose}
      title="Franchise enquiry"
      footer={
        <>
          <Button variant="secondary" className="mr-auto text-rose-600" onClick={onDelete}>
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onSave({ id: enquiry.id, status, notes: notes.trim() })}>Save</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Avatar name={enquiry.name} seed={enquiry.id} className="h-12 w-12" />
          <div>
            <p className="text-lg font-bold text-slate-900">{enquiry.name}</p>
            <p className="text-sm text-slate-600">Enquiry on {dateTime(enquiry.createdAt)}</p>
          </div>
        </div>
        <div className="grid gap-2 text-slate-800 sm:grid-cols-2">
          <a href={`tel:${enquiry.phone}`} className="flex items-center gap-2 hover:text-brand-600">
            <Phone className="h-4 w-4 text-[#c2410c]" /> {phoneFmt(enquiry.phone)}
          </a>
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#c2410c]" /> {place(enquiry)}
          </p>
        </div>
        <div>
          <p className="mb-1 flex items-center gap-2 text-sm font-medium text-slate-700">
            <MessageSquareText className="h-4 w-4" /> Message
          </p>
          <p className="rounded-xl bg-slate-50 p-3 text-slate-800">{enquiry.message || 'No message.'}</p>
        </div>
        <Field label="Status">
          <StatusSelect value={status} onChange={setStatus} />
        </Field>
        <Field label="Admin notes (only visible here)">
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Called on Monday, will visit the shop next week." />
        </Field>
      </div>
    </Modal>
  );
}

export default function Enquiries() {
  const { enquiries, saveEnquiry, deleteEnquiry } = useData();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [city, setCity] = useState('all');
  const [period, setPeriod] = useState('all');
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [now] = useState(() => Date.now());

  const count = (s) => enquiries.filter((e) => e.status === s).length;
  const thisWeek = enquiries.filter((e) => now - new Date(e.createdAt) < 7 * DAY);
  const cities = [...new Set(enquiries.map(place).filter(Boolean))].sort();

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return enquiries
      .filter((e) => !q || e.name.toLowerCase().includes(q) || place(e).toLowerCase().includes(q) || (digits && e.phone.includes(digits)))
      .filter((e) => status === 'all' || e.status === status)
      .filter((e) => city === 'all' || place(e) === city)
      .filter((e) => (now - new Date(e.createdAt)) / DAY <= PERIODS[period].days)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [enquiries, query, status, city, period, now]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const resetPage = (fn) => (v) => {
    fn(v);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <BigStat label="Total Enquiries" value={enquiries.length} trend={thisWeek.length} icon={Store} tone="bg-[#fbe3d3] text-[#d9662a]" bg="from-[#fdf0e6] to-white" />
        <BigStat label="New Enquiries" value={count('New')} trend={thisWeek.filter((e) => e.status === 'New').length} icon={FilePlus2} tone="bg-green-100 text-green-600" bg="from-green-50 to-white" />
        <BigStat label="Contacted" value={count('Contacted')} icon={Phone} tone="bg-blue-100 text-blue-600" bg="from-blue-50 to-white" />
        <BigStat label="Closed" value={count('Closed')} icon={CircleCheck} tone="bg-violet-100 text-violet-600" bg="from-violet-50 to-white" />
      </div>

      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="md:col-span-3 xl:col-span-1">
          <SearchBox value={query} onChange={resetPage(setQuery)} placeholder="Search by name, mobile number or city..." />
        </div>
        <SelectBox icon={Filter} value={status} onChange={resetPage(setStatus)} label="Filter by status">
          <option value="all">All Status</option>
          {ENQUIRY_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectBox>
        <SelectBox icon={MapPin} value={city} onChange={resetPage(setCity)} label="Filter by city">
          <option value="all">All Cities</option>
          {cities.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </SelectBox>
        <SelectBox icon={CalendarDays} value={period} onChange={resetPage(setPeriod)} label="Filter by date">
          {Object.entries(PERIODS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </SelectBox>
      </div>

      <div className={tableCard}>
        {visible.length === 0 ? (
          <EmptyState icon={Store} title="No enquiries found" text="Enquiries from the app's franchise form appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-[16px]">
              <thead>
                <tr className={theadRow}>
                  <th className="rounded-l-xl px-4 py-3 font-semibold">#</th>
                  <th className="px-4 py-3 font-semibold">Applicant Name</th>
                  <th className="px-4 py-3 font-semibold">Mobile Number</th>
                  <th className="px-4 py-3 font-semibold">City / Location</th>
                  <th className="px-4 py-3 font-semibold">Enquiry Date</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="rounded-r-xl px-4 py-3 text-center font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((e, i) => (
                  <tr key={e.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-2.5">{(current - 1) * PAGE_SIZE + i + 1}</td>
                    <td className="px-4 py-2.5">
                      <button onClick={() => setViewing(e)} className="flex items-center gap-3 text-left">
                        <Avatar name={e.name} seed={e.id} />
                        <span>
                          <span className="block whitespace-nowrap font-bold text-slate-900 hover:text-brand-600">{e.name}</span>
                          {e.notes && <span className="block max-w-48 truncate text-sm text-slate-500">📝 {e.notes}</span>}
                        </span>
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-[#c2410c]" /> {phoneFmt(e.phone)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-[#c2410c]" /> {place(e)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="flex items-center gap-2">
                        <CalendarDays className="h-4 w-4 text-[#c2410c]" /> {dateTime(e.createdAt)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusSelect value={e.status} onChange={(s) => saveEnquiry({ id: e.id, status: s })} />
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="flex justify-center gap-2">
                        <button onClick={() => setViewing(e)} className="rounded-xl bg-[#fdf0e1] p-2.5 text-slate-900 ring-1 ring-[#f3d9bf] hover:bg-[#fbe5cc]" aria-label={`View enquiry from ${e.name}`}>
                          <Eye className="h-5 w-5" />
                        </button>
                        <a href={`tel:${e.phone}`} className="rounded-xl bg-[#fdf0e1] p-2.5 text-[#e0552c] ring-1 ring-[#f3d9bf] hover:bg-[#fbe5cc]" aria-label={`Call ${e.name}`}>
                          <Phone className="h-5 w-5" />
                        </a>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination page={current} pages={pages} total={rows.length} pageSize={PAGE_SIZE} noun="enquiries" onPage={setPage} />

      {viewing && (
        <EnquiryModal
          enquiry={viewing}
          onClose={() => setViewing(null)}
          onSave={(e) => {
            saveEnquiry(e);
            setViewing(null);
          }}
          onDelete={() => {
            setToDelete(viewing);
            setViewing(null);
          }}
        />
      )}
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete enquiry"
        message={`Delete the enquiry from ${toDelete?.name}? This cannot be undone.`}
        onConfirm={() => deleteEnquiry(toDelete.id)}
      />
    </div>
  );
}
