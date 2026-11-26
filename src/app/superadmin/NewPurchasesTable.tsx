import React from 'react';
import { prisma } from '@/lib/prisma';
import NewPurchasesClient, { PurchaseOrderItem } from './NewPurchasesClient';

export default async function NewPurchasesTable() {
  const companies = await prisma.company.findMany({
    where: {
      name: { not: 'Superadmin HQ' },
      subscriptionStatus: { not: 'Deleted' },
      OR: [
        { paidSeats: { gt: 0 } },
        { subscriptionStatus: { in: ['Active', 'Payment Pending', 'Past Due'] } },
        { payments: { some: {} } },
      ],
    },
    include: {
      users: { where: { role: 'ADMIN' }, select: { name: true, email: true } },
      subscriptions: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          plan: true,
          seatCount: true,
          unitAmount: true,
          currency: true,
          interval: true,
          status: true,
          startedAt: true,
          stripeCustomerId: true,
        },
      },
      payments: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          id: true,
          amount: true,
          currency: true,
          status: true,
          paidAt: true,
          createdAt: true,
          stripeCheckoutSessionId: true,
          stripeInvoiceId: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  const orders: PurchaseOrderItem[] = companies
    .filter((c) => c.paidSeats > 0 || c.payments.length > 0 || c.subscriptionStatus === 'Payment Pending')
    .map((company) => {
      const adminUser = company.users[0];
      const latestSub = company.subscriptions[0];
      const latestPayment = company.payments[0];

      const seats = latestSub?.seatCount || company.paidSeats || 1;
      const unitAmount = latestSub?.unitAmount ?? 100;
      const amountCents = latestPayment?.amount ?? seats * unitAmount;
      const currency = latestPayment?.currency || latestSub?.currency || 'usd';
      const isPaid =
        company.subscriptionStatus === 'Active' ||
        latestSub?.status === 'Active' ||
        latestPayment?.status === 'Paid' ||
        latestPayment?.status === 'PAID';

      const status: 'Paid' | 'Pending' | 'Failed' = isPaid
        ? 'Paid'
        : company.subscriptionStatus === 'Past Due'
        ? 'Failed'
        : 'Pending';

      const gateway =
        latestPayment?.stripeCheckoutSessionId || latestPayment?.stripeInvoiceId || latestSub?.stripeCustomerId
          ? 'Stripe Checkout'
          : 'Admin / Manual Activation';

      const purchaseDate =
        latestPayment?.paidAt ||
        company.purchaseDate ||
        latestSub?.startedAt ||
        latestPayment?.createdAt ||
        company.createdAt;

      return {
        id: latestPayment?.id || company.id,
        companyId: company.id,
        companyName: company.name,
        adminName: adminUser?.name || '',
        adminEmail: adminUser?.email || 'No email',
        whatsappNumber: company.whatsappNumber || null,
        plan: (latestSub?.plan || company.plan || 'PRO').toUpperCase(),
        seats,
        interval: latestSub?.interval || 'monthly',
        amountCents,
        currency,
        gateway,
        status,
        purchaseDate: new Date(purchaseDate).toISOString(),
      };
    });

  orders.sort((a, b) => new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime());

  return <NewPurchasesClient orders={orders} />;
}
