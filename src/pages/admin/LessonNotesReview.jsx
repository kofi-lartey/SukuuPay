import React, { useCallback, useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchReviewQueue,
  fetchReviewPlan,
  approvePlan,
  returnPlan,
} from '../../services/lessonPlan/review.js';
import { fetchTermsForAdmin as fetchTerms } from '../../services/lessonPlan/terms.js';
import { listTeachers } from '../../services/admin/academic.js';
import { useToast } from '../../hooks/useToast';
import { ACADEMICS_ROUTES } from '../../utils/constants.js';

const STATUS_LABELS = {
  SUBMITTED: 'Submitted',
  APPROVED: 'Approved',
  RETURNED: 'Returned',
  DRAFT: 'Draft',
};

const TILES = [
  { key: 'SUBMITTED', label: 'Waiting for review', border: '#2f55b5' },
  { key: 'APPROVED', label: 'Approved', border: '#0d6b3b' },
  { key: 'RETURNED', label: 'Returned', border: '#b3321f' },
  { key: 'DRAFT', label: 'In draft', border: '#d9a400' },
  { key: 'NONE', label: 'Not started', border: '#5b655e' },
];

const STATUS_BG = {
  SUBMITTED: 'bg-[#e0e8fa] text-[#2f55b5]',
  APPROVED: 'bg-[#dcf1e4] text-[#0d6b3b]',
  RETURNED: 'bg-[#f8dad3] text-[#b3321f]',
  DRAFT: 'bg-[#fcefc4] text-[#7a5b00]',
  NONE: 'bg-[#eae6de] text-[#5b655e]',
};

