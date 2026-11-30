import React, { useState, useEffect, useRef } from 'react';
import { getNote, saveNote } from '../../services/lmsNote';
import AITutorChat from './AITutorChat';
import { Edit3, Loader2, Check, MessageCircle } from 'lucide-react';

const LessonNotepad = ({ lessonId, studyPlanId }) => {
  const [tab, setTab] = useState('notes');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const saveTimer = useRef(null);

  useEffect(() => {
    if (!lessonId) {
      setContent('');
      setLoading(false);
      return;
    }
    setLoading(true);
    getNote(lessonId)
      .then((r) => {
        const data = r?.data?.data || r?.data || {};
        setContent(data.content || '');
        setDirty(false);
      })
      .catch(() => setContent(''))
      .finally(() => setLoading(false));
  }, [lessonId]);

  useEffect(() => {
    if (saved) {
      const timer = setTimeout(() => setSaved(false), 1500);
      return () => clearTimeout(timer);
    }
  }, [saved]);

  const debouncedSave = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      handleSave();
    }, 2000);
  };

  const handleSave = async () => {
    if (!lessonId || !dirty) return;
    setLoading(true);
    try {
      await saveNote(lessonId, { studyPlanId, content });
      setSaved(true);
      setDirty(false);
    } catch (e) {
      // silently fail; notes are best-effort
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setContent(e.target.value);
    setDirty(true);
    debouncedSave();
  };

  const handleBlur = () => {
    handleSave();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-slate-100 rounded-t-2xl bg-slate-50">
          <div className="flex items-center gap-2">
            <Edit3 className="h-4 w-4 text-slate-600" />
            <span className="font-bold text-sm text-ink">Lesson Notes</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setContent(''); setDirty(true); debouncedSave(); }}
              disabled={loading || !dirty}
              className="p-1.5 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 disabled:opacity-50 transition-colors"
              title="Clear notes"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${
              tab === 'notes'
                ? 'border-brand-700 text-brand-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Lesson Notes
          </button>
          <button
            type="button"
            onClick={() => setTab('tutor')}
            className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${
              tab === 'tutor'
                ? 'border-brand-700 text-brand-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <MessageCircle className="h-3.5 w-3.5 mr-1.5" /> AI Tutor
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-hidden">
          {tab === 'notes' && (
            <div className="flex flex-col">
              <div className="flex-1 overflow-y-auto p-4">
                {loading ? (
                  <div className="flex h-full items-center justify-center text-slate-400 text-xs animate-pulse">
                    Loading notes…
                  </div>
                ) : (
                  <textarea
                    value={content}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    placeholder={!content ? "No notes yet — start typing" : "Take notes for this lesson…"}
                    className="w-full h-full text-sm text-slate-700 leading-relaxed focus:outline-none resize-none placeholder-slate-400"
                    spellCheck={false}
                  />
                )}
              </div>
              <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 rounded-b-2xl bg-white">
                <span className="text-[10px] text-slate-500">
                  {content.length} characters
                </span>
                <div className="flex items-center gap-2">
                  {saved && (
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                      <Check className="h-3 w-3" /> Saved
                    </span>
                  )}
                  {loading ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={!dirty || loading}
                      className={`px-3 rounded-lg text-[11px] font-bold transition-colors ${
                        dirty
                          ? 'bg-brand-700 text-white hover:bg-brand-800'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      Save
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
          {tab === 'tutor' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <AITutorChat lessonId={lessonId || null} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LessonNotepad;
