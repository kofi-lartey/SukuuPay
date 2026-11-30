import React, { useEffect } from 'react';
import AITutorChat from './AITutorChat';
import { X } from 'lucide-react';

const AITutorSidebar = ({ lessonId, isOpen, onClose }) => {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop — solid semi-transparent, no backdrop-blur to avoid freezing */}
      <div
        className="fixed inset-0 bg-black/40 z-[55]"
        onClick={onClose}
      />
      {/* Sidebar panel */}
      <div
        className="fixed right-0 top-0 bottom-0 w-80 bg-white shadow-2xl z-[60] flex flex-col"
      >
        <div className="flex items-center justify-between p-4 border-b border-slate-100 rounded-t-2xl bg-slate-50 shrink-0">
          <div className="flex items-center gap-2">
            <img src="/sukuupay-logo-120.png" alt="AI Tutor" className="h-5 w-5" />
            <span className="font-bold text-sm text-ink">AI Tutor</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <AITutorChat lessonId={lessonId || null} inline />
      </div>
    </>
  );
};

export default AITutorSidebar;
