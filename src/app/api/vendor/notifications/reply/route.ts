import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/db/mongodb';
import { ContactMessage } from '@/db/models';
import { requireAuth } from '@/lib/auth-utils';

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    
    // Authenticate user
    const user = await requireAuth(request);
    
    if (user.role !== 'vendor') {
      return NextResponse.json({ error: 'Vendor access required' }, { status: 403 });
    }

    const body = await request.json();
    const { message, originalNotificationId, subject } = body;

    if (!message) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    // Create a contact message for admins
    const newMessage = new ContactMessage({
      name: user.name || user.storeName || 'Vendor',
      email: user.email,
      subject: subject || `Reply from Vendor: ${user.storeName || user.name}`,
      message: message,
      type: 'vendor_reply',
      userId: user.id,
      status: 'pending',
      createdAt: new Date()
    });

    await newMessage.save();

    return NextResponse.json({ 
      message: 'Reply sent to administration successfully',
      success: true 
    });
  } catch (error: any) {
    console.error('POST /api/vendor/notifications/reply error:', error);
    
    if (error.message === 'Unauthorized') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
