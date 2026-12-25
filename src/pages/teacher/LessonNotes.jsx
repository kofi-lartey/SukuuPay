import { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarCheck2, ChevronRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useToast from '../../hooks/useToast';
import { fetchTerms } from '../../services/lessonPlan/terms';
import { fetchMyLessonPlans } from '../../services/lessonPlan/lessonPlans';
import { fetchMyClasses } from '../../services/teacher/classes';
import { fetchSubjects } from '../../services/lessonPlan/subjects';
import { TEACHER_ROUTES } from '../../utils/constants';

const STATUS_CONFIG = {
  'not started': {
    label: 'Not started',
    bg: 'bg-[var(--lesson-notes-grey-bg)]',
    text: 'text-ink',
    border: 'border border-ink/30',
    shape: 'hollow',
  },
  draft: {
    label: 'Draft',
    bg: 'bg-[var(--lesson-notes-warn-bg)]',
    text: 'text-ink',
    shape: 'square',
  },
  submitted: {
    label: 'Submitted',
    bg: 'bg-[var(--lesson-notes-info-bg)]',
    text: 'text-ink',
    shape: 'triangle',
  },
  approved: {
    label: 'Approved',
    bg: 'bg-[var(--lesson-notes-ok-bg)]',
    text: 'text-[#0d6b3b]',
    shape: 'circle',
  },
  returned: {
    label: 'Returned',
    bg: 'bg-[var(--lesson-notes-bad-bg)]',
    text: 'text-[#b3321f]',
    shape: 'diamond',
  },
};

const normalizeStatus = (status) => String(status || '').trim().toLowerCase();

const clipPathFor = (shape) => {
  switch (shape) {
    case 'triangle':
      return 'polygon(50% 0%, 0% 100%, 100% 100%)';
    case 'diamond':
      return 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)';
    default:
      return '';
  }
};

