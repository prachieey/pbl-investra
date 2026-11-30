/**
 * INVESTRA Welcome & Confirmation Email Utility
 *
 * Dual-mode delivery:
 * 1. Live mode: If VITE_EMAILJS_SERVICE_ID, VITE_EMAILJS_TEMPLATE_ID, and
 *    VITE_EMAILJS_PUBLIC_KEY are configured in .env, sends a real confirmation
 *    email directly to the user's inbox via EmailJS REST API (no backend required).
 * 2. Simulated mode: If no EmailJS keys are configured (or if offline/network fails),
 *    generates a structured Welcome to INVESTRA confirmation email record locally
 *    for the in-app confirmation preview experience.
 */

const EMAIL_LOG_KEY = 'investra_welcome_emails_v1';

function getEmailJsConfig() {
  const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const serviceId = (env.VITE_EMAILJS_SERVICE_ID || '').trim();
  const templateId = (env.VITE_EMAILJS_TEMPLATE_ID || '').trim();
  const publicKey = (env.VITE_EMAILJS_PUBLIC_KEY || '').trim();
  return { serviceId, templateId, publicKey };
}

export function isRealEmailConfigured() {
  const { serviceId, templateId, publicKey } = getEmailJsConfig();
  return Boolean(serviceId && templateId && publicKey);
}

export function generateConfirmationCode() {
  const num = Math.floor(100000 + Math.random() * 900000);
  return String(num);
}

function saveEmailRecord(record) {
  try {
    const raw = localStorage.getItem(EMAIL_LOG_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(list) ? list : [];
    const updated = [record, ...safeList].slice(0, 10);
    localStorage.setItem(EMAIL_LOG_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage failures
  }
}

export function getLatestWelcomeEmail(email) {
  try {
    const raw = localStorage.getItem(EMAIL_LOG_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return null;
    if (!email) return list[0] || null;
    return list.find((item) => item.to?.toLowerCase() === email.toLowerCase()) || null;
  } catch {
    return null;
  }
}

/**
 * Sends a Welcome / Confirmation email for a newly registered user.
 * Never throws; always returns { ok, mode: 'live' | 'simulated', record, note? }.
 */
export async function sendWelcomeEmail({ name, email, role, confirmationCode }) {
  const code = confirmationCode || generateConfirmationCode();
  const sentAt = new Date().toISOString();

  const baseRecord = {
    id: `mail_${Date.now()}`,
    from: 'INVESTRA Terminal <welcome@investra.ai>',
    to: email,
    recipientName: name,
    role: role || 'Active Equity Trader',
    subject: 'Welcome to INVESTRA — Confirm your terminal access',
    confirmationCode: code,
    sentAt,
    mode: 'simulated',
    note: null,
  };

  if (isRealEmailConfigured()) {
    const { serviceId, templateId, publicKey } = getEmailJsConfig();
    try {
      const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: serviceId,
          template_id: templateId,
          user_id: publicKey,
          template_params: {
            to_name: name,
            to_email: email,
            user_role: role || 'Active Equity Trader',
            confirmation_code: code,
            app_name: 'INVESTRA AI',
            subject: baseRecord.subject,
          },
        }),
      });

      if (response.ok) {
        const liveRecord = {
          ...baseRecord,
          mode: 'live',
          note: 'Delivered via EmailJS to recipient inbox.',
        };
        saveEmailRecord(liveRecord);
        return { ok: true, mode: 'live', record: liveRecord };
      }

      const errText = await response.text().catch(() => '');
      const fallbackRecord = {
        ...baseRecord,
        mode: 'simulated',
        note: `EmailJS returned ${response.status}${errText ? `: ${errText}` : ''}. Showing in-app confirmation preview instead.`,
      };
      saveEmailRecord(fallbackRecord);
      return { ok: true, mode: 'simulated', record: fallbackRecord };
    } catch {
      const fallbackRecord = {
        ...baseRecord,
        mode: 'simulated',
        note: 'Network unavailable for live email delivery. Showing in-app confirmation preview instead.',
      };
      saveEmailRecord(fallbackRecord);
      return { ok: true, mode: 'simulated', record: fallbackRecord };
    }
  }

  saveEmailRecord(baseRecord);
  return { ok: true, mode: 'simulated', record: baseRecord };
}
