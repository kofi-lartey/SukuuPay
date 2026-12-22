import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle, Info, LoaderCircle } from 'lucide-react';
import { fetchMyLessonPlan } from '../../services/lessonPlan/lessonPlans';
import { fetchMyClasses } from '../../services/teacher/classes';
import { fetchSubjects } from '../../services/lessonPlan/subjects';
import { TEACHER_ROUTES } from '../../utils/constants.js';

const normalizeData = (response) => response?.data ?? response;

const LessonNoteNotification = () => {
  const { planId } = useParams();
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [className, setClassName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadPlan = async () => {
      try {
        const [response, classesResponse, subjectsResponse] = await Promise.all([
          fetchMyLessonPlan(planId),
          fetchMyClasses(),
          fetchSubjects(),
        ]);
        const payload = normalizeData(response);
        const fullPlan = payload?.plan ?? payload;
        if (!fullPlan || !Array.isArray(payload?.lessons)) {
          throw new Error('The lesson note could not be loaded.');
        }
        const classData = normalizeData(classesResponse);
        const classes = Array.isArray(classData?.classes)
          ? classData.classes
          : Array.isArray(classData)
            ? classData
            : [];
        const subjectData = normalizeData(subjectsResponse);
        const subjects = Array.isArray(subjectData?.subjects)
          ? subjectData.subjects
          : Array.isArray(subjectData)
            ? subjectData
            : [];
        const assignedClass = classes.find(
          (item) => String(item._id || item.id) === String(fullPlan.classId)
        );
        if (!assignedClass?.className) {
          throw new Error('The class for this lesson note could not be found.');
        }
        if (active) {
          setClassName(assignedClass.className);
          setPlan({
            ...fullPlan,
            subjectName: subjects.find((subject) => String(subject._id || subject.id) === String(fullPlan.subjectId))?.name,
            lessons: payload.lessons,
          });
        }
      } catch (loadError) {
        if (active) setError(loadError.message || 'The lesson note could not be loaded.');
      }
    };
    loadPlan();
    return () => {
      active = false;
    };
  }, [planId]);

  const openLessonNote = () => {
    if (!plan || !className) return;
    const subjectId = String(plan.subjectId);
    sessionStorage.setItem(`lessonNotesDraft_${className}_${subjectId}`, plan._id);
    navigate(TEACHER_ROUTES.lessonNotesEditor(className, subjectId), {
      state: {
        termId: plan.termId,
        weekNumber: plan.weekNumber,
        subjectName: plan.subjectName || plan.subjectId?.name,
      },
    });
  };

  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <Link to={TEACHER_ROUTES.lessonNotes} className="inline-flex items-center gap-2 text-sm font-semibold text-[#0d6b3b]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Lesson notes
        </Link>
        <p role="alert" className="mt-5 rounded-xl border border-[#f0d7d2] bg-[#fff5f2] p-4 text-sm text-[#a84032]">
          {error}
        </p>
      </div>
    );
  }

  if (!plan) {
    return (
      <div role="status" className="flex min-h-64 items-center justify-center gap-2 text-sm text-[#657168]">
        <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading lesson note…
      </div>
    );
  }

  const status = String(plan.status || '').toUpperCase();
  const returned = status === 'RETURNED';
  const feedback = String(plan.reviewComment || '').trim();
  const subject = plan.subjectName || (typeof plan.subjectId === 'object' ? plan.subjectId.name : 'Lesson note');

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <Link to={TEACHER_ROUTES.lessonNotes} className="inline-flex items-center gap-2 text-sm font-semibold text-[#0d6b3b]">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Lesson notes
      </Link>
      <header className="rounded-2xl bg-gradient-to-br from-[#0d6b3b] to-[#084d2a] p-6 text-white">
        <p className="text-xs font-bold uppercase tracking-widest text-white/70">Lesson note update</p>
        <h1 className="mt-2 text-2xl font-bold">{className} · {subject}</h1>
        <p className="mt-1 text-sm text-white/75">Week {plan.weekNumber}</p>
      </header>

      <section role="status" className={`flex gap-3 rounded-xl border p-4 text-sm ${returned ? 'border-[#f0d7d2] bg-[#fff5f2] text-[#7d3026]' : status === 'APPROVED' ? 'border-[#cce6d3] bg-[#f0f8f2] text-[#245337]' : 'border-[#cbd8f4] bg-[#f0f4fd] text-[#263b70]'}`}>
        {returned ? <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" /> : status === 'APPROVED' ? <CheckCircle className="h-5 w-5 shrink-0" aria-hidden="true" /> : <Info className="h-5 w-5 shrink-0" aria-hidden="true" />}
        <div>
          <p className="font-bold">{returned ? 'Returned for changes' : status === 'APPROVED' ? 'Lesson note approved' : 'Lesson note status updated'}</p>
          {feedback && (
            <div className="mt-2">
              <p className="font-semibold">Admin feedback</p>
              <p className="mt-1 whitespace-pre-wrap">{feedback}</p>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-[#e5e9e3] bg-white p-5">
        <h2 className="font-bold text-[#26342b]">Submitted lesson note</h2>
        <div className="mt-4 space-y-4">
          {plan.lessons.map((lesson) => (
            <article key={lesson._id || lesson.day} className="rounded-xl border border-[#e5e9e3] p-4">
              <h3 className="font-bold text-[#26342b]">{lesson.day}</h3>
              {[
                ['Strand', lesson.strand],
                ['Sub strand', lesson.subStrand],
                ['Content standard', lesson.contentStandard],
                ['Indicator', lesson.indicator],
                ['Performance indicator', lesson.performanceIndicator],
              ].map(([label, value]) => value && (
                <p key={label} className="mt-2 text-sm text-[#34443a]">
                  <span className="font-semibold">{label}:</span> {value}
                </p>
              ))}
              {[
                ['Starter', lesson.phase1Html],
                ['New learning', lesson.phase2Html],
                ['Reflection', lesson.phase3Html],
              ].map(([label, value]) => value && (
                <div key={label} className="mt-3">
                  <h4 className="text-sm font-semibold text-[#34443a]">{label}</h4>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-[#5b655e]">{value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()}</p>
                </div>
              ))}
            </article>
          ))}
        </div>
        {returned && (
          <button type="button" onClick={openLessonNote} className="mt-5 rounded-xl bg-[#0d6b3b] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0a522e]">
            Open lesson note to make changes
          </button>
        )}
      </section>
    </div>
  );
};

export default LessonNoteNotification;