const StatusPill = ({ status }) => {
  const cfg = STATUS_CONFIG[normalizeStatus(status)] || STATUS_CONFIG['not started'];
  const shapeStyle = clipPathFor(cfg.shape);
  const base =
    'inline-flex items-center justify-center min-w-[70px] text-[11px] font-extrabold uppercase tracking-tighter px-2.5 py-1 ' +
    `${cfg.bg} ${cfg.text} ${cfg.border || ''}`;
  return (
    <span
      className={base}
      style={{
        borderRadius:
          cfg.shape === 'hollow' || cfg.shape === 'circle' ? '9999px' : cfg.shape === 'square' ? 0 : undefined,
        clipPath: shapeStyle || undefined,
        WebkitClipPath: shapeStyle || undefined,
      }}
    >
      {cfg.label}
    </span>
  );
};

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const LessonNotes = () => {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [terms, setTerms] = useState([]);
  const [currentTerm, setCurrentTerm] = useState(null);
  const [weeks, setWeeks] = useState([]);
  const [selectedWeek, setSelectedWeek] = useState(null);
  const [termPlans, setTermPlans] = useState([]);
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  // ── Terms, weeks and subjects (load once on mount) ──
  useEffect(() => {
    const loadReference = async () => {
      setLoading(true);
      setErr(null);
      try {
        const res = await fetchTerms();
        const list = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.data?.terms)
            ? res.data.terms
            : Array.isArray(res?.terms)
              ? res.terms
              : Array.isArray(res)
                ? res
                : [];
        setTerms(list);
        const current = list.find((t) => t.isCurrent) || list[0] || null;
        setCurrentTerm(current);
        if (current) {
          const currentWeeks = current.weeks?.length
            ? current.weeks
            : Array.from({ length: 14 }, (_, index) => ({
                number: index + 1,
                endingDate: null,
              }));
          setWeeks(currentWeeks);
          setSelectedWeek(currentWeeks[0]);
        }

        // Load the school's subject catalogue so the teacher can pick a subject.
        try {
          const subjRes = await fetchSubjects();
          const subjList = Array.isArray(subjRes?.data)
            ? subjRes.data
            : Array.isArray(subjRes?.subjects)
              ? subjRes.subjects
              : Array.isArray(subjRes)
                ? subjRes
                : [];
          setSubjects(subjList);
        } catch (error) {
          const msg = error.message || 'Subjects could not be loaded.';
          setErr(msg);
          toast.error(msg);
        }
      } catch (error) {
        setErr(error.message || 'Terms could not be loaded.');
        toast.error(error.message || 'Terms could not be loaded.');
      } finally {
        setLoading(false);
      }
    };
    loadReference();
  }, []);

  // ── The teacher's assigned classes (load once on mount, independent of term) ──
  useEffect(() => {
    const loadClasses = async () => {
      try {
        const classesRes = await fetchMyClasses();
        const classes = Array.isArray(classesRes?.data?.classes)
          ? classesRes.data.classes
          : Array.isArray(classesRes?.classes)
            ? classesRes.classes
            : Array.isArray(classesRes?.data)
              ? classesRes.data
              : Array.isArray(classesRes)
                ? classesRes
                : [];
        setAssignedClasses(classes);
      } catch (error) {
        // Non-fatal: viewing existing plans does not require classes.
        console.error("Classes could not be loaded.", error);
      }
    };
    loadClasses();
  }, []);

  // ── Load plans for the selected term; the list below filters by week locally. ──
  useEffect(() => {
    const loadPlans = async () => {
      if (!currentTerm) return;
      setLoading(true);
      setErr(null);
      try {
        const plansRes = await fetchMyLessonPlans({
          termId: currentTerm._id,
        });

        const planList = Array.isArray(plansRes?.data?.plans)
          ? plansRes.data.plans
          : Array.isArray(plansRes?.data)
            ? plansRes.data
            : Array.isArray(plansRes?.plans)
              ? plansRes.plans
              : Array.isArray(plansRes)
                ? plansRes
                : [];
        setTermPlans(planList);
      } catch (error) {
        setErr(error.message || 'Lesson plans could not be loaded.');
        toast.error(error.message || 'Lesson plans could not be loaded.');
      } finally {
        setLoading(false);
      }
    };
    loadPlans();
  }, [currentTerm]);

  const plans = useMemo(
    () => termPlans.filter((plan) => Number(plan.weekNumber) === Number(selectedWeek?.number)),
    [termPlans, selectedWeek]
  );
  const availableWeekNumbers = new Set(weeks.map((week) => Number(week.number)));
  const submittedWeekCount = new Set(
    termPlans
      .filter(
        (plan) =>
          ['submitted', 'approved'].includes(normalizeStatus(plan.status)) &&
          availableWeekNumbers.has(Number(plan.weekNumber))
      )
      .map((plan) => Number(plan.weekNumber))
  ).size;
  const totalWeeks = weeks.length;
  const submittedPercent = totalWeeks
    ? Math.min(100, Math.round((submittedWeekCount / totalWeeks) * 100))
    : 0;
  const totalCount = plans.length;

  const hasAssignments = assignedClasses.length > 0 || subjects.length > 0;

  const byClass = useMemo(() => {
    const map = new Map();
    for (const plan of plans) {
      const className = plan.classId?.className || 'Unassigned class';
      const entry = map.get(className) || [];
      entry.push({
        subjectName: plan.subjectId?.name || 'Unnamed subject',
        subjectId: plan.subjectId?._id || plan.subjectId,
        status: normalizeStatus(plan.status),
        planId: plan._id,
        reviewComment: plan.reviewComment?.trim() || '',
      });
      map.set(className, entry);
    }
    return [...map.entries()];
  }, [plans]);

  // Subjects offered in the currently selected class.
  // - No class chosen: empty (subject dropdown disabled until class picked).
  // - Class chosen with empty subjects (Class Teacher): all school subjects.
  // - Class chosen with subjects (Subject Teacher): only that class's subjects.
  //   If the ST filter yields nothing (data error), return empty rather than all.
  const { subjectsByClass, isClassTeacher } = useMemo(() => {
    if (!selectedClass) return { subjectsByClass: [], isClassTeacher: false };
    const hasNoSubjects = !selectedClass.subjects || selectedClass.subjects.length === 0;
    if (hasNoSubjects) {
      // Class Teacher (no specific subjects assigned): access to the entire subject list.
      return { subjectsByClass: subjects, isClassTeacher: true };
    }
    const classSubjects = new Set(selectedClass.subjects);
    const filtered = subjects.filter((s) => classSubjects.has(s.name));
    return { subjectsByClass: filtered, isClassTeacher: false };
  }, [selectedClass, subjects]);

  // Auth role check: this page is for teachers only.
  if (!user || user.role !== 'teacher') {
    return null;
  }

  const openSelectedLessonNote = () => {
    if (!selectedClass || !selectedSubject) return;
    navigate(
      TEACHER_ROUTES.lessonNotesEditor(selectedClass.className, selectedSubject._id),
      {
        state: {
          termId: currentTerm?._id,
          weekNumber: selectedWeek?.number,
          weekEndingDate: selectedWeek?.endingDate,
          studentCount: selectedClass.studentCount,
          subjectName: selectedSubject.name,
        },
      }
    );
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="font-publicSans text-[14px] text-[var(--lesson-notes-muted)]">Loading lesson notes…</p>
      </div>
    );
  }

  if (err) {
    return (
      <div className="rounded-2xl border border-[var(--lesson-notes-red)] bg-[var(--lesson-notes-peach)] p-4">
        <p className="font-publicSans text-[13px] text-[#b3321f]">{err}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--lesson-notes-bg)] font-publicSans text-[var(--lesson-notes-ink)]">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0d6b3b] via-[#0b5b32] to-[#073d24] px-5 py-6 text-white shadow-lg shadow-[#0d6b3b]/10 sm:px-7 sm:py-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/65">
                Teacher workspace
              </p>
              <h1 className="mt-2 font-bitter text-2xl font-bold tracking-tight sm:text-3xl">Lesson Notes</h1>
              <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-white/75">
                Plan lessons by week, keep track of your submissions, and review admin feedback.
              </p>
            </div>
            <label className="flex flex-col gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/70">
              Academic week
              <select
                value={selectedWeek?.number ?? ''}
                onChange={(e) => {
                  const week = weeks.find((w) => String(w.number) === e.target.value);
                  if (week) setSelectedWeek(week);
                }}
                disabled={!weeks.length}
                aria-label="Select week"
                className="min-h-[42px] min-w-[220px] rounded-xl border border-white/20 bg-white/10 px-3 text-[13px] font-bold normal-case tracking-normal text-white outline-none transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-[#d9a400] [&>option]:text-[#1c2420]"
              >
                {weeks.map((week) => (
                  <option key={week.number} value={week.number}>
                    Week {week.number}{week.endingDate ? ` · ends ${formatDate(week.endingDate)}` : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Class + subject selector */}
        <div className="mt-5 rounded-2xl border border-[var(--lesson-notes-line)] bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-[var(--lesson-notes-ink)]">Start or continue a lesson note</h2>
            <p className="mt-1 text-xs text-[var(--lesson-notes-muted)]">Choose an assigned class and subject for Week {selectedWeek?.number}.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex flex-1 flex-col gap-1.5 text-[11px] font-bold text-[var(--lesson-notes-muted)]">
              Class
              <select
                value={selectedClass?.className ?? ""}
                onChange={(e) => {
                  const cls = assignedClasses.find((c) => c.className === e.target.value);
                  if (cls) {
                    setSelectedClass(cls);
                    setSelectedSubject(null);
                  }
                }}
                disabled={!assignedClasses.length}
                aria-label="Select class"
                className="min-h-[42px] rounded-xl border border-[var(--lesson-notes-line)] bg-[var(--lesson-notes-surface)] px-3 text-[13px] font-semibold text-[var(--lesson-notes-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
              >
                <option value="">Select a class</option>
                {assignedClasses.map((cls) => (
                  <option key={cls.className} value={cls.className}>{cls.className}</option>
                ))}
              </select>
              {selectedClass && (
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  isClassTeacher
                    ? 'bg-teal-50 text-teal-700 border border-teal-100'
                    : 'bg-slate-50 text-slate-600 border border-slate-100'
                }`}>
                  {isClassTeacher ? 'Class Teacher · all subjects' : 'Subject Teacher · assigned subjects only'}
                </span>
              )}
            </label>

            <label className="flex flex-1 flex-col gap-1.5 text-[11px] font-bold text-[var(--lesson-notes-muted)]">
              Subject
              <select
                value={selectedSubject?._id ?? ""}
                onChange={(e) => {
                  const subj = subjects.find((s) => String(s._id) === e.target.value);
                  if (subj) setSelectedSubject(subj);
                }}
                disabled={subjectsByClass.length === 0}
                aria-label="Select subject"
                className="min-h-[42px] rounded-xl border border-[var(--lesson-notes-line)] bg-[var(--lesson-notes-surface)] px-3 text-[13px] font-semibold text-[var(--lesson-notes-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
              >
                <option value="">Select a subject</option>
                {subjectsByClass.map((subj) => (
                  <option key={subj._id} value={subj._id}>{subj.name}</option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={openSelectedLessonNote}
              disabled={!selectedClass || !selectedSubject}
              className="min-h-[42px] rounded-xl bg-[#0d6b3b] px-5 text-[13px] font-bold text-white shadow-sm transition hover:bg-[#0a522e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Open lesson note
            </button>
          </div>
        </div>

        {/* Progress bar */}
        <section className="mt-5 overflow-hidden rounded-2xl border border-[#dce8df] bg-gradient-to-br from-white to-[#f2f8f3] p-4 shadow-sm sm:p-5" aria-label="Term submission progress">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e3f2e8] text-[#0d6b3b]">
              <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#657168]">Term progress</p>
                  <p className="mt-1 text-sm font-bold text-[#1c2420]">
                    {submittedWeekCount} of {totalWeeks} weeks submitted
                  </p>
                </div>
                <p className="font-bitter text-2xl font-bold text-[#0d6b3b]">{submittedPercent}%</p>
              </div>
              <div
                role="progressbar"
                aria-label="Weeks with a submitted or approved lesson note"
                aria-valuemin={0}
                aria-valuemax={totalWeeks}
                aria-valuenow={submittedWeekCount}
                className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#dfe8df]"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0d6b3b] to-[#37a366] transition-[width] duration-700 ease-out"
                  style={{ width: `${submittedPercent}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-[#657168]">
                Approved and submitted lesson notes count toward your term total.
              </p>
            </div>
          </div>
        </section>

        {/* Class + subject list */}
        <div className="mt-6">
          {!totalCount ? (
            <div className="rounded-2xl border border-[var(--lesson-notes-line)] bg-[var(--lesson-notes-surface)] p-8 text-center">
              {!hasAssignments ? (
                <>
                  <p className="text-[15px] font-semibold">No subjects assigned yet.</p>
                  <p className="mt-1 text-[13px] text-[var(--lesson-notes-muted)]">
                    Ask the head teacher.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[15px] font-semibold">
                    No lesson notes for week {selectedWeek?.number} yet.
                  </p>
                  <p className="mt-1 text-[13px] text-[var(--lesson-notes-muted)]">
                    Select a class and subject above to start drafting.
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {byClass.map(([className, subjects]) => (
                <section key={className}>
                  <h2 className="font-bitter text-[15px] font-bold tracking-tight text-[var(--lesson-notes-ink)]">
                    {className}
                  </h2>
                  <ul className="mt-2 space-y-1.5">
                    {subjects.map(({ subjectName, subjectId, status, planId, reviewComment }) => (
                      <li key={planId || subjectId}>
                        <Link
                          to={TEACHER_ROUTES.lessonNotesEditor(className, subjectId)}
                          state={{
                            planId,
                            termId: currentTerm?._id,
                            weekNumber: selectedWeek?.number,
                            weekEndingDate: selectedWeek?.endingDate,
                            studentCount: assignedClasses.find((item) => item.className === className)?.studentCount,
                            subjectName,
                          }}
                          onClick={(e) => {
                            // Middle-click / Ctrl-click opens natively; this keeps
                            // the row keyboard-focusable and visibly focusable.
                          }}
                          className="flex items-center justify-between rounded-xl border border-[var(--lesson-notes-line)] bg-[var(--lesson-notes-surface)] px-4 py-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#d9a400] hover:bg-[#f2efea]"
                          aria-label={`Open ${subjectName} lesson note`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-semibold truncate">{subjectName}</p>
                            <p className="mt-0.5 text-[12px] text-[var(--lesson-notes-muted)] truncate">
                              Week {selectedWeek?.number}
                            </p>
                            {reviewComment && (
                              <p className="mt-1 text-[12px] leading-5 text-[#a84032]">
                                <span className="font-semibold">Admin feedback:</span> {reviewComment}
                              </p>
                            )}
                          </div>
                          <StatusPill status={status} />
                          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--lesson-notes-muted)]" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LessonNotes;
