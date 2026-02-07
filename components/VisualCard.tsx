
import React from 'react';
import { GroupedQuotation } from '../types';

interface VisualCardProps {
  groupedQuotes: GroupedQuotation[];
}

export const VisualCard: React.FC<VisualCardProps> = ({ groupedQuotes }) => {
  const categories = [
    { key: 'BIG', label: 'AAA(大行&国股)' },
    { key: 'AAA', label: 'AAA(城农商)' },
    { key: 'AAplus', label: 'AA+' },
    { key: 'AA_BELOW', label: 'AA及以下' }
  ];

  const tenors = ['1M', '3M', '6M', '9M', '1Y'];

  if (groupedQuotes.length === 0) return (
    <div className="flex flex-col items-center justify-center h-[500px] border-2 border-dashed border-slate-200 rounded-3xl bg-slate-50/50 text-slate-400">
      <div className="text-4xl mb-4">📊</div>
      <p className="font-bold">暂无报价数据，请在左侧解析报价</p>
    </div>
  );

  return (
    <div id="capture-area" className="bg-white p-1 border-2 border-slate-900 font-sans shadow-2xl mx-auto w-full max-w-[1200px] overflow-hidden">
      {/* Header Panel */}
      <div className="bg-slate-900 p-4 flex justify-between items-end border-b-2 border-slate-900">
        <div>
          <h1 className="text-2xl font-black tracking-tighter text-white">NCD 一级市场最新报价看板</h1>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">PRIMARY NEGOTIABLE CERTIFICATE OF DEPOSIT DAILY</p>
        </div>
        <div className="text-right text-white">
          <div className="flex gap-4 mb-1 justify-end">
             <span className="flex items-center gap-1 text-[10px] font-bold"><span className="w-2 h-2 bg-red-500 rounded-full"></span> 提价 ↑</span>
             <span className="flex items-center gap-1 text-[10px] font-bold"><span className="w-2 h-2 bg-emerald-500 rounded-full"></span> 降价 ↓</span>
             <span className="flex items-center gap-1 text-[10px] font-bold"><span className="w-2 h-2 bg-blue-500 rounded-full"></span> 正常</span>
          </div>
          <p className="text-[9px] font-mono text-slate-500">GENERATED AT: {new Date().toLocaleString('zh-CN', { hour12: false })}</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-slate-100 text-slate-700 text-xs font-black uppercase">
              <th className="p-2 text-center w-24 border-r border-slate-300 border-b-2 border-slate-900">期限</th>
              {categories.map(cat => (
                <th key={cat.key} className="p-2 text-center border-r border-slate-300 border-b-2 border-slate-900 last:border-r-0" colSpan={2}>
                  {cat.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tenors.map((tenor) => {
              const group = groupedQuotes.find(g => g.tenor === tenor);
              const catCounts = categories.map(cat => group?.items.filter(i => i.category === (cat.key as any)).length || 0);
              const maxRows = Math.max(...catCounts, 1);

              return Array.from({ length: maxRows }).map((_, rowIndex) => (
                <tr key={`${tenor}-${rowIndex}`} className={`border-b border-slate-200 ${rowIndex === maxRows - 1 ? 'border-b-2 border-slate-400' : ''}`}>
                  {/* Tenor Column */}
                  {rowIndex === 0 ? (
                    <td className="bg-slate-50 border-r border-slate-300 p-2 align-middle text-center" rowSpan={maxRows}>
                      <div className="flex flex-col items-center">
                        <span className="text-xl font-black text-slate-900">{tenor}</span>
                        <div className="mt-1 flex flex-col items-center gap-0.5">
                          <p className="text-[9px] font-mono font-bold text-indigo-700">{group?.maturityDate || '--'}</p>
                          <p className="text-[8px] text-slate-400 font-bold">{group?.maturityWeekday || '--'}</p>
                        </div>
                      </div>
                    </td>
                  ) : null}

                  {/* Categories Data Cells */}
                  {categories.map(cat => {
                    const items = group?.items.filter(i => i.category === (cat.key as any)) || [];
                    const item = items[rowIndex];
                    const hasIncrease = item?.yieldRate.includes('↑');
                    const hasDecrease = item?.yieldRate.includes('↓');
                    
                    return (
                      <React.Fragment key={cat.key}>
                        <td className={`p-1.5 pl-3 border-r border-slate-100 w-32 truncate ${item ? 'opacity-100' : 'opacity-0'}`}>
                          <span className={`text-[11px] font-bold ${hasIncrease ? 'text-red-600' : hasDecrease ? 'text-emerald-600' : 'text-slate-800'}`}>
                            {item?.bankName}
                          </span>
                        </td>
                        <td className={`p-1.5 pr-3 border-r border-slate-300 last:border-r-0 text-right w-36 ${item ? 'opacity-100' : 'opacity-0'}`}>
                          <div className="flex items-center justify-end gap-1.5">
                             {item?.volume && (
                               <span className="text-[8px] font-bold text-slate-400 bg-slate-100 px-1 rounded border border-slate-200">
                                 {item.volume} +
                               </span>
                             )}
                            <span className={`text-xs font-black font-mono leading-none ${hasIncrease ? 'text-red-600' : hasDecrease ? 'text-emerald-600' : 'text-blue-700'}`}>
                              {item?.yieldRate}
                            </span>
                          </div>
                          {item?.remarks && (
                            <p className="text-[8px] text-slate-400 italic truncate max-w-[120px]">{item.remarks}</p>
                          )}
                        </td>
                      </React.Fragment>
                    );
                  })}
                </tr>
              ));
            })}
          </tbody>
        </table>
      </div>
      
      <div className="bg-slate-50 p-2 text-[8px] text-slate-400 font-bold uppercase tracking-widest text-center border-t border-slate-200">
        Professional Grade NCD Engine • Accuracy Ensured by AI Normalization
      </div>
    </div>
  );
};
