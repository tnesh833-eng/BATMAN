import nodemailer from 'nodemailer';

export const FOUNDER_EMAIL = 'db7059858@gmail.com';

function createMailTransporter(host: string, port: number, user: string, pass: string) {
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
}

export function hasHttpEmailProvider(): boolean {
  return Boolean(
    process.env['RESEND_API_KEY'] ||
    process.env['BREVO_API_KEY'] ||
    process.env['SENDGRID_API_KEY'],
  );
}

interface OutgoingMail {
  to: string;
  cc?: string;
  replyTo?: string;
  subject: string;
  text: string;
}

interface DeliveryResult {
  ok: boolean;
  configured: boolean;
  provider: 'resend' | 'brevo' | 'sendgrid' | 'smtp' | 'none';
  error?: string;
}

function parseAddress(value: string): { name: string; email: string } {
  const match = value.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (match) {
    return { name: match[1].replace(/^["']|["']$/g, '').trim() || 'IDEA BRIDGE', email: match[2].trim() };
  }
  return { name: 'IDEA BRIDGE', email: value.trim() };
}

async function sendWithResend(apiKey: string, mail: OutgoingMail): Promise<DeliveryResult> {
  const from =
    process.env['RESEND_FROM'] ||
    process.env['EMAIL_FROM'] ||
    `IdeaBridge <onboarding@resend.dev>`;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [mail.to],
        cc: mail.cc ? [mail.cc] : undefined,
        reply_to: mail.replyTo,
        subject: mail.subject,
        text: mail.text,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('Resend email failed:', res.status, detail.slice(0, 500));
      return { ok: false, configured: true, provider: 'resend', error: `HTTP ${res.status}` };
    }
    return { ok: true, configured: true, provider: 'resend' };
  } catch (error) {
    console.error('Resend email error:', error);
    return {
      ok: false,
      configured: true,
      provider: 'resend',
      error: error instanceof Error ? error.message : 'unknown',
    };
  }
}

async function sendWithBrevo(apiKey: string, mail: OutgoingMail): Promise<DeliveryResult> {
  const sender = parseAddress(
    process.env['EMAIL_FROM'] ||
      process.env['SMTP_FROM'] ||
      process.env['SMTP_USER'] ||
      FOUNDER_EMAIL,
  );
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: sender.name, email: sender.email },
        to: [{ email: mail.to }],
        cc: mail.cc ? [{ email: mail.cc }] : undefined,
        replyTo: mail.replyTo ? { email: mail.replyTo } : undefined,
        subject: mail.subject,
        textContent: mail.text,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('Brevo email failed:', res.status, detail.slice(0, 500));
      return { ok: false, configured: true, provider: 'brevo', error: `HTTP ${res.status}` };
    }
    return { ok: true, configured: true, provider: 'brevo' };
  } catch (error) {
    console.error('Brevo email error:', error);
    return {
      ok: false,
      configured: true,
      provider: 'brevo',
      error: error instanceof Error ? error.message : 'unknown',
    };
  }
}

async function sendWithSendgrid(apiKey: string, mail: OutgoingMail): Promise<DeliveryResult> {
  const sender = parseAddress(
    process.env['EMAIL_FROM'] ||
      process.env['SMTP_FROM'] ||
      process.env['SMTP_USER'] ||
      FOUNDER_EMAIL,
  );
  try {
    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: mail.to }],
            cc: mail.cc ? [{ email: mail.cc }] : undefined,
          },
        ],
        from: { email: sender.email, name: sender.name },
        reply_to: mail.replyTo ? { email: mail.replyTo } : undefined,
        subject: mail.subject,
        content: [{ type: 'text/plain', value: mail.text }],
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('SendGrid email failed:', res.status, detail.slice(0, 500));
      return { ok: false, configured: true, provider: 'sendgrid', error: `HTTP ${res.status}` };
    }
    return { ok: true, configured: true, provider: 'sendgrid' };
  } catch (error) {
    console.error('SendGrid email error:', error);
    return {
      ok: false,
      configured: true,
      provider: 'sendgrid',
      error: error instanceof Error ? error.message : 'unknown',
    };
  }
}

