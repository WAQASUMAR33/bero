'use server';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import jwt from 'jsonwebtoken';
import { syncFundingToFinances } from '@/lib/fundingFinanceSync';

function verifyAuth(request) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
  } catch {
    return null;
  }
}

export async function GET(request, { params }) {
  try {
    if (!verifyAuth(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const resolvedParams = await params;
    const serviceSeekerId = parseInt(resolvedParams.id, 10);
    if (Number.isNaN(serviceSeekerId)) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });

    const rows = await prisma.serviceSeekerFunding.findMany({
      where: { serviceSeekerId },
      include: { fundingSource: true },
      orderBy: [
        { isCurrent: 'desc' },
        { startDate: 'desc' },
        { createdAt: 'desc' }
      ],
    });

    // Also get financial profile current status
    const profile = await prisma.serviceUserFinancialProfile.findUnique({
      where: { serviceSeekerId },
      select: {
        fundingPaymentStatus: true,
        paymentHoldReason: true,
        paymentHoldStartDate: true,
        paymentHoldEndDate: true,
        supportHoursPerDay: true,
        costPerHour: true,
        costPerWeek: true,
        sleepingNight: true,
        costPerNight: true,
        nightCostPerWeek: true,
        rentAmount: true,
        rentFrequency: true,
      }
    });

    return NextResponse.json({
      success: true,
      fundings: rows || [],
      profile: profile || null
    }, { status: 200 });
  } catch (e) {
    console.error('GET funding error:', e);
    return NextResponse.json({ error: 'Failed to fetch funding' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    if (!verifyAuth(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const resolvedParams = await params;
    const serviceSeekerId = parseInt(resolvedParams.id, 10);
    if (Number.isNaN(serviceSeekerId)) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });

    const body = await request.json();

    // If new funding is marked current or active, deactivate older ones as current
    const isCurrent = body.isCurrent !== false;
    if (isCurrent) {
      await prisma.serviceSeekerFunding.updateMany({
        where: { serviceSeekerId },
        data: { isCurrent: false }
      });
    }

    const created = await prisma.serviceSeekerFunding.create({
      data: {
        serviceSeekerId,
        fundingSourceId: parseInt(body.fundingSourceId, 10),
        percentageSplit: body.percentageSplit ? parseFloat(body.percentageSplit) : null,
        contractNumber: body.contractNumber?.trim() || null,
        typeOfService: body.typeOfService?.trim() || null,
        costNotes: body.costNotes?.trim() || null,
        paymentType: body.paymentType === 'PER_SHIFT' ? 'PER_SHIFT' : 'BY_PERCENTAGE_SPENT',

        // Hourly, Daily, and Sleeping Night rates
        hourlyRate: body.hourlyRate !== undefined ? (parseFloat(body.hourlyRate) || 0) : 0,
        hoursPerDay: body.hoursPerDay !== undefined ? (parseFloat(body.hoursPerDay) || 0) : 0,
        hasSleepingNight: body.hasSleepingNight === true || body.hasSleepingNight === 'true' || body.hasSleepingNight === 'Yes',
        sleepingNightRate: body.sleepingNightRate !== undefined ? (parseFloat(body.sleepingNightRate) || 0) : 0,

        // Status & Dates
        status: body.status || 'ACTIVE',
        startDate: body.startDate ? new Date(body.startDate) : new Date(),
        endDate: body.endDate ? new Date(body.endDate) : null,
        holdReason: body.holdReason?.trim() || null,
        holdStartDate: body.holdStartDate ? new Date(body.holdStartDate) : null,
        holdEndDate: body.holdEndDate ? new Date(body.holdEndDate) : null,
        isCurrent: isCurrent,
      },
      include: { fundingSource: true },
    });

    // Real-time & Retrospective sync straight into service user finances
    if (body.syncFinances !== false) {
      try {
        await syncFundingToFinances(serviceSeekerId, {
          retrospective: body.retrospective !== false,
          targetYear: body.year || new Date().getFullYear() || 2026
        });
      } catch (syncErr) {
        console.error('Real-time finance sync warning:', syncErr);
      }
    }

    return NextResponse.json({ success: true, funding: created }, { status: 201 });
  } catch (e) {
    console.error('POST funding error:', e);
    return NextResponse.json({ error: 'Failed to create funding: ' + e.message }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    if (!verifyAuth(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const resolvedParams = await params;
    const serviceSeekerId = parseInt(resolvedParams.id, 10);
    if (Number.isNaN(serviceSeekerId)) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });

    const body = await request.json();

    // 1. Action: Manual / On-Demand Sync
    if (body.action === 'sync') {
      const syncResult = await syncFundingToFinances(serviceSeekerId, {
        retrospective: body.retrospective !== false,
        targetYear: body.year || new Date().getFullYear() || 2026
      });
      return NextResponse.json({ success: true, message: 'Finances synced successfully.', syncResult }, { status: 200 });
    }

    // 2. Action: Hold Payment (e.g. hospital admission)
    if (body.action === 'hold') {
      if (!body.id) return NextResponse.json({ error: 'Funding ID required' }, { status: 400 });

      const updated = await prisma.serviceSeekerFunding.update({
        where: { id: parseInt(body.id, 10) },
        data: {
          status: 'ON_HOLD',
          holdReason: body.holdReason?.trim() || 'Hospital Admission',
          holdStartDate: body.holdStartDate ? new Date(body.holdStartDate) : new Date(),
          holdEndDate: body.holdEndDate ? new Date(body.holdEndDate) : null,
        },
        include: { fundingSource: true }
      });

      // Feed directly into finances in real time and retrospectively
      await syncFundingToFinances(serviceSeekerId, {
        retrospective: true,
        targetYear: body.year || new Date().getFullYear() || 2026
      });

      return NextResponse.json({
        success: true,
        message: `Payment successfully put on hold (${updated.holdReason}). Finances updated in real time.`,
        funding: updated
      }, { status: 200 });
    }

    // 3. Action: Resume Payment
    if (body.action === 'resume') {
      if (!body.id) return NextResponse.json({ error: 'Funding ID required' }, { status: 400 });

      const resumeDate = body.resumeDate ? new Date(body.resumeDate) : new Date();

      const updated = await prisma.serviceSeekerFunding.update({
        where: { id: parseInt(body.id, 10) },
        data: {
          status: 'ACTIVE',
          holdEndDate: resumeDate,
        },
        include: { fundingSource: true }
      });

      // Update finances in real time
      await syncFundingToFinances(serviceSeekerId, {
        retrospective: true,
        targetYear: body.year || new Date().getFullYear() || 2026
      });

      return NextResponse.json({
        success: true,
        message: 'Payment resumed. Finances updated in real time.',
        funding: updated
      }, { status: 200 });
    }

    // 4. Action: Stop Current Payment and Add a New One (for change in funded hours)
    if (body.action === 'stop_and_new') {
      if (!body.id) return NextResponse.json({ error: 'Existing funding ID required' }, { status: 400 });

      const stopDate = body.stopDate ? new Date(body.stopDate) : new Date();

      // 4a. Stop existing schedule
      const stopped = await prisma.serviceSeekerFunding.update({
        where: { id: parseInt(body.id, 10) },
        data: {
          status: 'STOPPED',
          endDate: stopDate,
          isCurrent: false,
        }
      });

      // 4b. Deactivate all others as current
      await prisma.serviceSeekerFunding.updateMany({
        where: { serviceSeekerId },
        data: { isCurrent: false }
      });

      // 4c. Create new funding schedule
      const newSchedule = await prisma.serviceSeekerFunding.create({
        data: {
          serviceSeekerId,
          fundingSourceId: parseInt(body.newFundingSourceId || stopped.fundingSourceId, 10),
          percentageSplit: body.newPercentageSplit !== undefined ? parseFloat(body.newPercentageSplit) : stopped.percentageSplit,
          contractNumber: body.newContractNumber?.trim() || stopped.contractNumber,
          typeOfService: body.newTypeOfService?.trim() || stopped.typeOfService,
          costNotes: body.newCostNotes?.trim() || `Hours changed from previous schedule #${stopped.id}`,
          paymentType: body.newPaymentType || stopped.paymentType,

          hourlyRate: body.newHourlyRate !== undefined ? (parseFloat(body.newHourlyRate) || 0) : (stopped.hourlyRate || 0),
          hoursPerDay: body.newHoursPerDay !== undefined ? (parseFloat(body.newHoursPerDay) || 0) : (stopped.hoursPerDay || 0),
          hasSleepingNight: body.newHasSleepingNight !== undefined
            ? (body.newHasSleepingNight === true || body.newHasSleepingNight === 'Yes')
            : stopped.hasSleepingNight,
          sleepingNightRate: body.newSleepingNightRate !== undefined ? (parseFloat(body.newSleepingNightRate) || 0) : (stopped.sleepingNightRate || 0),

          status: 'ACTIVE',
          startDate: body.newStartDate ? new Date(body.newStartDate) : stopDate,
          endDate: null,
          isCurrent: true,
        },
        include: { fundingSource: true }
      });

      // Feed directly into finances in real time and retrospectively
      await syncFundingToFinances(serviceSeekerId, {
        retrospective: body.retrospective !== false,
        targetYear: body.year || new Date().getFullYear() || 2026
      });

      return NextResponse.json({
        success: true,
        message: 'Previous payment stopped and new funded hours activated. Finances updated in real time.',
        stoppedFunding: stopped,
        newFunding: newSchedule
      }, { status: 200 });
    }

    // 5. Action: Stop Payment (only)
    if (body.action === 'stop') {
      if (!body.id) return NextResponse.json({ error: 'Funding ID required' }, { status: 400 });

      const stopDate = body.endDate ? new Date(body.endDate) : new Date();

      const stopped = await prisma.serviceSeekerFunding.update({
        where: { id: parseInt(body.id, 10) },
        data: {
          status: 'STOPPED',
          endDate: stopDate,
          isCurrent: false,
        },
        include: { fundingSource: true }
      });

      await syncFundingToFinances(serviceSeekerId, {
        retrospective: true,
        targetYear: body.year || new Date().getFullYear() || 2026
      });

      return NextResponse.json({
        success: true,
        message: 'Funding schedule stopped. Finances updated in real time.',
        funding: stopped
      }, { status: 200 });
    }

    // 6. Normal Edit
    if (!body.id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    const updated = await prisma.serviceSeekerFunding.update({
      where: { id: parseInt(body.id, 10) },
      data: {
        fundingSourceId: parseInt(body.fundingSourceId, 10),
        percentageSplit: body.percentageSplit ? parseFloat(body.percentageSplit) : null,
        contractNumber: body.contractNumber?.trim() || null,
        typeOfService: body.typeOfService?.trim() || null,
        costNotes: body.costNotes?.trim() || null,
        paymentType: body.paymentType === 'PER_SHIFT' ? 'PER_SHIFT' : 'BY_PERCENTAGE_SPENT',

        hourlyRate: body.hourlyRate !== undefined ? (parseFloat(body.hourlyRate) || 0) : undefined,
        hoursPerDay: body.hoursPerDay !== undefined ? (parseFloat(body.hoursPerDay) || 0) : undefined,
        hasSleepingNight: body.hasSleepingNight !== undefined ? (body.hasSleepingNight === true || body.hasSleepingNight === 'Yes') : undefined,
        sleepingNightRate: body.sleepingNightRate !== undefined ? (parseFloat(body.sleepingNightRate) || 0) : undefined,

        status: body.status || undefined,
        startDate: body.startDate ? new Date(body.startDate) : undefined,
        endDate: body.endDate ? new Date(body.endDate) : undefined,
        holdReason: body.holdReason !== undefined ? body.holdReason?.trim() : undefined,
        holdStartDate: body.holdStartDate ? new Date(body.holdStartDate) : undefined,
        holdEndDate: body.holdEndDate ? new Date(body.holdEndDate) : undefined,
        isCurrent: body.isCurrent !== undefined ? Boolean(body.isCurrent) : undefined,
      },
      include: { fundingSource: true },
    });

    if (body.syncFinances !== false) {
      try {
        await syncFundingToFinances(serviceSeekerId, {
          retrospective: body.retrospective !== false,
          targetYear: body.year || new Date().getFullYear() || 2026
        });
      } catch (syncErr) {
        console.error('Real-time finance sync warning:', syncErr);
      }
    }

    return NextResponse.json({ success: true, funding: updated }, { status: 200 });
  } catch (e) {
    console.error('PUT funding error:', e);
    return NextResponse.json({ error: 'Failed to update funding: ' + e.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    if (!verifyAuth(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const resolvedParams = await params;
    const serviceSeekerId = parseInt(resolvedParams.id, 10);
    if (Number.isNaN(serviceSeekerId)) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });

    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id'), 10);
    if (Number.isNaN(id)) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });

    const row = await prisma.serviceSeekerFunding.findFirst({ where: { id, serviceSeekerId } });
    if (!row) return NextResponse.json({ error: 'Funding row not found' }, { status: 404 });

    await prisma.serviceSeekerFunding.delete({ where: { id } });

    // Sync finances after deletion
    try {
      await syncFundingToFinances(serviceSeekerId, { retrospective: true });
    } catch (syncErr) {
      console.error('Finance sync warning after deletion:', syncErr);
    }

    return NextResponse.json({ success: true, message: 'Funding deleted' }, { status: 200 });
  } catch (e) {
    console.error('DELETE funding error:', e);
    return NextResponse.json({ error: 'Failed to delete funding' }, { status: 500 });
  }
}
