import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CircleAlert, Download, UserPlus, ArrowUpRight, RotateCcw, GraduationCap } from 'lucide-react';
import PageHeader from '../../components/dashboard/PageHeader';
import ModuleTabs from '../../components/dashboard/ModuleTabs';
import Modal from '../../components/common/Modal';
import RosterKpiRow from '../../components/students/RosterKpiRow';
import RosterFilterBar from '../../components/students/RosterFilterBar';
import StudentTable from '../../components/students/StudentTable';
import BulkActionBar from '../../components/students/BulkActionBar';
import StudentProfileDrawer from '../../components/students/StudentProfileDrawer';
import StudentForm from '../../components/students/StudentForm';
import { PHOTO_CHANGED_EVENT } from '../../components/students/StudentPhotoField';
import ClassListEditor from '../../components/students/ClassListEditor';
import ImportTab from '../../components/students/ImportTab';
import AlumniTab from '../../components/students/AlumniTab';
import CohortsTab from '../../components/students/CohortsTab';
import PromotionsTab from '../../components/students/promotions/PromotionsTab';
import IdCardPrintStudio from '../../components/students/idcards/IdCardPrintStudio';
import TransferOutDialog from '../../components/students/promotions/TransferOutDialog';
import useToast from '../../hooks/useToast';
import { useStudents, useStudentStats, useRosterSelection } from '../../hooks/useStudents';
import { useAuth } from '../../context/AuthContext';
import { getSchool } from '../../services/school';
import {
  bulkArchiveStudents,
  bulkPromote,
  bulkRegeneratePayLinks,
  bulkRepeat,
  bulkSetStatus,
  bulkTransferSHS,
  bulkUpdateStudents,
  clearRepeating,
  exportStudents,
  graduateStudent,
  markRepeating,
  promoteStudent,
  regeneratePayLink,
  transferOut,
  transferToSHS,
} from '../../services/students';
import { sendSms, listSmsTemplates, createSmsTemplate } from '../../services/sms';
import { ROUTES } from '../../utils/constants';
import { formatCount } from '../../utils/format';
import QuickPromotionDialog from '../../components/students/promotions/QuickPromotionDialog';
import TransferSHSDialog from '../../components/students/promotions/TransferSHSDialog';

const TABS = [
  { value: 'roster', label: 'Roster' },
  { value: 'id-cards', label: 'ID Cards' },
  { value: 'promotions', label: 'Promotions' },
  { value: 'import', label: 'Import' },
  { value: 'alumni', label: 'Alumni' },
  { value: 'cohorts', label: 'Cohorts' },
];

/**
 * The Students module.
 *
 * The route owns the shell-level concerns — the tab, the school, the toast and
 * the mutation plumbing — and delegates the screen to a tab component. The
 * mutation handlers live here rather than in the table because they are shared:
 * the row actions, the bulk action bar and the profile drawer all invalidate the
 * same list, and three components each holding their own copy of "reload the
 * roster" is how they drift.
 */
