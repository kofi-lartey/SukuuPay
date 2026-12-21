import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Edit2, Save, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useToast from '../../hooks/useToast';
import {
  createSubject,
  deleteSubject,
  fetchSubjectsForAdmin as fetchSubjects,
  updateSubject,
} from '../../services/lessonPlan/subjects';
import PageHeader from '../../components/dashboard/PageHeader';
import EmptyState from '../../components/dashboard/EmptyState';
import Badge from '../../components/dashboard/ui/Badge';
import Card from '../../components/dashboard/ui/Card';
import Modal from '../../components/common/Modal';
import { Field } from '../../components/common/FormField';

const MIN_NAME = 2;
const MAX_NAME = 100;

const GREEN = '#0d6b3b';
const GREEN_DARK = '#0a5a32';
const GOLD = '#d9a400';
const PEACH = '#fde8da';
const PEACH_INK = '#9a3412';
const RED = '#b3321f';
const INK = '#1c2420';
const MUTED = '#5b655e';
const LINE = '#d8d2c6';
const SURFACE = '#ffffff';
const BG = '#f5f2ec';

const isDuplicate = (list, name, excludeId) =>
  list.some(
    (subject) =>
      subject._id !== excludeId &&
      String(subject.name).trim().toLowerCase() === String(name).trim().toLowerCase()
  );

