import React, { useState, useEffect, useRef } from 'react';
import { ask, getHistory } from '../../services/aiTutor';
import { Send, X, Loader2, RotateCw } from 'lucide-react';

const AI_TUTOR_LOGO = '/sukuupay-logo-120.png';

const AITutorChat = ({ lessonId, studyPlanId, inline = false }) => {
  const [open, setOpen] = useState(inline);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [socratic, setSocratic] = useState(false);
  const messagesEndRef = useRef(null);
  const historyFetchedRef = useRef(false);

  useEffect(() => {
    if (!lessonId || (open === false && !inline)) return;
    if (!open && !inline) return;
    if (historyFetchedRef.current) return;

    historyFetchedRef.current = true;
    getHistory(lessonId)
      .then((r) => {
        const data = r?.data?.data || r?.data || [];
        setMessages(Array.isArray(data) ? data : (data.messages || []));
      })
      .catch(() => {});
  }, [lessonId, open, inline]);

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  const send = async () => {
    if (!input.trim() || !lessonId) return;
    const q = input.trim();
    setInput('');
    setMessages((m) => [...m, { role: 'user', content: q }]);
    setLoading(true);
    try {
      const res = await ask({ lessonId, studyPlanId, question: q, socraticMode: socratic });
      const data = res?.data?.data || res?.data || {};
      setMessages((m) => [...m, { role: 'assistant', content: data.answer || data.response || data.message || '' }]);
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', content: 'Sorry, could not get a response.' }]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setInput('');
    historyFetchedRef.current = false;
  };

  const panelClasses = inline
    ? 'rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col'
    : 'fixed bottom-24 right-6 z-[60] w-80 h-[400px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col transform transition-all duration-200';

  const headerClasses = inline
    ? 'flex items-center justify-between p-4 border-b border-slate-100 rounded-t-2xl bg-slate-50'
    : 'flex items-center justify-between p-3 border-b border-slate-100 rounded-t-2xl bg-slate-50';

  const inputAreaClasses = inline
    ? 'p-4 border-t border-slate-100 flex gap-2 bg-white rounded-b-2xl'
    : 'p-2 border-t border-slate-100 flex gap-2 bg-white rounded-b-2xl';

  return (
    <>
      {!inline && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="fixed bottom-6 right-6 z-[60] rounded-full bg-brand-700 text-white p-3 shadow-xl hover:bg-brand-800 transition-all hover:scale-105"
          aria-label={open ? 'Close AI Tutor' : 'Open AI Tutor'}
          aria-expanded={open}
          title="AI Tutor"
        >
          {open ? <X className="h-5 w-5" /> : (
            <img src={AI_TUTOR_LOGO} alt="AI Tutor" className="h-5 w-5" />
          )}
        </button>
      )}

      {open && (
        <div className={panelClasses}>
          <div className={headerClasses}>
            <div className="flex items-center gap-2">
              <img src={AI_TUTOR_LOGO} alt="AI Tutor" className="h-4 w-4" />
              <span className="font-bold text-sm text-ink">AI Tutor</span>
            </div>
            {!inline && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={clearChat}
                  className="p-1.5 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-700 transition-colors"
                  title="Clear chat"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen((o) => !o)}
                  className="p-1.5 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-700 transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-100 text-xs bg-white">
            <label className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={socratic}
                onChange={(e) => setSocratic(e.target.checked)}
                className="rounded text-brand-600 focus:ring-brand-500"
              />
              Socratic mode
            </label>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2 text-sm">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 text-xs">
                <span>Ask about this lesson</span>
              </div>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
              >
                <span
                  className={`inline-block max-w-[80%] px-3 py-2 rounded-2xl ${m.role === 'user' ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-800'}`}
                >
                  {m.content}
                </span>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <span className="bg-slate-100 px-3 py-2 rounded-2xl text-slate-800 flex items-center gap-1">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span className="text-[10px] ml-1">Thinking...</span>
                </span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          <div className={inputAreaClasses}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send()}
              placeholder={socratic ? 'Ask for a hint...' : 'Ask anything...'}
              className="flex-1 text-sm border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
              disabled={loading}
            />
            <button
              type="button"
              onClick={send}
              disabled={loading || !input.trim()}
              className="px-3 rounded-lg bg-brand-700 text-white disabled:bg-slate-300 flex items-center gap-1 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default AITutorChat;
