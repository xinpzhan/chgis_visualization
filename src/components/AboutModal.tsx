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
import { formatYear } from '../data/dynasties';
import {
  README_SECTIONS,
  parseInlineMarkdown,
  type ReadmeBlock,
} from '../utils/readmeSections';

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
              关于本站 · 历代州县地名志
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="p-1.5 rounded-lg text-[#6e5e4f] hover:bg-[#ebe3d3] hover:text-[#2c241d] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-sm leading-relaxed">
          {/* 1. Site Positioning */}
          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#2c241d] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#9e3b2e]" />
              网站定位
            </h3>
            <MarkdownBlocks
              blocks={README_SECTIONS['网站定位'] ?? []}
              paragraphClassName="text-xs sm:text-sm text-[#4a3e33]"
            />
          </section>

          {/* 2. Origin Story of CHGIS */}
          <section className="space-y-2">
            <h3 className="font-semibold text-[#2c241d] flex items-center gap-1.5">
              <History className="w-4 h-4 text-[#9e3b2e]" />
              缘起：从纸本舆图到 CHGIS
            </h3>
            <div className="rounded-xl bg-[#f3ecde]/80 border border-[#8b7355]/25 p-4 space-y-2.5 text-xs text-[#3f342a] leading-relaxed">
              <MarkdownBlocks blocks={README_SECTIONS['缘起：从纸本舆图到 CHGIS'] ?? []} />
            </div>
          </section>

          {/* 3. Data Sources */}
          <section className="space-y-2">
            <h3 className="font-semibold text-[#2c241d] flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#9e3b2e]" />
              数据来源
            </h3>
            <div className="rounded-xl bg-[#f3ecde] border border-[#8b7355]/20 p-3.5 space-y-2.5 text-xs text-[#4a3e33]">
              <MarkdownBlocks
                blocks={README_SECTIONS['数据来源'] ?? []}
                listClassName="list-disc pl-4 space-y-1 text-[#4a3e33]"
              />
              {report && (
                <div className="pt-2 border-t border-[#8b7355]/15 space-y-0.5 text-[11px] text-[#6e5e4f]">
                  <div>
                    数据归属：China Historical GIS (Harvard University &amp; Fudan University) · CC BY-NC 4.0
                  </div>
                  <div>
                    连续时间序列覆盖：{formatYear(report.timeSpan.minYear)} —{' '}
                    {formatYear(report.timeSpan.maxYear)}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 4. Prominent Non-Territorial Disclaimer */}
          <section
            aria-label="免责声明"
            className="rounded-xl bg-[#9e3b2e]/8 border border-[#9e3b2e]/30 border-l-4 border-l-[#9e3b2e] p-4 space-y-2"
          >
            <h3 className="font-semibold text-[#9e3b2e] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              免责声明（仅限历史地名检索，不涉及疆域领土立场）
            </h3>
            <MarkdownBlocks
              blocks={README_SECTIONS['免责声明'] ?? []}
              listClassName="list-disc pl-5 space-y-1.5 text-xs text-[#3b2f26] leading-relaxed"
            />
          </section>

          {/* 5. Coverage & Limitations */}
          <section className="space-y-2">
            <h3 className="font-semibold text-[#2c241d] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#5a7d4c]" />
              数据覆盖统计
            </h3>
            <div className="rounded-xl bg-[#f3ecde]/80 border border-[#8b7355]/25 p-4 space-y-4">
              {!report ? (
                <p className="text-xs text-[#6e5e4f]">正在加载数据覆盖报告…</p>
              ) : (
                <>
                  {/* Dataset Stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-lg border border-[#8b7355]/20 bg-[#faf6ee]/85 p-3">
                      <div className="text-xs text-[#6e5e4f]">府/郡多边形 (pref_pgn)</div>
                      <div className="text-lg font-bold font-mono text-[#2c241d]">
                        {report.datasets.prefPolygons.validRecords.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-[#7c6b5b]">
                        {formatYear(report.datasets.prefPolygons.minYear)} –{' '}
                        {formatYear(report.datasets.prefPolygons.maxYear)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#8b7355]/20 bg-[#faf6ee]/85 p-3">
                      <div className="text-xs text-[#6e5e4f]">府/郡治所点 (pref_pts)</div>
                      <div className="text-lg font-bold font-mono text-[#2c241d]">
                        {report.datasets.prefPoints.validRecords.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-[#7c6b5b]">
                        {formatYear(report.datasets.prefPoints.minYear)} –{' '}
                        {formatYear(report.datasets.prefPoints.maxYear)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#8b7355]/20 bg-[#faf6ee]/85 p-3">
                      <div className="text-xs text-[#6e5e4f]">县级治所点 (cnty_pts)</div>
                      <div className="text-lg font-bold font-mono text-[#2c241d]">
                        {report.datasets.countyPoints.validRecords.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-[#7c6b5b]">
                        {formatYear(report.datasets.countyPoints.minYear)} –{' '}
                        {formatYear(report.datasets.countyPoints.maxYear)}
                      </div>
                    </div>
                    {report.datasets.townPoints && (
                      <div className="rounded-lg border border-[#8b7355]/20 bg-[#faf6ee]/85 p-3">
                        <div className="text-xs text-[#6e5e4f]">村镇微点 (town_pts)</div>
                        <div className="text-lg font-bold font-mono text-[#2c241d]">
                          {report.datasets.townPoints.validRecords.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-[#7c6b5b]">
                          {formatYear(report.datasets.townPoints.minYear)} /{' '}
                          {formatYear(report.datasets.townPoints.maxYear)}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Era Snapshots */}
                  <div className="pt-3.5 border-t border-[#8b7355]/15">
                    <h4 className="text-xs font-semibold text-[#2c241d] mb-2">
                      代表性朝代切片覆盖情况
                    </h4>
                    <div className="overflow-x-auto rounded-lg border border-[#8b7355]/20 bg-[#faf6ee]/85">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#efe7d6] text-[#5c4f42]">
                          <tr>
                            <th className="px-3 py-2 font-medium">朝代 / 年份</th>
                            <th className="px-3 py-2 font-medium text-right">府/郡多边形</th>
                            <th className="px-3 py-2 font-medium text-right">府/郡治所点</th>
                            <th className="px-3 py-2 font-medium text-right">县级治所点</th>
                            <th className="px-3 py-2 font-medium text-right">村镇微点</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#8b7355]/15">
                          {report.eraSnapshots.map((s) => (
                            <tr key={s.year} className="hover:bg-[#f5efe3]/70">
                              <td className="px-3 py-1.5 font-medium text-[#2c241d]">
                                {s.label} ({s.year < 0 ? `前${Math.abs(s.year)}` : s.year})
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
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Limitations */}
                  <div className="pt-3.5 border-t border-[#8b7355]/15">
                    <h4 className="text-xs font-semibold text-[#6b4c2a] mb-1.5 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#9e3b2e]" />
                      已知覆盖局限与说明
                    </h4>
                    <ul className="list-disc pl-5 space-y-1 text-xs text-[#4a3e33]">
                      {report.limitations.map((item, idx) => (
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
              <Code2 className="w-4 h-4 text-[#9e3b2e]" />
              开源声明
            </h3>
            <div className="rounded-xl bg-[#f3ecde]/80 border border-[#8b7355]/25 p-3.5 text-xs text-[#4a3e33]">
              <MarkdownBlocks blocks={README_SECTIONS['开源声明'] ?? []} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
