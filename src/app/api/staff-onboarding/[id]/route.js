import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isManager } from '@/lib/permissions';

// GET /api/staff-onboarding/[id]
export async function GET(request, { params }) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const candidateId = parseInt(id);

    const candidate = await prisma.staffOnboarding.findUnique({
      where: { id: candidateId },
      include: {
        documents: {
          orderBy: { createdAt: 'desc' },
          include: {
            uploadedBy: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
        },
        transferredToStaff: {
          include: {
            role: true,
            documents: true,
          },
        },
        createdBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        updatedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    if (!candidate) {
      return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: candidate });
  } catch (error) {
    console.error('Error fetching onboarding candidate:', error);
    return NextResponse.json({ error: 'Failed to fetch candidate' }, { status: 500 });
  }
}

// PUT /api/staff-onboarding/[id] - Update candidate compliance, statuses, or archive with reason
export async function PUT(request, { params }) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const candidateId = parseInt(id);
    const body = await request.json();

    const existing = await prisma.staffOnboarding.findUnique({
      where: { id: candidateId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
    }

    const updateData = {
      updatedById: currentUser.id,
    };

    // Basic Details
    if (body.name !== undefined) updateData.name = body.name.trim();
    if (body.email !== undefined) updateData.email = body.email?.trim() || null;
    if (body.phone !== undefined) updateData.phone = body.phone?.trim() || null;
    if (body.positionAppliedFor !== undefined) updateData.positionAppliedFor = body.positionAppliedFor.trim();
    if (body.dateApplied) updateData.dateApplied = new Date(body.dateApplied);
    if (body.targetStartDate !== undefined) {
      updateData.targetStartDate = body.targetStartDate ? new Date(body.targetStartDate) : null;
    }
    if (body.address !== undefined) updateData.address = body.address?.trim() || null;
    if (body.postalCode !== undefined) updateData.postalCode = body.postalCode?.trim() || null;

    // Excel Checklist Compliance Fields & URLs
    if (body.applicationFormStatus !== undefined) updateData.applicationFormStatus = body.applicationFormStatus;
    if (body.applicationFormUrl !== undefined) updateData.applicationFormUrl = body.applicationFormUrl;

    if (body.cvStatus !== undefined) updateData.cvStatus = body.cvStatus;
    if (body.cvUrl !== undefined) updateData.cvUrl = body.cvUrl;

    if (body.interviewInviteStatus !== undefined) updateData.interviewInviteStatus = body.interviewInviteStatus;
    if (body.interviewInviteUrl !== undefined) updateData.interviewInviteUrl = body.interviewInviteUrl;
    if (body.interviewDate !== undefined) {
      updateData.interviewDate = body.interviewDate ? new Date(body.interviewDate) : null;
    }

    if (body.interviewRecordsStatus !== undefined) updateData.interviewRecordsStatus = body.interviewRecordsStatus;
    if (body.interviewRecordsUrl !== undefined) updateData.interviewRecordsUrl = body.interviewRecordsUrl;
    if (body.interviewNotes !== undefined) updateData.interviewNotes = body.interviewNotes;

    if (body.fullEmploymentHistoryStatus !== undefined) updateData.fullEmploymentHistoryStatus = body.fullEmploymentHistoryStatus;
    if (body.fullEmploymentHistoryUrl !== undefined) updateData.fullEmploymentHistoryUrl = body.fullEmploymentHistoryUrl;

    if (body.gapsExplainedStatus !== undefined) updateData.gapsExplainedStatus = body.gapsExplainedStatus;
    if (body.gapsExplainedNotes !== undefined) updateData.gapsExplainedNotes = body.gapsExplainedNotes;
    if (body.gapsExplainedUrl !== undefined) updateData.gapsExplainedUrl = body.gapsExplainedUrl;

    if (body.offerLetterStatus !== undefined) updateData.offerLetterStatus = body.offerLetterStatus;
    if (body.offerLetterUrl !== undefined) updateData.offerLetterUrl = body.offerLetterUrl;

    // ID Documents
    if (body.idTypePhoto1Name !== undefined) updateData.idTypePhoto1Name = body.idTypePhoto1Name;
    if (body.idTypePhoto1Status !== undefined) updateData.idTypePhoto1Status = body.idTypePhoto1Status;
    if (body.idTypePhoto1Url !== undefined) updateData.idTypePhoto1Url = body.idTypePhoto1Url;

    if (body.idTypePhoto2Name !== undefined) updateData.idTypePhoto2Name = body.idTypePhoto2Name;
    if (body.idTypePhoto2Status !== undefined) updateData.idTypePhoto2Status = body.idTypePhoto2Status;
    if (body.idTypePhoto2Url !== undefined) updateData.idTypePhoto2Url = body.idTypePhoto2Url;

    if (body.idTypeAddress1Name !== undefined) updateData.idTypeAddress1Name = body.idTypeAddress1Name;
    if (body.idTypeAddress1Status !== undefined) updateData.idTypeAddress1Status = body.idTypeAddress1Status;
    if (body.idTypeAddress1Url !== undefined) updateData.idTypeAddress1Url = body.idTypeAddress1Url;

    if (body.idTypeAddress2Name !== undefined) updateData.idTypeAddress2Name = body.idTypeAddress2Name;
    if (body.idTypeAddress2Status !== undefined) updateData.idTypeAddress2Status = body.idTypeAddress2Status;
    if (body.idTypeAddress2Url !== undefined) updateData.idTypeAddress2Url = body.idTypeAddress2Url;

    if (body.idType3Name !== undefined) updateData.idType3Name = body.idType3Name;
    if (body.idType3Status !== undefined) updateData.idType3Status = body.idType3Status;
    if (body.idType3Url !== undefined) updateData.idType3Url = body.idType3Url;

    if (body.idType4Name !== undefined) updateData.idType4Name = body.idType4Name;
    if (body.idType4Status !== undefined) updateData.idType4Status = body.idType4Status;
    if (body.idType4Url !== undefined) updateData.idType4Url = body.idType4Url;

    // Copies & References (Columns Q, R, S)
    if (body.copiesStatus !== undefined) updateData.copiesStatus = body.copiesStatus;
    if (body.copiesUrl !== undefined) updateData.copiesUrl = body.copiesUrl;

    if (body.reference1Status !== undefined) updateData.reference1Status = body.reference1Status;
    if (body.reference1Url !== undefined) updateData.reference1Url = body.reference1Url;

    if (body.reference2Status !== undefined) updateData.reference2Status = body.reference2Status;
    if (body.reference2Url !== undefined) updateData.reference2Url = body.reference2Url;

    // Additional CQC Standard Checks
    if (body.referencesStatus !== undefined) updateData.referencesStatus = body.referencesStatus;
    if (body.dbsStatus !== undefined) updateData.dbsStatus = body.dbsStatus;
    if (body.dbsCertificateNumber !== undefined) updateData.dbsCertificateNumber = body.dbsCertificateNumber;
    if (body.dbsDate !== undefined) updateData.dbsDate = body.dbsDate ? new Date(body.dbsDate) : null;
    if (body.dbsCertificateUrl !== undefined) updateData.dbsCertificateUrl = body.dbsCertificateUrl;

    if (body.rightToWorkStatus !== undefined) updateData.rightToWorkStatus = body.rightToWorkStatus;
    if (body.shareCode !== undefined) updateData.shareCode = body.shareCode;
    if (body.visaExpiryDate !== undefined) updateData.visaExpiryDate = body.visaExpiryDate ? new Date(body.visaExpiryDate) : null;
    if (body.rightToWorkUrl !== undefined) updateData.rightToWorkUrl = body.rightToWorkUrl;

    // Risk Assessment
    if (body.riskAssessmentRequired !== undefined) updateData.riskAssessmentRequired = Boolean(body.riskAssessmentRequired);
    if (body.riskAssessmentCompleted !== undefined) updateData.riskAssessmentCompleted = Boolean(body.riskAssessmentCompleted);
    if (body.riskAssessmentNotes !== undefined) updateData.riskAssessmentNotes = body.riskAssessmentNotes;
    if (body.riskAssessmentUrl !== undefined) updateData.riskAssessmentUrl = body.riskAssessmentUrl;

    // Archival / Withdrawal ("Should a person withdraw from the onboarding process, please move them onto the archived tab, with a reason in the last box")
    if (body.status !== undefined) {
      updateData.status = body.status;
      if (body.status === 'ARCHIVED') {
        updateData.archivedAt = new Date();
        if (body.withdrawalReason !== undefined) {
          updateData.withdrawalReason = body.withdrawalReason?.trim() || 'Candidate withdrew from onboarding';
        }
      } else if (body.status === 'ACTIVE') {
        updateData.archivedAt = null;
      }
    } else if (body.withdrawalReason !== undefined) {
      updateData.withdrawalReason = body.withdrawalReason;
    }

    const updated = await prisma.staffOnboarding.update({
      where: { id: candidateId },
      data: updateData,
      include: {
        documents: {
          orderBy: { createdAt: 'desc' },
          include: {
            uploadedBy: { select: { id: true, firstName: true, lastName: true } },
          },
        },
        transferredToStaff: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            employeeNumber: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('Error updating onboarding candidate:', error);
    return NextResponse.json({ error: error.message || 'Failed to update candidate' }, { status: 500 });
  }
}

// DELETE /api/staff-onboarding/[id]
export async function DELETE(request, { params }) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser || !isManager(currentUser)) {
      return NextResponse.json({ error: 'Forbidden: Manager access required to delete candidates' }, { status: 403 });
    }

    const { id } = await params;
    const candidateId = parseInt(id);

    await prisma.staffOnboarding.delete({
      where: { id: candidateId },
    });

    return NextResponse.json({ success: true, message: 'Onboarding record deleted successfully' });
  } catch (error) {
    console.error('Error deleting onboarding candidate:', error);
    return NextResponse.json({ error: 'Failed to delete record' }, { status: 500 });
  }
}

