import React, { useCallback, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  Copy,
  CreditCard,
  Info,
  Phone,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import PageHeader from '../../components/dashboard/PageHeader';
import Card from '../../components/dashboard/ui/Card';
import Badge from '../../components/dashboard/ui/Badge';
import { useAuth } from '../../context/AuthContext';
import { useDashboardOverview } from '../../hooks/useDashboardOverview';
import { initiateSubscriptionPayment } from '../../services/school';
import { useToast } from '../../hooks/useToast';
import { PRICING_PLANS, ROUTES } from '../../utils/constants';

const GHS = (amount) => `GH₵ ${Number(amount || 0).toLocaleString('en-GH')}`;

const PLAN_TIER = {
  Trial: 'trial',
  Starter: 'starter',
  Growth: 'growth',
};

const DAY_LABELS = {
  active: 'Active subscription',
  grace: 'Grace period',
  locked: 'Subscription locked',
  expired: 'Subscription expired',
  suspended: 'Payment pending approval',
  cancelled: 'Subscription cancelled',
  trial: 'Free trial',
};

const MODE_LABELS = {
  pay: 'Pay for new subscription',
  update: 'Update existing plan',
};

const MODE_HELPER = {
  pay: 'Start or renew a subscription tier via Mobile Money.',
  update: 'Switch tiers or submit a renewal update for approval.',
};

const SubscriptionManage = () => {
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const schoolId = user?.schoolId;
  const { data } = useDashboardOverview(schoolId);

  const school = data?.school;
  const sub = school?.subscription || {};
  const status = sub.status;
  const graceEndsAt = sub.gracePeriodEnd ? new Date(sub.gracePeriodEnd) : null;

  const [mode, setMode] = useState('pay'); // 'pay' | 'update'
  const [selectedName, setSelectedName] = useState(null);
  const [busy, setBusy] = useState(false);
  const [initiated, setInitiated] = useState(false);
  const [referenceCode, setReferenceCode] = useState('');
  const [expectedAmount, setExpectedAmount] = useState(0);
  const [payeePhone, setPayeePhone] = useState('05576655008');
  const [copiedField, setCopiedField] = useState(null); // 'phone' | 'ref' | null
  const [error, setError] = useState(null);

  const daysLeft = useMemo(() => {
    if (!graceEndsAt) return null;
    const ms = graceEndsAt.getTime() - Date.now();
    return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
  }, [graceEndsAt]);

  const isGrace = status === 'grace';
  const isLocked = status === 'locked';
  const returnTo = location.state?.from || ROUTES.DASHBOARD;
  const selectedPlan = PRICING_PLANS.find((plan) => plan.name === selectedName) || null;
  const rawPlan = String(sub.plan || '').toLowerCase();

  const initiate = useCallback(async () => {
    if (!selectedPlan) return;
    setBusy(true);
    setError(null);
    try {
      const result = await initiateSubscriptionPayment({
        plan: PLAN_TIER[selectedPlan.name],
        monthlyFee: Math.round(selectedPlan.monthly * 100),
      });
      setInitiated(true);
      setReferenceCode(result.referenceCode || '');
      setExpectedAmount((result.expectedAmount || selectedPlan.monthly * 100) / 100);
      setPayeePhone(result.payeePhone || '05576655008');
      toast.success(
        mode === 'pay'
          ? `New ${selectedPlan.name} subscription initiated.`
          : `${selectedPlan.name} plan update initiated.`
      );
    } catch (err) {
      setError(err.message || 'We could not start your payment. Please try again.');
    } finally {
      setBusy(false);
    }
  }, [selectedPlan, mode, toast]);

  const handleCopy = async (value, field) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      toast.info(field === 'ref' ? 'Reference code copied.' : 'Payee number copied.');
      setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 1800);
    } catch {
      toast.error('Unable to copy to clipboard.');
    }
  };

  const resetFlow = () => {
    setInitiated(false);
    setSelectedName(null);
    setReferenceCode('');
    setCopiedField(null);
    setError(null);
  };

  const toggleButton = (label, Icon, active) => (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={() => setMode(active ? 'pay' : 'update')}
      className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition sm:flex-initial ${
        active
          ? 'bg-white text-brand-700 shadow-sm ring-1 ring-brand-700/20'
          : 'text-slate-600 hover:bg-slate-100 hover:text-ink'
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {label}
    </button>
  );

  const copyRow = (Icon, label, value, field) => (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-slate-600 ring-1 ring-slate-200">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {label}
          </p>
          <p className="mt-0.5 truncate font-mono text-sm font-bold text-ink">{value}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => handleCopy(value, field)}
        className="ml-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
      >
        {copiedField === field ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span className="text-emerald-700">Copied</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Subscription"
        title={isLocked ? 'Renew your subscription' : 'Manage your subscription'}
        description={
          isLocked
            ? 'Your school subscription has expired and dashboard access is currently locked. Complete a payment below to restore access.'
            : `Your subscription is in its grace period${daysLeft != null ? ` — ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} remaining` : ''}. Full access continues while you renew.`
        }
        meta={
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge tone={isLocked ? 'red' : isGrace ? 'amber' : 'brand'}>
              {DAY_LABELS[status] || status || 'Status unknown'}
            </Badge>
            {graceEndsAt && isGrace && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[12px] font-medium text-slate-600">
                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Grace ends {graceEndsAt.toLocaleDateString('en-GB')}
              </span>
            )}
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <p className="text-[13px] font-medium">{error}</p>
        </div>
      )}

      {/* Segmented mode control */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Subscription action mode"
          className="inline-flex w-full rounded-xl border border-slate-200 bg-slate-100 p-1 shadow-sm sm:w-auto"
        >
          {toggleButton(MODE_LABELS.pay, CreditCard, mode === 'pay')}
          {toggleButton(MODE_LABELS.update, RefreshCw, mode === 'update')}
        </div>

        <p className="text-xs font-semibold text-slate-500">{MODE_HELPER[mode]}</p>
      </div>

      {/* Pricing plans grid */}
      <div className="grid grid-cols-1 items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {PRICING_PLANS.map((plan) => {
          const selected = plan.name === selectedName;
          const isCurrent = PLAN_TIER[plan.name] === rawPlan;

          return (
            <Card
              key={plan.name}
              onClick={() => !busy && setSelectedName(plan.name)}
              className={`relative flex cursor-pointer flex-col h-full group transition-all ${
                selected
                  ? 'border-brand-700 ring-2 ring-brand-700/20 shadow-md'
                  : isCurrent
                    ? 'border-brand-200/90 bg-brand-50/20 hover:border-brand-300 hover:shadow-md'
                    : 'border-slate-200/80 hover:border-slate-300 hover:shadow-md'
              }`}
            >
              {isCurrent && (
                <span className="absolute z-20 top-4 left-4 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-brand-700 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-sm">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  Current plan
                </span>
              )}

              <div className="flex flex-col h-full">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-xl font-extrabold text-ink">{plan.name}</h2>
                  <Badge tone="slate">{plan.capacity}</Badge>
                </div>

                <p className="mt-3 text-[13px] leading-relaxed text-slate-500">{plan.blurb}</p>

                <div className="mt-auto flex-1">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      GH₵
                    </span>
                    <span className="text-4xl font-extrabold tracking-tight text-ink">
                      {plan.termly}
                    </span>
                    {plan.free ? null : <span className="text-xs font-medium text-slate-500">/ term</span>}
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {plan.free
                      ? 'Free for 3 months — no card required'
                      : `Billed at ${GHS(plan.monthly)} / month`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedName(plan.name);
                  }}
                  disabled={busy}
                  className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition-colors disabled:opacity-50 disabled:pointer-events-none ${
                    selected
                      ? 'border-brand-700 bg-brand-700 text-white shadow-lift hover:bg-brand-800'
                      : 'border-slate-200 bg-slate-50 text-ink hover:bg-slate-100 hover:border-slate-300'
                  }`}
                >
                  {selected ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Selected</span>
                    </>
                  ) : (
                    <span>Choose {plan.name}</span>
                  )}
                </button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Checkout summary bar */}
      {selectedPlan && (
        <Card className="max-w-2xl border border-brand-200/90 p-5 sm:p-6 shadow-soft sm:flex sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1 sm:min-w-0">
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              {mode === 'pay' ? 'New subscription' : 'Plan update'}
            </p>
            <p className="text-sm font-extrabold text-ink">{selectedPlan.name}</p>
            <span className="text-sm font-bold text-brand-700">
              {GHS(selectedPlan.monthly)} / month
            </span>
          </div>

          <button
            type="button"
            onClick={initiate}
            disabled={busy}
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 py-3 text-sm font-bold text-white shadow-lift transition hover:bg-brand-800 disabled:opacity-50 disabled:pointer-events-none sm:w-auto"
          >
            {busy ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Initiating…</span>
              </>
            ) : (
              <>
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>Continue to payment</span>
              </>
            )}
          </button>
        </Card>
      )}

      {/* Payment-initiated confirmation state */}
      {initiated && selectedPlan ? (
        <Card className="max-w-2xl border border-slate-200 p-6 sm:p-8 shadow-soft">
          <div className="flex gap-4">
            <div className="shrink-0 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200/80">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-extrabold text-ink">
                  {mode === 'pay'
                    ? `New ${selectedPlan.name} subscription`
                    : `Update to ${selectedPlan.name}`}
                </h3>
                <Badge tone="slate">{selectedPlan.capacity}</Badge>
              </div>
              <p className="text-sm text-slate-500">
                Send Mobile Money using the details below. Access is automatically restored once an
                administrator verifies your payment.
              </p>
            </div>
          </div>

          {/* Payment details grid */}
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {copyRow(Phone, 'Payee MoMo Number', payeePhone, 'phone')}
            {copyRow(Sparkles, 'Reference Code', referenceCode, 'ref')}
          </div>

          {/* Amount & narration callout */}
          <div className="mt-7 rounded-xl border border-amber-200/90 bg-amber-50 p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center sm:gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                Amount to send
              </span>
              <span className="text-2xl font-extrabold text-amber-900 tabular-nums">
                {GHS(expectedAmount)}
              </span>
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-amber-900">
              Always enter <span className="rounded bg-amber-100 px-2 py-0.5 font-mono font-bold text-amber-800">
                {referenceCode}
              </span>{' '}
              as your Mobile Money reference/narration when sending to{' '}
              <span className="font-bold">{payeePhone}</span> so your payment can be matched quickly.
            </p>
          </div>

          <p className="mt-6 flex items-start gap-2 text-[13px] text-slate-500">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span>
              Once paid, an administrator will review and approve your transaction. Your subscription
              reactivates automatically after approval.
            </span>
          </p>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={resetFlow}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Choose a different plan
            </button>
            <Link
              to={returnTo}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white shadow-lift transition hover:bg-brand-800"
            >
              Back to dashboard
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      ) : (
        <>
          {/* Footer notice */}
          <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/70 px-4 py-3 text-[12px] font-medium text-slate-500">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <p>
              All manual Mobile Money payments require administrator approval before activation. Your
              school{' '}
              <span className="font-semibold text-slate-700">
                {isLocked ? 'currently locked out' : 'in its grace period'}
              </span>
              {!isLocked && daysLeft != null
                ? ` — complete payment within ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} to avoid interruption.`
                : '.'}
            </p>
          </div>
        </>
      )}
    </div>
  );
};

export default SubscriptionManage;
