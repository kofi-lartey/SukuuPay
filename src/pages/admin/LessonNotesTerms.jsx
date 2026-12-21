import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Edit2, AlertTriangle, RotateCcw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useToast from '../../hooks/useToast';
import {
  fetchTermsForAdmin as fetchTerms,
  createTerm,
  updateTerm,
  addWeek,
  updateWeek,
  removeWeek,
} from '../../services/lessonPlan/terms';
import PageHeader from '../../components/dashboard/PageHeader';
import Card from '../../components/dashboard/ui/Card';
import Modal from '../../components/common/Modal';
import { formatDate } from '../../utils/dates';

const YEAR_MIN = 2000;
const YEAR_MAX = 2100;
const TERM_NUMBERS = [1, 2, 3, 4];
const WEEK_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

const EMPTY_TERM_FORM = {
  year: String(new Date().getFullYear()),
  number: '',
  start: '',
  end: '',
  isCurrent: false,
};

const toDateInput = (value) => {
  if (!value) return '';
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return match[0];
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
};

const inputBase =
  'w-full rounded-lg border py-2 text-[13px] font-medium text-[#1c2420] placeholder:text-[#5b655e] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]';
const inputError = 'border-[#b3321f] focus-visible:ring-[#b3321f]';

const primaryButton =
  'rounded-xl bg-[#0d6b3b] px-4 py-2.5 text-sm font-extrabold text-white shadow-lift hover:bg-[#0a5a32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]';
const secondaryButton =
  'rounded-xl border border-[#d8d2c6] bg-white px-4 py-2.5 text-sm font-extrabold text-[#1c2420] hover:bg-[#eae6de] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]';
const dangerButton =
  'rounded-xl border border-[#d8d2c6] bg-white px-4 py-2.5 text-sm font-extrabold text-[#b3321f] hover:bg-[#fde8da] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]';

