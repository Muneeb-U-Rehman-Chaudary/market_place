import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/db/mongodb';
import { User, Product } from '@/db/models';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || process.env.BETTER_AUTH_SECRET || 'fallback-secret';

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Authentication required', code: 'MISSING_TOKEN' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);
    
    let decoded: any;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch {
      return NextResponse.json(
        { error: 'Invalid or expired token', code: 'INVALID_TOKEN' },
        { status: 401 }
      );
    }

    if (decoded.role !== 'admin') {
      return NextResponse.json(
        { error: 'Admin access required', code: 'FORBIDDEN' },
        { status: 403 }
      );
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '50'), 100);
    const offset = parseInt(searchParams.get('offset') ?? '0');

    const query: any = { role: 'vendor' };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { storeName: { $regex: search, $options: 'i' } }
      ];
    }

    const total = await User.countDocuments(query);

    const vendors = await User.find(query)
      .skip(offset)
      .limit(limit)
      .lean();

    const vendorsWithCounts = await Promise.all(
      vendors.map(async (vendor: any) => {
        const productCount = await Product.countDocuments({ vendorId: vendor._id });

        return {
          id: vendor._id,
          name: vendor.name,
          email: vendor.email,
          storeName: vendor.storeName ?? '',
          storeDescription: vendor.storeDescription ?? '',
          rating: vendor.rating ?? 0,
          totalSales: vendor.totalSales ?? 0,
          totalEarnings: vendor.totalEarnings ?? 0,
          productCount: productCount,
          createdAt: vendor.createdAt,
        };
      })
    );

    return NextResponse.json(
      {
        vendors: vendorsWithCounts,
        total: total,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('GET /api/admin/vendors error:', error);
    return NextResponse.json(
      {
        error: 'Internal server error: ' + error.message,
        code: 'INTERNAL_ERROR',
      },
      { status: 500 }
    );
  }
}
