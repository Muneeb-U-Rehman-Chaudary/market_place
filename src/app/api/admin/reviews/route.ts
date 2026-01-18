import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/db/mongodb';
import { Review, Product, User } from '@/db/models';
import jwt from 'jsonwebtoken';

interface JWTPayload {
  userId: string;
  role: string;
  email: string;
}

async function verifyAdminToken(request: NextRequest): Promise<{ userId: string; role: string } | null> {
  try {
    const authHeader = request.headers.get('authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }

    const token = authHeader.substring(7);
    const jwtSecret = process.env.JWT_SECRET || process.env.BETTER_AUTH_SECRET || 'fallback-secret';

    const decoded = jwt.verify(token, jwtSecret) as JWTPayload;
    
    if (decoded.role !== 'admin') {
      return null;
    }

    return { userId: decoded.userId, role: decoded.role };
  } catch (error) {
    console.error('Token verification error:', error);
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    const admin = await verifyAdminToken(request);
    
    if (!admin) {
      const authHeader = request.headers.get('authorization');
      if (!authHeader) {
        return NextResponse.json({ 
          error: 'Authorization token required',
          code: 'MISSING_TOKEN'
        }, { status: 401 });
      }
      
      return NextResponse.json({ 
        error: 'Access denied. Admin privileges required',
        code: 'FORBIDDEN'
      }, { status: 403 });
    }

    await connectDB();

    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status');
    const productId = searchParams.get('productId');
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '50'), 100);
    const offset = parseInt(searchParams.get('offset') ?? '0');

    const query: any = {};
    
    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      query.status = status;
    }
    
    if (productId && !isNaN(parseInt(productId))) {
      query.productId = parseInt(productId);
    }

    const reviewsData = await Review.find(query)
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .lean();

    const enrichedReviews = await Promise.all(
      reviewsData.map(async (review: any) => {
        const product = await Product.findOne({ productId: review.productId }).lean();
        const customer = await User.findById(review.customerId).lean();
        
        return {
          id: review.reviewId,
          productId: review.productId,
          productTitle: product?.title || 'Unknown Product',
          customerId: review.customerId,
          customerName: customer?.name || 'Unknown User',
          customerEmail: customer?.email || '',
          rating: review.rating,
          comment: review.comment,
          status: review.status,
          helpfulCount: review.helpfulCount || 0,
          createdAt: review.createdAt,
        };
      })
    );

    const statsData = await Review.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    const stats = {
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
    };

    statsData.forEach((stat: any) => {
      const count = stat.count;
      stats.total += count;
      if (stat._id === 'pending') stats.pending = count;
      if (stat._id === 'approved') stats.approved = count;
      if (stat._id === 'rejected') stats.rejected = count;
    });

    return NextResponse.json({
      reviews: enrichedReviews,
      stats,
    }, { status: 200 });

  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json({ 
      error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error')
    }, { status: 500 });
  }
}