const Students = () => {
  const { user } = useAuth();
  const { success, warning, error: errorToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'roster';

  // The class list, and *why* it is missing when it is.
  //
  // `studentClass` is validated against the school's own class list, so without
  // it the class dropdown is empty and Add Student cannot be used at all. The
  // previous version swallowed the failure and left the button disabled with a
  // tooltip blaming the school ("Add a class to your school first") — so a network
  // error or an unconfigured school read as a configuration problem, and the one
  // button the module exists for was dead with no explanation on screen.
  //
  // The list is now editable from here (`ClassListEditor`), because a school
  // provisioned through onboarding always starts with none and no other screen
  // in the app could ever create one.
  const [school, setSchool] = useState(null);
  const [schoolError, setSchoolError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [profileId, setProfileId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [editingClasses, setEditingClasses] = useState(false);
  // The student the transfer-out dialog is open for. Held here rather than
  // inside the dialog so the row action and the dialog are wired once.
  const [transferringOut, setTransferringOut] = useState(null);
  // The student being promoted individually from a row action.
  const [promoting, setPromoting] = useState(null);
  // The student being marked as repeating individually from a row action.
  const [repeating, setRepeating] = useState(null);
  // The quick promotion dialog: promote/repeat one or more students, or a class.
  const [quickPromotionOpen, setQuickPromotionOpen] = useState(false);
  const [quickPromotionBusy, setQuickPromotionBusy] = useState(false);
  const [shsTransferOpen, setShsTransferOpen] = useState(false);
  const [shsTransferBusy, setShsTransferBusy] = useState(false);
  // Set when the class list was reached *via* Add New Student, so saving classes
  // continues straight into the form the user was actually trying to open.
  const [addAfterClasses, setAddAfterClasses] = useState(false);
  // The message dialog: the body is the school's fee_reminder template, editable
  // before each send instead of a hardcoded string.
  const [messageDialogOpen, setMessageDialogOpen] = useState(false);
  const [messageStudent, setMessageStudent] = useState(null);
  const [messageBody, setMessageBody] = useState('');
  const [messageLoading, setMessageLoading] = useState(false);
  const [messageTemplates, setMessageTemplates] = useState([]);
  const [templatesLoaded, setTemplatesLoaded] = useState(false);

  const { rows, meta, loading, error, filters, setFilter, clearFilters, hasFilters } =
    useStudents(reloadKey);
  const { stats, loading: statsLoading } = useStudentStats(filters);
  const selection = useRosterSelection(rows, filters);

  useEffect(() => {
    if (!user?.schoolId) return;
    let active = true;
    getSchool(user.schoolId)
      .then((result) => {
        if (!active) return;
        setSchool(result);
        setSchoolError(null);
      })
      .catch((error) => {
        if (!active) return;
        // Said out loud rather than swallowed: the class list is what Add Student
        // is built on, so failing to load it is a blocked action, not a
        // cosmetic gap in the filter row.
        setSchool(null);
        setSchoolError(error.message || 'Your school could not be loaded.');
      });
    return () => {
      active = false;
    };
  }, [user?.schoolId]);

  /** Load the school's SMS templates so the reminder body is editable, not hardcoded. */
  useEffect(() => {
    if (!user?.schoolId || templatesLoaded) return;
    let active = true;
    listSmsTemplates({ schoolId: user.schoolId })
      .then((templates) => {
        if (!active) return;
        setMessageTemplates(templates);
        setTemplatesLoaded(true);
      })
      .catch(() => {
        // Templates are optional: the default body below is the fallback.
        setTemplatesLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [user?.schoolId, templatesLoaded]);

  const classes = useMemo(
    () => school?.academic?.classes || school?.classes || [],
    [school]
  );

  /** The single invalidation point every mutation funnels through. */
  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  /**
   * A photo upload writes `Student.studentImage` directly, bypassing this page's
   * mutation flow — it happens inside the form's photo field, on its own timer.
   * Without this the roster keeps showing the monogram of a student who now has
   * a face until something unrelated happens to refetch.
   */
  useEffect(() => {
    const onPhotoChanged = () => refresh();
    window.addEventListener(PHOTO_CHANGED_EVENT, onPhotoChanged);
    return () => window.removeEventListener(PHOTO_CHANGED_EVENT, onPhotoChanged);
  }, [refresh]);

  /**
   * A class save has to land in local state immediately rather than waiting for
   * a refetch: the whole point of the dialog is that Add Student works the
   * moment it closes, not one round trip later.
   */
  const onClassesSaved = useCallback(
    (next) => {
      setSchool((current) =>
        current ? { ...current, academic: { ...current.academic, classes: next } } : current
      );
      success(`${formatCount(next.length)} ${next.length === 1 ? 'class' : 'classes'} saved`);
      if (addAfterClasses) {
        setAddAfterClasses(false);
        setCreating(true);
      }
    },
    [success, addAfterClasses]
  );

  /**
   * A student cannot be created without a class, so when the school has none the
   * button opens the class list instead of a form whose class dropdown would be
   * empty. One action, no dead end — the previous version disabled the button
   * and left the user with a hover-only explanation.
   */
  const onAddStudent = () => {
    if (classes.length) {
      setCreating(true);
      return;
    }
    setAddAfterClasses(true);
    setEditingClasses(true);
  };

  const setTab = (next) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'roster') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  // ── Mutations ──
  // Each returns its result so the caller can close its dialog, and surfaces a
  // toast so a failure is never silent. `reloadKey` is a dependency of
  // `useStudents`' effect through the filters object, so bumping it re-runs the
  // list and the stats together.

  const onExport = async () => {
    try {
      const { filename } = await exportStudents(filters);
      success(`Downloaded ${filename}`);
    } catch (err) {
      errorToast(err.message);
    }
  };

  const onMessage = async (student) => {
    const primaryParent = (student.parents || []).find((p) => p.isPrimary) || student.parents?.[0];
    if (!primaryParent?.phone) {
      errorToast(`${student.studentName} has no parent phone number on file.`);
      return;
    }

    // Use the school's fee_reminder template as the editable starting point,
    // creating a default one if none exists.
    const existing = messageTemplates.find((t) => t.category === 'fee_reminder');
    let body = '';
    if (existing) {
      body = existing.body;
    } else {
      try {
        const created = await createSmsTemplate({
          name: 'Fee Reminder',
          body: `Dear {parentName}, {studentName} ({studentClass}) owes GHC {balance} for this term at {schoolName}. Pay online: {payLink} or MoMo {momoNumber}. Queries: {schoolPhone}. Thank you.`,
          category: 'fee_reminder',
          schoolId: user.schoolId,
        });
        body = created.body || created.body_ || '';
        setMessageTemplates((prev) => [...prev, created]);
      } catch {
        body = `Dear {parentName}, {studentName} ({studentClass}) owes GHC {balance} for this term at {schoolName}. Pay online: {payLink} or MoMo {momoNumber}. Queries: {schoolPhone}. Thank you.`;
      }
    }

    setMessageStudent(student);
    setMessageBody(body);
    setMessageDialogOpen(true);
  };

  const handleSendMessage = async () => {
    if (!messageStudent) return;
    setMessageLoading(true);
    try {
      const result = await sendSms(messageStudent._id || messageStudent.id, {
        body: messageBody,
        category: 'fee_reminder',
        recipient: 'primary',
      });
      setMessageDialogOpen(false);
      setMessageBody('');
      setMessageStudent(null);
      const msg = result?.data?.message;
      success(
        `Reminder sent to ${msg?.toDisplay || (messageStudent.parents?.[0]?.parentName || messageStudent.studentName)} for ${messageStudent.studentName}. ` +
          `Balance after: ${formatCount(result?.data?.balanceAfter ?? 0)} SMS left.`
      );
    } catch (err) {
      errorToast(err?.message || 'The reminder could not be sent.');
    } finally {
      setMessageLoading(false);
    }
  };

  const onRegeneratePayLink = async (student) => {
    try {
      const result = await regeneratePayLink(student._id || student.id);
      success(
        result?.payLink
          ? `New pay link for ${student.studentName}: ${result.payLink}`
          : `Pay link regenerated for ${student.studentName}`
      );
      refresh();
    } catch (err) {
      errorToast(err.message);
    }
  };

  const onSaved = (saved, wasEdit) => {
    if (wasEdit) {
      success(`${saved?.studentName || 'Student'} updated`);
    } else if (hasFilters) {
      // Clear the filters, because a freshly created student is active, owes the
      // full amount and has no plan — so "Overdue", "Fully Cleared", "On Track" or
      // a specific class will all exclude them. The record would be created
      // correctly and then be invisible, which reads as a failure to create it.
      setFilter({ class: '', feeStatus: '', planStatus: '', gender: '', status: 'active', page: 1 });
      success(
        `${saved?.studentName || 'Student'} added. Your filters were cleared so you can see them.`
      );
    } else {
      success(`${saved?.studentName || 'Student'} added`);
    }
    setEditing(null);
    setCreating(false);
    refresh();
  };

  const bulkHandlers = useMemo(
    () => ({
      previewBulkUpdate: (target, update) =>
        bulkUpdateStudents(target, update, undefined, { dryRun: true }).then((result) => {
          if (!result.ok) throw result.error;
          return result.result;
        }),
      bulkUpdate: (target, update) =>
        bulkUpdateStudents(target, update).then((result) => {
          if (!result.ok) throw result.error;
          success(`${formatCount(result.result.updated)} students updated`);
          selection.clear();
          refresh();
          return result.result;
        }),
      bulkArchive: (target, options) =>
        bulkArchiveStudents(target, options).then((result) => {
          if (!result.ok) {
            // A 409 here is a refusal with a list attached, not a failure to
            // report — the dialog needs the list, so it is handed the error.
            throw result.error;
          }
          success(`${formatCount(result.result.archived)} students archived`);
          selection.clear();
          refresh();
          return result.result;
        }),
      bulkStatus: (target, status, options) =>
        bulkSetStatus(target, status, options).then((result) => {
          if (!result.ok) throw result.error;
          const { changed, failed } = result.result;
          success(
            failed
              ? `${formatCount(changed)} updated, ${formatCount(failed)} skipped`
              : `${formatCount(changed)} students updated`
          );
          selection.clear();
          refresh();
          return result.result;
        }),
      bulkPayLinks: (target) =>
        bulkRegeneratePayLinks(target).then((result) => {
          if (!result.ok) throw result.error;
          success(`${formatCount(result.result.regenerated)} pay links regenerated`);
          selection.clear();
          refresh();
          return result.result;
        }),
      bulkPromote: (target) => {
        let payload;
        if (target.ids?.length) {
          payload = { studentIds: target.ids };
        } else if (target.filter?.class) {
          payload = { classNames: [target.filter.class] };
        } else {
          throw new Error('Promotion requires selected students or a class filter');
        }
        return bulkPromote(user.schoolId, payload).then((result) => {
          if (!result.ok) throw result.error;
          success(`${formatCount(result.result.summary?.promoted || 0)} students promoted`);
          selection.clear();
          refresh();
          return result.result;
        });
      },
      bulkRepeat: (target) => {
        let payload;
        if (target.ids?.length) {
          payload = { studentIds: target.ids, repeatReason: 'ACADEMIC' };
        } else if (target.filter?.class) {
          payload = { classNames: [target.filter.class], repeatReason: 'ACADEMIC' };
        } else {
          throw new Error('Repeat requires selected students or a class filter');
        }
        return bulkRepeat(user.schoolId, payload).then((result) => {
          if (!result.ok) throw result.error;
          success(`${formatCount(result.result.summary?.repeated || 0)} students marked as repeating`);
          selection.clear();
          refresh();
          return result.result;
        });
      },
    }),
    [success, selection, refresh, user?.schoolId]
  );

  const onTransferOut = async (payload) => {
    const student = transferringOut;
    await transferOut(student._id || student.id, payload);
    success(`${student.studentName} transferred out to ${payload.destinationInstitution}`);
    setTransferringOut(null);
    refresh();
  };

  const onPromote = async (student) => {
    setPromoting(student);
    try {
      await promoteStudent(student._id || student.id, {});
      success(`${student.studentName} promoted`);
      setPromoting(null);
      refresh();
    } catch (err) {
      setPromoting(null);
      errorToast(err.message);
    }
  };

  const onMarkRepeating = async (student) => {
    setRepeating(student);
    try {
      await markRepeating(student._id || student.id, { repeatReason: 'ACADEMIC' });
      success(`${student.studentName} marked as repeating`);
      setRepeating(null);
      refresh();
    } catch (err) {
      setRepeating(null);
      errorToast(err.message);
    }
  };

  const onClearRepeating = async (student) => {
    const reason = window.prompt(
      `Clear the repeat flag for ${student.studentName}?\n\nA reason is required and is recorded in the audit trail.`
    );
    if (!reason || reason.trim().length < 3) return;
    try {
      await clearRepeating(student._id || student.id, reason.trim());
      success(`${student.studentName} is no longer marked as repeating`);
      setRepeating(null);
      refresh();
    } catch (err) {
      errorToast(err.message);
    }
  };

  const onGraduate = async (student) => {
    const graduationDate = window.prompt(
      `Graduate ${student.studentName}?\n\nEnter graduation date (YYYY-MM-DD) or leave blank for today:`
    );
    if (graduationDate === null) return; // user cancelled
    const date = graduationDate?.trim() ? new Date(graduationDate.trim()) : new Date();
    if (isNaN(date.getTime())) {
      errorToast('Invalid date format. Use YYYY-MM-DD.');
      return;
    }
    const type = window.prompt(
      'Graduation type:\n1. STANDARD\n2. EARLY\n3. HONORARY\n4. DEFERRED\n\nEnter number (1-4) or leave blank for STANDARD:'
    );
    const typeMap = { '1': 'STANDARD', '2': 'EARLY', '3': 'HONORARY', '4': 'DEFERRED' };
    const graduationType = typeMap[type?.trim()] || 'STANDARD';
    setPromoting(student);
    try {
      await graduateStudent(student._id || student.id, { graduationDate: date, graduationType });
      success(`${student.studentName} graduated`);
      setPromoting(null);
      refresh();
    } catch (err) {
      setPromoting(null);
      errorToast(err.message);
    }
  };

  const onBulkError = (err) => {
    // `details` carries the refusal list for an outstanding-balance archive.
    const refused = err?.details?.errors?.length;
    if (refused) {
      warning(
        `${formatCount(refused)} students have an outstanding balance and were not archived. Open the list to see who.`
      );
      return;
    }
    errorToast(err?.message || 'That bulk action could not be completed.');
  };

  if (tab === 'id-cards') {
    return (
      <>
        <PageHeader
          eyebrow="Students"
          title="ID card print studio"
          description="Print-ready CR80 student cards, generated from your school's own record."
        />
        <ModuleTabs items={TABS} value={tab} onChange={setTab} ariaLabel="Students sections" />
        <IdCardPrintStudio schoolId={user?.schoolId} school={school} classes={classes} />
      </>
    );
  }

  if (tab === 'promotions') {
    // The school has not arrived yet, so `classes` is still empty. Rendering
    // the tab now would show "this school has no classes" — a confident,
    // wrong statement that a loading state would have avoided, and one a bursar
    // could act on. Wait for the school before saying anything about it.
    if (!school && !schoolError) {
      return (
        <>
          <PageHeader
            eyebrow="Students"
            title="Promotions & Graduation"
            description="Move every class to the next one, hold individual students back, and graduate the final-year cohort."
          />
          <ModuleTabs items={TABS} value={tab} onChange={setTab} ariaLabel="Students sections" />
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200/60" aria-busy="true" />
        </>
      );
    }

    return (
      <>
        <PageHeader
          eyebrow="Students"
          title="Promotions & Graduation"
          description="Move every class to the next one, hold individual students back, and graduate the final-year cohort."
        />
        <ModuleTabs items={TABS} value={tab} onChange={setTab} ariaLabel="Students sections" />
        <PromotionsTab
          schoolId={user?.schoolId}
          classes={classes}
          onRosterChanged={refresh}
        />
      </>
    );
  }

  if (tab === 'import') {
    return (
      <>
        <PageHeader
          eyebrow="Students"
          title="Students & Fee Roster"
          description="Bring a whole class in at once, or add them one at a time."
        />
        <ModuleTabs items={TABS} value={tab} onChange={setTab} ariaLabel="Students sections" />
        <ImportTab
          school={school}
          onImported={() => {
            refresh();
            setTab('roster');
          }}
        />
      </>
    );
  }

  if (tab === 'alumni' || tab === 'cohorts') {
    return (
      <>
        <PageHeader
          eyebrow="Students"
          title="Students & Fee Roster"
          description="Students who have graduated, and the cohorts they left with."
        />
        <ModuleTabs items={TABS} value={tab} onChange={setTab} ariaLabel="Students sections" />
        {tab === 'alumni' ? <AlumniTab schoolId={user?.schoolId} /> : <CohortsTab schoolId={user?.schoolId} />}
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Students"
        title="Students & Fee Roster"
        description={
          meta?.total
            ? `Showing ${formatCount(meta.total)} ${meta.total === 1 ? 'student' : 'students'} on the roster.`
            : 'Everyone on the roster, and every change their record can go through.'
        }
        actions={
          <>
            <button
              type="button"
              onClick={onExport}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-extrabold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export Roster
            </button>
            <button
              type="button"
              onClick={onAddStudent}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-[13px] font-extrabold text-white shadow-lift transition-colors hover:bg-brand-800"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Add New Student
            </button>
            <button
              type="button"
              onClick={() => setQuickPromotionOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-extrabold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              Promote / Repeat
            </button>
            <button
              type="button"
              onClick={() => setShsTransferOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-extrabold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              Transfer to SHS
            </button>
          </>
        }
      />

      <ModuleTabs items={TABS} value={tab} onChange={setTab} ariaLabel="Students sections" />

      <RosterKpiRow stats={stats} loading={statsLoading} />

      {/* Said on the page, not only in a tooltip: with no class list, Add Student
          is unavailable, and a disabled button with a hover-only explanation is
          a dead end for anyone on a touch device. Both banners now offer the fix
          inline instead of pointing at a Settings page that does not exist. */}
      {schoolError && (
        <div className="mb-4 flex flex-wrap items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p className="flex-1 text-[13px] font-semibold text-amber-900">
            <span className="font-extrabold">Your class list could not be loaded.</span> {schoolError}{' '}
            Adding a student needs it, because a student must be in a class your school
            defines.
          </p>
        </div>
      )}

      {school && !schoolError && !classes.length && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <CircleAlert className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <p className="flex-1 text-[13px] font-semibold text-slate-600">
            This school has no classes yet, so students cannot be added or promoted. Add
            your class list to get started.
          </p>
          <button
            type="button"
            onClick={() => setEditingClasses(true)}
            className="rounded-lg border border-brand-700 px-3 py-1.5 text-[12px] font-extrabold text-brand-700 transition-colors hover:bg-brand-50"
          >
            Set up classes
          </button>
        </div>
      )}

      <RosterFilterBar
        filters={filters}
        setFilter={setFilter}
        clearFilters={clearFilters}
        hasFilters={hasFilters}
        classes={classes}
      />

      <StudentTable
        rows={rows}
        loading={loading}
        error={error}
        meta={meta}
        filters={filters}
        hasFilters={hasFilters}
        selection={selection}
        onSort={(patch) => setFilter(patch)}
        onPageChange={(page) => setFilter({ page }, { resetPage: false })}
        onPerPageChange={(perPage) => setFilter({ perPage })}
        onOpenProfile={(student) => setProfileId(student._id || student.id)}
        onEdit={(student) => setEditing(student)}
        onClearFilters={clearFilters}
        onMessage={onMessage}
        onRegeneratePayLink={onRegeneratePayLink}
        onTransferOut={setTransferringOut}
        onPromote={onPromote}
        onMarkRepeating={onMarkRepeating}
        onClearRepeating={onClearRepeating}
        onGraduate={onGraduate}
        classes={classes}
        promoting={promoting}
        repeating={repeating}
      />

      <BulkActionBar selection={selection} onDone={bulkHandlers} onError={onBulkError} />

      <StudentProfileDrawer
        open={Boolean(profileId)}
        studentId={profileId}
        onClose={() => setProfileId(null)}
      />

      <ClassListEditor
        open={editingClasses}
        schoolId={user?.schoolId}
        classes={classes}
        onClose={() => setEditingClasses(false)}
        onSaved={onClassesSaved}
      />

      <StudentForm
        open={creating}
        classes={classes}
        onClose={() => setCreating(false)}
        onSaved={onSaved}
      />

      <StudentForm
        open={Boolean(editing)}
        student={editing}
        classes={classes}
        onClose={() => setEditing(null)}
        onSaved={onSaved}
      />

      <TransferOutDialog
        open={Boolean(transferringOut)}
        student={transferringOut}
        onClose={() => setTransferringOut(null)}
        onConfirm={onTransferOut}
      />

      <QuickPromotionDialog
        open={quickPromotionOpen}
        classes={classes}
        schoolId={user?.schoolId}
        onClose={() => setQuickPromotionOpen(false)}
        onConfirm={async (payload) => {
          setQuickPromotionBusy(true);
          try {
            if (payload.action === 'promote') {
              if (payload.studentIds) {
                const result = await bulkPromote(schoolId || user.schoolId, { studentIds: payload.studentIds });
                success(`${result.summary.promoted} students promoted`);
              } else if (payload.classNames) {
                const result = await bulkPromote(schoolId || user.schoolId, { classNames: payload.classNames });
                success(`${result.summary.promoted} students promoted`);
              }
            } else if (payload.action === 'repeat') {
              if (payload.studentIds) {
                const result = await bulkRepeat(schoolId || user.schoolId, { studentIds: payload.studentIds, repeatReason: payload.repeatReason || 'ACADEMIC' });
                success(`${result.summary.repeated} students marked as repeating`);
              } else if (payload.classNames) {
                const result = await bulkRepeat(schoolId || user.schoolId, { classNames: payload.classNames, repeatReason: payload.repeatReason || 'ACADEMIC' });
                success(`${result.summary.repeated} students marked as repeating`);
              }
            }
            setQuickPromotionOpen(false);
            refresh();
          } catch (err) {
            errorToast(err.message);
          } finally {
            setQuickPromotionBusy(false);
          }
        }}
        busy={quickPromotionBusy}
      />

      <TransferSHSDialog
        open={shsTransferOpen}
        classes={classes}
        schoolId={user?.schoolId}
        onClose={() => setShsTransferOpen(false)}
        onConfirm={async (payload) => {
          setShsTransferBusy(true);
          try {
            if (payload.studentIds) {
              const result = await bulkTransferSHS(user.schoolId, payload);
              success(`${result.summary.transferred} students transferred to SHS`);
            } else if (payload.classNames) {
              const result = await bulkTransferSHS(user.schoolId, payload);
              success(`${result.summary.transferred} students transferred to SHS`);
            }
            setShsTransferOpen(false);
            refresh();
          } catch (err) {
            errorToast(err.message);
          } finally {
            setShsTransferBusy(false);
          }
        }}
        busy={shsTransferBusy}
      />

      <Modal
        open={messageDialogOpen}
        onClose={() => setMessageDialogOpen(false)}
        title="Send Reminder"
        description="Edit the message before sending it to the parent."
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMessageDialogOpen(false)}
              disabled={messageLoading}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSendMessage}
              disabled={messageLoading || !messageBody.trim()}
              className="rounded-xl bg-brand-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-50 disabled:pointer-events-none"
            >
              {messageLoading ? 'Sending…' : 'Send'}
            </button>
          </div>
        }
      >
        <textarea
          value={messageBody}
          onChange={(e) => setMessageBody(e.target.value)}
          rows={8}
          placeholder="Dear {parentName}, {studentName} owes GHC {balance}…"
          className="w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-[13px] font-medium leading-relaxed text-ink placeholder:font-normal placeholder:text-slate-400 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/30"
        />
      </Modal>
    </>
  );
};

export default Students;
