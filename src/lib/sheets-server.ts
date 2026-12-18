import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  clientInquiries,
  projectRequirements,
  showcaseProjects,
  siteSettings,
} from '../db/schema.ts';
import type { GoogleSheetLink, GoogleSheetsConfig } from '../types/platform.ts';

export type SheetDatasetKey = 'orders' | 'showcase' | 'requirements';

export const SPREADSHEET_META: Record<
  SheetDatasetKey,
  { title: string; sheetTabName: string; headers: string[] }
> = {
  orders: {
    title: 'Idea Bridge – Services Orders',
    sheetTabName: 'Services Orders',
    headers: [
      'Order ID',
      'Submitted At',
      'Customer Name',
      'Email',
      'Contact / Phone',
      'Service Category',
      'Project Title',
      'Order #',
      'Pricing (INR)',
      'Order Status',
      'Requirements / Description',
      'Reference Files',
      'Expected Delivery Date',
    ],
  },
  showcase: {
    title: 'Idea Bridge – Project Showcase',
    sheetTabName: 'Project Showcase',
    headers: [
      'Submission ID',
      'Submitted At',
      'Project Name',
      'Category',
      'Technologies Used',
      'Short Description',
      'Project Details',
      'Developer Name',
      'Institution Name',
      'College Name',
      'Contact Email',
      'Contact Number (Private)',
      'LinkedIn Profile URL',
      'Live Project URL',
      'GitHub Repository URL',
      'Screenshot URLs',
      'Documentation / PDF URLs',
      'Moderation Status',
      'Freelance Permission',
      'Freelance Distribution',
    ],
  },
  requirements: {
    title: 'Idea Bridge – Project Requirements',
    sheetTabName: 'Project Requirements',
    headers: [
      'Requirement ID',
      'Submitted At',
      'Full Name',
      'Email Address',
      'Contact Number',
      'WhatsApp Number',
      'Project Name',
      'Project Category',
      'Required Services',
      'Technologies',
      'Project Features',
      'Project Description',
      'Budget',
      'Expected Delivery Date',
      'Additional Requirements',
      'Reference File URLs',
      'Status',
    ],
  },
};

function sanitizeCellForSheet(value: unknown): string {
  const s = String(value ?? '').trim();
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

export async function getStoredSheetsConfig(): Promise<GoogleSheetsConfig> {
  const rows = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, 'sheets_config'))
    .limit(1);
  if (rows.length === 0) return {};
  return (rows[0].value ?? {}) as GoogleSheetsConfig;
}

export async function saveStoredSheetsConfig(config: GoogleSheetsConfig): Promise<void> {
  const value = config as unknown as Record<string, unknown>;
  await db
    .insert(siteSettings)
    .values({ key: 'sheets_config', value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: { value, updatedAt: new Date() },
    });
}

