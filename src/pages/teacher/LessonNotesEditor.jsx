import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Image as ImageIcon,
  Trash2,
  Plus,
  BookOpen,
  FileUp,
  Printer,
  Download,
  Layout,
  PenTool,
  Circle,
  Square,
  ArrowRight,
  TextCursor,
  ImageMinus,
  ImagePlus,
  AlertCircle,
  CheckCircle,
  Info,
  ArrowLeft,
} from 'lucide-react';
import {
  fetchMyLessonPlan,
  saveLessonPlan,
  submitLessonPlan,
  withdrawLessonPlan,
} from '../../services/lessonPlan/lessonPlans';
import { fetchMyClasses } from '../../services/teacher/classes';
import useToast from '../../hooks/useToast';
import { useAuth } from '../../context/AuthContext';
import { TEACHER_ROUTES } from '../../utils/constants';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const OBJECT_ID = /^[0-9a-fA-F]{24}$/;
const PHASES = [
  { key: 'phase1Html', label: 'Starter', duration: '10 mins', resourcesKey: 'phase1Resources' },
  { key: 'phase2Html', label: 'New Learning', duration: '40 mins', resourcesKey: 'phase2Resources' },
  { key: 'phase3Html', label: 'Reflection', duration: '10 mins', resourcesKey: 'phase3Resources' },
];
const HEADER_GROUPS = [
  {
    label: 'Lesson details',
    fields: [
      { label: 'Week', key: 'weekNumber', type: 'number' },
      { label: 'Day', key: 'day', readOnly: true },
      { label: 'Subject', key: 'subject', readOnly: true },
      { label: 'Duration', key: 'duration' },
      { label: 'Class', key: 'className', readOnly: true },
      { label: 'Class size', key: 'classSize', type: 'number' },
      { label: 'Lesson number', key: 'lessonNo' },
    ],
  },
  {
    label: 'Curriculum alignment',
    fields: [
      { label: 'Strand', key: 'strand' },
      { label: 'Sub strand', key: 'subStrand' },
      { label: 'Content standard', key: 'contentStandard', multiline: true },
      { label: 'Indicator', key: 'indicator', multiline: true },
      { label: 'Performance indicator', key: 'performanceIndicator', multiline: true },
      { label: 'Core competencies', key: 'coreCompetencies', multiline: true },
      { label: 'References', key: 'references', multiline: true },
      { label: 'Keywords', key: 'keywords', multiline: true },
    ],
  },
];
const STATUS_LABELS = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  APPROVED: 'Approved',
  RETURNED: 'Returned',
};
const BOARD_COLORS = [
  { key: 'c0', fill: '#fde9dc', stroke: '#c9623a', label: 'Peach' },
  { key: 'c1', fill: '#d6efe0', stroke: '#1f7a4a', label: 'Green' },
  { key: 'c2', fill: '#fbefc2', stroke: '#b58900', label: 'Gold' },
  { key: 'c3', fill: '#dbe6fb', stroke: '#3b5bb5', label: 'Blue' },
];
const LESSON_IMPORT_FIELDS = [
  'duration',
  'strand',
  'subStrand',
  'contentStandard',
  'indicator',
  'lessonNo',
  'performanceIndicator',
  'coreCompetencies',
  'references',
  'keywords',
  'phase1Html',
  'phase2Html',
  'phase3Html',
  'phase1Resources',
  'phase2Resources',
  'phase3Resources',
];
const DEMO_LESSON = {
  day: 'Monday',
  duration: '60 minutes',
  lessonNo: '1 of 2',
  strand: 'Numbers',
  subStrand: 'Fractions',
  contentStandard: 'Learners compare and order unit fractions.',
  indicator: 'Compare unit fractions using visual models.',
  performanceIndicator: 'Learners correctly compare at least 4 out of 5 pairs.',
  coreCompetencies: 'Critical thinking, communication, collaboration',
  references: 'Mathematics Learner Book, Unit 3',
  keywords: 'fraction, numerator, denominator',
  phase1Html: '<p>Show fraction cards. Learners identify the numerator and denominator.</p>',
  phase2Html: '<p>Use paper strips to model 1/2, 1/3 and 1/4. In pairs, learners compare the sizes and explain which fraction is larger.</p>',
  phase3Html: '<p>Each learner sketches two unit fractions and writes one comparison sentence.</p>',
  phase1Resources: 'Fraction cards',
  phase2Resources: 'Paper strips, board, markers',
  phase3Resources: 'Exercise books',
};

const emptyLesson = (day) => ({
  day,
  duration: '',
  strand: '',
  subStrand: '',
  contentStandard: '',
  indicator: '',
  lessonNo: '',
  performanceIndicator: '',
  coreCompetencies: '',
  references: '',
  keywords: '',
  phase1Html: '',
  phase2Html: '',
  phase3Html: '',
  phase1Resources: '',
  phase2Resources: '',
  phase3Resources: '',
  boardJson: null,
});

const sanitizeImportedHtml = (value) => {
  const parsed = new DOMParser().parseFromString(String(value || ''), 'text/html');
  const allowedTags = new Set(['B', 'BR', 'DIV', 'EM', 'I', 'LI', 'OL', 'P', 'STRONG', 'U', 'UL']);
  const cleanNode = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      if (!allowedTags.has(child.tagName)) {
        child.replaceWith(document.createTextNode(child.textContent || ''));
        return;
      }
      [...child.attributes].forEach((attribute) => child.removeAttribute(attribute.name));
      cleanNode(child);
    });
  };
  cleanNode(parsed.body);
  return parsed.body.innerHTML;
};

const normalizeImportedPlan = (value, currentPlan) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('The JSON file must contain a lesson plan object.');
  }
  if (!Array.isArray(value.lessons) || value.lessons.length === 0 || value.lessons.length > WEEKDAYS.length) {
    throw new Error('The JSON file must include between one and five lessons.');
  }
  const lessons = WEEKDAYS.map((day) => emptyLesson(day));
  const seenDays = new Set();
  value.lessons.forEach((source) => {
    if (!source || typeof source !== 'object' || !WEEKDAYS.includes(source.day)) {
      throw new Error('Each imported lesson must have a valid weekday.');
    }
    if (seenDays.has(source.day)) throw new Error(`The JSON file contains more than one lesson for ${source.day}.`);
    seenDays.add(source.day);
    const lesson = { ...emptyLesson(source.day) };
    LESSON_IMPORT_FIELDS.forEach((field) => {
      if (typeof source[field] === 'string') {
        lesson[field] = field.endsWith('Html') ? sanitizeImportedHtml(source[field]) : source[field];
      }
    });
    lessons[WEEKDAYS.indexOf(source.day)] = lesson;
  });

  const importedWeek = Number(value.weekNumber);
  const weekNumber = Number.isInteger(importedWeek) && importedWeek >= 1 && importedWeek <= 14
    ? importedWeek
    : currentPlan.weekNumber;
  return {
    ...currentPlan,
    weekNumber,
    lessons,
  };
};

const initialPlan = (subjectId, className) => ({
  _id: null,
  teacherId: null,
  classId: null,
  subjectId,
  className,
  termId: '',
  weekNumber: '',
  weekEndingDate: null,
  status: 'DRAFT',
  submittedAt: null,
  reviewedAt: null,
  reviewerId: null,
  reviewComment: '',
  classSize: '',
  lessons: WEEKDAYS.map((day) => emptyLesson(day)),
});

