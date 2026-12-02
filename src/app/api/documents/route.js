import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isManager } from '@/lib/permissions';

// GET /api/documents?userId=123
export async function GET(request) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const userIdParam = searchParams.get('userId');

    let targetUserId = currentUser.id;
    if (userIdParam) {
      if (parseInt(userIdParam) !== currentUser.id && !isManager(currentUser)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      targetUserId = parseInt(userIdParam);
    }

    const documents = await prisma.document.findMany({
      where: { userId: targetUserId },
      orderBy: { createdAt: 'desc' },
      include: {
        uploader: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    return NextResponse.json(documents);
  } catch (error) {
    console.error('Error fetching documents:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch documents' }, { status: 500 });
  }
}

// POST /api/documents
export async function POST(request) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isManager(currentUser)) {
      return NextResponse.json({ error: 'Forbidden: Manager role required' }, { status: 403 });
    }

    const body = await request.json();
    const { userId, title, fileName, fileUrl, category } = body;

    if (!userId || !fileUrl) {
      return NextResponse.json({ error: 'userId and fileUrl are required' }, { status: 400 });
    }

    const doc = await prisma.document.create({
      data: {
        userId: parseInt(userId),
        uploadedBy: currentUser.id,
        fileUrl,
        title: title || 'Staff Document',
        fileName: fileName || fileUrl.split('/').pop() || 'document.pdf',
        category: category || 'GENERAL',
      },
      include: {
        uploader: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    return NextResponse.json(doc, { status: 201 });
  } catch (error) {
    console.error('Error creating document:', error);
    return NextResponse.json({ error: error.message || 'Failed to create document' }, { status: 500 });
  }
}