async function resolveFirstTabName(accessToken: string, spreadsheetId: string): Promise<string> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Unable to inspect Google Spreadsheet (${res.status}): ${errText.slice(0, 200)}`);
  }
  const json = (await res.json()) as {
    sheets?: Array<{ properties?: { title?: string } }>;
  };
  const title = json.sheets?.[0]?.properties?.title;
  if (!title) {
    throw new Error('Spreadsheet contains no worksheet tabs.');
  }
  return title;
}

async function createSpreadsheetWithHeaders(
  accessToken: string,
  key: SheetDatasetKey,
): Promise<GoogleSheetLink> {
  const spec = SPREADSHEET_META[key];
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title: spec.title },
      sheets: [
        {
          properties: {
            title: spec.sheetTabName,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  if (!createRes.ok) {
    const text = await createRes.text();
    throw new Error(`Failed creating "${spec.title}" (${createRes.status}): ${text.slice(0, 220)}`);
  }

  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const tabName = created.sheets?.[0]?.properties?.title || spec.sheetTabName;
  const range = `${tabName}!A1`;
  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [spec.headers] }),
    },
  );

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    title: spec.title,
    sheetTabName: tabName,
  };
}

export async function provisionAllThreeSpreadsheets(
  accessToken: string,
  forceRecreate = false,
): Promise<GoogleSheetsConfig> {
  const existing = forceRecreate ? {} : await getStoredSheetsConfig();
  const next: GoogleSheetsConfig = { ...existing };

  for (const key of ['orders', 'showcase', 'requirements'] as SheetDatasetKey[]) {
    const current = next[key];
    let isValid = false;
    if (current?.spreadsheetId && !forceRecreate) {
      try {
        const resolvedTab = await resolveFirstTabName(accessToken, current.spreadsheetId);
        next[key] = { ...current, sheetTabName: resolvedTab };
        isValid = true;
      } catch {
        isValid = false;
      }
    }
    if (!isValid) {
      next[key] = await createSpreadsheetWithHeaders(accessToken, key);
    }
  }

  await saveStoredSheetsConfig(next);
  return next;
}

async function appendRowsToSpreadsheet(
  accessToken: string,
  sheet: GoogleSheetLink,
  rows: string[][],
): Promise<void> {
  if (rows.length === 0) return;
  const tabName = sheet.sheetTabName || (await resolveFirstTabName(accessToken, sheet.spreadsheetId));
  const range = `${tabName}!A1`;
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheet.spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        majorDimension: 'ROWS',
        values: rows.map((row) => row.map(sanitizeCellForSheet)),
      }),
    },
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Append failed (${res.status}): ${errText.slice(0, 220)}`);
  }
}

export function formatInquiryForSheet(
  inq: typeof clientInquiries.$inferSelect,
  appOrigin: string,
): string[] {
  const files = Array.isArray(inq.referenceFiles)
    ? inq.referenceFiles
        .map((f) => `${f.name}: ${f.url.startsWith('/') ? `${appOrigin}${f.url}` : f.url}`)
        .join(' | ')
    : '';
  return [
    inq.inquiryCode,
    inq.createdAt ? new Date(inq.createdAt).toISOString() : new Date().toISOString(),
    inq.name,
    inq.email,
    inq.phone || 'Not provided',
    inq.websiteCategory,
    inq.projectTitle,
    `#${inq.orderNumberForCustomer ?? 1}`,
    inq.calculatedPriceInr === 0 ? '0 (FREE)' : String(inq.calculatedPriceInr ?? 0),
    inq.eligibilityStatus,
    `${inq.projectDescription}${inq.additionalRequirements ? ` | Notes: ${inq.additionalRequirements}` : ''}`,
    files,
    inq.preferredDeliveryDate || 'Flexible',
  ];
}

export function formatShowcaseForSheet(
  proj: typeof showcaseProjects.$inferSelect,
  appOrigin: string,
): string[] {
  const shots = Array.isArray(proj.screenshots)
    ? proj.screenshots.map((u) => (u.startsWith('/') ? `${appOrigin}${u}` : u)).join(' | ')
    : '';
  const docs = Array.isArray(proj.documentationFiles)
    ? proj.documentationFiles
        .map((d) => `${d.name}: ${d.url.startsWith('/') ? `${appOrigin}${d.url}` : d.url}`)
        .join(' | ')
    : '';
  return [
    proj.submissionCode || `SHW-${proj.id}`,
    proj.createdAt ? new Date(proj.createdAt).toISOString() : new Date().toISOString(),
    proj.title,
    proj.category,
    proj.technologiesUsed,
    proj.summary,
    proj.documentation,
    proj.isAnonymous ? `${proj.displayName} (Anonymous Public)` : proj.displayName,
    proj.institutionName || '',
    proj.collegeName || '',
    proj.contactEmail,
    proj.contactNumber || '',
    proj.linkedinUrl || '',
    proj.demoUrl || '',
    proj.githubUrl || '',
    shots,
    docs,
    proj.moderationStatus,
    proj.freelancePermissionGranted ? 'Granted (Optional Opt-In)' : 'Not Granted',
    proj.freelancePermissionGranted
      ? `${Array.isArray(proj.freelancePlatforms) ? proj.freelancePlatforms.join(', ') : ''} [${proj.freelanceSyncStatus || 'Queued'}]`
      : 'IDEA BRIDGE Only',
  ];
}

