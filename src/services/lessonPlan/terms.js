import apiClient from './apiClient';

/**
 * Academic terms and their weeks, and the subject catalogue the plan editors
 * pick from.
 *
 * Teachers use the `/teacher/lesson-plans/*` read endpoints (teacher scope).
 * Admins use the `/admin/lesson-plans/*` endpoints for management.
 *
 * Response shape: `{ success, message, data }`; the interceptor unwraps to
 * `response.data`, so each function returns the envelope's `data`.
 */
export const fetchTerms = () => apiClient.get('/teacher/lesson-plans/terms');
export const fetchTermsForAdmin = () => apiClient.get('/admin/lesson-plans/terms');

/**
 * Create an academic term (`{ year, number, start, end, isCurrent? }`).
 */
export const createTerm = (payload) => apiClient.post('/admin/lesson-plans/terms', payload);

/**
 * Update an existing term (`{ year?, number?, start?, end?, isCurrent? }`).
 */
export const updateTerm = (id, payload) =>
  apiClient.put(`/admin/lesson-plans/terms/${encodeURIComponent(id)}`, payload);

/**
 * Add a week to a term (`{ number, endingDate }`).
 */
export const addWeek = (termId, payload) =>
  apiClient.post(`/admin/lesson-plans/terms/${encodeURIComponent(termId)}/weeks`, payload);

/**
 * Change a week's ending date. `payload` carries `endingDate?` at minimum.
 */
export const updateWeek = (termId, weekNumber, payload) =>
  apiClient.put(
    `/admin/lesson-plans/terms/${encodeURIComponent(termId)}/weeks/${encodeURIComponent(weekNumber)}`,
    payload
  );

/**
 * Remove a week from a term. Any lesson plans pinned to that week go with it
 * on the server; the caller should confirm before calling.
 */
export const removeWeek = (termId, weekNumber) =>
  apiClient.delete(
    `/admin/lesson-plans/terms/${encodeURIComponent(termId)}/weeks/${encodeURIComponent(weekNumber)}`
  );