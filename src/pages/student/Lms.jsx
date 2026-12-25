import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getStudentLms, startStudentLmsAssessment, submitStudentLmsAssessment } from '../../services/student';
import api from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { BookOpen, Bell, ClipboardList, CheckCircle2, Clock, ChevronRight, ChevronLeft, Calendar, Sparkles, Loader2, AlertCircle, RefreshCw, Video } from 'lucide-react';
import { STUDENT_ROUTES } from '../../utils/constants';
import AssessmentPreview from '../../components/lms/AssessmentPreview';
import StudentQuizView from '../../components/lms/StudentQuizView';
import ResourcePreview from "../../components/lms/ResourcePreview";
import AITutorChat from '../../components/ai/AITutorChat';
import LessonNoteCard from '../../components/ai/LessonNoteCard';
import LessonWorkspace from '../../components/ai/LessonWorkspace';
import LessonFABs from '../../components/ai/LessonFABs';
import LessonBottomSheet from '../../components/ai/LessonBottomSheet';
import LessonNotesCell from '../../components/ai/LessonNotesCell';

const isNew = (date) => {
  if (!date) return false;
  return Date.now() - new Date(date).getTime() < 7 * 24 * 60 * 60 * 1000;
};

const Lms = () => {
  const toast = useToast();
  const { user } = useAuth();
  const isDemo = typeof window !== 'undefined' && localStorage.getItem('auth_token') === 'student-demo-token';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('courses');
  const [selected, setSelected] = useState(null);
  const [openModule, setOpenModule] = useState(null);
  const [view, setView] = useState('home');
  const [taking, setTaking] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [previewAssessment, setPreviewAssessment] = useState(null);
  const [meetingRoom, setMeetingRoom] = useState(null);
  const [meetings, setMeetings] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [activeLessonId, setActiveLessonId] = useState(null);
  const [activeStudyPlanId, setActiveStudyPlanId] = useState(null);
  const [lessonView, setLessonView] = useState(null);
  const [feedbackAssessment, setFeedbackAssessment] = useState(null);
  const [workspaceSheetOpen, setWorkspaceSheetOpen] = useState(false);

  const load = async () => {
    if (isDemo) {
      const d = { student: { name: user?.name || 'Student', class: user?.studentClass || '' }, studyPlans: [], assessments: [] };
      setData(d);
      setLoading(false);
      return d;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getStudentLms();
      const payload = res?.data?.data || res?.data || null;
      setData(payload);
      try { const mr = await api.get('/student/lms/meetings'); setMeetings(mr.data.data || []); } catch {}
      const courses = payload?.studyPlans || [];
      if (courses.length && !selected) {
        setSelected(courses[0]);
        setOpenModule(courses[0]?.lessons?.[0]?.id || null);
        setActiveLessonId(courses[0]?.lessons?.[0]?.id || null);
        setActiveStudyPlanId(courses[0]?._id || null);
      }
      // resume in-progress assessment
      try {
        const saved = JSON.parse(localStorage.getItem('lms_taking') || 'null');
        if (saved?.assessmentId) {
          const a = (payload?.assessments || []).find((x) => x._id === saved.assessmentId);
          if (a && !a.submission) {
            setTaking(a);
            setExpiresAt(saved.expiresAt);
            setView('taking');
          } else {
            localStorage.removeItem('lms_taking');
          }
        }
      } catch {}
      return payload;
    } catch (e) {
      setError('Could not load learning materials.');
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (selectedCourse) {
      setActiveLessonId(selectedCourse?.lessons?.[0]?._id || null);
      setActiveStudyPlanId(selectedCourse?._id || null);
    }
  }, [selectedCourse]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-2 text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-[13px] font-semibold">Loading your learning materials...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-amber-600" />
          <p className="text-[13px] font-semibold text-amber-900">{error}</p>
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-[12px] font-extrabold text-white hover:bg-amber-700">
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </div>
    );
  }

  if (view === 'preview' && previewAssessment) {
    return (
      <AssessmentPreview
        assessment={previewAssessment}
        onBack={() => { setView('home'); setPreviewAssessment(null); }}
        onStart={async (a) => {
          try {
            const res = await startStudentLmsAssessment(a._id);
            const payload = res?.data?.data || res?.data;
            if (payload?.locked) {
              toast.info('This assessment has already been submitted.');
              setView('home');
              setPreviewAssessment(null);
              load();
              return;
            }
            setTaking(a);
            setExpiresAt(payload?.expiresAt || null);
            setView('taking');
            try { localStorage.setItem('lms_taking', JSON.stringify({ assessmentId: a._id, expiresAt: payload?.expiresAt })); } catch {}
          } catch (e) {
            toast.error(e?.response?.data?.message || 'Could not start assessment');
          }
        }}
      />
    );
  }
  if (view === 'taking' && taking) {
    return (
      <StudentQuizView
        assessment={taking}
        student
        submitUrl={`/student/lms/assessments/${taking._id}/submit`}
        expiresAt={expiresAt}
        onDone={() => { setTaking(null); setExpiresAt(null); setView('home'); try { localStorage.removeItem('lms_taking'); } catch {} load(); }}
      />
    );
  }

  if (view === 'feedback' && feedbackAssessment) {
    const a = feedbackAssessment;
    const sub = a.submission || {};
    const questions = a.questions || [];
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <button type="button" onClick={() => { setView('home'); setFeedbackAssessment(null); load(); }} className="text-sm text-slate-600 hover:text-slate-900">← Back</button>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-extrabold text-ink">{a.title}</h2>
          <p className="text-xs text-slate-500 mt-1">{a.className} · {a.subject}</p>
          <div className="mt-3 flex items-center gap-3">
            {sub.resultsReleased ? (
              <span className="text-[12px] font-extrabold text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full">Score: {sub.totalScore ?? 0} / {(a.questions || []).reduce((s, q) => s + (q.points || 0), 0)}</span>
            ) : (
              <span className="text-[12px] font-extrabold text-amber-700 bg-amber-100 px-3 py-1 rounded-full">Grading in progress</span>
            )}
            <span className="text-[12px] font-extrabold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">{sub.status}</span>
          </div>
        </div>
        <div className="space-y-3">
          {(sub.answers || []).map((ans, idx) => {
            const q = questions.find((x) => String(x._id) === String(ans.questionId));
            const isEssay = q?.type === 'essay';
            const cardClass = isEssay
              ? 'border-amber-200 bg-amber-50/40'
              : ans.isCorrect
              ? 'border-emerald-200 bg-emerald-50/40'
              : 'border-rose-200 bg-rose-50/40';
            return (
              <div key={ans.questionId || idx} className={`rounded-2xl border p-5 shadow-sm space-y-2 ${cardClass}`}>
                <p className="text-[13px] font-extrabold text-ink">Q{idx + 1}. {q?.questionText}</p>
                <div className="bg-white/70 p-3 rounded-xl text-[12.5px] text-slate-700 whitespace-pre-wrap">{ans.studentAnswer}</div>
                {q?.type === 'multiple_choice' && (
                  <p className={`text-[11.5px] font-semibold ${ans.isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>Correct: {q.correctAnswer} · {ans.isCorrect ? '✓ Correct' : '✗ Incorrect'} · {ans.scoreAwarded} pts</p>
                )}
                {isEssay && (
                  <p className="text-[11.5px] font-semibold text-amber-700">Essay · {ans.scoreAwarded} pts awarded{ans.teacherFeedback ? '' : ' (pending review)'}</p>
                )}
                {ans.teacherFeedback && (
                  <div className="bg-emerald-50 border border-emerald-100 p-3 rounded-xl">
                    <p className="text-[11px] font-extrabold text-emerald-800 mb-1">Teacher feedback</p>
                    <p className="text-[12.5px] text-emerald-900 whitespace-pre-wrap">{ans.teacherFeedback}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (selectedCourse) {
    const c = selectedCourse;
    const lessons = c.lessons || [];

    // Compute completion + sequential accessibility for every lesson
    const lessonStatuses = lessons.map((l, idx) => {
      const linkedAssessment = l.assessmentId ? (data?.assessments || []).find((a) => String(a._id) === String(l.assessmentId)) : null;
      const sub = linkedAssessment?.submission;
      const totalPts = linkedAssessment ? (linkedAssessment.questions || []).reduce((s, q) => s + (q.points || 0), 0) : 0;
      const passed = !linkedAssessment || (!!sub && totalPts > 0 && (sub.totalScore || 0) >= 0.5 * totalPts);
      const completed = !!linkedAssessment && !!sub && passed;
      return { lesson: l, index: idx, completed, accessible: true };
    });

    const accessibleStatuses = lessonStatuses.map((s, idx) => {
      if (idx === 0) return { ...s, accessible: true };
      const prev = lessonStatuses[idx - 1];
      return { ...s, accessible: prev.completed };
    });

    const completedCount = accessibleStatuses.filter((s) => s.completed).length;

    // ─── Single lesson screen (own screen, sequential) ───
    if (lessonView !== null) {
      const current = accessibleStatuses[lessonView];
      if (!current || !current.accessible) {
        return (
          <div className="max-w-4xl mx-auto py-12 text-center">
            <button
              type="button"
              onClick={() => setLessonView(null)}
              className="text-sm text-slate-600 hover:text-slate-900 mb-6 inline-flex items-center gap-1.5"
            >
              ← Back to Course
            </button>
            <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
              <p className="text-slate-500">This lesson is not yet accessible. Complete the previous lesson to continue.</p>
            </div>
          </div>
        );
      }

      const linkedAssessment = current.lesson.assessmentId ? (data?.assessments || []).find((a) => String(a._id) === String(current.lesson.assessmentId)) : null;
      const sub = linkedAssessment?.submission;
      const totalPts = linkedAssessment ? (linkedAssessment.questions || []).reduce((s, q) => s + (q.points || 0), 0) : 0;

      // ─── Lesson Reader Card (shared by desktop + mobile) ───
      const renderLessonReader = () => (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
          {/* Header Metadata */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="bg-emerald-50 text-emerald-800 border border-emerald-200/70 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
              {c.className}
            </span>
            <span className="bg-emerald-50 text-emerald-800 border border-emerald-200/70 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
              {c.term}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-ink mb-4">{current.lesson.title}</h1>

          {/* Structured Lesson Sections */}
          {current.lesson.content && (
            <div className="prose prose-sm max-w-none text-slate-700 mb-6" dangerouslySetInnerHTML={{ __html: current.lesson.content }} />
          )}

          {/* Resources Footer */}
          {(current.lesson.resourceLinks || []).length > 0 && (
            <div className="pt-6 border-t border-slate-100">
              <p className="text-[11px] font-bold text-slate-500 uppercase mb-3">Resources</p>
              <div className="space-y-2">
                {(current.lesson.resourceLinks || []).map((r, j) => (
                  <ResourcePreview key={j} resource={r} />
                ))}
              </div>
            </div>
          )}

          {linkedAssessment && (
            <div className="pt-4 border-t border-slate-100 space-y-2">
              {sub ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-[11.5px] font-bold px-2 py-1 rounded-full ${current.completed ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                    {current.completed ? 'Passed' : 'Failed'}: {sub.totalScore ?? 0}/{totalPts} ({totalPts ? Math.round(((sub.totalScore || 0) / totalPts) * 100) : 0}%)
                  </span>
                  {!current.completed && (
                    <button type="button" onClick={() => { setPreviewAssessment(linkedAssessment); setView('preview'); }} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-[11.5px] font-extrabold text-white hover:bg-rose-700">Retake assessment</button>
                  )}
                  {sub.status === 'graded' && current.completed && (
                    <button type="button" onClick={() => { setFeedbackAssessment(linkedAssessment); setView('feedback'); }} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-[11.5px] font-extrabold text-slate-700 hover:bg-slate-200">View feedback</button>
                  )}
                </div>
              ) : (
                <button type="button" onClick={() => { setPreviewAssessment(linkedAssessment); setView('preview'); }} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-3 py-1.5 text-[11.5px] font-extrabold text-white hover:bg-emerald-700">Take assessment: {linkedAssessment.title}</button>
              )}
              {!current.completed && sub && <p className="text-[11px] text-rose-600">You need at least 50% to pass and unlock the next lesson.</p>}
            </div>
          )}

          {!linkedAssessment && current.completed && (
            <p className="text-[11px] text-emerald-600 mt-2">Lesson completed.</p>
          )}

          <div className="mt-6 flex justify-between gap-4">
            <button
              type="button"
              onClick={() => setLessonView(lessonView - 1)}
              disabled={lessonView === 0}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11.5px] font-extrabold transition-colors ${lessonView === 0 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}"
            >
              ← Previous
            </button>
            <button
              type="button"
              onClick={() => setLessonView(lessonView + 1)}
              disabled={!current.completed || lessonView === lessons.length - 1}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11.5px] font-extrabold transition-colors ${!current.completed || lessonView === lessons.length - 1 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-emerald-800 text-white hover:bg-emerald-700'}"
            >
              Next →
            </button>
          </div>
        </div>
      );

      return (
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Top Navigation Bar */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setLessonView(null)}
              className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Back to Course</span>
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Lesson {lessonView + 1} of {lessons.length}</span>
              <span className="bg-emerald-50 text-emerald-800 border border-emerald-200/70 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                {completedCount}/{lessons.length} completed
              </span>
            </div>
          </div>

          {/* Desktop: two-column layout with sticky right sidebar */}
          <div className="hidden lg:flex gap-6">
            <div className="flex-1 min-w-0">
              {renderLessonReader()}
            </div>

            <aside className="w-full lg:w-[400px] xl:w-[420px] shrink-0">
              <div className="lg:sticky lg:top-6 h-[640px] lg:h-[calc(100vh-7.5rem)] flex flex-col">
                <LessonWorkspace
                  lessonId={current.lesson._id || null}
                  studyPlanId={c._id || null}
                  className="flex-1"
                />
              </div>
            </aside>
          </div>

          {/* Mobile: full-width lesson content */}
          <div className="lg:hidden">
            {renderLessonReader()}
          </div>

          {/* Mobile FABs */}
          <LessonFABs
            onNoteOpen={() => setWorkspaceSheetOpen(true)}
            onAIOpen={() => setWorkspaceSheetOpen(true)}
          />

          {/* Mobile bottom sheet - unified workspace with tabs */}
          <LessonBottomSheet
            isOpen={workspaceSheetOpen}
            onClose={() => setWorkspaceSheetOpen(false)}
            title="Lesson Workspace"
          >
            <LessonWorkspace
              lessonId={current.lesson._id || null}
              studyPlanId={c._id || null}
            />
          </LessonBottomSheet>
        </div>
      );
    }

    // ─── Lesson table view ───
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => setSelectedCourse(null)} className="text-sm text-slate-600 hover:text-slate-900">← Back</button>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400">{completedCount}/{lessons.length} completed</span>
            <div className="h-1.5 w-32 bg-slate-200 rounded-full overflow-hidden">
              <div className={`h-full bg-brand-700`} style={{ width: lessons.length ? (completedCount / lessons.length) * 100 : 0 }} />
            </div>
          </div>
        </div>

        <h2 className="text-2xl font-extrabold text-ink tracking-tight">{c.title}</h2>
        <p className="text-[11px] text-slate-400">{c.className} · {c.subject} · {c.term} {c.academicYear}</p>
        <p className="text-[12.5px] text-slate-600">{c.description}</p>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-6 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">#</th>
                <th className="px-6 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Lesson</th>
                <th className="px-6 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accessibleStatuses.map(({ lesson, index, completed, accessible }) => {
                const linkedAssessment = lesson.assessmentId ? (data?.assessments || []).find((a) => String(a._id) === String(lesson.assessmentId)) : null;
                const sub = linkedAssessment?.submission;
                return (
                  <tr key={index} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 text-[11px] font-extrabold text-slate-400">{index + 1}</td>
                    <td className="px-6 py-4">
                      {accessible ? (
                        <button
                          type="button"
                          onClick={() => setLessonView(index)}
                          className="flex items-center gap-2 w-full text-left text-[13px] font-extrabold text-ink hover:text-brand-700 transition-colors"
                        >
                          {lesson.title}
                        </button>
                      ) : (
                        <span className="text-[13px] font-extrabold text-slate-400">{lesson.title}</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {completed ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="h-3 w-3" /> Completed
                        </span>
                      ) : accessible ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-brand-700 bg-brand-50 px-2 py-0.5 rounded-full">
                          Available
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400 bg-slate-50 px-2 py-0.5 rounded-full">
                          Locked
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {!accessible ? (
                        <span className="text-[10px] text-slate-400">—</span>
                      ) : (
                        <LessonNotesCell lessonId={lesson._id || null} studyPlanId={c._id || null} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {lessons.length === 0 && <p className="text-sm text-slate-500">No lessons available yet.</p>}

        <AITutorChat lessonId={accessibleStatuses[0]?.lesson?._id || null} studyPlanId={c._id || null} />
      </div>
    );
  }

  if (meetingRoom) {
    return (
      <div className="space-y-4 max-w-6xl mx-auto">
        <button type="button" onClick={() => setMeetingRoom(null)} className="text-sm text-slate-600 hover:text-slate-900">← Back</button>
        <div className="aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-black">
          <iframe src={`https://meet.jit.si/${encodeURIComponent(meetingRoom)}#config.prejoinPageEnabled=false`} className="w-full h-full" allow="camera; microphone; fullscreen; display-capture" />
        </div>
      </div>
    );
  }

  const studyPlans = data?.studyPlans || [];
  const assessments = (data?.assessments || []).filter((a) => !a.attachedToLesson);
  const newAssessments = assessments.filter((a) => isNew(a.createdAt) && !a.submission).length;

  const TABS = [
    { key: 'courses', label: 'Courses', icon: BookOpen, count: studyPlans.length },
    { key: 'assessments', label: 'Assessments', icon: ClipboardList, count: newAssessments },
    { key: 'meetings', label: 'Join Class Meeting', icon: Video, count: meetings.length },
  ];

  // "Courses" view maps study plans grouped; reuse studyPlans as course list proxy
  const courseList = studyPlans;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><BookOpen className="h-5 w-5" /></div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Learning (LMS)</h1>
            <p className="text-[13px] font-semibold text-slate-500">Courses, assessments and study plans from your teachers</p>
          </div>
        </div>
        <Link to={STUDENT_ROUTES.notifications} className="relative inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-[12px] font-bold text-slate-700 hover:bg-slate-200">
          <Bell className="h-4 w-4" /> Notifications
        </Link>
      </div>

      <div className="flex gap-2 flex-wrap">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.key} type="button" onClick={() => setTab(t.key)} className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-[12.5px] font-bold transition ${tab === t.key ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
              <Icon className="h-4 w-4" />
              {t.label}
              {t.count > 0 && <span className={`ml-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold ${tab === t.key ? 'bg-white text-brand-700' : 'bg-rose-500 text-white'}`}>{t.count}</span>}
            </button>
          );
        })}
      </div>

       {tab === 'courses' && (
        <div className="space-y-3">
          {courseList.length === 0 && <p className="text-sm text-slate-500">No courses available yet.</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {courseList.map((c) => (
              <div key={c._id} className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                {c.coverImage && <img src={c.coverImage} alt={c.title} className="h-32 w-full object-cover" />}
                <div className="p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[13px] font-extrabold text-ink">{c.title}</p>
                    {isNew(c.createdAt) && <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-rose-600 bg-rose-100 px-2 py-0.5 rounded-md"><Sparkles className="h-3 w-3" />New</span>}
                  </div>
                  <p className="text-[11px] text-slate-400">{c.className} · {c.subject}</p>
                  <p className="text-[12.5px] text-slate-600">{c.description}</p>
                  <p className="text-[11px] text-slate-400">{(c.lessons || []).length} lessons</p>
                  <button type="button" onClick={() => setSelectedCourse(c)} className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-3 py-1.5 text-[11.5px] font-extrabold text-white hover:bg-brand-800">Open course</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'assessments' && (
        <div className="space-y-3">
          {assessments.length === 0 && <p className="text-sm text-slate-500">No assessments assigned yet.</p>}
          {assessments.map((a) => (
            <div key={a._id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-[13px] font-extrabold text-ink truncate">{a.title}</p>
                  {isNew(a.createdAt) && !a.submission && <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-rose-600 bg-rose-100 px-2 py-0.5 rounded-md"><Sparkles className="h-3 w-3" />New</span>}
                </div>
                <p className="text-[11px] text-slate-400">{a.className} · {a.subject}</p>
                <p className="text-[11px] text-amber-600 mt-0.5 flex items-center gap-1"><Clock className="h-3 w-3" />Due {a.dueDate ? new Date(a.dueDate).toLocaleString() : '-'}</p>
                {a.durationMinutes > 0 && <p className="text-[11px] text-blue-600 mt-0.5 flex items-center gap-1"><Clock className="h-3 w-3" />Time limit: {a.durationMinutes} min</p>}
                {a.submission && (a.submission.resultsReleased ? (
                  <p className="text-[11.5px] text-emerald-700 mt-1 flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Score: {a.submission.totalScore} / {(a.questions || []).reduce((s, q) => s + (q.points || 0), 0)} · {a.submission.status}</p>
                ) : (
                  <p className="text-[11.5px] text-amber-700 mt-1 flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Grading in progress</p>
                ))}
              </div>
              {!a.submission ? (
                <button type="button" onClick={() => { setPreviewAssessment(a); setView('preview'); }} className="rounded-xl bg-brand-700 px-3 py-1.5 text-[11.5px] font-extrabold text-white hover:bg-brand-800 shrink-0">Open</button>
              ) : (
                <button type="button" onClick={() => { setFeedbackAssessment(a); setView('feedback'); }} className="rounded-xl bg-slate-100 px-3 py-1.5 text-[11.5px] font-extrabold text-slate-700 hover:bg-slate-200 shrink-0">View feedback</button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'meetings' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Live classes for your class.</p>
            <button type="button" onClick={async () => { try { const mr = await api.get('/student/lms/meetings'); setMeetings(mr.data.data || []); } catch {} }} className="text-xs text-teal-700 font-semibold">Refresh</button>
          </div>
          {meetings.length === 0 && <p className="text-sm text-slate-500">No live classes right now.</p>}
          {meetings.map((m) => (
            <div key={m._id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm gap-3">
              <div className="min-w-0">
                <p className="text-[13px] font-extrabold text-ink">{m.title}</p>
                <p className="text-[11px] text-slate-400">{m.className} · Live</p>
              </div>
               <button type="button" onClick={() => { const link = m.meetingLink || (m.roomName ? `https://meet.jit.si/${encodeURIComponent(m.roomName)}#config.prejoinPageEnabled=false` : null); if (link) window.open(link, '_blank'); }} className="rounded-xl bg-teal-600 px-3 py-1.5 text-[11.5px] font-extrabold text-white hover:bg-teal-700 shrink-0">Join</button>
            </div>
          ))}
        </div>
      )}

    {/* Floating AI tutor widget — desktop/tablet only; mobile uses FABs */}
    <div className="hidden sm:flex">
      <AITutorChat lessonId={activeLessonId || (selectedCourse?.lessons?.[0]?._id || (data?.studyPlans || [])[0]?.lessons?.[0]?.id)} studyPlanId={activeStudyPlanId || (selectedCourse?._id || (data?.studyPlans || [])[0]?._id)} />
    </div>
    <LessonNoteCard lessonId={activeLessonId || (selectedCourse?.lessons?.[0]?._id || (data?.studyPlans || [])[0]?.lessons?.[0]?.id)} studyPlanId={activeStudyPlanId || (selectedCourse?._id || (data?.studyPlans || [])[0]?._id)} />
    </div>
  );
};

export default Lms;
