import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isManager } from '@/lib/permissions';
import {
  FACE_TO_FACE_COURSES,
  getCourseByKey,
  computeAutoNextDueDate,
  getTrainingRecordStatus,
} from '@/lib/trainingCourses';

// GET /api/training/face-to-face - Return Face-to-Face matrix (all CURRENT staff for managers, own record for care workers)
export async function GET(request) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope'); // 'my' | 'all'
    const managerAccess = isManager(currentUser);
    const ownOnly = !managerAccess || scope === 'my';

    const staff = await prisma.user.findMany({
      where: ownOnly
        ? { id: currentUser.id }
        : { status: 'CURRENT' },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        employeeNumber: true,
        role: {
          select: { id: true, name: true, displayName: true },
        },
        faceToFaceTrainings: {
          include: {
            updatedBy: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
        },
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });

    let expiredCount = 0;
    let dueSoonCount = 0;
    let validCount = 0;
    let certificatesCount = 0;

    const matrixRows = staff.map((member) => {
      const recordsByCourse = {};
      for (const rec of member.faceToFaceTrainings || []) {
        recordsByCourse[rec.courseKey] = rec;
        if (rec.certificateUrl) certificatesCount++;
      }

      let memberExpired = 0;
      let memberDueSoon = 0;
      let memberValid = 0;

      for (const course of FACE_TO_FACE_COURSES) {
        const rec = recordsByCourse[course.key] || null;
        const st = getTrainingRecordStatus(rec, course);
        if (st.status === 'expired') {
          expiredCount++;
          memberExpired++;
        } else if (st.status === 'due_soon') {
          dueSoonCount++;
          memberDueSoon++;
        } else if (st.status === 'valid') {
          validCount++;
          memberValid++;
        }
      }

      return {
        id: member.id,
        firstName: member.firstName,
        lastName: member.lastName,
        fullName: `${member.firstName || ''} ${member.lastName || ''}`.trim(),
        email: member.email,
        employeeNumber: member.employeeNumber,
        jobRole: member.role?.displayName || member.role?.name || 'Staff',
        records: recordsByCourse,
        stats: {
          expired: memberExpired,
          dueSoon: memberDueSoon,
          valid: memberValid,
        },
      };
    });

    return NextResponse.json({
      success: true,
      courses: FACE_TO_FACE_COURSES,
      summary: {
        totalStaff: matrixRows.length,
        expired: expiredCount,
        dueSoon: dueSoonCount,
        valid: validCount,
        certificates: certificatesCount,
      },
      data: matrixRows,
    });
  } catch (error) {
    console.error('GET /api/training/face-to-face error:', error);
    return NextResponse.json(
      { error: 'Failed to load face-to-face training matrix' },
      { status: 500 }
    );
  }
}

// POST /api/training/face-to-face - Upsert a Face-to-Face training record & optional certificate
export async function POST(request) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      userId,
      courseKey,
      lastCompletedDate,
      nextDueDate,
      isNotApplicable,
      certificateUrl,
      certificateName,
      notes,
      clearCertificate,
    } = body;

    const targetUserId = userId ? parseInt(userId, 10) : currentUser.id;
    const managerAccess = isManager(currentUser);

    if (!managerAccess && targetUserId !== currentUser.id) {
      return NextResponse.json(
        { error: 'Forbidden: You can only update your own training records.' },
        { status: 403 }
      );
    }

    const course = getCourseByKey(courseKey);
    if (!course) {
      return NextResponse.json({ error: 'Invalid training course key.' }, { status: 400 });
    }

    const parseDateOrNull = (val) => {
      if (!val) return null;
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d;
    };

    const parsedLastCompleted = parseDateOrNull(lastCompletedDate);
    let parsedNextDue = parseDateOrNull(nextDueDate);

    // Auto-calculate next due date (+1 year for ANNUAL courses) when lastCompletedDate is provided and nextDueDate wasn't manually set
    if (!isNotApplicable && parsedLastCompleted && !parsedNextDue && course.renewalMonths) {
      parsedNextDue = computeAutoNextDueDate(course.key, parsedLastCompleted);
    }

    const existing = await prisma.faceToFaceTrainingRecord.findUnique({
      where: {
        userId_courseKey: {
          userId: targetUserId,
          courseKey: course.key,
        },
      },
    });

    const finalCertificateUrl = clearCertificate
      ? null
      : certificateUrl !== undefined
        ? certificateUrl || null
        : existing?.certificateUrl || null;

    const finalCertificateName = clearCertificate
      ? null
      : certificateName !== undefined
        ? certificateName || null
        : existing?.certificateName || null;

    const record = await prisma.faceToFaceTrainingRecord.upsert({
      where: {
        userId_courseKey: {
          userId: targetUserId,
          courseKey: course.key,
        },
      },
      create: {
        userId: targetUserId,
        courseKey: course.key,
        lastCompletedDate: isNotApplicable ? null : parsedLastCompleted,
        nextDueDate: isNotApplicable ? null : parsedNextDue,
        isNotApplicable: Boolean(isNotApplicable),
        certificateUrl: finalCertificateUrl,
        certificateName: finalCertificateName,
        notes: notes?.trim() || null,
        updatedById: currentUser.id,
      },
      update: {
        lastCompletedDate: isNotApplicable ? null : parsedLastCompleted,
        nextDueDate: isNotApplicable ? null : parsedNextDue,
        isNotApplicable: Boolean(isNotApplicable),
        certificateUrl: finalCertificateUrl,
        certificateName: finalCertificateName,
        notes: notes !== undefined ? notes?.trim() || null : existing?.notes || null,
        updatedById: currentUser.id,
      },
      include: {
        updatedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    // Mirror newly uploaded certificate into Staff Management Documents table (TRAINING_CERTIFICATE)
    if (certificateUrl && !clearCertificate) {
      const existingDoc = await prisma.document.findFirst({
        where: {
          userId: targetUserId,
          fileUrl: certificateUrl,
        },
      });
      if (!existingDoc) {
        await prisma.document.create({
          data: {
            userId: targetUserId,
            uploadedBy: currentUser.id,
            fileUrl: certificateUrl,
            title: `${course.name} Training Certificate`,
            fileName: certificateName || certificateUrl.split('/').pop() || 'certificate.pdf',
            category: 'TRAINING_CERTIFICATE',
          },
        });
      }
    }

    return NextResponse.json({ success: true, data: record });
  } catch (error) {
    console.error('POST /api/training/face-to-face error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to save face-to-face training record' },
      { status: 500 }
    );
  }
}
