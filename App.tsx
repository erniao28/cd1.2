
import React, { useState, useMemo } from 'react';
import { Quotation, GroupedQuotation, MaturityInfo } from './types';
import { parseQuotations, parseMaturityDates } from './services/geminiService';
import { VisualCard } from './components/VisualCard';

const App: React.FC = () => {
  const [inputText, setInputText] = useState('');
  const [maturityInput, setMaturityInput] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [recognizedQuotes, setRecognizedQuotes] = useState<Partial<Quotation>[]>([]);
  const [allQuotes, setAllQuotes] = useState<Quotation[]>([]);
  const [maturities, setMaturities] = useState<MaturityInfo[]>([]);
  
  // Search and Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTenor, setFilterTenor] = useState('ALL');
  const [sortField, setSortField] = useState<'yieldRate' | 'bankName'>('yieldRate');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');

  const [activeTab, setActiveTab] = useState<'VISUAL' | 'TEXT'>('VISUAL');
  const [copyFeedback, setCopyFeedback] = useState(false);

  const getNextWeekday = () => {
    const today = new Date();
    const day = today.getDay();
    let add = 1;
    if (day === 5) add = 3; 
    else if (day === 6) add = 2; 
    const next = new Date(today.getTime() + add * 24 * 60 * 60 * 1000);
    return '周' + ['日','一','二','三','四','五','六'][next.getDay()];
  };

  const [valueWeekday, setValueWeekday] = useState(getNextWeekday());

  const handleSyncMaturity = async () => {
    if (!maturityInput.trim()) return;
    try {
      const results = await parseMaturityDates(maturityInput);
      setMaturities(results);
      // Sync existing quotes with new maturity info
      setAllQuotes(prev => prev.map(q => {
        const mat = results.find(m => m.tenor === q.tenor);
        return mat ? { ...q, maturityDate: mat.date, maturityWeekday: mat.weekday } : q;
      }));
    } catch (e) { alert('到期日同步失败'); }
  };

  const handleParse = async () => {
    if (!inputText.trim()) return;
    setIsParsing(true);
    try {
      const results = await parseQuotations(inputText, valueWeekday);
      setRecognizedQuotes(results);
    } catch (error) { alert('解析失败'); } 
    finally { setIsParsing(false); }
  };

  const handleConfirmAdd = () => {
    const updatedQuotes = [...allQuotes];
    
    recognizedQuotes.forEach(newQuotePart => {
      if (!newQuotePart.bankName || !newQuotePart.yieldRate) return;
      
      const mat = maturities.find(m => m.tenor === newQuotePart.tenor);
      const newRateNum = parseFloat(newQuotePart.yieldRate.replace(/[^\d.]/g, ''));
      
      // Look for existing quote: Same Bank AND Same Tenor
      const existingIdx = updatedQuotes.findIndex(q => 
        q.bankName === newQuotePart.bankName && q.tenor === newQuotePart.tenor
      );

      let finalRateStr = `${newRateNum.toFixed(2)}%`;
      
      if (existingIdx > -1) {
        const oldRateStr = updatedQuotes[existingIdx].yieldRate;
        const oldRateNum = parseFloat(oldRateStr.replace(/[^\d.]/g, ''));
        
        // Add arrows based on comparison
        if (newRateNum > oldRateNum) finalRateStr += '↑';
        else if (newRateNum < oldRateNum) finalRateStr += '↓';
        
        // Overwrite
        updatedQuotes[existingIdx] = {
          ...updatedQuotes[existingIdx],
          ...newQuotePart,
          yieldRate: finalRateStr,
          maturityDate: mat?.date || updatedQuotes[existingIdx].maturityDate,
          maturityWeekday: mat?.weekday || updatedQuotes[existingIdx].maturityWeekday,
        } as Quotation;
      } else {
        // New Quote
        updatedQuotes.push({
          ...newQuotePart,
          id: Math.random().toString(36).substr(2, 9),
          yieldRate: finalRateStr,
          maturityDate: mat?.date || '未同步',
          maturityWeekday: mat?.weekday || '未知',
          remarks: newQuotePart.remarks || '',
          volume: newQuotePart.volume || '',
          weekday: newQuotePart.weekday || valueWeekday,
        } as Quotation);
      }
    });

    setAllQuotes(updatedQuotes);
    setRecognizedQuotes([]);
    setInputText('');
  };

  const handleUpdateQuote = (id: string, field: keyof Quotation, value: string) => {
    setAllQuotes(prev => prev.map(q => q.id === id ? { ...q, [field]: value } : q));
  };

  const handleDeleteQuote = (id: string) => {
    setAllQuotes(prev => prev.filter(q => q.id !== id));
  };

  const filteredQuotes = useMemo(() => {
    let result = [...allQuotes];
    
    // Search
    if (searchTerm) {
      result = result.filter(q => q.bankName.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    
    // Tenor Filter
    if (filterTenor !== 'ALL') {
      result = result.filter(q => q.tenor === filterTenor);
    }

    // Sort
    result.sort((a, b) => {
      if (sortField === 'yieldRate') {
        const valA = parseFloat(a.yieldRate.replace(/[^\d.]/g, '')) || 0;
        const valB = parseFloat(b.yieldRate.replace(/[^\d.]/g, '')) || 0;
        return sortOrder === 'ASC' ? valA - valB : valB - valA;
      } else {
        return sortOrder === 'ASC' 
          ? a.bankName.localeCompare(b.bankName) 
          : b.bankName.localeCompare(a.bankName);
      }
    });

    return result;
  }, [allQuotes, searchTerm, filterTenor, sortField, sortOrder]);

  const groupedQuotes = useMemo(() => {
    const groups: Record<string, GroupedQuotation> = {};
    const tenorOrder = ['1M', '3M', '6M', '9M', '1Y'];
    
    filteredQuotes.forEach(q => {
      if (!groups[q.tenor]) {
        groups[q.tenor] = { tenor: q.tenor, maturityDate: q.maturityDate, maturityWeekday: q.maturityWeekday, items: [] };
      }
      groups[q.tenor].items.push(q);
    });
    
    return tenorOrder.map(t => groups[t]).filter(Boolean);
  }, [filteredQuotes]);

  const exportText = useMemo(() => {
    return groupedQuotes.map(g => {
      const header = `(${g.tenor} 到期日 ${g.maturityDate} ${g.maturityWeekday})`;
      const rows = g.items.map(i => {
        // Format: 兴业银行 AAA 周一 6M 1.64%↑ 40e +
        const volumeStr = i.volume ? `${i.volume} +` : '';
        return `${i.bankName}\t${i.rating}\t${i.weekday}\t${i.tenor}\t${i.yieldRate} ${volumeStr} ${i.remarks}`.trim();
      }).join('\n');
      return `${header}\n${rows}`;
    }).join('\n\n');
  }, [groupedQuotes]);

  const handleCopy = () => {
    navigator.clipboard.writeText(exportText);
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <header className="bg-white border-b border-slate-200 px-8 py-4 flex justify-between items-center sticky top-0 z-50 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="bg-indigo-600 text-white p-2 rounded-xl font-black text-xl tracking-tighter">NCD.AI</div>
          <h1 className="text-lg font-bold text-slate-800 tracking-tight">一级市场报价管理系统</h1>
        </div>
        <div className="flex gap-3">
          <div className="bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 flex items-center gap-3">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">默认起息:</span>
            <input value={valueWeekday} onChange={e => setValueWeekday(e.target.value)} className="bg-transparent w-10 text-indigo-600 font-bold border-none outline-none text-sm p-0 text-center" />
          </div>
          <button onClick={handleCopy} className={`px-6 py-2 rounded-xl text-sm font-bold shadow-lg transition-all flex items-center gap-2 ${copyFeedback ? 'bg-emerald-500 text-white' : 'bg-slate-900 text-white hover:bg-slate-800'}`}>
            {copyFeedback ? '复制成功' : '复制报价文本'}
          </button>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto p-8 grid grid-cols-12 gap-8">
        {/* Left Side: Input Controls */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          <section className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-500"></span>
              第一步: 同步到期基准
            </h2>
            <textarea 
              value={maturityInput} 
              onChange={e => setMaturityInput(e.target.value)} 
              className="w-full h-20 p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl text-xs font-mono focus:border-orange-200 outline-none transition-all resize-none" 
              placeholder="粘贴包含到期日的文本..."
            ></textarea>
            <button onClick={handleSyncMaturity} className="w-full mt-2 py-2 bg-orange-50 text-orange-600 rounded-xl text-xs font-bold hover:bg-orange-100 transition-colors">解析基准日期</button>
          </section>

          <section className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
             <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
               <span className="w-1.5 h-1.5 rounded-full bg-indigo-600"></span>
               第二步: 录入新报价
             </h2>
             <textarea 
               value={inputText} 
               onChange={e => setInputText(e.target.value)} 
               className="w-full h-44 p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl text-sm focus:border-indigo-200 outline-none transition-all resize-none" 
               placeholder="支持简写如: 工行 1y 1.65 40e&#10;兴业 3m 1.62 限非银..."
             ></textarea>
             <button 
               disabled={isParsing} 
               onClick={handleParse} 
               className="w-full mt-4 py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-xl hover:bg-indigo-700 transition-all disabled:opacity-50"
             >
               {isParsing ? 'AI 识别中...' : '解析并自动覆盖'}
             </button>
          </section>

          {recognizedQuotes.length > 0 && (
            <div className="bg-slate-900 p-6 rounded-3xl shadow-2xl animate-in slide-in-from-bottom-4">
              <h3 className="text-xs font-bold text-slate-400 mb-4 uppercase tracking-widest">识别待确认 ({recognizedQuotes.length})</h3>
              <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                {recognizedQuotes.map((q, i) => (
                  <div key={i} className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                    <div className="flex justify-between items-center">
                      <input className="bg-transparent text-white font-bold border-none p-0 w-24 text-sm focus:ring-0" value={q.bankName} onChange={e => {
                        const n = [...recognizedQuotes]; n[i].bankName = e.target.value; setRecognizedQuotes(n);
                      }} />
                      <input className="bg-transparent text-indigo-400 text-right font-black border-none p-0 w-16 text-sm focus:ring-0" value={q.yieldRate} onChange={e => {
                        const n = [...recognizedQuotes]; n[i].yieldRate = e.target.value; setRecognizedQuotes(n);
                      }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-500 font-bold uppercase mt-1">
                      <span>{q.tenor} | {q.category}</span>
                      <input className="bg-transparent text-right border-none p-0 w-32 focus:ring-0 italic" value={q.remarks} onChange={e => {
                        const n = [...recognizedQuotes]; n[i].remarks = e.target.value; setRecognizedQuotes(n);
                      }} placeholder="备注" />
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={handleConfirmAdd} className="w-full mt-6 py-4 bg-emerald-500 text-white rounded-2xl font-bold hover:bg-emerald-400 transition-colors">发布并覆盖旧报价</button>
            </div>
          )}
        </div>

        {/* Right Side: Display and Filters */}
        <div className="col-span-12 lg:col-span-8 flex flex-col gap-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col gap-6">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
               <div className="flex bg-slate-100 p-1 rounded-xl">
                 <button onClick={() => setActiveTab('VISUAL')} className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'VISUAL' ? 'bg-white shadow text-slate-900' : 'text-slate-400'}`}>看板模式</button>
                 <button onClick={() => setActiveTab('TEXT')} className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'TEXT' ? 'bg-white shadow text-slate-900' : 'text-slate-400'}`}>预览模式</button>
               </div>
               
               {/* Global Controls */}
               <div className="flex gap-4 items-center">
                 <div className="relative">
                   <input 
                    placeholder="搜银行..." 
                    value={searchTerm} 
                    onChange={e => setSearchTerm(e.target.value)} 
                    className="pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:ring-1 focus:ring-indigo-500 transition-all w-40" 
                   />
                   <svg className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" strokeWidth="2.5"/></svg>
                 </div>
                 <select value={filterTenor} onChange={e => setFilterTenor(e.target.value)} className="bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs outline-none">
                    <option value="ALL">全部期限</option>
                    <option value="1M">1M</option>
                    <option value="3M">3M</option>
                    <option value="6M">6M</option>
                    <option value="9M">9M</option>
                    <option value="1Y">1Y</option>
                 </select>
                 <button onClick={() => setSortOrder(o => o === 'ASC' ? 'DESC' : 'ASC')} className="p-2 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors" title="切换排序">
                    <svg className={`w-4 h-4 text-slate-500 transition-transform ${sortOrder === 'ASC' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7" strokeWidth="2" /></svg>
                 </button>
               </div>
            </div>

            {activeTab === 'VISUAL' ? (
              <VisualCard groupedQuotes={groupedQuotes} />
            ) : (
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 min-h-[500px]">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Text Output Preview</h3>
                  <button onClick={() => {if(confirm('清空所有？')) setAllQuotes([])}} className="text-[10px] font-bold text-red-400 hover:text-red-600">CLEAR ALL</button>
                </div>
                {groupedQuotes.length === 0 ? (
                  <div className="flex items-center justify-center h-[300px] text-slate-300 italic text-sm">暂无匹配的报价数据</div>
                ) : (
                  <div className="space-y-8">
                    {groupedQuotes.map((group, idx) => (
                      <div key={idx} className="font-mono text-sm">
                        <div className="text-indigo-600 font-bold mb-2">({group.tenor} 到期日 {group.maturityDate} {group.maturityWeekday})</div>
                        <div className="space-y-1">
                          {group.items.map(item => (
                            <div key={item.id} className="flex gap-4 group items-center py-1 hover:bg-white rounded px-2 transition-colors">
                              <span className="text-slate-900 w-32 font-bold">{item.bankName}</span>
                              <span className="text-slate-400 w-12">{item.rating}</span>
                              <span className="text-slate-400 w-10">{item.weekday}</span>
                              <span className="text-slate-400 w-8">{item.tenor}</span>
                              <span className={`w-24 font-bold text-right ${item.yieldRate.includes('↑') ? 'text-red-600' : item.yieldRate.includes('↓') ? 'text-emerald-600' : 'text-blue-700'}`}>
                                {item.yieldRate}
                              </span>
                              <span className="text-slate-400 w-16">{item.volume ? `${item.volume} +` : ''}</span>
                              <span className="text-slate-400 italic flex-1 truncate">{item.remarks}</span>
                              <button onClick={() => handleDeleteQuote(item.id)} className="opacity-0 group-hover:opacity-100 text-red-300 hover:text-red-500 transition-all text-xs">删除</button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
             <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">操作提示</h3>
             <ul className="text-xs text-slate-500 space-y-2 leading-relaxed">
               <li>• <strong>智能覆盖:</strong> 录入同银行同期限报价时，系统会自动替换旧报价并标记提价/降价。</li>
               <li>• <strong>期限识别:</strong> AI 自动将 "三个月"、"3m" 等识别为标准 "3M"。</li>
               <li>• <strong>可视化导出:</strong> 切换到看板模式后可直接截图分享到微信群，提价报价会以红色高亮显示。</li>
             </ul>
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
