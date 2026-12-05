import React, { useEffect } from 'react';
import {
  X,
  Info,
  BookOpen,
  History,
  Database,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Code2,
  ExternalLink,
} from 'lucide-react';
import type { CoverageReport } from '../types';
import { formatYear, formatYearCompact } from '../data/dynasties';
import {
  README_SECTIONS,
  parseInlineMarkdown,
  type ReadmeBlock,
} from '../utils/readmeSections';
import { useLanguage } from '../i18n/LanguageContext';
import {
  ABOUT_SECTIONS_EN,
  ERA_SNAPSHOT_LABELS_EN,
  getEnglishLimitations,
} from '../i18n/aboutContentEn';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  report: CoverageReport | null;
}

function renderInlineTokens(text: string): React.ReactNode {
  return parseInlineMarkdown(text).map((token, idx) => {
    if (token.type === 'bold') {
      return (
        <strong key={idx} className="font-semibold text-[#2c241d]">
          {token.text}
        </strong>
      );
    }
    if (token.type === 'link') {
      return (
        <a
          key={idx}
          href={token.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-mono text-[#9e3b2e] hover:text-[#7e2b20] hover:underline"
        >
          <span>{token.label}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      );
    }
    return <React.Fragment key={idx}>{token.text}</React.Fragment>;
  });
}

interface MarkdownBlocksProps {
  blocks: ReadmeBlock[];
  paragraphClassName?: string;
  listClassName?: string;
}

const MarkdownBlocks: React.FC<MarkdownBlocksProps> = ({
  blocks,
  paragraphClassName,
  listClassName = 'list-disc pl-4 space-y-1',
}) => (
  <>
    {blocks.map((block, idx) =>
      block.type === 'paragraph' ? (
        <p key={idx} className={paragraphClassName}>
          {renderInlineTokens(block.text)}
        </p>
      ) : (
        <ul key={idx} className={listClassName}>
          {block.items.map((item, itemIdx) => (
            <li key={itemIdx}>{renderInlineTokens(item)}</li>
          ))}
        </ul>
      )
    )}
  </>
);

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose, report }) => {
  const { lang, t } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const positioningBlocks =
    lang === 'en' ? ABOUT_SECTIONS_EN.positioning : (README_SECTIONS['网站定位'] ?? []);
  const originBlocks =
    lang === 'en' ? ABOUT_SECTIONS_EN.origin : (README_SECTIONS['缘起：从纸本舆图到 CHGIS'] ?? []);
  const sourcesBlocks =
    lang === 'en' ? ABOUT_SECTIONS_EN.sources : (README_SECTIONS['数据来源'] ?? []);
  const disclaimerBlocks =
    lang === 'en' ? ABOUT_SECTIONS_EN.disclaimer : (README_SECTIONS['免责声明'] ?? []);
  const openSourceBlocks =
    lang === 'en' ? ABOUT_SECTIONS_EN.openSource : (README_SECTIONS['开源声明'] ?? []);
  const limitations = report
    ? lang === 'en'
      ? getEnglishLimitations(report)
      : report.limitations
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2c241d]/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-modal-title"
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-[#8b7355]/35 bg-[#faf6ee] shadow-2xl text-[#2c241d]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-[#8b7355]/20 bg-[#faf6ee]/95 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <Info className="w-5 h-5 text-[#9e3b2e]" />
            <h2 id="about-modal-title" className="font-serif-cn text-lg font-bold">
              {t.about.modalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.about.closeLabel}
            className="p-1.5 rounded-lg text-[#6e5e4f] hover:bg-[#ebe3d3] hover:text-[#2c241d] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-sm leading-relaxed">
          {/* 1. Site Positioning */}
          <section className="space-y-2">
            <h3 className="font-semibold text-[#2c241d] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#9e3b2e] shrink-0" />
              {t.about.sectionPositioning}
            </h3>
            <div className="rounded-xl bg-[#f3ecde]/80 border border-[#8b7355]/25 p-4 text-xs text-[#3f342a] leading-relaxed">
              <MarkdownBlocks blocks={positioningBlocks} />
            </div>
          </section>

          {/* 2. Origin Story of CHGIS */}
          <section className="space-y-2">
            <h3 className="font-semibold text-[#2c241d] flex items-center gap-1.5">
              <History className="w-4 h-4 text-[#9e3b2e] shrink-0" />
              {t.about.sectionOrigin}
            </h3>
            <div className="rounded-xl bg-[#f3ecde]/80 border border-[#8b7355]/25 p-4 space-y-2.5 text-xs text-[#3f342a] leading-relaxed">
              <MarkdownBlocks blocks={originBlocks} />
            </div>
          </section>

          {/* 3. Data Sources */}
          <section className="space-y-2">
            <h3 className="font-semibold text-[#2c241d] flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#9e3b2e] shrink-0" />
              {t.about.sectionSources}
            </h3>
            <div className="rounded-xl bg-[#f3ecde]/80 border border-[#8b7355]/25 p-4 space-y-2.5 text-xs text-[#4a3e33]">
              <MarkdownBlocks
                blocks={sourcesBlocks}
                listClassName="list-disc pl-4 space-y-1 text-[#4a3e33]"
              />
              {report && (
                <div className="pt-2 border-t border-[#8b7355]/15 space-y-0.5 text-[11px] text-[#6e5e4f]">
                  <div>{t.about.attribution}</div>
                  <div>
                    {t.about.timeSpanLabel}
                    {formatYear(report.timeSpan.minYear, lang)} —{' '}
                    {formatYear(report.timeSpan.maxYear, lang)}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 4. Prominent Non-Territorial Disclaimer */}
          <section aria-label={t.about.sectionDisclaimerAria} className="space-y-2">
            <h3 className="font-semibold text-[#9e3b2e] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[#9e3b2e] shrink-0" />
              {t.about.sectionDisclaimer}
            </h3>
            <div className="rounded-xl bg-[#9e3b2e]/8 border border-[#9e3b2e]/30 border-l-4 border-l-[#9e3b2e] p-4">
              <MarkdownBlocks
                blocks={disclaimerBlocks}
                listClassName="list-disc pl-5 space-y-1.5 text-xs text-[#3b2f26] leading-relaxed"
              />
            </div>
          </section>

          {/* 5. Coverage & Limitations */}
          <section className="space-y-2">
            <h3 className="font-semibold text-[#2c241d] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#5a7d4c] shrink-0" />
              {t.about.sectionCoverage}
            </h3>
            <div className="rounded-xl bg-[#f3ecde]/80 border border-[#8b7355]/25 p-4 space-y-4">
              {!report ? (
                <p className="text-xs text-[#6e5e4f]">{t.about.loadingReport}</p>
              ) : (
                <>
                  {/* Dataset Stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-lg border border-[#8b7355]/20 bg-[#faf6ee]/85 p-3">
                      <div className="text-xs text-[#6e5e4f]">{t.about.statPrefPolygons}</div>
                      <div className="text-lg font-bold font-mono text-[#2c241d]">
                        {report.datasets.prefPolygons.validRecords.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-[#7c6b5b]">
                        {formatYear(report.datasets.prefPolygons.minYear, lang)} –{' '}
                        {formatYear(report.datasets.prefPolygons.maxYear, lang)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#8b7355]/20 bg-[#faf6ee]/85 p-3">
                      <div className="text-xs text-[#6e5e4f]">{t.about.statPrefPoints}</div>
                      <div className="text-lg font-bold font-mono text-[#2c241d]">
                        {report.datasets.prefPoints.validRecords.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-[#7c6b5b]">
                        {formatYear(report.datasets.prefPoints.minYear, lang)} –{' '}
                        {formatYear(report.datasets.prefPoints.maxYear, lang)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#8b7355]/20 bg-[#faf6ee]/85 p-3">
                      <div className="text-xs text-[#6e5e4f]">{t.about.statCountyPoints}</div>
                      <div className="text-lg font-bold font-mono text-[#2c241d]">
                        {report.datasets.countyPoints.validRecords.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-[#7c6b5b]">
                        {formatYear(report.datasets.countyPoints.minYear, lang)} –{' '}
                        {formatYear(report.datasets.countyPoints.maxYear, lang)}
                      </div>
                    </div>
                    {report.datasets.townPoints && (
                      <div className="rounded-lg border border-[#8b7355]/20 bg-[#faf6ee]/85 p-3">
                        <div className="text-xs text-[#6e5e4f]">{t.about.statTownPoints}</div>
                        <div className="text-lg font-bold font-mono text-[#2c241d]">
                          {report.datasets.townPoints.validRecords.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-[#7c6b5b]">
                          {formatYear(report.datasets.townPoints.minYear, lang)} /{' '}
                          {formatYear(report.datasets.townPoints.maxYear, lang)}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Era Snapshots */}
                  <div className="pt-3.5 border-t border-[#8b7355]/15">
                    <h4 className="text-xs font-semibold text-[#2c241d] mb-2">
                      {t.about.eraSnapshotsTitle}
                    </h4>
                    <div className="overflow-x-auto rounded-lg border border-[#8b7355]/20 bg-[#faf6ee]/85">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#efe7d6] text-[#5c4f42]">
                          <tr>
                            <th className="px-3 py-2 font-medium">{t.about.colEraYear}</th>
                            <th className="px-3 py-2 font-medium text-right">
                              {t.about.colPrefPolygons}
                            </th>
                            <th className="px-3 py-2 font-medium text-right">
                              {t.about.colPrefPoints}
                            </th>
                            <th className="px-3 py-2 font-medium text-right">
                              {t.about.colCountyPoints}
                            </th>
                            <th className="px-3 py-2 font-medium text-right">
                              {t.about.colTownPoints}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#8b7355]/15">
                          {report.eraSnapshots.map((s) => {
                            const snapLabel =
                              lang === 'en' ? (ERA_SNAPSHOT_LABELS_EN[s.year] ?? s.label) : s.label;
                            return (
                              <tr key={s.year} className="hover:bg-[#f5efe3]/70">
                                <td className="px-3 py-1.5 font-medium text-[#2c241d]">
                                  {snapLabel} ({formatYearCompact(s.year, lang)})
                                </td>
                                <td className="px-3 py-1.5 text-right font-mono">
                                  {s.prefPolygonCount}
                                </td>
                                <td className="px-3 py-1.5 text-right font-mono">
                                  {s.prefPointCount}
                                </td>
                                <td className="px-3 py-1.5 text-right font-mono">
                                  {s.countyPointCount}
                                </td>
                                <td className="px-3 py-1.5 text-right font-mono">
                                  {s.townPointCount ? s.townPointCount.toLocaleString() : '—'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Limitations */}
                  <div className="pt-3.5 border-t border-[#8b7355]/15">
                    <h4 className="text-xs font-semibold text-[#6b4c2a] mb-1.5 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#9e3b2e]" />
                      {t.about.limitationsTitle}
                    </h4>
                    <ul className="list-disc pl-5 space-y-1 text-xs text-[#4a3e33]">
                      {limitations.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* 6. Open Source Declaration */}
          <section className="space-y-2">
            <h3 className="font-semibold text-[#2c241d] flex items-center gap-1.5">
              <Code2 className="w-4 h-4 text-[#9e3b2e] shrink-0" />
              {t.about.sectionOpenSource}
            </h3>
            <div className="rounded-xl bg-[#f3ecde]/80 border border-[#8b7355]/25 p-4 text-xs text-[#4a3e33]">
              <MarkdownBlocks blocks={openSourceBlocks} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