const LessonNotesTerms = () => {
  useAuth();

  const toast = useToast();

  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState(null);

  const [openTermModal, setOpenTermModal] = useState(false);
  const [editingTermId, setEditingTermId] = useState(null);
  const [termForm, setTermForm] = useState({ ...EMPTY_TERM_FORM });
  const [termErrors, setTermErrors] = useState({});
  const [termFormError, setTermFormError] = useState(null);
  const [savingTerm, setSavingTerm] = useState(false);

  const [expandedId, setExpandedId] = useState(null);
  const [addWeekOpenId, setAddWeekOpenId] = useState(null);
  const [addWeekForm, setAddWeekForm] = useState({ number: '', endingDate: '' });
  const [editingWeek, setEditingWeek] = useState(null);
  const [weekErrors, setWeekErrors] = useState({});
  const [savingWeekKey, setSavingWeekKey] = useState(null);

  const [confirm, setConfirm] = useState(null);
  const [removingKey, setRemovingKey] = useState(null);

  const loadTerms = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const res = await fetchTerms();
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      setTerms(list);
    } catch (error) {
      const message = error.message || 'Terms could not be loaded.';
      setPageError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadTerms();
  }, [loadTerms]);

  const validateTermForm = useCallback((form) => {
    const errors = {};
    const year = Number(form.year);
    if (!form.year) errors.year = 'Year is required';
    else if (!Number.isInteger(year) || year < YEAR_MIN || year > YEAR_MAX) {
      errors.year = `Year must be between ${YEAR_MIN} and ${YEAR_MAX}`;
    }

    const number = Number(form.number);
    if (!form.number) errors.number = 'Term number is required';
    else if (!Number.isInteger(number) || number < 1 || number > 4) {
      errors.number = 'Term number must be 1–4';
    }

    if (!form.start) errors.start = 'Start date is required';
    if (!form.end) errors.end = 'End date is required';
    if (form.start && form.end && form.end < form.start) {
      errors.end = 'End date must be after the start date';
    }

    return errors;
  }, []);

  const missingWeekNumbers = useCallback((term) => {
    const have = new Set((term.weeks || []).map((week) => week.number));
    return WEEK_NUMBERS.filter((n) => !have.has(n));
  }, []);

  const validateWeek = useCallback((term, number, endingDate, excludeNumber) => {
    const errors = {};
    const n = Number(number);
    if (!number) errors.number = 'Week number is required';
    else if (!Number.isInteger(n) || n < 1 || n > 14) {
      errors.number = 'Week number must be 1–14';
    } else if (
      (term.weeks || []).some((week) => week.number === n && week.number !== excludeNumber)
    ) {
      errors.number = `Week ${n} already exists`;
    }
    if (!endingDate) errors.endingDate = 'Ending date is required';
    return errors;
  }, []);

  const openAddTerm = useCallback(() => {
    setEditingTermId(null);
    setTermForm({ ...EMPTY_TERM_FORM });
    setTermErrors({});
    setTermFormError(null);
    setOpenTermModal(true);
  }, []);

  const openEditTerm = useCallback((term) => {
    setEditingTermId(term._id);
    setTermForm({
      year: String(term.year),
      number: String(term.number),
      start: toDateInput(term.start),
      end: toDateInput(term.end),
      isCurrent: Boolean(term.isCurrent),
    });
    setTermErrors({});
    setTermFormError(null);
    setOpenTermModal(true);
  }, []);

  const saveTerm = useCallback(async (event) => {
    event.preventDefault();
    const errors = validateTermForm(termForm);
    if (Object.keys(errors).length > 0) {
      setTermErrors(errors);
      return;
    }
    setTermErrors({});
    setTermFormError(null);
    setSavingTerm(true);

    const payload = {
      year: Number(termForm.year),
      number: Number(termForm.number),
      start: termForm.start,
      end: termForm.end,
      isCurrent: Boolean(termForm.isCurrent),
    };

    if (editingTermId) {
      const previous = terms;
      setTerms((current) =>
        current.map((term) =>
          term._id === editingTermId
            ? { ...term, ...payload, isCurrent: payload.isCurrent }
            : payload.isCurrent
            ? { ...term, isCurrent: false }
            : term
        )
      );
      try {
        await updateTerm(editingTermId, payload);
        toast.success('Term updated.');
        setOpenTermModal(false);
        setEditingTermId(null);
      } catch (error) {
        setTerms(previous);
        setTermFormError(error.message || 'The term could not be updated.');
        toast.error(error.message || 'The term could not be updated.');
      } finally {
        setSavingTerm(false);
      }
      return;
    }

    const tempId = `term_new_${Date.now()}`;
    const optimistic = {
      _id: tempId,
      year: payload.year,
      number: payload.number,
      start: payload.start,
      end: payload.end,
      isCurrent: payload.isCurrent,
      weeks: [],
    };
    setTerms((current) => {
      const next = [...current, optimistic];
      return payload.isCurrent
        ? next.map((term) => ({ ...term, isCurrent: term._id === tempId }))
        : next;
    });
    try {
      const created = await createTerm(payload);
      setTerms((current) =>
        current.map((term) => (term._id === tempId ? { ...term, ...created } : term))
      );
      toast.success('Term created.');
      setOpenTermModal(false);
    } catch (error) {
      setTerms((current) => current.filter((term) => term._id !== tempId));
      setTermFormError(error.message || 'The term could not be created.');
      toast.error(error.message || 'The term could not be created.');
    } finally {
      setSavingTerm(false);
    }
  }, [terms, editingTermId, termForm, validateTermForm, toast, updateTerm, createTerm]);

  const setCurrentTerm = useCallback(async (term) => {
    if (term.isCurrent) return;
    const previous = terms;
    setTerms((current) =>
      current.map((t) => ({ ...t, isCurrent: t._id === term._id }))
    );
    try {
      await updateTerm(term._id, { isCurrent: true });
      toast.success(`${term.year} Term ${term.number} is now the current term.`);
    } catch (error) {
      setTerms(previous);
      toast.error(error.message || 'The current term could not be changed.');
    }
  }, [terms, toast, updateTerm]);

  const openAddWeek = useCallback((termId) => {
    setAddWeekOpenId(termId);
    setAddWeekForm({ number: '', endingDate: '' });
    setWeekErrors({});
  }, []);

  const saveWeek = useCallback(async (termId) => {
    const term = terms.find((t) => t._id === termId);
    const form = addWeekForm;
    const errors = validateWeek(term, form.number, form.endingDate);
    if (Object.keys(errors).length > 0) {
      setWeekErrors({ [termId]: errors });
      return;
    }
    setWeekErrors({});
    const key = `add:${termId}`;
    setSavingWeekKey(key);

    const payload = { number: Number(form.number), endingDate: form.endingDate };
    const tempId = `week_new_${Date.now()}`;
    setTerms((current) =>
      current.map((t) =>
        t._id !== termId
          ? t
          : { ...t, weeks: [...t.weeks, { _id: tempId, number: payload.number, endingDate: payload.endingDate }] }
      )
    );

    try {
      const created = await addWeek(termId, payload);
      setTerms((current) =>
        current.map((t) =>
          t._id !== termId
            ? t
            : {
                ...t,
                weeks: t.weeks.map((week) =>
                  week._id === tempId ? { ...week, ...(created || {}), endingDate: created?.endingDate ?? payload.endingDate } : week
                ),
              }
        )
      );
      setAddWeekOpenId(null);
      setAddWeekForm({ number: '', endingDate: '' });
      toast.success('Week added.');
    } catch (error) {
      setTerms((current) =>
        current.map((t) =>
          t._id !== termId
            ? t
            : { ...t, weeks: t.weeks.filter((week) => week._id !== tempId) }
        )
      );
      setWeekErrors({ [termId]: { ...errors, submit: error.message || 'The week could not be added.' } });
      toast.error(error.message || 'The week could not be added.');
    } finally {
      setSavingWeekKey(null);
    }
  }, [terms, toast, addWeek, validateWeek]);

  const editWeek = useCallback((termId, week) => {
    setEditingWeek({ termId, number: week.number, endingDate: week.endingDate });
    setWeekErrors({});
  }, []);

  const saveWeekEdit = useCallback(async () => {
    if (!editingWeek) return;
    const { termId, number } = editingWeek;
    const term = terms.find((t) => t._id === termId);
    const errors = validateWeek(term, editingWeek.number, editingWeek.endingDate, number);
    if (Object.keys(errors).length > 0) {
      setWeekErrors({ [`upd:${termId}:${number}`]: errors });
      return;
    }
    setWeekErrors({});
    const key = `upd:${termId}:${number}`;
    setSavingWeekKey(key);

    const payload = { endingDate: editingWeek.endingDate };
    const previous = terms;
    setTerms((current) =>
      current.map((t) =>
        t._id !== termId
          ? t
          : {
              ...t,
              weeks: t.weeks.map((week) =>
                week.number === number ? { ...week, endingDate: payload.endingDate } : week
              ),
            }
      )
    );

    try {
      await updateWeek(termId, number, payload);
      setEditingWeek(null);
      toast.success('Week updated.');
    } catch (error) {
      setTerms(previous);
      setWeekErrors({ [key]: { submit: error.message || 'The week could not be updated.' } });
      toast.error(error.message || 'The week could not be updated.');
    } finally {
      setSavingWeekKey(null);
    }
  }, [editingWeek, terms, toast, updateWeek, validateWeek]);

  const confirmRemoveWeek = useCallback((termId, weekNumber) => {
    setConfirm({ kind: 'week', termId, weekNumber });
  }, []);

  const termLabel = useCallback(
    (termId) => {
      const term = terms.find((t) => t._id === termId);
      return term ? `${term.year} Term ${term.number}` : 'this term';
    },
    [terms]
  );

  const removeWeekConfirmed = useCallback(async () => {
    if (!confirm) return;
    const { termId, weekNumber } = confirm;
    setRemovingKey(`rem:${termId}:${weekNumber}`);
    try {
      await removeWeek(termId, weekNumber);
      setTerms((current) =>
        current.map((t) =>
          t._id !== termId
            ? t
            : { ...t, weeks: t.weeks.filter((week) => week.number !== weekNumber) }
        )
      );
      setConfirm(null);
      toast.success('Week removed.');
    } catch (error) {
      toast.error(error.message || 'The week could not be removed.');
    } finally {
      setRemovingKey(null);
    }
  }, [confirm, toast, removeWeek]);

  const renderTermCard = (term) => {
    const expanded = expandedId === term._id;
    const weeks = (term.weeks || []).slice().sort((a, b) => a.number - b.number);
    const missing = missingWeekNumbers(term);

    return (
      <article key={term._id} className="overflow-hidden rounded-2xl border border-[#d8d2c6] bg-white shadow-soft">
        <div className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
            <div className="flex items-center gap-2">
              <h2 className="font-bitter text-[16px] font-bold text-[#1c2420]">{term.year}</h2>
              <span className="text-[12px] font-extrabold tracking-tight text-[#0d6b3b]">Term {term.number}</span>
              {term.isCurrent && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0d6b3b] px-2.5 py-0.5 text-[10px] font-bold text-white">
                  Current
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {!term.isCurrent && (
                <button
                  type="button"
                  onClick={() => setCurrentTerm(term)}
                  className="text-[12px] font-semibold text-[#0d6b3b] hover:text-[#0a5a32]"
                >
                  Set current
                </button>
              )}
              <button
                type="button"
                onClick={() => openEditTerm(term)}
                className="text-[12px] font-semibold text-[#5b655e] underline underline-offset-4 hover:text-[#0d6b3b]"
              >
                <Edit2 className="h-4 w-4 mr-1.5" aria-hidden="true" /> Edit term
              </button>
              <button
                type="button"
                onClick={() => setExpandedId(expanded ? null : term._id)}
                className="text-[12px] font-semibold text-[#0d6b3b] hover:text-[#0a5a32]"
              >
                {expanded ? 'Hide weeks' : `${weeks.length} weeks`}
              </button>
            </div>
          </div>
          <p className="mt-1 flex items-center gap-2 text-[12px] font-semibold text-[#5b655e]">
            {term.start && term.end
              ? <>{formatDate(term.start)} <span className="text-[#d8d2c6] text-[10px]">&middot;</span> {formatDate(term.end)}</>
              : 'Term dates not set'}
          </p>
        </div>

        {expanded && (
          <div className="border-t border-[#d8d2c6] bg-[#f5f2ec]/40">
            <div className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <p className="text-[12px] font-semibold text-[#1c2420]">Weeks 1–14</p>
                <span className="text-[11px] font-semibold text-[#5b655e]">{weeks.length} of 14</span>
              </div>
              {missing.length > 0 && (
                <button
                  type="button"
                  onClick={() => openAddWeek(term._id)}
                  disabled={savingWeekKey === `add:${term._id}`}
                  className={`${primaryButton} ${savingWeekKey === `add:${term._id}` ? 'opacity-70' : ''}`}
                >
                  <Plus className="h-4 w-4 mr-2" aria-hidden="true" /> Add week
                </button>
              )}
            </div>

            {addWeekOpenId === term._id && (
              <div className="p-4 pb-2 space-y-3 border-b border-[#d8d2c6]">
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveWeek(term._id);
                  }}
                  noValidate
                  className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-end"
                >
                  <div>
                    <label className="block text-[11px]/[15px] font-semibold text-[#5b655e] mb-1">
                      Week
                    </label>
                    <select
                      value={addWeekForm.number}
                      onChange={(event) =>
                        setAddWeekForm({ ...addWeekForm, number: event.target.value })
                      }
                      className={`${inputBase} cursor-pointer appearance-none pr-9 ${
                        weekErrors[term._id]?.number ? inputError : ''
                      }`}
                    >
                      <option value="">Pick a week</option>
                      {missing.map((n) => (
                        <option key={n} value={n}>Week {n}</option>
                      ))}
                    </select>
                    {weekErrors[term._id]?.number && (
                      <p className="mt-1 text-[11px] font-semibold text-[#b3321f]">
                        {weekErrors[term._id].number}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px]/[15px] font-semibold text-[#5b655e] mb-1">
                      Ending date
                    </label>
                    <input
                      type="date"
                      value={addWeekForm.endingDate}
                      onChange={(event) =>
                        setAddWeekForm({ ...addWeekForm, endingDate: event.target.value })
                      }
                      className={`${inputBase} ${weekErrors[term._id]?.endingDate ? inputError : ''}`}
                    />
                    {weekErrors[term._id]?.endingDate && (
                      <p className="mt-1 text-[11px] font-semibold text-[#b3321f]">
                        {weekErrors[term._id].endingDate}
                      </p>
                    )}
                  </div>
                  <div className="flex items-end gap-2">
                    <button
                      type="submit"
                      disabled={savingWeekKey === `add:${term._id}`}
                      className={primaryButton}
                    >
                      {savingWeekKey === `add:${term._id}` ? 'Adding…' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddWeekOpenId(null)}
                      className={secondaryButton}
                    >
                      Cancel
                    </button>
                  </div>
                  {weekErrors[term._id]?.submit && (
                    <p className="col-span-2 mt-1 text-[11px] font-semibold text-[#b3321f]">
                      {weekErrors[term._id].submit}
                    </p>
                  )}
                </form>
              </div>
            )}

            <ul className="divide-y divide-[#d8d2c6]">
              {WEEK_NUMBERS.map((n) => {
                const week = weeks.find((w) => w.number === n);
                const isEditing =
                  editingWeek !== null &&
                  editingWeek.termId === term._id &&
                  editingWeek.number === n;

                return (
                  <li key={n} className="p-4">
                    {week ? (
                      isEditing ? (
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();
                            saveWeekEdit();
                          }}
                          noValidate
                          className="flex flex-col sm:flex-row sm:items-end gap-2"
                        >
                          <input
                            type="date"
                            value={editingWeek.endingDate}
                            onChange={(event) =>
                              setEditingWeek({ ...editingWeek, endingDate: event.target.value })
                            }
                            className={`${inputBase} ${
                              weekErrors[`upd:${term._id}:${n}`]?.endingDate ? inputError : ''
                            }`}
                          />
                          <button
                            type="submit"
                            disabled={savingWeekKey === `upd:${term._id}:${n}`}
                            className={primaryButton}
                          >
                            {savingWeekKey === `upd:${term._id}:${n}` ? 'Saving…' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingWeek(null)}
                            className={secondaryButton}
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-[13px] font-semibold text-[#1c2420]">
                              Week {week.number}
                            </p>
                            <p className="text-[12px] text-[#5b655e]">
                              Ends {formatDate(week.endingDate)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => editWeek(term._id, week)}
                              className="text-[12px] font-semibold text-[#0d6b3b] hover:text-[#0a5a32]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => confirmRemoveWeek(term._id, week.number)}
                              className="text-[12px] font-semibold text-[#b3321f] hover:bg-[#fde8da] rounded-lg px-2 py-1 transition-colors"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      )
                    ) : (
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[13px] font-semibold text-[#9aa39b]">Week {n}</p>
                          <p className="text-[12px] text-[#5b655e]">Not added</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAddWeekForm({ number: String(n), endingDate: '' });
                            setAddWeekOpenId(term._id);
                          }}
                          className="text-[12px] font-semibold text-[#0d6b3b] hover:text-[#0a5a32]"
                        >
                          Add
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
              {weeks.length === 0 && (
                <li className="p-8 text-center text-[12px] text-[#5b655e]">
                  No weeks yet. Add week 1 to start the term.
                </li>
              )}
            </ul>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#f5f2ec] font-publicSans text-[#1c2420]">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Academics"
          title="Manage terms"
          description="Terms, weeks, classes, class sizes and subjects."
          actions={
            <button
              type="button"
              onClick={openAddTerm}
              disabled={loading}
              className={primaryButton}
            >
              <Plus className="h-4 w-4 mr-2" aria-hidden="true" />
              Add term
            </button>
          }
        />

        {loading ? (
          <div className="rounded-2xl border border-[#d8d2c6] bg-white p-12 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <RotateCcw className="h-6 w-6 animate-spin text-[#0d6b3b]" aria-hidden="true" />
              <p className="text-[13px] font-semibold text-[#1c2420]">Loading terms…</p>
            </div>
          </div>
        ) : pageError ? (
          <Card padding="p-8">
            <div className="flex flex-col items-center gap-3 text-center">
              <AlertTriangle className="h-6 w-6 text-[#b3321f]" aria-hidden="true" />
              <h3 className="font-bitter text-[16px] font-bold text-[#1c2420]">{pageError}</h3>
              <button type="button" onClick={loadTerms} className={primaryButton}>
                Try again
              </button>
            </div>
          </Card>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {terms.map(renderTermCard)}
            </div>
            {terms.length === 0 && (
              <Card padding="p-8">
                <div className="text-center">
                  <h3 className="font-bitter text-[16px] font-bold text-[#1c2420]">
                    No terms yet
                  </h3>
                  <p className="mt-1 text-[13px] text-[#5b655e]">
                    Add the first academic term to begin building the school calendar.
                  </p>
                  <button
                    type="button"
                    onClick={openAddTerm}
                    className="mt-4 inline-flex items-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" /> Add term
                  </button>
                </div>
              </Card>
            )}
          </>
        )}

        <Modal
          open={openTermModal}
          onClose={() => setOpenTermModal(false)}
          title={editingTermId ? 'Edit term' : 'Add term'}
          size="md"
        >
          <form onSubmit={saveTerm} noValidate className="space-y-5">
            {termFormError && (
              <p className="rounded-lg border border-[#b3321f] bg-[#fde8da]/60 px-3.5 py-2.5 text-[12px] font-semibold text-[#b3321f]">
                {termFormError}
              </p>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[11px]/[15px] font-semibold text-[#5b655e] mb-1">
                  Year
                </label>
                <input
                  type="number"
                  min={YEAR_MIN}
                  max={YEAR_MAX}
                  value={termForm.year}
                  onChange={(event) => setTermForm({ ...termForm, year: event.target.value })}
                  className={`${inputBase} ${termErrors.year ? inputError : ''}`}
                />
                {termErrors.year && (
                  <p className="mt-1 text-[11px] font-semibold text-[#b3321f]">{termErrors.year}</p>
                )}
              </div>
              <div>
                <label className="block text-[11px]/[15px] font-semibold text-[#5b655e] mb-1">
                  Term number
                </label>
                <select
                  value={termForm.number}
                  onChange={(event) => setTermForm({ ...termForm, number: event.target.value })}
                  className={`${inputBase} cursor-pointer appearance-none pr-9 ${termErrors.number ? inputError : ''}`}
                >
                  <option value="">Pick a term</option>
                  {TERM_NUMBERS.map((n) => (
                    <option key={n} value={n}>Term {n}</option>
                  ))}
                </select>
                {termErrors.number && (
                  <p className="mt-1 text-[11px] font-semibold text-[#b3321f]">{termErrors.number}</p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[11px]/[15px] font-semibold text-[#5b655e] mb-1">
                  Start date
                </label>
                <input
                  type="date"
                  value={termForm.start}
                  onChange={(event) => setTermForm({ ...termForm, start: event.target.value })}
                  className={`${inputBase} ${termErrors.start ? inputError : ''}`}
                />
                {termErrors.start && (
                  <p className="mt-1 text-[11px] font-semibold text-[#b3321f]">{termErrors.start}</p>
                )}
              </div>
              <div>
                <label className="block text-[11px]/[15px] font-semibold text-[#5b655e] mb-1">
                  End date
                </label>
                <input
                  type="date"
                  value={termForm.end}
                  onChange={(event) => setTermForm({ ...termForm, end: event.target.value })}
                  className={`${inputBase} ${termErrors.end ? inputError : ''}`}
                />
                {termErrors.end && (
                  <p className="mt-1 text-[11px] font-semibold text-[#b3321f]">{termErrors.end}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="term-is-current"
                checked={Boolean(termForm.isCurrent)}
                onChange={(event) =>
                  setTermForm({ ...termForm, isCurrent: event.target.checked })
                }
                className="h-4 w-4 shrink-0 accent-[#0d6b3b] text-[#0d6b3b] bg-white border-[#d8d2c6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
              />
              <label htmlFor="term-is-current" className="text-[13px] font-semibold text-[#1c2420] cursor-pointer">
                Set as the current term
              </label>
            </div>
            {termForm.isCurrent && (
              <p className="mt-1 text-[12px] text-[#5b655e]">
                Only one term can be current at a time. Switching the current term updates every term.
              </p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setOpenTermModal(false)}
                disabled={savingTerm}
                className={secondaryButton}
              >
                Cancel
              </button>
              <button type="submit" disabled={savingTerm} className={primaryButton}>
                {savingTerm ? 'Saving…' : 'Save term'}
              </button>
            </div>
          </form>
        </Modal>

        {confirm && (
          <Modal
            open={Boolean(confirm)}
            onClose={() => setConfirm(null)}
            title="Remove week"
            size="sm"
          >
            <form
              onSubmit={(event) => {
                event.preventDefault();
                removeWeekConfirmed();
              }}
              noValidate
              className="space-y-3"
            >
              <p className="text-[13px] text-[#1c2420]">
                Remove week <span className="font-extrabold">{confirm.weekNumber}</span> from{' '}
                <span className="font-extrabold">{termLabel(confirm.termId)}</span>?
                This cannot be undone, and any lesson plans pinned to the week are removed with it.
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirm(null)}
                  disabled={removingKey !== null}
                  className={secondaryButton}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={removingKey !== null}
                  className={dangerButton}
                >
                  {removingKey !== null ? 'Removing…' : 'Remove week'}
                </button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    </div>
  );
};

export default LessonNotesTerms;
