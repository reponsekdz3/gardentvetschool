import { normalizePhoneNumber } from '../shared/schoolRules.ts';
import type { SmsEventType, SmsLogRecord } from '../shared/types.ts';

export interface DispatchSmsInput {
  studentId: string | null;
  parentId: string | null;
  recipientPhone: string;
  recipientName: string;
  eventType: SmsEventType;
  message: string;
}

export function getAfricasTalkingConfig() {
  const username = (process.env.AFRICASTALKING_USERNAME || '').trim();
  const apiKey = (process.env.AFRICASTALKING_API_KEY || '').trim();
  const senderId = (process.env.AFRICASTALKING_SENDER_ID || '').trim();
  const configured = Boolean(username && apiKey);
  const mode: 'live' | 'sandbox' | 'preview' = !configured
    ? 'preview'
    : username === 'sandbox'
    ? 'sandbox'
    : 'live';

  return { username, apiKey, senderId, configured, mode };
}

export async function dispatchAfricasTalkingSms(
  input: DispatchSmsInput
): Promise<SmsLogRecord> {
  const normalizedPhone = normalizePhoneNumber(input.recipientPhone);
  const cfg = getAfricasTalkingConfig();
  const createdAt = new Date().toISOString();
  const id = `sms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (!cfg.configured) {
    // Preview mode when Africa's Talking credentials are not yet configured in environment secrets.
    return {
      id,
      studentId: input.studentId,
      parentId: input.parentId,
      recipientPhone: normalizedPhone,
      recipientName: input.recipientName,
      eventType: input.eventType,
      message: input.message,
      provider: 'AfricasTalking',
      providerMessageId: `AT_PREVIEW_${Date.now().toString(36).toUpperCase()}`,
      deliveryStatus: 'queued_preview',
      cost: 'Preview (No Key)',
      createdAt,
    };
  }

  const endpoint =
    cfg.mode === 'sandbox'
      ? 'https://api.sandbox.africastalking.com/version1/messaging'
      : 'https://api.africastalking.com/version1/messaging';

  const bodyParams = new URLSearchParams({
    username: cfg.username,
    to: normalizedPhone,
    message: input.message,
  });
  if (cfg.senderId) {
    bodyParams.set('from', cfg.senderId);
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
        apiKey: cfg.apiKey,
      },
      body: bodyParams.toString(),
    });

    const data = (await response.json().catch(() => null)) as {
      SMSMessageData?: {
        Recipients?: Array<{
          statusCode?: number;
          status?: string;
          messageId?: string;
          cost?: string;
        }>;
      };
    } | null;

    const recipient = data?.SMSMessageData?.Recipients?.[0];
    const ok =
      response.ok &&
      recipient &&
      (recipient.statusCode === 101 ||
        recipient.statusCode === 100 ||
        recipient.statusCode === 102 ||
        recipient.status === 'Success');

    return {
      id,
      studentId: input.studentId,
      parentId: input.parentId,
      recipientPhone: normalizedPhone,
      recipientName: input.recipientName,
      eventType: input.eventType,
      message: input.message,
      provider: 'AfricasTalking',
      providerMessageId: recipient?.messageId ?? null,
      deliveryStatus: ok ? 'sent' : 'failed',
      cost: recipient?.cost ?? null,
      createdAt,
    };
  } catch (err) {
    console.error('Africa\'s Talking SMS dispatch error:', err);
    return {
      id,
      studentId: input.studentId,
      parentId: input.parentId,
      recipientPhone: normalizedPhone,
      recipientName: input.recipientName,
      eventType: input.eventType,
      message: input.message,
      provider: 'AfricasTalking',
      providerMessageId: null,
      deliveryStatus: 'failed',
      cost: null,
      createdAt,
    };
  }
}
