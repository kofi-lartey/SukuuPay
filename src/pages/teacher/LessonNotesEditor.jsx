import Papa from 'papaparse';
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
  X,
  Copy,
  ChevronUp,
  ChevronDown,
  AlertCircle,
  CheckCircle,
  Info,
  ArrowLeft,
} from 'lucide-react';
import {
  fetchMyLessonPlan,
  fetchMyLessonPlans,
  saveLessonPlan,
  submitLessonPlan,
  withdrawLessonPlan,
} from '../../services/lessonPlan/lessonPlans';
import { fetchMyClasses } from '../../services/teacher/classes';
import useToast from '../../hooks/useToast';
import { useAuth } from '../../context/AuthContext';
import { TEACHER_ROUTES } from '../../utils/constants';
import { items as LIBRARY_ITEMS, search as librarySearch, render as libraryRender, unique as libraryUnique } from '../../lib/lesson-library';
import '../../lib/lesson-library.css';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const OBJECT_ID = /^[0-9a-fA-F]{24}$/;
const PHASES = [
  { key: 'phase1Html', label: 'Starter', duration: '10 mins', resourcesKey: 'phase1Resources' },
  { key: 'phase2Html', label: 'Main', duration: '40 mins', resourcesKey: 'phase2Resources' },
  { key: 'phase3Html', label: 'Reflection', duration: '10 mins', resourcesKey: 'phase3Resources' },
];
const PHASE_ICONS = [BookOpen, PenTool, CheckCircle];

// Split a total duration string (e.g. "60", "60 mins", "1 hour") into phase durations
// maintaining a 1:4:1 ratio (Starter:Main:Reflection).
const splitDuration = (total) => {
  const num = parseInt(String(total || '').replace(/[^0-9]/g, ''), 10);
  if (!Number.isFinite(num) || num <= 0) return { phase1: '10 mins', phase2: '40 mins', phase3: '10 mins' };
  const parts = 6; // 1 + 4 + 1
  const unit = Math.round(num / parts);
  const starter = unit;
  const main = unit * 4;
  const reflection = num - starter - main;
  const fmt = (n) => `${Math.max(1, n)} mins`;
  return { phase1: fmt(starter), phase2: fmt(main), phase3: fmt(reflection) };
};

// Public-domain animal imagery (Wikimedia Commons) plus self-contained SVG
// math/science assets so the library works without external dependencies.
const svgDataUrl = (svg) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

const ASSET_CATEGORIES = [
  { key: 'animals', label: 'Animals' },
  { key: 'math', label: 'Mathematics' },
  { key: 'science', label: 'Science' },
];