async function deliverEmail(mail: OutgoingMail): Promise<DeliveryResult> {
  if (!mail.to) {
    return { ok: false, configured: false, provider: 'none', error: 'Missing recipient email' };
  }

  let lastFailure: DeliveryResult | null = null;

  const resendKey = (process.env['RESEND_API_KEY'] ?? '').trim();
  if (resendKey) {
    const res = await sendWithResend(resendKey, mail);
    if (res.ok) return res;
    lastFailure = res;
  }

  const brevoKey = (process.env['BREVO_API_KEY'] ?? '').trim();
  if (brevoKey) {
    const res = await sendWithBrevo(brevoKey, mail);
    if (res.ok) return res;
    lastFailure = res;
  }

  const sendgridKey = (process.env['SENDGRID_API_KEY'] ?? '').trim();
  if (sendgridKey) {
    const res = await sendWithSendgrid(sendgridKey, mail);
    if (res.ok) return res;
    lastFailure = res;
  }

  const host = (process.env['SMTP_HOST'] ?? '').trim();
  const port = Number(process.env['SMTP_PORT'] || 587);
  const user = (process.env['SMTP_USER'] ?? '').trim();
  const pass = (process.env['SMTP_PASS'] ?? '').trim();
  if (host && user && pass) {
    try {
      const transporter = createMailTransporter(host, port, user, pass);
      await transporter.sendMail({
        from: process.env['SMTP_FROM'] || user,
        to: mail.to,
        cc: mail.cc,
        replyTo: mail.replyTo,
        subject: mail.subject,
        text: mail.text,
      });
      return { ok: true, configured: true, provider: 'smtp' };
    } catch (error) {
      console.error('SMTP email send failed:', error);
      return {
        ok: false,
        configured: true,
        provider: 'smtp',
        error: error instanceof Error ? error.message : 'unknown',
      };
    }
  }

  if (lastFailure) return lastFailure;
  return { ok: false, configured: false, provider: 'none' };
}

export interface InquiryEmailPayload {
  inquiryCode: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  educationBackground: string;
  linkedinProfileUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  otherLinks?: string[];
  projectTitle: string;
  websiteCategory: string;
  projectDescription: string;
  additionalRequirements?: string;
  requiredPages: string;
  requiredFeatures: string;
  referenceWebsites: string;
  referenceFiles?: Array<{ name: string; url: string }>;
  pptTopic?: string;
  slideCount?: number;
  preferredDeliveryDate: string;
  isFirstProject: boolean;
  orderNumberForCustomer?: number;
  pricingTier?: string;
  calculatedPriceInr?: number;
  previousProjectRef: string;
  projectSummary: string;
}

