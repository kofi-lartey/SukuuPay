import React, { useEffect, useRef, useState } from 'react';
import { GraduationCap, Plus, Trash2, ArrowUpDown } from 'lucide-react';
import { FormAlert } from '../common/FormField';
import Button from '../common/Button';
import { updateSchoolClasses } from '../../services/school';

/**
 * The class list a Ghanaian basic-and-JHS school actually runs, offered as
 * one-click presets.
 *
 * Each preset now includes gradeLevel and stream metadata for robust promotion logic.
 */
const PRESETS = {
  'Basic + JHS': [
    { name: 'Nursery 1', gradeLevel: 0 },
    { name: 'Nursery 2', gradeLevel: 0 },
    { name: 'Primary 1', gradeLevel: 1 },
    { name: 'Primary 2', gradeLevel: 2 },
    { name: 'Primary 3', gradeLevel: 3 },
    { name: 'Primary 4', gradeLevel: 4 },
    { name: 'Primary 5', gradeLevel: 5 },
    { name: 'Primary 6', gradeLevel: 6 },
    { name: 'JHS 1', gradeLevel: 7 },
    { name: 'JHS 2', gradeLevel: 8 },
    { name: 'JHS 3', gradeLevel: 9 },
  ],
  'Basic only': [
    { name: 'Nursery 1', gradeLevel: 0 },
    { name: 'Nursery 2', gradeLevel: 0 },
    { name: 'Primary 1', gradeLevel: 1 },
    { name: 'Primary 2', gradeLevel: 2 },
    { name: 'Primary 3', gradeLevel: 3 },
    { name: 'Primary 4', gradeLevel: 4 },
    { name: 'Primary 5', gradeLevel: 5 },
    { name: 'Primary 6', gradeLevel: 6 },
  ],
  'JHS only': [
    { name: 'JHS 1', gradeLevel: 7 },
    { name: 'JHS 2', gradeLevel: 8 },
    { name: 'JHS 3', gradeLevel: 9 },
  ],
  'Primary only': [
    { name: 'Primary 1', gradeLevel: 1 },
    { name: 'Primary 2', gradeLevel: 2 },
    { name: 'Primary 3', gradeLevel: 3 },
    { name: 'Primary 4', gradeLevel: 4 },
    { name: 'Primary 5', gradeLevel: 5 },
    { name: 'Primary 6', gradeLevel: 6 },
  ],
  'SHS only': [
    { name: 'Year 1', gradeLevel: 10 },
    { name: 'Year 2', gradeLevel: 11 },
    { name: 'Year 3', gradeLevel: 12 },
  ],
};

/**
 * Manage `School.academic.classes`.
 *
 * **This exists because a self-provisioned school starts with none.** The class
 * list is what the roster's class filter, the Add Student class dropdown, the
 * Import tab's validation and the graduation guard are all built on, and
 * `provisionMySchoolSchema` accepts no `classes` field — so every school created
 * through onboarding landed on a Students page whose primary action was disabled
 * and whose only remedy was a Settings page that did not exist. That is a dead
 * end at the exact moment a new admin is trying to do their first real task.
 *
 * The list is free-text names rather than a collection, because `Student` stores
 * `studentClass` as the name itself — there is no class id anywhere to switch
 * to. Removal is therefore allowed but never silent: the students keep their
 * record, they just fall out of the class filter and out of the final-year
 * guard, so the dialog says so on the row rather than discovering it later.
 */
