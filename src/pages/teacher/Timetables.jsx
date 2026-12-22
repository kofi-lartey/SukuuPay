import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Card from '../../components/dashboard/ui/Card';
import Button from '../../components/common/Button';
import { Field, SelectField } from '../../components/common/FormField';
import EmptyState from '../../components/parent/shared/EmptyState';
import Modal from '../../components/common/Modal';
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, Plus, Search } from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import {
  fetchMyTimetables,
  fetchMyTimetable,
  saveTimetableDraft,
  submitTimetable,
  withdrawTimetable,
  requestTimetableRemoval,
  withdrawRemovalRequest,
} from '../../services/teacher/timetable';
import { fetchMyClasses } from '../../services/teacher/classes';
import { importTimetable } from '../../services/admin/academic';
import { ACADEMIC_TERMS } from '../../utils/constants';
import TimetableGridEditor from '../../components/dashboard/TimetableGridEditor';
import TimetablePreview from '../../components/dashboard/TimetablePreview';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const emptyDays = () =>
  DAYS.reduce((acc, day) => {
    acc[day] = [];
    return acc;
  }, {});

const defaultAcademicYear = () => {
  const now = new Date();
  const year = now.getFullYear();
  return now.getMonth() >= 7 ? `${year}/${year + 1}` : `${year - 1}/${year}`;
};

const STATUS_LABEL = {
  draft: 'Draft',
  submitted: 'Submitted',
  approved: 'Approved',
  rejected: 'Rejected',
  published: 'Published',
};

const STATUS_BADGE = {
  draft: 'border-slate-200 bg-slate-100 text-slate-700',
  submitted: 'border-amber-200 bg-amber-50 text-amber-800',
  approved: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  rejected: 'border-rose-200 bg-rose-50 text-rose-800',
  published: 'border-green-200 bg-green-50 text-green-800',
};