const stripHtml = (html = '') =>
  String(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const formatLessonDate = (value) => {
  if (!value) return '—';
  const dateOnly = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const LessonNoteSheet = ({
  lesson,
  plan,
  className,
  subjectId,
  subjectName,
}) => {
  return (
    <article className="lesson-note-sheet overflow-hidden border border-[#565656] bg-white text-[#171717]">
      <table className="lesson-note-table w-full table-fixed border-collapse text-left text-xs">
        <colgroup>
          <col className="w-[15%]" />
          <col className="w-[15%]" />
          <col className="w-[15%]" />
          <col className="w-[15%]" />
          <col className="w-[20%]" />
          <col className="w-[20%]" />
        </colgroup>
        <tbody>
          <tr>
            <th colSpan={2}>Week Ending: <span>{formatLessonDate(plan.weekEndingDate)}</span></th>
            <th colSpan={2}>DAY: <span>{lesson.day || '—'}</span></th>
            <th colSpan={2}>Subject: <span>{subjectName || plan.subjectId?.name || subjectId || '—'}</span></th>
          </tr>
          <tr>
            <th colSpan={4}>Duration: <span>{lesson.duration || '—'}</span></th>
            <th colSpan={2}>Strand: <span>{lesson.strand || '—'}</span></th>
          </tr>
          <tr>
            <th colSpan={2}>Class: <span>{className || '—'}</span></th>
            <th colSpan={2}>Class Size: <span>{plan.classSize || '—'}</span></th>
            <th colSpan={2}>Sub Strand: <span>{lesson.subStrand || '—'}</span></th>
          </tr>
          <tr>
            <td colSpan={3}>
              <strong>Content Standard:</strong>
              <span className="lesson-note-value">{lesson.contentStandard || '—'}</span>
            </td>
            <td colSpan={2}>
              <strong>Indicator:</strong>
              <span className="lesson-note-value">{lesson.indicator || '—'}</span>
            </td>
            <td>
              <strong>Lesson:</strong>
              <span className="lesson-note-value">{lesson.lessonNo || '—'}</span>
            </td>
          </tr>
          <tr>
            <td colSpan={4}>
              <strong>Performance Indicator:</strong>
              <span className="lesson-note-value">{lesson.performanceIndicator || '—'}</span>
            </td>
            <td colSpan={2}>
              <strong>Core Competencies:</strong>
              <span className="lesson-note-value">{lesson.coreCompetencies || '—'}</span>
            </td>
          </tr>
          <tr>
            <td colSpan={6}>
              <strong>References:</strong> <span>{lesson.references || '—'}</span>
            </td>
          </tr>
          <tr>
            <td colSpan={6}>
              <strong>Keywords:</strong> <span>{lesson.keywords || '—'}</span>
            </td>
          </tr>
          <tr className="lesson-note-activity-heading">
            <th>Phase/Duration</th>
            <th colSpan={4}>Learners Activities</th>
            <th>Resources</th>
          </tr>
          {PHASES.map((phase, index) => (
            <tr className="lesson-note-activity-row" key={phase.key}>
              <td className="lesson-note-phase">
                PHASE {index + 1}: <strong>{index === 1 ? 'MAIN' : phase.label.toUpperCase()}</strong>
              </td>
              <td colSpan={4} className="lesson-note-activity">
                {stripHtml(lesson[phase.key]) || '—'}
              </td>
              <td>{lesson[phase.resourcesKey] || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
};

const LessonNoteHeading = ({ weekNumber }) => (
  <header className="lesson-note-heading text-center text-[#171717]">
    <p>ACADEMIC TERM</p>
    <h2>Weekly Lesson Notes</h2>
    <p>WEEK {weekNumber || '—'}</p>
  </header>
);

const getHeaderFieldValue = (field, lesson, plan, className, subjectId, subjectName) => {
  if (field.key === 'weekNumber') return plan.weekNumber;
  if (field.key === 'day') return lesson.day;
  if (field.key === 'subject') return subjectName || plan.subjectId?.name || subjectId;
  if (field.key === 'className') return className;
  if (field.key === 'classSize') return plan.classSize;
  return lesson[field.key];
};

const LessonNotesEditor = () => {
  const { className, subjectId } = useParams();
  const location = useLocation();
  const subjectName = location.state?.subjectName || '';
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();

  const [plan, setPlan] = useState(() => ({
    ...initialPlan(subjectId, className),
    termId: location.state?.termId || '',
    weekNumber: location.state?.weekNumber ?? '',
    weekEndingDate: location.state?.weekEndingDate || null,
  }));
  const [planId, setPlanId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('notes'); // notes | design | preview
  const [activeDay, setActiveDay] = useState(0);
  const [boardColor, setBoardColor] = useState('c0');
  const [boardItems, setBoardItems] = useState([]);
  const boardItemsRef = useRef(boardItems);
  useEffect(() => { boardItemsRef.current = boardItems; }, [boardItems]);
  const [boardSelectedId, setBoardSelectedId] = useState(null);
  const [boardTarget, setBoardTarget] = useState('phase1Html');
  const [submitting, setSubmitting] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [importing, setImporting] = useState(false);

  const lessonIndexRef = useRef(activeDay);
  const prevDayRef = useRef(activeDay);
  const phaseRefs = useRef({});
  const importInputRef = useRef(null);
  const saveTimer = useRef(null);
  const lastSavedSerial = useRef(0);

  const lesson = plan.lessons[activeDay];
  const locked = plan.status === 'SUBMITTED' || plan.status === 'APPROVED';
  const hasLessons = plan.lessons.some((l) => l);

  const draftKey = `lessonNotesDraft_${className}_${subjectId}`;

  const setPlanField = (path, value) => {
    setPlan((current) => {
      const next = { ...current, lessons: [...current.lessons] };
      if (path.startsWith('lessons.')) {
        const [, idx, field] = path.split('.');
        const i = Number(idx);
        next.lessons[i] = { ...next.lessons[i], [field]: value };
      } else {
        next[path] = value;
      }
      return next;
    });
  };

  const syncContentFromDom = () => {
    const next = { ...plan, lessons: [...plan.lessons] };
    for (let i = 0; i < next.lessons.length; i++) {
      if (!next.lessons[i]) continue;
      for (const { key } of PHASES) {
        const ref = phaseRefs.current[`${i}-${key}`];
        if (ref) next.lessons[i][key] = ref.innerHTML || '';
      }
    }
    setPlan(next);
    return next;
  };

  const scheduleSave = useCallback((planOverride = null) => {
    if (locked) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      if (!planOverride) syncContentFromDom();
      const planToSave = planOverride || plan;
      const serial = ++lastSavedSerial.current;
      const id = planId;
      try {
        const payload = {
          teacherId: user ? (user._id || user.id || null) : null,
          className: planToSave.className,
          subjectId: planToSave.subjectId,
          termId: planToSave.termId,
          weekNumber: planToSave.weekNumber,
          status: planToSave.status,
          classSize: planToSave.classSize,
          lessons: planToSave.lessons.filter(Boolean),
        };
        const saved = await saveLessonPlan(id, payload);
        if (saved?.data?._id) {
          setPlanId(saved.data._id);
          sessionStorage.setItem(draftKey, saved.data._id);
          setPlan((current) => ({ ...current, _id: saved.data._id }));
        }
        if (serial === lastSavedSerial.current) {
          toast.success('Saved');
        }
      } catch (error) {
        console.error('Autosave failed', error);
      }
    }, 500);
  }, [planId, locked, plan, user, className, subjectId, draftKey, toast]);

  const handleImportPlan = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (locked) {
      toast.error('Submitted or approved lesson notes cannot be replaced.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('The import file must be smaller than 2 MB.');
      return;
    }
    if (!window.confirm('Importing replaces the lessons currently in this draft. Continue?')) return;

    setImporting(true);
    try {
      const imported = normalizeImportedPlan(JSON.parse(await file.text()), plan);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      lastSavedSerial.current += 1;
      setPlan(imported);
      setActiveDay(WEEKDAYS.findIndex((_, index) => Boolean(imported.lessons[index])));
      scheduleSave(imported);
      toast.success('Lesson notes imported and saved.');
    } catch (error) {
      toast.error(error instanceof SyntaxError ? 'The selected file is not valid JSON.' : error.message || 'The lesson notes could not be imported.');
    } finally {
      setImporting(false);
    }
  };

  const handlePrintPlan = () => {
    if (!hasLessons) {
      toast.error('Add at least one lesson before exporting a PDF.');
      return;
    }
    syncContentFromDom();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => window.print());
    });
  };

  const handleDownloadExample = () => {
    const example = {
      formatVersion: 1,
      weekNumber: plan.weekNumber || 1,
      lessons: [DEMO_LESSON],
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(example, null, 2)], { type: 'application/json' })
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'lesson-note-example.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    setLoading(true);
    const stored = sessionStorage.getItem(draftKey);
    let active = true;

    const loadEditor = async () => {
      let classSize = location.state?.studentCount ?? '';
      try {
        const classesRes = await fetchMyClasses();
        const classes = Array.isArray(classesRes?.data?.classes)
          ? classesRes.data.classes
          : Array.isArray(classesRes?.classes)
            ? classesRes.classes
            : Array.isArray(classesRes?.data)
              ? classesRes.data
              : Array.isArray(classesRes)
                ? classesRes
                : [];
        classSize =
          classes.find((item) => item.className === className)?.studentCount ?? classSize;
      } catch (error) {
        console.error('Class size could not be loaded.', error);
      }

      if (stored && OBJECT_ID.test(stored)) {
        setPlanId(stored);
        try {
          const response = await fetchMyLessonPlan(stored);
          const payload = response?.data ?? response;
          const fullPlan = payload?.plan ?? payload;
          if (active && Array.isArray(payload?.lessons)) {
            const lessons = [...WEEKDAYS.map((day) => emptyLesson(day))];
            payload.lessons.forEach((item) => {
              const idx = WEEKDAYS.indexOf(item.day);
              if (idx >= 0) lessons[idx] = item;
            });
            setPlan({
              ...fullPlan,
              className,
              subjectId,
              weekEndingDate: location.state?.weekEndingDate || fullPlan.weekEndingDate || null,
              classSize: fullPlan.classSize || classSize,
              lessons,
            });
          }
        } catch {
          // A missing session draft starts as a fresh plan below.
        }
      }

      if (active) {
        setPlan((current) => ({
          ...current,
          classSize: current.classSize || classSize,
        }));
        setLoading(false);
      }
    };

    loadEditor();
    return () => {
      active = false;
    };
  }, [draftKey, className, subjectId]);

  const hydrateActiveDay = () => {
    for (const { key } of PHASES) {
      const ref = phaseRefs.current[`${activeDay}-${key}`];
      if (ref && plan.lessons[activeDay]) {
        ref.innerHTML = plan.lessons[activeDay][key] || '';
      }
    }
  };

  useEffect(() => {
    // Persist any in-flight edits of the day we are leaving before hydrating
    // the newly active day's editors from state.
    const leaving = prevDayRef.current;
    if (leaving !== activeDay && plan.lessons[leaving]) {
      const next = { ...plan, lessons: [...plan.lessons] };
      for (const { key } of PHASES) {
        const ref = phaseRefs.current[`${leaving}-${key}`];
        if (ref) next.lessons[leaving][key] = ref.innerHTML || '';
      }
      setPlan(next);
    }
    hydrateActiveDay();
    lessonIndexRef.current = activeDay;
    prevDayRef.current = activeDay;
  }, [activeDay]);

  const handleInput = (path) => (event) => {
    setPlanField(path, event.target.value);
    scheduleSave();
  };

  const handlePhaseInput = (key) => () => {
    scheduleSave();
  };

  const insertHtmlAtCursor = (ref, html) => {
    if (!ref) return;
    ref.focus();
    const sel = document.getSelection();
    if (!sel) return;
    const range = sel.getRangeAt(0);
    range.deleteContents();
    const el = document.createElement('div');
    el.innerHTML = html;
    const frag = document.createDocumentFragment();
    while (el.firstChild) frag.appendChild(el.firstChild);
    range.insertNode(frag);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
    scheduleSave();
  };

  const handleInsertImage = (phaseKey) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const ref = phaseRefs.current[`${activeDay}-${phaseKey}`];
        const imgHtml = `<img src="${reader.result}" data-cid="img_${Date.now()}" style="max-width:100%;height:auto;display:inline-block;" />`;
        insertHtmlAtCursor(ref, imgHtml);
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleInsertShape = (type, phaseKey) => {
    const ref = phaseRefs.current[`${activeDay}-${phaseKey}`];
    const cid = `shape_${Date.now()}`;
    const color = boardColor;
    const { fill, stroke } = BOARD_COLORS.find((c) => c.key === color) || BOARD_COLORS[0];
    let html = '';
    if (type === 'box') {
      html = `<div data-cid="${cid}" data-type="box" data-color="${color}" class="ln-shape ln-box" style="display:inline-block;border:3px solid ${stroke};background:${fill};width:90px;height:60px;text-align:center;line-height:60px;font-size:13px;color:#1c2420;cursor:pointer;" contenteditable="true" spellcheck="false">Box</div>`;
    } else if (type === 'oval') {
      html = `<div data-cid="${cid}" data-type="oval" data-color="${color}" class="ln-shape ln-oval" style="display:inline-block;border:3px solid ${stroke};background:${fill};width:90px;height:60px;border-radius:50%;text-align:center;line-height:60px;font-size:13px;color:#1c2420;cursor:pointer;" contenteditable="true" spellcheck="false">Oval</div>`;
    } else {
      html = `<div data-cid="${cid}" data-type="arrow" data-color="${color}" class="ln-shape ln-arrow" style="display:inline-block;border:3px solid ${stroke};background:${fill};width:90px;height:60px;text-align:center;line-height:60px;font-size:13px;color:#1c2420;cursor:pointer;" contenteditable="true" spellcheck="false">&#8594;</div>`;
    }
    insertHtmlAtCursor(ref, html);
  };

  const handleDesignBoardInsert = (phaseKey) => {
    if (boardItems.length === 0) {
      toast.warning('Add something to the board first.');
      return;
    }
    const svg = boardToSvg();
    // The phase editors are mounted only on the "notes" tab, so from the Design
    // tab their refs are null and a DOM insert would silently drop the board.
    // Append the board image straight into the plan's persisted phase HTML so the
    // design goes through; the notes tab renders it on the way in.
    const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    const imgHtml = `<img src="${dataUrl}" data-cid="board_${Date.now()}" style="max-width:100%;height:auto;display:block;margin:8px 0;" />`;
    const ref = phaseRefs.current[`${activeDay}-${phaseKey}`];
    if (ref) {
      insertHtmlAtCursor(ref, imgHtml);
    } else {
      setPlanField(`lessons.${activeDay}.${phaseKey}`, (plan.lessons[activeDay]?.[phaseKey] || '') + imgHtml);
    }
    setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(boardItems));
  };

  const boardToSvg = () => {
    const items = boardItems.map((item) => {
      const { fill, stroke } = BOARD_COLORS.find((c) => c.key === item.color) || BOARD_COLORS[0];
      if (item.type === 'box') {
        return `<rect x="${item.x}" y="${item.y}" width="${item.w}" height="${item.h}" fill="${fill}" stroke="${stroke}" stroke-width="3" rx="6" />${item.label ? `<text x="${item.x + item.w / 2}" y="${item.y + item.h / 2 + 4}" text-anchor="middle" font-size="13" fill="#1c2420">${escapeXml(item.label)}</text>` : ''}`;
      }
      if (item.type === 'oval') {
        return `<ellipse cx="${item.x + item.w / 2}" cy="${item.y + item.h / 2}" rx="${item.w / 2}" ry="${item.h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="3" />${item.label ? `<text x="${item.x + item.w / 2}" y="${item.y + item.h / 2 + 4}" text-anchor="middle" font-size="13" fill="#1c2420">${escapeXml(item.label)}</text>` : ''}`;
      }
      if (item.type === 'arrow') {
        return `<line x1="${item.x}" y1="${item.y + item.h / 2}" x2="${item.x + item.w}" y2="${item.y + item.h / 2}" stroke="${stroke}" stroke-width="3" marker-end="url(#arrowhead)" />`;
      }
      if (item.type === 'text') {
        return `<text x="${item.x}" y="${item.y + item.h / 2 + 5}" font-size="${item.w / 4 || 14}" fill="${stroke}">${escapeXml(item.label || 'Text')}</text>`;
      }
      if (item.type === 'image' && item.src) {
        return `<image x="${item.x}" y="${item.y}" width="${item.w}" height="${item.h}" href="${item.src}" />`;
      }
      return '';
    }).join('');
    const arrowDefs = boardItems.some((i) => i.type === 'arrow')
      ? '<defs><marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto"><polygon fill="#d9a400" points="0 0, 10 3.5, 0 7" /></marker></defs>'
      : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400">${arrowDefs}${items}</svg>`;
  };

  const escapeXml = (text = '') =>
    String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const handleBoardAdd = (type) => {
    const color = boardColor;
    const item = {
      id: `board_${Date.now()}`,
      type,
      x: 120,
      y: 80,
      w: type === 'arrow' ? 140 : 100,
      h: type === 'arrow' ? 40 : 80,
      color,
      label: type === 'text' ? 'Text' : type === 'image' ? '' : undefined,
      src: type === 'image' ? null : undefined,
    };
    const nextItems = [...boardItems, item];
    setBoardItems(nextItems);
    setBoardSelectedId(item.id);
    setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(nextItems));
    scheduleSave();
  };

  const handleBoardImageUpload = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const item = {
          id: `board_${Date.now()}`,
          type: 'image',
          x: 120,
          y: 80,
          w: 120,
          h: 90,
          color: boardColor,
          src: reader.result,
        };
        const nextItems = [...boardItems, item];
        setBoardItems(nextItems);
        setBoardSelectedId(item.id);
        setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(nextItems));
        scheduleSave();
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleBoardDelete = () => {
    if (!boardSelectedId) return;
    const nextItems = boardItems.filter((i) => i.id !== boardSelectedId);
    setBoardItems(nextItems);
    setBoardSelectedId(null);
    setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(nextItems));
    scheduleSave();
  };

  const handleBoardSelect = (id) => {
    setBoardSelectedId(id === boardSelectedId ? null : id);
  };

  const canvasRef = useRef(null);
  const boardDragRef = useRef(null);

  const handleBoardMouseDown = (e, item) => {
    if (e.target !== e.currentTarget) return;
    setBoardSelectedId(item.id);
    boardDragRef.current = { itemId: item.id, startX: e.clientX, startY: e.clientY, offsetX: item.x, offsetY: item.y };
    const move = (ev) => {
      const d = boardDragRef.current;
      if (!d || d.itemId !== item.id) return;
      setBoardItems((current) => current.map((i) => (i.id === item.id ? { ...i, x: d.offsetX + (ev.clientX - d.startX), y: d.offsetY + (ev.clientY - d.startY) } : i)));
    };
    const up = () => { boardDragRef.current = null; setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(boardItemsRef.current)); scheduleSave(); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up, { once: true });
  };

  const handleBoardMouseDownResize = (e, item) => {
    e.stopPropagation();
    setBoardSelectedId(item.id);
    boardDragRef.current = { itemId: item.id, mode: 'resize', startX: e.clientX, startY: e.clientY, offsetW: item.w, offsetH: item.h, offsetX: item.x, offsetY: item.y };
    const move = (ev) => {
      const d = boardDragRef.current;
      if (!d || d.mode !== 'resize' || d.itemId !== item.id) return;
      setBoardItems((current) => current.map((i) => (i.id === item.id ? { ...i, w: Math.max(40, d.offsetW + (ev.clientX - d.startX)), h: Math.max(40, d.offsetH + (ev.clientY - d.startY)), x: d.offsetX, y: d.offsetY } : i)));
    };
    const up = () => { boardDragRef.current = null; setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(boardItemsRef.current)); scheduleSave(); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up, { once: true });
  };

  const handleBoardDoubleClick = (e, item) => {
    e.stopPropagation();
    if (item.type === 'text' || item.type === 'box' || item.type === 'oval') {
      const label = window.prompt('Edit label', item.label || '');
      const nextItems = boardItems.map((i) => (i.id === item.id ? { ...i, label: label !== null ? label : i.label } : i));
      setBoardItems(nextItems);
      setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(nextItems));
      scheduleSave();
    }
  };

  const handlePhaseClick = (event) => {
    const target = event.target;
    if (target.tagName === 'IMG' || target.closest('[data-cid]')) {
      const el = target.tagName === 'IMG' ? target : target.closest('[data-cid]');
      const cid = el.getAttribute('data-cid');
      // Visual selection via DOM so the contenteditable cursor is not disturbed.
      document.querySelectorAll('[data-cid].ln-selected').forEach((n) => n.classList.remove('ln-selected'));
      el.classList.add('ln-selected');
    } else {
      document.querySelectorAll('[data-cid].ln-selected').forEach((n) => n.classList.remove('ln-selected'));
    }
  };

  const handleRemoveSelected = (phaseKey) => {
    const ref = phaseRefs.current[`${activeDay}-${phaseKey}`];
    if (!ref) return;
    const selected = ref.querySelector('[data-cid].ln-selected');
    if (selected) selected.remove();
    scheduleSave();
  };

  const handleResizeSelected = (phaseKey, delta) => {
    const ref = phaseRefs.current[`${activeDay}-${phaseKey}`];
    if (!ref) return;
    const selected = ref.querySelector('[data-cid].ln-selected');
    if (!selected) return;
    const img = selected.tagName === 'IMG' ? selected : null;
    if (img) {
      const w = Math.max(40, (img.width || img.offsetWidth || 200) + delta);
      img.style.width = `${w}px`;
    } else {
      const w = Math.max(40, (selected.offsetWidth || 100) + delta);
      const h = Math.max(40, (selected.offsetHeight || 80) + delta);
      selected.style.width = `${w}px`;
      selected.style.height = `${h}px`;
      if (selected.tagName === 'DIV') selected.style.lineHeight = `${h}px`;
    }
    scheduleSave();
  };

  const missingFields = () => {
    const missing = [];
    if (!plan.className) missing.push('Class');
    if (!plan.subjectId) missing.push('Subject');
    if (!plan.termId) missing.push('Term');
    if (!plan.weekNumber) missing.push('Week number');
    plan.lessons.forEach((l, i) => {
      if (!l) return;
      const day = WEEKDAYS[i] || `Lesson ${i + 1}`;
      const check = (value, name) => { if (!String(value || '').trim()) missing.push(`${day}: ${name}`); };
      check(l.strand, 'Strand');
      check(l.subStrand, 'Sub strand');
      check(l.contentStandard, 'Content standard');
      check(l.indicator, 'Indicator');
      check(l.performanceIndicator, 'Performance indicator');
      check(l.coreCompetencies, 'Core competencies');
      check(l.references, 'References');
      check(l.duration, 'Duration');
      ['phase1Html', 'phase2Html', 'phase3Html'].forEach((key) => {
        if (!stripHtml(l[key]).length) missing.push(`${day}: ${key.replace('Html', ' phase')} activity`);
      });
    });
    return missing;
  };

  const handleSubmit = async () => {
    if (locked) return;
    if (!planId) {
      toast.error('Save your draft before submitting.');
      return;
    }
    const missing = missingFields();
    if (missing.length) {
      toast.error('Missing fields: ' + missing.slice(0, 8).join('; ') + (missing.length > 8 ? ` (+${missing.length - 8} more)` : ''));
      return;
    }
    setSubmitting(true);
    try {
      syncContentFromDom();
      await submitLessonPlan(planId, { termId: plan.termId, weekNumber: plan.weekNumber });
      setPlan((current) => ({ ...current, status: 'SUBMITTED', submittedAt: new Date().toISOString() }));
      toast.success('Submitted to admin.');
    } catch (error) {
      toast.error('Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResubmit = async () => {
    if (locked) return;
    if (!planId) {
      toast.error('Save your draft before resubmitting.');
      return;
    }
    const missing = missingFields();
    if (missing.length) {
      toast.error('Missing fields: ' + missing.slice(0, 8).join('; '));
      return;
    }
    setSubmitting(true);
    try {
      syncContentFromDom();
      await submitLessonPlan(planId, { termId: plan.termId, weekNumber: plan.weekNumber });
      setPlan((current) => ({ ...current, status: 'SUBMITTED' }));
      toast.success('Resubmitted to admin.');
    } catch (error) {
      toast.error('Resubmission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async () => {
    if (!planId) {
      toast.error('Save your draft before withdrawing.');
      return;
    }
    setWithdrawing(true);
    try {
      await withdrawLessonPlan(planId);
      setPlan((current) => ({ ...current, status: 'DRAFT', submittedAt: null, reviewComment: '' }));
      toast.success('Submission withdrawn.');
    } catch (error) {
      toast.error('Withdrawal failed.');
    } finally {
      setWithdrawing(false);
    }
  };

  const handleAddLesson = () => {
    const emptyIdx = WEEKDAYS.findIndex((d, i) => !plan.lessons[i]);
    if (emptyIdx >= 0) {
      setPlan((current) => {
        const next = { ...current, lessons: [...current.lessons] };
        next.lessons[emptyIdx] = emptyLesson(WEEKDAYS[emptyIdx]);
        return next;
      });
      setActiveDay(emptyIdx);
      scheduleSave();
    }
  };

  const handleSelectDay = (dayIndex) => {
    if (!plan.lessons[dayIndex]) {
      setPlan((current) => {
        const next = { ...current, lessons: [...current.lessons] };
        next.lessons[dayIndex] = emptyLesson(WEEKDAYS[dayIndex]);
        return next;
      });
    }
    setActiveDay(dayIndex);
  };

  const handleDeleteLesson = () => {
    if (!hasLessons || plan.lessons.filter(Boolean).length <= 1) return;
    setPlan((current) => {
      const next = { ...current, lessons: [...current.lessons] };
      next.lessons[activeDay] = null;
      return next;
    });
    const nextDay = WEEKDAYS.findIndex((d, i) => i !== activeDay && plan.lessons[i]);
    setActiveDay(nextDay >= 0 ? nextDay : 0);
    scheduleSave();
  };

  const renderStatusBanner = () => {
    const status = plan.status;
    if (status === 'DRAFT') return null;
    if (status === 'SUBMITTED') {
      return (
        <div role="status" className="mb-4 flex items-start gap-3 rounded-2xl border border-[#cbd8f4] bg-[#f0f4fd] px-4 py-3 text-sm text-[#263b70]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2f55b5]" aria-hidden="true" />
          <p>
            Submitted {plan.submittedAt ? new Date(plan.submittedAt).toLocaleDateString() : ''}. Waiting for review.
          </p>
        </div>
      );
    }
    if (status === 'APPROVED') {
      return (
        <div role="status" className="mb-4 flex items-start gap-3 rounded-2xl border border-[#cce6d3] bg-[#f0f8f2] px-4 py-3 text-sm text-[#245337]">
          <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#0d6b3b]" aria-hidden="true" />
          <p>Approved.</p>
        </div>
      );
    }
    if (status === 'RETURNED') {
      return (
        <div role="status" className="mb-4 flex items-start gap-3 rounded-2xl border border-[#f0d7d2] bg-[#fff5f2] px-4 py-3 text-sm text-[#7d3026]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b3321f]" aria-hidden="true" />
          <p>Returned by reviewer. Make the requested changes and resubmit.</p>
        </div>
      );
    }
    return null;
  };

  const renderReviewFeedback = () => {
    const feedback = plan.reviewComment?.trim();
    if (!feedback) return null;
    return (
      <section
        role="status"
        aria-label="Admin feedback"
        className="mb-4 rounded-2xl border border-[#f0d7d2] bg-[#fff5f2] px-4 py-3 text-sm text-[#7d3026]"
      >
        <h2 className="font-bold">Admin feedback</h2>
        <p className="mt-1 whitespace-pre-wrap">{feedback}</p>
      </section>
    );
  };

  const renderHeaderTable = () => {
    const l = lesson;
    if (!l) return null;
    return (
      <div className="grid gap-4 xl:grid-cols-2">
        {HEADER_GROUPS.map((group) => (
          <section
            key={group.label}
            className="overflow-hidden rounded-2xl border border-[#e5e0d7] bg-white shadow-sm"
          >
            <h3 className="border-b border-[#e5e0d7] bg-[#faf9f6] px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#657168]">
              {group.label}
            </h3>
            <table className="w-full border-collapse text-left text-[13px]">
              <tbody className="divide-y divide-[#eeeae3]">
                {group.fields.map((field) => {
                  const value = getHeaderFieldValue(field, l, plan, className, subjectId, subjectName);
                  const isPlanField = field.key === 'weekNumber' || field.key === 'classSize';
                  const fieldPath = isPlanField
                    ? field.key
                    : `lessons.${activeDay}.${field.key}`;
                  const inputClass =
                    'w-full rounded-lg border border-transparent bg-[#f7f8f6] px-3 py-2 text-[13px] font-medium text-[#1c2420] outline-none transition focus:border-[#0d6b3b]/30 focus:bg-white focus:ring-2 focus:ring-[#0d6b3b]/10 disabled:bg-transparent disabled:px-0 disabled:text-[#39443d]';

                  return (
                    <tr key={field.key}>
                      <th
                        scope="row"
                        className="w-[36%] px-4 py-2.5 align-top text-left text-[11px] font-bold text-[#657168] sm:w-[34%]"
                      >
                        {field.label}
                      </th>
                      <td className="px-4 py-2 align-top">
                        {locked || field.readOnly ? (
                          <span className="block min-h-8 py-1.5 font-semibold text-[#26342b]">
                            {field.key === 'weekNumber' && value ? `Week ${value}` : value || '—'}
                          </span>
                        ) : field.multiline ? (
                          <textarea
                            rows={2}
                            value={value || ''}
                            onChange={(event) => {
                              setPlanField(fieldPath, event.target.value);
                              scheduleSave();
                            }}
                            disabled={locked}
                            className={`${inputClass} min-h-10 resize-y`}
                            aria-label={field.label}
                          />
                        ) : (
                          <input
                            type={field.type || 'text'}
                            min={field.key === 'weekNumber' ? 1 : field.type === 'number' ? 0 : undefined}
                            max={field.key === 'weekNumber' ? 14 : undefined}
                            value={value ?? ''}
                            onChange={(event) => {
                              setPlanField(fieldPath, event.target.value);
                              scheduleSave();
                            }}
                            disabled={locked}
                            className={inputClass}
                            aria-label={field.label}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    );
  };

  const renderDesignBoard = () => {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center justify-between border-b border-[#d8d2c6] bg-[#f5f2ec] px-3 py-2">
          <span className="font-semibold text-[#1c2420]">Design board</span>
          <div className="flex items-center gap-2">
            {BOARD_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setBoardColor(c.key)}
                disabled={locked}
                className={`p-1.5 rounded-md border focus-visible:ring-2 focus-visible:ring-[#d9a400] ${
                  boardColor === c.key ? `border-[#d9a400]` : 'border-transparent'
                }`}
                style={{ backgroundColor: c.fill, borderColor: c.stroke }}
                aria-label={`Board colour ${c.label}`}
              />
            ))}
            <button
              type="button"
              onClick={handleBoardDelete}
              disabled={locked || !boardSelectedId}
              className="ml-2 p-1.5 rounded hover:bg-[#fde8da] focus-visible:ring-2 focus-visible:ring-[#d9a400] text-[#b3321f] disabled:opacity-50"
              title="Delete selected"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="flex-1 relative bg-[#1c2420]/5 rounded-lg border border-[#d8d2c6] overflow-hidden m-3" ref={canvasRef}>
          {boardItems.map((item) => {
            const selected = boardSelectedId === item.id;
            const { fill, stroke } = BOARD_COLORS.find((c) => c.key === item.color) || BOARD_COLORS[0];
            const isImage = item.type === 'image' && item.src;
            const baseStyle = {
              position: 'absolute',
              left: item.x,
              top: item.y,
              width: item.w,
              height: item.h,
              cursor: selected ? 'move' : 'pointer',
            };
            return (
              <div
                key={item.id}
                className="rounded-lg"
                style={baseStyle}
                onClick={(e) => handleBoardSelect(item.id)}
                onDoubleClick={(e) => handleBoardDoubleClick(e, item)}
                onMouseDown={(e) => handleBoardMouseDown(e, item)}
              >
                {isImage ? (
                  <img src={item.src} alt="board" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '6px' }} />
                ) : item.type === 'arrow' ? (
                  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: stroke, fontWeight: '700', fontSize: 16 }}>&#8594;</div>
                ) : (
                  <div
                    style={{
                      width: '100%', height: '100%', borderRadius: item.type === 'oval' ? '50%' : '6px', border: `3px solid ${stroke}`, backgroundColor: fill, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1c2420', fontSize: 12, overflow: 'hidden', textAlign: 'center',
                    }}
                    contentEditable={!locked}
                    onInput={(e) => {
                      setBoardItems((current) => current.map((i) => (i.id === item.id ? { ...i, label: e.target.innerText } : i)));
                      scheduleSave();
                    }}
                    defaultValue={item.label || ''}
                  >
                    {item.label || (item.type === 'text' ? 'Text' : item.type === 'box' ? 'Box' : 'Oval')}
                  </div>
                )}
                {selected && !locked && (
                  <div
                    style={{
                      position: 'absolute', right: -4, bottom: -4, width: 8, height: 8, background: '#d9a400', border: '2px solid #1c2420', borderRadius: '2px', cursor: 'nwse-resize',
                    }}
                    onMouseDown={(e) => handleBoardMouseDownResize(e, item)}
                  />
                )}
              </div>
            );
          })}
          {!locked && (
            <div
              style={{ position: 'absolute', left: 10, top: 10 }}
              onMouseDown={(e) => { boardDragRef.current = null; setBoardSelectedId(null); }}
            >
              <button type="button" onClick={() => handleBoardAdd('box')} className="p-1 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec]" title="Box" aria-label="Add box"><Square className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" onClick={() => handleBoardAdd('oval')} className="p-1 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec]" title="Oval" aria-label="Add oval"><Circle className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" onClick={() => handleBoardAdd('arrow')} className="p-1 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec]" title="Arrow" aria-label="Add arrow"><ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" onClick={() => handleBoardAdd('text')} className="p-1 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec]" title="Text" aria-label="Add text"><TextCursor className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" onClick={handleBoardImageUpload} className="p-1 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec]" title="Image" aria-label="Add image"><ImageIcon className="h-4 w-4" aria-hidden="true" /></button>
            </div>
          )}
        </div>
        <div className="border-t border-[#d8d2c6] bg-[#f5f2ec] px-3 py-2 flex items-center justify-between">
          <div>
            <label className="block text-[11px] text-[#5b655e] mb-1">Add board to phase</label>
            <select
              className="border border-[#d8d2c6] rounded px-2 py-1.5 text-sm text-[#1c2420] focus-visible:ring-2 focus-visible:ring-[#d9a400]"
              defaultValue={boardTarget}
              onChange={(e) => setBoardTarget(e.target.value)}
              disabled={locked || boardItems.length === 0}
            >
              {PHASES.map((p) => (
                <option key={p.key} value={p.key}>{p.label}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              handleDesignBoardInsert(boardTarget);
            }}
            disabled={locked || boardItems.length === 0}
            className="rounded-md border border-transparent bg-[#0d6b3b] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#0a522e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-60"
          >
            Add to phase
          </button>
        </div>
      </div>
    );
  };

  const renderPreview = () => {
    return (
      <div id="lesson-notes-preview" className="space-y-5">
        <div>
          <h2 className="font-bitter text-lg font-bold text-[#26342b]">Week preview</h2>
          <p className="mt-1 text-xs text-[#657168]">This preview follows the printable lesson-note layout.</p>
        </div>
        {plan.lessons.filter(Boolean).length ? (
          <div className="space-y-6">
            <LessonNoteHeading weekNumber={plan.weekNumber} />
            {plan.lessons.map((previewLesson, index) => previewLesson && (
              <div className="overflow-x-auto rounded-xl" key={`${previewLesson.day}-${index}`}>
                <LessonNoteSheet
                  lesson={previewLesson}
                  plan={plan}
                  className={className}
                  subjectId={subjectId}
                  subjectName={subjectName}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#d8e1d8] bg-[#fafcf9] p-8 text-center text-sm text-[#657168]">
            Add at least one weekday lesson to preview the weekly note.
          </div>
        )}
      </div>
    );
  };

  const renderPrintDocument = () => (
    <section id="lesson-notes-print" aria-hidden="true">
      {plan.lessons.map((printLesson, index) => printLesson && (
        <article className="lesson-note-print-page" key={`${printLesson.day}-${index}`}>
          <LessonNoteHeading weekNumber={plan.weekNumber} />
          <LessonNoteSheet
            lesson={printLesson}
            plan={plan}
            className={className}
            subjectId={subjectId}
            subjectName={subjectName}
          />
        </article>
      ))}
    </section>
  );

  const renderSample = () => (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#dce8dc] bg-[#f4faf4] px-4 py-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#0d6b3b]">Example only · not part of your lesson plan</p>
            <h2 className="mt-1 font-bitter text-lg font-bold text-[#26342b]">A well-structured lesson note</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#657168]">
              Review this sample or download its JSON to use as an import starting point.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadExample}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#dce4dc] bg-white px-3.5 py-2.5 text-xs font-bold text-[#34443a] transition hover:bg-[#f6faf6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download JSON example
          </button>
        </div>
      </div>
      <article className="overflow-hidden rounded-2xl border border-[#e5e9e3] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0d6b3b] px-4 py-3 text-white">
          <div>
            <h3 className="font-bitter text-base font-bold">{DEMO_LESSON.day} · {className}</h3>
            <p className="mt-0.5 text-xs text-white/75">{subjectName || subjectId} · Example lesson</p>
          </div>
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">{DEMO_LESSON.duration}</span>
        </div>
        <div className="grid gap-4 p-4 xl:grid-cols-2">
          {HEADER_GROUPS.map((group) => (
            <section key={group.label} className="overflow-hidden rounded-xl border border-[#e5e9e3]">
              <h4 className="border-b border-[#e8ece6] bg-[#f7f9f6] px-4 py-3 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#657168]">
                {group.label}
              </h4>
              <table className="w-full border-collapse text-left text-xs">
                <tbody className="divide-y divide-[#eef1ed]">
                  {group.fields.map((field) => {
                    const value = getHeaderFieldValue(
                      field,
                      DEMO_LESSON,
                      { ...plan, weekNumber: plan.weekNumber || 1, classSize: plan.classSize || 32 },
                      className,
                      subjectId,
                      subjectName
                    );
                    return (
                      <tr key={field.key}>
                        <th scope="row" className="w-[38%] px-3 py-2 font-semibold text-[#657168]">{field.label}</th>
                        <td className="px-3 py-2 font-medium text-[#26342b]">
                          {field.key === 'weekNumber' && value ? `Week ${value}` : value || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          ))}
          <section className="xl:col-span-2">
            <h4 className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#657168]">Learning activities</h4>
            <div className="grid gap-3 md:grid-cols-3">
              {PHASES.map((phase) => (
                <article key={phase.key} className="overflow-hidden rounded-xl border border-[#e5e9e3]">
                  <div className="flex items-center justify-between border-b border-[#e8ece6] bg-[#fbfcfa] px-3 py-2.5">
                    <span className="text-xs font-bold text-[#26342b]">{phase.label}</span>
                    <span className="rounded-full bg-[#eaf3ea] px-2 py-1 text-[10px] font-bold text-[#0d6b3b]">{phase.duration}</span>
                  </div>
                  <p className="min-h-24 whitespace-pre-wrap px-3 py-3 text-xs leading-relaxed text-[#39443d]">
                    {stripHtml(DEMO_LESSON[phase.key])}
                  </p>
                  <div className="border-t border-[#e8ece6] bg-[#fbfcfa] px-3 py-2.5 text-[11px] text-[#657168]">
                    <span className="font-bold">Resources:</span> {DEMO_LESSON[phase.resourcesKey]}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </article>
    </div>
  );

  const renderDayTabs = () => {
    return (
      <div className="flex min-w-0 gap-2 overflow-x-auto scrollbar-none pb-1">
        {WEEKDAYS.map((day, i) => {
          const hasLesson = Boolean(plan.lessons[i]);
          const active = i === activeDay;
          return (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectDay(i)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') { e.preventDefault(); const next = (i + 1) % WEEKDAYS.length; handleSelectDay(next); }
                if (e.key === 'ArrowLeft') { e.preventDefault(); const next = (i - 1 + WEEKDAYS.length) % WEEKDAYS.length; handleSelectDay(next); }
              }}
              className={`flex min-w-[92px] flex-shrink-0 flex-col items-start gap-1 rounded-xl border px-3 py-2 text-left transition ${
                active
                  ? 'border-[#0d6b3b] bg-[#0d6b3b] text-white shadow-sm'
                  : 'border-[#e5e0d7] bg-white text-[#39443d] hover:border-[#0d6b3b]/40 hover:bg-[#f8faf8] focus-visible:ring-2 focus-visible:ring-[#d9a400]'
              }`}
            >
              <span className="text-xs font-bold">{day}</span>
              <span className={`text-[10px] ${active ? 'text-white/75' : 'text-[#7a857d]'}`}>
                {hasLesson ? 'Lesson added' : 'Add lesson'}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center text-[#5b655e] text-sm">Loading lesson plan…</div>
    );
  }

  return (
    <div className="lesson-note-editor-root min-h-screen bg-[#f5f6f3] text-[#1c2420]">
      <style>{`
        #lesson-notes-preview { display: block; }
        .lesson-note-sheet { min-width: 700px; max-width: 900px; margin: 0 auto; }
        .lesson-note-heading {
          padding: 20px 12px 16px;
          font-size: 13px;
          font-weight: 600;
          line-height: 1.6;
          text-transform: uppercase;
        }
        .lesson-note-heading h2 {
          margin: 2px 0;
          font-size: 20px;
          font-weight: 600;
          line-height: 1.25;
        }
        .lesson-note-table th,
        .lesson-note-table td { border: 1px solid #565656; padding: 5px 7px; vertical-align: top; }
        .lesson-note-table tbody > tr:not(.lesson-note-activity-heading):not(.lesson-note-activity-row) {
          background: #fff3cc;
        }
        .lesson-note-table tbody > tr > th { font-weight: 700; }
        .lesson-note-table tbody > tr > th span { font-weight: 400; }
        .lesson-note-value { display: block; margin-top: 2px; }
        .lesson-note-activity-heading { background: #fff !important; }
        .lesson-note-activity-row { background: #fff !important; }
        .lesson-note-phase { width: 20%; }
        .lesson-note-activity { width: 60%; white-space: pre-wrap; }
        .lesson-note-activity-row > td:last-child { width: 20%; }
        @page { size: A4; margin: 14mm; }
        #lesson-notes-print { display: none; }
        @media print {
          html, body { margin: 0 !important; }
          body * { visibility: hidden !important; }
          #lesson-notes-print, #lesson-notes-print * { visibility: visible !important; }
          .lesson-note-editor-root {
            min-height: 0 !important;
            height: auto !important;
            background: #fff !important;
          }
          .lesson-note-editor-screen { display: none !important; }
          #lesson-notes-print {
            display: block !important;
            position: static !important;
            width: 100%;
            color: #171717;
            background: #fff;
            font: 9pt Arial, sans-serif;
          }
          #lesson-notes-print .lesson-note-print-page {
            display: block !important;
            width: 100%;
            break-inside: auto;
            page-break-inside: auto;
          }
          #lesson-notes-print .lesson-note-print-page + .lesson-note-print-page {
            break-before: page;
            page-break-before: always;
          }
          #lesson-notes-print .lesson-note-heading {
            display: block !important;
            position: static !important;
            padding: 0 0 10pt;
            font-size: 11pt;
            line-height: 1.25;
            text-align: center;
          }
          #lesson-notes-print .lesson-note-heading h2 {
            margin: 2pt 0;
            font-size: 16pt;
            line-height: 1.25;
          }
          #lesson-notes-print .lesson-note-sheet {
            display: block !important;
            width: 100%;
            min-width: 0;
            max-width: none;
            margin: 0;
            border: 0;
            overflow: visible !important;
          }
          #lesson-notes-print .lesson-note-table {
            display: table !important;
            width: 100%;
            font-size: 8pt;
          }
          #lesson-notes-print .lesson-note-table tbody { display: table-row-group !important; }
          #lesson-notes-print .lesson-note-table tr { display: table-row !important; }
          #lesson-notes-print .lesson-note-table th,
          #lesson-notes-print .lesson-note-table td { display: table-cell !important; }
          #lesson-notes-print .lesson-note-table th,
          #lesson-notes-print .lesson-note-table td { padding: 4pt 5pt; border-color: #555; }
          #lesson-notes-print .lesson-note-table tbody > tr:not(.lesson-note-activity-heading):not(.lesson-note-activity-row) {
            background: #fff3cc;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
          #lesson-notes-print .lesson-note-activity-row { break-inside: avoid; }
          #lesson-notes-print .lesson-note-activity { white-space: pre-wrap; }
        }
      `}</style>
      <div className="lesson-note-editor-screen mx-auto max-w-[1320px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <header className="overflow-hidden rounded-3xl border border-[#e5e9e3] bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-5 bg-gradient-to-br from-[#0d6b3b] to-[#084d2a] px-5 py-6 text-white sm:flex-row sm:items-center sm:px-7">
            <div>
              <button
                type="button"
                onClick={() => navigate(TEACHER_ROUTES.lessonNotes)}
                className="mb-4 inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to lesson notes
              </button>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/70">
                Teacher workspace · Lesson notes
              </p>
              <h1 className="mt-2 font-bitter text-2xl font-bold tracking-tight sm:text-3xl">
                {className}
              </h1>
              <p className="mt-1 text-sm text-white/75">{subjectName || subjectId}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold">
                {plan.weekNumber ? `Week ${plan.weekNumber}` : 'Week not set'}
              </span>
              <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold">
                {plan.classSize ? `${plan.classSize} learners` : 'Class size not set'}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-7">
            <div>
              <h2 className="text-sm font-bold text-[#26342b]">Build a clear plan for the week</h2>
              <p className="mt-1 text-xs text-[#657168]">
                Add your lesson details, curriculum links and learning activities.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleImportPlan}
                disabled={locked || importing}
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                disabled={locked || importing}
                className="inline-flex items-center gap-2 rounded-xl border border-[#dce4dc] bg-white px-3.5 py-2.5 text-xs font-bold text-[#34443a] transition hover:bg-[#f6faf6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FileUp className="h-4 w-4" aria-hidden="true" />
                {importing ? 'Importing…' : 'Import JSON'}
              </button>
              <button
                type="button"
                onClick={handlePrintPlan}
                disabled={!hasLessons}
                title="Choose Save as PDF in your browser's print dialog"
                className="inline-flex items-center gap-2 rounded-xl border border-[#dce4dc] bg-white px-3.5 py-2.5 text-xs font-bold text-[#34443a] transition hover:bg-[#f6faf6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Export PDF
              </button>
              <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
                plan.status === 'SUBMITTED' ? 'bg-[#e0e8fa] text-[#2f55b5]' :
                plan.status === 'APPROVED' ? 'bg-[#dcf1e4] text-[#0d6b3b]' :
                plan.status === 'RETURNED' ? 'bg-[#f8dad3] text-[#b3321f]' :
                'bg-[#fcefc4] text-[#7a5b00]'
              }`}>
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {STATUS_LABELS[plan.status] || plan.status}
              </span>
            </div>
          </div>
        </header>

        {renderStatusBanner()}
        {renderReviewFeedback()}

        <section className="overflow-hidden rounded-3xl border border-[#e5e9e3] bg-white shadow-sm">
          <div className="flex flex-wrap gap-2 border-b border-[#e8ece6] bg-[#fbfcfa] p-3 sm:px-5">
            {[
              { key: 'notes', label: 'Lesson details', icon: PenTool },
              { key: 'design', label: 'Design board', icon: Layout },
              { key: 'preview', label: 'Week preview', icon: CheckCircle },
              { key: 'sample', label: 'Sample lesson', icon: BookOpen },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={activeTab === t.key}
                onClick={() => setActiveTab(t.key)}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                  activeTab === t.key
                    ? 'bg-[#0d6b3b] text-white shadow-sm'
                    : 'text-[#657168] hover:bg-[#eef3ee] focus-visible:ring-2 focus-visible:ring-[#d9a400]'
                }`}
              >
                <t.icon className="h-4 w-4" aria-hidden="true" />
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-4 sm:p-6">
            {activeTab === 'notes' && (
              <>
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#829087]">
                        Weekly schedule
                      </p>
                      <h2 className="mt-1 font-bitter text-lg font-bold text-[#26342b]">
                        {WEEKDAYS[activeDay]}
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAddLesson}
                      disabled={locked || plan.lessons.filter(Boolean).length >= WEEKDAYS.length}
                      className="inline-flex items-center rounded-xl border border-[#dce4dc] bg-white px-3.5 py-2.5 text-xs font-bold text-[#34443a] transition hover:border-[#0d6b3b]/40 hover:bg-[#f6faf6] focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Add lesson
                    </button>
                    {!locked && lesson && (
                      <button
                        type="button"
                        onClick={handleDeleteLesson}
                        disabled={plan.lessons.filter(Boolean).length <= 1}
                        className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold text-[#a84032] transition hover:bg-[#fff1ee] focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:cursor-not-allowed disabled:opacity-40"
                        title="Delete this lesson"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete this lesson
                      </button>
                    )}
                    </div>
                  </div>

                  {renderDayTabs()}
                </div>

                {!lesson && (
                  <div className="mt-5 rounded-2xl border border-dashed border-[#d8e1d8] bg-[#fafcf9] p-8 text-center">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eaf3ea] text-[#0d6b3b]">
                      <Plus className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-[#26342b]">No lesson added for {WEEKDAYS[activeDay]}</h3>
                    <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#657168]">
                      Add a lesson for this day to enter its curriculum details and activities.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSelectDay(activeDay)}
                      disabled={locked}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0d6b3b] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#09552e] disabled:opacity-50"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Add {WEEKDAYS[activeDay]} lesson
                    </button>
                  </div>
                )}

                {lesson && (
                  <div className="mt-5 space-y-5">
                    {renderHeaderTable()}
                    <section>
                      <div className="mb-3">
                        <h3 className="font-bitter text-base font-bold text-[#26342b]">Learning activities</h3>
                        <p className="mt-1 text-xs text-[#657168]">Describe what learners will do in each lesson phase.</p>
                      </div>
                      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                        {PHASES.map((p) => (
                          <article key={p.key} className="flex min-h-[300px] flex-col overflow-hidden rounded-2xl border border-[#e5e9e3] bg-white shadow-sm">
                            <div className="flex items-center justify-between border-b border-[#e8ece6] bg-[#fbfcfa] px-4 py-3">
                              <div>
                                <span className="block text-sm font-bold text-[#26342b]">{p.label}</span>
                                <span className="mt-0.5 block text-[10px] font-semibold text-[#829087]">Lesson phase</span>
                              </div>
                              <span className="rounded-full bg-[#eaf3ea] px-2.5 py-1 text-[10px] font-bold text-[#0d6b3b]">{p.duration}</span>
                            </div>
                            <div className="flex-1 p-4" onClick={handlePhaseClick}>
                              <div
                                ref={(el) => (phaseRefs.current[`${activeDay}-${p.key}`] = el)}
                                contentEditable={!locked}
                                spellCheck={false}
                                data-placeholder="Write the activity for this phase…"
                                className="min-h-[150px] rounded-xl border border-transparent px-2 py-2 text-sm leading-6 text-[#26342b] outline-none transition focus:border-[#dce4dc] focus:bg-[#fbfcfa] focus:ring-2 focus:ring-[#0d6b3b]/10 empty:before:text-[#a0aaa2] empty:before:content-[attr(data-placeholder)]"
                                dangerouslySetInnerHTML={{ __html: lesson[p.key] || '' }}
                                onInput={handlePhaseInput(p.key)}
                              />
                            </div>
                            <div className="border-t border-[#e8ece6] bg-[#fbfcfa] px-4 py-3">
                              <label className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#657168]">
                                Resources
                              </label>
                              <input
                                className="w-full rounded-lg border border-[#e1e7e0] bg-white px-3 py-2 text-xs text-[#26342b] outline-none transition placeholder:text-[#a0aaa2] focus:border-[#0d6b3b]/50 focus:ring-2 focus:ring-[#0d6b3b]/10 disabled:bg-transparent"
                                placeholder="Add books, materials or links"
                                value={lesson[p.resourcesKey] || ''}
                                onChange={(e) => {
                                  setPlanField(`lessons.${activeDay}.${p.resourcesKey}`, e.target.value);
                                  scheduleSave();
                                }}
                                disabled={locked}
                              />
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  </div>
                )}
              </>
            )}

            {activeTab === 'design' && (
              <div className="flex h-[600px] flex-col overflow-hidden rounded-2xl border border-[#e5e9e3]">
                {renderDesignBoard()}
              </div>
            )}

            {activeTab === 'preview' && renderPreview()}
            {activeTab === 'sample' && renderSample()}
          </div>
        </section>

        <footer className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#e5e9e3] bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-xs text-[#657168]">
            <span className={`rounded-full px-3 py-1 font-bold ${
              plan.status === 'DRAFT' ? 'bg-[#dcf1e4] text-[#0d6b3b]' :
              plan.status === 'SUBMITTED' ? 'bg-[#e0e8fa] text-[#2f55b5]' :
              plan.status === 'APPROVED' ? 'bg-[#dcf1e4] text-[#0d6b3b]' : 'bg-[#f8dad3] text-[#b3321f]'
            }`}>
              {STATUS_LABELS[plan.status] || plan.status}
            </span>
            {plan.reviewedAt && (
              <span>Reviewed {new Date(plan.reviewedAt).toLocaleDateString()}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {plan.status === 'SUBMITTED' && (
              <button
                type="button"
                onClick={handleWithdraw}
                disabled={!planId || withdrawing || locked}
                className="rounded-xl border border-[#f0d7d2] bg-white px-4 py-2.5 text-xs font-bold text-[#a84032] transition hover:bg-[#fff1ee] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-60"
              >
                {withdrawing ? 'Withdrawing…' : 'Withdraw submission'}
              </button>
            )}
            {(plan.status === 'DRAFT' || plan.status === 'RETURNED') && (
              <button
                type="button"
                onClick={plan.status === 'RETURNED' ? handleResubmit : handleSubmit}
                disabled={!planId || submitting || locked}
                className="rounded-xl border border-transparent bg-[#0d6b3b] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#0a522e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-60"
              >
                {submitting ? (plan.status === 'RETURNED' ? 'Resubmitting…' : 'Submitting…') : plan.status === 'RETURNED' ? 'Resubmit to admin' : 'Submit to admin'}
              </button>
            )}
          </div>
        </footer>
      </div>
      {renderPrintDocument()}
    </div>
  );
};

export default LessonNotesEditor;
