import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { showcaseProjects, siteSettings } from '../db/schema.ts';
import { DEFAULT_FREELANCE_DISTRIBUTION_CONFIG } from './defaults.ts';
import {
  DEFAULT_GLOBAL_MARKETPLACE_IDS,
  GLOBAL_FREELANCE_PLATFORMS,
  type FreelanceDistributionConfig,
  type FreelancePlatformSyncItem,
} from '../types/platform.ts';

function isSafeWebhookUrl(raw: unknown): string {
  const value = String(raw ?? '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function normalizeSelectedFreelancePlatforms(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map(GLOBAL_FREELANCE_PLATFORMS.map((p) => [p.id.toLowerCase(), p.id]));
  const byName = new Map(GLOBAL_FREELANCE_PLATFORMS.map((p) => [p.name.toLowerCase(), p.id]));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const key = String(item ?? '').trim().toLowerCase();
    if (!key) continue;
    const resolved = byId.get(key) || byName.get(key);
    if (resolved && !seen.has(resolved)) {
      seen.add(resolved);
      out.push(resolved);
    }
  }
  return out;
}

export async function getStoredFreelanceConfig(): Promise<FreelanceDistributionConfig> {
  try {
    const rows = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.key, 'freelance_config'))
      .limit(1);
    const saved = (rows[0]?.value ?? {}) as Partial<FreelanceDistributionConfig>;
    const mergedPlatforms: FreelanceDistributionConfig['platforms'] = {
      ...DEFAULT_FREELANCE_DISTRIBUTION_CONFIG.platforms,
    };
    if (saved.platforms && typeof saved.platforms === 'object') {
      for (const p of GLOBAL_FREELANCE_PLATFORMS) {
        const override = saved.platforms[p.id];
        if (override && typeof override === 'object') {
          mergedPlatforms[p.id] = {
            enabled: override.enabled !== false,
            webhookUrl: isSafeWebhookUrl(override.webhookUrl),
          };
        }
      }
    }
    const defaultPlatforms = normalizeSelectedFreelancePlatforms(saved.defaultPlatforms);
    return {
      autoDispatchEnabled: saved.autoDispatchEnabled !== false,
      globalWebhookUrl: isSafeWebhookUrl(
        saved.globalWebhookUrl || process.env['FREELANCE_DISTRIBUTION_WEBHOOK_URL'] || '',
      ),
      freelancerOAuthToken: String(saved.freelancerOAuthToken || '').trim(),
      defaultPlatforms:
        defaultPlatforms.length > 0 ? defaultPlatforms : [...DEFAULT_GLOBAL_MARKETPLACE_IDS],
      platforms: mergedPlatforms,
    };
  } catch {
    return DEFAULT_FREELANCE_DISTRIBUTION_CONFIG;
  }
}

export function sanitizeFreelanceConfigForAdmin(
  input: Record<string, unknown>,
): FreelanceDistributionConfig {
  const defaultPlatforms = normalizeSelectedFreelancePlatforms(input.defaultPlatforms);
  const rawPlatforms =
    input.platforms && typeof input.platforms === 'object'
      ? (input.platforms as Record<string, Record<string, unknown>>)
      : {};
  const platforms: FreelanceDistributionConfig['platforms'] = {};
  for (const p of GLOBAL_FREELANCE_PLATFORMS) {
    const entry = rawPlatforms[p.id];
    platforms[p.id] = {
      enabled: entry ? entry.enabled !== false : true,
      webhookUrl: isSafeWebhookUrl(entry?.webhookUrl),
    };
  }
  return {
    autoDispatchEnabled: input.autoDispatchEnabled !== false,
    globalWebhookUrl: isSafeWebhookUrl(input.globalWebhookUrl),
    freelancerOAuthToken: String(input.freelancerOAuthToken ?? '').trim().slice(0, 300),
    defaultPlatforms:
      defaultPlatforms.length > 0 ? defaultPlatforms : [...DEFAULT_GLOBAL_MARKETPLACE_IDS],
    platforms,
  };
}

export function buildMarketplaceListingPayload(
  project: typeof showcaseProjects.$inferSelect,
  appOrigin: string,
  platformId?: string,
) {
  const platform = platformId
    ? GLOBAL_FREELANCE_PLATFORMS.find((p) => p.id === platformId)
    : undefined;
  const resolveAsset = (u: string) => (u.startsWith('/') ? `${appOrigin}${u}` : u);
  const tags = String(project.technologiesUsed || '')
    .split(/[,/|]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 12);

  return {
    event: 'idea_bridge.project.freelance_publish',
    permissionVerified: Boolean(project.freelancePermissionGranted),
    targetPlatform: platform
      ? {
          id: platform.id,
          name: platform.name,
          tier: platform.tier,
          portalUrl: platform.portalUrl,
        }
      : null,
    project: {
      submissionCode: project.submissionCode || `SHW-${project.id}`,
      slug: project.slug,
      title: project.title,
      category: project.category,
      technologies: tags,
      technologiesRaw: project.technologiesUsed,
      summary: project.summary,
      documentation: project.documentation,
      creatorName: project.isAnonymous ? 'Anonymous Builder' : project.displayName,
      institutionName: project.institutionName,
      collegeName: project.collegeName,
      linkedinUrl: project.isAnonymous ? '' : project.linkedinUrl,
      demoUrl: project.demoUrl,
      githubUrl: project.githubUrl,
      screenshots: Array.isArray(project.screenshots)
        ? project.screenshots.map(resolveAsset)
        : [],
      documentationFiles: Array.isArray(project.documentationFiles)
        ? project.documentationFiles.map((f) => ({ name: f.name, url: resolveAsset(f.url) }))
        : [],
      showcasePageUrl: `${appOrigin}/showcase`,
      permittedFeedUrl: `${appOrigin}/api/showcase/freelance-feed`,
      createdAt: project.createdAt,
    },
  };
}

