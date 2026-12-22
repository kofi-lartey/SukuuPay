import React from 'react';
import { Clock3, MapPin, UserRound, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { formatTimetableTime } from '../../utils/timetableTime';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const TimetablePreview = ({
  open,
  onClose,
  days = {},
  className = '',
  term = '',
  academicYear = '',
  inline = false,
}) => {
  if (!open) return null;

  const content = (
    <div className={inline ? 'w-full' : 'fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-6'}>
      {!inline && (
        <div
          className="absolute inset-0 bg-ink/55 backdrop-blur-sm"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <div className={inline
        ? 'w-full'
        : 'relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-soft sm:rounded-2xl'
      }>
        {!inline && (
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <h2 className="text-base font-extrabold tracking-tight text-ink">
                Timetable Preview{className ? ` — ${className}` : ''}
              </h2>
              {(term || academicYear) && (
                <p className="mt-1 text-[13px] font-medium text-slate-500">
                  {[term, academicYear].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-1 shrink-0 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className={inline ? '' : 'flex-1 overflow-auto px-5 py-5 sm:px-6'}>
          <div className={`grid grid-cols-1 gap-3 md:grid-cols-2 ${inline ? 'xl:grid-cols-3 2xl:grid-cols-5' : 'lg:grid-cols-5'}`}>
            {DAYS.map((day) => {
              const periods = (days[day] || []).slice().sort((a, b) => (a.period || 0) - (b.period || 0));
              return (
                <section
                  key={day}
                  className={inline
                    ? 'overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md'
                    : 'rounded-xl border border-slate-200 bg-slate-50/40 p-3'
                  }
                >
                  <div className={inline
                    ? 'flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3'
                    : 'mb-2'
                  }>
                    <h3 className="text-[13px] font-extrabold text-ink">{day}</h3>
                    {inline && (
                      <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200">
                        {periods.length} {periods.length === 1 ? 'period' : 'periods'}
                      </span>
                    )}
                  </div>
                  {periods.length === 0 ? (
                    <p className={inline ? 'px-4 py-5 text-xs italic text-slate-400' : 'text-[11.5px] italic text-slate-400'}>
                      No periods scheduled
                    </p>
                  ) : (
                    <div className={inline ? 'space-y-2.5 p-3' : 'space-y-2'}>
                      {periods.map((p, i) => (
                        <div
                          key={i}
                          className={inline
                            ? 'rounded-xl border border-slate-100 bg-white p-3 transition-colors hover:border-emerald-200 hover:bg-emerald-50/30'
                            : 'rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm'
                          }
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className={inline
                              ? 'inline-flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-brand-700'
                              : 'text-[11px] font-bold text-brand-700'
                            }>
                              {inline && <Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                              <span>{formatTimetableTime(p.startTime)} – {formatTimetableTime(p.endTime)}</span>
                            </span>
                            <span className={inline
                              ? 'shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-500'
                              : 'text-[10px] font-semibold text-slate-400'
                            }>
                              {inline ? `P${p.period}` : `#${p.period}`}
                            </span>
                          </div>
                          <p className={`mt-2 font-bold leading-tight text-ink ${inline ? 'text-sm' : 'text-[12.5px]'}`}>
                            {p.subject || '—'}
                          </p>
                          {inline && (p.teacher || p.room) && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {p.teacher && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-600">
                                  <UserRound className="h-3 w-3" aria-hidden="true" />{p.teacher}
                                </span>
                              )}
                              {p.room && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-600">
                                  <MapPin className="h-3 w-3" aria-hidden="true" />{p.room}
                                </span>
                              )}
                            </div>
                          )}
                          {!inline && (p.teacher || p.room) && (
                            <p className="mt-0.5 text-[10.5px] text-slate-500">
                              {[p.teacher, p.room].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return inline ? content : createPortal(content, document.body);
};

export default TimetablePreview;
