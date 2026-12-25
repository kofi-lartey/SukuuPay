import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowDownToLine,
  CheckCircle2,
  CircleAlert,
  CircleDollarSign,
  Package,
  Plus,
  TriangleAlert,
  Wallet,
  XCircle
} from "lucide-react";
import PageHeader from "../../../components/dashboard/PageHeader";
import EmptyState from "../../../components/dashboard/EmptyState";
import Card from "../../../components/dashboard/ui/Card";
import Badge from "../../../components/dashboard/ui/Badge";
import Tile from "../../../components/dashboard/ui/Tile";
import ModuleTabs from "../../../components/dashboard/ModuleTabs";
import Modal from "../../../components/common/Modal";
import Button from "../../../components/common/Button";
import Pagination from "../../../components/students/Pagination";
import { Field, FormAlert, SelectField } from "../../../components/common/FormField";
import SchoolPicker from "../../../components/admin/sms/SchoolPicker";
import { useToast } from "../../../hooks/useToast";
import { usePlatformSettings } from "../../../hooks/usePlatformSettings";
import { useImpersonation } from "../../../hooks/useImpersonation";
import { getSmsCredits, recordSmsCreditTopUp } from "../../../services/admin";
import {
  getSmsPool,
  recordSmsPoolTopUp,
  listSmsRequests,
  approveSmsRequest,
  rejectSmsRequest,
  markSmsRequestRefunded
} from "../../../services/smsPool";
import { ADMIN_ROUTES } from "../../../utils/constants";
import { formatCedis, formatCediShort, formatCount } from "../../../utils/format";
const number = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
const firstNumber = (payload, keys) => {
  for (const key of keys) {
    if (payload?.[key] !== void 0 && payload?.[key] !== null)
      return number(payload[key]);
  }
  return 0;
};
const firstValue = (payload, keys) => {
  for (const key of keys) {
    const value = payload?.[key];
    if (value !== void 0 && value !== null)
      return value;
  }
  return null;
};
const normaliseCredits = (payload) => {
  const source = payload || {};
  const rows = firstValue(source, ["bySchool", "schools", "breakdown"]);
  return {
    totalHeldBySchools: firstNumber(source, ["totalHeldBySchools", "totalBalance"]),
    totalPurchased: firstNumber(source, ["totalPurchased", "purchased", "unitsPurchased"]),
    totalUsed: firstNumber(source, ["totalUsed", "used", "consumed"]),
    provider: firstValue(source, ["provider", "smsProvider"]) || "",
    schools: Array.isArray(rows) ? rows.map((row) => ({
      id: row?.schoolId || row?._id || row?.school?.id || "",
      name: row?.schoolName || row?.name || row?.school?.name || "Unnamed school",
      region: row?.region || row?.school?.region || "",
      balance: firstNumber(row, ["balance", "credits", "remaining", "units"]),
      used: firstNumber(row, ["used", "creditsUsed", "consumed"]),
      purchased: firstNumber(row, ["purchased", "creditsPurchased", "unitsPurchased"])
    })).sort((a, b) => b.balance - a.balance) : []
  };
};
const CREDIT_PROVIDERS = ["arke", "moolre"];
const MAX_UNITS = 1e6;
const AWAITING_APPROVAL = "awaiting_approval";
const AWAITING_VERIFICATION = "awaiting_verification";
const STATUS_TONE = {
  awaiting_payment: "amber",
  awaiting_verification: "purple",
  awaiting_approval: "blue",
  approved: "green",
  rejected: "red",
  cancelled: "slate"
};
const TABS = [
  { key: AWAITING_VERIFICATION, label: "Needs verification" },
  { key: AWAITING_APPROVAL, label: "Awaiting approval" },
  { key: "all", label: "All" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Declined" }
];
const DIRECTION_TONE = { topup: "green", allocation: "blue", reversal: "amber" };
const SmsCredits = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { settings } = usePlatformSettings();
  const { isImpersonating } = useImpersonation();
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [allocOpen, setAllocOpen] = useState(false);
  const [allocUnits, setAllocUnits] = useState("");
  const [allocProvider, setAllocProvider] = useState("");
  const [schoolIds, setSchoolIds] = useState([]);
  const [allocBusy, setAllocBusy] = useState(false);
  const [allocError, setAllocError] = useState(null);
  const [pool, setPool] = useState(null);
  const [poolLoading, setPoolLoading] = useState(true);
  const [poolError, setPoolError] = useState(null);
  const [queue, setQueue] = useState({ rows: [], meta: null, loading: true });
  const [reqStatus, setReqStatus] = useState(AWAITING_VERIFICATION);
  const [reqPage, setReqPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(null);
  const [refunding, setRefunding] = useState(null);
  const [refundReference, setRefundReference] = useState("");
  const [poolTopUpOpen, setPoolTopUpOpen] = useState(false);
  const [poolTopUpUnits, setPoolTopUpUnits] = useState("");
  const [poolTopUpCost, setPoolTopUpCost] = useState("");
  const [poolTopUpReference, setPoolTopUpReference] = useState("");
  const [poolTopUpProvider, setPoolTopUpProvider] = useState("arke");
  const [poolTopUpError, setPoolTopUpError] = useState(null);
  const [poolTopUpBusy, setPoolTopUpBusy] = useState(false);
  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);
  useEffect(() => {
    let active = true;
    setState((current) => ({ ...current, loading: true, error: null }));
    getSmsCredits().then((result) => active && setState({ data: normaliseCredits(result), loading: false, error: null })).catch((error) => active && setState({ data: null, loading: false, error }));
    return () => {
      active = false;
    };
  }, [reloadKey]);
  useEffect(() => {
    let active = true;
    setPoolLoading(true);
    getSmsPool().then((result) => {
      if (active) {
        setPool(result);
        setPoolError(null);
      }
    }).catch((error) => {
      if (active)
        setPoolError(error);
    }).finally(() => {
      if (active)
        setPoolLoading(false);
    });
    return () => {
      active = false;
    };
  }, [reloadKey]);
  useEffect(() => {
    let active = true;
    setQueue((current) => ({ ...current, loading: true }));
    listSmsRequests({ status: reqStatus, page: reqPage }).then((result) => {
      if (active)
        setQueue({ rows: result.rows, meta: result.meta, loading: false });
    }).catch((error) => {
      if (active) {
        setQueue({ rows: [], meta: null, loading: false });
        toast?.error?.(error?.message || "Requests could not be loaded.");
      }
    });
    return () => {
      active = false;
    };
  }, [reqStatus, reqPage, reloadKey, toast]);
  const onApprove = async (row) => {
    setBusyId(row.requestId);
    try {
      const result = await approveSmsRequest(row.requestId);
      toast?.success?.(result?.alreadyApproved ? "Already approved \u2014 nothing was allocated twice." : `${formatCount(row.units)} SMS released.`);
      refresh();
    } catch (error) {
      toast?.error?.(error?.message || "That request could not be approved.");
    } finally {
      setBusyId(null);
    }
  };
  const onReject = async () => {
    if (reason.trim().length < 3) {
      setReasonError("The school is told this reason, so it cannot be blank.");
      return;
    }
    setBusyId(rejecting?.requestId);
    try {
      await rejectSmsRequest(rejecting.requestId, reason.trim());
      toast?.success?.("Declined. The school has been told why.");
      setRejecting(null);
      setReason("");
      refresh();
    } catch (error) {
      setReasonError(error?.message || "That request could not be declined.");
    } finally {
      setBusyId(null);
    }
  };
  const onRecordRefund = async () => {
    setBusyId(refunding?.requestId);
    try {
      await markSmsRequestRefunded(refunding.requestId, refundReference.trim());
      toast?.success?.("Refund recorded.");
      setRefunding(null);
      setRefundReference("");
      refresh();
    } catch (error) {
      toast?.error?.(error?.message || "The refund could not be recorded.");
    } finally {
      setBusyId(null);
    }
  };
  const onPoolTopUp = async () => {
    const u = Number(poolTopUpUnits);
    if (!Number.isFinite(u) || u < 1) {
      setPoolTopUpError("Enter how many units you bought.");
      return;
    }
    setPoolTopUpBusy(true);
    setPoolTopUpError(null);
    try {
      await recordSmsPoolTopUp({
        units: u,
        provider: poolTopUpProvider || void 0,
        amountPes: poolTopUpCost === "" ? null : Number(poolTopUpCost),
        reference: poolTopUpReference.trim() || void 0
      });
      toast?.success?.(`${formatCount(u)} units added to the pool.`);
      setPoolTopUpOpen(false);
      setPoolTopUpUnits("");
      setPoolTopUpCost("");
      setPoolTopUpReference("");
      setPoolTopUpProvider("arke");
      refresh();
    } catch (error) {
      setPoolTopUpError(error?.message || "That top-up could not be recorded.");
    } finally {
      setPoolTopUpBusy(false);
    }
  };
  const ratePes = settings?.sms?.ratePesewas ?? 0;
  const data = state.data;
  const sectionTabs = useMemo(() => [
    { value: ADMIN_ROUTES.SMS, label: "Overview" },
    { value: ADMIN_ROUTES.SMS_CREDITS, label: "Credits" },
    { value: ADMIN_ROUTES.SMS_LOGS, label: "Message history" }
  ], []);
  const openAlloc = () => {
    if (isImpersonating) {
      toast.error("Recording credit is blocked while you are impersonating a school. Exit the session first.");
      return;
    }
    setAllocUnits("");
    setAllocProvider(settings?.sms?.provider || CREDIT_PROVIDERS[0]);
    setSchoolIds([]);
    setAllocError(null);
    setAllocOpen(true);
  };
  const parsedAllocUnits = Number(allocUnits);
  const allocValid = Number.isInteger(parsedAllocUnits) && parsedAllocUnits > 0 && parsedAllocUnits <= MAX_UNITS;
  const creditsSchools = schoolIds.length > 0;
  const submitAlloc = async () => {
    if (!allocValid) {
      setAllocError(`Enter a whole number of messages between 1 and ${formatCount(MAX_UNITS)}.`);
      return;
    }
    setAllocBusy(true);
    setAllocError(null);
    try {
      const result = await recordSmsCreditTopUp({ amount: parsedAllocUnits, provider: allocProvider, schoolIds });
      const creditedCount = firstNumber(result, ["creditedSchools"]);
      const platformCreditNote = result?.platformCreditNote === true;
      toast.success(platformCreditNote || creditedCount === 0 ? `${formatCount(parsedAllocUnits)} messages recorded as a platform credit note. No school's balance changed.` : `${formatCount(parsedAllocUnits)} messages recorded against ${formatCount(creditedCount)} school${creditedCount === 1 ? "" : "s"}.`);
      setAllocOpen(false);
      refresh();
    } catch (error) {
      setAllocError(error.message || "The credit top-up could not be recorded.");
    } finally {
      setAllocBusy(false);
    }
  };
  const schools = data?.schools || [];
  const credited = schools.filter((school) => school.balance > 0).length;
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(
    PageHeader,
    {
      eyebrow: "Platform console",
      title: "SMS credits",
      description: "Pool, top-ups (Arkesel/Moolre), purchase requests, and per-school balances.",
      actions: /* @__PURE__ */ React.createElement("button", { type: "button", onClick: openAlloc, className: "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-extrabold text-slate-700 transition-colors hover:bg-slate-50" }, /* @__PURE__ */ React.createElement(Plus, { className: "h-4 w-4", "aria-hidden": "true" }), "Allocate to schools")
    }
  ), /* @__PURE__ */ React.createElement(ModuleTabs, { items: sectionTabs, value: ADMIN_ROUTES.SMS_CREDITS, onChange: navigate, ariaLabel: "SMS sections" }), /* @__PURE__ */ React.createElement("div", { className: "grid gap-4 sm:grid-cols-2 lg:grid-cols-4" }, /* @__PURE__ */ React.createElement(Card, { padding: "p-4", className: pool?.isLow ? "border-amber-300 bg-amber-50/50" : "" }, /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-bold uppercase tracking-wide text-slate-500" }, "Available in pool"), poolLoading ? /* @__PURE__ */ React.createElement("div", { className: "mt-2 h-7 w-24 animate-pulse rounded bg-slate-100" }) : /* @__PURE__ */ React.createElement("p", { className: "mt-1.5 text-[26px] font-extrabold tabular-nums tracking-tight text-ink" }, formatCount(pool?.availableUnits ?? 0)), pool?.isLow ? /* @__PURE__ */ React.createElement("p", { className: "mt-1.5 flex items-center gap-1 text-[11px] font-bold text-amber-700" }, /* @__PURE__ */ React.createElement(TriangleAlert, { className: "h-3 w-3", "aria-hidden": "true" }), "At or below the low threshold") : /* @__PURE__ */ React.createElement("p", { className: "mt-1.5 text-[11px] font-semibold text-slate-400" }, "Bought on ", pool?.unitPricePes ? formatCedis(pool.unitPricePes) : "\u2014", " each"), pool?.reconciled === false && pool?.ledgerAvailableUnits != null && pool?.ledgerAvailableUnits !== pool?.availableUnits ? /* @__PURE__ */ React.createElement("p", { className: "mt-1.5 flex items-start gap-1 text-[11px] font-semibold leading-relaxed text-amber-800" }, /* @__PURE__ */ React.createElement(TriangleAlert, { className: "mt-px h-3 w-3 shrink-0", "aria-hidden": "true" }), "Ledger says ", formatCount(pool.ledgerAvailableUnits), " but the provider balance is ", formatCount(pool.availableUnits), " \u2014 the ledger is out of sync and only the provider figure can be sent.") : null), /* @__PURE__ */ React.createElement(Card, { padding: "p-4" }, /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-bold uppercase tracking-wide text-slate-500" }, "Total topped up"), /* @__PURE__ */ React.createElement("p", { className: "mt-1.5 text-[26px] font-extrabold tabular-nums tracking-tight text-ink" }, formatCount(pool?.totalToppedUp ?? 0)), /* @__PURE__ */ React.createElement("p", { className: "mt-1.5 text-[11px] font-semibold text-slate-400" }, "Arkesel / Moolre")), /* @__PURE__ */ React.createElement(Card, { padding: "p-4" }, /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-bold uppercase tracking-wide text-slate-500" }, "Allocated to schools"), /* @__PURE__ */ React.createElement("p", { className: "mt-1.5 text-[26px] font-extrabold tabular-nums tracking-tight text-ink" }, formatCount(pool?.totalAllocated ?? 0))), /* @__PURE__ */ React.createElement(Card, { padding: "p-4" }, /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-bold uppercase tracking-wide text-slate-500" }, "Held by schools"), /* @__PURE__ */ React.createElement("p", { className: "mt-1.5 text-[26px] font-extrabold tabular-nums tracking-tight text-ink" }, formatCount(pool?.heldBySchools ?? 0)), /* @__PURE__ */ React.createElement("p", { className: "mt-1.5 text-[11px] font-semibold text-slate-400" }, "Unspent, on school balances"))), poolError ? /* @__PURE__ */ React.createElement("div", { role: "alert", className: "mt-4 rounded-xl bg-red-50 p-3 text-[13px] font-semibold text-red-800 ring-1 ring-inset ring-red-200" }, poolError.message) : null, /* @__PURE__ */ React.createElement(Card, { padding: "p-0", className: "mt-4 overflow-hidden" }, /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h2", { className: "text-[14px] font-extrabold tracking-tight text-ink" }, "Pool ledger"), /* @__PURE__ */ React.createElement("p", { className: "mt-0.5 text-[12px] font-semibold text-slate-500" }, "Append-only. A correction is a new entry, never an edit.")), /* @__PURE__ */ React.createElement(Button, { variant: "secondary", onClick: () => setPoolTopUpOpen(true), icon: ArrowDownToLine }, "Record a top-up")), pool?.entries?.length ? /* @__PURE__ */ React.createElement("ul", { className: "divide-y divide-slate-100" }, pool.entries.slice(0, 10).map((entry) => /* @__PURE__ */ React.createElement("li", { key: entry._id, className: "flex flex-wrap items-center justify-between gap-3 px-5 py-3" }, /* @__PURE__ */ React.createElement("div", { className: "flex min-w-0 items-center gap-2.5" }, /* @__PURE__ */ React.createElement(Badge, { tone: DIRECTION_TONE[entry.direction] || "slate" }, entry.direction), /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("p", { className: "text-[13px] font-extrabold text-slate-800" }, formatCount(entry.units), " units", entry.schoolId?.name ? ` \u2192 ${entry.schoolId.name}` : ""), /* @__PURE__ */ React.createElement("p", { className: "truncate font-mono text-[11px] text-slate-400" }, entry.entryId, entry.reference ? ` \xB7 ${entry.reference}` : ""))), /* @__PURE__ */ React.createElement("div", { className: "text-right" }, entry.balanceAfter != null ? /* @__PURE__ */ React.createElement("p", { className: "text-[12px] font-extrabold tabular-nums text-slate-600" }, formatCount(entry.balanceAfter), " after") : null, /* @__PURE__ */ React.createElement("p", { className: "text-[11px] text-slate-400" }, new Date(entry.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }), entry.createdBy ? ` \xB7 ${entry.createdBy.firstName || ""} ${entry.createdBy.lastName || ""}`.trim() : " \xB7 automatic"))))) : /* @__PURE__ */ React.createElement("p", { className: "px-5 py-8 text-center text-[13px] font-semibold text-slate-500" }, "Nothing recorded yet. Add a top-up to start allocating credit to schools.")), /* @__PURE__ */ React.createElement("div", { className: "mb-3 mt-8 flex flex-wrap items-center justify-between gap-3" }, /* @__PURE__ */ React.createElement("h2", { className: "text-[15px] font-extrabold tracking-tight text-ink" }, "Credit requests"), /* @__PURE__ */ React.createElement("div", { role: "tablist", "aria-label": "Filter requests", className: "flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1" }, TABS.map((tab) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: tab.key,
      type: "button",
      role: "tab",
      "aria-selected": reqStatus === tab.key,
      onClick: () => {
        setReqStatus(tab.key);
        setReqPage(1);
      },
      className: `rounded-lg px-2.5 py-1.5 text-[12px] font-extrabold transition-colors ${reqStatus === tab.key ? "bg-white text-ink shadow-sm" : "text-slate-500 hover:text-slate-700"}`
    },
    tab.label
  )))), queue.loading && queue.rows.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "space-y-2" }, [0, 1].map((key) => /* @__PURE__ */ React.createElement(Card, { key, padding: "p-4" }, /* @__PURE__ */ React.createElement("div", { className: "h-4 w-48 animate-pulse rounded bg-slate-100" }), /* @__PURE__ */ React.createElement("div", { className: "mt-2.5 h-3 w-64 animate-pulse rounded bg-slate-100" })))) : null, !queue.loading && queue.rows.length === 0 ? /* @__PURE__ */ React.createElement(EmptyState, { icon: Package, title: reqStatus === AWAITING_APPROVAL || reqStatus === AWAITING_VERIFICATION ? "Nothing waiting" : "No requests here", description: reqStatus === AWAITING_VERIFICATION ? "No manual payment is waiting for verification right now." : reqStatus === AWAITING_APPROVAL ? "No school is waiting for approval right now." : "Try another tab to see the rest of the history." }) : null, /* @__PURE__ */ React.createElement("ul", { className: "space-y-2" }, queue.rows.map((row) => {
    const isWaiting = row.status === AWAITING_APPROVAL || row.status === AWAITING_VERIFICATION;
    const isManual = row.payment?.method === "manual";
    const isDeclined = row.status === "rejected" && !row.refundedAt;
    const busy = busyId === row.requestId;
    return /* @__PURE__ */ React.createElement("li", { key: row._id }, /* @__PURE__ */ React.createElement(Card, { padding: "p-4", className: isWaiting ? "border-blue-200" : "" }, /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap items-start justify-between gap-3" }, /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap items-center gap-2" }, /* @__PURE__ */ React.createElement(Badge, { tone: STATUS_TONE[row.status] || "slate" }, row.status), isManual ? /* @__PURE__ */ React.createElement(Badge, { tone: "slate" }, "Manual") : /* @__PURE__ */ React.createElement(Badge, { tone: "slate" }, "MoMo"), /* @__PURE__ */ React.createElement("span", { className: "font-mono text-[11px] text-slate-400" }, row.requestId)), /* @__PURE__ */ React.createElement("p", { className: "mt-2 text-[14px] font-extrabold text-ink" }, row.schoolId?.name || "Unknown school"), /* @__PURE__ */ React.createElement("p", { className: "mt-1 text-[13px] font-semibold text-slate-600" }, formatCount(row.units), " SMS \xB7 ", /* @__PURE__ */ React.createElement("span", { className: "tabular-nums font-extrabold text-ink" }, formatCedis(row.totalPes)), " \xB7 ", formatCedis(row.unitPricePes), " each"), /* @__PURE__ */ React.createElement("p", { className: "mt-1 text-[12px] font-semibold text-slate-500" }, "Requested by ", row.requestedBy?.firstName || "\u2014", " ", row.requestedBy?.lastName || "", " \xB7 ", new Date(row.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })), /* @__PURE__ */ React.createElement("div", { className: "mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500" }, /* @__PURE__ */ React.createElement(Badge, { tone: row.payment?.status === "completed" ? "green" : "slate" }, row.payment?.status || "pending"), row.payment?.reference ? /* @__PURE__ */ React.createElement("span", { className: "font-mono" }, "Pay ref: ", row.payment.reference) : null, row.payment?.submittedReference ? /* @__PURE__ */ React.createElement("span", { className: "font-mono" }, "Submitted: ", row.payment.submittedReference) : null, row.payment?.phoneNumber ? /* @__PURE__ */ React.createElement("span", { className: "tabular-nums" }, row.payment.phoneNumber) : null, row.payment?.financialTransactionId ? /* @__PURE__ */ React.createElement("span", { className: "font-mono" }, row.payment.financialTransactionId) : null), row.payment?.proofNote ? /* @__PURE__ */ React.createElement("p", { className: "mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[12px] font-semibold text-slate-700" }, "Note: ", row.payment.proofNote) : null, row.rejectionReason ? /* @__PURE__ */ React.createElement("p", { className: "mt-2 rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-800" }, "Declined: ", row.rejectionReason) : null, row.refundedAt ? /* @__PURE__ */ React.createElement("p", { className: "mt-2 text-[12px] font-bold text-emerald-700" }, "Refunded", row.refundReference ? ` \xB7 ${row.refundReference}` : "") : null, isWaiting && pool && row.units > pool.availableUnits ? /* @__PURE__ */ React.createElement("p", { className: "mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-800" }, "Only ", formatCount(pool.availableUnits), " units are left in the pool. Top up before approving this.") : null, row.status === AWAITING_VERIFICATION ? /* @__PURE__ */ React.createElement("p", { className: "mt-2 text-[12px] font-semibold text-violet-700" }, "Verify the submitted payment reference externally, then approve to release credit.") : null), /* @__PURE__ */ React.createElement("div", { className: "flex shrink-0 flex-col gap-2" }, isWaiting ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(Button, { onClick: () => onApprove(row), disabled: busy || !pool || row.units > pool.availableUnits, icon: CheckCircle2 }, busy ? "Working\u2026" : row.status === AWAITING_VERIFICATION ? "Verify & approve" : "Approve"), /* @__PURE__ */ React.createElement(Button, { variant: "secondary", onClick: () => {
      setRejecting(row);
      setReason("");
      setReasonError(null);
    }, disabled: busy, icon: XCircle }, "Decline")) : null, isDeclined ? /* @__PURE__ */ React.createElement(Button, { variant: "secondary", onClick: () => {
      setRefunding(row);
      setRefundReference("");
    }, disabled: busy }, "Record refund") : null))));
  })), queue.meta && queue.meta.totalPages > 1 ? /* @__PURE__ */ React.createElement("div", { className: "mt-4" }, /* @__PURE__ */ React.createElement(Pagination, { meta: queue.meta, onPageChange: setReqPage })) : null, /* @__PURE__ */ React.createElement("div", { className: "mt-8" }, state.error ? /* @__PURE__ */ React.createElement(EmptyState, { icon: Wallet, title: "SMS credits could not be loaded", description: state.error.message, action: /* @__PURE__ */ React.createElement("button", { type: "button", onClick: refresh, className: "rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-extrabold text-white shadow-lift hover:bg-brand-800" }, "Try again") }) : state.loading && !data ? /* @__PURE__ */ React.createElement("div", { className: "space-y-4" }, /* @__PURE__ */ React.createElement("div", { className: "h-36 animate-pulse rounded-2xl bg-slate-200/70" }), /* @__PURE__ */ React.createElement("div", { className: "h-72 animate-pulse rounded-2xl bg-slate-200/70" })) : /* @__PURE__ */ React.createElement("div", { className: "space-y-4" }, /* @__PURE__ */ React.createElement("div", { className: "grid gap-3 sm:grid-cols-2 lg:grid-cols-4" }, /* @__PURE__ */ React.createElement(Tile, { label: "Held by schools", icon: Wallet, value: formatCediShort((data.totalHeldBySchools || 0) * ratePes), footer: /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-semibold text-slate-500" }, formatCount(data.totalHeldBySchools), " messages across every school") }), /* @__PURE__ */ React.createElement(Tile, { label: "Recorded as purchased", icon: CircleDollarSign, value: formatCount(data.totalPurchased), footer: /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-semibold text-slate-500" }, "Credit rows ever entered, in messages") }), /* @__PURE__ */ React.createElement(Tile, { label: "Consumed", icon: CircleDollarSign, value: formatCount(data.totalUsed), footer: /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-semibold text-slate-500" }, "Debited by sends, before any refund") }), /* @__PURE__ */ React.createElement(Tile, { label: "Schools with credit", icon: Wallet, value: formatCount(credited), footer: /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-semibold text-slate-500" }, "Of ", formatCount(schools.length), " schools in the breakdown") })), /* @__PURE__ */ React.createElement(Card, { padding: "p-0", className: "overflow-hidden" }, /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5" }, /* @__PURE__ */ React.createElement("h2", { className: "text-[13px] font-extrabold text-ink" }, "Balance by school"), /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-semibold text-slate-500" }, "Estimated value at ", formatCediShort(ratePes), " per message")), schools.length === 0 ? /* @__PURE__ */ React.createElement("p", { className: "px-5 py-8 text-center text-[12px] font-semibold text-slate-500" }, "No per-school breakdown yet.") : /* @__PURE__ */ React.createElement("div", { className: "overflow-x-auto" }, /* @__PURE__ */ React.createElement("table", { className: "w-full min-w-[44rem] border-collapse text-left" }, /* @__PURE__ */ React.createElement("caption", { className: "sr-only" }, "SMS credit balance for each school"), /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", { className: "border-b border-slate-100 bg-slate-50/60" }, /* @__PURE__ */ React.createElement("th", { scope: "col", className: "px-5 py-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-400" }, "School"), /* @__PURE__ */ React.createElement("th", { scope: "col", className: "px-5 py-3 text-right text-[11px] font-extrabold uppercase tracking-wider text-slate-400" }, "Messages left"), /* @__PURE__ */ React.createElement("th", { scope: "col", className: "px-5 py-3 text-right text-[11px] font-extrabold uppercase tracking-wider text-slate-400" }, "Used"), /* @__PURE__ */ React.createElement("th", { scope: "col", className: "px-5 py-3 text-right text-[11px] font-extrabold uppercase tracking-wider text-slate-400" }, "Estimated value"))), /* @__PURE__ */ React.createElement("tbody", null, schools.map((school) => /* @__PURE__ */ React.createElement("tr", { key: school.id || school.name, className: "border-b border-slate-50 last:border-0" }, /* @__PURE__ */ React.createElement("td", { className: "px-5 py-3.5" }, /* @__PURE__ */ React.createElement("p", { className: "text-[13px] font-extrabold text-ink" }, school.name), school.region && /* @__PURE__ */ React.createElement("p", { className: "text-[11px] font-semibold text-slate-400" }, school.region)), /* @__PURE__ */ React.createElement("td", { className: "px-5 py-3.5 text-right" }, /* @__PURE__ */ React.createElement("span", { className: `text-[13px] font-extrabold tabular-nums ${school.balance > 0 ? "text-ink" : "text-red-600"}` }, formatCount(school.balance)), school.balance === 0 && /* @__PURE__ */ React.createElement("span", { className: "ml-1.5 text-[10px] font-bold uppercase text-red-600" }, "cannot send")), /* @__PURE__ */ React.createElement("td", { className: "px-5 py-3.5 text-right text-[13px] font-bold tabular-nums text-slate-600" }, formatCount(school.used)), /* @__PURE__ */ React.createElement("td", { className: "px-5 py-3.5 text-right text-[13px] font-bold tabular-nums text-slate-600" }, formatCediShort(school.balance * ratePes)))))))))), /* @__PURE__ */ React.createElement(Modal, { open: poolTopUpOpen, onClose: () => setPoolTopUpOpen(false), title: "Record SMS pool top-up", footer: /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(Button, { variant: "ghost", onClick: () => setPoolTopUpOpen(false) }, "Cancel"), /* @__PURE__ */ React.createElement(Button, { onClick: onPoolTopUp, disabled: poolTopUpBusy }, poolTopUpBusy ? "Saving\u2026" : "Add to pool")) }, /* @__PURE__ */ React.createElement("div", { className: "space-y-4" }, /* @__PURE__ */ React.createElement("div", { className: "rounded-lg bg-slate-50 px-3 py-2.5 text-[12px] font-semibold leading-relaxed text-slate-600" }, "Record units bought from the provider (Arkesel or Moolre) to replenish the platform pool."), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { htmlFor: "ptu-provider", className: "block text-[13px] font-bold text-slate-700" }, "Provider"), /* @__PURE__ */ React.createElement("select", { id: "ptu-provider", value: poolTopUpProvider, onChange: (e) => setPoolTopUpProvider(e.target.value), className: "mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-[14px] font-semibold text-slate-900 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-700/20" }, /* @__PURE__ */ React.createElement("option", { value: "arke" }, "Arkesel"), /* @__PURE__ */ React.createElement("option", { value: "moolre" }, "Moolre"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { htmlFor: "ptu-units", className: "block text-[13px] font-bold text-slate-700" }, "Units bought"), /* @__PURE__ */ React.createElement("input", { id: "ptu-units", type: "number", min: "1", value: poolTopUpUnits, onChange: (e) => setPoolTopUpUnits(e.target.value), placeholder: "10000", className: "mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-[16px] font-extrabold tabular-nums text-slate-900 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-700/20" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { htmlFor: "ptu-cost", className: "block text-[13px] font-bold text-slate-700" }, "What you paid (GH\u20B5)"), /* @__PURE__ */ React.createElement("input", { id: "ptu-cost", type: "number", min: "0", step: "0.01", value: poolTopUpCost, onChange: (e) => setPoolTopUpCost(e.target.value), placeholder: "Optional", className: "mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-[16px] tabular-nums text-slate-900 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-700/20" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { htmlFor: "ptu-ref", className: "block text-[13px] font-bold text-slate-700" }, "Provider receipt / reference"), /* @__PURE__ */ React.createElement("input", { id: "ptu-ref", type: "text", value: poolTopUpReference, onChange: (e) => setPoolTopUpReference(e.target.value), placeholder: "Optional audit trail", className: "mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-[14px] text-slate-900 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-700/20" })), poolTopUpError ? /* @__PURE__ */ React.createElement("p", { role: "alert", className: "text-[12px] font-semibold text-red-600" }, poolTopUpError) : null)), /* @__PURE__ */ React.createElement(Modal, { open: allocOpen, onClose: () => setAllocOpen(false), title: "Allocate credit to schools", description: "Records allocation in credit ledger. No payment taken.", size: "lg", footer: /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => setAllocOpen(false), disabled: allocBusy, className: "rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-extrabold text-slate-700 hover:bg-slate-50 disabled:opacity-60" }, "Cancel"), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: submitAlloc, disabled: allocBusy || !allocValid, className: "inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-brand-800 disabled:opacity-50" }, /* @__PURE__ */ React.createElement(Plus, { className: "h-4 w-4", "aria-hidden": "true" }), allocBusy ? "Recording\u2026" : creditsSchools ? `Record against ${formatCount(schoolIds.length)} school${schoolIds.length === 1 ? "" : "s"}` : "Record platform credit note")) }, /* @__PURE__ */ React.createElement("div", { className: "space-y-4" }, allocError && /* @__PURE__ */ React.createElement(FormAlert, { tone: "error" }, allocError), /* @__PURE__ */ React.createElement(Field, { label: "Messages (count, not money)", required: true, type: "number", inputMode: "numeric", min: "1", max: MAX_UNITS, step: "1", value: allocUnits, onChange: (e) => setAllocUnits(e.target.value), placeholder: "5000", hint: `Whole messages, up to ${formatCount(MAX_UNITS)}`, error: allocUnits && !allocValid ? "A whole number of messages, greater than zero." : null }), allocValid && /* @__PURE__ */ React.createElement("p", { className: "-mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500" }, /* @__PURE__ */ React.createElement(CircleAlert, { className: "h-3.5 w-3.5 shrink-0 text-slate-400", "aria-hidden": "true" }), formatCount(parsedAllocUnits), " messages \u2248 ", formatCediShort(parsedAllocUnits * ratePes), " at ", formatCediShort(ratePes), " each."), /* @__PURE__ */ React.createElement(SelectField, { label: "Provider the credit came from", value: allocProvider, onChange: (e) => setAllocProvider(e.target.value), hint: "Recorded, not charged" }, CREDIT_PROVIDERS.map((value) => /* @__PURE__ */ React.createElement("option", { key: value, value }, value))), /* @__PURE__ */ React.createElement(SchoolPicker, { label: "Schools to credit (optional)", hint: creditsSchools ? `${formatCount(schoolIds.length)} selected` : "None selected", value: schoolIds, onChange: setSchoolIds }))), /* @__PURE__ */ React.createElement(Modal, { open: Boolean(rejecting), onClose: () => setRejecting(null), title: `Decline ${rejecting?.requestId || ""}`, footer: /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(Button, { variant: "ghost", onClick: () => setRejecting(null) }, "Cancel"), /* @__PURE__ */ React.createElement(Button, { variant: "danger", onClick: onReject, disabled: busyId === rejecting?.requestId }, "Decline request")) }, /* @__PURE__ */ React.createElement("div", { className: "space-y-3" }, /* @__PURE__ */ React.createElement("p", { className: "rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] font-semibold leading-relaxed text-amber-800" }, "This school has ", /* @__PURE__ */ React.createElement("strong", null, "already paid"), ". Declining keeps their money; record a refund after."), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { htmlFor: "reject-reason", className: "block text-[13px] font-bold text-slate-700" }, "Reason shown to the school"), /* @__PURE__ */ React.createElement("textarea", { id: "reject-reason", rows: 3, value: reason, onChange: (e) => setReason(e.target.value), maxLength: 300, placeholder: "Reason for declining", className: `mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-[14px] leading-relaxed text-slate-900 focus:outline-none ${reasonError ? "border-red-300" : "border-slate-200 focus:border-brand-700"}` }), reasonError ? /* @__PURE__ */ React.createElement("p", { className: "mt-1 text-[12px] font-semibold text-red-600" }, reasonError) : null))), /* @__PURE__ */ React.createElement(Modal, { open: Boolean(refunding), onClose: () => setRefunding(null), title: "Record a refund", footer: /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(Button, { variant: "ghost", onClick: () => setRefunding(null) }, "Cancel"), /* @__PURE__ */ React.createElement(Button, { onClick: onRecordRefund, disabled: busyId === refunding?.requestId }, "Mark as refunded")) }, /* @__PURE__ */ React.createElement("div", { className: "space-y-3" }, /* @__PURE__ */ React.createElement("p", { className: "text-[13px] leading-relaxed text-slate-600" }, "This does not move money. Return ", formatCedis(refunding?.totalPes ?? 0), " to the payer, then record it here."), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", { htmlFor: "refund-reference", className: "block text-[13px] font-bold text-slate-700" }, "Refund reference"), /* @__PURE__ */ React.createElement("input", { id: "refund-reference", type: "text", value: refundReference, onChange: (e) => setRefundReference(e.target.value), placeholder: "Optional", className: "mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-[14px] text-slate-900 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-700/20" })))));
};
export { CREDIT_PROVIDERS, MAX_UNITS };
export default SmsCredits;
