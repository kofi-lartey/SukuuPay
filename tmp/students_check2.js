import React, { useCallback, useEffect, useRef, useState } from "react";
import { MessageSquare, Send, Users, Paperclip, Loader2, ChevronRight } from "lucide-react";
import AudioRecorder from "../../components/parent/AudioRecorder";
import { fetchTeacherStudents, fetchTeacherStudentMessages, sendTeacherStudentMessage, editTeacherStudentMessage, deleteTeacherStudentMessage } from "../../services/teacher/students";
import { useToast } from "../../hooks/useToast";
import TeacherPageHeader from "../../components/teacher/TeacherPageHeader";
const TeacherStudents = () => {
  const toast = useToast();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const studentId = selected ? selected.id || selected._id || selected.studentId : null;
  const [messages, setMessages] = useState([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [text, setText] = useState("");
  const [audio, setAudio] = useState(null);
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");
  const pollRef = useRef(null);
  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchTeacherStudents();
      const data = res?.data?.data ?? res?.data ?? [];
      setStudents(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e?.message || "Could not load students");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    loadStudents();
  }, [loadStudents]);
  const loadThread = useCallback(async (studentId2) => {
    if (!studentId2)
      return;
    setThreadLoading(true);
    try {
      const res = await fetchTeacherStudentMessages(studentId2);
      const data = res?.data?.data ?? res?.data ?? [];
      setMessages(Array.isArray(data) ? data : []);
    } catch (e) {
      setMessages([]);
    } finally {
      setThreadLoading(false);
    }
  }, []);
  useEffect(() => {
    if (!selected)
      return;
    loadThread(selected.id || selected._id || selected.studentId);
    if (pollRef.current)
      clearInterval(pollRef.current);
    pollRef.current = setInterval(() => loadThread(selected.id || selected._id || selected.studentId), 5e3);
    return () => {
      if (pollRef.current)
        clearInterval(pollRef.current);
    };
  }, [selected, loadThread]);
  const handleDelete = async (messageId) => {
    if (!window.confirm("Delete this message?"))
      return;
    try {
      await deleteTeacherStudentMessage(messageId);
      await loadThread(studentId);
    } catch (e) {
      toast.error(e?.message || "Could not delete");
    }
  };
  const handleEditSave = async (messageId) => {
    try {
      await editTeacherStudentMessage(messageId, editText);
      setEditingId(null);
      setEditText("");
      await loadThread(studentId);
    } catch (e) {
      toast.error(e?.message || "Could not edit");
    }
  };
  const handleSend = async (e) => {
    e?.preventDefault?.();
    if (!studentId)
      return;
    if (!text.trim() && !audio && !file)
      return;
    setSending(true);
    try {
      await sendTeacherStudentMessage(studentId, { text: text.trim(), audio: audio?.file || null, file });
      setText("");
      setAudio(null);
      setFile(null);
      await loadThread(studentId);
    } catch (e2) {
      toast.error(e2?.message || "Could not send");
    } finally {
      setSending(false);
    }
  };
  return /* @__PURE__ */ React.createElement("div", { className: "mx-auto max-w-7xl space-y-5" }, /* @__PURE__ */ React.createElement(
    TeacherPageHeader,
    {
      title: "My Students",
      description: "Find a student and continue your conversation with them.",
      icon: Users
    },
    !loading && !error && /* @__PURE__ */ React.createElement("span", { className: "rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white" }, students.length, " ", students.length === 1 ? "student" : "students")
  ), loading ? /* @__PURE__ */ React.createElement("div", { className: "flex min-h-56 flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-500 shadow-sm" }, /* @__PURE__ */ React.createElement(Loader2, { className: "h-6 w-6 animate-spin text-brand-700", "aria-hidden": "true" }), "Loading your students\u2026") : error ? /* @__PURE__ */ React.createElement("div", { role: "alert", className: "rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700" }, error) : /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-start" }, /* @__PURE__ */ React.createElement("section", { "aria-label": "Student list", className: "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-1" }, /* @__PURE__ */ React.createElement("div", { className: "border-b border-slate-100 bg-slate-50/70 px-4 py-3" }, /* @__PURE__ */ React.createElement("h2", { className: "text-sm font-extrabold text-ink" }, "Your students"), /* @__PURE__ */ React.createElement("p", { className: "mt-0.5 text-xs text-slate-500" }, "Select a student to open messages")), students.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "px-4 py-8 text-center" }, /* @__PURE__ */ React.createElement("span", { className: "mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500" }, /* @__PURE__ */ React.createElement(Users, { className: "h-5 w-5", "aria-hidden": "true" })), /* @__PURE__ */ React.createElement("p", { className: "mt-3 text-sm font-bold text-ink" }, "No students assigned"), /* @__PURE__ */ React.createElement("p", { className: "mt-1 text-xs text-slate-500" }, "Students assigned to you will appear here.")) : /* @__PURE__ */ React.createElement("ul", { className: "max-h-[45vh] space-y-1 overflow-y-auto p-2 lg:max-h-[68vh]" }, students.map((s) => {
    const id = s.id || s._id || s.studentId;
    const active = studentId === id;
    const name = s.name || s.studentName || "Student";
    return /* @__PURE__ */ React.createElement("li", { key: id }, /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        onClick: () => setSelected(s),
        "aria-current": active ? "true" : void 0,
        className: `group flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${active ? "border-brand-200 bg-brand-50" : "border-transparent hover:border-slate-200 hover:bg-slate-50"}`
      },
      /* @__PURE__ */ React.createElement("span", { className: `flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${active ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-600"}` }, name.trim().charAt(0).toUpperCase()),
      /* @__PURE__ */ React.createElement("span", { className: "min-w-0 flex-1" }, /* @__PURE__ */ React.createElement("span", { className: "block truncate text-sm font-extrabold text-ink" }, name), /* @__PURE__ */ React.createElement("span", { className: "mt-0.5 block truncate text-xs text-slate-500" }, s.className || s.studentClass || "Class not set", s.studentClass && s.className && s.studentClass !== s.className ? ` \xB7 now ${s.studentClass}` : "")),
      /* @__PURE__ */ React.createElement(ChevronRight, { className: `h-4 w-4 shrink-0 transition-colors ${active ? "text-brand-700" : "text-slate-400 group-hover:text-slate-600"}`, "aria-hidden": "true" })
    ));
  }))), /* @__PURE__ */ React.createElement("section", { "aria-label": "Student messages", className: "flex min-h-[60vh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2" }, !selected ? /* @__PURE__ */ React.createElement("div", { className: "flex flex-1 flex-col items-center justify-center px-5 py-12 text-center" }, /* @__PURE__ */ React.createElement("span", { className: "flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700" }, /* @__PURE__ */ React.createElement(MessageSquare, { className: "h-6 w-6", "aria-hidden": "true" })), /* @__PURE__ */ React.createElement("h2", { className: "mt-4 text-base font-extrabold text-ink" }, "Your conversations"), /* @__PURE__ */ React.createElement("p", { className: "mt-1 max-w-xs text-sm text-slate-500" }, "Choose a student from the list to view messages and send a reply.")) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-3" }, /* @__PURE__ */ React.createElement("span", { className: "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-extrabold text-brand-800" }, (selected.name || selected.studentName || "S").trim().charAt(0).toUpperCase()), /* @__PURE__ */ React.createElement("div", { className: "min-w-0" }, /* @__PURE__ */ React.createElement("p", { className: "truncate text-sm font-extrabold text-ink" }, selected.name || selected.studentName), /* @__PURE__ */ React.createElement("p", { className: "truncate text-xs text-slate-500" }, selected.className || selected.studentClass || "Student", selected.studentClass && selected.className && selected.studentClass !== selected.className ? ` \xB7 now ${selected.studentClass}` : ""))), /* @__PURE__ */ React.createElement("div", { className: "flex-1 space-y-3 overflow-auto bg-slate-50/40 p-4" }, threadLoading && messages.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "flex h-20 items-center justify-center" }, /* @__PURE__ */ React.createElement(Loader2, { className: "h-5 w-5 animate-spin text-brand-700", "aria-label": "Loading messages" })) : messages.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "flex h-full min-h-36 flex-col items-center justify-center text-center" }, /* @__PURE__ */ React.createElement(MessageSquare, { className: "h-5 w-5 text-slate-400", "aria-hidden": "true" }), /* @__PURE__ */ React.createElement("p", { className: "mt-2 text-sm font-bold text-slate-600" }, "No messages yet"), /* @__PURE__ */ React.createElement("p", { className: "mt-1 text-xs text-slate-500" }, "Start the conversation below.")) : messages.map((m) => {
    const mine = m.senderRole === "teacher";
    const canModify = mine && m.createdAt && Date.now() - new Date(m.createdAt).getTime() < 15 * 60 * 1e3 && !m.deletedAt;
    return /* @__PURE__ */ React.createElement("div", { key: m._id, className: `flex ${mine ? "justify-end" : "justify-start"}` }, /* @__PURE__ */ React.createElement("div", { className: `max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-sm sm:max-w-[80%] ${mine ? "rounded-br-md bg-brand-700 text-white" : "rounded-bl-md border border-slate-200 bg-white text-ink"}` }, editingId === m._id ? /* @__PURE__ */ React.createElement("div", { className: "space-y-2" }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        value: editText,
        onChange: (e) => setEditText(e.target.value),
        className: "w-full rounded-xl border border-slate-200 px-2 py-1 text-sm text-ink",
        rows: 2
      }
    ), /* @__PURE__ */ React.createElement("div", { className: "flex gap-2" }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => handleEditSave(m._id), className: "text-xs font-bold underline" }, "Save"), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => {
      setEditingId(null);
      setEditText("");
    }, className: "text-xs underline" }, "Cancel"))) : /* @__PURE__ */ React.createElement(React.Fragment, null, m.body ? /* @__PURE__ */ React.createElement("p", { className: "text-sm whitespace-pre-wrap" }, m.body, m.editedAt ? " (edited)" : "") : null, Array.isArray(m.attachments) && m.attachments.map((a, idx) => /* @__PURE__ */ React.createElement("div", { key: idx, className: "mt-2" }, a.kind === "audio" ? /* @__PURE__ */ React.createElement("audio", { controls: true, src: a.url, className: "w-full" }) : String(a.mimeType || "").startsWith("image/") ? /* @__PURE__ */ React.createElement("a", { href: a.url, target: "_blank", rel: "noreferrer" }, /* @__PURE__ */ React.createElement("img", { src: a.url, alt: a.originalName || "image", className: "max-h-48 rounded-xl cursor-pointer hover:opacity-90" })) : String(a.mimeType || "").includes("pdf") ? /* @__PURE__ */ React.createElement("a", { href: a.url, target: "_blank", rel: "noreferrer", className: "inline-flex items-center gap-2 text-sm font-semibold underline" }, "\u{1F4C4} ", a.originalName || "Open PDF") : /* @__PURE__ */ React.createElement("a", { href: a.url, target: "_blank", rel: "noreferrer", download: a.originalName || void 0, className: "text-xs underline" }, a.originalName || "Attachment")))), /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between gap-2 mt-1" }, /* @__PURE__ */ React.createElement("p", { className: `text-[10px] ${mine ? "text-white/70" : "text-slate-400"}` }, m.createdAt ? new Date(m.createdAt).toLocaleString() : ""), canModify ? /* @__PURE__ */ React.createElement("div", { className: "flex gap-2" }, /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => {
      setEditingId(m._id);
      setEditText(m.body || "");
    }, className: `text-[10px] underline ${mine ? "text-white/80" : "text-slate-600"}` }, "Edit"), /* @__PURE__ */ React.createElement("button", { type: "button", onClick: () => handleDelete(m._id), className: `text-[10px] underline ${mine ? "text-white/80" : "text-slate-600"}` }, "Delete")) : null)));
  })), /* @__PURE__ */ React.createElement("form", { onSubmit: handleSend, className: "space-y-3 border-t border-slate-100 bg-white p-4" }, /* @__PURE__ */ React.createElement(
    "textarea",
    {
      value: text,
      onChange: (e) => setText(e.target.value),
      placeholder: "Write a message...",
      className: "w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-100",
      rows: 2
    }
  ), /* @__PURE__ */ React.createElement(AudioRecorder, { onChange: setAudio }), /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-3" }, /* @__PURE__ */ React.createElement("label", { className: "inline-flex min-h-10 max-w-[65%] cursor-pointer items-center gap-2 truncate rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50" }, /* @__PURE__ */ React.createElement(Paperclip, { className: "h-4 w-4" }), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "file",
      className: "hidden",
      onChange: (e) => setFile(e.target.files?.[0] || null)
    }
  ), /* @__PURE__ */ React.createElement("span", { className: "truncate" }, file ? file.name : "Attach file")), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "submit",
      disabled: sending,
      className: "ml-auto inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-brand-800 disabled:opacity-60"
    },
    /* @__PURE__ */ React.createElement(Send, { className: "h-4 w-4" }),
    " ",
    sending ? "Sending..." : "Send"
  )))))));
};
export default TeacherStudents;
