import { Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { TEACHER_ROUTES } from '../../utils/constants.js';
import LessonNotesReviewDetail from './LessonNotesReviewDetail';

const LessonNotesReviewAccess = () => {
  const { planId } = useParams();
  const { user, loading } = useAuth();

  if (loading) return null;
  if (user?.role === 'teacher') {
    return <Navigate to={`${TEACHER_ROUTES.lessonNotes}/plan/${encodeURIComponent(planId || '')}`} replace />;
  }
  return <LessonNotesReviewDetail />;
};

export default LessonNotesReviewAccess;
