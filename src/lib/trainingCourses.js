/**
 * Shared Face-to-Face Training Matrix Course Definitions & Status Flagging Helpers
 * Matches the exact Face-to-Face Training Matrix spreadsheet columns (C-V).
 */

export const FACE_TO_FACE_COURSES = [
  {
    key: 'MANUAL_HANDLING',
    name: 'Manual Handling',
    frequency: 'ANNUAL',
    frequencyLabel: 'ANNUAL',
    renewalMonths: 12,
  },
  {
    key: 'FIRE_SAFETY',
    name: 'Fire Safety',
    frequency: 'ANNUAL',
    frequencyLabel: 'ANNUAL',
    renewalMonths: 12,
  },
  {
    key: 'BASIC_FIRST_AID',
    name: 'Basic First Aid',
    frequency: 'ANNUAL',
    frequencyLabel: 'ANNUAL',
    renewalMonths: 12,
  },
  {
    key: 'PBS',
    name: 'PBS',
    frequency: 'ANNUAL',
    frequencyLabel: 'ANNUAL',
    renewalMonths: 12,
  },
  {
    key: 'MEDICATION_COMPETENCY',
    name: 'Medication Competency',
    frequency: 'ANNUAL',
    frequencyLabel: 'ANNUAL',
    renewalMonths: 12,
  },
  {
    key: 'FIRE_WARDEN',
    name: 'Fire Warden',
    frequency: 'ANNUAL',
    frequencyLabel: 'ANNUAL',
    renewalMonths: 12,
  },
  {
    key: 'AUTISM_AND_LD',
    name: 'Autism and LD',
    frequency: 'ANNUAL',
    frequencyLabel: 'ANNUAL',
    renewalMonths: 12,
  },
  {
    key: 'CPI',
    name: 'CPI',
    frequency: 'ANNUAL',
    frequencyLabel: 'ANNUAL',
    renewalMonths: 12,
  },
  {
    key: 'OLIVER_MCGOWAN_TIER_2',
    name: 'Oliver McGowan Tier 2',
    frequency: 'ONCE',
    frequencyLabel: 'ONCE',
    renewalMonths: null,
  },
  {
    key: 'MENTAL_HEALTH_FIRST_AID',
    name: 'Mental Health First Aid',
    frequency: 'AS_REQUIRED',
    frequencyLabel: 'AS REQUIRED',
    renewalMonths: null,
  },
];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function getCourseByKey(key) {
  return FACE_TO_FACE_COURSES.find((c) => c.key === key) || null;
}

/**
 * Compute default next due date (+1 year for ANNUAL courses)
 */
export function computeAutoNextDueDate(courseKey, lastCompletedDateStr) {
  if (!lastCompletedDateStr) return null;
  const course = getCourseByKey(courseKey);
  if (!course || !course.renewalMonths) return null;
  const d = new Date(lastCompletedDateStr);
  if (isNaN(d.getTime())) return null;
  const next = new Date(d);
  next.setMonth(next.getMonth() + course.renewalMonths);
  return next;
}

/**
 * Evaluate Face-to-Face Training Status for flagging Due Soon (<=30 days) and Expired/Overdue
 * Returns: { status: 'na' | 'expired' | 'due_soon' | 'valid' | 'not_recorded', label, shortLabel, badge, cellBg, daysRemaining, nextDueDate }
 */
export function getTrainingRecordStatus(record, course) {
  if (record?.isNotApplicable) {
    return {
      status: 'na',
      label: 'N/A',
      shortLabel: 'N/A',
      badge: 'bg-gray-100 text-gray-600 border-gray-200',
      cellBg: 'bg-gray-50 text-gray-500',
      daysRemaining: null,
      nextDueDate: null,
    };
  }

  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Determine effective Next Due Date
  let effectiveDue = null;
  if (record?.nextDueDate) {
    const parsed = new Date(record.nextDueDate);
    if (!isNaN(parsed.getTime())) effectiveDue = parsed;
  } else if (record?.lastCompletedDate && course?.renewalMonths) {
    effectiveDue = computeAutoNextDueDate(course.key, record.lastCompletedDate);
  }

  if (effectiveDue) {
    const dueMidnight = new Date(
      effectiveDue.getFullYear(),
      effectiveDue.getMonth(),
      effectiveDue.getDate()
    );
    const daysRemaining = Math.ceil(
      (dueMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (daysRemaining < 0) {
      return {
        status: 'expired',
        label: `Over Due (${Math.abs(daysRemaining)}d ago)`,
        shortLabel: 'Over Due',
        badge: 'bg-red-600 text-white border-red-700 font-bold',
        cellBg: 'bg-red-600 text-white font-bold',
        daysRemaining,
        nextDueDate: effectiveDue,
      };
    }

    if (daysRemaining <= 30) {
      return {
        status: 'due_soon',
        label: daysRemaining === 0 ? 'Due Today' : `Due in ${daysRemaining}d`,
        shortLabel: daysRemaining === 0 ? 'Due Today' : `Due ${daysRemaining}d`,
        badge: 'bg-amber-100 text-amber-900 border-amber-300 font-bold',
        cellBg: 'bg-amber-100 text-amber-900 font-bold',
        daysRemaining,
        nextDueDate: effectiveDue,
      };
    }

    return {
      status: 'valid',
      label: 'In Date',
      shortLabel: effectiveDue.toLocaleDateString('en-GB'),
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold',
      cellBg: 'bg-emerald-50/70 text-emerald-800 font-medium',
      daysRemaining,
      nextDueDate: effectiveDue,
    };
  }

  // Completed ONCE or AS_REQUIRED without expiry
  if (record?.lastCompletedDate) {
    return {
      status: 'valid',
      label: course?.frequency === 'ONCE' ? 'Completed (Once)' : 'Completed',
      shortLabel: course?.frequency === 'ONCE' ? 'Completed' : 'Recorded',
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold',
      cellBg: 'bg-emerald-50/70 text-emerald-800 font-medium',
      daysRemaining: null,
      nextDueDate: null,
    };
  }

  // Nothing recorded yet
  return {
    status: 'not_recorded',
    label: course?.frequency === 'AS_REQUIRED' ? 'As Required' : 'Not Recorded',
    shortLabel: '—',
    badge: 'bg-slate-100 text-slate-500 border-slate-200',
    cellBg: 'bg-white text-gray-400',
    daysRemaining: null,
    nextDueDate: null,
  };
}
