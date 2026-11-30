import React, { useEffect } from 'react';
import { X } from 'lucide-react';

const LessonBottomSheet = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 z-[50]"
        onClick={onClose}
      />
      {/* Sheet panel */}
      <div
        className="fixed bottom-0 left-0 right-0 h-[75vh] bg-white rounded-t-3xl shadow-2xl z-[55] flex flex-col"
      >
        {/* Drag handle */}
        <div className="flex justify-center py-2">
          <div className="w-12 h-1.5 bg-slate-200 rounded-full" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 rounded-t-3xl bg-white shrink-0">
          <span className="font-bold text-lg text-ink">{title}</span>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {children}
        </div>
      </div>
    </>
  );
};

export default LessonBottomSheet;
