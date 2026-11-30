import React, { useState, useEffect } from 'react';
import { getNote } from '../../services/lmsNote';
import { Edit3 } from 'lucide-react';

const LessonNotesCell = ({ lessonId, studyPlanId }) => {
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!lessonId) {
      setLoading(false);
      return;
    }
    getNote(lessonId)
      .then((r) => {
        const data = r?.data?.data || r?.data || {};
        setContent(data.content || '');
      })
      .catch(() => setContent(''))
      .finally(() => setLoading(false));
  }, [lessonId]);

  if (loading) {
    return <span className="text-[10px] text-slate-300 animate-pulse">–</span>;
  }

  if (!content.trim()) {
    return (
      <span className="flex items-center gap-1 text-[10px] text-slate-400">
        <Edit3 className="h-3 w-3" /> Add notes
      </span>
    );
  }

  const preview = content.length > 40 ? content.slice(0, 40) + '…' : content;
  return (
    <span className="flex items-center gap-1 text-[10px] text-slate-600 truncate max-w-[120px]" title={content}>
      <Edit3 className="h-3 w-3 text-brand-600" />
      {preview}
    </span>
  );
};

export default LessonNotesCell;
