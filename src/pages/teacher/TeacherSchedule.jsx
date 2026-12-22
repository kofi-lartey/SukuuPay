import { useMemo } from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MapPin,
  Sun,
} from 'lucide-react';
import { useMySchedule } from '../../hooks/teacher/useDashboard';
import { SkeletonCard } from '../../components/parent/shared/Skeleton';
import EmptyState from '../../components/parent/shared/EmptyState';
import { formatTimetableTime, toTimeInputValue } from '../../utils/timetableTime';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const SCHOOL_TIME_ZONE = 'Africa/Accra';

const getToday = () =>
  new Intl.DateTimeFormat('en', {
    weekday: 'long',
    timeZone: SCHOOL_TIME_ZONE,
  }).format(new Date());

const getSchoolDate = () =>
  new Intl.DateTimeFormat('en-GH', {
    dateStyle: 'full',
    timeZone: SCHOOL_TIME_ZONE,
  }).format(new Date());

const statusDetails = (period) => {
  if (period.ongoing) {
    return {
      label: 'Happening now',
      className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      cardClassName: 'border-emerald-200 bg-emerald-50/50',
    };
  }

  const statuses = {
    marked: {
      label: 'Attendance marked',
      className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      cardClassName: 'border-slate-200 bg-white',
    },
    present: {
      label: 'Present',
      className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      cardClassName: 'border-slate-200 bg-white',
    },
    late: {
      label: 'Late',
      className: 'border-amber-200 bg-amber-50 text-amber-800',
      cardClassName: 'border-slate-200 bg-white',
    },
    missed: {
      label: 'Attendance missed',
      className: 'border-rose-200 bg-rose-50 text-rose-800',
      cardClassName: 'border-slate-200 bg-white',
    },
    pending: {
      label: 'In progress',
      className: 'border-amber-200 bg-amber-50 text-amber-800',
      cardClassName: 'border-slate-200 bg-white',
    },
    upcoming: {
      label: 'Upcoming',
      className: 'border-slate-200 bg-slate-50 text-slate-600',
      cardClassName: 'border-slate-200 bg-white',
    },
  };

  return statuses[period.status] || statuses.upcoming;
};

const minutesOf = (time) => {
  const value = toTimeInputValue(time);
  if (!value) return Number.MAX_SAFE_INTEGER;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
};

const TeacherSchedule = () => {
  const { data: schedule, isLoading } = useMySchedule();
  const today = useMemo(getToday, []);
  const todaysSchedule = useMemo(
    () =>
      (schedule || [])
        .filter((period) => period.day === today)
        .slice()
        .sort((a, b) => minutesOf(a.startTime) - minutesOf(b.startTime)),
    [schedule, today]
  );
  const ongoingCount = todaysSchedule.filter((period) => period.ongoing).length;
  const upcomingCount = todaysSchedule.filter(
    (period) => period.status === 'upcoming' && !period.ongoing
  ).length;
  const isSchoolDay = WEEKDAYS.includes(today);

  return (
    <div className="space-y-5 pb-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0d6b3b] via-[#0b5b32] to-[#073d24] px-5 py-6 text-white shadow-lg shadow-[#0d6b3b]/10 sm:px-7 sm:py-7">
        <div className="pointer-events-none absolute -right-10 -top-20 h-56 w-56 rounded-full border-[26px] border-white/[0.06]" />
        <div className="pointer-events-none absolute -bottom-24 right-24 h-44 w-44 rounded-full bg-white/[0.04]" />
        <div className="relative">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/65">
            Teacher workspace
          </p>
          <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Today&apos;s schedule
              </h1>
              <p className="mt-2 flex items-center gap-2 text-sm font-medium text-white/75">
                <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                {getSchoolDate()}
              </p>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white">
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              {today}
            </span>
          </div>
          <p className="mt-4 max-w-xl text-[13px] leading-relaxed text-white/70">
            {isSchoolDay
              ? 'Your classes for today, in time order.'
              : 'There are no regular classes scheduled for today.'}
          </p>
        </div>
      </section>

      {isLoading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : !schedule?.length ? (
        <EmptyState
          icon={BookOpen}
          title="No schedule yet"
          description="Your schedule will appear here once a timetable has been published by the school."
        />
      ) : !isSchoolDay ? (
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 px-5 py-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-sm">
            <Sun className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-base font-extrabold text-ink">Enjoy your day off</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">
            Your weekly school timetable has no regular classes scheduled for {today}.
          </p>
        </div>
      ) : todaysSchedule.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-base font-extrabold text-ink">No classes today</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            There are no classes assigned to you on {today}. Your other weekdays are not shown here.
          </p>
        </div>
      ) : (
        <>
          <section aria-label="Today's schedule summary" className="grid grid-cols-2 gap-3">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-700">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xl font-extrabold leading-none text-ink">{todaysSchedule.length}</p>
                <p className="mt-1 text-[11px] font-semibold text-slate-500">
                  {todaysSchedule.length === 1 ? 'Class today' : 'Classes today'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                ongoingCount ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'
              }`}>
                {ongoingCount
                  ? <Clock3 className="h-4 w-4" aria-hidden="true" />
                  : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
              </span>
              <div>
                <p className="text-xl font-extrabold leading-none text-ink">
                  {ongoingCount ? 'Now' : upcomingCount}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-slate-500">
                  {ongoingCount ? 'Class in progress' : 'Upcoming classes'}
                </p>
              </div>
            </div>
          </section>

          <section aria-labelledby="today-class-list">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 id="today-class-list" className="text-base font-extrabold text-ink">
                  Your classes
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {todaysSchedule.length} {todaysSchedule.length === 1 ? 'period' : 'periods'} · sorted by start time
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
                {today}
              </span>
            </div>
            <ol className="space-y-3">
              {todaysSchedule.map((period, index) => {
                const status = statusDetails(period);
                return (
                  <li
                    key={`${period.timetableId}-${period.period}-${period.className}`}
                    className={`relative overflow-hidden rounded-2xl border p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5 ${status.cardClassName}`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-3 sm:w-44 sm:shrink-0">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-700">
                          <Clock3 className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-sm font-extrabold text-ink">
                            {formatTimetableTime(period.startTime)}
                          </p>
                          <p className="text-xs font-medium text-slate-500">
                            until {formatTimetableTime(period.endTime)}
                          </p>
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 border-t border-slate-100 pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                        <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                          Period {period.period || index + 1}
                        </p>
                        <h3 className="mt-1 text-base font-extrabold text-ink">
                          {period.subject}
                        </h3>
                        <p className="mt-1 text-sm font-semibold text-slate-600">
                          {period.className}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-bold ${status.className}`}>
                          {status.label}
                        </span>
                        {period.room && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600">
                            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                            {period.room}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      )}
    </div>
  );
};

export default TeacherSchedule;
