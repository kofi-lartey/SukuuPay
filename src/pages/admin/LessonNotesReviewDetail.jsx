import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle, Download, Info, LoaderCircle } from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import { fetchReviewPlan, approvePlan, returnPlan, downloadPlanPdf } from '../../services/lessonPlan/review';
import { ACADEMICS_ROUTES } from '../../utils/constants';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const PHASES = [
  { key: 'phase1Html', label: 'Starter', duration: '10 mins', resourcesKey: 'phase1Resources' },
  { key: 'phase2Html', label: 'New Learning', duration: '40 mins', resourcesKey: 'phase2Resources' },
  { key: 'phase3Html', label: 'Reflection', duration: '10 mins', resourcesKey: 'phase3Resources' },
];

const HEADER_GROUPS = [
  {
    label: 'Lesson details',
    fields: ['Week ending', 'Day', 'Subject', 'Duration', 'Class', 'Class size'],
  },
  {
    label: 'Curriculum alignment',
    fields: [
      'Strand',
      'Sub strand',
      'Content standard',
      'Indicator',
      'Lesson (1 of 2)',
      'Performance indicator',
      'Core competencies',
      'References',
      'Keywords',
    ],
  },
];

const FIELD_KEY = {
  'Week ending': 'weekNumber',
  Day: 'day',
  Subject: 'subjectId',
  Duration: 'duration',
  Strand: 'strand',
  Class: 'className',
  'Class size': 'classSize',
  'Sub strand': 'subStrand',
  'Content standard': 'contentStandard',
  Indicator: 'indicator',
  'Lesson (1 of 2)': 'lessonNo',
  'Performance indicator': 'performanceIndicator',
  'Core competencies': 'coreCompetencies',
  References: 'references',
  Keywords: 'keywords',
};

const STATUS_LABELS = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  APPROVED: 'Approved',
  RETURNED: 'Returned',
};

const STATUS_TONES = {
  DRAFT: { border: 'border-[#6b7280]/20', bg: 'bg-[#e5e7eb]', text: 'text-[#4b5563]' },
  SUBMITTED: { border: 'border-[#2f55b5]/20', bg: 'bg-[#e0e8fa]', text: 'text-[#2f55b5]' },
  APPROVED: { border: 'border-[#0d6b3b]/20', bg: 'bg-[#dcf1e4]', text: 'text-[#0d6b3b]' },
  RETURNED: { border: 'border-[#b3321f]/20', bg: 'bg-[#f8dad3]', text: 'text-[#b3321f]' },
};