const Timetables = () => {
  const toast = useToast();
  const [timetables, setTimetables] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [listTerm, setListTerm] = useState(ACADEMIC_TERMS[0]);
  const [listAcademicYear, setListAcademicYear] = useState(defaultAcademicYear());
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [editingClass, setEditingClass] = useState('');
  const [editorTerm, setEditorTerm] = useState(ACADEMIC_TERMS[0]);
  const [editorAcademicYear, setEditorAcademicYear] = useState(defaultAcademicYear());
  const [editorDays, setEditorDays] = useState(emptyDays());
  const [editorStatus, setEditorStatus] = useState('draft');
  const [editorRejectionReason, setEditorRejectionReason] = useState('');
  const [editorLoading, setEditorLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [editorVersion, setEditorVersion] = useState(0);
  const [creating, setCreating] = useState(false);
  const [removalTarget, setRemovalTarget] = useState(null);
  const [removalReason, setRemovalReason] = useState('');
  const [editorRemovalStatus, setEditorRemovalStatus] = useState(null);
  const [previewTimetable, setPreviewTimetable] = useState(null);

  const loadTimetables = async () => {
    setLoading(true);
    try {
      const result = await fetchMyTimetables({
        term: listTerm,
        academicYear: listAcademicYear,
      });
      setTimetables(result?.data?.timetables || []);
    } catch {
      setTimetables([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTimetables();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listTerm, listAcademicYear]);

  useEffect(() => {
    let active = true;
    fetchMyClasses()
      .then((result) => {
        if (!active) return;
        setClasses(result?.data?.classes || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadEditor = (className, { term, academicYear } = {}) => {
    setCreating(false);
    const found = timetables.find((t) => t.className === className);
    setEditingClass(className);
    setEditorTerm(found ? found.term : (term || ACADEMIC_TERMS[0]));
    setEditorAcademicYear(found ? found.academicYear : (academicYear || defaultAcademicYear()));
    setEditorDays(
      found ? { ...emptyDays(), ...(found.days || {}) } : emptyDays()
    );
    setEditorStatus(found ? found.submissionStatus || 'draft' : 'draft');
    setEditorRejectionReason(found ? found.rejectionReason || '' : '');
    setEditorRemovalStatus(found ? found.removalStatus || null : null);
  };

  const closeEditor = () => {
    setEditingClass('');
    setCreating(false);
    setEditorTerm(ACADEMIC_TERMS[0]);
    setEditorAcademicYear(defaultAcademicYear());
    setEditorDays(emptyDays());
    setEditorStatus('draft');
    setEditorRejectionReason('');
    setEditorRemovalStatus(null);
  };

  const startCreate = () => {
    setCreating(true);
    setEditingClass('');
    setEditorTerm(ACADEMIC_TERMS[0]);
    setEditorAcademicYear(defaultAcademicYear());
    setEditorDays(emptyDays());
    setEditorStatus('draft');
    setEditorRejectionReason('');
    setEditorRemovalStatus(null);
  };

  const isEditable = (status) =>
    !['submitted', 'approved', 'published'].includes(status);

  const handleSaveDraft = async (nextDays) => {
    setEditorLoading(true);
    try {
      await saveTimetableDraft({
        className: editingClass,
        term: editorTerm,
        academicYear: editorAcademicYear,
        days: nextDays,
        status: 'draft',
      });
      setEditorDays(nextDays);
      loadTimetables();
    } catch (error) {
      // Let the editor's handleSaveDraft surface the error toast.
      throw error;
    } finally {
      setEditorLoading(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await submitTimetable(editingClass, {
        term: editorTerm,
        academicYear: editorAcademicYear,
      });
      setEditorStatus('submitted');
      toast.success('Timetable submitted for approval.');
      closeEditor();
      loadTimetables();
    } catch (error) {
      toast.error(error?.message || 'Could not submit the timetable.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async () => {
    setWithdrawing(true);
    try {
      await withdrawTimetable(editingClass, {
        term: editorTerm,
        academicYear: editorAcademicYear,
      });
      setEditorStatus('draft');
      toast.success('Timetable withdrawn — back to draft.');
      loadTimetables();
    } catch (error) {
      toast.error(error?.message || 'Could not withdraw the timetable.');
    } finally {
      setWithdrawing(false);
    }
  };

  const handleRequestRemoval = async () => {
    if (removalTarget && removalReason.trim().length >= 10) {
      try {
        await requestTimetableRemoval(removalTarget.className, {
          term: removalTarget.term,
          academicYear: removalTarget.academicYear,
          reason: removalReason,
        });
        toast.success('Removal request submitted — awaiting admin review.');
        setRemovalTarget(null);
        setRemovalReason('');
        loadTimetables();
      } catch (error) {
        toast.error(error?.message || 'Could not submit the removal request.');
      }
    } else {
      toast.error('Please provide a removal reason of at least 10 characters.');
    }
  };

  const handleWithdrawRemoval = async (target) => {
    try {
      await withdrawRemovalRequest(target.className, {
        term: target.term,
        academicYear: target.academicYear,
      });
      toast.success('Removal request withdrawn.');
      loadTimetables();
    } catch (error) {
      toast.error(error?.message || 'Could not withdraw the removal request.');
    }
  };

  const hasEditorPeriods = useMemo(
    () => DAYS.some((day) => (editorDays[day] || []).length > 0),
    [editorDays]
  );

  const canEditEditor = isEditable(editorStatus);
  const normalizedSearch = search.trim().toLowerCase();
  const visibleTimetables = timetables.filter((timetable) => {
    const matchesStatus = statusFilter === 'all' || timetable.submissionStatus === statusFilter;
    const matchesSearch =
      !normalizedSearch ||
      timetable.className?.toLowerCase().includes(normalizedSearch);
    return matchesStatus && matchesSearch;
  });
  const counts = timetables.reduce(
    (result, timetable) => {
      result.total += 1;
      if (result[timetable.submissionStatus] !== undefined) {
        result[timetable.submissionStatus] += 1;
      }
      return result;
    },
    { total: 0, draft: 0, submitted: 0, approved: 0, rejected: 0, published: 0 }
  );
  const previewPeriodCount = DAYS.reduce(
    (total, day) => total + (previewTimetable?.days?.[day]?.length || 0),
    0
  );
  const previewActiveDays = DAYS.filter(
    (day) => (previewTimetable?.days?.[day]?.length || 0) > 0
  ).length;

  const renderStatus = (status) => (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${STATUS_BADGE[status] || STATUS_BADGE.draft}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {STATUS_LABEL[status] || status}
    </span>
  );

  const renderActions = (t) => (
    <div className="flex flex-wrap items-center gap-2">
      {t.submissionStatus === 'draft' && (
        <Button variant="brand" size="sm" onClick={() => loadEditor(t.className)}>
          Continue draft
        </Button>
      )}
      {t.submissionStatus === 'submitted' && (
        <Button
          variant="secondary"
          size="sm"
          disabled={withdrawing}
          onClick={() => {
            loadEditor(t.className);
            withdrawTimetable(t.className, {
              term: t.term,
              academicYear: t.academicYear,
            }).then(() => {
              setEditorStatus('draft');
              toast.success('Withdrawn — back to draft.');
              loadTimetables();
            });
          }}
        >
          Withdraw
        </Button>
      )}
      {['approved', 'rejected', 'published'].includes(t.submissionStatus) && (
        <Button variant="secondary" size="sm" onClick={() => setPreviewTimetable(t)}>
          View
        </Button>
      )}
      {['submitted', 'approved', 'published'].includes(t.submissionStatus) && !t.removalStatus && (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setRemovalTarget(t);
            setRemovalReason('');
          }}
        >
          Request removal
        </Button>
      )}
      {t.removalStatus === 'requested' && (
        <Button variant="secondary" size="sm" onClick={() => handleWithdrawRemoval(t)}>
          Withdraw request
        </Button>
      )}
    </div>
  );

  if (previewTimetable) {
    return (
      <div className="space-y-5 pb-6">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0d6b3b] via-[#0b5b32] to-[#073d24] px-5 py-6 text-white shadow-lg shadow-[#0d6b3b]/10 sm:px-7 sm:py-7">
          <div className="pointer-events-none absolute -right-10 -top-20 h-56 w-56 rounded-full border-[26px] border-white/[0.06]" />
          <div className="pointer-events-none absolute -bottom-24 right-24 h-44 w-44 rounded-full bg-white/[0.04]" />
          <div className="relative">
            <Button
              variant="secondary"
              size="sm"
              className="border-white/20 bg-white/10 text-white hover:bg-white/20"
              onClick={() => setPreviewTimetable(null)}
            >
              <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
              Back to timetables
            </Button>
            <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/65">
                  Weekly schedule
                </p>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {previewTimetable.className}
                </h1>
                <p className="mt-2 flex items-center gap-2 text-sm font-medium text-white/75">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  {previewTimetable.term} · {previewTimetable.academicYear}
                </p>
              </div>
              {renderStatus(previewTimetable.submissionStatus)}
            </div>
          </div>
        </section>

        <section aria-label="Timetable summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            { label: 'Periods scheduled', value: previewPeriodCount, icon: Clock3 },
            { label: 'Days with classes', value: `${previewActiveDays} of 5`, icon: CalendarDays },
            { label: 'Academic term', value: previewTimetable.term, icon: CheckCircle2 },
          ].map(({ label, value, icon: Icon }) => (
            <Card key={label} className="flex min-h-[82px] items-center gap-3 p-3.5 sm:p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-700">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-lg font-extrabold leading-tight text-ink">{value}</p>
                <p className="mt-1 text-[11px] font-semibold text-slate-500">{label}</p>
              </div>
            </Card>
          ))}
        </section>

        <Card className="overflow-hidden p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-ink">Class schedule</h2>
              <p className="mt-1 text-xs text-slate-500">A clear view of lessons across the school week.</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
              Monday – Friday
            </span>
          </div>
          <TimetablePreview
            open
            inline
            days={previewTimetable.days || emptyDays()}
            className={previewTimetable.className}
            term={previewTimetable.term}
            academicYear={previewTimetable.academicYear}
          />
        </Card>
        </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0d6b3b] via-[#0b5b32] to-[#073d24] px-5 py-6 text-white shadow-lg shadow-[#0d6b3b]/10 sm:px-7 sm:py-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/65">Teacher workspace</p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">My timetables</h1>
            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-white/75">
              Build weekly schedules for your classes, submit them for approval, and check their status.
            </p>
          </div>
          {!creating && (
            <Button variant="brand" onClick={startCreate} disabled={loading}>
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Create timetable
            </Button>
          )}
        </div>
      </header>

      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-brand-700" aria-hidden="true" />
          <h2 className="text-sm font-extrabold text-ink">Academic period</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label="Term"
            value={listTerm}
            onChange={(e) => setListTerm(e.target.value)}
          >
            {ACADEMIC_TERMS.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </SelectField>
          <Field
            label="Academic year"
            value={listAcademicYear}
            onChange={(e) => setListAcademicYear(e.target.value)}
            placeholder="2026/2027"
          />
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        {creating ? (
          <div className="flex flex-wrap items-center gap-2">
            <SelectField
              label="Class"
              value={editingClass}
              onChange={(e) => setEditingClass(e.target.value)}
            >
              <option value="">Select a class</option>
              {classes.map((c) => {
                const label = c.className || c.name || c._id;
                return <option key={label} value={label}>{label}</option>;
              })}
            </SelectField>
            <SelectField
              label="Term"
              value={editorTerm}
              onChange={(e) => setEditorTerm(e.target.value)}
            >
              {ACADEMIC_TERMS.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </SelectField>
            <Field
              label="Academic year"
              value={editorAcademicYear}
              onChange={(e) => setEditorAcademicYear(e.target.value)}
              placeholder="2026/2027"
            />
            <Button
              variant="brand"
              disabled={!editingClass || !editorAcademicYear || loading}
              onClick={() =>
                loadEditor(editingClass, {
                  term: editorTerm,
                  academicYear: editorAcademicYear,
                })
              }
            >
              Create
            </Button>
            <Button variant="secondary" onClick={closeEditor}>
              Cancel
            </Button>
          </div>
        ) : (
          <p className="text-sm font-semibold text-slate-500">Choose a class, term and year to start a new timetable.</p>
        )}
      </div>

      {loading ? (
        <Card className="flex items-center gap-3 p-6 text-sm font-semibold text-slate-500">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-brand-700" aria-hidden="true" />
          Loading timetables…
        </Card>
      ) : timetables.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No timetables yet"
          description="Create a timetable for one of your classes to get started."
        />
      ) : (
        <div className="space-y-4">
          <section aria-label="Timetable overview" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Total', value: counts.total, icon: CalendarDays, tone: 'bg-slate-100 text-slate-700' },
              { label: 'Drafts', value: counts.draft, icon: Clock3, tone: 'bg-amber-50 text-amber-700' },
              { label: 'In review', value: counts.submitted, icon: Clock3, tone: 'bg-amber-50 text-amber-700' },
              { label: 'Approved', value: counts.approved + counts.published, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700' },
            ].map(({ label, value, icon: Icon, tone }) => (
              <Card key={label} className="flex items-center gap-3 p-3.5 sm:p-4">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xl font-extrabold leading-none text-ink">{value}</p>
                  <p className="mt-1 text-[11px] font-semibold text-slate-500">{label}</p>
                </div>
              </Card>
            ))}
          </section>

          <Card className="p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-ink">Class timetables</h2>
                <p className="mt-1 text-xs text-slate-500">{visibleTimetables.length} of {timetables.length} schedules</p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <label className="relative block sm:min-w-56">
                  <span className="sr-only">Search by class</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search classes"
                    className="min-h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-brand-700/40 focus:ring-2 focus:ring-brand-700/10"
                  />
                </label>
                <label>
                  <span className="sr-only">Filter by status</span>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 outline-none focus:border-brand-700/40 focus:ring-2 focus:ring-brand-700/10 sm:w-auto"
                  >
                    <option value="all">All statuses</option>
                    {Object.entries(STATUS_LABEL).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {visibleTimetables.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center">
                <Search className="mx-auto h-5 w-5 text-slate-400" aria-hidden="true" />
                <p className="mt-2 text-sm font-bold text-slate-700">No matching timetables</p>
                <p className="mt-1 text-xs text-slate-500">Try another class name or status filter.</p>
              </div>
            ) : (
              <>
                <ul className="mt-4 space-y-3 md:hidden">
                  {visibleTimetables.map((t) => (
                    <li key={`${t.className}|${t.term}|${t.academicYear}`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-base font-extrabold text-ink">{t.className}</h3>
                          <p className="mt-1 text-xs font-medium text-slate-500">{t.term} · {t.academicYear}</p>
                        </div>
                        {renderStatus(t.submissionStatus)}
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span>Updated {t.updatedAt ? new Date(t.updatedAt).toLocaleDateString() : '—'}</span>
                        {t.removalStatus === 'requested' && (
                          <span className="rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-800">Removal pending</span>
                        )}
                      </div>
                      {t.submissionStatus === 'rejected' && t.rejectionReason && (
                        <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{t.rejectionReason}</p>
                      )}
                      <div className="mt-4 border-t border-slate-100 pt-3">{renderActions(t)}</div>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full min-w-[700px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="pb-3 text-[12.5px] font-semibold text-slate-500">
                  Class
                </th>
                <th className="pb-3 text-[12.5px] font-semibold text-slate-500">
                  Term / year
                </th>
                <th className="pb-3 text-[12.5px] font-semibold text-slate-500">
                  Status
                </th>
                <th className="pb-3 text-[12.5px] font-semibold text-slate-500">
                  Updated
                </th>
                <th className="pb-3 text-[12.5px] font-semibold text-slate-500 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleTimetables.map((t) => (
                <tr
                  key={`${t.className}|${t.term}|${t.academicYear}`}
                  className="border-b border-slate-100"
                >
                  <td className="py-3 text-[13px] font-semibold text-ink">
                    {t.className}
                  </td>
                  <td className="py-3 text-[12.5px] text-slate-600">
                    {t.term} / {t.academicYear}
                  </td>
                  <td className="py-3">
                    {renderStatus(t.submissionStatus)}
                    {t.removalStatus === 'requested' && (
                      <span className="ml-1 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold text-amber-700 bg-amber-100">
                        Removal pending
                      </span>
                    )}
                    {t.submissionStatus === 'rejected' && t.rejectionReason && (
                      <span className="mt-1 block max-w-[220px] text-[11px] font-semibold text-rose-700">
                        {t.rejectionReason}
                      </span>
                    )}
                  </td>
                  <td className="py-3 text-[12.5px] text-slate-500">
                    {t.updatedAt ? new Date(t.updatedAt).toLocaleDateString() : '-'}
                  </td>
                  <td className="py-3 text-right">
                    <div className="flex flex-wrap gap-1 justify-end">
                      {renderActions(t)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {editingClass && (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[15px] font-extrabold text-ink">
              {editingClass} — timetable
            </h3>
            <Button variant="secondary" size="sm" onClick={closeEditor}>
              Done
            </Button>
          </div>
          <TimetableGridEditor
            key={`${editingClass}|${editorVersion}`}
            initialDays={editorDays}
            className={editingClass}
            term={editorTerm}
            academicYear={editorAcademicYear}
            status={editorStatus}
            editable={canEditEditor}
            saving={editorLoading || saving}
            onSaveDraft={handleSaveDraft}
            showImport
            onImportFile={(file) => {
              setImporting(true);
              return importTimetable(file, {
                className: editingClass,
                term: editorTerm,
                academicYear: editorAcademicYear,
                status: 'draft',
              })
                .then(async () => {
                  toast.success('Timetable imported from file.');
                  try {
                    const result = await fetchMyTimetable(editingClass, {
                      term: editorTerm,
                      academicYear: editorAcademicYear,
                    });
                    const found = result?.data;
                    if (found) {
                      setEditorDays({ ...emptyDays(), ...(found.days || {}) });
                      setEditorStatus(found.submissionStatus || 'draft');
                      setEditorVersion((v) => v + 1);
                    }
                  } catch {
                    // Fall back to reloading from the list.
                  }
                  loadTimetables();
                })
                .catch((error) => {
                  toast.error(error?.message || 'Could not import the timetable.');
                })
                .finally(() => setImporting(false));
             }}
             allowedSubjects={classes.find((c) => c.className === editingClass)?.subjects || []}
             importing={importing}
            />
            <div className="flex flex-wrap gap-2 mt-3">
             {editorStatus === 'draft' && canEditEditor && hasEditorPeriods && (
              <Button
                variant="brand"
                disabled={submitting}
                onClick={handleSubmit}
              >
                {submitting ? 'Submitting…' : 'Submit for approval'}
              </Button>
            )}
            {editorStatus === 'submitted' && (
              <Button
                variant="secondary"
                disabled={withdrawing}
                onClick={handleWithdraw}
              >
                {withdrawing ? 'Withdrawing…' : 'Withdraw'}
              </Button>
            )}
            {editorStatus === 'rejected' && canEditEditor && (
              <div className="w-full rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5">
                <p className="text-[12.5px] text-rose-700 font-semibold">
                  Returned by the administrator — edit and resubmit.
                </p>
                {editorRejectionReason && (
                  <p className="mt-1 text-[12.5px] text-rose-700">
                    <span className="font-bold">Reason: </span>
                    {editorRejectionReason}
                  </p>
                )}
              </div>
            )}
            {editorStatus === 'approved' && (
              <p className="text-[12.5px] text-emerald-700 font-semibold">
                Approved by the administrator — awaiting publication.
              </p>
            )}
            {editorStatus === 'published' && (
              <p className="text-[12.5px] text-emerald-700 font-semibold">
                Published — teachers and parents can see this timetable.
              </p>
            )}
            {editorRemovalStatus === 'requested' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleWithdrawRemoval({
                  className: editingClass,
                  term: editorTerm,
                  academicYear: editorAcademicYear,
                })}
              >
                Withdraw Removal Request
              </Button>
            )}
            {(editorStatus === 'submitted' || editorStatus === 'approved' || editorStatus === 'published') &&
              editorRemovalStatus !== 'requested' && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const found = timetables.find((t) => t.className === editingClass);
                    setRemovalTarget(found || {
                      className: editingClass,
                      term: editorTerm,
                      academicYear: editorAcademicYear,
                    });
                    setRemovalReason('');
                  }}
                >
                  Request Removal
                </Button>
              )}
          </div>
         </Card>
       )}

       <TimetablePreview
         open={Boolean(previewTimetable)}
         onClose={() => setPreviewTimetable(null)}
         days={previewTimetable?.days || emptyDays()}
         className={previewTimetable?.className || ''}
         term={previewTimetable?.term || ''}
         academicYear={previewTimetable?.academicYear || ''}
       />

       <Modal
        open={!!removalTarget}
        onClose={() => setRemovalTarget(null)}
        title="Request Timetable Removal"
      >
        <div className="space-4">
          <p className="text-sm text-slate-600">
            Request removal of the timetable for <strong>{removalTarget?.className}</strong> ({removalTarget?.term}, {removalTarget?.academicYear}).
          </p>
          <p className="text-[12px] text-slate-500">
            Provide a reason (minimum 10 characters):
          </p>
          <textarea
            value={removalReason}
            onChange={(e) => setRemovalReason(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            rows={3}
            placeholder="e.g. The timetable is outdated and no longer reflects the current schedule."
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setRemovalTarget(null);
                setRemovalReason('');
              }}
              className="px-4 py-2 text-sm text-slate-600"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleRequestRemoval}
              className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-bold text-white"
            >
              Submit Request
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Timetables;
