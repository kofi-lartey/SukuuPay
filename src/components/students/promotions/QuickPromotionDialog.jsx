import React, { useCallback, useMemo, useState } from 'react';
import { ArrowUpRight, RotateCcw, Search, UserPlus } from 'lucide-react';
import Modal from '../../common/Modal';
import Button from '../../common/Button';
import { Field, FormAlert, SelectField } from '../../common/FormField';
import { previewPromotion, bulkPromote, bulkRepeat, listStudents } from '../../../services/students';
import { formatCount } from '../../../utils/format';

const ACTIONS = [
  { value: 'promote', label: 'Promote', icon: ArrowUpRight, description: 'Move to the next class' },
  { value: 'repeat', label: 'Repeat', icon: RotateCcw, description: 'Hold back from promotion' },
];

const SCOPES = [
  { value: 'students', label: 'Selected students', icon: UserPlus, description: 'Pick individual students' },
  { value: 'class', label: 'Whole class', icon: null, description: 'Promote or repeat an entire class' },
];

const QuickPromotionDialog = ({ open, classes, schoolId, onClose, onConfirm, busy }) => {
  const [action, setAction] = useState('promote');
  const [scope, setScope] = useState('students');
  const [className, setClassName] = useState('');
  const [studentIds, setStudentIds] = useState([]);
  const [repeatReason, setRepeatReason] = useState('ACADEMIC');
  const [preview, setPreview] = useState(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);

  const isRepeat = action === 'repeat';

  const loadStudentsForClass = useCallback(async (cls) => {
    if (!cls || !schoolId) {
      setStudents([]);
      return;
    }
    setStudentsLoading(true);
    try {
      const result = await listStudents({ schoolId, class: cls, status: 'active', perPage: 100 });
      setStudents(result.rows || []);
    } catch {
      setStudents([]);
    } finally {
      setStudentsLoading(false);
    }
  }, [schoolId]);

  const handleClassChange = useCallback((event) => {
    const next = event.target.value;
    setClassName(next);
    if (scope === 'students') {
      void loadStudentsForClass(next);
    }
  }, [scope, loadStudentsForClass]);

  const toggleStudent = (id) => {
    setStudentIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return [...next];
    });
  };

  const runPreview = async () => {
    if (!schoolId) return;
    setPreviewBusy(true);
    try {
      const payload = {
        schoolId,
        ...(scope === 'students' ? { studentIds } : { classNames: [className] }),
      };
      const result = await previewPromotion(payload);
      setPreview(result);
    } catch (err) {
      setPreview(null);
    } finally {
      setPreviewBusy(false);
    }
  };

  const confirm = () => {
    if (!schoolId) return;
    const payload = {
      schoolId,
      action,
      ...(scope === 'students' ? { studentIds } : { classNames: [className] }),
    };
    if (isRepeat) payload.repeatReason = repeatReason;
    onConfirm(payload);
  };

  const disabled =
    !className ||
    (scope === 'students' && studentIds.length === 0) ||
    previewBusy;

  const selectedCount = scope === 'students' ? studentIds.length : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${isRepeat ? 'Mark' : 'Promote'} ${scope === 'class' ? 'a class' : 'students'}`}
      description="Select students or a class, then preview before confirming."
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={disabled || busy}
            onClick={confirm}
          >
            {busy ? 'Processing…' : `${isRepeat ? 'Mark' : 'Promote'} now`}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Action */}
        <div className="grid grid-cols-2 gap-3">
          {ACTIONS.map((item) => {
            const active = action === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setAction(item.value)}
                aria-pressed={active}
                className={`flex flex-col items-center gap-2 rounded-xl border px-4 py-3 text-[13px] font-extrabold transition-colors ${
                  active
                    ? 'bg-brand-700 text-white border-brand-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <item.icon className="h-5 w-5" aria-hidden="true" />
                <span className="font-extrabold">{item.label}</span>
                <span className="text-[11px] opacity-80">{item.description}</span>
              </button>
            );
          })}
        </div>

        {/* Scope */}
        <div className="grid grid-cols-2 gap-3">
          {SCOPES.map((item) => {
            const active = scope === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setScope(item.value)}
                aria-pressed={active}
                className={`flex flex-col items-center gap-2 rounded-xl border px-4 py-3 text-[13px] font-extrabold transition-colors ${
                  active
                    ? 'bg-brand-700 text-white border-brand-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item.icon && <item.icon className="h-5 w-5" aria-hidden="true" />}
                <span className="font-extrabold">{item.label}</span>
                <span className="text-[11px] opacity-80">{item.description}</span>
              </button>
            );
          })}
        </div>

        {/* Class selection */}
        <Field
          label="Class"
          required
          value={className}
          onChange={handleClassChange}
        >
          <option value="">Select a class</option>
          {classes.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Field>

        {/* Student selection (when scope is students) */}
        {scope === 'students' && className && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-extrabold text-slate-500">
                Select students in {className}
              </span>
              {studentsLoading && <span className="text-[11px] text-slate-400">Loading…</span>}
            </div>
            {studentsLoading ? (
              <div className="h-32 animate-pulse rounded-2xl bg-slate-200/60" />
            ) : students.length === 0 ? (
              <p className="text-[12px] text-slate-400">No active students in this class.</p>
            ) : (
              <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-lg">
                {students.map((student) => {
                  const selected = studentIds.includes(String(student._id || student.id));
                  return (
                    <label
                      key={student._id || student.id}
                      className={`flex items-center gap-3 px-4 py-2 border-b border-slate-50 hover:bg-slate-50 ${
                        selected ? 'bg-brand-50' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleStudent(String(student._id || student.id))}
                        className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-700"
                      />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-extrabold text-ink truncate">
                          {student.studentName}
                        </span>
                        <span className="block text-[11px] font-semibold text-slate-500">
                          {student.studentId}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
            <p className="mt-1 text-[12px] font-semibold text-slate-500">
              {formatCount(studentIds.length)} student{studentIds.length === 1 ? '' : 's'} selected
            </p>
          </div>
        )}

        {/* Repeat reason (when repeating) */}
        {isRepeat && (
          <SelectField
            label="Repeat reason"
            required
            value={repeatReason}
            onChange={(event) => setRepeatReason(event.target.value)}
          >
            <option value="ACADEMIC">Academic remediation</option>
            <option value="ATTENDANCE">Attendance shortfall</option>
            <option value="MEDICAL">Medical</option>
            <option value="PARENTAL_REQUEST">Parental request</option>
            <option value="OTHER">Other</option>
          </SelectField>
        )}

        {/* Preview */}
        <div className="border border-slate-200 rounded-lg p-4">
          <button
            type="button"
            onClick={runPreview}
            disabled={disabled || previewBusy}
            className="w-full flex items-center justify-center gap-2 text-[13px] font-extrabold text-brand-700 hover:bg-brand-50 transition-colors"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {previewBusy ? 'Previewing…' : 'Preview who will be affected'}
          </button>

          {preview && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[12px] font-extrabold text-slate-500">Preview:</span>
                <span className="text-[12px] font-extrabold text-ink">
                  {formatCount(preview.totalEligibleStudents)} students
                </span>
              </div>
              {preview.mapping?.length > 0 && (
                <ul className="text-sm text-slate-600 space-y-1">
                  {preview.mapping.map((m) => (
                    <li key={`${m.currentClass}-${m.targetClass}`}>
                      {m.currentClass} &rarr; {m.targetClass} ({formatCount(m.studentCount)})
                    </li>
                  ))}
                </ul>
              )}
              {preview.warnings?.length > 0 && (
                <FormAlert tone="warning">
                  {preview.warnings.map((w, i) => (
                    <p key={i} className="text-[12px]">{w.message}</p>
                  ))}
                </FormAlert>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default QuickPromotionDialog;
