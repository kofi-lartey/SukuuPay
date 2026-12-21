import apiClient from './apiClient';

/**
 * Lesson plans the signed-in teacher owns and has drafted.
 *
 * Teacher-scoped: the server resolves the caller's classes from the JWT, so a
 * teacher can only read or edit their own lesson plans. A draft is saved with
 * `PUT /teacher/lesson-plans/:id`; submitting, withdrawing and copying it to the
 * next week are the separate endpoints below.
 *
 * Response shape: `{ success, message, data }`; the interceptor unwraps to
 * `response.data`, so each function returns the envelope's `data`.
 */
export const fetchMyLessonPlans = ({ termId, weekNumber, status } = {}) =>
  apiClient.get('/teacher/lesson-plans', {
    params: { termId, weekNumber, status },
  });

export const fetchMyLessonPlan = (id) =>
  apiClient.get(`/teacher/lesson-plans/${encodeURIComponent(id)}`);

/**
 * Save (or create) a draft lesson plan for one class, subject and week.
 *
 * `payload` is the full document the server expects:
 * `{ classId, subjectId, termId, weekNumber, classSize, lessons }`.
 * Sending the whole document on every save keeps the server from having to
 * merge partial edits; the caller owns the draft's contents while it is a
 * draft.
 */
export const saveLessonPlan = (id, payload) =>
  apiClient.put(`/teacher/lesson-plans/${encodeURIComponent(id)}`, payload);

/**
 * Send a draft to the administrator for review. Locks the plan until the
 * administrator approves, returns it, or the teacher withdraws it.
 */
export const submitLessonPlan = (id, { termId, weekNumber }) =>
  apiClient.post(
    `/teacher/lesson-plans/${encodeURIComponent(id)}/submit`,
    { termId, weekNumber }
  );

/**
 * Pull a submitted plan back before the administrator acts on it.
 * Returns it to `draft` and re-enables editing.
 */
export const withdrawLessonPlan = (id) =>
  apiClient.post(`/teacher/lesson-plans/${encodeURIComponent(id)}/withdraw`);

/**
 * Copy a submitted or approved plan into the following week, creating a fresh
 * draft there. The source plan is left in its current state.
 */
export const copyLessonPlanToNextWeek = (id) =>
  apiClient.post(`/teacher/lesson-plans/${encodeURIComponent(id)}/copy-next-week`);