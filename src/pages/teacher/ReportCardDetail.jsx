import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, FileText, Loader2, Mail, Phone, Users } from 'lucide-react';
import { useTeacherReviewCard } from '../../hooks/teacher/useGrades';
import { downloadTeacherReviewCardPdf } from '../../services/teacher/grades';
import useToast from '../../hooks/useToast';
import { TEACHER_ROUTES } from '../../utils/constants';
import TeacherPageHeader from '../../components/teacher/TeacherPageHeader';

/**
 * Teacher report card detail — read-only preview of one student's card.
 *
 * Shows every subject with class score, exam score, total, grade, meaning and
 * subject position, plus the class average, overall position, class size,
 * attendance and remarks. Nothing here can be edited: this is the teacher's
 * final look before the headmaster publishes the card to parents.
 */
const ReportCardDetail = () => {
  const { recordId } = useParams();
  const navigate = useNavigate();
  const card = useTeacherReviewCard(recordId);
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      await downloadTeacherReviewCardPdf(recordId);
      toast.success('Report card PDF downloaded.');
    } catch (error) {
      toast.error(error?.message || 'Could not export the report card.');
    } finally {
      setExporting(false);
    }
  };

  const navigateToReview = (reportCard) => {
    const params = new URLSearchParams();
    if (reportCard?.studentClass || reportCard?.className) {
      params.set('className', reportCard.studentClass || reportCard.className);
    }
    if (reportCard?.term) params.set('term', reportCard.term);
    if (reportCard?.academicYear) params.set('academicYear', reportCard.academicYear);
    const query = params.toString();
    navigate(`${TEACHER_ROUTES.teacherReview}${query ? `?${query}` : ''}`);
  };

  if (card.isPending) {
    return (
      <div className="space-y-5">
        <TeacherPageHeader
          title="Report card"
          description="Loading…"
          icon={FileText}
        >
          <button
            type="button"
            onClick={() => navigateToReview(null)}
            className="inline-flex min-h-10 items-center rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Back to review
          </button>
        </TeacherPageHeader>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          Loading…
        </div>
      </div>
    );
  }

  if (!card.data) {
    return (
      <div className="space-y-5">
        <TeacherPageHeader
          title="Report card"
          description="Report card not found."
          icon={FileText}
        >
          <button
            type="button"
            onClick={() => navigateToReview(null)}
            className="inline-flex min-h-10 items-center rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Back to review
          </button>
        </TeacherPageHeader>
      </div>
    );
  }

  const c = card.data;
  const subjects = c.subjects || [];
  const studentName = c.studentName || 'Unknown student';
  const studentId = c.studentId || '';
  const studentClass = c.studentClass || c.className || '—';

  return (
    <div className="space-y-5">
      <TeacherPageHeader
        title={`Report card · ${studentName}`}
        description={`${studentClass} · ${c.term || '—'} · ${c.academicYear || '—'} · Status: ${c.status || 'review'}`}
        icon={FileText}
      >
        <button
          type="button"
          onClick={handleExportPdf}
          disabled={exporting || card.isPending}
          className="inline-flex min-h-10 items-center rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {exporting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="mr-2 h-4 w-4" aria-hidden="true" />
          )}
          Export PDF
        </button>
        <button
          type="button"
          onClick={() => navigateToReview(c)}
          className="inline-flex min-h-10 items-center rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
        >
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
          Back to review
        </button>
      </TeacherPageHeader>

      {/* Student header card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-extrabold text-ink">{studentName}</p>
            <p className="mt-0.5 text-sm text-slate-500">
              {studentId} · {studentClass}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {c.term || '—'} · {c.academicYear || '—'} · Status: {c.status || 'review'}
            </p>
          </div>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Class Average</p>
          <p className="text-2xl font-extrabold text-ink">
            {c.average != null ? c.average : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Class Position</p>
          <p className="text-2xl font-extrabold text-ink">
            {c.position != null ? c.position : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Class Size</p>
          <p className="text-2xl font-extrabold text-ink">
            {c.classSize != null ? c.classSize : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Overall Grade</p>
          <p className={`text-2xl font-extrabold ${
            c.grade === 'F'
              ? 'text-red-700'
              : c.grade.startsWith('A')
                ? 'text-emerald-700'
                : 'text-amber-700'
          }`}>
            {c.grade || '—'}
          </p>
        </div>
      </div>

      {/* Subjects table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-extrabold text-ink">Subjects</h2>
          <p className="text-xs text-slate-500">
            {subjects.length} subject{subjects.length !== 1 ? 's' : ''}
          </p>
        </div>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="pb-2 text-slate-500 font-semibold w-1/3">Subject</th>
              <th className="pb-2 text-slate-500 font-semibold text-right">Class Score</th>
              <th className="pb-2 text-slate-500 font-semibold text-right">Exam Score</th>
              <th className="pb-2 text-slate-500 font-semibold text-right">Total</th>
              <th className="pb-2 text-slate-500 font-semibold text-right">Grade</th>
              <th className="pb-2 text-slate-500 font-semibold text-right">Position</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {subjects.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  No subjects compiled yet.
                </td>
              </tr>
            ) : (
              subjects.map((subj) => (
                <tr key={subj.subject} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 font-semibold text-ink">
                    {subj.subject}
                  </td>
                  <td className="py-3 text-right text-slate-600">
                    {subj.classScore != null ? `${subj.classScore}/${subj.classMaxScore}` : '—'}
                  </td>
                  <td className="py-3 text-right text-slate-600">
                    {subj.examScore != null ? `${subj.examScore}/${subj.examMaxScore}` : '—'}
                  </td>
                  <td className="py-3 text-right font-semibold text-ink">
                    {subj.totalScore != null ? subj.totalScore : '—'}
                  </td>
                  <td className="py-3 text-right">
                    <span
                      className={`inline-flex items-center justify-center min-w-[48px] rounded-full px-2 py-1 text-[11px] font-bold ${
                        subj.grade === 'F'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : subj.grade.startsWith('A')
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {subj.grade || '—'}
                    </span>
                  </td>
                  <td className="py-3 text-right text-slate-600">
                    {subj.subjectPosition || '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Attendance */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">Term Attendance</p>
            <p className="text-sm font-semibold text-ink">
              {c.attendance?.present ?? 0} / {c.attendance?.total ?? 0}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">Present rate</p>
            <p className="text-sm font-semibold text-ink">
              {c.attendance?.total
                ? Math.round(((c.attendance.present || 0) / c.attendance.total) * 100) + '%'
                : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Remarks */}
      {(c.teacherRemark?.text || c.headRemark?.text || c.conduct) && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
          {c.teacherRemark?.text && (
            <div className="mb-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Teacher's remark
              </p>
              <p className="text-sm text-ink">{c.teacherRemark.text}</p>
              {c.teacherRemark.author && (
                <p className="mt-1 text-xs text-slate-500">
                  — {c.teacherRemark.author}
                </p>
              )}
            </div>
          )}
          {c.headRemark?.text && (
            <div className="mb-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Headmaster's remark
              </p>
              <p className="text-sm text-ink">{c.headRemark.text}</p>
              {c.headRemark.author && (
                <p className="mt-1 text-xs text-slate-500">
                  — {c.headRemark.author}
                </p>
              )}
            </div>
          )}
          {c.conduct && (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Conduct
              </p>
              <p className="text-sm text-ink">{c.conduct}</p>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => navigate(TEACHER_ROUTES.teacherReview)}
        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
      >
        <ArrowLeft className="h-4 w-4 shrink-0 mr-2" aria-hidden="true" />
        Back to review list
      </button>
    </div>
  );
};

export default ReportCardDetail;
