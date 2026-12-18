import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Gift, Receipt } from 'lucide-react';
import { apiClient, extractApiError } from '../config/api.js';
import { updateCredits } from '../store/authSlice.js';
import { useAppDispatch, useAppSelector } from '../store/store.js';
import { addToast } from '../store/uiSlice.js';

interface LedgerEntry {
  _id: string;
  delta: number;
  balanceAfter: number;
  reason: string;
  refId: string;
  note?: string;
  createdAt: string;
}

interface PaymentRecord {
  _id: string;
  planId: string;
  amountInr: number;
  credits: number;
  status: string;
  receiptNumber: string;
  razorpayOrderId: string;
  createdAt: string;
}

export function BillingPage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [promoInput, setPromoInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);

  async function loadBilling() {
    const [ledRes, payRes] = await Promise.all([
      apiClient.get<{ entries: LedgerEntry[] }>('/api/v1/user/ledger'),
      apiClient.get<{ payments: PaymentRecord[] }>('/api/v1/payment/history'),
    ]);
    setLedger(ledRes.data.entries);
    setPayments(payRes.data.payments);
  }

  useEffect(() => {
    loadBilling().catch(() => {});
  }, []);

  async function handleDownloadReceipt(paymentId: string, receiptNumber: string) {
    try {
      const res = await apiClient.get<Blob>(`/api/v1/payment/receipt/${paymentId}`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipt-${receiptNumber}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      dispatch(
        addToast({ title: 'Download failed', description: extractApiError(err), variant: 'error' }),
      );
    }
  }

  async function handleRedeemPromo(e: React.FormEvent) {
    e.preventDefault();
    if (!promoInput.trim()) return;
    setRedeeming(true);
    try {
      const res = await apiClient.post<{ creditsBalance?: number; message: string }>(
        '/api/v1/promo/redeem',
        { code: promoInput.trim().toUpperCase() },
      );
      if (res.data.creditsBalance !== undefined) {
        dispatch(updateCredits(res.data.creditsBalance));
      }
      dispatch(
        addToast({ title: 'Promo Applied', description: res.data.message, variant: 'success' }),
      );
      setPromoInput('');
      await loadBilling();
    } catch (err) {
      dispatch(
        addToast({ title: 'Promo failed', description: extractApiError(err), variant: 'error' }),
      );
    } finally {
      setRedeeming(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Billing & Credit Ledger
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Current balance:{' '}
            <strong className="text-indigo-600 dark:text-indigo-400">
              {user?.credits ?? 0} credits
            </strong>
          </p>
        </div>
        <Link
          to="/pricing"
          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Buy More Credits
        </Link>
      </div>

      {/* Promo Redeem */}
      <form
        onSubmit={handleRedeemPromo}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-white">
          <Gift className="h-4 w-4 text-emerald-500" /> Redeem Bonus Promo Code
        </div>
        <input
          type="text"
          value={promoInput}
          onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
          placeholder="Enter code (e.g. LAUNCH50)"
          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm font-mono"
        />
        <button
          type="submit"
          disabled={redeeming || !promoInput.trim()}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          {redeeming ? 'Redeeming...' : 'Redeem Code'}
        </button>
      </form>

      {/* Payments Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
          <Receipt className="h-4 w-4 text-indigo-500" /> Payment Orders & Receipts
        </h2>
        {payments.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No credit purchases yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-4">Receipt</th>
                  <th className="py-2 pr-4">Plan</th>
                  <th className="py-2 pr-4">Credits</th>
                  <th className="py-2 pr-4">Amount</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {payments.map((p) => (
                  <tr key={p._id}>
                    <td className="py-3 pr-4 font-mono">{p.receiptNumber}</td>
                    <td className="py-3 pr-4 uppercase font-semibold">{p.planId}</td>
                    <td className="py-3 pr-4">+{p.credits}</td>
                    <td className="py-3 pr-4">₹{p.amountInr}</td>
                    <td className="py-3 pr-4 uppercase">{p.status}</td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => void handleDownloadReceipt(p._id, p.receiptNumber)}
                        className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" /> PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Credit Ledger */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
          Atomic Credit Ledger
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 pr-4">Event</th>
                <th className="py-2 pr-4">Note</th>
                <th className="py-2 pr-4">Change</th>
                <th className="py-2">Balance After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {ledger.map((e) => (
                <tr key={e._id}>
                  <td className="py-2.5 pr-4 text-slate-500">
                    {new Date(e.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold uppercase">
                    {e.reason.replace(/_/g, ' ')}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">{e.note}</td>
                  <td
                    className={`py-2.5 pr-4 font-mono font-bold ${
                      e.delta >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {e.delta >= 0 ? `+${e.delta}` : e.delta}
                  </td>
                  <td className="py-2.5 font-mono">{e.balanceAfter}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
