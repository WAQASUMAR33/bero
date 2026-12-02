import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

// POST /api/staff-onboarding/[id]/documents - Upload/attach document to onboarding profile
export async function POST(request, { params }) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const candidateId = parseInt(id);

    const body = await request.json();
    const { category, title, fileUrl, fileName, fileSize, fileType } = body;

    if (!category || !fileUrl || !fileName) {
      return NextResponse.json(
        { error: 'Category, fileUrl, and fileName are required.' },
        { status: 400 }
      );
    }

    const candidate = await prisma.staffOnboarding.findUnique({
      where: { id: candidateId },
    });

    if (!candidate) {
      return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
    }

    const document = await prisma.staffOnboardingDocument.create({
      data: {
        onboardingId: candidateId,
        category,
        title: title || `${category.replace(/_/g, ' ')} Document`,
        fileUrl,
        fileName,
        fileSize: fileSize || null,
        fileType: fileType || null,
        uploadedById: currentUser.id,
      },
      include: {
        uploadedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    // Also update the matching quick-access URL and mark status as received/verified on the candidate record
    const fieldMap = {
      APPLICATION_FORM: { url: 'applicationFormUrl', status: 'applicationFormStatus', val: 'RECEIVED' },
      CV: { url: 'cvUrl', status: 'cvStatus', val: 'RECEIVED' },
      INTERVIEW_INVITE: { url: 'interviewInviteUrl', status: 'interviewInviteStatus', val: 'SENT' },
      INTERVIEW_RECORD: { url: 'interviewRecordsUrl', status: 'interviewRecordsStatus', val: 'PASSED' },
      EMPLOYMENT_HISTORY: { url: 'fullEmploymentHistoryUrl', status: 'fullEmploymentHistoryStatus', val: 'VERIFIED' },
      GAPS_EXPLAINED: { url: 'gapsExplainedUrl', status: 'gapsExplainedStatus', val: 'EXPLAINED' },
      OFFER_LETTER: { url: 'offerLetterUrl', status: 'offerLetterStatus', val: 'ACCEPTED' },
      PHOTO_ID_1: { url: 'idTypePhoto1Url', status: 'idTypePhoto1Status', val: 'VERIFIED' },
      PHOTO_ID_2: { url: 'idTypePhoto2Url', status: 'idTypePhoto2Status', val: 'VERIFIED' },
      PROOF_ADDRESS_1: { url: 'idTypeAddress1Url', status: 'idTypeAddress1Status', val: 'VERIFIED' },
      PROOF_ADDRESS_2: { url: 'idTypeAddress2Url', status: 'idTypeAddress2Status', val: 'VERIFIED' },
      ID_TYPE_3: { url: 'idType3Url', status: 'idType3Status', val: 'VERIFIED' },
      ID_TYPE_4: { url: 'idType4Url', status: 'idType4Status', val: 'VERIFIED' },
      COPIES: { url: 'copiesUrl', status: 'copiesStatus', val: 'VERIFIED' },
      REFERENCE_1: { url: 'reference1Url', status: 'reference1Status', val: 'RECEIVED' },
      REFERENCE_2: { url: 'reference2Url', status: 'reference2Status', val: 'RECEIVED' },
      DBS: { url: 'dbsCertificateUrl', status: 'dbsStatus', val: 'CLEAR' },
      RIGHT_TO_WORK: { url: 'rightToWorkUrl', status: 'rightToWorkStatus', val: 'VERIFIED' },
      RISK_ASSESSMENT: { url: 'riskAssessmentUrl', status: 'riskAssessmentCompleted', val: true },
    };

    const mapping = fieldMap[category];
    if (mapping) {
      const updatePayload = {
        [mapping.url]: fileUrl,
        [mapping.status]: mapping.val,
        updatedById: currentUser.id,
      };
      await prisma.staffOnboarding.update({
        where: { id: candidateId },
        data: updatePayload,
      });
    }

    return NextResponse.json({ success: true, data: document }, { status: 201 });
  } catch (error) {
    console.error('Error adding onboarding document:', error);
    return NextResponse.json({ error: error.message || 'Failed to save document' }, { status: 500 });
  }
}