const LessonNotesSubjects = () => {
  const { user } = useAuth();
  const toast = useToast();

  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [adding, setAdding] = useState(false);
  const [addName, setAddName] = useState('');
  const [addIsCustom, setAddIsCustom] = useState(true);
  const [addError, setAddError] = useState(null);
  const [addingBusy, setAddingBusy] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editIsCustom, setEditIsCustom] = useState(false);
  const [editError, setEditError] = useState(null);
  const [editingBusy, setEditingBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const openAdd = useCallback(() => {
    setAddName('');
    setAddIsCustom(true);
    setAddError(null);
    setAdding(true);
  }, []);

  const closeAdd = useCallback(() => {
    setAdding(false);
    setAddError(null);
    setAddingBusy(false);
  }, []);

  const loadSubjects = useCallback(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchSubjects()
      .then((data) => {
        const list = Array.isArray(data?.data) ? data.data : (Array.isArray(data?.subjects) ? data.subjects : (Array.isArray(data) ? data : []));
        if (active) setSubjects(list);
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Subjects could not be loaded.');
          toast.error(err.message || 'Subjects could not be loaded.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  useEffect(() => {
    return loadSubjects();
  }, [loadSubjects]);

  const handleAdd = async () => {
    const name = addName.trim();
    if (!name || name.length < MIN_NAME || name.length > MAX_NAME) {
      setAddError(`Subject name must be between ${MIN_NAME} and ${MAX_NAME} characters.`);
      return;
    }
    if (isDuplicate(subjects, name)) {
      setAddError('A subject with this name already exists.');
      return;
    }
    setAddError(null);
    setAddingBusy(true);

    const optimistic = {
      _id: `pending-${Date.now()}`,
      name,
      isCustom: addIsCustom,
      schoolId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      pending: true,
    };
    setSubjects((prev) => [...prev, optimistic]);
    setAdding(false);

    try {
      const data = await createSubject({ name, isCustom: addIsCustom });
      const created = data && data.subject ? data.subject : data;
      setSubjects((prev) =>
        prev.map((subject) =>
          subject.pending && subject.name === name && subject.isCustom === addIsCustom
            ? { ...created, _id: created._id || subject._id }
            : subject
        )
      );
      toast.success(`“${name}” added.`);
    } catch (err) {
      setSubjects((prev) => prev.filter((subject) => !subject.pending));
      const message = err.message || 'The subject could not be added.';
      setAddError(message);
      toast.error(message);
    } finally {
      setAddingBusy(false);
    }
  };

  const startEdit = useCallback(
    (subject) => {
      setEditingId(subject._id);
      setEditName(subject.name);
      setEditIsCustom(Boolean(subject.isCustom));
      setEditError(null);
    },
    []
  );

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setEditError(null);
    setEditingBusy(false);
  }, []);

  const handleEditSave = async (id) => {
    const name = editName.trim();
    if (!name || name.length < MIN_NAME || name.length > MAX_NAME) {
      setEditError(`Subject name must be between ${MIN_NAME} and ${MAX_NAME} characters.`);
      return;
    }
    if (isDuplicate(subjects, name, id)) {
      setEditError('A subject with this name already exists.');
      return;
    }
    setEditError(null);
    setEditingBusy(true);

    const previous = subjects.find((subject) => subject._id === id);
    const optimistic = { ...previous, name, isCustom: editIsCustom, updating: true };
    setSubjects((prev) =>
      prev.map((subject) => (subject._id === id ? optimistic : subject))
    );

    try {
      await updateSubject(id, { name, isCustom: editIsCustom });
      setSubjects((prev) =>
        prev.map((subject) =>
          subject._id === id ? { ...subject, name, isCustom: editIsCustom, updating: false } : subject
        )
      );
      toast.success(`“${name}” updated.`);
      setEditingId(null);
    } catch (err) {
      setSubjects((prev) =>
        prev.map((subject) => (subject._id === id ? { ...previous, updating: false } : subject))
      );
      const message = err.message || 'The subject could not be updated.';
      setEditError(message);
      toast.error(message);
    } finally {
      setEditingBusy(false);
    }
  };

  const requestDelete = useCallback((subject) => {
    setDeleteTarget(subject);
  }, []);

  const cancelDelete = useCallback(() => {
    setDeleteTarget(null);
    setDeletingBusy(false);
  }, []);

  const handleDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    setDeletingBusy(true);

    const index = subjects.findIndex((subject) => subject._id === target._id);
    setSubjects((prev) =>
      prev.map((subject) => (subject._id === target._id ? { ...subject, deleting: true } : subject))
    );

    try {
      await deleteSubject(target._id);
      setSubjects((prev) => prev.filter((subject) => subject._id !== target._id));
      toast.success(`“${target.name}” removed.`);
    } catch (err) {
      setSubjects((prev) =>
        prev.map((subject) =>
          subject._id === target._id ? { ...target, deleting: false } : subject
        )
      );
      const message = err.message || 'The subject could not be removed.';
      toast.error(message);
    } finally {
      setDeleteTarget(null);
      setDeletingBusy(false);
    }
  };

  const busy = addingBusy || editingBusy || deletingBusy;

  if (loading && subjects.length === 0) {
    return (
      <div className="min-h-screen bg-[#f5f2ec] font-publicSans text-[#1c2420]">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <PageHeader
            eyebrow="Academics · Lesson notes"
            title="Subjects"
            description="Manage the school's subject catalogue. Default GES subjects are seeded by the backend; school-added subjects are marked Custom."
          />
          <div className="mt-6 flex gap-2">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="h-[4.5rem] animate-pulse rounded-2xl bg-[#eae6de]/70" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#f5f2ec] font-publicSans text-[#1c2420]">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <PageHeader
            eyebrow="Academics · Lesson notes"
            title="Subjects"
            description="Manage the school's subject catalogue. Default GES subjects are seeded by the backend; school-added subjects are marked Custom."
          />
          <EmptyState
            icon={Trash2}
            title="The subjects could not be loaded"
            description={error}
            action={
              <button
                type="button"
                onClick={loadSubjects}
                className={`rounded-xl bg-[${GREEN}] px-4 py-2.5 text-sm font-extrabold text-white hover:bg-[${GREEN_DARK}] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[${GOLD}]`}
              >
                Try again
              </button>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f2ec] font-publicSans text-[#1c2420]">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Academics · Lesson notes"
          title="Subjects"
          description="Manage the school's subject catalogue. Default GES subjects are seeded by the backend; school-added subjects are marked Custom."
          actions={
            <>
              <button
                type="button"
                onClick={openAdd}
                disabled={addingBusy}
                aria-label="Add subject"
                className={`rounded-xl bg-[${GREEN}] px-4 py-2.5 text-sm font-extrabold text-white shadow-lift hover:bg-[${GREEN_DARK}] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[${GOLD}]`}
              >
                {addingBusy ? 'Adding…' : (
                  <span className="flex items-center gap-1.5">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add subject
                  </span>
                )}
              </button>
            </>
          }
        />

        <Card
          padding="p-0"
          className="border-[${LINE}] bg-[${SURFACE}] shadow-soft"
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[${LINE}] bg-[#eae6de]">
                  <th scope="col" className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-[${MUTED}]">
                    Name
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-[${MUTED}]">
                    Type
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-[11px] font-extrabold uppercase tracking-wider text-[${MUTED}]">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {subjects.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-12 text-center">
                      <EmptyState
                        icon={Edit2}
                        title="No subjects yet"
                        description={
                          "The school's subject catalogue is empty. Default GES subjects are seeded by the backend; add school-specific subjects here."
                        }
                        action={
                          <button
                            type="button"
                            onClick={openAdd}
                            disabled={busy}
                            className={`rounded-xl bg-[${GREEN}] px-4 py-2.5 text-sm font-extrabold text-white hover:bg-[${GREEN_DARK}] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[${GOLD}]`}
                          >
                            {busy ? 'Adding…' : 'Add subject'}
                          </button>
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  subjects.map((subject) => {
                    const editing = editingId === subject._id;
                    return (
                      <tr
                        key={subject._id}
                        className={`border-b border-[${LINE}] hover:bg-[#f2efea] transition-colors ${subject.deleting ? 'opacity-50' : ''}`}
                      >
                        <td className="px-4 py-3">
                          {editing ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                autoFocus
                                defaultValue={editName}
                                onChange={(event) => setEditName(event.target.value)}
                                maxLength={MAX_NAME}
                                className={`rounded-lg border border-[${GOLD}]/50 bg-[${PEACH}]/20 px-3 py.5 text-[14px] font-semibold text-[${INK}] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[${GOLD}]`}
                              />
                              <button
                                type="button"
                                onClick={() => handleEditSave(subject._id)}
                                disabled={editingBusy}
                                aria-label={`Save changes for ${editName}`}
                                className={`py-1.5 px-3 rounded-lg text-[12px] font-bold text-[${GREEN}] border border-[${GREEN}]/30 hover:bg-[${GREEN}]/10 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[${GOLD}] transition-colors`}
                              >
                                {editingBusy ? 'Saving…' : 'Save'}
                              </button>
                              <button
                                type="button"
                                onClick={cancelEdit}
                                aria-label={`Cancel editing ${editName}`}
                                className={`py-1.5 px-3 rounded-lg text-[12px] font-bold text-[${MUTED}] border border-[${LINE}] hover:bg-[#f2efea] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[${GOLD}] transition-colors`}
                              >
                                Cancel
                              </button>
                              {editError && (
                                <p className="mt-1.5 text-[11px] font-semibold text-[${RED}]">
                                  {editError}
                                </p>
                              )}
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEdit(subject)}
                                aria-label={`Edit ${subject.name}`}
                                className="flex items-center gap-1.5 font-bitter text-[15px] font-bold text-[${INK}] hover:underline hover:text-[${GREEN}] transition-colors"
                              >
                                {subject.name}
                                <Edit2 className="h-3.5 w-3.5 shrink-0 text-[${MUTED}]" aria-hidden="true" />
                              </button>
                              {editError && (
                                <p className="mt-1 text-[11px] font-semibold text-[${RED}]">{editError}</p>
                              )}
                            </>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {subject.isCustom ? (
                            <span className={`rounded-full bg-[${PEACH}] px-2.5 py-1 text-[11px] font-extrabold text-[${PEACH_INK}]`}>
                              Custom
                            </span>
                          ) : (
                            <Badge tone="slate">GES default</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(subject)}
                              disabled={editingBusy || editingId !== null}
                              aria-label={`Edit ${subject.name}`}
                              title="Edit subject"
                              className={`p-2 rounded-lg text-[${MUTED}] hover:bg-[#f2efea] hover:text-[${GREEN}] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[${GOLD}] transition-colors`}
                            >
                              <Edit2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDelete(subject)}
                              disabled={busy}
                              aria-label={`Delete ${subject.name}`}
                              title="Delete subject"
                              className={`p-2 rounded-lg text-[${MUTED}] hover:bg-[#f8dad3] hover:text-[${RED}] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[${GOLD}] transition-colors`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Modal
          open={adding}
          onClose={closeAdd}
          title="Add subject"
          description="Add a new subject to the school's lesson-notes catalogue."
          size="sm"
        >
          <Field
            label="Subject name"
            value={addName}
            onChange={(event) => setAddName(event.target.value)}
            error={addError}
            required
            hint="2 to 100 characters"
            maxLength={MAX_NAME}
          />
          <div className="mt-5">
            <div className="flex items-center gap-2">
              <input
                id="subject-is-custom"
                type="checkbox"
                checked={addIsCustom}
                onChange={(event) => setAddIsCustom(event.target.checked)}
                className={`rounded border-[${LINE}] text-[${GREEN}] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[${GOLD}]`}
              />
              <label
                htmlFor="subject-is-custom"
                className={`text-[13px] font-semibold text-[${INK}]`}
              >
                Custom subject (school-added)
              </label>
            </div>
            <p className="mt-1 text-[11px] text-[${MUTED}]">
              Default GES subjects (English Language, Mathematics, Science, and the rest) are seeded by the
              backend and are not custom. Leave this off for a seeded subject.
            </p>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={closeAdd}
              disabled={addingBusy}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-extrabold text-slate-700 disabled:opacity-60 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAdd}
              disabled={
                addingBusy ||
                !addName.trim() ||
                addName.trim().length < MIN_NAME ||
                addName.trim().length > MAX_NAME ||
                isDuplicate(subjects, addName.trim())
              }
              className={`rounded-xl bg-[${GREEN}] px-4 py-2.5 text-sm font-extrabold text-white shadow-lift hover:bg-[${GREEN_DARK}] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[${GOLD}]`}
            >
              {addingBusy ? 'Adding…' : 'Add subject'}
            </button>
          </div>
        </Modal>

        {deleteTarget && (
          <Modal
            open={true}
            onClose={cancelDelete}
            title="Delete subject"
            description={`Remove “${deleteTarget.name}” from the school's subject catalogue?`}
            size="sm"
          >
            <p className="text-[13px] text-[${MUTED}]">
              Subjects used by existing lesson plans cannot be deleted until those plans are removed.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={cancelDelete}
                disabled={deletingBusy}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-extrabold text-slate-700 disabled:opacity-60 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a400]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deletingBusy}
                className={`rounded-xl bg-[${RED}] px-4 py-2.5 text-sm font-extrabold text-white shadow-lift hover:bg-[#a42d1b] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[${GOLD}]`}
              >
                {deletingBusy ? 'Removing…' : 'Delete'}
              </button>
            </div>
          </Modal>
        )}
      </div>
    </div>
  );
};

export default LessonNotesSubjects;
