import api from './api';

export async function getNote(lessonId) {
  return api.get(`/ai-tutor/lms-note/${lessonId}`);
}

export async function saveNote(lessonId, { studyPlanId, content }) {
  return api.post(`/ai-tutor/lms-note/${lessonId}`, { studyPlanId, content });
}
