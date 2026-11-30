import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { activateTrialRequest, isTrialAutoApproveEnabled } from '@/lib/trial-approval';

export async function POST(req: Request) {
  try {
    const rateLimit = checkRateLimit(`trial-request:${getClientIp(req.headers)}`, 10, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a minute before trying again.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { companyName, adminEmail, whatsappNumber, seatCount } = body;

    if (!companyName || typeof companyName !== 'string' || companyName.trim().length < 2) {
      return NextResponse.json(
        { error: 'Company or Workspace name must be at least 2 characters.' },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!adminEmail || typeof adminEmail !== 'string' || !emailRegex.test(adminEmail.trim())) {
      return NextResponse.json(
        { error: 'A valid business work email is required.' },
        { status: 400 }
      );
    }

    if (!whatsappNumber || typeof whatsappNumber !== 'string' || whatsappNumber.trim().replace(/[^0-9]/g, '').length < 7) {
      return NextResponse.json(
        { error: 'A valid WhatsApp phone number (with country code, e.g. +1... or +880...) is required.' },
        { status: 400 }
      );
    }

    const parsedSeatCount = Math.max(1, Math.min(1000, Number(seatCount) || 10));
    const cleanEmail = adminEmail.trim().toLowerCase();
    const cleanCompany = companyName.trim();
    const cleanWhatsapp = whatsappNumber.trim();

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
      include: { company: true },
    });

    if (existingUser && (existingUser.company?.subscriptionStatus === 'Trialing' || existingUser.company?.subscriptionStatus === 'Active')) {
      return NextResponse.json(
        {
          error: `Your workspace "${existingUser.company?.name}" is already ${existingUser.company.subscriptionStatus}. You can manage team members from your admin console!`,
        },
        { status: 400 }
      );
    }

    // Check if there is already a PENDING trial request
    const existingPending = await prisma.trialRequest.findFirst({
      where: {
        adminEmail: cleanEmail,
        status: 'PENDING',
      },
    });

    if (existingPending) {
      return NextResponse.json({
        success: true,
        alreadyPending: true,
        message: 'Your 14-day free trial request for this email is already submitted and pending approval. Our team will contact you on WhatsApp shortly!',
      });
    }

    // Create the trial request
    const trialRequest = await prisma.trialRequest.create({
      data: {
        companyName: cleanCompany,
        adminEmail: cleanEmail,
        whatsappNumber: cleanWhatsapp,
        seatCount: parsedSeatCount,
        status: 'PENDING',
      },
    });

    // If Superadmin enabled Auto Approve, activate the 14-day free trial immediately
    const autoApprove = await isTrialAutoApproveEnabled();
    if (autoApprove) {
      const approval = await activateTrialRequest(trialRequest.id);
      if (approval.success) {
        return NextResponse.json({
          success: true,
          autoApproved: true,
          requestId: trialRequest.id,
          companyId: approval.companyId,
          message:
            'Your 14-day Free Trial has been automatically approved and activated! Please check your email for your login details to start tracking right away.',
        });
      }
    }

    return NextResponse.json({
      success: true,
      autoApproved: false,
      requestId: trialRequest.id,
      message: 'Your 14-day free trial request has been successfully submitted! Our team will review your application and reach out to you directly on WhatsApp / Email within a few hours to activate your workspace.',
    });
  } catch (error) {
    console.error('Error submitting trial request:', error);
    return NextResponse.json(
      { error: 'Internal server error processing trial request.' },
      { status: 500 }
    );
  }
}
