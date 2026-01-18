import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/db/mongodb';
import { Review } from '@/db/models';
import jwt from 'jsonwebtoken';

interface JWTPayload {
  userId: string;
  role: string;
  email: string;
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Missing or invalid authorization header', code: 'UNAUTHORIZED' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);

    let decoded: JWTPayload;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || process.env.BETTER_AUTH_SECRET || 'fallback-secret') as JWTPayload;
    } catch {
      return NextResponse.json(
        { error: 'Invalid or expired token', code: 'INVALID_TOKEN' },
        { status: 401 }
      );
    }

    if (decoded.role !== 'admin') {
      return NextResponse.json(
        { error: 'Access denied: Admin privileges required', code: 'FORBIDDEN' },
        { status: 403 }
      );
    }

    const reviewId = params.id;
    if (!reviewId || isNaN(parseInt(reviewId))) {
      return NextResponse.json(
        { error: 'Valid review ID is required', code: 'INVALID_ID' },
        { status: 400 }
      );
    }

    let reason: string | undefined;
    try {
      const body = await request.json();
      reason = body.reason;
    } catch {
      // Body is optional
    }

    await connectDB();

    const review = await Review.findOne({ reviewId: parseInt(reviewId) });

    if (!review) {
      return NextResponse.json(
        { error: 'Review not found', code: 'REVIEW_NOT_FOUND' },
        { status: 404 }
      );
    }

    review.status = 'rejected';
    await review.save();

    return NextResponse.json(
      {
        review: {
          id: review.reviewId,
          status: review.status,
          updatedAt: new Date().toISOString()
        },
        message: 'Review rejected successfully',
        ...(reason && { reason })
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/admin/reviews/[id]/reject error:', error);
    return NextResponse.json(
      {
        error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error')
      },
      { status: 500 }
    );
  }
}