export function formatRequirementForSheet(
  reqRow: typeof projectRequirements.$inferSelect,
  appOrigin: string,
): string[] {
  const files = Array.isArray(reqRow.referenceFiles)
    ? reqRow.referenceFiles
        .map((f) => `${f.name}: ${f.url.startsWith('/') ? `${appOrigin}${f.url}` : f.url}`)
        .join(' | ')
    : '';
  return [
    reqRow.requirementCode,
    reqRow.createdAt ? new Date(reqRow.createdAt).toISOString() : new Date().toISOString(),
    reqRow.fullName,
    reqRow.email,
    reqRow.contactNumber,
    reqRow.whatsappNumber || reqRow.contactNumber,
    reqRow.projectName,
    reqRow.projectCategory,
    Array.isArray(reqRow.requiredServices) ? reqRow.requiredServices.join(', ') : '',
    reqRow.technologies,
    reqRow.projectFeatures,
    reqRow.projectDescription,
    reqRow.budget || 'Not specified',
    reqRow.expectedDeliveryDate || 'Flexible',
    reqRow.additionalRequirements || '',
    files,
    reqRow.status,
  ];
}

export async function syncPendingRecordsToGoogleSheets(
  accessToken: string,
  appOrigin: string,
): Promise<{
  config: GoogleSheetsConfig;
  syncedCounts: { orders: number; showcase: number; requirements: number };
}> {
  const config = await provisionAllThreeSpreadsheets(accessToken, false);
  const syncedCounts = { orders: 0, showcase: 0, requirements: 0 };

  if (config.orders) {
    const pendingOrders = await db
      .select()
      .from(clientInquiries)
      .where(eq(clientInquiries.sheetsSyncStatus, 'Pending'));
    if (pendingOrders.length > 0) {
      await appendRowsToSpreadsheet(
        accessToken,
        config.orders,
        pendingOrders.map((r) => formatInquiryForSheet(r, appOrigin)),
      );
      for (const r of pendingOrders) {
        await db
          .update(clientInquiries)
          .set({ sheetsSyncStatus: 'Synced', updatedAt: new Date() })
          .where(eq(clientInquiries.id, r.id));
      }
      syncedCounts.orders = pendingOrders.length;
    }
  }

  if (config.showcase) {
    const pendingShowcase = await db
      .select()
      .from(showcaseProjects)
      .where(eq(showcaseProjects.sheetsSyncStatus, 'Pending'));
    if (pendingShowcase.length > 0) {
      await appendRowsToSpreadsheet(
        accessToken,
        config.showcase,
        pendingShowcase.map((r) => formatShowcaseForSheet(r, appOrigin)),
      );
      for (const r of pendingShowcase) {
        await db
          .update(showcaseProjects)
          .set({ sheetsSyncStatus: 'Synced', updatedAt: new Date() })
          .where(eq(showcaseProjects.id, r.id));
      }
      syncedCounts.showcase = pendingShowcase.length;
    }
  }

  if (config.requirements) {
    const pendingReqs = await db
      .select()
      .from(projectRequirements)
      .where(eq(projectRequirements.sheetsSyncStatus, 'Pending'));
    if (pendingReqs.length > 0) {
      await appendRowsToSpreadsheet(
        accessToken,
        config.requirements,
        pendingReqs.map((r) => formatRequirementForSheet(r, appOrigin)),
      );
      for (const r of pendingReqs) {
        await db
          .update(projectRequirements)
          .set({ sheetsSyncStatus: 'Synced', updatedAt: new Date() })
          .where(eq(projectRequirements.id, r.id));
      }
      syncedCounts.requirements = pendingReqs.length;
    }
  }

  config.lastSyncedAt = new Date().toISOString();
  await saveStoredSheetsConfig(config);
  return { config, syncedCounts };
}

