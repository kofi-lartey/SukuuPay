import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Bell, BellOff, CheckCheck, Loader2, Trash2 } from 'lucide-react';
import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  notificationMeta,
  notificationAge,
} from '../../services/notifications';
import { SkeletonCard } from '../../components/parent/shared/Skeleton';
import EmptyState from '../../components/parent/shared/EmptyState';
import StatusPill from '../../components/parent/shared/StatusPill';
import { useToast } from '../../hooks/useToast';
import { STUDENT_UNREAD_COUNT_QUERY_KEY } from '../../hooks/useStudentNotifications';

/**
 * The student inbox.
 *
 * This used to be a hardcoded array of seven mock rows, including a fake fee
 * balance, with read state kept only in local state — so the badge and the page
 * disagreed and the data never reached the database. It now reads the same
 * `/notifications` endpoint the admin/teacher bell uses (authenticate-only and
 * scoped to `userId`), keeps read state on the server, and paginates.
 *
 * The unread count is the server's `meta.unreadCount`, not a count of the loaded
 * pages. After any mutation both this list and the standalone count used by the
 * topbar/sidebar badges are invalidated, so all three surfaces agree.
 */

const PILL_TONES = { green: 'green', amber: 'amber', red: 'red', slate: 'slate', blue: 'sky' };

const StudentNotifications = () => {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [filter, setFilter] = useState('all');
  const queryKey = ['student', 'notifications', filter];

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam = 1 }) =>
      listNotifications({
        page: pageParam,
        perPage: 30,
        read: filter === 'unread' ? false : undefined,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.page < lastPage.meta.totalPages ? lastPage.meta.page + 1 : undefined,
    staleTime: 30_000,
  });

  const pages = data?.pages ?? [];
  const rows = pages.flatMap((page) => page.rows);
  const unread = pages[0]?.meta.unreadCount ?? 0;
  const total = pages[0]?.meta.total ?? 0;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey });
    queryClient.invalidateQueries({ queryKey: STUDENT_UNREAD_COUNT_QUERY_KEY });
  };

  const markRead = useMutation({
    mutationFn: markNotificationRead,
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            rows: page.rows.map((row) =>
              String(row._id) === String(notificationId)
                ? { ...row, read: true, readAt: new Date().toISOString() }
                : row
            ),
          })),
        };
      });
      return { previous };
    },
    onError: (caught, _id, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      toast.error(caught?.message || 'That notification could not be marked as read.');
    },
    onSettled: invalidate,
  });

  const markAll = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      invalidate();
      toast.success('All notifications marked as read.');
    },
    onError: (caught) => toast.error(caught?.message || 'They could not be cleared.'),
  });

  const remove = useMutation({
    mutationFn: deleteNotification,
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            rows: page.rows.filter((row) => String(row._id) !== String(notificationId)),
          })),
        };
      });
      return { previous };
    },
    onError: (caught, _id, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      toast.error(caught?.message || 'That notification could not be deleted.');
    },
    onSettled: invalidate,
  });

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <Bell className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">Notifications</h1>
          <p className="text-[13px] font-semibold text-slate-500">
            {unread > 0 ? `${unread} unread` : 'Nothing unread'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3">
        <div className="flex rounded-xl bg-slate-100 p-1" role="group" aria-label="Filter notifications">
          <button
            type="button"
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
            className={`rounded-lg px-3 py-1.5 text-[12px] font-extrabold transition ${
              filter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            aria-pressed={filter === 'unread'}
            className={`rounded-lg px-3 py-1.5 text-[12px] font-extrabold transition ${
              filter === 'unread' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Unread{unread > 0 ? ` (${unread})` : ''}
          </button>
        </div>
        <button
          type="button"
          onClick={() => markAll.mutate()}
          disabled={markAll.isPending || unread === 0}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-[12px] font-extrabold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {markAll.isPending ? 'Marking…' : 'Mark all read'}
        </button>
      </div>

      {isLoading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : isError ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-amber-600" />
            <p className="text-[13px] font-semibold text-amber-900">
              {error?.message || 'Could not load your notifications.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-[12px] font-extrabold text-white hover:bg-amber-700 disabled:opacity-60"
          >
            Retry
          </button>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={filter === 'unread' ? BellOff : Bell}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description={
            filter === 'unread'
              ? "You're all caught up. New updates about your classes, assessments and fees will appear here."
              : 'Updates about your classes, assessments and fees will arrive here.'
          }
          {...(filter === 'unread'
            ? { action: { label: 'Show all notifications', onClick: () => setFilter('all') } }
            : {})}
        />
      ) : (
        <>
          <ul className="space-y-2">
            {rows.map((row) => {
              const meta = notificationMeta(row.type);
              const content = (
                <>
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${row.read ? 'bg-slate-300' : 'bg-sky-600'}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill tone={PILL_TONES[meta.tone] || 'slate'}>{meta.label}</StatusPill>
                      <span className="text-[10.5px] font-semibold text-slate-400">
                        {notificationAge(row.createdAt)}
                      </span>
                      {!row.read ? (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                          New
                        </span>
                      ) : null}
                    </div>
                    <p
                      className={`mt-1.5 truncate text-[13.5px] ${
                        row.read ? 'font-bold text-slate-700' : 'font-extrabold text-ink'
                      }`}
                    >
                      {row.title}
                    </p>
                    <p className="mt-0.5 whitespace-pre-line text-[12.5px] leading-relaxed text-slate-500">
                      {row.message}
                    </p>
                  </div>
                </>
              );

              const rowClass = `flex w-full min-h-[44px] items-start gap-3 rounded-2xl border p-4 pr-12 text-left transition-colors ${
                row.read
                  ? 'border-slate-200/80 bg-white hover:bg-slate-50'
                  : 'border-sky-200/70 bg-sky-50/60 hover:bg-sky-50'
              }`;

              let action;
              if (row.link) {
                const external = /^https?:\/\//i.test(row.link);
                const onClick = () => {
                  if (!row.read) markRead.mutate(row._id);
                };
                action = external ? (
                  <a href={row.link} target="_blank" rel="noreferrer" onClick={onClick} className={rowClass}>
                    {content}
                  </a>
                ) : (
                  <Link to={row.link} onClick={onClick} className={rowClass}>
                    {content}
                  </Link>
                );
              } else if (!row.read) {
                action = (
                  <button
                    type="button"
                    onClick={() => markRead.mutate(row._id)}
                    className={rowClass}
                    aria-label={`Mark "${row.title}" as read`}
                  >
                    {content}
                  </button>
                );
              } else {
                action = <div className={rowClass}>{content}</div>;
              }

              return (
                <li key={row._id} className="relative">
                  {action}
                  <button
                    type="button"
                    onClick={() => remove.mutate(row._id)}
                    disabled={remove.isPending}
                    aria-label={`Delete notification: ${row.title}`}
                    className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-red-600 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col items-center gap-2 pt-2">
            <p className="text-[11.5px] font-semibold text-slate-400">
              Showing {rows.length} of {total}
            </p>
            {hasNextPage ? (
              <button
                type="button"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-[12px] font-extrabold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                {isFetchingNextPage ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Loading…
                  </>
                ) : (
                  'Load more'
                )}
              </button>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
};

export default StudentNotifications;