const plainText = (value = '') => String(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

const LessonNotesReview = () => {
  const toast = useToast();
  const [weekNumber, setWeekNumber] = useState(1);
  const [statusFilter, setStatusFilter] = useState('all');
  const [teacherFilter, setTeacherFilter] = useState('all');
  const [plans, setPlans] = useState([]);
  const [allTeachers, setAllTeachers] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [selectedPlanLoading, setSelectedPlanLoading] = useState(false);
  const [selectedPlanError, setSelectedPlanError] = useState('');
  const [loading, setLoading] = useState(true);
  const [terms, setTerms] = useState([]);
  const [termId, setTermId] = useState('');
  const [termsLoading, setTermsLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [pendingAction, setPendingAction] = useState(null);
  const [teachersLoading, setTeachersLoading] = useState(true);
  const activeTerm = terms.find((term) => term._id === termId);

  useEffect(() => {
    let cancelled = false;

    listTeachers()
      .then((teacherList) => {
        if (cancelled) return;
        setAllTeachers(
          teacherList
            .filter((teacher) => teacher.id)
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      })
      .catch((error) => {
        if (!cancelled) toast.error(error.message || 'Teachers could not be loaded.');
      })
      .finally(() => {
        if (!cancelled) setTeachersLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [toast]);

  useEffect(() => {
    let cancelled = false;

    const loadTerms = async () => {
      setTermsLoading(true);
      try {
        const tRes = await fetchTerms();
        const termList = Array.isArray(tRes?.data)
          ? tRes.data
          : Array.isArray(tRes?.terms)
            ? tRes.terms
            : Array.isArray(tRes)
              ? tRes
              : [];
        if (cancelled) return;
        setTerms(termList);
        const current = termList.find((t) => t.isCurrent) || termList[0] || null;
        if (current) {
          setTermId(current._id);
        } else {
          setPageError('No academic term is available for this school.');
          setLoading(false);
        }
      } catch (error) {
        if (!cancelled) {
          setPageError(error.message || 'Failed to load academic terms.');
          setLoading(false);
        }
      } finally {
        if (!cancelled) setTermsLoading(false);
      }
    };

    loadTerms();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadQueue = useCallback(async () => {
    if (!termId) return;
    setLoading(true);
    setPageError('');
    try {
      const pRes = await fetchReviewQueue({
        termId,
        weekNumber,
        status: statusFilter === 'all' ? undefined : statusFilter,
      });
      const rows = Array.isArray(pRes?.data?.plans)
        ? pRes.data.plans
        : (Array.isArray(pRes?.plans) ? pRes.plans : (Array.isArray(pRes?.data) ? pRes.data : []));
      setPlans(rows);
    } catch (error) {
      setPageError(error.message || 'Failed to load review queue');
    } finally {
      setLoading(false);
    }
  }, [termId, weekNumber, statusFilter]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const counts = useMemo(() => {
    const c = { SUBMITTED: 0, APPROVED: 0, RETURNED: 0, DRAFT: 0, NONE: 0 };
    for (const p of plans) {
      const s = p.status || 'NONE';
      if (c[s] !== undefined) c[s] += 1;
    }
    return c;
  }, [plans]);

  const filtered = useMemo(() => {
    return plans.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      const planTeacherId =
        typeof p.teacherId === 'object' && p.teacherId !== null
          ? p.teacherId._id
          : p.teacherId;
      if (teacherFilter !== 'all' && String(planTeacherId) !== teacherFilter) return false;
      return true;
    });
  }, [plans, statusFilter, teacherFilter]);

  const selectRow = useCallback(async (plan) => {
    setSelectedPlanId(plan._id);
    setSelectedPlan(plan);
    setSelectedPlanLoading(true);
    setSelectedPlanError('');
    try {
      const detail = await fetchReviewPlan(plan._id);
      const payload = detail?.data ?? detail;
      const fullPlan = payload?.plan ?? payload;
      setSelectedPlan({
        ...fullPlan,
        ...plan,
        lessons: payload?.lessons ?? plan.lessons ?? [],
      });
    } catch (error) {
      setSelectedPlanError(error.message || 'Failed to load lesson plan.');
    } finally {
      setSelectedPlanLoading(false);
    }
  }, []);

  const handleApprove = useCallback(async () => {
    if (!selectedPlan?._id) return;
    setPendingAction('approve');
    setCommentInput('');
  }, [selectedPlan]);

  const handleReturn = useCallback(async () => {
    if (!selectedPlan?._id) return;
    setPendingAction('return');
    setCommentInput('');
  }, [selectedPlan]);

  const confirmAction = useCallback(async () => {
    if (!selectedPlan?._id || !pendingAction) return;
    try {
      if (pendingAction === 'approve') {
        await approvePlan(selectedPlan._id, { comment: commentInput || '' });
        toast.success('Plan approved');
      } else if (pendingAction === 'return') {
        if (!commentInput || commentInput.trim() === '') {
          toast.error('A return comment is required');
          return;
        }
        await returnPlan(selectedPlan._id, { comment: commentInput });
        toast.success('Plan returned to teacher');
      }
      setSelectedPlan(null);
      setSelectedPlanId(null);
      setPendingAction(null);
      setCommentInput('');
      loadQueue();
    } catch (error) {
      toast.error(error.message || 'Failed to update plan');
    }
  }, [selectedPlan, pendingAction, commentInput, toast, loadQueue]);

  const handleRemind = useCallback((plan) => {
    toast.success(`Reminder sent to ${plan.teacherId?.name || 'the teacher'}`);
  }, [toast]);

  const statusPill = (status) => {
    const label = STATUS_LABELS[status] || status;
    const bg = STATUS_BG[status] || STATUS_BG.NONE;
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider ${bg}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
        {label}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-3 border-[#d8d2c6] border-t-[#0d6b3b] rounded-full animate-spin" />
          <p className="text-[13px] text-[#5b655e]">Loading review queue…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 text-[#1c2420]">
      <header className="overflow-hidden rounded-3xl border border-[#e5e9e3] bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-5 bg-gradient-to-br from-[#0d6b3b] to-[#084d2a] px-5 py-6 text-white sm:flex-row sm:items-center sm:px-7">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/70">Academic workspace · Lesson notes</p>
            <h1 className="mt-2 font-bitter text-2xl font-bold tracking-tight sm:text-3xl">Lesson Notes</h1>
            <p className="mt-1 max-w-2xl text-sm text-white/75">
              Review weekly plans, filter by teacher and status, and provide clear feedback.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
          <select
            value={termId}
            onChange={(e) => setTermId(e.target.value)}
            disabled={termsLoading || terms.length === 0}
            aria-label="Select academic term"
            className="min-w-[170px] rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-sm font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] [&>option]:text-[#1c2420]"
          >
            {termsLoading && <option value="">Loading terms…</option>}
            {!termsLoading && terms.length === 0 && <option value="">No term</option>}
            {terms.map((term) => (
              <option key={term._id} value={term._id}>
                {term.year} · Term {term.number}
                {term.isCurrent ? ' (current)' : ''}
              </option>
            ))}
          </select>
          <select
            value={weekNumber}
            onChange={(e) => setWeekNumber(Number(e.target.value))}
            aria-label="Select review week"
            className="min-w-[125px] rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-sm font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] [&>option]:text-[#1c2420]"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((n) => (
              <option key={n} value={n}>Week {n}</option>
            ))}
          </select>
          </div>
        </div>
      </header>

      {activeTerm && !activeTerm.weeks?.length && (
        <p className="rounded-2xl border border-[#e6d9ac] bg-[#fff9e8] px-4 py-3 text-sm text-[#69551b]">
          {activeTerm.year} · Term {activeTerm.number} is selected from the school calendar.
          {' '}<Link
            to={ACADEMICS_ROUTES.lessonNotesTerms}
            className="font-semibold text-[#0d6b3b] underline underline-offset-2"
          >
            Configure its week dates
          </Link>
          {' '}to complete the lesson-note calendar.
        </p>
      )}

      {pageError && (
        <div role="alert" className="rounded-2xl border border-[#f0d7d2] bg-[#fff5f2] p-4 text-sm text-[#a84032]">
          {pageError}
        </div>
      )}

      <section aria-label="Lesson note totals" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {TILES.map((tile) => {
          const count = counts[tile.key] || 0;
          const isActive = statusFilter === tile.key;
          return (
            <div
              key={tile.key}
              className={`rounded-2xl border bg-white p-4 shadow-sm transition ${isActive ? 'border-[#0d6b3b] ring-2 ring-[#0d6b3b]/10' : 'border-[#e5e9e3]'}`}
            >
              <span className="block font-bitter text-3xl font-bold text-[#1c2420]">{count}</span>
              <span className="mt-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#657168]">{tile.label}</span>
            </div>
          );
        })}
      </section>

      {/* Split: table + detail */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
        <section className="space-y-4 xl:col-span-5">
          {/* Filters */}
          <div className="rounded-2xl border border-[#e5e9e3] bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#829087]">Status</span>
              {['all', 'SUBMITTED', 'RETURNED', 'APPROVED', 'DRAFT'].map((s) => {
                const active = statusFilter === s;
                return (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    aria-pressed={active}
                    aria-label={`Filter by ${STATUS_LABELS[s] || s}`}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] ${
                      active
                        ? 'bg-[#0d6b3b] text-white'
                        : 'bg-[#f3f6f2] text-[#5b655e] hover:bg-[#e8eee8]'
                    }`}
                  >
                    {s === 'all' ? 'All' : STATUS_LABELS[s] || s}
                  </button>
                );
              })}
              <select
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
                disabled={teachersLoading}
                aria-label="Filter by teacher"
                className="ml-auto min-w-[170px] rounded-xl border border-[#dce4dc] bg-white px-3 py-2.5 text-sm text-[#1c2420] outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
              >
                <option value="all">{teachersLoading ? 'Loading teachers…' : 'All teachers'}</option>
                {allTeachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-hidden rounded-2xl border border-[#e5e9e3] bg-white shadow-sm">
            <div className="border-b border-[#e8ece6] px-4 py-3">
              <h2 className="text-sm font-bold text-[#26342b]">Plans for Week {weekNumber}</h2>
              <p className="mt-0.5 text-xs text-[#829087]">{filtered.length} matching {filtered.length === 1 ? 'plan' : 'plans'}</p>
            </div>
            <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead>
                <tr className="bg-[#f7f9f6] text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#657168]">
                  <th className="px-4 py-3">Teacher</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-sm text-[#657168]">
                      No lesson plans match these filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((p) => {
                    const status = p.status || 'NONE';
                    const isSelected = selectedPlanId === p._id;
                    return (
                      <tr
                        key={p._id}
                        onClick={() => selectRow(p)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') selectRow(p);
                        }}
                        tabIndex={0}
                        role="button"
                        aria-label={`View plan for ${p.teacherId?.name || 'Unknown teacher'} — ${p.classId?.className || '—'} — ${p.subjectId?.name || '—'} — ${STATUS_LABELS[status] || status}`}
                        aria-selected={isSelected}
                        className={`cursor-pointer group transition-colors ${
                          isSelected
                            ? 'bg-[#e0e8fa]'
                            : 'hover:bg-[#f7faf6]'
                        }`}
                      >
                        <td className="border-t border-[#eef1ed] px-4 py-3">
                          <div className="font-bold text-[#26342b]">{p.teacherId?.name || 'Unknown teacher'}</div>
                          <div className="mt-0.5 text-[11px] text-[#829087]">{p.teacherId?.role || 'Teacher'}</div>
                        </td>
                        <td className="border-t border-[#eef1ed] px-4 py-3 font-semibold text-[#34443a]">{p.classId?.className || '—'}</td>
                        <td className="border-t border-[#eef1ed] px-4 py-3 text-[#34443a]">{p.subjectId?.name || '—'}</td>
                        <td className="border-t border-[#eef1ed] px-4 py-3">{statusPill(status)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
          </div>
        </section>

        <section className="xl:col-span-7">
          {selectedPlan ? (
            <div className="space-y-4 rounded-2xl border border-[#e5e9e3] bg-white p-4 shadow-sm sm:p-5">
              {selectedPlanLoading && (
                <div role="status" className="rounded-xl border border-[#e5e9e3] bg-[#f7f9f6] px-3 py-2 text-sm text-[#657168]">
                  Loading plan…
                </div>
              )}
              {selectedPlanError && (
                <div role="alert" className="rounded-xl border border-[#f0d7d2] bg-[#fff5f2] px-3 py-2 text-sm text-[#a84032]">
                  {selectedPlanError}
                </div>
              )}

              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e8ece6] pb-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#829087]">Selected lesson plan</p>
                  <h3 className="mt-1 font-bitter text-xl font-bold text-[#26342b]">
                    {selectedPlan.classId?.className} · {selectedPlan.subjectId?.name}
                  </h3>
                  <p className="mt-1 text-sm text-[#657168]">
                    {selectedPlan.teacherId?.name} · Week {selectedPlan.weekNumber}
                  </p>
                </div>
                {statusPill(selectedPlan.status || 'DRAFT')}
              </div>

              {selectedPlan.status === 'RETURNED' && selectedPlan.reviewComment && (
                <div role="status" className="rounded-xl border border-[#f0d7d2] bg-[#fff5f2] px-4 py-3 text-sm text-[#a84032]">
                  Returned: {selectedPlan.reviewComment}
                </div>
              )}
              {selectedPlan.status === 'APPROVED' && (
                <div role="status" className="rounded-xl border border-[#cce6d3] bg-[#f0f8f2] px-4 py-3 text-sm text-[#245337]">
                  Approved. {selectedPlan.reviewComment || ''}
                </div>
              )}
              {selectedPlan.status === 'DRAFT' && (
                <p className="rounded-xl border border-[#e5e9e3] bg-[#f7f9f6] px-4 py-3 text-xs text-[#657168]">Still a draft — read only.</p>
              )}

              <div className="space-y-4">
                {selectedPlan.lessons && selectedPlan.lessons.length ? (
                  selectedPlan.lessons.map((lesson, i) => (
                    <article key={lesson.day || i} className="overflow-hidden rounded-2xl border border-[#e5e9e3]">
                      <h4 className="border-b border-[#e8ece6] bg-[#f7f9f6] px-4 py-3 font-bitter text-sm font-bold text-[#26342b]">
                        {lesson.day}
                      </h4>
                      <div className="grid gap-3 p-3 sm:grid-cols-2">
                      <table className="w-full border-collapse text-xs">
                        <tbody>
                          <tr>
                            <th scope="row" className="w-[36%] border-b border-[#eef1ed] bg-[#f7f9f6] px-3 py-2 text-left font-bold text-[#657168]">
                              Strand
                            </th>
                            <td className="border-b border-[#eef1ed] px-3 py-2 text-[#34443a]">{lesson.strand || '—'}</td>
                          </tr>
                          <tr>
                            <th scope="row" className="border-b border-[#eef1ed] bg-[#f7f9f6] px-3 py-2 text-left font-bold text-[#657168]">
                              Sub strand
                            </th>
                            <td className="border-b border-[#eef1ed] px-3 py-2 text-[#34443a]">{lesson.subStrand || '—'}</td>
                          </tr>
                          <tr>
                            <th scope="row" className="border-b border-[#eef1ed] bg-[#f7f9f6] px-3 py-2 text-left font-bold text-[#657168]">
                              Content standard
                            </th>
                            <td className="border-b border-[#eef1ed] px-3 py-2 text-[#34443a]">{lesson.contentStandard || '—'}</td>
                          </tr>
                          <tr>
                            <th scope="row" className="bg-[#f7f9f6] px-3 py-2 text-left font-bold text-[#657168]">
                              Indicator
                            </th>
                            <td className="px-3 py-2 text-[#34443a]">{lesson.indicator || '—'}</td>
                          </tr>
                        </tbody>
                      </table>
                      <table className="w-full border-collapse text-xs">
                        <tbody>
                          <tr>
                            <th scope="row" className="border-b border-[#eef1ed] bg-[#f7f9f6] px-3 py-2 text-left font-bold text-[#657168]">
                              Performance indicator
                            </th>
                            <td className="border-b border-[#eef1ed] px-3 py-2 text-[#34443a]">{lesson.performanceIndicator || '—'}</td>
                          </tr>
                          <tr>
                            <th scope="row" className="border-b border-[#eef1ed] bg-[#f7f9f6] px-3 py-2 text-left font-bold text-[#657168]">
                              Core competencies
                            </th>
                            <td className="border-b border-[#eef1ed] px-3 py-2 text-[#34443a]">{lesson.coreCompetencies || '—'}</td>
                          </tr>
                          <tr>
                            <th scope="row" className="border-b border-[#eef1ed] bg-[#f7f9f6] px-3 py-2 text-left font-bold text-[#657168]">
                              References
                            </th>
                            <td className="border-b border-[#eef1ed] px-3 py-2 text-[#34443a]">{lesson.references || '—'}</td>
                          </tr>
                          <tr>
                            <th scope="row" className="bg-[#f7f9f6] px-3 py-2 text-left font-bold text-[#657168]">
                              Keywords
                            </th>
                            <td className="px-3 py-2 text-[#34443a]">{lesson.keywords || '—'}</td>
                          </tr>
                        </tbody>
                      </table>
                      </div>
                      <div className="grid gap-3 p-3 pt-0 xl:grid-cols-3">
                        {[
                          { key: 'phase1Html', label: 'Starter', duration: '10 mins', resources: 'phase1Resources' },
                          { key: 'phase2Html', label: 'New Learning', duration: '40 mins', resources: 'phase2Resources' },
                          { key: 'phase3Html', label: 'Reflection', duration: '10 mins', resources: 'phase3Resources' },
                        ].map((phase) => (
                          <section key={phase.key} className="overflow-hidden rounded-xl border border-[#e5e9e3]">
                            <div className="flex items-center justify-between border-b border-[#e8ece6] bg-[#fbfcfa] px-3 py-2.5">
                              <h5 className="text-xs font-bold text-[#26342b]">{phase.label}</h5>
                              <span className="rounded-full bg-[#eaf3ea] px-2 py-1 text-[10px] font-bold text-[#0d6b3b]">{phase.duration}</span>
                            </div>
                            <div className="min-h-20 px-3 py-3 text-xs leading-5 text-[#34443a]">
                              {plainText(lesson[phase.key]) || 'Not filled in'}
                            </div>
                            <div className="border-t border-[#e8ece6] bg-[#fbfcfa] px-3 py-2.5 text-[11px] text-[#657168]">
                              <span className="font-bold">Resources:</span> {lesson[phase.resources] || '—'}
                            </div>
                          </section>
                        ))}
                      </div>
                    </article>
                  ))
                ) : (
                  <p className="text-[#5b655e] text-sm">No lessons in this plan.</p>
                )}
              </div>

              {selectedPlan.status === 'SUBMITTED' && (
                <div className="flex gap-3 pt-4">
                  <button
                    onClick={handleApprove}
                    className="flex-1 bg-[#0d6b3b] text-white px-5 py-2.5 rounded text-sm font-semibold hover:bg-[#0a5a2e] focus-visible:ring-2 focus-visible:ring-[#d9a400]"
                  >
                    Approve
                  </button>
                  <button
                    onClick={handleReturn}
                    className="flex-1 bg-[#b3321f] text-white px-5 py-2.5 rounded text-sm font-semibold hover:bg-[#9a2b1a] focus-visible:ring-2 focus-visible:ring-[#d9a400]"
                  >
                    Return for changes
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#d8e1d8] bg-white p-10 text-center shadow-sm">
              <h3 className="text-sm font-bold text-[#26342b]">Review a lesson plan</h3>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#657168]">Select a plan from the table to read the weekly details and approve it or return it with feedback.</p>
            </div>
          )}
        </section>
      </div>

      {/* Comment modal for approve/return actions */}
      {pendingAction && selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            className="fixed inset-0 cursor-default bg-[#142019]/50 backdrop-blur-sm"
            onClick={() => setPendingAction(null)}
            aria-label="Close review dialog"
          />
          <div role="dialog" aria-modal="true" aria-labelledby="review-action-title" className="relative w-full max-w-md rounded-3xl border border-[#e5e9e3] bg-white p-6 shadow-2xl">
            <h3 id="review-action-title" className="mb-2 font-bitter text-xl font-bold text-[#26342b]">
              {pendingAction === 'approve' ? 'Approve Lesson Note' : 'Return Lesson Note'}
            </h3>
            <p className="mb-5 text-sm text-[#657168]">
              {selectedPlan.classId?.className} · {selectedPlan.subjectId?.name} · Week {selectedPlan.weekNumber}
            </p>
            <div className="mb-4">
              <label className="mb-2 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#657168]">
                Comment to teacher
              </label>
              <textarea
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                rows={4}
                className="w-full rounded-xl border border-[#dce4dc] bg-[#fbfcfa] px-3 py-3 text-sm text-[#1c2420] outline-none focus-visible:border-[#0d6b3b]/50 focus-visible:ring-2 focus-visible:ring-[#0d6b3b]/10"
                placeholder={pendingAction === 'approve' ? 'Optional comment…' : 'Explain what needs to change…'}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="rounded-xl border border-[#dce4dc] bg-white px-4 py-2.5 text-sm font-bold text-[#657168] transition hover:bg-[#f3f6f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAction}
                disabled={pendingAction === 'return' && !commentInput.trim()}
                className={`rounded-xl px-5 py-2.5 text-sm font-bold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-50 ${pendingAction === 'approve' ? 'bg-[#0d6b3b] hover:bg-[#0a5a2e]' : 'bg-[#b3321f] hover:bg-[#9a2b1a]'}`}
              >
                {pendingAction === 'approve' ? 'Approve' : 'Return'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LessonNotesReview;
