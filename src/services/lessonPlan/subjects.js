import apiClient from './apiClient';

/**
 * The school's subject catalogue.
 *
 * Teachers use the `/teacher/lesson-plans/subjects` read endpoint.
 * Admins use `/admin/lesson-plans/subjects` for management.
 *
 * Response shape: `{ success, message, data }`; the interceptor unwraps to
 * `response.data`, so each function returns the envelope's `data`.
 */
export const fetchSubjects = () => apiClient.get('/teacher/lesson-plans/subjects');
export const fetchSubjectsForAdmin = () => apiClient.get('/admin/lesson-plans/subjects');

/**
 * Create a subject (`{ name, isCustom? }`).
 */
export const createSubject = (payload) =>
  apiClient.post('/admin/lesson-plans/subjects', payload);

/**
 * Rename a subject and/or change its custom flag (`{ name?, isCustom? }`).
 */
export const updateSubject = (id, payload) =>
  apiClient.put(`/admin/lesson-plans/subjects/${encodeURIComponent(id)}`, payload);

/**
 * Remove a subject from the catalogue. A subject referenced by existing lesson
 * plans is refused by the server; the caller should confirm before calling.
 */
export const deleteSubject = (id) =>
  apiClient.delete(`/admin/lesson-plans/subjects/${encodeURIComponent(id)}`);