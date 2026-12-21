import React, { useState } from 'react';
import { GraduationCap, ArrowRight, ShieldCheck } from 'lucide-react';
import Modal from '../../common/Modal';
import Button from '../../common/Button';
import { Field, SelectField } from '../../common/FormField';
import { bulkTransferSHS, transferToSHS, listStudents } from "../../../services/students";
import { formatCount } from "../../../utils/format";

const SHS_PROGRAMS = [
  'General Science',
  'General Arts',
  'Business',
  'Visual Arts',
  'Home Economics',
  'Technical',
  'Agricultural Science',
];

const PLACEMENT_TYPES = [
  { value: 'CSSPS', label: 'CSSPS (Computerized School Selection & Placement System)' },
  { value: 'SELF_PLACEMENT', label: 'Self Placement' },
  { value: 'PROTOCOL', label: 'Protocol / Direct Admission' },
];

const TransferSHSDialog = ({ open, classes, schoolId, onClose, onConfirm, busy, initialStudents }) => {
  const [shsName, setShsName] = useState('');
  const [shsProgram, setShsProgram] = useState('');
  const [placementType, setPlacementType] = useState('CSSPS');
  const [transferDate, setTransferDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recordsTransferred, setRecordsTransferred] = useState(false);
  const [scope, setScope] = useState('students'); // 'students' or 'class'
  const [className, setClassName] = useState('');
  const [studentIds, setStudentIds] = useState([]);
  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewBusy, setPreviewBusy] = useState(false);

  // Load students for selected class
  const loadStudentsForClass = async (cls) => {
    if (!cls || !schoolId) {
      setStudents([]);
      return;
    }
    setStudentsLoading(true);
    try {
      const result = await listStudents({ schoolId, class: cls, status: 'active', perPage: 200 });
      setStudents(result.rows || []);
    } catch {
      setStudents([]);
    } finally {
      setStudentsLoading(false);
    }
  };

  const handleClassChange = (event) => {
    const next = event.target.value;
    setClassName(next);
    if (scope === 'students') {
      void loadStudentsForClass(next);
    }
  };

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
      let targetClassNames = [];
      if (scope === 'students' && studentIds.length > 0) {
        // Find classes of selected students
        const selectedStudents = students.filter(s => studentIds.includes(String(s._id || s.id)));
        targetClassNames = [...new Set(selectedStudents.map(s => s.studentClass))];
      } else if (scope === 'class' && className) {
        targetClassNames = [className];
      }
      
      // For preview, we just show what would happen
      const school = await listStudents({ schoolId, perPage: 1 });
      // Simple preview - just count students in final year classes
      const finalYearStudents = students.filter(s => finalYearClasses.includes(s.studentClass));
      setPreview({
        totalEligibleStudents: finalYearStudents.length,
        classes: targetClassNames,
        students: finalYearStudents.map(s => ({ 
          studentId: s._id || s.id, 
          studentName: s.studentName,
          studentNumber: s.studentId,
          currentClass: s.studentClass 
        }))
      });
    } catch (err) {
      setPreview(null);
    } finally {
      setPreviewBusy(false);
    }
  };

  // We need access to final year classes - pass them in or derive from classes
  // For now, assume the last class in the list is final year
  const finalYearClasses = classes.slice(-1); // This should come from school settings

  const confirm = () => {
    if (!schoolId) return;
    const payload = {
      shsName: shsName.trim(),
      shsProgram: shsProgram.trim(),
      placementType,
      transferDate,
      recordsTransferred,
    };
    if (scope === 'students' && studentIds.length > 0) {
      payload.studentIds = studentIds;
    } else if (scope === 'class' && className) {
      payload.classNames = [className];
    } else {
      return;
    }
    onConfirm(payload);
  };

  const disabled =
    !shsName.trim() ||
    !shsProgram.trim() ||
    (scope === 'students' && studentIds.length === 0) ||
    (scope === 'class' && !className) ||
    previewBusy;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Transfer to Senior High School"
      description="Record SHS placement for graduating JHS 3 students. This marks them as graduated alumni with SHS placement details."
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
            <GraduationCap className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {busy ? 'Transferring…' : `Transfer ${preview ? formatCount(preview.totalEligibleStudents) : 'students'} to SHS`}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* SHS Details */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Field
            label="SHS Name"
            required
            value={shsName}
            onChange={(event) => setShsName(event.target.value)}
            placeholder="e.g. Accra Academy, Presec Legon"
          />
          <SelectField
            label="SHS Program"
            required
            value={shsProgram}
            onChange={(event) => setShsProgram(event.target.value)}
          >
            <option value="">Select program</option>
            {SHS_PROGRAMS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </SelectField>
        </div>

        <SelectField
          label="Placement Type"
          required
          value={placementType}
          onChange={(event) => setPlacementType(event.target.value)}
        >
          {PLACEMENT_TYPES.map((p) => (
            <option key={p.value} value={p.value}>{p.label}</option>
          ))}
        </SelectField>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Field
            label="Transfer Date"
            type="date"
            required
            value={transferDate}
            onChange={(event) => setTransferDate(event.target.value)}
          />
          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5">
            <input
              type="checkbox"
              checked={recordsTransferred}
              onChange={(event) => setRecordsTransferred(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-700 focus:ring-brand-700"
            />
            <span className="min-w-0">
              <span className="block text-[12px] font-extrabold text-ink">
                Academic records already transferred
              </span>
              <span className="block text-[11px] font-semibold text-slate-500">
                Check if the student's transcript has been sent to the SHS
              </span>
            </span>
          </label>
        </div>

        {/* Scope Selection */}
        <div className="border border-slate-200 rounded-lg p-4">
          <p className="mb-3 text-[12px] font-extrabold uppercase tracking-wide text-slate-500">Select Students</p>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <button
              type="button"
              onClick={() => setScope('students')}
              aria-pressed={scope === 'students'}
              className={`flex flex-col items-center gap-2 rounded-xl border px-4 py-3 text-[13px] font-extrabold transition-colors ${
                scope === 'students'
                  ? 'bg-brand-700 text-white border-brand-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
              <span className="font-extrabold">Selected Students</span>
              <span className="text-[11px] opacity-80">Pick individual students</span>
            </button>
            <button
              type="button"
              onClick={() => setScope('class')}
              aria-pressed={scope === 'class'}
              className={`flex flex-col items-center gap-2 rounded-xl border px-4 py-3 text-[13px] font-extrabold transition-colors ${
                scope === 'class'
                  ? 'bg-brand-700 text-white border-brand-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
              <span className="font-extrabold">Whole Class</span>
              <span className="text-[11px] opacity-80">All students in a class</span>
            </button>
          </div>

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

          {scope === 'class' && (
            <SelectField
              label="Class"
              required
              value={className}
              onChange={handleClassChange}
            >
              <option value="">Select a class</option>
              {classes.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </SelectField>
          )}
        </div>

        {/* Preview */}
        <div className="border border-slate-200 rounded-lg p-4">
          <button
            type="button"
            onClick={runPreview}
            disabled={disabled || previewBusy}
            className="w-full flex items-center justify-center gap-2 text-[13px] font-extrabold text-brand-700 hover:bg-brand-50 transition-colors"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {previewBusy ? 'Previewing…' : 'Preview eligible students'}
          </button>

          {preview && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[12px] font-extrabold text-slate-500">Preview:</span>
                <span className="text-[12px] font-extrabold text-ink">
                  {formatCount(preview.totalEligibleStudents)} students
                </span>
              </div>
              {preview.students?.length > 0 && (
                <ul className="text-sm text-slate-600 space-y-1 max-h-40 overflow-y-auto">
                  {preview.students.slice(0, 20).map((s) => (
                    <li key={s.studentId}>
                      {s.studentName} ({s.studentNumber}) - {s.currentClass}
                    </li>
                  ))}
                  {preview.students.length > 20 && (
                    <li className="text-slate-400">…and {preview.students.length - 20} more</li>
                  )}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default TransferSHSDialog;