export async function sendAdminInquiryEmail(
  recipientEmail: string,
  payload: InquiryEmailPayload,
): Promise<{ status: string; detail: string }> {
  if (!recipientEmail) {
    return {
      status: 'Saved (SMTP Not Configured)',
      detail: 'Inquiry saved in database.',
    };
  }

  const priceLabel =
    payload.calculatedPriceInr === 0 || payload.pricingTier === 'FREE_FIRST_ORDER'
      ? 'FREE (First Eligible Project — ₹0)'
      : `₹${payload.calculatedPriceInr ?? 900} (Order #${payload.orderNumberForCustomer ?? 2})`;

  const refFilesText =
    payload.referenceFiles && payload.referenceFiles.length > 0
      ? payload.referenceFiles.map((f) => `- ${f.name}: ${f.url}`).join('\n')
      : 'None';

  const textBody = [
    `New IDEA BRIDGE Service & Project Inquiry: ${payload.inquiryCode}`,
    ``,
    `Client Name: ${payload.name}`,
    `Email: ${payload.email}`,
    `LinkedIn Profile (Verified): ${payload.linkedinProfileUrl || 'Not provided'}`,
    `Phone (Optional): ${payload.phone || 'Not provided'}`,
    `City: ${payload.city || 'Not provided'}`,
    `Education / Professional Background: ${payload.educationBackground || 'Not provided'}`,
    `GitHub: ${payload.githubUrl || 'Not provided'}`,
    `Portfolio: ${payload.portfolioUrl || 'Not provided'}`,
    `Other Links: ${payload.otherLinks && payload.otherLinks.length > 0 ? payload.otherLinks.join(', ') : 'None'}`,
    ``,
    `Service Category: ${payload.websiteCategory}`,
    `Project Title: ${payload.projectTitle}`,
    `Order # for Customer: #${payload.orderNumberForCustomer ?? (payload.isFirstProject ? 1 : 2)}`,
    `Calculated Pricing: ${priceLabel}`,
    `Preferred Delivery Date: ${payload.preferredDeliveryDate || 'Flexible'}`,
    payload.pptTopic ? `PPT Topic: ${payload.pptTopic} (${payload.slideCount || 10} slides)` : '',
    ``,
    `Project Description:`,
    payload.projectDescription,
    ``,
    `Additional Requirements: ${payload.additionalRequirements || 'None'}`,
    `Required Pages: ${payload.requiredPages || 'Not specified'}`,
    `Required Features: ${payload.requiredFeatures || 'Not specified'}`,
    `Reference Website: ${payload.referenceWebsites || 'None'}`,
    `Reference Files:`,
    refFilesText,
    ``,
    `Generated Summary:`,
    payload.projectSummary || 'N/A',
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const result = await deliverEmail({
    to: recipientEmail,
    replyTo: payload.email,
    subject: `[IDEA BRIDGE] Project Inquiry ${payload.inquiryCode} — ${payload.projectTitle}`,
    text: textBody,
  });

  if (result.ok) {
    return { status: 'Sent', detail: `Delivered to ${recipientEmail}` };
  }
  if (!result.configured) {
    return {
      status: 'Saved (SMTP Not Configured)',
      detail:
        'Inquiry saved in database. Configure RESEND_API_KEY (recommended on Render) or SMTP_HOST, SMTP_USER, and SMTP_PASS to send live email.',
    };
  }
  return {
    status: 'Delivery Failed (Saved in DB)',
    detail: 'Email dispatch failed; full inquiry remains saved in Admin Dashboard.',
  };
}

export interface ShowcaseInquiryEmailPayload {
  projectTitle: string;
  creatorDisplayName: string;
  senderName: string;
  senderEmail: string;
  organization: string;
  message: string;
}

export async function sendShowcaseProjectInquiryEmail(
  creatorEmail: string,
  adminFallbackEmail: string,
  payload: ShowcaseInquiryEmailPayload,
): Promise<{ status: string; detail: string }> {
  if (!creatorEmail) {
    return {
      status: 'Saved (SMTP Not Configured)',
      detail: 'Your inquiry was recorded securely for private creator & admin review without exposing private contact details.',
    };
  }

  const textBody = [
    `New Project Showcase Inquiry via IDEA BRIDGE`,
    ``,
    `Project: ${payload.projectTitle}`,
    `Recipient Creator: ${payload.creatorDisplayName}`,
    ``,
    `From: ${payload.senderName}`,
    `Reply Email: ${payload.senderEmail}`,
    `Organization / Company: ${payload.organization || 'Not specified'}`,
    ``,
    `Message:`,
    payload.message,
    ``,
    `--`,
    `Sent through IDEA BRIDGE Project Showcase. Your personal email address remains hidden from public view.`,
  ].join('\n');

  const result = await deliverEmail({
    to: creatorEmail,
    cc: adminFallbackEmail && adminFallbackEmail !== creatorEmail ? adminFallbackEmail : undefined,
    replyTo: payload.senderEmail,
    subject: `[IDEA BRIDGE Project Showcase] Inquiry for "${payload.projectTitle}"`,
    text: textBody,
  });

  if (result.ok) {
    return { status: 'Sent Privately', detail: 'Delivered privately to the project creator via IDEA BRIDGE.' };
  }
  if (!result.configured) {
    return {
      status: 'Saved (SMTP Not Configured)',
      detail: 'Your inquiry was recorded securely for private creator & admin review without exposing private contact details.',
    };
  }
  return {
    status: 'Delivery Failed (Saved in DB)',
    detail: 'Email dispatch failed; your inquiry remains saved securely for moderation review.',
  };
}

export async function sendAdminRequirementEmail(
  recipientEmail: string,
  payload: {
    requirementCode: string;
    fullName: string;
    email: string;
    contactNumber: string;
    whatsappNumber: string;
    projectName: string;
    projectCategory: string;
    requiredServices: string[];
    projectDescription: string;
    budget: string;
    expectedDeliveryDate: string;
  },
): Promise<{ status: string }> {
  if (!recipientEmail) {
    return { status: 'Saved (In-App Notification Active)' };
  }

  const result = await deliverEmail({
    to: recipientEmail,
    replyTo: payload.email,
    subject: `[IDEA BRIDGE] New Project Requirement ${payload.requirementCode} — ${payload.projectName}`,
    text: [
      `New Project Requirement Received: ${payload.requirementCode}`,
      `Name: ${payload.fullName}`,
      `Email: ${payload.email}`,
      `Contact: ${payload.contactNumber} | WhatsApp: ${payload.whatsappNumber || payload.contactNumber}`,
      `Project Name: ${payload.projectName} (${payload.projectCategory})`,
      `Required Services: ${payload.requiredServices.join(', ')}`,
      `Budget: ${payload.budget || 'Not specified'} | Delivery: ${payload.expectedDeliveryDate || 'Flexible'}`,
      ``,
      `Description:`,
      payload.projectDescription,
    ].join('\n'),
  });

  if (result.ok) return { status: 'Sent' };
  if (!result.configured) return { status: 'Saved (In-App Notification Active)' };
  return { status: 'Delivery Failed (Saved in DB)' };
}

export async function sendAdminShowcaseEmail(
  recipientEmail: string,
  payload: {
    submissionCode: string;
    title: string;
    category: string;
    technologiesUsed?: string;
    summary?: string;
    documentation?: string;
    developerName: string;
    institutionName: string;
    collegeName: string;
    contactEmail: string;
    contactNumber?: string;
    demoUrl?: string;
    githubUrl?: string;
    linkedinUrl?: string;
    freelancePermissionGranted?: boolean;
  },
): Promise<{ status: string }> {
  if (!recipientEmail) {
    return { status: 'Saved (In-App Notification Active)' };
  }

  const safeReplyTo =
    payload.contactEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.contactEmail.trim())
      ? payload.contactEmail.trim()
      : undefined;

  const result = await deliverEmail({
    to: recipientEmail,
    replyTo: safeReplyTo,
    subject: `[IDEA BRIDGE] New Project Submitted: ${payload.title} (${payload.submissionCode})`,
    text: [
      `Hello Founder,`,
      ``,
      `A customer / student has submitted a new project on IDEA BRIDGE Showcase.`,
      ``,
      `Submission ID: ${payload.submissionCode}`,
      `Project Name: ${payload.title}`,
      `Category: ${payload.category}`,
      payload.technologiesUsed ? `Technologies Used: ${payload.technologiesUsed}` : null,
      `Creator Name: ${payload.developerName || 'Not provided'}`,
      `Institution / College: ${[payload.institutionName, payload.collegeName].filter(Boolean).join(' / ') || 'N/A'}`,
      `Contact Email: ${payload.contactEmail || 'Not provided'}`,
      payload.contactNumber ? `Contact Number: ${payload.contactNumber}` : null,
      payload.linkedinUrl ? `LinkedIn URL: ${payload.linkedinUrl}` : null,
      payload.demoUrl ? `Live Project URL: ${payload.demoUrl}` : null,
      payload.githubUrl ? `GitHub URL: ${payload.githubUrl}` : null,
      `Global Freelance Distribution Opt-In: ${payload.freelancePermissionGranted ? 'Yes' : 'No (IDEA BRIDGE Only)'}`,
      ``,
      payload.summary ? `Short Description:\n${payload.summary}` : null,
      payload.documentation ? `\nArchitecture & Usage Notes:\n${payload.documentation}` : null,
      ``,
      `Manage or review showcase entries from your Admin Dashboard (/admin).`,
    ]
      .filter((line): line is string => line !== null)
      .join('\n'),
  });

  if (result.ok) return { status: 'Sent' };
  if (!result.configured) return { status: 'Saved (In-App Notification Active)' };
  return { status: 'Delivery Failed (Saved in DB)' };
}

