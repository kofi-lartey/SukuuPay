import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ChevronRight, FileText, Loader2, Send } from 'lucide-react';
import { useCompileReportCards, usePublishReportCards } from '../../hooks/teacher/useGrades';
import { useMyClasses } from '../../hooks/teacher/useMyClasses';
import ClassPicker from '../../components/teacher/ClassPicker';
import { SkeletonRow } from '../../components/parent/shared/Skeleton';
import EmptyState from '../../components/parent/shared/EmptyState';
import useToast from '../../hooks/useToast';
import { TEACHER_ROUTES } from '../../utils/constants';
import TeacherPageHeader from '../../components/teacher/TeacherPageHeader';
import ReportCardReview from './ReportCardReview';

const TERMS = ['Term 1', 'Term 2', 'Term 3'];

/**
 * Compile, then publish, a class's terminal reports.
 *
 * ## Two steps, and the order is the point
 *
 * Compiling turns the term's scores into report cards. Publishing shows them to
 * parents. Between them is where a headteacher signs off, which is why publish
 * is a separate button and is disabled until a compile has succeeded in this
 * session — the alternative, one button that does both, puts a child's report
 * in a parent's hands before anyone has read it.
 *
 * The gate is on local state, not on a server round trip: the page holds the
 * compile result so it can disable publish, and a teacher who reloads mid-way
 * compiles again. That is deliberate — a gate that survived a reload would let
 * a teacher publish a report compiled an hour ago from scores that have since
 * changed, which is the exact mismatch the two-step flow exists to prevent.
 *
 * The publish payload carries only the class, term and year: the compiled
 * report cards are the server's, and re-sending scores here would be a second
 * chance for a stale column to overwrite a good one.
 */
