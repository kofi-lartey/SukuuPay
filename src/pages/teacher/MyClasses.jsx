import { Link } from 'react-router-dom';
import { Users, ChevronRight, BookOpen } from 'lucide-react';
import { useMyClasses } from '../../hooks/teacher/useMyClasses';
import { TEACHER_ROUTES } from '../../utils/constants';
import { SkeletonCard } from '../../components/parent/shared/Skeleton';
import EmptyState from '../../components/parent/shared/EmptyState';
import ErrorBanner from '../../components/parent/shared/ErrorBanner';
import TeacherPageHeader from '../../components/teacher/TeacherPageHeader';

/**
 * The class list.
 *
 * A plain list rather than cards with sparklines: the question a teacher is
 * answering here is "which of my classes do I want to open", and the answer is
 * a name plus a headcount. Anything more is noise they have already seen on
 * the dashboard.
 *
 * The error state offers a retry rather than only a message — the query is
 * `useMyClasses`, which React Query caches for five minutes, so without an
 * explicit `refetch` a teacher on a dropped connection would have to leave the
 * page and come back to try again.
 */
const MyClasses = () => {
  const { data: classes, isLoading, error, refetch } = useMyClasses();

  if (error) {
    return (
      <div className="space-y-4">
        <TeacherPageHeader
          title="My classes"
          description="Open a class to view your students and manage classwork."
          icon={Users}
        />
        <ErrorBanner
          message={error.message || 'Your classes could not be loaded.'}
          onRetry={refetch}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <TeacherPageHeader
        title="My classes"
        description="Your teaching groups, student counts, and class tools in one place."
        icon={Users}
      >
        {!isLoading && (
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white">
            {classes?.length || 0} {(classes?.length || 0) === 1 ? 'class' : 'classes'}
          </span>
        )}
      </TeacherPageHeader>

      {isLoading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : !classes?.length ? (
        <EmptyState
          icon={Users}
          title="No classes assigned yet"
          description="Your school administrator will assign your classes. Check back soon."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {classes.map((c) => (
            <li key={c.className}>
              <Link
                to={TEACHER_ROUTES.classDetail(c.className)}
                className="group flex h-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-extrabold text-ink">{c.className}</p>
                  <p className="mt-1 truncate text-[12px] text-slate-500">
                    {c.subjects?.length ? c.subjects.join(', ') : 'Class teacher'}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">
                    <BookOpen className="h-3 w-3" aria-hidden="true" />
                    {c.studentCount} students
                  </span>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default MyClasses;
