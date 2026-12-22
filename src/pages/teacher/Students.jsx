import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Users, Paperclip, Loader2, ChevronRight } from 'lucide-react';
import AudioRecorder from '../../components/parent/AudioRecorder';
import { fetchTeacherStudents, fetchTeacherStudentMessages, sendTeacherStudentMessage, editTeacherStudentMessage, deleteTeacherStudentMessage } from '../../services/teacher/students';
import { useToast } from '../../hooks/useToast';
import TeacherPageHeader from '../../components/teacher/TeacherPageHeader';

const TeacherStudents = () => {
  const toast = useToast();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const studentId = selected ? (selected.id || selected._id || selected.studentId) : null;
  const [messages, setMessages] = useState([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [text, setText] = useState('');
  const [audio, setAudio] = useState(null);
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const pollRef = useRef(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchTeacherStudents();
      const data = res?.data?.data ?? res?.data ?? [];
      setStudents(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e?.message || 'Could not load students');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadStudents(); }, [loadStudents]);

  const loadThread = useCallback(async (studentId) => {
    if (!studentId) return;
    setThreadLoading(true);
    try {
      const res = await fetchTeacherStudentMessages(studentId);
      const data = res?.data?.data ?? res?.data ?? [];
      setMessages(Array.isArray(data) ? data : []);
    } catch (e) {
      setMessages([]);
    } finally {
      setThreadLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selected) return;
    loadThread(selected.id || selected._id || selected.studentId);
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(() => loadThread(selected.id || selected._id || selected.studentId), 5000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [selected, loadThread]);

  const handleDelete = async (messageId) => {
    if (!window.confirm('Delete this message?')) return;
    try {
      await deleteTeacherStudentMessage(messageId);
      await loadThread(studentId);
    } catch (e) {
      toast.error(e?.message || 'Could not delete');
    }
  };

  const handleEditSave = async (messageId) => {
    try {
      await editTeacherStudentMessage(messageId, editText);
      setEditingId(null);
      setEditText('');
      await loadThread(studentId);
    } catch (e) {
      toast.error(e?.message || 'Could not edit');
    }
  };

  const handleSend = async (e) => {
    e?.preventDefault?.();
    if (!studentId) return;
    if (!text.trim() && !audio && !file) return;
    setSending(true);
    try {
      await sendTeacherStudentMessage(studentId, { text: text.trim(), audio: audio?.file || null, file });
      setText('');
      setAudio(null);
      setFile(null);
      await loadThread(studentId);
    } catch (e) {
      toast.error(e?.message || 'Could not send');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <TeacherPageHeader
        title="My Students"
        description="Find a student and continue your conversation with them."
        icon={Users}
      >
        {!loading && !error && (
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white">
            {students.length} {students.length === 1 ? 'student' : 'students'}
          </span>
        )}
      </TeacherPageHeader>

      {loading ? (
        <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-500 shadow-sm">
          <Loader2 className="h-6 w-6 animate-spin text-brand-700" aria-hidden="true" />
          Loading your students…
        </div>
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700">
          {error}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-start">
          <section aria-label="Student list" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-1">
            <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
              <h2 className="text-sm font-extrabold text-ink">Your students</h2>
              <p className="mt-0.5 text-xs text-slate-500">Select a student to open messages</p>
            </div>
            {students.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-bold text-ink">No students assigned</p>
                <p className="mt-1 text-xs text-slate-500">Students assigned to you will appear here.</p>
              </div>
            ) : (
            <ul className="max-h-[45vh] space-y-1 overflow-y-auto p-2 lg:max-h-[68vh]">
            {students.map((s) => {
              const id = s.id || s._id || s.studentId;
              const active = studentId === id;
              const name = s.name || s.studentName || 'Student';
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => setSelected(s)}
                    aria-current={active ? 'true' : undefined}
                    className={`group flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-brand-200 bg-brand-50'
                        : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                      active ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {name.trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-extrabold text-ink">{name}</span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500">
                        {s.className || s.studentClass || 'Class not set'}
                        {s.studentClass && s.className && s.studentClass !== s.className
                          ? ` · now ${s.studentClass}`
                          : ''}
                      </span>
                    </span>
                    <ChevronRight className={`h-4 w-4 shrink-0 transition-colors ${
                      active ? 'text-brand-700' : 'text-slate-400 group-hover:text-slate-600'
                    }`} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
            </ul>
            )}
          </section>

          <section aria-label="Student messages" className="flex min-h-[60vh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
            {!selected ? (
              <div className="flex flex-1 flex-col items-center justify-center px-5 py-12 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                  <MessageSquare className="h-6 w-6" aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-base font-extrabold text-ink">Your conversations</h2>
                <p className="mt-1 max-w-xs text-sm text-slate-500">Choose a student from the list to view messages and send a reply.</p>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-extrabold text-brand-800">
                    {(selected.name || selected.studentName || 'S').trim().charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-ink">{selected.name || selected.studentName}</p>
                    <p className="truncate text-xs text-slate-500">
                    {selected.className || selected.studentClass || 'Student'}
                    {selected.studentClass && selected.className && selected.studentClass !== selected.className
                      ? ` · now ${selected.studentClass}`
                      : ''}
                  </p>
                  </div>
                </div>

                <div className="flex-1 space-y-3 overflow-auto bg-slate-50/40 p-4">
                  {threadLoading && messages.length === 0 ? (
                    <div className="flex h-20 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-brand-700" aria-label="Loading messages" /></div>
                  ) : messages.length === 0 ? (
                    <div className="flex h-full min-h-36 flex-col items-center justify-center text-center">
                      <MessageSquare className="h-5 w-5 text-slate-400" aria-hidden="true" />
                      <p className="mt-2 text-sm font-bold text-slate-600">No messages yet</p>
                      <p className="mt-1 text-xs text-slate-500">Start the conversation below.</p>
                    </div>
                  ) : messages.map((m) => {
                    const mine = m.senderRole === 'teacher';
                    const canModify = mine && m.createdAt && (Date.now() - new Date(m.createdAt).getTime() < 15 * 60 * 1000) && !m.deletedAt;
                    return (
                      <div key={m._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-sm sm:max-w-[80%] ${mine ? 'rounded-br-md bg-brand-700 text-white' : 'rounded-bl-md border border-slate-200 bg-white text-ink'}`}>
                          {editingId === m._id ? (
                            <div className="space-y-2">
                              <textarea
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-2 py-1 text-sm text-ink"
                                rows={2}
                              />
                              <div className="flex gap-2">
                                <button type="button" onClick={() => handleEditSave(m._id)} className="text-xs font-bold underline">Save</button>
                                <button type="button" onClick={() => { setEditingId(null); setEditText(''); }} className="text-xs underline">Cancel</button>
                              </div>
                            </div>
                          ) : (
                            <>
                              {m.body ? <p className="text-sm whitespace-pre-wrap">{m.body}{m.editedAt ? ' (edited)' : ''}</p> : null}
                              {Array.isArray(m.attachments) && m.attachments.map((a, idx) => (
                                <div key={idx} className="mt-2">
                                  {a.kind === 'audio' ? (
                                    <audio controls src={a.url} className="w-full" />
                                  ) : String(a.mimeType || '').startsWith('image/') ? (
                                    <a href={a.url} target="_blank" rel="noreferrer">
                                      <img src={a.url} alt={a.originalName || 'image'} className="max-h-48 rounded-xl cursor-pointer hover:opacity-90" />
                                    </a>
                              ) : String(a.mimeType || '').includes('pdf') ? (
                                <a href={a.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold underline">
                                  📄 {a.originalName || 'Open PDF'}
                                </a>
                              ) : (
                                    <a href={a.url} target="_blank" rel="noreferrer" download={a.originalName || undefined} className="text-xs underline">
                                      {a.originalName || 'Attachment'}
                                    </a>
                                  )}
                                </div>
                              ))}
                            </>
                          )}
                          <div className="flex items-center justify-between gap-2 mt-1">
                            <p className={`text-[10px] ${mine ? 'text-white/70' : 'text-slate-400'}`}>
                              {m.createdAt ? new Date(m.createdAt).toLocaleString() : ''}
                            </p>
                            {canModify ? (
                              <div className="flex gap-2">
                                <button type="button" onClick={() => { setEditingId(m._id); setEditText(m.body || ''); }} className={`text-[10px] underline ${mine ? 'text-white/80' : 'text-slate-600'}`}>Edit</button>
                                <button type="button" onClick={() => handleDelete(m._id)} className={`text-[10px] underline ${mine ? 'text-white/80' : 'text-slate-600'}`}>Delete</button>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={handleSend} className="space-y-3 border-t border-slate-100 bg-white p-4">
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Write a message..."
                    className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-100"
                    rows={2}
                  />
                  <AudioRecorder onChange={setAudio} />
                  <div className="flex items-center gap-3">
                    <label className="inline-flex min-h-10 max-w-[65%] cursor-pointer items-center gap-2 truncate rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50">
                      <Paperclip className="h-4 w-4" />
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => setFile(e.target.files?.[0] || null)}
                      />
                      <span className="truncate">{file ? file.name : 'Attach file'}</span>
                    </label>
                    <button
                      type="submit"
                      disabled={sending}
                      className="ml-auto inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-brand-800 disabled:opacity-60"
                    >
                      <Send className="h-4 w-4" /> {sending ? 'Sending...' : 'Send'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default TeacherStudents;
