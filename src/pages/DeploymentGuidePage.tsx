import React from 'react';
import type { SiteConfig } from '../types/platform';

interface DeploymentGuidePageProps {
  site: SiteConfig;
}

export const DeploymentGuidePage: React.FC<DeploymentGuidePageProps> = ({ site }) => {
  return (
    <div className="bg-[#F7F9FC] min-h-screen py-12 lg:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="space-y-3">
          <p className="text-xs font-semibold tracking-widest uppercase text-[#0F766E]">
            Hosting & Infrastructure Guide
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A]">
            GitHub Pages & Backend Deployment Guide
          </h1>
          <p className="text-sm sm:text-base text-[#334155]/80 leading-relaxed">
            IDEA BRIDGE is configured to keep the domain flexible (starting with a free GitHub Pages subdomain such as <span className="font-mono text-[#0F172A]">{site.domainName}</span>) without assuming any custom domain is purchased yet.
          </p>
        </div>

        <div className="space-y-6">
          {[
            {
              step: '01. GitHub Repository Setup',
              body: 'Create a repository on GitHub (for example, idea-bridge). Push your source code to the main branch, ensuring .env and any private keys remain listed in .gitignore so no database or authentication secrets are ever committed.',
            },
            {
              step: '02. Static Frontend vs. Hosted Database Backend',
              body: 'GitHub Pages serves static HTML/CSS/JS files only. While the public static bundle can be deployed to YOUR-USERNAME.github.io/YOUR-REPOSITORY/, dynamic PostgreSQL persistence, admin authentication, and protected inquiry routes require a hosted backend (such as this Cloud Run / Express + Cloud SQL PostgreSQL service or Supabase). Point API requests to your hosted backend URL via environment variables.',
            },
            {
              step: '03. Environment Variable Configuration',
              body: 'Store private backend credentials (SQL_HOST, SQL_USER, SQL_PASSWORD, SQL_DB_NAME, ADMIN_EMAIL, GEMINI_API_KEY) strictly in server environment secrets—never in client-side bundles or public GitHub Pages commits.',
            },
            {
              step: '04. GitHub Pages Workflow (Static Build)',
              body: 'In vite.config.ts, configure base to "/YOUR-REPOSITORY/" when publishing to a project subdomain. Run npm run build to generate dist/, then publish via GitHub Actions (actions/upload-pages-artifact + actions/deploy-pages) from Settings → Pages → Source: GitHub Actions.',
            },
            {
              step: '05. Connecting a Custom Domain Later',
              body: 'Once a domain is officially purchased and registered, add a CNAME record pointing to YOUR-USERNAME.github.io (or A records to GitHub Pages / Cloud Run), enter the domain under Settings → Pages → Custom domain, enable Enforce HTTPS, and update the configurable Domain Name field inside IDEA BRIDGE Admin → Website Settings.',
            },
          ].map((item) => (
            <section
              key={item.step}
              className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-2"
            >
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">{item.step}</h2>
              <p className="text-sm text-[#334155]/85 leading-relaxed">{item.body}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
