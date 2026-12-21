import apiClient from './apiClient';

/**
 * The administrator's lesson-plan review queue.
 *
 * Admin-scoped: approval and return are school acts, not teacher actions. The
 * teacher portal does not call this module; the admin console does, and this
 * file exists so the review flow is a named, testable unit rather than inline
 * calls in a component.
 *
 * Response shape: `{ success, message, data }`; the interceptor unwraps to
 * `response.data`, so each function returns the envelope's `data`.
 */
export const fetchReviewQueue = ({ termId, weekNumber, status } = {}) =>
  apiClient.get('/admin/lesson-plans/review', {
    params: { termId, weekNumber, status },
  });

export const fetchReviewPlan = (id) =>
  apiClient.get(`/admin/lesson-plans/review/${encodeURIComponent(id)}`);

/**
 * Approve a plan in review, optionally with a comment to the teacher.
 */
export const approvePlan = (id, { comment }) =>
  apiClient.post(
    `/admin/lesson-plans/review/${encodeURIComponent(id)}/approve`,
    { comment }
  );

/**
 * Return a plan to its author for rework. `comment` is required by the server
 * endpoint, so callers should always supply one.
 */
export const returnPlan = (id, { comment }) =>
  apiClient.post(
    `/admin/lesson-plans/review/${encodeURIComponent(id)}/return`,
    { comment }
  );

/**
 * Download a plan as PDF. Returns a Blob; callers are responsible for
 * triggering a browser download (e.g. via an object URL + anchor click).
 */
export const downloadPlanPdf = (id) =>
  apiClient.get(`/admin/lesson-plans/review/${encodeURIComponent(id)}/pdf`, {
    responseType: 'blob',
  });