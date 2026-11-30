import emailjs from '@emailjs/browser';

/**
 * INVESTRA AI — Welcome / Confirmation Email Helper (EmailJS, client-side)
 *
 * Uses @emailjs/browser directly from the browser with zero backend.
 * Reads VITE_EMAILJS_SERVICE_ID, VITE_EMAILJS_TEMPLATE_ID, and
 * VITE_EMAILJS_PUBLIC_KEY from import.meta.env.
 *
 * Honest delivery contract:
 * - Only reports "sent" when EmailJS returns a successful response.
 * - Reports "not_configured" when any env variable is missing.
 * - Reports "failed" when offline or when EmailJS rejects/errors.
 * - Never blocks saving the local demo profile.
 */

export function getEmailJsConfig() {
  const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const serviceId = (env.VITE_EMAILJS_SERVICE_ID || '').trim();
  const templateId = (env.VITE_EMAILJS_TEMPLATE_ID || '').trim();
  const publicKey = (env.VITE_EMAILJS_PUBLIC_KEY || '').trim();
  return { serviceId, templateId, publicKey };
}

export function isEmailJsConfigured() {
  const { serviceId, templateId, publicKey } = getEmailJsConfig();
  return Boolean(serviceId && templateId && publicKey);
}

/**
 * Send a welcome/confirmation email via EmailJS.
 * Never throws; returns { status: 'sent' | 'not_configured' | 'failed', message: string }.
 */
export async function sendWelcomeEmail({ name, email, experienceLevel }) {
  if (!isEmailJsConfigured()) {
    return {
      status: 'not_configured',
      message: 'Profile saved. Email is not configured on this device.',
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'failed',
      message: 'Profile saved, but the email could not be sent. Check your internet connection and try again.',
    };
  }

  const { serviceId, templateId, publicKey } = getEmailJsConfig();

  try {
    const response = await emailjs.send(
      serviceId,
      templateId,
      {
        to_name: name,
        to_email: email,
        experience_level: experienceLevel,
      },
      {
        publicKey,
      }
    );

    if (response && response.status >= 200 && response.status < 300) {
      return {
        status: 'sent',
        message: `Confirmation email sent to ${email}`,
      };
    }

    return {
      status: 'failed',
      message: 'Profile saved, but the email could not be sent. Check your internet connection and try again.',
    };
  } catch {
    return {
      status: 'failed',
      message: 'Profile saved, but the email could not be sent. Check your internet connection and try again.',
    };
  }
}
