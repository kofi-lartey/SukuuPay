import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, FileText, Loader2, User } from 'lucide-react';
import { useTeacherReviewCards } from '../../hooks/teacher/useGrades';
import { useMyClasses } from '../../hooks/teacher/useMyClasses';
import ClassPicker from '../../components/teacher/ClassPicker';
import { SkeletonRow } from '../../components/parent/shared/Skeleton';
import EmptyState from '../../components/parent/shared/EmptyState';
import useToast from '../../hooks/useToast';
import { TEACHER_ROUTES } from '../../utils/constants';
import TeacherPageHeader from '../../components/teacher/TeacherPageHeader';

const TERMS = ['Term 1', 'Term 2', 'Term 3'];

/**
 * Teacher report card review — read-only preview.
 *
 * Lists every compiled report card (status: "review") for the teacher's
 * classes, optionally narrowed by class, term and academic year. Each row
 * links to the single-card detail page so the teacher can inspect every
 * subject, total, grade and position before publication.
 *
 * No state changes happen here: nothing is approved, rejected or published.
 * This is purely the teacher's opportunity to see what parents will read.
 */
const ReportCardReview = ({ initialClassName = '', initialTerm = '', initialAcademicYear = '' }) => {
  const { className: pathClassName } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [term, setTerm] = useState(
    searchParams.get('term') || initialTerm || 'Term 2'
  );
  const [academicYear, setAcademicYear] = useState(
    searchParams.get('academicYear') ||
      initialAcademicYear ||
      `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`
  );
  const [className, setClassName] = useState(
    searchParams.get('className') || pathClassName || initialClassName || ''
  );
  const review = useTeacherReviewCards(className, { term, academicYear });
  const toast = useToast();

  const { data: classes, isLoading: loadingClasses } = useMyClasses();

  const handleRowClick = (recordId) => {
    navigate(TEACHER_ROUTES.teacherReviewCard(recordId));
  };

  const backToReports = (selectedClassName = '') => {
    const path = selectedClassName
      ? TEACHER_ROUTES.recordsFor(selectedClassName)
      : TEACHER_ROUTES.records;
    navigate(`${path}?tab=compile`);
  };

  // The review query is intentionally disabled until a class is selected.
  // React Query reports a disabled query as pending, but it is not loading.
  if (!className) {
    return (
      <div className="space-y-5">
        <TeacherPageHeader
          title="Report card review"
          description="Select a class to preview its compiled report cards."
          icon={FileText}
        >
          <button
            type="button"
            onClick={() => backToReports()}
            className="inline-flex min-h-10 items-center rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Back to reports
          </button>
        </TeacherPageHeader>
        {loadingClasses ? (
          <div className="space-y-2">
            <SkeletonRow />
            <SkeletonRow />
          </div>
        ) : classes?.length ? (
          <div className="space-y-3">
            <ClassPicker
              classes={classes}
              value=""
              onChange={(next) => setClassName(next)}
            />
            <EmptyState
              icon={FileText}
              title="Pick a class"
              description="Choose one of your classes to preview its compiled report cards."
            />
          </div>
        ) : (
          <EmptyState
            icon={FileText}
            title="No classes assigned yet"
            description="Your school administrator will assign your classes before you can preview report cards."
          />
        )}
      </div>
    );
  }

  if (review.isError) {
    return (
      <div className="space-y-5">
        <TeacherPageHeader
          title="Report card review"
          description="Unable to load report cards."
          icon={FileText}
        >
          <button
            type="button"
            onClick={() => backToReports(className)}
            className="inline-flex min-h-10 items-center rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Back to reports
          </button>
        </TeacherPageHeader>
        <EmptyState
          icon={FileText}
          title="Could not load report cards"
          description={review.error?.message || 'Please try again later.'}
          action={{
            label: 'Try again',
            onClick: () => review.refetch(),
          }}
        />
      </div>
    );
  }

  if (review.isLoading) {
    return (
      <div className="space-y-5">
        <TeacherPageHeader
          title="Report card review"
          description="Preview compiled report cards before they are published to parents."
          icon={FileText}
        >
          <button
            type="button"
            onClick={() => backToReports(className)}
            className="inline-flex min-h-10 items-center rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Back to reports
          </button>
        </TeacherPageHeader>
        <div className="space-y-2">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      </div>
    );
  }

  const queue = review.data?.queue || [];

  return (
    <div className="space-y-5">
      <TeacherPageHeader
        title={`Report card review · ${className}`}
        description={
          queue.length
            ? `${queue.length} compiled report card${queue.length === 1 ? '' : 's'} ready for your review.`
            : 'No compiled report cards yet. Compile first from Terminal Reports.'
        }
        icon={FileText}
      >
        <button
          type="button"
          onClick={() => backToReports(className)}
          className="inline-flex min-h-10 items-center rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
        >
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
          Back to reports
        </button>
      </TeacherPageHeader>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2">
        <select
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          aria-label="Term"
          className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[13px] font-semibold outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-100"
        >
          {TERMS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <input
          type="text"
          value={academicYear}
          onChange={(e) => setAcademicYear(e.target.value)}
          aria-label="Academic year"
          className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[13px] font-semibold outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-100"
        />
      </div>

      {queue.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No report cards to review"
          description={
            "Compile approved grades first from Terminal Reports, then return here to preview each student's card before publication."
          }
          action={{
            label: 'Go to Terminal Reports',
            onClick: () => backToReports(className),
          }}
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="pb-2 text-slate-500 font-semibold w-1/3">Student</th>
                <th className="pb-2 text-slate-500 font-semibold">Class</th>
                <th className="pb-2 text-slate-500 font-semibold text-right">Average</th>
                <th className="pb-2 text-slate-500 font-semibold text-right">Position</th>
                <th className="pb-2 text-slate-500 font-semibold text-right">Grade</th>
                <th className="pb-2 text-slate-500 font-semibold w-16"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {queue.map((card) => (
                <tr
                  key={card._id}
                  onClick={() => handleRowClick(card._id)}
                  className="cursor-pointer hover:bg-slate-50 transition-colors"
                >
                  <td className="py-3">
                    <div className="flex items-center gap-3">
                      <User className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-ink">
                          {card.studentName || 'Unknown student'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {card.studentId || ''}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 text-slate-600">
                    {card.studentClass || card.className || '—'}
                  </td>
                  <td className="py-3 text-right font-semibold text-ink">
                    {card.average != null ? `${card.average}` : '—'}
                  </td>
                  <td className="py-3 text-right text-slate-600">
                    {card.position != null ? `${card.position}` : '—'}
                  </td>
                  <td className="py-3 text-right">
                    <span
                      className={`inline-flex items-center justify-center min-w-[48px] rounded-full px-2 py-1 text-[11px] font-bold ${
                        card.grade === 'F'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : card.grade.startsWith('A')
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {card.grade || '—'}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {review.isPending && (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          Loading…
        </div>
      )}
    </div>
  );
};

export default ReportCardReview;