const ClassListEditor = ({ open, onClose, onSaved, schoolId, classes: initial = [] }) => {
  const [draft, setDraft] = useState(initial);
  const [name, setName] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [stream, setStream] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setDraft(initial);
    setName('');
    setGradeLevel('');
    setStream('');
    setError(null);
    setRemoving(null);
  }, [open, initial]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  if (!open) return null;

  /** Duplicates are rejected rather than merged: two "JHS 1" rows would make the class filter ambiguous. */
  const addClass = (value) => {
    const label = String(value ?? name).trim();
    if (!label) return;
    if (draft.some((c) => (c.name || c).toLowerCase() === label.toLowerCase())) {
      setError(`"${label}" is already on the list.`);
      return;
    }
    const newClass = { name: label };
    if (gradeLevel !== '' && !isNaN(parseInt(gradeLevel))) {
      newClass.gradeLevel = parseInt(gradeLevel);
    }
    if (stream && stream.trim().length === 1) {
      newClass.stream = stream.trim().toUpperCase();
    }
    setDraft((current) => [...current, newClass]);
    setName('');
    setGradeLevel('');
    setStream('');
    setError(null);
    inputRef.current?.focus();
  };

  const save = async () => {
    if (!draft.length) {
      setError('Add at least one class — students are placed in a class.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved = await updateSchoolClasses(schoolId, draft);
      // The response is the authoritative list: the server trims, and it is the
      // value every child component reads its options from.
      onSaved(saved?.academic?.classes || draft);
      onClose();
    } catch (err) {
      setError(err.message || 'Your class list could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Manage your classes"
        className="my-8 w-full max-w-lg rounded-2xl bg-white shadow-2xl"
      >
        <header className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-extrabold tracking-tight text-ink">Your classes</h2>
          <p className="text-[12px] font-semibold text-slate-500">
            Every student sits in one of these, and the roster filters by them.
          </p>
        </header>

        <div className="space-y-5 px-6 py-5">
          {error && <FormAlert>{error}</FormAlert>}

          <div>
            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
              Start from a template
            </p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(PRESETS).map(([label, list]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setDraft(list);
                    setError(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-bold text-slate-700 transition-colors hover:border-brand-700 hover:text-brand-700"
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] font-medium text-slate-500">
              Replaces the list below. Edit it before saving.
            </p>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
              Classes ({draft.length})
            </p>
            {draft.length ? (
              <ul className="space-y-1.5">
                {draft.map((c, index) => (
                  <li
                    key={`${(c.name || c)}-${index}`}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <GraduationCap className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="flex-1 text-[13px] font-bold text-ink">{c.name || c}</span>
                    {c.gradeLevel !== undefined && (
                      <span className="px-2 py-0.5 text-[10px] font-bold text-brand-700 bg-brand-50 rounded">
                        Grade {c.gradeLevel}
                      </span>
                    )}
                    {c.stream && (
                      <span className="px-2 py-0.5 text-[10px] font-bold text-amber-700 bg-amber-50 rounded">
                        Stream {c.stream}
                      </span>
                    )}
                    {removing === index ? (
                      <span className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-500">
                          Students here will leave the class filter. Remove?
                        </span>
                        <Button type="button" variant="secondary" size="sm" onClick={() => {
                          setDraft((current) => current.filter((_, i) => i !== index));
                          setRemoving(null);
                        }}>
                          Yes
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setRemoving(null)}>
                          No
                        </Button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Remove ${c.name || c}`}
                        onClick={() => setRemoving(index)}
                        className="rounded p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-[12px] font-semibold text-slate-500">
                No classes yet. Pick a template or add one below.
              </p>
            )}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              addClass();
            }}
          >
            {/* A native input rather than `Field`: this one needs a ref, so
                focus returns to it after every add. `Field` is a plain function
                component and React 18 will not forward a ref to it. */}
            <label
              htmlFor="class-list-new-class"
              className="mb-0.5 block text-[11px]/[15px] font-semibold text-slate-700"
            >
              Add a class
              <span className="ml-1.5 text-[10px]/[14px] font-medium text-slate-500">
                e.g. JHS 1
              </span>
            </label>
            <div className="flex gap-2">
              <input
                id="class-list-new-class"
                ref={inputRef}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Class name"
                maxLength={50}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px]/[18px] font-medium text-ink placeholder:font-normal placeholder:text-slate-500 transition-all focus:border-brand-700 focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700/30"
              />
              <input
                type="number"
                min="0"
                max="12"
                value={gradeLevel}
                onChange={(event) => setGradeLevel(event.target.value)}
                placeholder="Grade (0-12)"
                className="w-24 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px]/[18px] font-medium text-ink placeholder:font-normal placeholder:text-slate-500 transition-all focus:border-brand-700 focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700/30"
              />
              <input
                type="text"
                maxLength="1"
                value={stream}
                onChange={(event) => setStream(event.target.value.toUpperCase())}
                placeholder="Stream (A,B)"
                className="w-20 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px]/[18px] font-medium text-ink placeholder:font-normal placeholder:text-slate-500 transition-all focus:border-brand-700 focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700/30"
              />
              <Button type="submit" variant="secondary" disabled={!name.trim()}>
                <Plus className="mr-1 inline h-4 w-4" aria-hidden="true" />
                Add class
              </Button>
            </div>
          </form>
        </div>

        <footer className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" variant="primary" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save classes'}
          </Button>
        </footer>
      </div>
    </div>
  );
};

export default ClassListEditor;