export async function dispatchFreelanceDistribution(
  project: typeof showcaseProjects.$inferSelect,
  appOrigin: string,
): Promise<{
  freelanceSyncStatus: string;
  freelanceSyncDetails: FreelancePlatformSyncItem[];
}> {
  // Strictly gated on individual customer / student permission
  if (!project.freelancePermissionGranted) {
    await db
      .update(showcaseProjects)
      .set({
        freelanceSyncStatus: 'Not Requested',
        freelanceSyncDetails: [],
        updatedAt: new Date(),
      })
      .where(eq(showcaseProjects.id, project.id));

    return { freelanceSyncStatus: 'Not Requested', freelanceSyncDetails: [] };
  }

  const config = await getStoredFreelanceConfig();
  const selectedIds = normalizeSelectedFreelancePlatforms(project.freelancePlatforms);
  const targets =
    selectedIds.length > 0
      ? selectedIds
      : config.defaultPlatforms.length > 0
        ? config.defaultPlatforms
        : [...DEFAULT_GLOBAL_MARKETPLACE_IDS];

  const details: FreelancePlatformSyncItem[] = [];
  let syncedCount = 0;
  let failedCount = 0;

  for (const platformId of targets) {
    const meta = GLOBAL_FREELANCE_PLATFORMS.find((p) => p.id === platformId);
    if (!meta) continue;

    const connector = config.platforms?.[platformId];
    if (connector && connector.enabled === false) {
      details.push({
        platformId: meta.id,
        platformName: meta.name,
        tier: meta.tier,
        status: 'Skipped',
        portalUrl: meta.portalUrl,
        detail: 'Disabled by site administrator.',
      });
      continue;
    }

    const envPlatformKey = `FREELANCE_WEBHOOK_${meta.id.replace(/[^a-z0-9]/gi, '_').toUpperCase()}`;
    const targetWebhook = isSafeWebhookUrl(
      connector?.webhookUrl || process.env[envPlatformKey] || config.globalWebhookUrl || '',
    );

    if (config.autoDispatchEnabled && targetWebhook) {
      const payload = buildMarketplaceListingPayload(project, appOrigin, meta.id);
      try {
        const res = await fetch(targetWebhook, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-IdeaBridge-Event': 'project.freelance_publish',
            'X-IdeaBridge-Platform': meta.id,
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          let externalUrl = '';
          try {
            const parsed = (await res.json()) as { url?: string; externalUrl?: string; listingUrl?: string };
            externalUrl = String(parsed?.externalUrl || parsed?.listingUrl || parsed?.url || '').trim();
          } catch {
            // non-JSON 2xx webhook response is still success
          }
          syncedCount += 1;
          details.push({
            platformId: meta.id,
            platformName: meta.name,
            tier: meta.tier,
            status: 'Synced via Webhook',
            syncedAt: new Date().toISOString(),
            portalUrl: meta.portalUrl,
            externalUrl,
            detail: `Dispatched automatically (${res.status}) with creator permission.`,
          });
        } else {
          failedCount += 1;
          details.push({
            platformId: meta.id,
            platformName: meta.name,
            tier: meta.tier,
            status: 'Failed',
            syncedAt: new Date().toISOString(),
            portalUrl: meta.portalUrl,
            detail: `Connector webhook responded with HTTP ${res.status}.`,
          });
        }
      } catch (err) {
        failedCount += 1;
        details.push({
          platformId: meta.id,
          platformName: meta.name,
          tier: meta.tier,
          status: 'Failed',
          syncedAt: new Date().toISOString(),
          portalUrl: meta.portalUrl,
          detail: err instanceof Error ? err.message : 'Webhook connection failed.',
        });
      }
    } else {
      details.push({
        platformId: meta.id,
        platformName: meta.name,
        tier: meta.tier,
        status: 'Queued (Connector Needed)',
        portalUrl: meta.portalUrl,
        detail:
          'Creator permission recorded. Ready in permitted JSON feed or one-click portal publish until a Zapier/Make/API webhook is configured.',
      });
    }
  }

  let overallStatus = 'Queued (Permission Granted)';
  if (details.length > 0 && syncedCount === details.length) {
    overallStatus = 'Synced';
  } else if (syncedCount > 0) {
    overallStatus = 'Partially Synced';
  } else if (failedCount > 0 && syncedCount === 0) {
    overallStatus = 'Failed';
  }

  await db
    .update(showcaseProjects)
    .set({
      freelancePlatforms: targets,
      freelanceSyncStatus: overallStatus,
      freelanceSyncDetails: details,
      updatedAt: new Date(),
    })
    .where(eq(showcaseProjects.id, project.id));

  return {
    freelanceSyncStatus: overallStatus,
    freelanceSyncDetails: details,
  };
}
