import React from 'react';
import { Edit3 } from 'lucide-react';

const AI_TUTOR_LOGO = '/sukuupay-logo-120.png';

const LessonFABs = ({ onNoteOpen, onAIOpen }) => {
  return (
    <div className="fixed bottom-4 right-4 flex flex-col gap-2 z-[50] md:hidden">
      {/* Lesson Notes FAB — mobile only */}
      <button
        type="button"
        onClick={onNoteOpen}
        className="rounded-full bg-slate-800 text-white p-3 shadow-xl hover:bg-slate-700 transition-all hover:scale-105"
        aria-label="Open lesson notes"
        title="Lesson Notes"
      >
        <Edit3 className="h-5 w-5" />
      </button>

      {/* AI Tutor FAB — mobile only */}
      <button
        type="button"
        onClick={onAIOpen}
        className="rounded-full bg-brand-700 text-white p-3 shadow-xl hover:bg-brand-800 transition-all hover:scale-105"
        aria-label="Open AI tutor"
        title="AI Tutor"
      >
        <img src={AI_TUTOR_LOGO} alt="AI Tutor" className="h-5 w-5" />
      </button>
    </div>
  );
};

export default LessonFABs;
