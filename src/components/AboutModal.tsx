import React, { useEffect } from 'react';
import {
  X,
  Info,
  BookOpen,
  ShieldAlert,
  Database,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import type { CoverageReport } from '../types';
import { formatYear } from '../data/dynasties';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  report: CoverageReport | null;
}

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
          {/* Site Overview */}
          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#2c241d] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#9e3b2e]" />
              关于本站与网站定位
            </h3>
            <p className="text-xs sm:text-sm text-[#4a3e33]">
              「历代州县地名志」是一个轻量级的历史地名与行政治所查询参考工具，旨在结合时间轴与检索功能，便于查阅中国历代州府、郡国及县级治所的名称演变、建制层级与大致地理方位，而非完整的历代疆域图集。
            </p>
          </section>

          {/* Prominent Non-Territorial Disclaimer */}
          <section
            aria-label="重要免责声明"
            className="rounded-xl bg-[#9e3b2e]/8 border border-[#9e3b2e]/30 border-l-4 border-l-[#9e3b2e] p-4 space-y-2"
          >
            <h3 className="font-semibold text-[#9e3b2e] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              重要免责声明（不涉及领土与疆域主张）
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#3b2f26] leading-relaxed">
              <li>
                本站仅用于中国历代州府、县级治所与历史地名演变的学术检索与地理参考，
                <strong className="font-semibold text-[#2c241d]">
                  不涉及、亦不构成任何关于历史或当代国家疆域、领土主权、边界线的权威界定或政治立场
                </strong>
                。
              </li>
              <li>
                地图所展示的面状区域（多边形）与治所点位均直接源自第三方公开学术数据集，受限于历史文献考证与既有数据数字化进度，在不同时期与地区存在缺漏、简化或边界示意性质，不可作为正式地图、行政区划标准或领土依据使用。
              </li>
              <li>
                底图选用不含当代国界线的自然地形图，以避免古今行政界线混淆。
              </li>
            </ul>
          </section>

          {/* Data Sources */}
          <section className="space-y-2">
            <h3 className="font-semibold text-[#2c241d] flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#9e3b2e]" />
              数据来源
            </h3>
            <div className="rounded-xl bg-[#f3ecde] border border-[#8b7355]/20 p-3.5 space-y-2.5 text-xs text-[#4a3e33]">
              <div className="space-y-1.5">
                <div className="font-medium text-[#2c241d]">
                  历史地名与政区数据：中国历史地理信息系统（CHGIS v6，哈佛大学—复旦大学）
                </div>
                <p>
                  本站全部历史地名与政区数据均仅来源于哈佛大学与复旦大学联合建设的官方{' '}
                  <strong className="font-medium text-[#2c241d]">CHGIS v6</strong>{' '}
                  数据集，具体整合了以下三个官方子集：
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[#4a3e33]">
                  <li>
                    <strong className="font-medium text-[#2c241d]">
                      CHGIS v6 连续时间序列（Time Series）
                    </strong>
                    ：公元前 221 年至公元 1911 年的历代州府多边形及州府、县级治所演变记录。
                  </li>
                  <li>
                    <strong className="font-medium text-[#2c241d]">
                      CHGIS v6 1820 / 1911 年静态时间切片（Time Slices）
                    </strong>
                    ：CHGIS 针对清嘉庆二十五年（1820）与清末宣统三年（1911）编制的两个全国高精度基准断面，补充边疆政区多边形与治所。
                  </li>
                  <li>
                    <strong className="font-medium text-[#2c241d]">
                      CHGIS 官方历史地名辞典（TGAZ，Temporal Gazetteer）
                    </strong>
                    ：CHGIS 项目自带的官方地名辞典档案（非外部第三方库），用于补充高阶/边疆建制记录及 1820 / 1911 年的 4.8 万余个底层村镇微点。
                  </li>
                </ul>
                {report && (
                  <div className="pt-1.5 border-t border-[#8b7355]/15 space-y-0.5 text-[11px] text-[#6e5e4f]">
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
              <div className="pt-2 border-t border-[#8b7355]/15 space-y-1">
                <div className="font-medium text-[#2c241d]">
                  自然地形底图：Esri World Physical / World Hillshade
                </div>
                <p>
                  采用 Esri World Physical 与 World Hillshade
                  自然地形及山体阴影瓦片作为视觉底图，不叠加当代行政区划与国界线。
                </p>
              </div>
            </div>
          </section>

          {/* Coverage & Limitations */}
          {!report ? (
            <p className="text-xs text-[#6e5e4f]">正在加载数据覆盖报告…</p>
          ) : (
            <>
              {/* Dataset Stats */}
              <section>
                <h3 className="font-semibold text-[#2c241d] mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#5a7d4c]" />
                  数据覆盖统计
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl border border-[#8b7355]/20 bg-white/60 p-3">
                    <div className="text-xs text-[#6e5e4f]">府/郡多边形 (pref_pgn)</div>
                    <div className="text-lg font-bold font-mono text-[#2c241d]">
                      {report.datasets.prefPolygons.validRecords.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-[#7c6b5b]">
                      {formatYear(report.datasets.prefPolygons.minYear)} –{' '}
                      {formatYear(report.datasets.prefPolygons.maxYear)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#8b7355]/20 bg-white/60 p-3">
                    <div className="text-xs text-[#6e5e4f]">府/郡治所点 (pref_pts)</div>
                    <div className="text-lg font-bold font-mono text-[#2c241d]">
                      {report.datasets.prefPoints.validRecords.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-[#7c6b5b]">
                      {formatYear(report.datasets.prefPoints.minYear)} –{' '}
                      {formatYear(report.datasets.prefPoints.maxYear)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#8b7355]/20 bg-white/60 p-3">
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
                    <div className="rounded-xl border border-[#8b7355]/20 bg-white/60 p-3">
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
              </section>

              {/* Era Snapshots */}
              <section>
                <h3 className="font-semibold text-[#2c241d] mb-2">代表性朝代切片覆盖情况</h3>
                <div className="overflow-x-auto rounded-xl border border-[#8b7355]/20 bg-white/60">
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
                          <td className="px-3 py-1.5 text-right font-mono">{s.prefPolygonCount}</td>
                          <td className="px-3 py-1.5 text-right font-mono">{s.prefPointCount}</td>
                          <td className="px-3 py-1.5 text-right font-mono">{s.countyPointCount}</td>
                          <td className="px-3 py-1.5 text-right font-mono">
                            {s.townPointCount ? s.townPointCount.toLocaleString() : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Limitations */}
              <section className="rounded-xl bg-[#f3ecde]/85 border border-[#8b7355]/25 p-3.5">
                <h3 className="font-semibold text-[#6b4c2a] mb-1.5 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-[#9e3b2e]" />
                  已知覆盖局限与说明
                </h3>
                <ul className="list-disc pl-5 space-y-1 text-xs text-[#4a3e33]">
                  {report.limitations.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
