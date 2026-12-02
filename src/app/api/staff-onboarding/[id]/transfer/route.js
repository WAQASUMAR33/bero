import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isManager } from '@/lib/permissions';

// POST /api/staff-onboarding/[id]/transfer
// Successfully onboard the person and transfer all documents and files to Staff Management
export async function POST(request, { params }) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isManager(currentUser)) {
      return NextResponse.json(
        { error: 'Forbidden: Manager or Administrator privileges are required to transfer candidates to Staff Management.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const candidateId = parseInt(id);

    const candidate = await prisma.staffOnboarding.findUnique({
      where: { id: candidateId },
      include: {
        documents: true,
      },
    });

    if (!candidate) {
      return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
    }

    if (candidate.status === 'ONBOARDED' && candidate.transferredToStaffId) {
      return NextResponse.json(
        {
          error: 'This candidate has already been successfully onboarded and transferred to Staff Management.',
          existingStaffId: candidate.transferredToStaffId,
        },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { roleId: selectedRoleId, employeeNumber: customEmpNo, initialPassword } = body;

    // Parse candidate name into first and last name
    const nameParts = (candidate.name || '').trim().split(/\s+/);
    const firstName = nameParts[0] || 'Staff';
    const lastName = nameParts.slice(1).join(' ') || 'Member';

    // Match role (default to CAREWORKER: id 2)
    let roleId = selectedRoleId ? parseInt(selectedRoleId) : 2;
    if (!selectedRoleId) {
      const posLower = (candidate.positionAppliedFor || '').toLowerCase();
      if (posLower.includes('support')) roleId = 6;
      else if (posLower.includes('manager')) roleId = 5;
      else if (posLower.includes('hr')) roleId = 4;
      else if (posLower.includes('deputy')) roleId = 10;
      else if (posLower.includes('lead')) roleId = 11;
      else roleId = 2; // Care Worker
    }

    // Determine target User
    let staffUser = null;

    if (candidate.email) {
      staffUser = await prisma.user.findUnique({
        where: { email: candidate.email.trim().toLowerCase() },
      });
    }

    if (!staffUser) {
      // Generate a unique username
      let baseUsername = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`.replace(/[^a-z0-9.]/g, '');
      if (!baseUsername) baseUsername = 'staff';
      let username = baseUsername;
      let counter = 1;
      while (await prisma.user.findUnique({ where: { username } })) {
        username = `${baseUsername}${counter}`;
        counter++;
      }

      // Generate employee number
      let employeeNumber = customEmpNo?.trim();
      if (!employeeNumber) {
        const totalUsers = await prisma.user.count();
        employeeNumber = `EMP-${String(totalUsers + 101).padStart(4, '0')}`;
        while (await prisma.user.findUnique({ where: { employeeNumber } })) {
          const rand = Math.floor(1000 + Math.random() * 9000);
          employeeNumber = `EMP-${rand}`;
        }
      }

      // Default temporary password
      const plainPassword = initialPassword || 'BeeruCare2026!';
      const hashedPassword = await bcrypt.hash(plainPassword, 10);

      // Email fallback if candidate didn't have one
      const email = candidate.email?.trim().toLowerCase() || `${username}@beerusys.local`;

      staffUser = await prisma.user.create({
        data: {
          firstName,
          lastName,
          username,
          email,
          phoneNo: candidate.phone || '0000000000',
          roleId,
          password: hashedPassword,
          status: 'CURRENT',
          isEmailVerified: true,
          startDate: candidate.targetStartDate || new Date(),
          address: candidate.address || null,
          postalCode: candidate.postalCode || null,
          employeeNumber,
          dbsDate: candidate.dbsDate || null,
          dbsUpdateCode: candidate.dbsCertificateNumber || null,
          shareCode: candidate.shareCode || null,
          visaExpiryDate: candidate.visaExpiryDate || null,
          sponsorshipStatus: candidate.rightToWorkStatus === 'CITIZEN' ? 'British Citizen' : null,
        },
      });
    } else {
      // Existing user: ensure status is CURRENT and update compliance details
      staffUser = await prisma.user.update({
        where: { id: staffUser.id },
        data: {
          status: 'CURRENT',
          startDate: staffUser.startDate || candidate.targetStartDate || new Date(),
          address: staffUser.address || candidate.address || null,
          postalCode: staffUser.postalCode || candidate.postalCode || null,
          dbsDate: staffUser.dbsDate || candidate.dbsDate || null,
          dbsUpdateCode: staffUser.dbsUpdateCode || candidate.dbsCertificateNumber || null,
          shareCode: staffUser.shareCode || candidate.shareCode || null,
          visaExpiryDate: staffUser.visaExpiryDate || candidate.visaExpiryDate || null,
        },
      });
    }

    // ─────────────────────────────────────────────────────────────────
    // Transfer all documents and files to Staff Management (Document table)
    // ─────────────────────────────────────────────────────────────────
    const transferredDocs = [];
    const existingStaffDocs = await prisma.document.findMany({
      where: { userId: staffUser.id },
      select: { fileUrl: true },
    });
    const existingUrls = new Set(existingStaffDocs.map((d) => d.fileUrl));

    // 1. Transfer items from StaffOnboardingDocument
    for (const doc of candidate.documents) {
      if (doc.fileUrl && !existingUrls.has(doc.fileUrl)) {
        const createdDoc = await prisma.document.create({
          data: {
            userId: staffUser.id,
            uploadedBy: currentUser.id,
            fileUrl: doc.fileUrl,
            title: doc.title || `${doc.category.replace(/_/g, ' ')} - Onboarding`,
            fileName: doc.fileName || 'document.pdf',
            category: doc.category,
          },
        });
        transferredDocs.push(createdDoc);
        existingUrls.add(doc.fileUrl);
      }
    }

    // 2. Transfer individual compliance file URLs attached directly on candidate
    const directFileFields = [
      { url: candidate.applicationFormUrl, title: 'Completed Application Form', category: 'APPLICATION_FORM' },
      { url: candidate.cvUrl, title: 'Curriculum Vitae (CV)', category: 'CV' },
      { url: candidate.interviewInviteUrl, title: 'Interview Invitation Letter', category: 'INTERVIEW_INVITE' },
      { url: candidate.interviewRecordsUrl, title: 'Interview Records & Evaluation', category: 'INTERVIEW_RECORD' },
      { url: candidate.fullEmploymentHistoryUrl, title: 'Verified Employment History', category: 'EMPLOYMENT_HISTORY' },
      { url: candidate.gapsExplainedUrl, title: 'Gaps in Employment Explanation', category: 'EMPLOYMENT_HISTORY' },
      { url: candidate.offerLetterUrl, title: 'Signed Offer Letter / Contract', category: 'OFFER_LETTER' },
      { url: candidate.idTypePhoto1Url, title: `${candidate.idTypePhoto1Name || 'Photo ID 1'}`, category: 'PHOTO_ID_1' },
      { url: candidate.idTypePhoto2Url, title: `${candidate.idTypePhoto2Name || 'Photo ID 2'}`, category: 'PHOTO_ID_2' },
      { url: candidate.idTypeAddress1Url, title: `${candidate.idTypeAddress1Name || 'ID Type 1'}`, category: 'PROOF_ADDRESS_1' },
      { url: candidate.idTypeAddress2Url, title: `${candidate.idTypeAddress2Name || 'ID Type 2'}`, category: 'PROOF_ADDRESS_2' },
      { url: candidate.idType3Url, title: `${candidate.idType3Name || 'ID Type 3'}`, category: 'ID_TYPE_3' },
      { url: candidate.idType4Url, title: `${candidate.idType4Name || 'ID Type 4'}`, category: 'ID_TYPE_4' },
      { url: candidate.copiesUrl, title: 'Verified ID Copies', category: 'COPIES' },
      { url: candidate.reference1Url, title: 'Reference 1', category: 'REFERENCE_1' },
      { url: candidate.reference2Url, title: 'Reference 2', category: 'REFERENCE_2' },
      { url: candidate.dbsCertificateUrl, title: 'DBS Certificate Copy', category: 'DBS' },
      { url: candidate.rightToWorkUrl, title: 'Right to Work Verification', category: 'RIGHT_TO_WORK' },
      { url: candidate.riskAssessmentUrl, title: 'Onboarding Risk Assessment', category: 'RISK_ASSESSMENT' },
    ];

    for (const item of directFileFields) {
      if (item.url && !existingUrls.has(item.url)) {
        const createdDoc = await prisma.document.create({
          data: {
            userId: staffUser.id,
            uploadedBy: currentUser.id,
            fileUrl: item.url,
            title: item.title,
            fileName: item.url.split('/').pop() || 'document.pdf',
            category: item.category,
          },
        });
        transferredDocs.push(createdDoc);
        existingUrls.add(item.url);
      }
    }

    // Update candidate onboarding status to COMPLETED/ONBOARDED
    const updatedCandidate = await prisma.staffOnboarding.update({
      where: { id: candidateId },
      data: {
        status: 'ONBOARDED',
        onboardedAt: new Date(),
        transferredToStaffId: staffUser.id,
        updatedById: currentUser.id,
      },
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
            role: { select: { displayName: true } },
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: `Successfully onboarded ${candidate.name}! Profile and ${transferredDocs.length} files transferred to Staff Management.`,
      staffUser: {
        id: staffUser.id,
        name: `${staffUser.firstName} ${staffUser.lastName}`,
        email: staffUser.email,
        employeeNumber: staffUser.employeeNumber,
      },
      transferredDocsCount: transferredDocs.length,
      candidate: updatedCandidate,
    });
  } catch (error) {
    console.error('Error transferring candidate to staff management:', error);
    return NextResponse.json({ error: error.message || 'Failed to transfer to staff management' }, { status: 500 });
  }
}

