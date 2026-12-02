import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isManager } from '@/lib/permissions';

// GET /api/training/elearning - List monthly uploaded e-learning training matrices
export async function GET(request) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const yearParam = searchParams.get('year');

    const where = {};
    if (yearParam && yearParam !== 'ALL') {
      const parsedYear = parseInt(yearParam, 10);
      if (!isNaN(parsedYear)) where.year = parsedYear;
    }

    const matrices = await prisma.elearningTrainingMatrix.findMany({
      where,
      include: {
        uploadedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { createdAt: 'desc' }],
    });

    return NextResponse.json({ success: true, data: matrices });
  } catch (error) {
    console.error('GET /api/training/elearning error:', error);
    return NextResponse.json(
      { error: 'Failed to load e-learning training matrices' },
      { status: 500 }
    );
  }
}

// POST /api/training/elearning - Upload a monthly e-learning training matrix (Admin/Manager)
export async function POST(request) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isManager(currentUser)) {
      return NextResponse.json(
        { error: 'Forbidden: Manager or Admin privileges required to upload monthly e-learning matrices.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { month, year, title, sourceSite, notes, fileUrl, fileName, fileSize, fileType } = body;

    const parsedMonth = parseInt(month, 10);
    const parsedYear = parseInt(year, 10);

    if (
      isNaN(parsedMonth) ||
      parsedMonth < 1 ||
      parsedMonth > 12 ||
      isNaN(parsedYear) ||
      parsedYear < 2020 ||
      parsedYear > 2100
    ) {
      return NextResponse.json({ error: 'Valid month (1-12) and year are required.' }, { status: 400 });
    }

    if (!fileUrl || !fileName) {
      return NextResponse.json({ error: 'Matrix file is required.' }, { status: 400 });
    }

    const record = await prisma.elearningTrainingMatrix.create({
      data: {
        month: parsedMonth,
        year: parsedYear,
        title: title?.trim() || `E-Learning Training Matrix (${parsedMonth}/${parsedYear})`,
        sourceSite: sourceSite?.trim() || null,
        notes: notes?.trim() || null,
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

    return NextResponse.json({ success: true, data: record }, { status: 201 });
  } catch (error) {
    console.error('POST /api/training/elearning error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to save e-learning training matrix' },
      { status: 500 }
    );
  }
}
