import apiClient from './apiClient';

/**
 * Grades and report cards.
 *
 * The same split as `attendance.js`: reading a class's marks is the teacher's
 * own work (`/teacher/grades`), while compiling and publishing terminal
 * reports is a school-wide act that already lives in the records controller at
 * `/admin/records/*` — and that controller is where the `teacher` may compile
 * but only an admin may publish boundary is drawn
 * (`Backend/src/routes/admin.records.routes.js`). The UI mirrors that split
 * rather than re-deciding it: `CompileReports` offers both steps and lets the
 * server refuse the second one.
 *
 * `subject` is passed through as-is. A teacher entering "Maths" and a
 * headteacher expecting "Mathematics" is a data-quality problem for the school
 * to solve in settings, not something a query param should silently normalise.
 */
export const fetchClassGrades = (className, { term, academicYear, subject } = {}) =>
  apiClient.get('/teacher/grades', {
    params: { className, term, academicYear, subject },
  });

export const fetchStudentGrades = (studentId, { term, academicYear } = {}) =>
  apiClient.get(`/teacher/students/${studentId}/grades`, {
    params: { term, academicYear },
  });

/** One student, one score. */
export const saveGrade = (payload) =>
  apiClient.post('/teacher/grades/single', payload);

/**
 * The whole class in one call.
 *
 * The single-grade endpoint above exists for a correction after the fact; the
 * bulk one is the working path, because a teacher with thirty students and one
 * flaky connection should not end the term with a half-saved column. Sending
 * the class as one payload also means the server can reject the batch on a
 * validation error before any of it lands.
 */
export const saveGradesBulk = (payload) =>
  apiClient.post('/teacher/grades/bulk', payload);

/**
 * Turns the class's approved grades into report cards. Does not show them to
 * anyone.
 *
 * `/admin/reports/compile` — the *grades-driven* compiler, not the
 * payload-driven one. The browser is not the source of the marks: the class
 * score and the exam score live in the grade book, the server folds them into
 * the total, the grade and the subject position, and the browser only says
 * which class and term to compile. The payload-driven endpoint
 * (`/admin/records/compile`) still exists for a caller that genuinely holds a
 * score sheet of its own, but a teacher portal that compiled from an empty
 * browser-side score sheet would produce report cards with no subjects at all.
 */
export const compileClassReportCards = (payload) =>
  apiClient.post('/admin/reports/compile', payload);

/**
 * Makes compiled reports visible to parents. Irreversible from the UI.
 *
 * The same endpoint the school console publishes from, so a card compiled in
 * the teacher portal is publishable from either place — and so the parent's
 * "Download report card" PDF is rendered on publish.
 */
export const publishClassReportCards = (payload) =>
  apiClient.post('/admin/reports/publish', payload);

/**
 * List the teacher's compiled-but-unpublished report cards (status: "review").
 *
 * Read-only preview: the teacher sees what will go to parents before publish.
 * Scoped to classes the teacher is assigned to; optionally narrowed by class,
 * term and academic year.
 */
export const fetchTeacherReviewCards = (params = {}) =>
  apiClient.get('/admin/reports/teacher-review', { params });

/**
 * Read a single compiled report card for teacher preview.
 *
 * Read-only: returns the full card for one student so the teacher can inspect
 * every subject, total, grade and position before publication.
 */
export const fetchTeacherReviewCard = (recordId) =>
  apiClient.get(`/admin/reports/teacher-review/${encodeURIComponent(recordId)}`);

/**
 * Download the review card as a PDF.
 *
 * The server streams a PDF rendered from the same card the view shows, so the
 * export cannot drift from what the teacher is looking at. The filename comes
 * from the response's Content-Disposition when present.
 */
export const downloadTeacherReviewCardPdf = async (recordId) => {
  const response = await apiClient.get(
    `/admin/reports/teacher-review/${encodeURIComponent(recordId)}/pdf`,
    { responseType: 'blob' }
  );

  // Guard against the server answering with JSON (e.g. an error envelope that
  // bypassed the status path): createObjectURL would otherwise throw.
  if (!response?.data || typeof response.data === 'string' || !(response.data instanceof Blob)) {
    throw new Error('The server did not return a PDF.');
  }

  const disposition = response.headers?.['content-disposition'] || '';
  const match = /filename="?([^"]+)"?/.exec(disposition);
  const filename = match ? match[1] : `report-card-${recordId}.pdf`;

  const href = URL.createObjectURL(response.data);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(href), 0);
  return { filename };
};
