
import React from 'react';
import { AnalysisResult, HealthGrade } from '../types';

interface ResultProps {
  result: AnalysisResult;
  onReset: () => void;
}

const AnalysisResultView: React.FC<ResultProps> = ({ result, onReset }) => {
  const getStyles = (grade: HealthGrade) => {
    switch (grade) {
      case HealthGrade.HEALTHY:
        return { bg: 'bg-green-500', light: 'bg-green-50', text: 'text-green-700', icon: '✨' };
      case HealthGrade.OKAY:
        return { bg: 'bg-amber-500', light: 'bg-amber-50', text: 'text-amber-700', icon: '⚖️' };
      case HealthGrade.CAUTION:
        return { bg: 'bg-red-500', light: 'bg-red-50', text: 'text-red-700', icon: '🛑' };
      default:
        return { bg: 'bg-gray-500', light: 'bg-gray-50', text: 'text-gray-700', icon: '?' };
    }
  };

  const s = getStyles(result.grade as HealthGrade);
  const isFruit = result.brand === 'Fresh Produce';

  return (
    <div className="w-full flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-6 pb-20">
      <div className="bg-white rounded-[3rem] overflow-hidden shadow-2xl border border-gray-100">
        <div className={`${s.bg} h-48 relative flex items-center justify-center`}>
          {(result.imageUrl || result.capturedImage) && (
            <img src={result.imageUrl || result.capturedImage} className="absolute inset-0 w-full h-full object-cover opacity-40 mix-blend-overlay" alt="" />
          )}
          <div className="bg-white/95 backdrop-blur-xl w-20 h-20 rounded-[2rem] flex items-center justify-center text-4xl shadow-xl z-10 transform rotate-3">
            {s.icon}
          </div>
        </div>

        <div className="p-8 -mt-8 bg-white rounded-t-[3rem] relative">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-black text-gray-900 leading-tight mb-1">{result.productName}</h2>
            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">{result.brand}</p>
          </div>

          <div className={`${s.light} ${s.text} rounded-[2rem] p-6 text-center mb-6`}>
            <p className="text-[10px] font-black uppercase tracking-widest opacity-50 mb-1">Health Grade</p>
            <p className="text-xl font-black">{result.grade}</p>
          </div>

          {result.researchInsight && (
            <div className="mb-8 p-6 bg-blue-50 rounded-[2.5rem] border border-blue-100 relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-3 opacity-10">
                <svg className="w-12 h-12" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" /></svg>
              </div>
              <h3 className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-2">AI Research Insight</h3>
              <p className="text-[13px] font-bold text-blue-900 leading-relaxed italic">"{result.researchInsight}"</p>
            </div>
          )}

          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-50 p-5 rounded-3xl border border-gray-100 flex flex-col justify-center">
                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">{isFruit ? 'Nat. Sugar' : 'Add. Sugar'}</p>
                <p className="text-xl font-black text-gray-900">{isFruit ? result.nutrition.sugars_100g : result.nutrition.added_sugars_100g || '0'}g</p>
              </div>
              <div className="bg-gray-50 p-5 rounded-3xl border border-gray-100 flex flex-col justify-center">
                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Energy</p>
                <p className="text-xl font-black text-gray-900">{result.nutrition.calories_100g || '0'} kcal</p>
              </div>

              {/* Secondary Details Row */}
              <div className="bg-gray-50 p-5 rounded-3xl border border-gray-100 flex flex-col justify-center">
                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Proteins</p>
                <p className="text-lg font-black text-gray-800">{result.nutrition.proteins_100g || '0'}g</p>
              </div>
              <div className="bg-gray-50 p-5 rounded-3xl border border-gray-100 flex flex-col justify-center">
                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Carbs</p>
                <p className="text-lg font-black text-gray-800">{result.nutrition.carbohydrates_100g || '0'}g</p>
              </div>

              <div className="bg-gray-50 p-5 rounded-3xl border border-gray-100 flex flex-col justify-center">
                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Fat</p>
                <p className="text-lg font-black text-gray-800">{result.nutrition.fat_100g || '0'}g</p>
              </div>
              <div className="bg-gray-50 p-5 rounded-3xl border border-gray-100 flex flex-col justify-center">
                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Fiber</p>
                <p className="text-lg font-black text-gray-800">{result.nutrition.fiber_100g || '0'}g</p>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Key Insights</h3>
              <div className="space-y-2">
                {result.highlights.map((h, i) => (
                  <div key={i} className="flex items-center gap-3 bg-gray-50/50 p-4 rounded-2xl border border-gray-100">
                    <div className={`w-2 h-2 rounded-full ${s.bg}`} />
                    <span className="text-[12px] font-bold text-gray-700">{h}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Full Nutrition Facts Table */}
            {result.nutrition.fullNutriments && (
              <div className="pt-4 border-t border-gray-100">
                <button
                  onClick={() => {
                    const el = document.getElementById('full-nutrition-facts');
                    if (el) el.classList.toggle('hidden');
                  }}
                  className="flex items-center justify-between w-full py-2 group"
                >
                  <h3 className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Full Nutrition Facts</h3>
                  <svg className="w-4 h-4 text-gray-300 group-hover:text-blue-600 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" /></svg>
                </button>
                <div id="full-nutrition-facts" className="hidden mt-4 overflow-hidden rounded-2xl border border-gray-50 bg-gray-50/30">
                  <div className="max-h-60 overflow-y-auto custom-scrollbar">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-4 py-2 font-black text-gray-400 uppercase">Nutrient</th>
                          <th className="px-4 py-2 font-black text-gray-400 uppercase text-right">Value (100g)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {Object.entries(result.nutrition.fullNutriments)
                          .filter(([key, val]) =>
                            key.endsWith('_100g') &&
                            typeof val === 'number' &&
                            val > 0 &&
                            !['energy_100g', 'energy-kcal_100g'].includes(key)
                          )
                          .sort((a, b) => (b[1] as number) - (a[1] as number)) // Sort by value
                          .map(([key, rawVal]) => {
                            const val = rawVal as number;
                            const label = key.replace(/_100g$/, '').replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                            const unit = key.includes('sodium') ? 'g' : (val < 1 ? 'mg' : 'g');
                            const displayVal = val < 1 && !key.includes('sodium') ? (val * 1000).toFixed(1) : val.toFixed(1);

                            return (
                              <tr key={key} className="hover:bg-white/50 transition-colors">
                                <td className="px-4 py-3 font-bold text-gray-600 capitalize">{label}</td>
                                <td className="px-4 py-3 font-black text-gray-900 text-right">{displayVal}{unit}</td>
                              </tr>
                            );
                          })
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <button
          onClick={() => (window as any).dispatchCheckNutrition && (window as any).dispatchCheckNutrition()}
          className="w-full bg-blue-600 text-white font-black py-6 rounded-3xl shadow-xl active:scale-95 transition-all text-[11px] uppercase tracking-[0.2em] flex items-center justify-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
          Check Nutrition Table
        </button>
        <button onClick={onReset} className="w-full bg-gray-900 text-white font-black py-6 rounded-3xl shadow-xl active:scale-95 transition-all text-[11px] uppercase tracking-[0.2em]">Done</button>
      </div>
    </div>
  );
};

export default AnalysisResultView;
