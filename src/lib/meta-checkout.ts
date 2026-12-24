import { getClientIp } from '@/lib/rate-limit';
import { prisma } from '@/lib/prisma';
import { registerMetaConsent, sanitizeAttribution, sendMetaCapiEvent, sha256Hex, type MetaAttributionInput, type MetaAttributionRecord } from '@/lib/meta-capi';

export type MetaCheckoutAttribution = {
  attribution: MetaAttributionRecord;
  emailHash: string;
  phoneHash: string | null;
  seats: number;
};

export function metaCheckoutKey(ref: string) {
  return 'meta_attr_checkout_' + ref;
}

export async function prepareMetaCheckout(
  req: Request, input: MetaAttributionInput | undefined, params: URLSearchParams,
  customer: { email: string; phone?: string; seats: number },
) {
  const attribution = sanitizeAttribution(input, {
    ip: getClientIp(req.headers),
    userAgent: req.headers.get('user-agent'),
    origin: new URL(req.url).origin,
  });
  if (!attribution) return null;

  try {
    if (!await registerMetaConsent(attribution.consentId)) return null;
    const ref = crypto.randomUUID();
    const phone = customer.phone?.replace(/\D/g, '');
    const checkout: MetaCheckoutAttribution = {
      attribution,
      emailHash: await sha256Hex(customer.email),
      phoneHash: phone && phone.length >= 7 ? await sha256Hex(phone) : null,
      seats: customer.seats,
    };
    // Store the attribution before Stripe can send an invoice, even if it arrives
    // before checkout.session.completed. Stripe metadata carries only the reference.
    await prisma.setting.create({ data: { key: metaCheckoutKey(ref), value: JSON.stringify(checkout) } });
    params.set('metadata[metaCheckoutRef]', ref);
    if (params.get('mode') === 'subscription') params.set('subscription_data[metadata][metaCheckoutRef]', ref);
    return checkout;
  } catch {
    console.warn('Unable to record Meta attribution for Checkout');
    return null;
  }
}

export async function trackCreatedCheckout(
  checkout: MetaCheckoutAttribution | null,
  stripe: { id: string; livemode?: boolean },
  amount: number,
  currency: string,
) {
  if (!checkout) return null;
  const eventId = `ic_${stripe.id}`;
  if (typeof stripe.livemode === 'boolean') {
    try {
      await sendMetaCapiEvent({
        eventName: 'InitiateCheckout',
        eventId,
        testMode: !stripe.livemode,
        ...checkout,
        numItems: checkout.seats,
        value: amount,
        currency,
      });
    } catch {
      console.warn('Unable to send Meta checkout event');
    }
  }
  return stripe.livemode === true ? { eventId, value: amount, currency: currency.toUpperCase(), numItems: checkout.seats } : null;
}
