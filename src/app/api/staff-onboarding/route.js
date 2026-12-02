import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isManager } from '@/lib/permissions';

// GET /api/staff-onboarding - List onboarding candidates
export async function GET(request) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'ACTIVE'; // ACTIVE | ONBOARDED | ARCHIVED | ALL
    const search = searchParams.get('search') || '';

    const where = {};

    if (status !== 'ALL') {
      where.status = status;
    }

    if (search.trim()) {
      where.OR = [
        { name: { contains: search.trim() } },
        { positionAppliedFor: { contains: search.trim() } },
        { email: { contains: search.trim() } },
        { phone: { contains: search.trim() } },
      ];
    }

    const candidates = await prisma.staffOnboarding.findMany({
      where,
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
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            employeeNumber: true,
            role: { select: { name: true, displayName: true } },
          },
        },
        createdBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ success: true, data: candidates });
  } catch (error) {
    console.error('Error fetching staff onboarding list:', error);
    return NextResponse.json({ error: 'Failed to fetch onboarding records' }, { status: 500 });
  }
}

// POST /api/staff-onboarding - Create a new starter onboarding profile
export async function POST(request) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      name,
      email,
      phone,
      positionAppliedFor,
      dateApplied,
      targetStartDate,
      address,
      postalCode,
      notes,
    } = body;

    if (!name?.trim() || !positionAppliedFor?.trim() || !dateApplied) {
      return NextResponse.json(
        { error: 'Name, position applied for, and date applied are required.' },
        { status: 400 }
      );
    }

    const candidate = await prisma.staffOnboarding.create({
      data: {
        name: name.trim(),
        email: email?.trim() || null,
        phone: phone?.trim() || null,
        positionAppliedFor: positionAppliedFor.trim(),
        dateApplied: new Date(dateApplied),
        targetStartDate: targetStartDate ? new Date(targetStartDate) : null,
        address: address?.trim() || null,
        postalCode: postalCode?.trim() || null,
        interviewNotes: notes?.trim() || null,
        status: 'ACTIVE',
        createdById: currentUser.id,
        updatedById: currentUser.id,
      },
      include: {
        documents: true,
        createdBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    return NextResponse.json({ success: true, data: candidate }, { status: 201 });
  } catch (error) {
    console.error('Error creating staff onboarding candidate:', error);
    return NextResponse.json({ error: error.message || 'Failed to create candidate' }, { status: 500 });
  }
}