const stripHtml = (html = '') =>
  String(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Read-only view: the board was saved as JSON in the editor, so here we just
 * surface the image URLs it references, or a placeholder when there are none.
 */
const boardImageUrls = (boardJson) => {
  if (!boardJson) return [];
  try {
    const parsed = typeof boardJson === 'string' ? JSON.parse(boardJson) : boardJson;
    const items = Array.isArray(parsed) ? parsed : [parsed];
    return items.filter((item) => item && item.type === 'image' && item.src).map((item) => item.src);
  } catch {
    return [];
  }
};

const headerValue = (plan, lesson, field) => {
  const key = FIELD_KEY[field];
  if (key === 'weekNumber') return plan.weekNumber;
  if (key === 'day') return lesson.day;
  if (key === 'subjectId') return plan.subjectId;
  if (key === 'className') return plan.className;
  if (key === 'classSize') return plan.classSize;
  return lesson?.[key];
};

const LessonNotesReviewDetail = () => {
  const { planId } = useParams();
  const navigate = useNavigate();
  const { success, error: toastError } = useToast();

  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [comment, setComment] = useState('');
  const [returnError, setReturnError] = useState(null);

  const goBack = () => navigate(ACADEMICS_ROUTES.lessonNotesReview);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchReviewPlan(planId)
      .then((data) => {
        if (cancelled) return;
        const payload = data?.data ?? data;
        const fullPlan = payload?.plan ?? payload;
        if (!fullPlan) {
          setError('Lesson plan not found.');
          return;
        }
        setPlan({
          ...fullPlan,
          className: fullPlan.classId?.className || fullPlan.className,
          subjectId: fullPlan.subjectId?.name || fullPlan.subjectId,
          teacherName: fullPlan.teacherId?.name || fullPlan.teacherName,
          lessons: payload?.lessons ?? fullPlan.lessons ?? [],
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || 'The lesson plan could not be loaded.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [planId]);

  const handleApprove = async () => {
    setReturnError(null);
    setSubmitting(true);
    try {
      await approvePlan(planId, { comment });
      success('Plan approved.');
      goBack();
    } catch (err) {
      toastError(err?.message || 'The plan could not be approved.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturn = async () => {
    if (!comment.trim()) {
      setReturnError('A comment is required before returning a plan for changes.');
      return;
    }
    setReturnError(null);
    setSubmitting(true);
    try {
      await returnPlan(planId, { comment });
      success('Plan returned to the teacher.');
      goBack();
    } catch (err) {
      toastError(err?.message || 'The plan could not be returned.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    setSubmitting(true);
    try {
      const blob = await downloadPlanPdf(planId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const subject = String(plan?.subjectId || 'lesson-plan').replace(/\s+/g, '_');
      a.download = `lesson-plan-${subject}-week-${plan?.weekNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      success('PDF downloaded.');
    } catch (err) {
      toastError(err?.message || 'The PDF could not be downloaded.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBanner = () => {
    const status = plan?.status;
    if (status === 'APPROVED') {
      return (
        <div role="status" className="mb-4 flex items-start gap-3 rounded-2xl border border-[#cce6d3] bg-[#f0f8f2] px-4 py-3 text-sm text-[#245337]">
          <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#0d6b3b]" aria-hidden="true" />
          <p>Approved. {plan.reviewComment ? ` ${plan.reviewComment}` : ''}</p>
        </div>
      );
    }
    if (status === 'RETURNED') {
      return (
        <div role="status" className="mb-4 flex items-start gap-3 rounded-2xl border border-[#f0d7d2] bg-[#fff5f2] px-4 py-3 text-sm text-[#7d3026]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b3321f]" aria-hidden="true" />
          <p>Returned. {plan.reviewComment ? ` ${plan.reviewComment}` : ''}</p>
        </div>
      );
    }
    if (status === 'DRAFT') {
      return (
        <div role="status" className="mb-4 flex items-start gap-3 rounded-2xl border border-[#e5e9e3] bg-white px-4 py-3 text-sm text-[#657168]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#657168]" aria-hidden="true" />
          <p>Still a draft — not yet submitted for review.</p>
        </div>
      );
    }
    return null;
  };

  const renderBoardSnapshot = (boardJson) => {
    const urls = boardImageUrls(boardJson);
    if (!urls.length) {
      return (
        <div className="border border-[#d8d2c6] bg-[#f5f2ec] p-4 text-center text-[11px] text-[#5b655e]">
          No design board snapshot
        </div>
      );
    }
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {urls.map((src, i) => (
          <figure key={i} className="border border-[#d8d2c6] rounded-lg overflow-hidden bg-white">
            <img src={src} alt="design board" className="w-full h-32 object-cover" />
          </figure>
        ))}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5f2ec] flex items-center justify-center text-[#5b655e] text-sm font-publicSans">
        <LoaderCircle className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
        Loading lesson plan…
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#f5f2ec] text-[#1c2420] font-publicSans">
        <div className="max-w-[1200px] mx-auto px-4 py-6">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#d8d2c6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c2420] hover:bg-[#f5f2ec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
          >
            <ArrowLeft className="h-3 w-3" aria-hidden="true" /> Back to review queue
          </button>
          <div className="mt-6 rounded-lg border border-[#b3321f]/20 bg-[#fde8da]/60 p-4 text-sm">
            {error}
          </div>
        </div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="min-h-screen bg-[#f5f2ec] text-[#1c2420] font-publicSans">
        <div className="max-w-[1200px] mx-auto px-4 py-6">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#d8d2c6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c2420] hover:bg-[#f5f2ec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
          >
            <ArrowLeft className="h-3 w-3" aria-hidden="true" /> Back to review queue
          </button>
          <div className="mt-6 rounded-lg border border-[#d8d2c6] bg-[#fde8da]/60 p-4 text-sm">
            Lesson plan not found.
          </div>
        </div>
      </div>
    );
  }

  const status = plan.status;
  const canAct = status === 'SUBMITTED';
  const tone = STATUS_TONES[status] || STATUS_TONES.DRAFT;
  const lessons = plan.lessons || [];

  return (
    <div className="min-h-screen bg-[#f5f6f3] font-publicSans text-[#1c2420]">
      <div className="mx-auto max-w-[1320px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <header className="overflow-hidden rounded-3xl border border-[#e5e9e3] bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-5 bg-gradient-to-br from-[#0d6b3b] to-[#084d2a] px-5 py-5 text-white sm:flex-row sm:items-center sm:px-7">
          <div>
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
              aria-label="Back to review queue"
            >
              <ArrowLeft className="h-3 w-3" aria-hidden="true" /> Back to review queue
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={submitting}
              className="ml-2 inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-60"
              aria-label="Export lesson plan as PDF"
            >
              <Download className="h-3 w-3" aria-hidden="true" /> Export PDF
            </button>
            <h1 className="mt-3 font-bitter text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Lesson plan review
            </h1>
            <p className="mt-1 text-sm text-white/75">{plan.className} · {plan.subjectId} · Week {plan.weekNumber}</p>
          </div>
          <div
            className={`inline-flex items-center gap-2 self-start rounded-full border px-3 py-1.5 text-xs font-bold sm:self-center ${tone.border} ${tone.bg} ${tone.text}`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
            {STATUS_LABELS[status] || status}
          </div>
        </div>
        </header>

        {renderStatusBanner()}

        <section className="overflow-hidden rounded-2xl border border-[#e5e9e3] bg-white shadow-sm">
          <div className="border-b border-[#e8ece6] px-5 py-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#829087]">Plan overview</p>
            <h2 className="mt-1 font-bitter text-lg font-bold text-[#26342b]">Teacher submission</h2>
          </div>
          <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Teacher', plan.teacherName || '—'],
              ['Class', plan.className || '—'],
              ['Subject', plan.subjectId || '—'],
              ['Week', `Week ${plan.weekNumber || '—'}`],
            ].map(([label, value]) => (
              <dl key={label} className="rounded-xl bg-[#f7f9f6] px-4 py-3">
                <dt className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#829087]">{label}</dt>
                <dd className="mt-1 text-sm font-bold text-[#26342b]">{value}</dd>
              </dl>
            ))}
            {plan.reviewedAt && (
              <dl className="rounded-xl bg-[#f7f9f6] px-4 py-3">
                <dt className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#829087]">Reviewed</dt>
                <dd className="mt-1 text-sm font-bold text-[#26342b]">{new Date(plan.reviewedAt).toLocaleDateString()}</dd>
              </dl>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#e5e9e3] bg-white shadow-sm">
          <div className="border-b border-[#e8ece6] px-5 py-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#829087]">Lesson content</p>
            <h2 className="mt-1 font-bitter text-lg font-bold text-[#26342b]">Weekly plan <span className="font-sans text-xs font-semibold text-[#829087]">· read only</span></h2>
          </div>
          <div className="space-y-5 p-4 sm:p-5">
            {lessons.length ? (
              lessons.map((lesson, i) => (
                <section key={lesson.day || i} className="border border-[#d8d2c6] rounded-lg overflow-hidden bg-white">
                  <div className="border-b border-[#d8d2c6] bg-[#fde8da]/60 px-4 py-2">
                    <h3 className="font-bitter text-xs font-semibold text-[#1c2420]">{lesson.day}</h3>
                  </div>
                  <div className="grid gap-4 p-3 xl:grid-cols-2">
                    {HEADER_GROUPS.map((group) => (
                      <section key={group.label} className="overflow-hidden rounded-xl border border-[#e5e9e3]">
                        <h4 className="border-b border-[#e8ece6] bg-[#f7f9f6] px-4 py-3 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#657168]">
                          {group.label}
                        </h4>
                        <table className="w-full border-collapse text-xs sm:text-sm">
                          <tbody className="divide-y divide-[#eef1ed]">
                          {group.fields.map((field) => (
                            <tr key={field}>
                              <th scope="row" className="w-[36%] bg-[#fbfcfa] px-3 py-2 text-left font-bold text-[#657168] sm:px-4">
                                {field}
                              </th>
                              <td className="px-3 py-2 text-[#34443a] sm:px-4">
                                {headerValue(plan, lesson, field) || '—'}
                              </td>
                            </tr>
                          ))}
                          </tbody>
                        </table>
                      </section>
                    ))}
                  </div>
                  <div className="grid gap-3 p-3 pt-0 xl:grid-cols-3">
                    {PHASES.map((p) => (
                      <section key={p.key} className="overflow-hidden rounded-xl border border-[#e5e9e3]">
                        <div className="flex items-center justify-between border-b border-[#e8ece6] bg-[#fbfcfa] px-3 py-2.5">
                          <h4 className="text-xs font-bold text-[#26342b]">{p.label}</h4>
                          <span className="rounded-full bg-[#eaf3ea] px-2 py-1 text-[10px] font-bold text-[#0d6b3b]">{p.duration}</span>
                        </div>
                        <div className="min-h-24 px-3 py-3 text-xs leading-5 text-[#34443a]">
                          {stripHtml(lesson[p.key]) || 'Not filled in'}
                        </div>
                        <div className="border-t border-[#e8ece6] bg-[#fbfcfa] px-3 py-2.5 text-[11px] text-[#657168]">
                          <span className="font-bold">Resources:</span> {lesson[p.resourcesKey] || '—'}
                        </div>
                      </section>
                    ))}
                  </div>
                  {renderBoardSnapshot(lesson.boardJson)}
                </section>
              ))
            ) : (
              <div className="rounded-lg border border-[#d8d2c6] bg-[#f5f2ec] p-6 text-center text-[#5b655e] text-sm">
                No lessons on this plan.
              </div>
            )}
          </div>
        </section>

        {canAct && (
          <section className="rounded-2xl border border-[#e5e9e3] bg-white p-5 shadow-sm">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#829087]">Admin feedback</p>
            <h2 className="mt-1 font-bitter text-lg font-bold text-[#26342b]">Review decision</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#5b655e] mb-1">
                  Feedback for the teacher
                </label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                  maxLength={500}
                  placeholder="Explain what needs to change before returning this lesson note."
                  className="block w-full rounded-xl border border-[#dce4dc] bg-[#fbfcfa] px-3 py-3 text-sm text-[#1c2420] outline-none focus-visible:border-[#0d6b3b]/50 focus-visible:ring-2 focus-visible:ring-[#0d6b3b]/10"
                />
                {returnError && <p className="mt-1 text-xs font-semibold text-[#b3321f]">{returnError}</p>}
                <p className="mt-1 text-[11px] text-[#5b655e]">
                  Required when returning this lesson note for changes.
                </p>
                <p className="mt-1 text-[11px] text-[#5b655e]">
                  Feedback is shown to the teacher with their lesson note.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={submitting}
                  className="flex-1 rounded-xl border border-transparent bg-[#0d6b3b] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0a522e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-60"
                  aria-label="Approve lesson plan"
                >
                  {submitting ? 'Approving…' : 'Approve'}
                </button>
                <button
                  type="button"
                  onClick={handleReturn}
                  disabled={submitting || !comment.trim()}
                  className="flex-1 rounded-xl border border-transparent bg-[#b3321f] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#8c2618] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-60"
                  aria-label="Return lesson plan for changes"
                >
                  {submitting ? 'Returning…' : 'Return for changes'}
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

export default LessonNotesReviewDetail;