export async function sendAdminCallBookingEmail(
  recipientEmail: string,
  payload: {
    bookingCode: string;
    fullName: string;
    email: string;
    phone: string;
    whatsappNumber: string;
    callTopic: string;
    meetingMode: string;
    preferredDate: string;
    preferredTimeSlot: string;
    notes: string;
  },
): Promise<{ status: string }> {
  if (!recipientEmail) {
    return { status: 'Saved (In-App Notification Active)' };
  }

  const result = await deliverEmail({
    to: recipientEmail,
    replyTo: payload.email,
    subject: `[IDEA BRIDGE] New Call Booking ${payload.bookingCode} — ${payload.fullName}`,
    text: [
      `New Discovery Call Booking: ${payload.bookingCode}`,
      `Name: ${payload.fullName}`,
      `Email: ${payload.email}`,
      `Phone: ${payload.phone} | WhatsApp: ${payload.whatsappNumber || payload.phone}`,
      `Topic: ${payload.callTopic}`,
      `Meeting Mode: ${payload.meetingMode}`,
      `Preferred Date: ${payload.preferredDate}`,
      `Preferred Time Slot: ${payload.preferredTimeSlot}`,
      ``,
      `Notes:`,
      payload.notes || 'None',
    ].join('\n'),
  });

  if (result.ok) return { status: 'Sent' };
  if (!result.configured) return { status: 'Saved (In-App Notification Active)' };
  return { status: 'Delivery Failed (Saved in DB)' };
}

