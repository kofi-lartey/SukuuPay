import React, { useMemo, useState, useEffect } from "react";
import {
  BookOpen,
  ClipboardList,
  ChevronRight,
  Eye,
  Pencil,
  Trash2,
  X,
  Video,
  Upload,
  Search,
  Plus,
  RefreshCw,
  GraduationCap,
  FileCheck2,
  BookMarked,
} from "lucide-react";
import AssessmentAuthoringView from "../../components/lms/AssessmentAuthoringView";
import GradingInterfaceView from "../../components/lms/GradingInterfaceView";
import CourseUploadInterface from "../../components/lms/CourseUploadInterface";
import ResourcePreview from "../../components/lms/ResourcePreview";
import BulkLmsManager from "../../components/lms/BulkLmsManager";
import api from "../../services/api";
import { useToast } from "../../hooks/useToast";
import TeacherPageHeader from "../../components/teacher/TeacherPageHeader";

export default function TeacherLms() {
  const toast = useToast();
  const [view, setView] = useState("hub");
  const [assessments, setAssessments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedAssessment, setSelectedAssessment] = useState(null);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [editingAssessment, setEditingAssessment] = useState(null);
  const [studyPlans, setStudyPlans] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [loadingAssessments, setLoadingAssessments] = useState(false);
  const [assessmentSearch, setAssessmentSearch] = useState("");
  const [courseSearch, setCourseSearch] = useState("");
  const [courseStatus, setCourseStatus] = useState("all");
  const [teacherClasses, setTeacherClasses] = useState([]);
  const [editingPlan, setEditingPlan] = useState(null);
  const [previewPlan, setPreviewPlan] = useState(null);
  const [meetingClass, setMeetingClass] = useState("");
  const [meetingTitle, setMeetingTitle] = useState("");
  const [meetingStart, setMeetingStart] = useState("");
  const [meetingEnd, setMeetingEnd] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [meetings, setMeetings] = useState([]);
  const [meetingRoom, setMeetingRoom] = useState(null);
  const [gradebook, setGradebook] = useState([]);
  const [loadingGradebook, setLoadingGradebook] = useState(false);
  const [gradebookSearch, setGradebookSearch] = useState("");
  const filteredPlans = useMemo(() => {
    const query = courseSearch.trim().toLowerCase();
    return studyPlans.filter((plan) => {
      const matchesSearch = !query || [
        plan.title,
        plan.className,
        plan.subject,
        plan.description,
      ].some((value) => String(value || "").toLowerCase().includes(query));
      const matchesStatus = courseStatus === "all" || plan.status === courseStatus;
      return matchesSearch && matchesStatus;
    });
  }, [studyPlans, courseSearch, courseStatus]);
  const filteredAssessments = useMemo(() => {
    const query = assessmentSearch.trim().toLowerCase();
    return assessments.filter((assessment) =>
      !query || [assessment.title, assessment.status, assessment.className]
        .some((value) => String(value || "").toLowerCase().includes(query))
    );
  }, [assessments, assessmentSearch]);
  const filteredGradebook = useMemo(() => {
    const query = gradebookSearch.trim().toLowerCase();
    return gradebook.filter((classGrades) =>
      !query || String(classGrades.className || "").toLowerCase().includes(query)
    );
  }, [gradebook, gradebookSearch]);

  useEffect(() => {
    api.get("/teacher/classes").then((r) => {
      let cls = r.data.data?.classes || [];
      if (!cls.length) {
        api.get("/teacher/classes/available").then((r2) => {
          const c = (r2.data.data?.classes || []).map((x) => ({ className: x.className }));
          setTeacherClasses(c);
          if (c.length) setMeetingClass(c[0].className);
        }).catch(() => {});
      } else {
        setTeacherClasses(cls);
        if (cls.length) setMeetingClass(cls[0].className);
      }
    }).catch(() => {});
    loadMeetings();
  }, []);
  const loadAssessments = async () => {
    setLoadingAssessments(true);
    try {
      const r = await api.get("/teacher/lms/assessments");
      setAssessments(r.data.data || []);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not load assessments.");
    } finally {
      setLoadingAssessments(false);
    }
  };

  const loadStudyPlans = async () => {
    setLoadingPlans(true);
    try {
      const r = await api.get("/teacher/lms/studyplans");
      setStudyPlans(r.data.data || []);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not load courses.");
    } finally {
      setLoadingPlans(false);
    }
  };

  const loadGradebook = async () => {
    setLoadingGradebook(true);
    try {
      const r = await api.get("/teacher/lms/gradebook");
      setGradebook(r.data.data || []);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Could not load the gradebook.");
    } finally {
      setLoadingGradebook(false);
    }
  };
  const openGrading = async (a) => {
    setSelectedAssessment(a);
    const r = await api.get(`/teacher/lms/assessments/${a._id}/submissions`);
    setSubmissions(r.data.data || []);
    setView("gradingList");
  };

  const loadMeetings = async () => {
    try { const r = await api.get("/teacher/lms/meetings"); setMeetings(r.data.data || []); } catch {}
  };
  const deletePlan = async (plan) => {
    if (!window.confirm(`Delete "${plan.title}"?`)) return;
    try {
      await api.delete(`/teacher/lms/studyplans/${plan._id}`);
      setStudyPlans((p) => p.filter((x) => x._id !== plan._id));
    } catch (e) {
      toast.error(e?.response?.data?.message || "Delete failed");
    }
  };

  return (
    <div className="space-y-5 pb-6 text-ink">
      {view === "hub" && (
        <div className="mx-auto max-w-6xl space-y-5">
          <TeacherPageHeader
            title="Learning hub"
            description="Create learning materials, follow student progress, and bring your classes together."
            icon={BookOpen}
          />
          <section aria-label="Learning hub tools" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[
              {
                title: "Assessments",
                description: "Create quizzes, assign them, and review student submissions.",
                icon: ClipboardList,
                tone: "bg-amber-50 text-amber-700",
                action: () => { loadAssessments(); setView("assessments"); },
              },
              {
                title: "My Courses",
                description: "Search, preview, and update your courses and lessons.",
                icon: BookMarked,
                tone: "bg-brand-50 text-brand-700",
                action: () => { loadStudyPlans(); setView("courses"); },
              },
              {
                title: "Upload course",
                description: "Add course content and organize lessons for your class.",
                icon: Upload,
                tone: "bg-emerald-50 text-emerald-700",
                action: () => setView("courseUpload"),
              },
              {
                title: "Live meetings",
                description: "Schedule or start a live online class with your students.",
                icon: Video,
                tone: "bg-teal-50 text-teal-700",
                action: () => { setMeetingRoom("SukuuPay-Meeting"); setView("meeting"); },
              },
              {
                title: "Gradebook",
                description: "Review assessment results and cumulative student scores.",
                icon: GraduationCap,
                tone: "bg-violet-50 text-violet-700",
                action: () => { loadGradebook(); setView("gradebook"); },
              },
            ].map(({ title, description, icon: Icon, tone, action }) => (
              <button
                key={title}
                type="button"
                onClick={action}
                className="group flex min-h-40 flex-col rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md"
              >
                <span className="flex w-full items-center justify-between">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:text-brand-700" aria-hidden="true" />
                </span>
                <span className="mt-4 text-base font-extrabold text-ink">{title}</span>
                <span className="mt-1 text-[12px] leading-relaxed text-slate-500">{description}</span>
              </button>
            ))}
          </section>
        </div>
      )}

      {view === "assessments" && (
        <div className="mx-auto max-w-6xl space-y-5">
          <TeacherPageHeader
            title="Assessments"
            description="Create activities, review submissions, and provide feedback to students."
            icon={ClipboardList}
          >
            <button type="button" onClick={loadAssessments} disabled={loadingAssessments} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-60">
              <RefreshCw className={`h-3.5 w-3.5 ${loadingAssessments ? "animate-spin" : ""}`} aria-hidden="true" />
              Refresh
            </button>
            <button onClick={() => { setEditingAssessment(null); setView("authoring"); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-3 text-xs font-extrabold text-brand-800 transition hover:bg-emerald-50">
              <Plus className="h-4 w-4" aria-hidden="true" /> Create assessment
            </button>
          </TeacherPageHeader>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={assessmentSearch}
              onChange={(e) => setAssessmentSearch(e.target.value)}
              placeholder="Search assessments by title, class, or status"
              aria-label="Search assessments"
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </div>
          {loadingAssessments && assessments.length === 0 ? (
            <div className="flex min-h-36 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-500">
              <RefreshCw className="h-4 w-4 animate-spin text-brand-700" aria-hidden="true" /> Loading assessments…
            </div>
          ) : filteredAssessments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
              <ClipboardList className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-extrabold text-ink">
                {assessments.length ? "No assessments match your search" : "No assessments yet"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {assessments.length ? "Try a different search term." : "Create an assessment to get started."}
              </p>
              {assessments.length > 0 && (
                <button type="button" onClick={() => setAssessmentSearch("")} className="mt-3 text-xs font-bold text-brand-700 hover:underline">
                  Clear search
                </button>
              )}
            </div>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {filteredAssessments.map((a) => (
                <li key={a._id} className="flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-200 hover:shadow-md sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-sm font-extrabold text-ink">{a.title}</h2>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold capitalize text-slate-600">{a.status || "Draft"}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {[a.className, a.subject, a.questions?.length ? `${a.questions.length} questions` : ""].filter(Boolean).join(" · ") || "Assessment"}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button onClick={() => { setEditingAssessment(a); setView("authoring"); }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50">
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                    </button>
                    <button onClick={() => openGrading(a)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand-700 px-3 text-xs font-bold text-white transition hover:bg-brand-800">
                      <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" /> Review
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <button onClick={() => setView("hub")} className="text-xs font-bold text-brand-700 hover:underline">← Back to Learning Hub</button>
        </div>
      )}

      {view === "authoring" && <AssessmentAuthoringView assessment={editingAssessment} onBack={() => { setEditingAssessment(null); setView("assessments"); }} onDone={() => { setEditingAssessment(null); loadAssessments(); setView("assessments"); }} />}


      {view === "gradingList" && (
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold">{selectedAssessment?.title} — Submissions</h1>
            <button onClick={() => setView("assessments")} className="text-xs text-gray-500">← Back</button>
          </div>
          <ul className="space-y-2">
            {submissions.map((s) => (
              <li key={s._id} className="bg-white border border-gray-100 rounded-xl p-3 flex justify-between items-center">
                <span className="text-sm">{s.studentId?.studentName} — <span className="text-xs text-gray-500">{s.status}{s.status === 'graded' ? ` · ${s.totalScore} / ${(selectedAssessment?.questions || []).reduce((sum, q) => sum + (q.points || 0), 0)}` : ''}</span></span>
                <div className="flex gap-2">
                  <button onClick={() => { setSelectedSubmission(s._id); setView("grading"); }} className="text-xs text-emerald-700 font-semibold">{s.status === 'graded' ? 'Edit' : 'Open'}</button>
                  <button onClick={async () => { try { await api.post(`/teacher/lms/submissions/${s._id}/reset`); openGrading(selectedAssessment); } catch (e) { toast.error("Reassign failed"); } }} className="text-xs text-amber-700 font-semibold">Reassign</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {view === "grading" && <GradingInterfaceView submissionId={selectedSubmission} onBack={() => setView("gradingList")} onNext={() => setView("gradingList")} />}
      {view === "courseUpload" && <CourseUploadInterface onBack={() => setView("hub")} onUpload={() => { loadStudyPlans(); setView("courses"); }} />}

      {view === "courseEdit" && <CourseUploadInterface plan={editingPlan} onBack={() => { setEditingPlan(null); setView("courses"); }} onUpload={() => { setEditingPlan(null); loadStudyPlans(); setView("courses"); }} />}

      {view === "courses" && (
        <div className="mx-auto max-w-6xl space-y-5">
          <TeacherPageHeader
            title="My courses"
            description="Manage your course content, lessons, and learning resources."
            icon={BookOpen}
          >
            <button type="button" onClick={loadStudyPlans} disabled={loadingPlans} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-60">
              <RefreshCw className={`h-3.5 w-3.5 ${loadingPlans ? "animate-spin" : ""}`} aria-hidden="true" />
              Refresh
            </button>
            <button onClick={() => setView("courseUpload")} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-3 text-xs font-extrabold text-brand-800 transition hover:bg-emerald-50">
              <Plus className="h-4 w-4" aria-hidden="true" /> New course
            </button>
          </TeacherPageHeader>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <label className="relative">
              <span className="sr-only">Search courses</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="Search title, subject, or class"
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              />
            </label>
            <select
              aria-label="Filter courses by status"
              value={courseStatus}
              onChange={(e) => setCourseStatus(e.target.value)}
              className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            >
              <option value="all">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
          {loadingPlans ? (
            <div className="flex min-h-36 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-500">
              <RefreshCw className="h-4 w-4 animate-spin text-brand-700" aria-hidden="true" /> Loading courses…
            </div>
          ) : filteredPlans.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
              <BookOpen className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-extrabold text-ink">
                {studyPlans.length ? "No courses match these filters" : "No courses uploaded yet"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {studyPlans.length ? "Adjust your search or status filter." : "Create your first course to share learning materials."}
              </p>
              {!studyPlans.length && (
                <button onClick={() => setView("courseUpload")} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-xs font-bold text-white hover:bg-brand-800">
                  <Plus className="h-4 w-4" aria-hidden="true" /> Create course
                </button>
              )}
              {studyPlans.length > 0 && (
                <button type="button" onClick={() => { setCourseSearch(""); setCourseStatus("all"); }} className="mt-3 text-xs font-bold text-brand-700 hover:underline">
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <ul className="grid gap-3 lg:grid-cols-2">
              {filteredPlans.map((p) => (
                <li key={p._id} className="flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-200 hover:shadow-md">
                  <div className="flex items-center gap-3 min-w-0">
                    {p.coverImage ? (
                      <img src={p.coverImage} alt="" className="h-14 w-16 shrink-0 rounded-xl object-cover" />
                    ) : (
                      <span className="flex h-14 w-16 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                        <BookOpen className="h-5 w-5" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-extrabold text-ink">{p.title}</span>
                      <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold text-brand-800">{p.className}</span>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${p.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{p.status || "draft"}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{[p.subject, p.term, p.academicYear, `${(p.lessons || []).length} lessons`].filter(Boolean).join(" · ")}</p>
                  </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <button onClick={() => setPreviewPlan(p)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"><Eye className="h-3.5 w-3.5" aria-hidden="true" />Preview</button>
                    <button onClick={() => { setEditingPlan(p); setView("courseEdit"); }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"><Pencil className="h-3.5 w-3.5" aria-hidden="true" />Edit</button>
                    <button onClick={() => deletePlan(p)} className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold text-rose-700 transition hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" />Delete</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <button onClick={() => setView("hub")} className="text-xs font-bold text-brand-700 hover:underline">← Back to Learning Hub</button>
        </div>
      )}

      {previewPlan && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setPreviewPlan(null)}>
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-auto p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">{previewPlan.title}</h2>
              <button onClick={() => setPreviewPlan(null)} className="text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-gray-500">{previewPlan.className} · {previewPlan.subject} · {previewPlan.term} {previewPlan.academicYear}</p>
            <p className="text-sm text-gray-700">{previewPlan.description}</p>
            <div className="space-y-2">
              {(previewPlan.lessons || []).map((l, i) => (
                <div key={i} className="border border-gray-100 rounded-xl p-3">
                  <p className="text-sm font-semibold text-gray-900">{i + 1}. {l.title || l.content?.slice(0, 40)}</p>
                  {l.content && <div className="text-xs text-gray-600 mt-1 prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: l.content }} />}
                  {(l.resourceLinks || []).length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold text-gray-500 uppercase">Resources</p>
                      {(l.resourceLinks || []).map((r, j) => (
                        <ResourcePreview key={j} resource={r} />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {view === "meeting" && (
        <div className="mx-auto max-w-6xl space-y-5">
          <TeacherPageHeader
            title="Live meetings"
            description="Start an online class or reopen a meeting room for your students."
            icon={Video}
          >
            <button onClick={() => { setMeetingRoom(null); setView("hub"); }} className="min-h-10 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20">Back to Learning Hub</button>
          </TeacherPageHeader>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-sm font-extrabold text-ink">Create a meeting room</h2>
            <p className="mt-1 text-xs text-slate-500">Choose a class and add a title and optional start/end times.</p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select value={meetingClass} onChange={(e) => setMeetingClass(e.target.value)} aria-label="Meeting class" className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100">
                <option value="">Select class</option>
                {teacherClasses.map((c) => <option key={c.className} value={c.className}>{c.className}</option>)}
              </select>
              <input value={meetingTitle} onChange={(e) => setMeetingTitle(e.target.value)} placeholder="Meeting title" aria-label="Meeting title" className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
              <label className="space-y-1 text-[11px] font-bold text-slate-500">
                Starts (optional)
                <input type="datetime-local" value={meetingStart} onChange={(e) => setMeetingStart(e.target.value)} className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
              </label>
              <label className="space-y-1 text-[11px] font-bold text-slate-500">
                Ends (optional)
                <input type="datetime-local" value={meetingEnd} onChange={(e) => setMeetingEnd(e.target.value)} className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
               </label>
               <label className="space-y-1 text-[11px] font-bold text-slate-500 sm:col-span-2">
                 Meeting link (optional — Google Meet/Zoom/Teams)
                 <input value={meetingLink} onChange={(e) => setMeetingLink(e.target.value)} placeholder="https://meet.google.com/..." className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
               </label>
             </div>
            <button onClick={async () => {
                if (!meetingClass) {
                  toast.error("Choose a class before creating a meeting.");
                  return;
                }
                try {
                   const r = await api.post("/teacher/lms/meetings", { className: meetingClass, title: meetingTitle || "Live class", startAt: meetingStart || null, endAt: meetingEnd || null, meetingLink: meetingLink || null });
                   setMeetings((p) => [r.data.data, ...p]);
                   const link = r.data.data.meetingLink || (r.data.data.roomName ? `https://meet.jit.si/${encodeURIComponent(r.data.data.roomName)}#config.prejoinPageEnabled=false` : null);
                   if (link) window.open(link, '_blank');
                } catch (e) { toast.error(e?.response?.data?.message || "Failed"); }
              }} disabled={!meetingClass} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-extrabold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50">
              <Video className="h-4 w-4" aria-hidden="true" /> Create &amp; start
            </button>
            </div>
            {meetings.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-ink">Your meetings</h2>
                  <p className="mt-0.5 text-xs text-slate-500">{meetings.length} available meeting rooms</p>
                </div>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {meetings.map((m) => (
                  <li key={m._id} className="flex flex-col justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3 sm:flex-row sm:items-center">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-ink">{m.title}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">{m.className}</span>
                    </span>
                    <div className="flex gap-2">
                      <button onClick={() => window.open(`https://meet.jit.si/${encodeURIComponent(m.roomName)}#config.prejoinPageEnabled=false`, '_blank')} className="min-h-9 rounded-lg bg-brand-700 px-3 text-xs font-bold text-white hover:bg-brand-800">Open room</button>
                      <button onClick={async () => { if (!window.confirm("Remove this meeting?")) return; try { await api.delete(`/teacher/lms/meetings/${m._id}`); setMeetings((p) => p.filter((x) => x._id !== m._id)); } catch (e) { toast.error("Delete failed"); } }} className="min-h-9 rounded-lg px-3 text-xs font-bold text-rose-700 hover:bg-rose-50">Remove</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {view === "gradebook" && (
        <div className="mx-auto max-w-6xl space-y-5">
          <TeacherPageHeader
            title="Gradebook"
            description="Review student performance across your class assessments."
            icon={GraduationCap}
          >
            <button onClick={() => setView("hub")} className="min-h-10 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20">Back to Learning Hub</button>
          </TeacherPageHeader>
          {loadingGradebook ? (
            <div className="flex min-h-36 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-500">
              <RefreshCw className="h-4 w-4 animate-spin text-brand-700" aria-hidden="true" /> Loading gradebook…
            </div>
          ) : gradebook.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
              <GraduationCap className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-extrabold text-ink">No gradebook data yet</p>
              <p className="mt-1 text-xs text-slate-500">Assessment results will appear here when students submit their work.</p>
            </div>
          ) : (
            <>
            <label className="relative block">
              <span className="sr-only">Search gradebook classes</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input type="search" value={gradebookSearch} onChange={(e) => setGradebookSearch(e.target.value)} placeholder="Find a class" className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
            </label>
            {filteredGradebook.length === 0 ? (
              <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">No classes match that search.</p>
            ) : filteredGradebook.map((cls) => (
              <div key={cls.className} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                  <h2 className="text-sm font-extrabold text-ink">{cls.className}</h2>
                  <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200">{cls.rows.length} students</span>
                </div>
                <div className="overflow-x-auto p-2 sm:p-3">
                <table className="min-w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="sticky left-0 bg-white p-2 text-left font-bold">Student</th>
                      {cls.assessments.map((a) => (
                        <th key={a._id} className="min-w-24 p-2 text-center font-bold">{a.title}<br /><span className="text-[10px] font-medium text-slate-400">/{a.totalPoints}</span></th>
                      ))}
                      <th className="text-center p-2 font-bold">Cumulative</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cls.rows.map((r, index) => (
                      <tr key={r.studentId} className={`border-b border-slate-100 ${index % 2 ? "bg-slate-50/50" : "bg-white"}`}>
                        <td className="sticky left-0 p-2 font-semibold text-slate-700">{r.studentName}</td>
                        {cls.assessments.map((a) => {
                          const g = r.grades[String(a._id)];
                          return (
                            <td key={a._id} className="p-2 text-center tabular-nums text-slate-600">
                              {g && g.score != null ? `${g.score}/${g.total}` : (g?.status === 'not_taken' ? '—' : '...')}
                            </td>
                          );
                        })}
                        <td className="p-2 text-center font-extrabold tabular-nums text-brand-800">{r.cumulative != null ? `${r.cumulative}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
