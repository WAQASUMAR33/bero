import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isManager } from '@/lib/permissions';

// DELETE /api/training/elearning/[id]
export async function DELETE(request, { params }) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isManager(currentUser)) {
      return NextResponse.json(
        { error: 'Forbidden: Manager or Admin privileges required.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const recordId = parseInt(id, 10);
    if (isNaN(recordId)) {
      return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
    }

    await prisma.elearningTrainingMatrix.delete({
      where: { id: recordId },
    });

    return NextResponse.json({ success: true, message: 'Monthly e-learning matrix deleted' });
  } catch (error) {
    console.error('DELETE /api/training/elearning/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete matrix record' }, { status: 500 });
  }
}
