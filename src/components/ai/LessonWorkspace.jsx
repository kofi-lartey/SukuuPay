import React, { useState, useEffect, useRef } from 'react';
import { getNote, saveNote } from '../../services/lmsNote';
import { ask, getHistory } from '../../services/aiTutor';
import {
  NotebookPen,
  Sparkles,
  Send,
  Loader2,
  Check,
  Download,
  FileText,
  MapPin,
  PenTool,
  ChevronRight,
} from 'lucide-react';

const LessonWorkspace = ({ lessonId, studyPlanId, className = '' }) => {
  const [tab, setTab] = useState('notes');

  // ─── Lesson Notes state ───
  const [content, setContent] = useState('');
  const [notesLoading, setNotesLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const saveTimer = useRef(null);

  useEffect(() => {
    if (!lessonId) {
      setContent('');
      setNotesLoading(false);
      return;
    }
    setNotesLoading(true);
    getNote(lessonId)
      .then((r) => {
        const data = r?.data?.data || r?.data || {};
        setContent(data.content || '');
        setDirty(false);
      })
      .catch(() => setContent(''))
      .finally(() => setNotesLoading(false));
  }, [lessonId]);

  useEffect(() => {
    if (saved) {
      const timer = setTimeout(() => setSaved(false), 1500);
      return () => clearTimeout(timer);
    }
  }, [saved]);

  const debouncedSave = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => handleSave(), 2000);
  };

  const handleSave = async () => {
    if (!lessonId || !dirty) return;
    setNotesLoading(true);
    try {
      await saveNote(lessonId, { studyPlanId, content });
      setSaved(true);
      setDirty(false);
    } catch (e) {
      // silently fail; notes are best-effort
    } finally {
      setNotesLoading(false);
    }
  };

  const handleChange = (e) => {
    setContent(e.target.value);
    setDirty(true);
    debouncedSave();
  };

  // ─── AI Tutor state ───
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [asking, setAsking] = useState(false);
  const [socraticMode, setSocraticMode] = useState(false);
  const [remainingToday, setRemainingToday] = useState(20);
  const [historyFetched, setHistoryFetched] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!lessonId || historyFetched) return;
    setHistoryFetched(true);
    getHistory(lessonId)
      .then((r) => {
        const data = r?.data?.data || r?.data || [];
        const msgs = Array.isArray(data) ? data : (data.messages || []);
        setMessages(msgs);
        setRemainingToday((prev) => Math.max(0, prev - msgs.length));
      })
      .catch(() => {});
  }, [lessonId]);

  useEffect(() => {
    if (tab === 'tutor') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, tab]);

  const send = async () => {
    if (!input.trim() || !lessonId || remainingToday <= 0) return;
    const q = input.trim();
    setInput('');
    setMessages((m) => [...m, { role: 'user', content: q }]);
    setAsking(true);
    try {
      const res = await ask({ lessonId, studyPlanId, question: q, socraticMode });
      const data = res?.data?.data || res?.data || {};
      const answer = data.answer || data.response || data.message || '';
      setMessages((m) => [...m, { role: 'assistant', content: answer }]);
      if (typeof data.remaining === 'number') setRemainingToday(data.remaining);
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', content: 'Sorry, could not get a response.' }]);
    } finally {
      setAsking(false);
    }
  };

  const submitStarter = (query) => {
    setInput(query);
    send();
  };

  const exportNotes = () => {
    const text = content || 'No notes yet.';
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lesson-notes-${lessonId || 'lesson'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  const starterPrompts = [
    { label: 'Summarize lesson', Icon: FileText, query: 'Can you summarize this lesson?' },
    { label: 'Local example', Icon: MapPin, query: 'Give me a local, relatable example from this lesson.' },
    { label: 'Practice question', Icon: PenTool, query: 'Give me a practice question based on this lesson.' },
  ];

  return (
    <div className={`rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col h-full ${className}`}>
      {/* Segmented pill switcher header */}
      <div className="bg-slate-50/70 border-b border-slate-100 p-3 shrink-0">
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`flex items-center justify-center gap-2 rounded-lg p-2 text-sm font-medium transition-colors ${
              tab === 'notes'
                ? 'bg-white text-emerald-900 shadow-sm'
                : 'text-slate-600 hover:bg-slate-300/50'
            }`}
          >
            <NotebookPen className="h-4 w-4" />
            <span className="hidden sm:inline">Lesson Notes</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('tutor')}
            className={`flex items-center justify-center gap-2 rounded-lg p-2 text-sm font-medium transition-colors ${
              tab === 'tutor'
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-300/50'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span className="hidden sm:inline">AI Tutor</span>
            <span className="bg-emerald-700 text-emerald-100 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              {remainingToday}
            </span>
          </button>
        </div>
      </div>

      {/* Tab panels */}
      <div className="flex-1 overflow-hidden">
        {/* Lesson Notes panel */}
        <div className={`flex flex-col h-full ${tab === 'notes' ? '' : 'hidden'}`}>
          <div className="px-4 py-2.5 border-b border-slate-100 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <Check className="h-3 w-3 text-emerald-600" />
                <span>Auto-saved to lesson</span>
              </div>
              <button
                type="button"
                onClick={exportNotes}
                disabled={notesLoading}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold text-slate-700 bg-slate-100 disabled:opacity-50 hover:bg-slate-200 transition-colors"
              >
                <Download className="h-3 w-3" />
                <span className="hidden sm:inline">Export</span>
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {notesLoading ? (
              <div className="flex h-full items-center justify-center text-slate-400 text-xs animate-pulse">
                Loading notes…
              </div>
            ) : (
              <textarea
                value={content}
                onChange={handleChange}
                onBlur={handleSave}
                placeholder="Take notes for this lesson…"
                className="w-full h-full p-4 text-sm text-slate-700 leading-relaxed focus:outline-none resize-none placeholder-slate-400"
                spellCheck={false}
              />
            )}
          </div>
          <div className="px-4 py-2 border-t border-slate-100 bg-slate-50/50 shrink-0">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500">Private to your student account</span>
              <span className="text-slate-400">{wordCount} words</span>
            </div>
          </div>
        </div>

        {/* AI Tutor panel */}
        <div className={`flex flex-col h-full ${tab === 'tutor' ? '' : 'hidden'}`}>
          {/* Mode sub-bar */}
          <div className="px-4 py-2 bg-emerald-50/70 border-b border-emerald-100/80 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-semibold text-emerald-800">
                  {socraticMode ? 'Hint Mode (Guided)' : 'Direct Explanation'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSocraticMode((s) => !s)}
                disabled={asking}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-60 ${
                  socraticMode
                    ? 'bg-emerald-800/20 text-emerald-800 hover:bg-emerald-800/30'
                    : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                }`}
              >
                {socraticMode ? 'Switch to Direct' : 'Switch to Hints'}
              </button>
            </div>
          </div>

          {/* Chat thread */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {messages.length === 0 && !asking && (
              <div className="flex h-full flex-col items-center justify-center pt-10">
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 max-w-xs w-full text-center">
                  <p className="text-xs font-semibold text-slate-700 mb-3">
                    Akwaaba! Need help with this lesson?
                  </p>
                  <div className="flex flex-col gap-2">
                    {starterPrompts.map((p, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => submitStarter(p.query)}
                        disabled={asking || remainingToday <= 0}
                        className={`flex items-center gap-2 w-full rounded-lg border px-3 py-2 text-left text-sm text-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                          asking || remainingToday <= 0
                            ? 'border-slate-200 bg-slate-50'
                            : 'border-slate-200 bg-white hover:bg-emerald-50/50 hover:border-emerald-200'
                        }`}
                      >
                        <p.Icon className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <span
                  className={`inline-block max-w-[80%] px-3 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-emerald-800 text-white rounded-br-sm'
                      : 'bg-slate-100 text-slate-800 rounded-bl-sm'
                  }`}
                >
                  {m.content}
                </span>
              </div>
            ))}
            {asking && (
              <div className="flex justify-start">
                <span className="bg-slate-100 px-3 py-2 rounded-2xl rounded-bl-sm text-slate-800 flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span className="text-[10px] ml-1">Thinking…</span>
                </span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Bottom input bar */}
          <div className="p-3 border-t border-slate-100 bg-white shrink-0">
            <div className="relative">
              <div
                className={`rounded-xl border border-slate-200 px-3 py-1.5 transition-all ${
                  asking || remainingToday <= 0
                    ? 'bg-slate-100'
                    : 'focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-700/20 focus-within:border-emerald-700'
                }`}
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && send()}
                  placeholder={socraticMode ? 'Ask for a hint…' : 'Ask anything…'}
                  maxLength={500}
                  disabled={asking || remainingToday <= 0}
                  className="flex-1 w-full bg-transparent text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={send}
                disabled={!input.trim() || asking || remainingToday <= 0}
                className="absolute right-1 top-1 rounded-lg bg-emerald-800 text-white px-2.5 py-1.5 disabled:bg-slate-300 disabled:opacity-60 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
            {remainingToday <= 0 && !asking && (
              <p className="mt-1 text-[10px] text-rose-600 flex items-center gap-1">
                <ChevronRight className="h-3 w-3" /> Daily AI tutor quota reached. Try again tomorrow.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LessonWorkspace;