const CompileReports = () => {
  const { className } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(
    location.pathname.endsWith('/review') || searchParams.get('tab') === 'review'
      ? 'review'
      : 'compile'
  );
  const [term, setTerm] = useState('Term 2');
  const [academicYear, setAcademicYear] = useState(
    `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`
  );
  const compile = useCompileReportCards();
  const publish = usePublishReportCards();
  const toast = useToast();

  const { data: classes, isLoading: loadingClasses } = useMyClasses();
  const [compiled, setCompiled] = useState(null);

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'review' || location.pathname.endsWith('/review')) {
      setActiveTab('review');
    } else {
      setActiveTab('compile');
    }
  }, [location.pathname, searchParams]);

  const setTab = (tab) => {
    setActiveTab(tab);
    const params = new URLSearchParams(searchParams);
    params.set('tab', tab);
    navigate(`${location.pathname}?${params.toString()}`, { replace: true });
  };

  const handleCompile = async () => {
    try {
      const result = await compile.mutateAsync({
        className,
        term,
        academicYear,
        // The marks are the server's: it reads the class's *approved* grades
        // and folds each subject's class score and exam score into the total,
        // the grade and the subject position. The browser says which class
        // and term, and nothing else.
      });
      setCompiled(result);
      toast.success(`Compiled ${result.compiled} report cards`);
    } catch (err) {
      toast.error(err.message || 'Could not compile report cards.');
    }
  };

  const handlePublish = async () => {
    try {
      const result = await publish.mutateAsync({ className, term, academicYear });
      toast.success(`Published ${result.published} report cards`);
    } catch (err) {
      toast.error(err.message || 'Could not publish report cards.');
    }
  };

  const tabs = (
    <div className="flex w-full rounded-xl border border-slate-200 bg-white p-1 sm:w-auto" role="tablist" aria-label="Terminal report sections">
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'compile'}
        onClick={() => setTab('compile')}
        className={`flex-1 rounded-lg px-4 py-2 text-xs font-extrabold transition sm:flex-none ${
          activeTab === 'compile'
            ? 'bg-brand-700 text-white shadow-sm'
            : 'text-slate-600 hover:bg-slate-50'
        }`}
      >
        Compile & Publish
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'review'}
        onClick={() => setTab('review')}
        className={`flex-1 rounded-lg px-4 py-2 text-xs font-extrabold transition sm:flex-none ${
          activeTab === 'review'
            ? 'bg-brand-700 text-white shadow-sm'
            : 'text-slate-600 hover:bg-slate-50'
        }`}
      >
        Review Cards
      </button>
    </div>
  );

  // Reached as /teacher/records with no class in the path.
  if (!className) {
    if (activeTab === 'review') {
      return <ReportCardReview />;
    }
    return (
      <div className="space-y-5">
        <TeacherPageHeader
          title="Terminal reports"
          description="Compile grades and publish terminal reports for your classes."
          icon={FileText}
        />
        {tabs}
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
              onChange={(next) => navigate(TEACHER_ROUTES.recordsFor(next))}
            />
            <EmptyState
              icon={FileText}
              title="Pick a class"
              description="Choose one of your classes above to compile its terminal reports."
            />
          </div>
        ) : (
          <EmptyState
            icon={FileText}
            title="No classes assigned yet"
            description="Your school administrator will assign your classes before you can compile reports."
          />
        )}
      </div>
    );
  }

  if (activeTab === 'review') {
    return (
      <ReportCardReview
        initialClassName={className}
        initialTerm={term}
        initialAcademicYear={academicYear}
      />
    );
  }

  return (
    <div className="space-y-5">
      <TeacherPageHeader
        title={`Terminal reports · ${className}`}
        description="Compile approved grades into report cards, then publish them for parents after review."
        icon={FileText}
      />

      {tabs}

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

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink">Step 1 · Compile reports</p>
            <p className="mt-1 text-xs text-slate-500">Build report cards from approved grades for this class and term.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleCompile}
          disabled={compile.isPending}
          className="mt-4 min-h-[46px] w-full rounded-xl bg-brand-700 text-[13.5px] font-extrabold text-white transition-colors hover:bg-brand-800 disabled:opacity-50 sm:w-auto sm:px-6"
        >
          {compile.isPending ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Compiling…
            </span>
          ) : (
            'Compile report cards'
          )}
        </button>

        {compiled ? (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-[12.5px] font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {compiled.compiled} report cards compiled and ready for review.
            </span>
            <button
              type="button"
              onClick={() => setTab('review')}
              className="ml-2 inline-flex items-center gap-1 text-[11.5px] font-bold text-brand-700 underline-offset-4 hover:text-brand-800"
            >
              Review report cards
              <ChevronRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      <div className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${
        compiled ? 'border-emerald-200 bg-white' : 'border-slate-200 bg-slate-50/70'
      }`}>
        <div className="flex items-start gap-3">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            compiled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-500'
          }`}>
            <Send className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink">Step 2 · Publish to parents</p>
            <p className="mt-1 text-[12.5px] text-slate-500">
              Publishing makes reports visible to parents immediately.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handlePublish}
          disabled={publish.isPending || !compiled}
          className="mt-4 min-h-[46px] w-full rounded-xl bg-brand-700 text-[13.5px] font-extrabold text-white transition-colors hover:bg-brand-800 disabled:opacity-50 sm:w-auto sm:px-6"
        >
          {publish.isPending ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Publishing…
            </span>
          ) : (
            <span className="inline-flex items-center gap-2">
              <Send className="h-4 w-4" aria-hidden="true" />
              Publish to parents
            </span>
          )}
        </button>
        {/*
          Why the button is unavailable, said while it is disabled. A greyed-out
          control with no explanation reads as a broken one, and the teacher's
          next instinct is to reload the page and lose the compile.
        */}
        {!compiled && !publish.isPending ? (
          <p className="mt-2 text-[11.5px] font-semibold text-slate-400">
            Compile first — publishing needs this session&rsquo;s report cards.
          </p>
        ) : null}
      </div>
    </div>
  );
};

export default CompileReports;