const ASSETS = {
  animals: [
    { id: 'animal-elephant', label: 'Elephant', src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/77/African_Bush_Elephant.jpg/320px-African_Bush_Elephant.jpg' },
    { id: 'animal-lion', label: 'Lion', src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7e/Panthera_leo_1.jpg/320px-Panthera_leo_1.jpg' },
    { id: 'animal-giraffe', label: 'Giraffe', src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f3/Giraffa_camelopardalis_%28Masai%29_%2818630598221%29.jpg/320px-Giraffa_camelopardalis_%28Masai%29_%2818630598221%29.jpg' },
    { id: 'animal-panda', label: 'Panda', src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/14/Panda_cub%2C_Chengdu_Research_Base_of_Giant_Panda_Breeding.jpg/320px-Panda_cub%2C_Chengdu_Research_Base_of_Giant_Panda_Breeding.jpg' },
    { id: 'animal-dolphin', label: 'Dolphin', src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/69/Tursiops_truncatus_002.jpg/320px-Tursiops_truncatus_002.jpg' },
    { id: 'animal-eagle', label: 'Eagle', src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Bald_Eagle_%2816241836953%29.jpg/320px-Bald_Eagle_%2816241836953%29.jpg' },
  ],
  math: [
    { id: 'math-pi', type: 'text', label: 'π ≈ 3.14159' },
    { id: 'math-quadratic', type: 'text', label: 'x = (-b ± √(b² - 4ac)) / 2a' },
    { id: 'math-pythagoras', type: 'text', label: 'a² + b² = c²' },
    { id: 'math-integral', type: 'text', label: '∫ₐᵇ f(x) dx' },
    { id: 'math-area', type: 'text', label: 'A = πr²' },
    { id: 'math-fraction', type: 'text', label: 'a/b + c/d' },
  ],
  science: [
    { id: 'sci-atom', type: 'text', label: 'Atom model: nucleus + electrons' },
    { id: 'sci-dna', type: 'text', label: 'DNA double helix' },
    { id: 'sci-water', type: 'text', label: 'H₂O (water molecule)' },
    { id: 'sci-cell', type: 'text', label: 'Plant cell' },
    { id: 'sci-solar', type: 'text', label: 'Solar system' },
  ],
};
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
  'phase1ResourcesHtml',
  'phase2ResourcesHtml',
  'phase3ResourcesHtml',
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
  phase1ResourcesHtml: '',
  phase2ResourcesHtml: '',
  phase3ResourcesHtml: '',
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
  let sourceLessons;
  let weekNumber = currentPlan.weekNumber;
  let classSize = currentPlan.classSize;
  let weekEndingDate = currentPlan.weekEndingDate;

  if (Array.isArray(value)) {
    sourceLessons = value;
  } else if (value && typeof value === 'object') {
    if (Array.isArray(value.lessons)) sourceLessons = value.lessons;
    else if (value.day) sourceLessons = [value];
    else throw new Error('The JSON file must contain a lesson plan object.');

    const importedWeek = Number(value.weekNumber ?? value.week ?? value.weekNo);
    if (Number.isInteger(importedWeek) && importedWeek >= 1 && importedWeek <= 14) weekNumber = importedWeek;

    const importedClassSize = Number(value.classSize ?? value.class_size);
    if (Number.isFinite(importedClassSize) && importedClassSize > 0) classSize = Math.trunc(importedClassSize);

    if (value.weekEndingDate) weekEndingDate = value.weekEndingDate;
  } else {
    throw new Error('The JSON file must contain a lesson plan object.');
  }

  if (!Array.isArray(sourceLessons) || sourceLessons.length === 0 || sourceLessons.length > WEEKDAYS.length) {
    throw new Error('The JSON file must include between one and five lessons.');
  }
  const lessons = WEEKDAYS.map((day) => emptyLesson(day));
  const seenDays = new Set();
  sourceLessons.forEach((source) => {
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
    if (lesson.phase1ResourcesHtml && !lesson.phase1Resources) lesson.phase1Resources = stripHtml(lesson.phase1ResourcesHtml);
    if (lesson.phase2ResourcesHtml && !lesson.phase2Resources) lesson.phase2Resources = stripHtml(lesson.phase2ResourcesHtml);
    if (lesson.phase3ResourcesHtml && !lesson.phase3Resources) lesson.phase3Resources = stripHtml(lesson.phase3ResourcesHtml);
    lessons[WEEKDAYS.indexOf(source.day)] = lesson;
  });

  return {
    ...currentPlan,
    weekNumber,
    classSize,
    weekEndingDate,
    lessons,
  };
};

const PHASE_TEXT_KEYS = ['phase1', 'phase2', 'phase3'];

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const toRichTextHtml = (value) => {
  const text = String(value ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim();
  if (!text) return '';
  if (/<[a-z][^>]*>/i.test(text)) return sanitizeImportedHtml(text);
  return text
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`)
    .join('');
};

const normalizeCsvHeader = (header) =>
  String(header ?? '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');

const CSV_FIELD_ALIASES = {
  day: ['day', 'weekday', 'day of week', 'dayofweek'],
  week: ['week', 'week number', 'week no', 'week number of term', 'weekno'],
  classSize: ['class size', 'classesize', 'learners', 'number of learners', 'student count'],
  weekEndingDate: ['week ending date', 'weekending date', 'week ending', 'week end date', 'weekend date'],
  duration: ['duration', 'lesson duration', 'time'],
  strand: ['strand'],
  subStrand: ['sub strand', 'substrand'],
  contentStandard: ['content standard', 'contentstandard', 'content'],
  indicator: ['indicator'],
  lessonNo: ['lesson number', 'lesson no', 'lessonno', 'lesson', 'lesson (1 of 2)', 'lesson number of 2'],
  performanceIndicator: ['performance indicator', 'performanceindicator', 'performance'],
  coreCompetencies: ['core competencies', 'corecompetencies', 'core competency'],
  references: ['references', 'reference'],
  keywords: ['keywords', 'keyword'],
  phase1: ['phase 1', 'phase1', 'phase one', 'starter', 'phase 1 activities', 'activities phase 1'],
  phase2: ['phase 2', 'phase2', 'phase two', 'main', 'new learning', 'phase 2 activities', 'activities phase 2'],
  phase3: ['phase 3', 'phase3', 'phase three', 'reflection', 'phase 3 activities', 'activities phase 3'],
  phase1Resources: ['phase 1 resources', 'phase1resources', 'starter resources', 'phase 1 resource'],
  phase2Resources: ['phase 2 resources', 'phase2resources', 'main resources', 'phase 2 resource'],
  phase3Resources: ['phase 3 resources', 'phase3resources', 'reflection resources', 'phase 3 resource'],
  resources: ['resources', 'resource', 'materials', 'learning resources'],
};

const CSV_HEADER_MAP = new Map(
  Object.entries(CSV_FIELD_ALIASES).flatMap(([field, aliases]) =>
    aliases.map((alias) => [normalizeCsvHeader(alias), field])
  )
);

const resolveCsvField = (header) => CSV_HEADER_MAP.get(normalizeCsvHeader(header));

const rowsToLessonPlan = (text, currentPlan) => {
  const parsed = Papa.parse(text.replace(/^\uFEFF/, ''), {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: false,
  });

  if (parsed.errors.some((error) => error.type === 'Quotes' || error.type === 'Delimiter')) {
    throw new Error('The CSV file is not formatted correctly.');
  }

  const rows = (parsed.data || []).filter((row) =>
    Object.values(row).some((value) => String(value ?? '').trim() !== '')
  );

  if (rows.length === 0) throw new Error('The CSV file does not contain any lesson rows.');
  if (rows.length > WEEKDAYS.length) throw new Error('The CSV file can contain at most five lessons (Monday-Friday).');

  const lessons = WEEKDAYS.map((day) => emptyLesson(day));
  const seenDays = new Set();
  let weekNumber = currentPlan.weekNumber;
  let classSize = currentPlan.classSize;
  let weekEndingDate = currentPlan.weekEndingDate;

  rows.forEach((row, index) => {
    const lesson = emptyLesson('');
    let day = '';
    let resources = '';
    const phaseValues = {};

    Object.entries(row).forEach(([header, value]) => {
      if (value === undefined || value === null) return;
      const field = resolveCsvField(header);
      if (!field) return;
      const textValue = String(value).trim();
      if (!textValue && field !== 'weekEndingDate') return;

      if (field === 'day') day = textValue;
      else if (field === 'week') {
        const week = Number(textValue);
        if (Number.isInteger(week) && week >= 1 && week <= 14) weekNumber = week;
      } else if (field === 'classSize') {
        const size = Number(textValue);
        if (Number.isFinite(size) && size > 0) classSize = Math.trunc(size);
      } else if (field === 'weekEndingDate') weekEndingDate = textValue;
      else if (field === 'resources') resources = textValue;
      else if (PHASE_TEXT_KEYS.includes(field)) phaseValues[field] = textValue;
      else if (field.endsWith('Html')) lesson[field] = sanitizeImportedHtml(textValue);
      else lesson[field] = textValue;
    });

    if (!day) {
      day = rows.length === 1
        ? currentPlan.lessons?.find(Boolean)?.day || WEEKDAYS[index] || 'Monday'
        : WEEKDAYS[index];
    }
    if (!WEEKDAYS.includes(day)) {
      throw new Error(`Row ${index + 2} has an invalid day "${day}". Use Monday, Tuesday, Wednesday, Thursday or Friday.`);
    }
    if (seenDays.has(day)) throw new Error(`The CSV file contains more than one lesson for ${day}.`);
    seenDays.add(day);

    Object.entries(phaseValues).forEach(([phase, value]) => {
      lesson[`${phase}Html`] = toRichTextHtml(value);
    });

    if (resources) {
      PHASES.forEach((phase) => {
        if (!lesson[phase.resourcesKey]) lesson[phase.resourcesKey] = resources;
      });
    }

    lessons[WEEKDAYS.indexOf(day)] = lesson;
  });

  return { ...currentPlan, weekNumber, classSize, weekEndingDate, lessons };
};

const parseLessonNoteFile = (text, fileName, currentPlan) => {
  const cleanText = text.replace(/^\uFEFF/, '');
  const trimmed = cleanText.trim();
  const lowerName = fileName.toLowerCase();
  const isJson = lowerName.endsWith('.json') ||
    (!lowerName.endsWith('.csv') && (trimmed.startsWith('{') || trimmed.startsWith('[')));

  if (isJson) {
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('The JSON file is not valid JSON.');
    }
    return normalizeImportedPlan(parsed, currentPlan);
  }

  return rowsToLessonPlan(cleanText, currentPlan);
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

const parseBoardItems = (boardJson) => {
  if (!boardJson) return [];
  try {
    const parsed = typeof boardJson === 'string' ? JSON.parse(boardJson) : boardJson;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const stripBoardContent = (html, boardItems) => {
  if (!html || !boardItems.length) return html;
  const ids = new Set(boardItems.map((item) => item.id));
  const parsed = new DOMParser().parseFromString(String(html), 'text/html');
  parsed.body.querySelectorAll('[data-cid]').forEach((node) => {
    const cid = node.getAttribute('data-cid') || '';
    if (cid.startsWith('board_') || ids.has(cid)) node.remove();
  });
  return parsed.body.innerHTML;
};

const stripEditorChrome = (html) => {
  if (!html) return html;
  const parsed = new DOMParser().parseFromString(String(html), 'text/html');
  parsed.body.querySelectorAll('.ll-drag-handle, .ll-resize-handle').forEach((el) => el.remove());
  parsed.body.querySelectorAll('.ln-selected').forEach((el) => el.classList.remove('ln-selected'));
  return parsed.body.innerHTML;
};

const getTransformOffset = (el) => {
  const match = String(el.style.transform || '').match(/translate\(([-0-9.]+)px,\s*([-0-9.]+)px\)/);
  return match ? { x: Number(match[1]), y: Number(match[2]) } : { x: 0, y: 0 };
};

const renderResourceValue = (value) => {
  if (!value) return '—';
  const text = String(value);
  return /<[^>]+>/i.test(text)
    ? <div dangerouslySetInnerHTML={{ __html: sanitizeImportedHtml(stripEditorChrome(text)) }} />
    : <span>{text}</span>;
};

const LessonNoteSheet = ({
  lesson,
  plan,
  className,
  subjectId,
  subjectName,
  boardItems = [],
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
          {PHASES.map((phase, index) => {
            const phaseBoardItems = boardItems.filter((item) => item.phase === phase.key);
            const phaseHtml = stripEditorChrome(stripBoardContent(lesson[phase.key], phaseBoardItems));
            return (
              <tr className="lesson-note-activity-row" key={phase.key}>
                <td className="lesson-note-phase">
                  PHASE {index + 1}: <strong>{index === 1 ? 'MAIN' : phase.label.toUpperCase()}</strong>
                </td>
                <td colSpan={4} className="lesson-note-activity">
                  {stripHtml(phaseHtml) ? (
                    <div dangerouslySetInnerHTML={{ __html: phaseHtml }} />
                  ) : '—'}
                  {phaseBoardItems.length > 0 && (
                    <div className="mt-2 aspect-[3/2] w-full overflow-hidden rounded-lg border border-[#e5e9e3] bg-[#fbfcfa]">
                      <div className="relative h-full w-full">
                        {phaseBoardItems.map((item) => {
                          const color = BOARD_COLORS.find((c) => c.key === item.color) || BOARD_COLORS[0];
                          const left = Math.max(0, Math.min(100, ((item.x || 0) / 600) * 100));
                          const top = Math.max(0, Math.min(100, ((item.y || 0) / 400) * 100));
                          const width = Math.max(10, Math.min(100 - left, ((item.w || 100) / 600) * 100));
                          const height = Math.max(10, Math.min(100 - top, ((item.h || 80) / 400) * 100));
                          const position = {
                            left: `${left}%`,
                            top: `${top}%`,
                            width: `${width}%`,
                            height: `${height}%`,
                            position: 'absolute',
                          };
                          if (item.type === 'image' && item.src) {
                            return (
                              <img
                                key={item.id}
                                src={item.src}
                                alt={item.label || 'Board image'}
                                className="absolute object-contain"
                                style={position}
                              />
                            );
                          }
                          if (item.type === 'box' || item.type === 'oval') {
                            return (
                              <div
                                key={item.id}
                                className="absolute flex items-center justify-center overflow-hidden border-2 px-1 text-center text-xs"
                                style={{
                                  ...position,
                                  borderColor: color.stroke,
                                  backgroundColor: color.fill,
                                  color: '#1c2420',
                                  borderRadius: item.type === 'oval' ? '9999px' : '4px',
                                }}
                              >
                                {item.label || (item.type === 'box' ? 'Box' : 'Oval')}
                              </div>
                            );
                          }
                          if (item.type === 'arrow') {
                            return (
                              <div
                                key={item.id}
                                className="absolute flex items-center justify-center text-lg"
                                style={{ ...position, color: color.stroke }}
                              >
                                →
                              </div>
                            );
                          }
                          return (
                            <div
                              key={item.id}
                              className="absolute flex items-center justify-center overflow-hidden rounded px-1 text-center text-xs"
                              style={{
                                ...position,
                                backgroundColor: color.fill,
                                border: `2px solid ${color.stroke}`,
                              }}
                            >
                              {item.label || 'Text'}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </td>
                <td>{renderResourceValue(lesson[`${phase.key.replace('Html', 'Resources')}Html`] || lesson[phase.resourcesKey])}</td>
              </tr>
            );
          })}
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

const PrintBrand = () => {
  const now = new Date();
  const dateTime = `${now.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: '2-digit' })}, ${now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
  return (
    <div className="lesson-note-print-brand flex items-center justify-between gap-3 border-t-2 border-[#0d6b3b] pt-2">
      <img src="/sukuupay-logo.png" alt="SukuuPay" className="h-9 w-auto" />
      <div className="text-right">
        <p className="text-xs font-extrabold text-[#0d6b3b]">SukuuPay — Collect Every School Fee, Every Term</p>
        <p className="text-[11px] text-[#5b655e]">{dateTime}</p>
      </div>
    </div>
  );
};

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
  const [planId, setPlanId] = useState(() => location.state?.planId || null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('notes'); // notes | design | preview
  const [activeDay, setActiveDay] = useState(0);
  const [boardColor, setBoardColor] = useState('c0');
  const [boardItems, setBoardItems] = useState([]);
  const boardItemsRef = useRef(boardItems);
  useEffect(() => { boardItemsRef.current = boardItems; }, [boardItems]);
  const [boardSelectedId, setBoardSelectedId] = useState(null);
  const [boardTarget, setBoardTarget] = useState('phase1Html');
  const [assetLibraryOpen, setAssetLibraryOpen] = useState(false);
  const [assetCategory, setAssetCategory] = useState('animals');
  const [contentLibraryOpen, setContentLibraryOpen] = useState(false);
  const [contentQuery, setContentQuery] = useState('');
  const [contentCategory, setContentCategory] = useState('');
  const [contentSubject, setContentSubject] = useState('');
  const [contentTargetPhase, setContentTargetPhase] = useState('phase1Html');
  const [contentTargetColumn, setContentTargetColumn] = useState('activities');
  const [resourcesNonce, setResourcesNonce] = useState(0);
  const [equationEditorOpen, setEquationEditorOpen] = useState(false);
  const [equationSource, setEquationSource] = useState('');
  const [equationTarget, setEquationTarget] = useState(null); // { phaseKey, cid }
  const [submitting, setSubmitting] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importRevealKey, setImportRevealKey] = useState(0);

  const lessonIndexRef = useRef(activeDay);
  const prevDayRef = useRef(activeDay);
  const phaseRefs = useRef({});
  const resourceRefs = useRef({});
  const lastPhaseRangeRef = useRef(null);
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
    setPlan((current) => {
      const next = { ...current, lessons: [...current.lessons] };
      for (let i = 0; i < next.lessons.length; i++) {
        if (!next.lessons[i]) continue;
        for (const { key } of PHASES) {
          const ref = phaseRefs.current[`${i}-${key}`];
          if (ref) {
            ref.querySelectorAll('.ln-selected').forEach((el) => el.classList.remove('ln-selected'));
            next.lessons[i][key] = ref.innerHTML || '';
          }
        }
      }
      return next;
    });
  };

  const scheduleSave = useCallback((planOverride = null) => {
    if (locked) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      if (!planOverride) syncContentFromDom();
      const planToSave = planOverride || planRef.current;
      const serial = ++lastSavedSerial.current;
      const id = planId;
      try {
        // Do not send status: the server owns transitions and would reject an
        // approved/submitted plan (LESSON_PLAN_LOCKED). A locked plan is never
        // saved here, so the payload always targets an editable draft.
        const payload = {
          className: planToSave.className,
          subjectId: planToSave.subjectId,
          termId: planToSave.termId,
          weekNumber: planToSave.weekNumber,
          classSize: planToSave.classSize,
          lessons: planToSave.lessons.filter(Boolean),
        };
        const saved = await saveLessonPlan(id, payload);
        if (saved?.data?._id && !locked) {
          setPlanId(saved.data._id);
          sessionStorage.setItem(draftKey, saved.data._id);
          setPlan((current) => ({ ...current, _id: saved.data._id }));
        }
        if (serial === lastSavedSerial.current) {
          toast.success('Saved');
        }
      } catch (error) {
        // A locked/approved plan must not silently present as a saved draft.
        if (error?.response?.status === 403) {
          toast.error('This lesson note is approved and read-only.');
        } else {
          console.error('Autosave failed', error);
        }
      }
    }, 500);
  }, [planId, locked, plan, className, subjectId, draftKey, toast]);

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
      const imported = parseLessonNoteFile(await file.text(), file.name, plan);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      lastSavedSerial.current += 1;
      setPlan(imported);
      setActiveDay(WEEKDAYS.findIndex((_, index) => Boolean(imported.lessons[index])));
      setImportRevealKey((key) => key + 1);
      setResourcesNonce((n) => n + 1);
      scheduleSave(imported);
      toast.success('Lesson notes imported and saved.');
    } catch (error) {
      toast.error(error.message || 'The lesson notes could not be imported.');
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

  // Resolve the plan this editor should open. The list passes the exact plan id
  // (including approved ones); only fall back to the session draft when there is
  // no id in navigation state, and never let a stale draft override a known plan.
  useEffect(() => {
    setLoading(true);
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

      const applyPlan = (payload) => {
        if (!active) return;
        // Services resolve through the apiClient interceptor, which returns the
        // whole envelope, so the plan lives at payload.data.data; fall back to
        // payload.data / payload for callers that already unwrapped.
        const body = payload?.data?.data ?? payload?.data ?? payload;
        const fullPlan = body?.plan ?? body;
        if (!Array.isArray(body?.lessons)) return;
        const lessons = [...WEEKDAYS.map((day) => emptyLesson(day))];
        body.lessons.forEach((item) => {
          const idx = WEEKDAYS.indexOf(item.day);
          if (idx >= 0) lessons[idx] = item;
        });
        setPlanId(fullPlan?._id || null);
        setPlan({
          ...fullPlan,
          className,
          subjectId,
          termId: fullPlan.termId || location.state?.termId || '',
          weekNumber: fullPlan.weekNumber ?? location.state?.weekNumber ?? '',
          weekEndingDate: location.state?.weekEndingDate || fullPlan.weekEndingDate || null,
          classSize: fullPlan.classSize || classSize,
          lessons,
        });
        setResourcesNonce((n) => n + 1);
        setLoading(false);
      };

      const clearDraft = () => {
        sessionStorage.removeItem(draftKey);
      };

      const loadById = async (id) => {
        setPlanId(id);
        try {
          const response = await fetchMyLessonPlan(id);
          const payload = response?.data ?? response;
          if (active) applyPlan(payload);
          return true;
        } catch (error) {
          // Fall through to the list-based lookup below so a stale id does not
          // leave the teacher with a blank editor.
          console.error('Lesson plan could not be loaded by id.', error);
          return false;
        }
      };

      // 1. The id the list handed us (Draft, Returned or Approved).
      const fromState = location.state?.planId;
      if (fromState && OBJECT_ID.test(fromState) && (await loadById(fromState))) {
        return;
      }

      // 2. Resolve by class/subject/term/week from the teacher's list. This is
      //    what makes an approved plan reachable without any stored state.
      try {
        const listRes = await fetchMyLessonPlans({
          termId: location.state?.termId || undefined,
          weekNumber: location.state?.weekNumber ?? undefined,
        });
        const list = Array.isArray(listRes?.data?.plans)
          ? listRes.data.plans
          : Array.isArray(listRes?.data)
            ? listRes.data
            : Array.isArray(listRes?.plans)
              ? listRes.plans
              : Array.isArray(listRes)
                ? listRes
                : [];
        const match = list.find(
          (p) =>
            p.classId?.className === className &&
            (p.subjectId?._id || p.subjectId) === subjectId &&
            String(p.weekNumber) === String(location.state?.weekNumber ?? '')
        );
        if (match && active) {
          await loadById(match._id);
          if (active) return;
        }
      } catch (error) {
        console.error('Lesson plans could not be listed.', error);
      }

      // 3. Last resort: a session draft, but only when it still matches this
      //    class/subject/week so it cannot hijack an approved plan.
      const stored = sessionStorage.getItem(draftKey);
      if (stored && OBJECT_ID.test(stored)) {
        try {
          const response = await fetchMyLessonPlan(stored);
          const payload = response?.data ?? response;
          const fullPlan = payload?.plan ?? payload;
          const sameLesson =
            fullPlan &&
            fullPlan.classId?.className === className &&
            (fullPlan.subjectId?._id || fullPlan.subjectId) === subjectId &&
            String(fullPlan.weekNumber) === String(location.state?.weekNumber ?? '');
          if (active && sameLesson) {
            applyPlan(payload);
            return;
          }
          clearDraft();
        } catch {
          clearDraft();
        }
      }

      if (active) {
        setPlan((current) => ({
          ...current,
          classSize: current.classSize || classSize,
        }));
        setResourcesNonce((n) => n + 1);
        setLoading(false);
      }
    };

    loadEditor();
    return () => {
      active = false;
    };
  }, [draftKey, className, subjectId, location.state?.planId]);

  const hydrateActiveDay = () => {
    for (const { key } of PHASES) {
      const ref = phaseRefs.current[`${activeDay}-${key}`];
      if (ref && plan.lessons[activeDay]) {
        ref.innerHTML = plan.lessons[activeDay][key] || '';
      }
    }
  };

  useEffect(() => {
    if (importRevealKey === 0) return;
    hydrateActiveDay();
  }, [importRevealKey]);

  useEffect(() => {
    for (const p of PHASES) {
      const ref = resourceRefs.current[`${activeDay}-resources-${p.resourcesKey}`];
      if (!ref) continue;
      const html = plan.lessons[activeDay]?.[`${p.resourcesKey}Html`];
      const plain = plan.lessons[activeDay]?.[p.resourcesKey] || '';
      ref.innerHTML = html || escapeHtml(plain);
    }
  }, [activeDay, resourcesNonce]);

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

  // Hydrate editors once on mount when plan data is available.
  const planRef = useRef(plan);
  useEffect(() => { planRef.current = plan; }, [plan]);
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (hydratedRef.current) return;
    if (!plan || !plan.lessons || !plan.lessons.length) return;
    const hasContent = plan.lessons.some((l) => l && (l.phase1Html || l.phase2Html || l.phase3Html));
    if (!hasContent) return;
    hydrateActiveDay();
    hydratedRef.current = true;
  }, [plan, activeDay]);

  // Hydrate editors when switching to the notes tab (they mount fresh on the design tab).
  useEffect(() => {
    if (activeTab !== 'notes') return;
    hydrateActiveDay();
  }, [activeTab]);

  const handleInput = (path) => (event) => {
    setPlanField(path, event.target.value);
    scheduleSave();
  };

  const handlePhaseInput = (key) => () => {
    const ref = phaseRefs.current[`${activeDay}-${key}`];
    if (ref) {
      setPlanField(`lessons.${activeDay}.${key}`, ref.innerHTML);
    }
    scheduleSave();
  };

  const recordPhaseSelection = (key, ref) => {
    if (!ref) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (ref.contains(range.startContainer) || ref.contains(range.endContainer)) {
      lastPhaseRangeRef.current = { key, range: range.cloneRange() };
    }
  };

  const restorePhaseRange = (key, ref) => {
    const saved = lastPhaseRangeRef.current;
    if (!saved || saved.key !== key || !ref) return null;
    if (!(ref.contains(saved.range.startContainer) || ref.contains(saved.range.endContainer))) return null;
    const sel = window.getSelection();
    if (!sel) return null;
    sel.removeAllRanges();
    sel.addRange(saved.range);
    return saved.range;
  };

  const insertHtmlAtRange = (ref, range, html) => {
    if (!ref || !range) return false;
    if (!(ref.contains(range.startContainer) || ref.contains(range.endContainer))) return false;
    ref.focus();
    const sel = window.getSelection();
    if (!sel) return false;
    sel.removeAllRanges();
    sel.addRange(range);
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
    return true;
  };

  const insertContentIntoCell = (phaseKey, column, html) => {
    const isResources = column === 'resources';
    const resourceKey = isResources ? phaseKey.replace(/Html$/, 'Resources') : phaseKey;
    const key = `${activeDay}-${isResources ? `resources-${resourceKey}` : phaseKey}`;
    const ref = isResources ? resourceRefs.current[key] : phaseRefs.current[key];
    if (!ref) {
      toast.warning('Click inside the phase cell first, then choose the content again.');
      return false;
    }
    const restored = restorePhaseRange(key, ref);
    let ok;
    if (restored) {
      ok = insertHtmlAtRange(ref, restored, html);
    } else {
      const range = document.createRange();
      range.selectNodeContents(ref);
      range.collapse(false);
      ok = insertHtmlAtRange(ref, range, html);
    }
    if (ok) {
      const value = ref.innerHTML || '';
      if (isResources) {
        setPlanField(`lessons.${activeDay}.${resourceKey}Html`, value);
        setPlanField(`lessons.${activeDay}.${resourceKey}`, stripHtml(value));
      } else {
        setPlanField(`lessons.${activeDay}.${phaseKey}`, value);
      }
      scheduleSave();
    }
    return ok;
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
        const imgHtml = `<img src="${reader.result}" data-cid="img_${Date.now()}" style="max-width:100%;height:auto;display:inline-block;" />`;
        insertContentIntoCell(phaseKey, 'activities', imgHtml);
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleInsertShape = (type, phaseKey) => {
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
    insertContentIntoCell(phaseKey, 'activities', html);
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
      const currentHtml = ref.innerHTML || '';
      const nextHtml = currentHtml + imgHtml;
      ref.innerHTML = nextHtml;
      setPlanField(`lessons.${activeDay}.${phaseKey}`, nextHtml);
    } else {
      setPlanField(`lessons.${activeDay}.${phaseKey}`, (plan.lessons[activeDay]?.[phaseKey] || '') + imgHtml);
    }
    setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(boardItems));
  };

  const handleAddSelectedToPhase = () => {
    if (!boardSelectedId) {
      toast.warning('Select a board element to add to a phase.');
      return;
    }
    const item = boardItems.find((i) => i.id === boardSelectedId);
    if (!item) return;
    const phaseKey = item.phase || boardTarget;
    const ref = phaseRefs.current[`${activeDay}-${phaseKey}`];
    let html;
    if (item.type === 'image' && item.src) {
      html = `<img src="${item.src}" data-cid="${item.id}" style="max-width:100%;height:auto;display:inline-block;margin:4px 0;vertical-align:middle" />`;
    } else if (item.type === 'text') {
      html = `<span data-cid="${item.id}" style="display:inline;padding:2px 6px;border-radius:4px;background:${BOARD_COLORS.find((c) => c.key === item.color)?.fill || '#fde9dc'};border:2px solid ${BOARD_COLORS.find((c) => c.key === item.color)?.stroke || '#c9623a'};font-size:14px;margin:4px 0">${item.label || 'Text'}</span>`;
    } else if (item.type === 'box' || item.type === 'oval') {
      const { fill, stroke } = BOARD_COLORS.find((c) => c.key === item.color) || BOARD_COLORS[0];
      const shape = item.type === 'box' ? 'rect' : 'ellipse';
      const cx = 200, cy = 100;
      const shapeAttr = item.type === 'box'
        ? `<rect x="${cx - item.w / 2}" y="${cy - item.h / 2}" width="${item.w}" height="${item.h}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="3" />`
        : `<ellipse cx="${cx}" cy="${cy}" rx="${item.w / 2}" ry="${item.h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="3" />`;
      const text = item.label ? `<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="13" fill="#1c2420">${escapeXml(item.label)}</text>` : '';
      html = `<img src="data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200">${shapeAttr}${text}</svg>`)}" data-cid="${item.id}" style="max-width:100%;height:auto;display:inline-block;margin:4px 0;vertical-align:middle" />`;
    } else if (item.type === 'arrow') {
      html = `<img src="data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="140" height="40"><line x1="5" y1="20" x2="130" y2="20" stroke="#1c2420" stroke-width="3" marker-end="url(#h)"/><defs><marker id="h" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto"><polygon fill="#1c2420" points="0 0,10 3.5,0 7"/></marker></defs></svg>')}" data-cid="${item.id}" style="max-width:100%;height:auto;display:inline-block;margin:4px 0;vertical-align:middle" />`;
    } else {
      return;
    }
    if (ref) {
      const currentHtml = ref.innerHTML || '';
      ref.innerHTML = currentHtml + html;
      setPlanField(`lessons.${activeDay}.${phaseKey}`, ref.innerHTML);
    } else {
      setPlanField(`lessons.${activeDay}.${phaseKey}`, (plan.lessons[activeDay]?.[phaseKey] || '') + html);
    }
    setBoardSelectedId(null);
    scheduleSave();
    toast.success(`Added to ${PHASES.find((p) => p.key === phaseKey)?.label || phaseKey}.`);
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
      phase: boardTarget,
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
          phase: boardTarget,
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

  const handleInsertAsset = (asset) => {
    const isText = asset.type === 'text';
    const item = {
      id: `board_${Date.now()}`,
      type: isText ? 'text' : 'image',
      x: 140,
      y: 100,
      w: isText ? 160 : 130,
      h: isText ? 40 : 100,
      color: boardColor,
      label: isText ? asset.label : asset.label,
      src: isText ? undefined : asset.src,
    };
    const nextItems = [...boardItems, item];
    setBoardItems(nextItems);
    setBoardSelectedId(item.id);
    setAssetLibraryOpen(false);
    setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(nextItems));
    scheduleSave();
  };

  const handleBoardDelete = () => {
    if (!boardSelectedId) return;
    const nextItems = boardItems.filter((i) => i.id !== boardSelectedId);
    setBoardItems(nextItems);
    setBoardSelectedId(null);
    setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(nextItems));
    scheduleSave();
  };

  const handleBoardDuplicate = () => {
    if (!boardSelectedId) return;
    const item = boardItems.find((i) => i.id === boardSelectedId);
    if (!item) return;
    const copy = {
      ...item,
      id: `board_${Date.now()}`,
      x: Math.min(item.x + 20, 560),
      y: Math.min(item.y + 20, 340),
    };
    const nextItems = [...boardItems, copy];
    setBoardItems(nextItems);
    setBoardSelectedId(copy.id);
    setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(nextItems));
    scheduleSave();
  };

  const handleBoardClear = () => {
    if (!window.confirm('Clear all items from the design board?')) return;
    setBoardItems([]);
    setBoardSelectedId(null);
    setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify([]));
    scheduleSave();
  };

  const moveBoardItem = (id, offset) => {
    const idx = boardItems.findIndex((i) => i.id === id);
    if (idx === -1) return;
    const nextIdx = Math.max(0, Math.min(boardItems.length - 1, idx + offset));
    if (nextIdx === idx) return;
    const nextItems = [...boardItems];
    const [removed] = nextItems.splice(idx, 1);
    nextItems.splice(nextIdx, 0, removed);
    setBoardItems(nextItems);
    setBoardSelectedId(id);
    setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(nextItems));
    scheduleSave();
  };

  const handleBoardLayerUp = () => {
    if (!boardSelectedId) return;
    moveBoardItem(boardSelectedId, 1);
  };

  const handleBoardLayerDown = () => {
    if (!boardSelectedId) return;
    moveBoardItem(boardSelectedId, -1);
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
      setBoardItems((current) => {
        const next = current.map((i) => (i.id === item.id ? {
          ...i,
          x: Math.max(0, Math.min(600 - (i.w || 100), d.offsetX + (ev.clientX - d.startX))),
          y: Math.max(0, Math.min(400 - (i.h || 80), d.offsetY + (ev.clientY - d.startY))),
        } : i));
        boardItemsRef.current = next;
        return next;
      });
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
      setBoardItems((current) => {
        const next = current.map((i) => (i.id === item.id ? {
          ...i,
          w: Math.max(40, Math.min(600 - d.offsetX, d.offsetW + (ev.clientX - d.startX))),
          h: Math.max(40, Math.min(400 - d.offsetY, d.offsetH + (ev.clientY - d.startY))),
          x: d.offsetX,
          y: d.offsetY,
        } : i));
        boardItemsRef.current = next;
        return next;
      });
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

  const scaleSelectedImage = (factor) => {
    const item = boardItems.find((i) => i.id === boardSelectedId);
    if (!item || item.type !== 'image') return;
    const nextItems = boardItems.map((i) =>
      i.id === boardSelectedId ? { ...i, w: Math.max(40, Math.round(i.w * factor)), h: Math.max(40, Math.round(i.h * factor)) } : i
    );
    setBoardItems(nextItems);
    setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(nextItems));
    scheduleSave();
  };

  const handleFigureMouseDown = (e) => {
    const target = e.target;
    const figure = target.tagName === 'FIGURE' ? target : target.closest('figure.ll-insert');
    if (!figure) return;

    // Check if clicking on a resize handle
    if (target.classList.contains('ll-resize-handle')) {
      e.preventDefault();
      e.stopPropagation();
      const handle = target.className.split(' ').find(c => ['nw','ne','sw','se'].includes(c));
      const startX = e.clientX;
      const startY = e.clientY;
      const startW = figure.offsetWidth;
      const startH = figure.offsetHeight;
      const cell = figure.closest('div[contenteditable="true"]') || figure.closest('td');
      const cellRect = cell?.getBoundingClientRect();

      figure.classList.add('ll-resizing');

      const onMove = (ev) => {
        let newW = startW, newH = startH;
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;

        if (handle === 'se' || handle === 'ne') newW = Math.max(40, startW + dx);
        if (handle === 'se' || handle === 'sw') newH = Math.max(40, startH + dy);
        if (handle === 'nw' || handle === 'sw') newW = Math.max(40, startW - dx);
        if (handle === 'nw' || handle === 'ne') newH = Math.max(40, startH - dy);

        if (cellRect) {
          newW = Math.min(Math.max(40, cellRect.width - 32), newW);
          newH = Math.min(Math.max(40, cellRect.height - 32), newH);
        }

        figure.style.width = `${newW}px`;
        figure.style.height = `${newH}px`;
      };

      const onUp = () => {
        figure.classList.remove('ll-resizing');
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        scheduleSave();
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    // Check if clicking on drag handle
    const startFigureDrag = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const startX = ev.clientX;
      const startY = ev.clientY;
      const cell = figure.closest('div[contenteditable="true"]') || figure.closest('td');
      const cellRect = cell?.getBoundingClientRect();
      const start = getTransformOffset(figure);
      figure.style.transform = 'none';
      const layoutRect = figure.getBoundingClientRect();
      figure.style.transform = `translate(${start.x}px, ${start.y}px)`;
      figure.classList.add('ll-dragging');

      const onMove = (moveEv) => {
        const dx = start.x + (moveEv.clientX - startX);
        const dy = start.y + (moveEv.clientY - startY);
        let minDx = -Infinity, maxDx = Infinity, minDy = -Infinity, maxDy = Infinity;
        if (cellRect) {
          minDx = cellRect.left - layoutRect.left + 8;
          maxDx = cellRect.right - layoutRect.right - 8;
          minDy = cellRect.top - layoutRect.top + 8;
          maxDy = cellRect.bottom - layoutRect.bottom - 8;
        }
        const clampedDx = Math.max(minDx, Math.min(maxDx, dx));
        const clampedDy = Math.max(minDy, Math.min(maxDy, dy));
        figure.style.transform = `translate(${clampedDx}px, ${clampedDy}px)`;
      };

      const onUp = () => {
        figure.classList.remove('ll-dragging');
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        scheduleSave();
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    };

    if (target.classList.contains('ll-drag-handle')) {
      startFigureDrag(e);
      return;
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
    const resourceKey = phaseKey.replace(/Html$/, 'Resources');
    const refs = [
      phaseRefs.current[`${activeDay}-${phaseKey}`],
      resourceRefs.current[`${activeDay}-resources-${resourceKey}`],
    ];
    for (const ref of refs) {
      if (!ref) continue;
      const selected = ref.querySelector('[data-cid].ln-selected');
      if (selected) {
        selected.remove();
        scheduleSave();
        return;
      }
    }
    toast.warning('Select a shape first.');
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
      <div className="flex flex-col h-full relative">
        <div className="flex items-center justify-between border-b border-[#d8d2c6] bg-[#f5f2ec] px-3 py-2">
          <span className="font-semibold text-[#1c2420]">Design board</span>
            <div className="flex items-center gap-2">
              <select
                value={boardTarget}
                onChange={(e) => setBoardTarget(e.target.value)}
                disabled={locked}
                className="border border-[#d8d2c6] rounded px-1.5 py-1 text-xs text-[#1c2420] focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-50"
                aria-label="Target phase for new board elements"
                title="New elements go to this phase"
              >
                {PHASES.map((p) => (
                  <option key={p.key} value={p.key}>{p.label}</option>
                ))}
              </select>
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
            <button
              type="button"
              onClick={() => { setContentTargetPhase(boardTarget); setContentTargetColumn('activities'); setContentLibraryOpen(true); }}
              disabled={locked}
              className="ml-2 p-1.5 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec] focus-visible:ring-2 focus-visible:ring-[#d9a400] text-[#1c2420] disabled:opacity-50"
              title="Import content"
              aria-label="Import content"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleBoardDuplicate}
              disabled={locked || !boardSelectedId}
              className="ml-2 p-1.5 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec] focus-visible:ring-2 focus-visible:ring-[#d9a400] text-[#1c2420] disabled:opacity-50"
              title="Duplicate selected"
              aria-label="Duplicate selected item"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleBoardLayerUp}
              disabled={locked || !boardSelectedId}
              className="p-1 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec] focus-visible:ring-2 focus-visible:ring-[#d9a400] text-[#1c2420] disabled:opacity-50"
              title="Bring forward"
              aria-label="Bring selected item forward"
            >
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleBoardLayerDown}
              disabled={locked || !boardSelectedId}
              className="p-1 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec] focus-visible:ring-2 focus-visible:ring-[#d9a400] text-[#1c2420] disabled:opacity-50"
              title="Send backward"
              aria-label="Send selected item backward"
            >
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleBoardClear}
              disabled={locked || boardItems.length === 0}
              className="ml-2 p-1.5 rounded hover:bg-[#fde8da] focus-visible:ring-2 focus-visible:ring-[#d9a400] text-[#b3321f] disabled:opacity-50"
              title="Clear board"
              aria-label="Clear all board items"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="flex-1 relative bg-[#1c2420]/5 rounded-lg border border-[#d8d2c6] overflow-hidden m-3" ref={canvasRef}>
          {boardItems.map((item, index) => {
            const selected = boardSelectedId === item.id;
            const { fill, stroke } = BOARD_COLORS.find((c) => c.key === item.color) || BOARD_COLORS[0];
            const isImage = item.type === 'image' && item.src;
            const baseStyle = {
              position: 'absolute',
              left: item.x,
              top: item.y,
              width: item.w,
              height: item.h,
              zIndex: index + 1,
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
        {boardSelectedId && boardItems.some((i) => i.id === boardSelectedId) && (
          <div className="border-t border-[#d8d2c6] bg-[#f5f2ec] px-3 py-2 flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-[#5b655e] font-semibold">Assign to phase</span>
            <select
              value={boardItems.find((i) => i.id === boardSelectedId)?.phase || boardTarget}
              disabled={locked}
              onChange={(e) => {
                const nextItems = boardItems.map((i) => (i.id === boardSelectedId ? { ...i, phase: e.target.value } : i));
                setBoardItems(nextItems);
                setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(nextItems));
                scheduleSave();
              }}
              className="border border-[#d8d2c6] rounded px-2 py-1 text-xs text-[#1c2420] focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-50"
            >
              {PHASES.map((p) => (
                <option key={p.key} value={p.key}>{p.label}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddSelectedToPhase}
              disabled={locked}
              className="inline-flex items-center gap-1 rounded-lg border border-transparent bg-[#0d6b3b] px-2.5 py-1 text-xs font-semibold text-white shadow-sm hover:bg-[#0a522e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-50"
              title="Add selected element to its assigned phase"
              aria-label="Add selected element to phase"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add to phase
            </button>
            {boardItems.find((i) => i.id === boardSelectedId)?.type === 'image' && (
              <>
                <span className="text-[11px] text-[#5b655e] font-semibold">Image size</span>
                <button
                  type="button"
                  onClick={() => scaleSelectedImage(0.8)}
                  disabled={locked}
                  className="p-1 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec] disabled:opacity-50"
                  title="Scale image down"
                  aria-label="Scale image down"
                >
                  <ImageMinus className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scaleSelectedImage(1.25)}
                  disabled={locked}
                  className="p-1 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec] disabled:opacity-50"
                  title="Scale image up"
                  aria-label="Scale image up"
                >
                  <ImagePlus className="h-3 w-3" aria-hidden="true" />
                </button>
                <label className="text-[11px] text-[#5b655e] mr-1">W</label>
                <input
                  type="number"
                  disabled={locked}
                  value={boardItems.find((i) => i.id === boardSelectedId)?.w || ''}
                  onChange={(e) => {
                    const w = Number(e.target.value);
                    if (!Number.isFinite(w)) return;
                    const item = boardItems.find((i) => i.id === boardSelectedId);
                    if (!item) return;
                    const nextItems = boardItems.map((i) => (i.id === boardSelectedId ? { ...i, w: Math.max(40, w) } : i));
                    setBoardItems(nextItems);
                    setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(nextItems));
                    scheduleSave();
                  }}
                  className="w-12 border border-[#d8d2c6] rounded px-1 py-1 text-[11px] text-[#1c2420] focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-50"
                />
                <label className="text-[11px] text-[#5b655e] mr-1">H</label>
                <input
                  type="number"
                  disabled={locked}
                  value={boardItems.find((i) => i.id === boardSelectedId)?.h || ''}
                  onChange={(e) => {
                    const h = Number(e.target.value);
                    if (!Number.isFinite(h)) return;
                    const item = boardItems.find((i) => i.id === boardSelectedId);
                    if (!item) return;
                    const nextItems = boardItems.map((i) => (i.id === boardSelectedId ? { ...i, h: Math.max(40, h) } : i));
                    setBoardItems(nextItems);
                    setPlanField(`lessons.${activeDay}.boardJson`, JSON.stringify(nextItems));
                    scheduleSave();
                  }}
                  className="w-12 border border-[#d8d2c6] rounded px-1 py-1 text-[11px] text-[#1c2420] focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:opacity-50"
                />
              </>
            )}
          </div>
        )}
        {assetLibraryOpen && (
          <div className="absolute inset-0 z-10 flex flex-col bg-white rounded-lg border border-[#d8d2c6] shadow-lg m-3 overflow-hidden">
            <div className="border-b border-[#d8d2c6] bg-[#f5f2ec] px-3 py-2 flex items-center justify-between">
              <span className="font-semibold text-[#1c2420]">Content library</span>
              <button
                type="button"
                onClick={() => setAssetLibraryOpen(false)}
                className="p-1 rounded hover:bg-[#f5f2ec] text-[#1c2420]"
                aria-label="Close content library"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-2">
              <div className="flex gap-2 mb-2 overflow-x-auto no-scrollbar">
                {ASSET_CATEGORIES.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setAssetCategory(cat.key)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold border ${
                      assetCategory === cat.key
                        ? 'border-[#d9a400] bg-[#fdf3e3] text-[#1c2420]'
                        : 'border-[#d8d2c6] bg-white text-[#5b655e] hover:bg-[#f5f2ec]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {ASSETS[assetCategory].map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => handleInsertAsset(asset)}
                    disabled={locked}
                    className="flex flex-col items-center gap-1 p-1.5 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec] disabled:opacity-50 disabled:cursor-not-allowed"
                    title={asset.label}
                    aria-label={`Insert ${asset.label}`}
                  >
                    {asset.type === 'text' ? (
                      <span className="w-16 h-16 flex items-center justify-center text-[10px] text-[#1c2420] font-semibold text-center px-1 border border-[#d8d2c6] rounded bg-[#fbfcfa]">
                        {asset.label}
                      </span>
                    ) : (
                      <img src={asset.src} alt={asset.label} className="w-16 h-16 object-cover rounded" />
                    )}
                    <span className="text-[10px] text-[#1c2420] leading-none">{asset.label}</span>
                  </button>
                ))}
              </div>
              {ASSETS[assetCategory].length === 0 && (
                <p className="text-xs text-[#5b655e] text-center py-4">No assets in this category.</p>
              )}
            </div>
          </div>
        )}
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
                  boardItems={parseBoardItems(previewLesson.boardJson)}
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
              boardItems={parseBoardItems(printLesson.boardJson)}
            />
        </article>
      ))}
      <PrintBrand />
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
        @page { size: A4; margin: 0; }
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
            width: 210mm;
            min-height: 296.5mm;
            padding: 12mm 15mm 38mm 15mm;
            box-sizing: border-box;
            position: relative;
            break-inside: auto;
            page-break-inside: auto;
          }
          #lesson-notes-print .lesson-note-print-page + .lesson-note-print-page {
            break-before: page;
            page-break-before: always;
          }
          #lesson-notes-print .lesson-note-print-brand {
            position: fixed !important;
            bottom: 12mm;
            left: 15mm;
            right: 15mm;
            display: flex !important;
            align-items: flex-end;
            justify-content: space-between;
            gap: 12pt;
            margin: 0 !important;
            border-top: 2pt solid #0d6b3b;
            padding-top: 6pt;
            z-index: 20;
          }
          #lesson-notes-print .lesson-note-print-brand img {
            height: 28pt;
            width: auto;
          }
          #lesson-notes-print .lesson-note-print-brand p {
            margin: 0;
          }
          #lesson-notes-print .lesson-note-sheet,
          #lesson-notes-print .lesson-note-table {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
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
          #lesson-notes-print .lesson-note-print-brand {
            display: flex !important;
            align-items: center;
            justify-content: space-between;
            gap: 12pt;
            margin: 0 0 10pt;
          }
          #lesson-notes-print .lesson-note-print-brand img {
            height: 28pt;
            width: auto;
          }
          #lesson-notes-print .lesson-note-print-brand p {
            margin: 0;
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
          #lesson-notes-print .ll-insert { break-inside: avoid; page-break-inside: avoid; }
          #lesson-notes-print .ll-insert .ll-drag-handle,
          #lesson-notes-print .ll-insert .ll-resize-handle { display: none !important; }
          #lesson-notes-print .ln-selected { outline: none !important; }
          #lesson-notes-print .ll-insert figcaption { white-space: nowrap; }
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
                accept=".csv,.json,text/csv,application/json"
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
                Import lesson note
              </button>
              <button
                type="button"
                onClick={handlePrintPlan}
                disabled={!hasLessons}
                title="Download the lesson note as a PDF"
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
                onClick={() => { syncContentFromDom(); setActiveTab(t.key); }}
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
                        {PHASES.map((p, idx) => {
                          const durations = splitDuration(plan.duration);
                          const computedDuration = idx === 0 ? durations.phase1 : idx === 1 ? durations.phase2 : durations.phase3;
                          const phaseDuration = lesson[`${p.key}Duration`] || computedDuration;
                          const PhaseIcon = PHASE_ICONS[idx];
                          return (
                          <article key={p.key} className="flex min-h-[300px] flex-col overflow-hidden rounded-2xl border border-[#e5e9e3] bg-white shadow-sm">
                            <div className="flex flex-col gap-2 border-b border-[#e8ece6] bg-[#fbfcfa] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="flex items-center gap-2">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eaf3ea] text-[#0d6b3b]">
                                  <PhaseIcon className="h-4 w-4" />
                                </span>
                                <span>
                                  <span className="block text-sm font-bold text-[#26342b]">{p.label}</span>
                                  <span className="mt-0.5 block text-[10px] font-semibold text-[#829087]">{phaseDuration}</span>
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => { setContentTargetPhase(p.key); setContentTargetColumn('activities'); setContentLibraryOpen(true); }}
                                  disabled={locked}
                                  className="inline-flex items-center justify-center rounded-lg border border-[#dce4dc] bg-white p-1.5 text-[#34443a] transition hover:bg-[#f6faf6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:cursor-not-allowed disabled:opacity-50"
                                  title="Import content"
                                  aria-label={`Import content into ${p.label}`}
                                >
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleResizeSelected(p.key, -20)}
                                  disabled={locked}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#dce4dc] bg-white px-2 py-1 text-[10px] font-bold text-[#34443a] transition hover:bg-[#f6faf6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:cursor-not-allowed disabled:opacity-50"
                                  title="Make selected content smaller"
                                  aria-label={`Shrink selected content in ${p.label}`}
                                >
                                  <ImageMinus className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const ref = phaseRefs.current[`${activeDay}-${p.key}`];
                                    if (!ref) return;
                                    const selected = ref.querySelector('[data-cid].ln-selected');
                                    if (selected && selected.getAttribute('data-latex')) {
                                      setEquationSource(selected.getAttribute('data-latex'));
                                      setEquationTarget({ phaseKey: p.key, cid: selected.getAttribute('data-cid') });
                                      setEquationEditorOpen(true);
                                    } else {
                                      toast.warning('Select an equation first (click on it).');
                                    }
                                  }}
                                  disabled={locked}
                                  className="inline-flex items-center justify-center rounded-lg border border-[#dce4dc] bg-white p-1.5 text-[#34443a] transition hover:bg-[#f6faf6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:cursor-not-allowed disabled:opacity-50"
                                  title="Edit selected equation"
                                  aria-label={`Edit equation in ${p.label}`}
                                >
                                  <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleResizeSelected(p.key, 20)}
                                  disabled={locked}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#dce4dc] bg-white px-2 py-1 text-[10px] font-bold text-[#34443a] transition hover:bg-[#f6faf6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:cursor-not-allowed disabled:opacity-50"
                                  title="Make selected content larger"
                                  aria-label={`Enlarge selected content in ${p.label}`}
                                >
                                  <ImagePlus className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSelected(p.key)}
                                  disabled={locked}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#dce4dc] bg-white px-2 py-1 text-[10px] font-bold text-[#b3321f] transition hover:bg-[#fde8da] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:cursor-not-allowed disabled:opacity-50"
                                  title="Delete selected content"
                                  aria-label={`Delete selected content in ${p.label}`}
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
<button
                                  type="button"
                                  onClick={() => {
                                    const sourceRef = phaseRefs.current[`${activeDay}-${p.key}`];
                                    const selected = sourceRef?.querySelector('[data-cid].ln-selected');
                                    if (!selected) {
                                      toast.warning('Select a shape first.');
                                      return;
                                    }
                                    const target = window.prompt('Move the selected shape to which phase? Enter phase1, phase2 or phase3', 'phase2Html');
                                    if (!target) return;
                                    const targetKey = target.trim();
                                    if (!['phase1Html', 'phase2Html', 'phase3Html'].includes(targetKey)) {
                                      toast.warning('Enter phase1, phase2 or phase3.');
                                      return;
                                    }
                                    const html = selected.outerHTML;
                                    selected.remove();
                                    insertContentIntoCell(targetKey, 'activities', html);
                                    scheduleSave();
                                    toast.success('Shape moved to the selected phase.');
                                  }}
                                  disabled={locked}
                                  className="inline-flex items-center gap-1 rounded-lg border border-transparent bg-[#0d6b3b] px-2 py-1 text-xs font-semibold text-white shadow-sm hover:bg-[#0a522e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400] disabled:cursor-not-allowed disabled:opacity-50"
                                  title="Move selected shape to another phase"
                                  aria-label="Move selected shape to another phase"
                                >
                                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                  Move
                                </button>
                                <input
                                  type="text"
                                  value={phaseDuration}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setPlanField(`lessons.${activeDay}.${p.key}Duration`, val);
                                      scheduleSave();
                                    }}
                                    disabled={locked}
                                    className="w-16 rounded-full bg-[#eaf3ea] px-2 py-1 text-center text-[10px] font-bold text-[#0d6b3b] border-none outline-none focus:ring-2 focus:ring-[#0d6b3b]/30 disabled:opacity-60"
                                    aria-label={`${p.label} duration`}
                                  />
                              </div>
                            </div>
                            <div className="flex-1 p-4 relative" onClick={handlePhaseClick} onMouseDown={handleFigureMouseDown} onDoubleClick={(e) => {
                              const target = e.target;
                              const figure = target.tagName === 'FIGURE' ? target : target.closest('figure[data-latex]');
                              if (figure && figure.getAttribute('data-latex')) {
                                const latex = figure.getAttribute('data-latex');
                                setEquationSource(latex);
                                setEquationTarget({ phaseKey: p.key, cid: figure.getAttribute('data-cid') });
                                setEquationEditorOpen(true);
                              }
                            }}>
                              <div
                                ref={(el) => (phaseRefs.current[`${activeDay}-${p.key}`] = el)}
                                contentEditable={!locked}
                                spellCheck={false}
                                data-placeholder="Write the activity for this phase…"
                                className="min-h-[150px] rounded-xl border border-transparent px-2 py-2 text-sm leading-6 text-[#26342b] outline-none transition focus:border-[#dce4dc] focus:bg-[#fbfcfa] focus:ring-2 focus:ring-[#0d6b3b]/10 empty:before:text-[#a0aaa2] empty:before:content-[attr(data-placeholder)] relative"
                                onInput={handlePhaseInput(p.key)}
                                onSelect={() => recordPhaseSelection(`${activeDay}-${p.key}`, phaseRefs.current[`${activeDay}-${p.key}`])}
                                onBlur={() => recordPhaseSelection(`${activeDay}-${p.key}`, phaseRefs.current[`${activeDay}-${p.key}`])}
                              />
                            </div>
                            <div className="border-t border-[#e8ece6] bg-[#fbfcfa] px-4 py-3">
                              <label className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#657168]">
                                Resources
                              </label>
                              <div
                                  key={`${activeDay}-${resourcesNonce}`}
                                  ref={(el) => (resourceRefs.current[`${activeDay}-resources-${p.resourcesKey}`] = el)}
                                  contentEditable={!locked}
                                  suppressContentEditableWarning
                                  data-placeholder="Add books, materials or links"
                                  className="min-h-[60px] rounded-lg border border-[#e1e7e0] bg-white px-3 py-2 text-xs leading-5 text-[#26342b] outline-none transition placeholder:text-[#a0aaa2] focus:border-[#0d6b3b]/50 focus:ring-2 focus:ring-[#0d6b3b]/10 disabled:bg-transparent"
                                  onInput={() => {
                                    const ref = resourceRefs.current[`${activeDay}-resources-${p.resourcesKey}`];
                                    if (!ref) return;
                                    const html = ref.innerHTML || '';
                                    setPlanField(`lessons.${activeDay}.${p.resourcesKey}Html`, html);
                                    setPlanField(`lessons.${activeDay}.${p.resourcesKey}`, stripHtml(html));
                                    scheduleSave();
                                  }}
                                  onClick={handlePhaseClick}
                                  onSelect={() => recordPhaseSelection(`${activeDay}-resources-${p.resourcesKey}`, resourceRefs.current[`${activeDay}-resources-${p.resourcesKey}`])}
                                  onBlur={() => recordPhaseSelection(`${activeDay}-resources-${p.resourcesKey}`, resourceRefs.current[`${activeDay}-resources-${p.resourcesKey}`])}
                                />
                            </div>
                          </article>
                        );
                      })}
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
      {contentLibraryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[80vh] flex flex-col overflow-hidden">
            <div className="border-b border-[#d8d2c6] bg-[#f5f2ec] px-4 py-3 flex items-center justify-between">
              <span className="font-semibold text-[#1c2420]">Import content</span>
              <button
                type="button"
                onClick={() => setContentLibraryOpen(false)}
                className="p-1 rounded hover:bg-[#f5f2ec] text-[#1c2420]"
                aria-label="Close content library"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="border-b border-[#d8d2c6] px-4 py-2 flex gap-2 flex-wrap">
              <input
                type="search"
                value={contentQuery}
                onChange={(e) => setContentQuery(e.target.value)}
                placeholder="Search content…"
                className="flex-1 min-w-[160px] border border-[#d8d2c6] rounded px-2 py-1.5 text-sm text-[#1c2420] focus-visible:ring-2 focus-visible:ring-[#d9a400]"
                aria-label="Search content"
              />
              <select
                value={contentTargetColumn}
                onChange={(e) => setContentTargetColumn(e.target.value)}
                className="border border-[#d8d2c6] rounded px-2 py-1.5 text-sm text-[#1c2420] focus-visible:ring-2 focus-visible:ring-[#d9a400]"
                aria-label="Target column"
              >
                <option value="activities">Learners Activities</option>
                <option value="resources">Resources</option>
              </select>
              <select
                value={contentCategory}
                onChange={(e) => setContentCategory(e.target.value)}
                className="border border-[#d8d2c6] rounded px-2 py-1.5 text-sm text-[#1c2420] focus-visible:ring-2 focus-visible:ring-[#d9a400]"
                aria-label="Filter by category"
              >
                <option value="">All categories</option>
                {libraryUnique(LIBRARY_ITEMS.map((i) => i.category)).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={contentSubject}
                onChange={(e) => setContentSubject(e.target.value)}
                className="border border-[#d8d2c6] rounded px-2 py-1.5 text-sm text-[#1c2420] focus-visible:ring-2 focus-visible:ring-[#d9a400]"
                aria-label="Filter by subject"
              >
                <option value="">All subjects</option>
                {libraryUnique(LIBRARY_ITEMS.map((i) => i.subject)).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 overflow-auto p-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {librarySearch({ category: contentCategory, subject: contentSubject, query: contentQuery }).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      const isInline = item.type === 'latex' || item.type === 'text';
                      const html = isInline
                        ? `<span class="ll-inline-math" data-cid="content_${Date.now()}" data-latex="${item.type === 'latex' ? item.value.replace(/"/g, '&quot;') : ''}"><span class="ll-content" contenteditable="false">${libraryRender(item)}</span></span>`
                        : `<figure class="ll-insert" data-cid="content_${Date.now()}" data-latex="${item.type === 'latex' ? item.value.replace(/"/g, '&quot;') : ''}" contenteditable="true"><div class="ll-content" contenteditable="false">${libraryRender(item)}</div><figcaption>${item.name}</figcaption><div class="ll-drag-handle" title="Drag to move">⠿</div><div class="ll-resize-handle nw"></div><div class="ll-resize-handle ne"></div><div class="ll-resize-handle sw"></div><div class="ll-resize-handle se"></div></figure>`;
                      if (insertContentIntoCell(contentTargetPhase, contentTargetColumn, html)) {
                        setContentLibraryOpen(false);
                        scheduleSave();
                      }
                    }}
                    className="flex flex-col items-center gap-1 p-2 rounded border border-[#d8d2c6] bg-white hover:bg-[#f5f2ec] text-[#1c2420]"
                    title={item.info || item.name}
                  >
                    <span className="text-2xl" dangerouslySetInnerHTML={{ __html: libraryRender(item) }} />
                    <span className="text-[10px] leading-none text-center">{item.name}</span>
                  </button>
                ))}
              </div>
              {librarySearch({ category: contentCategory, subject: contentSubject, query: contentQuery }).length === 0 && (
                <p className="text-xs text-[#5b655e] text-center py-4">No items found.</p>
              )}
            </div>
          </div>
        </div>
      )}
      {equationEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full flex flex-col overflow-hidden">
            <div className="border-b border-[#d8d2c6] bg-[#f5f2ec] px-4 py-3 flex items-center justify-between">
              <span className="font-semibold text-[#1c2420]">Edit equation</span>
              <button
                type="button"
                onClick={() => setEquationEditorOpen(false)}
                className="p-1 rounded hover:bg-[#f5f2ec] text-[#1c2420]"
                aria-label="Close equation editor"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#5b655e]">
                LaTeX source
              </label>
              <textarea
                value={equationSource}
                onChange={(e) => setEquationSource(e.target.value)}
                rows={4}
                className="w-full border border-[#d8d2c6] rounded-lg px-3 py-2 text-sm font-mono text-[#1c2420] focus-visible:ring-2 focus-visible:ring-[#d9a400]"
                placeholder="e.g. x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}"
              />
              <div className="border border-[#d8d2c6] rounded-lg p-3 bg-[#fbfcfa] min-h-[60px] flex items-center justify-center">
                <span dangerouslySetInnerHTML={{ __html: window.katex ? window.katex.renderToString(equationSource, { throwOnError: false }) : equationSource }} />
              </div>
            </div>
            <div className="border-t border-[#d8d2c6] bg-[#f5f2ec] px-4 py-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEquationEditorOpen(false)}
                className="px-3 py-1.5 text-xs font-bold text-[#34443a] rounded-lg border border-[#dce4dc] bg-white hover:bg-[#f6faf6]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!equationTarget) return;
                  const ref = phaseRefs.current[`${activeDay}-${equationTarget.phaseKey}`];
                  if (!ref) return;
                  const figure = ref.querySelector(`[data-cid="${equationTarget.cid}"]`);
                  if (figure) {
                    const rendered = window.katex ? window.katex.renderToString(equationSource, { throwOnError: false }) : equationSource;
                    figure.setAttribute('data-latex', equationSource);
                    const caption = figure.querySelector('figcaption');
                    const captionHtml = caption ? caption.outerHTML : '';
                    figure.innerHTML = rendered + captionHtml;
                  }
                  setEquationEditorOpen(false);
                  scheduleSave();
                }}
                className="px-3 py-1.5 text-xs font-bold text-white rounded-lg bg-[#0d6b3b] hover:bg-[#0a522e]"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LessonNotesEditor;
