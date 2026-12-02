import { prisma } from './prisma';
import { get52WeeksForYear } from './financialWeekUtils';

/**
 * Synchronises Care Plan Funding directly into Service User Finances (profile & 52-week ledger)
 * in real time and retrospectively.
 *
 * @param {number} serviceSeekerId
 * @param {object} options - { retrospective: boolean, targetYear: number }
 */
export async function syncFundingToFinances(serviceSeekerId, options = {}) {
  const targetYear = options.targetYear || new Date().getFullYear() || 2026;
  const retrospective = options.retrospective !== false; // default true

  // 1. Fetch all funding schedules for service seeker
  const fundings = await prisma.serviceSeekerFunding.findMany({
    where: { serviceSeekerId },
    include: { fundingSource: true },
    orderBy: [
      { startDate: 'desc' },
      { createdAt: 'desc' }
    ]
  });

  // Current active schedule (or latest created)
  const currentFunding = fundings.find(f => f.isCurrent && f.status !== 'STOPPED') || fundings[0] || null;

  // 2. Fetch or create Financial Profile
  let profile = await prisma.serviceUserFinancialProfile.findUnique({
    where: { serviceSeekerId }
  });

  const hoursPerDay = currentFunding ? (parseFloat(currentFunding.hoursPerDay) || 0) : 0;
  const hourlyRate = currentFunding ? (parseFloat(currentFunding.hourlyRate) || 0) : 0;
  const hasSleepingNight = currentFunding ? Boolean(currentFunding.hasSleepingNight) : false;
  const sleepingNightRate = currentFunding ? (parseFloat(currentFunding.sleepingNightRate) || 0) : 0;

  const costPerWeek = hoursPerDay * hourlyRate * 7;
  const nightCostPerWeek = hasSleepingNight ? sleepingNightRate * 7 : 0;
  const totalWeeklySupport = costPerWeek + nightCostPerWeek;

  const status = currentFunding?.status || 'ACTIVE';
  const holdReason = currentFunding?.holdReason || null;
  const holdStartDate = currentFunding?.holdStartDate ? new Date(currentFunding.holdStartDate) : null;
  const holdEndDate = currentFunding?.holdEndDate ? new Date(currentFunding.holdEndDate) : null;
  const responsibility = currentFunding?.fundingSource?.name || 'Local Authority';

  if (!profile) {
    const seeker = await prisma.serviceSeeker.findUnique({
      where: { id: serviceSeekerId },
      include: { admission: true }
    });

    profile = await prisma.serviceUserFinancialProfile.create({
      data: {
        serviceSeekerId,
        property: seeker?.address || '',
        movedInDate: seeker?.admission?.startDate ? new Date(seeker.admission.startDate) : null,
        rentAmount: 0,
        rentFrequency: 'PCM',
        rentPaymentResponsibility: 'Housing Benefit',
        utilitiesPerWeek: 0,
        utilitiesPaymentResponsibility: 'Service User',
        supportHoursPerDay: hoursPerDay,
        costPerHour: hourlyRate,
        costPerWeek: costPerWeek,
        sleepingNight: hasSleepingNight,
        costPerNight: sleepingNightRate,
        nightCostPerWeek: nightCostPerWeek,
        supportPaymentResponsibility: responsibility,
        fundingPaymentStatus: status,
        paymentHoldReason: holdReason,
        paymentHoldStartDate: holdStartDate,
        paymentHoldEndDate: holdEndDate,
        rentCarriedForward: 0,
        utilitiesCarriedForward: 0,
        supportCarriedForward: 0,
        comments: ''
      }
    });
  } else {
    profile = await prisma.serviceUserFinancialProfile.update({
      where: { id: profile.id },
      data: {
        supportHoursPerDay: hoursPerDay,
        costPerHour: hourlyRate,
        costPerWeek: costPerWeek,
        sleepingNight: hasSleepingNight,
        costPerNight: sleepingNightRate,
        nightCostPerWeek: nightCostPerWeek,
        supportPaymentResponsibility: responsibility,
        fundingPaymentStatus: status,
        paymentHoldReason: holdReason,
        paymentHoldStartDate: holdStartDate,
        paymentHoldEndDate: holdEndDate,
        rentFrequency: profile.rentFrequency || 'PCM'
      }
    });
  }

  // 3. Ensure 52-week ledgers exist for targetYear
  let ledgers = await prisma.serviceUserWeeklyLedger.findMany({
    where: {
      profileId: profile.id,
      year: targetYear
    },
    orderBy: { weekNumber: 'asc' }
  });

  if (ledgers.length === 0) {
    const generatedWeeks = get52WeeksForYear(targetYear);
    const defaultRentWeekly = profile.rentAmount ? Math.round(((profile.rentAmount * 12) / 52) * 100) / 100 : 0;
    const defaultUtilities = profile.utilitiesPerWeek || 0;

    await prisma.serviceUserWeeklyLedger.createMany({
      data: generatedWeeks.map(w => ({
        profileId: profile.id,
        serviceSeekerId,
        year: targetYear,
        weekNumber: w.weekNumber,
        monthName: w.monthName,
        weekStartDate: new Date(w.date),
        supportDue: 0,
        supportPaid: 0,
        utilitiesDue: defaultUtilities,
        utilitiesPaid: 0,
        rentDue: defaultRentWeekly,
        rentPaid: 0,
        notes: null
      }))
    });

    ledgers = await prisma.serviceUserWeeklyLedger.findMany({
      where: {
        profileId: profile.id,
        year: targetYear
      },
      orderBy: { weekNumber: 'asc' }
    });
  }

  // 4. Update weekly ledgers based on active, on-hold, or stopped funding schedules
  // If retrospective is false, only update from current week onwards.
  const now = new Date();
  const currentWeekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  for (const ledger of ledgers) {
    const weekStart = new Date(ledger.weekStartDate);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6); // Sunday

    if (!retrospective && weekEnd < currentWeekStart) {
      continue; // skip historical weeks if not retrospective
    }

    // Determine applicable funding schedule for this specific week
    // A schedule covers a week if weekEnd >= fStart (or no fStart) and weekStart <= fEnd (or no fEnd)
    let applicableFunding = null;
    for (const f of fundings) {
      const fStart = f.startDate ? new Date(f.startDate) : null;
      const fEnd = f.endDate ? new Date(f.endDate) : null;

      if (fStart && weekEnd < fStart) continue; // Week is before this schedule started
      if (fEnd && weekStart > fEnd) continue; // Week is after this schedule stopped

      applicableFunding = f;
      break; // Found matching schedule (ordered by startDate desc)
    }

    let calculatedSupportDue = 0;
    let ledgerNote = ledger.notes || null;

    if (!applicableFunding) {
      // No funding schedule covers this week (either before funding began or after funding was stopped)
      const latestStopped = fundings.find(f => f.status === 'STOPPED' && f.endDate && weekStart > new Date(f.endDate));
      calculatedSupportDue = 0;
      if (latestStopped) {
        ledgerNote = 'Funding Stopped';
      } else if (ledgerNote && (ledgerNote.startsWith('Payment Held') || ledgerNote === 'Funding Stopped')) {
        ledgerNote = null;
      }
    } else {
      const fHours = parseFloat(applicableFunding.hoursPerDay) || 0;
      const fRate = parseFloat(applicableFunding.hourlyRate) || 0;
      const fSleep = Boolean(applicableFunding.hasSleepingNight);
      const fSleepRate = parseFloat(applicableFunding.sleepingNightRate) || 0;
      const fWeeklyVal = (fHours * fRate * 7) + (fSleep ? fSleepRate * 7 : 0);

      // A stopped schedule with an endDate was ACTIVE during startDate..endDate, and only stopped after endDate.
      const isStoppedForWeek =
        (applicableFunding.endDate && weekStart > new Date(applicableFunding.endDate)) ||
        (applicableFunding.status === 'STOPPED' && !applicableFunding.endDate);

      // Check if on hold during this week
      let isHeld = applicableFunding.status === 'ON_HOLD';
      if (applicableFunding.holdStartDate) {
        const hStart = new Date(applicableFunding.holdStartDate);
        const hEnd = applicableFunding.holdEndDate ? new Date(applicableFunding.holdEndDate) : null;
        if (weekEnd < hStart) {
          isHeld = false; // Hold has not started yet for this week
        } else if (hEnd && weekStart > hEnd) {
          isHeld = false; // Hold has ended before this week
        } else {
          isHeld = true;
        }
      }

      if (isStoppedForWeek) {
        calculatedSupportDue = 0;
        if (!ledgerNote) ledgerNote = 'Funding Stopped';
      } else if (isHeld) {
        calculatedSupportDue = 0; // Payment held!
        const reasonText = applicableFunding.holdReason ? `Payment Held: ${applicableFunding.holdReason}` : 'Payment Held (Hospital Admission)';
        ledgerNote = reasonText;
      } else {
        calculatedSupportDue = fWeeklyVal;
        if (ledgerNote && (ledgerNote.startsWith('Payment Held') || ledgerNote === 'Funding Stopped')) {
          ledgerNote = null; // Cleared hold/stop
        }
      }
    }

    await prisma.serviceUserWeeklyLedger.update({
      where: { id: ledger.id },
      data: {
        supportDue: Math.round(calculatedSupportDue * 100) / 100,
        notes: ledgerNote
      }
    });
  }

  // 5. Recalculate PnL Monthly incoming fees in real time
  try {
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    for (let m = 0; m < 12; m++) {
      const monthNum = m + 1;
      const mName = months[m];
      const periodCode = `${targetYear}-${String(monthNum).padStart(2, '0')}`;

      // Sum all supportDue + utilitiesDue + rentDue for that month
      const monthLedgers = await prisma.serviceUserWeeklyLedger.findMany({
        where: {
          year: targetYear,
          monthName: mName
        }
      });

      const totalFees = monthLedgers.reduce((sum, l) => sum + (l.supportDue || 0), 0);
      const totalUtilities = monthLedgers.reduce((sum, l) => sum + (l.utilitiesDue || 0), 0);
      const totalRent = monthLedgers.reduce((sum, l) => sum + (l.rentDue || 0), 0);
      const totalIncoming = totalFees + totalUtilities + totalRent;

      const existingPnl = await prisma.pnlMonthlyRecord.findUnique({
        where: { periodCode }
      });

      if (existingPnl) {
        await prisma.pnlMonthlyRecord.update({
          where: { periodCode },
          data: {
            fees: Math.round(totalFees * 100) / 100,
            utilities: Math.round(totalUtilities * 100) / 100,
            rentPayments: Math.round(totalRent * 100) / 100,
            totalIncoming: Math.round(totalIncoming * 100) / 100,
            ebitdarm: Math.round((totalIncoming - (existingPnl.totalOutgoings || 0)) * 100) / 100
          }
        });
      }
    }
  } catch (pnlErr) {
    console.error('PnL monthly update error (non-fatal):', pnlErr);
  }

  return {
    success: true,
    profileId: profile.id,
    serviceSeekerId,
    totalWeeklySupport,
    fundingStatus: status
  };
}

