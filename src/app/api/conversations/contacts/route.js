import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { prisma } from '@/lib/prisma';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

async function verifyToken(request) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.substring(7);
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

// GET /api/conversations/contacts - Minimal staff directory for starting chats
export async function GET(request) {
  try {
    const decoded = await verifyToken(request);
    if (!decoded || !decoded.userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const currentUserId = parseInt(decoded.userId);

    const users = await prisma.user.findMany({
      where: {
        id: { not: currentUserId },
        status: 'CURRENT',
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        profilePic: true,
        role: {
          select: {
            id: true,
            name: true,
            displayName: true,
          },
        },
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });

    return NextResponse.json({ contacts: users });
  } catch (error) {
    console.error('Error fetching chat contacts:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
