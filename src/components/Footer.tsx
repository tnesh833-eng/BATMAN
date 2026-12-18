import React from 'react';
import { ExternalLink, FolderGit2, Linkedin, Mail } from 'lucide-react';
import { BrandMark } from './BrandMark';
import type { FounderProfile, SiteConfig } from '../types/platform';
import { sanitizeHttpUrl } from '../lib/validation';
import { useLanguage } from '../lib/i18n';

interface FooterProps {
  site: SiteConfig;
  founder?: FounderProfile;
  onNavigate: (path: string) => void;
  onBuildWebsite?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ site, founder, onNavigate }) => {
  const { t } = useLanguage();
  const f = t.footer;

  const contactEmail =
    site.officialContactEmail || site.adminNotificationEmail || 'db7059858@gmail.com';
  const linkedinUrl = sanitizeHttpUrl(founder?.linkedinUrl || '');
  const githubUrl = sanitizeHttpUrl(founder?.githubUrl || '');

  return (
    <footer className="bg-[#0B1320] text-[#CBD5E1] border-t border-[#1E293B]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-10 border-b border-[#1E293B]">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <BrandMark className="w-9 h-9" variant="obsidian" />
              <span className="font-display text-lg font-bold text-white tracking-tight">
                {site.brandName}
              </span>
            </div>
            <p className="text-xs tracking-wider uppercase text-[#2DD4BF] font-medium">
              {t.brand.tagline}
            </p>
            <p className="text-sm text-[#94A3B8] leading-relaxed">{f.aboutText}</p>
            <a
              href={`mailto:${contactEmail}`}
              className="inline-flex items-center gap-2 text-xs font-medium text-white hover:text-[#2DD4BF] transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-[#2DD4BF]" aria-hidden="true" />
              <span>{contactEmail}</span>
            </a>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">{f.servicesCol}</h3>
            <ul className="space-y-2.5 text-sm text-[#94A3B8]">
              <li>
                <button type="button" onClick={() => onNavigate('/services')} className="hover:text-white transition-colors cursor-pointer">
                  {t.nav.allServices}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/portfolio')} className="hover:text-white transition-colors cursor-pointer">
                  {t.nav.portfolio}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/request-project')} className="hover:text-white transition-colors cursor-pointer">
                  {t.nav.buildWebsite}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/services')} className="hover:text-white transition-colors cursor-pointer">
                  {f.pptDev}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/project-requirement')} className="hover:text-white transition-colors cursor-pointer">
                  {f.projectReq}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/book-a-call')} className="hover:text-[#2DD4BF] text-white font-medium transition-colors cursor-pointer">
                  {f.bookCall}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">{f.showcaseCol}</h3>
            <ul className="space-y-2.5 text-sm text-[#94A3B8]">
              <li>
                <button type="button" onClick={() => onNavigate('/showcase')} className="hover:text-white transition-colors cursor-pointer">
                  {f.projectShowcase}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">{f.aboutCol}</h3>
            <ul className="space-y-2.5 text-sm text-[#94A3B8]">
              <li>
                <button type="button" onClick={() => onNavigate('/about')} className="hover:text-white transition-colors cursor-pointer">
                  {f.aboutUs}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/founder')} className="hover:text-[#2DD4BF] font-medium text-white transition-colors cursor-pointer">
                  {t.nav.founder}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/book-a-call')} className="hover:text-[#2DD4BF] transition-colors cursor-pointer">
                  {f.bookCall}
                </button>
              </li>
              {linkedinUrl ? (
                <li>
                  <a
                    href={linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                  >
                    <Linkedin className="w-3.5 h-3.5 text-[#2DD4BF]" aria-hidden="true" />
                    <span>LinkedIn</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </li>
              ) : (
                <li>
                  <button type="button" onClick={() => onNavigate('/founder')} className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer">
                    <Linkedin className="w-3.5 h-3.5 text-[#2DD4BF]" aria-hidden="true" />
                    <span>LinkedIn</span>
                  </button>
                </li>
              )}
              {githubUrl ? (
                <li>
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                  >
                    <FolderGit2 className="w-3.5 h-3.5 text-[#2DD4BF]" aria-hidden="true" />
                    <span>GitHub</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </li>
              ) : (
                <li>
                  <button type="button" onClick={() => onNavigate('/founder')} className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer">
                    <FolderGit2 className="w-3.5 h-3.5 text-[#2DD4BF]" aria-hidden="true" />
                    <span>GitHub</span>
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="pt-8 space-y-4 text-xs text-[#94A3B8]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[#CBD5E1]">
              © {new Date().getFullYear()} {site.brandName}. {f.foundedBy}{' '}
              {founder?.fullName || 'Tharunesh Sakthikumar'}.
            </p>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="text-[#94A3B8] hover:text-[#2DD4BF] underline cursor-pointer"
              >
                {f.admin}
              </button>
              <span className="font-mono text-[#64748B]">{site.domainName}</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
