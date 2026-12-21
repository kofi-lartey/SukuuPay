import { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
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
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG['not started'];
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
  const [plans, setPlans] = useState([]);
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

  // ── My lesson plans for the selected term + week ──
  useEffect(() => {
    const loadPlans = async () => {
      if (!currentTerm || !selectedWeek) return;
      setLoading(true);
      setErr(null);
      try {
        const plansRes = await fetchMyLessonPlans({
          termId: currentTerm._id,
          weekNumber: selectedWeek.number,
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
        setPlans(planList);
      } catch (error) {
        setErr(error.message || 'Lesson plans could not be loaded.');
        toast.error(error.message || 'Lesson plans could not be loaded.');
      } finally {
        setLoading(false);
      }
    };
    loadPlans();
  }, [currentTerm, selectedWeek]);

  // Auth role check: this page is for teachers only.
  if (!user || user.role !== 'teacher') {
    return null;
  }

  const submittedCount = plans.filter(
    (p) => p.status === 'submitted' || p.status === 'approved'
  ).length;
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
        status: plan.status,
        planId: plan._id,
      });
      map.set(className, entry);
    }
    return [...map.entries()];
  }, [plans]);

  // Subjects offered in the currently selected class.
  // - No class chosen: empty (subject dropdown disabled until class picked).
  // - Class chosen with empty subjects (CT slot): all school subjects.
  // - Class chosen with subjects (ST slot): only that class's subjects.
  //   Falls back to all subjects if the class filter yields nothing.
  const subjectsByClass = useMemo(() => {
    if (!selectedClass) return [];
    if (!selectedClass.subjects || selectedClass.subjects.length === 0) return subjects;
    const classSubjects = new Set(selectedClass.subjects);
    const filtered = subjects.filter((s) => classSubjects.has(s.name));
    return filtered.length > 0 ? filtered : subjects;
  }, [selectedClass, subjects]);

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
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div>
            <h1 className="font-bitter text-[22px] font-bold tracking-tight">Lesson Notes</h1>
            <p className="mt-1 text-[13px] text-[var(--lesson-notes-muted)]">
              Pick a week, then open a class and subject to draft or review its plan.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <p className="hidden sm:block text-[13px] font-semibold text-[var(--lesson-notes-muted)]">
              Week
            </p>
            <select
              value={selectedWeek?.number ?? ''}
              onChange={(e) => {
                const week = weeks.find((w) => String(w.number) === e.target.value);
                if (week) setSelectedWeek(week);
              }}
              disabled={!weeks.length}
              aria-label="Select week"
              className="min-h-[40px] rounded-xl border border-[var(--lesson-notes-line)] bg-[var(--lesson-notes-surface)] px-3 py-2 text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
            >
              {weeks.map((week) => (
                <option key={week.number} value={week.number}>
                  Week {week.number} &middot; ends {formatDate(week.endingDate)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Class + subject selector */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="text-[13px] font-semibold text-[var(--lesson-notes-muted)]">
            Class
          </label>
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
            className="min-h-[40px] rounded-xl border border-[var(--lesson-notes-line)] bg-[var(--lesson-notes-surface)] px-3 py-2 text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
          >
            <option value="">Select a class</option>
            {assignedClasses.map((cls) => (
              <option key={cls.className} value={cls.className}>
                {cls.className}
              </option>
            ))}
          </select>

          <label className="text-[13px] font-semibold text-[var(--lesson-notes-muted)]">
            Subject
          </label>
          <select
            value={selectedSubject?._id ?? ""}
            onChange={(e) => {
              const subj = subjects.find((s) => String(s._id) === e.target.value);
              if (subj) setSelectedSubject(subj);
            }}
            disabled={subjectsByClass.length === 0}
            aria-label="Select subject"
            className="min-h-[40px] rounded-xl border border-[var(--lesson-notes-line)] bg-[var(--lesson-notes-surface)] px-3 py-2 text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
          >
            <option value="">Select a subject</option>
            {subjectsByClass.map((subj) => (
              <option key={subj._id} value={subj._id}>
                {subj.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={openSelectedLessonNote}
            disabled={!selectedClass || !selectedSubject}
            className="rounded-xl border border-transparent bg-[#0d6b3b] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#0a522e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-60"
          >
            Open lesson note
          </button>
        </div>

        {/* Progress bar */}
        <div className="mt-4 rounded-2xl border border-[var(--lesson-notes-line)] bg-[var(--lesson-notes-surface)] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold">
              {submittedCount} of {totalCount} submitted this week
            </p>
            <p className="text-[12px] text-[var(--lesson-notes-muted)]">
              {totalCount ? Math.round((submittedCount / totalCount) * 100) : 0}%
            </p>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#e4ddd2]">
            <div
              className="h-full rounded-full bg-[#0d6b3b] transition-all duration-300"
              style={{ width: totalCount ? (submittedCount / totalCount) * 100 : 0 }}
            />
          </div>
        </div>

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
                    {subjects.map(({ subjectName, subjectId, status, planId }) => (
                      <li key={planId || subjectId}>
                        <Link
                          to={TEACHER_ROUTES.lessonNotesEditor(className, subjectId)}
                          state={{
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
