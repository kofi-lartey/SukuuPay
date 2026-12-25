import { useQuery } from '@tanstack/react-query';
import { fetchUnreadCount } from '../services/notifications';
import { getStudentLms } from '../services/student';

/**
 * Student notification counts.
 *
 * The student portal previously kept its badge as a constant and its inbox as a
 * hardcoded array, so the count never reflected the `Notification` collection.
 * These hooks read the same server-authoritative endpoints the admin/teacher bell
 * uses, but through React Query so the topbar, the sidebar and the inbox share one
 * cache entry and one request.
 *
 * `GET /notifications` is `authenticate`-only (not role-gated) and filters by
 * `userId`, which for a student is the student document `_id`, so the same endpoint
 * serves every role without a student-specific route.
 */

/** Query key for the unread count. Invalidate this after any read/delete mutation. */
export const STUDENT_UNREAD_COUNT_QUERY_KEY = ['student', 'unread-count'];

/**
 * Unread notification count for the bell/sidebar badges.
 *
 * `fetchUnreadCount` asks for one row but reads `meta.unreadCount`, which the
 * backend computes over the whole `read: false` set — the page size does not
 * truncate the count. The interval keeps a tab left open honest; React Query does
 * not refetch while the tab is backgrounded by default.
 */
export const useStudentUnreadCount = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: STUDENT_UNREAD_COUNT_QUERY_KEY,
    queryFn: fetchUnreadCount,
    enabled,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

/**
 * Number of published assessments the student has not submitted yet.
 *
 * The sidebar uses this as the LMS badge. `/student/lms` is the same endpoint the
 * LMS page uses, so the badge and the list cannot drift; the five-minute stale time
 * keeps a full payload from re-fetching on every student page. The LMS page fetches
 * the same data with its own loader, so opening it refreshes both.
 */
export const useStudentLmsPending = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: ['student', 'lms-pending'],
    queryFn: async () => {
      const response = await getStudentLms();
      const payload = response?.data?.data || response?.data;
      const assessments = Array.isArray(payload?.assessments) ? payload.assessments : [];
      return assessments.filter((assessment) => !assessment.submission).length;
    },
    enabled,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });