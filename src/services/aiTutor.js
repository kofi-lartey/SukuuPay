import api from './api';

const base = (token) => (token ? `/pay/${token}/ai-tutor` : '/ai-tutor');

export async function getHistory(lessonId, token) {
  const path = token
    ? `/pay/${token}/ai-tutor/history/${lessonId}`
    : `/ai-tutor/history/${lessonId}`;
  return api.get(path);
}

export async function ask({ lessonId, studyPlanId, question, socraticMode }, token) {
  const path = token ? `/pay/${token}/ai-tutor/ask` : '/ai-tutor/ask';
  return api.post(path, { lessonId, studyPlanId, question, socraticMode });
}