export async function sendAdminContactEmail(
  recipientEmail: string,
  payload: {
    name: string;
    email: string;
    subject: string;
    message: string;
  },
): Promise<{ status: string }> {
  if (!recipientEmail) {
    return { status: 'Saved (In-App Notification Active)' };
  }

  const cleanEmail = String(payload.email || '').trim();
  const safeReplyTo =
    cleanEmail &&
    cleanEmail.toLowerCase() !== 'guest@ideabridge.local' &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
      ? cleanEmail
      : undefined;

  const result = await deliverEmail({
    to: recipientEmail,
    replyTo: safeReplyTo,
    subject: `[IDEA BRIDGE] New Message from ${payload.name}: ${payload.subject}`,
    text: [
      `Hello Founder,`,
      ``,
      `A customer / student sent a new message on IDEA BRIDGE Contact:`,
      ``,
      `Name: ${payload.name}`,
      `Email: ${cleanEmail || 'Not provided'}`,
      `Subject: ${payload.subject}`,
      ``,
      `Message:`,
      payload.message,
      ``,
      `You can also view all messages in your Admin Dashboard (/admin).`,
    ].join('\n'),
  });

  if (result.ok) return { status: 'Sent' };
  if (!result.configured) return { status: 'Saved (In-App Notification Active)' };
  return { status: 'Delivery Failed (Saved in DB)' };
}
