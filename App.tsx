
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import CameraCapture from './components/CameraCapture';
import AnalysisResultView from './components/AnalysisResult';
import { identifyProductFromImage, analyzeHealthiness, extractNutritionFromImage, extractBarcodeFromImage, researchProductHealthiness } from './services/geminiService';
import { searchProductOnOFF, getProductByBarcode } from './services/foodFactsService';
import { saveScan, getScans, getUser, saveUser, logoutUser, clearHistory } from './services/storageService';
import { AnalysisResult, HealthGrade, ScanMode, UserProfile, GoalPreference } from './types';

const App: React.FC = () => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [onboardingStep, setOnboardingStep] = useState<'email' | 'goal'>('email');
  const [activeTab, setActiveTab] = useState<'home' | 'scan' | 'history' | 'profile'>('home');
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [scanMode, setScanMode] = useState<ScanMode>('PRODUCT');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [fallbackPrompt, setFallbackPrompt] = useState<{ brand: string, productName: string, originalImage: string, isWholeFood?: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<AnalysisResult[]>([]);

  useEffect(() => {
    const savedUser = getUser();
    if (savedUser) setUser(savedUser);
    setHistory(getScans());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  const handleInitialLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsVerifying(true);

    // Strict Gmail Check
    setTimeout(() => {
      const gmailRegex = /^[a-z0-9](\.?[a-z0-9]){5,}@gmail\.com$/;
      if (!gmailRegex.test(loginEmail.toLowerCase())) {
        setAuthError("Auth Denied: Please use a valid @gmail.com account.");
        setIsVerifying(false);
        return;
      }
      setIsVerifying(false);
      setOnboardingStep('goal');
    }, 800);
  };

  const finalizeUserOnboarding = (preference?: GoalPreference) => {
    const name = loginEmail.split('@')[0];
    const mockUser: UserProfile = {
      id: btoa(loginEmail),
      name: name.charAt(0).toUpperCase() + name.slice(1),
      email: loginEmail,
      photo: `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`,
      sugarGoal: preference === 'mindful' ? 20 : 30,
      sodiumGoal: 2.3,
      calorieGoal: preference === 'energy' ? 2500 : 2000,
      proteinGoal: preference === 'energy' ? 80 : 50,
      goalPreference: preference
    };
    saveUser(mockUser);
    setUser(mockUser);
  };

  const handleLogout = () => {
    if (confirm("Sign out? Your local scan history will be preserved.")) {
      logoutUser();
      setUser(null);
      setLoginEmail('');
      setOnboardingStep('email');
      setActiveTab('home');
    }
  };

  const processScan = (res: Omit<AnalysisResult, 'id' | 'timestamp'>) => {
    const fullResult: AnalysisResult = {
      ...res,
      id: crypto.randomUUID(),
      timestamp: Date.now()
    };
    saveScan(fullResult);
    setResult(fullResult);
    setHistory(getScans());
  };

  useEffect(() => {
    (window as any).dispatchCheckNutrition = () => {
      setResult(null);
      setScanMode('BARCODE'); // Using Barcode mode as it specifically triggers label/barcode precision
      setError(null);
    };
    return () => { delete (window as any).dispatchCheckNutrition; };
  }, []);

  const handleCapture = async (base64: string) => {
    setLoading(true);
    setError(null);
    try {
      if (scanMode === 'PRODUCT') {
        setLoadingStep('Identifying...');
        const identity = await identifyProductFromImage(base64);
        if (!identity) throw new Error("Could not see the item clearly. Check your lighting.");

        if (identity.isWholeFood) {
          setLoadingStep(`Analyzing ${identity.productName}...`);
          const nutrition = await extractNutritionFromImage(base64, true);
          if (!nutrition) throw new Error("Nutrition extraction failed.");
          const { grade, highlights } = analyzeHealthiness(nutrition, true, user?.goalPreference);

          processScan({
            productName: identity.productName,
            brand: "Fresh Produce",
            nutrition,
            grade: grade as HealthGrade,
            highlights,
            capturedImage: `data:image/jpeg;base64,${base64}`,
            source: 'Label Scan'
          });
        } else {
          setLoadingStep(`Deep Research...`);
          // Parallelize OFF search and Gemini Research
          const [foodData, researchInsight] = await Promise.all([
            searchProductOnOFF(`${identity.brand} ${identity.productName}`),
            researchProductHealthiness(identity.brand, identity.productName)
          ]);

          if (!foodData) {
            setFallbackPrompt({ ...identity, originalImage: base64 });
            setLoading(false);
            return;
          }
          const { grade, highlights } = analyzeHealthiness(foodData.nutrition, false, user?.goalPreference);
          processScan({
            productName: foodData.productName,
            brand: foodData.brand,
            nutrition: foodData.nutrition,
            grade: grade as HealthGrade,
            highlights,
            researchInsight,
            imageUrl: foodData.imageUrl,
            capturedImage: `data:image/jpeg;base64,${base64}`,
            source: 'Database'
          });
        }
      } else {
        setLoadingStep('Reading Barcode...');
        const barcode = await extractBarcodeFromImage(base64);
        if (!barcode) {
          setLoadingStep('Precision Scan...');
          const nutrition = await extractNutritionFromImage(base64, false);
          if (!nutrition) throw new Error("No readable data on label.");

          const { grade, highlights } = analyzeHealthiness(nutrition, false, user?.goalPreference);

          // If we had a fallback prompt, use its brand/product name
          const productName = fallbackPrompt?.productName || "Analyzed Item";
          const brand = fallbackPrompt?.brand || "Manual Scan";

          const researchInsight = await researchProductHealthiness(brand, productName);

          processScan({
            productName,
            brand,
            nutrition,
            grade: grade as HealthGrade,
            highlights,
            researchInsight,
            capturedImage: `data:image/jpeg;base64,${base64}`,
            source: 'Label Scan'
          });
        } else {
          const foodData = await getProductByBarcode(barcode);
          if (!foodData) throw new Error("Barcode not found.");

          const researchInsight = await researchProductHealthiness(foodData.brand, foodData.productName);
          const { grade, highlights } = analyzeHealthiness(foodData.nutrition, false, user?.goalPreference);

          processScan({
            productName: foodData.productName,
            brand: foodData.brand,
            nutrition: foodData.nutrition,
            grade: grade as HealthGrade,
            highlights,
            researchInsight,
            imageUrl: foodData.imageUrl,
            capturedImage: `data:image/jpeg;base64,${base64}`,
            source: 'Barcode Match'
          });
        }
        setFallbackPrompt(null);
        setScanMode('PRODUCT');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetScanner = useCallback(() => {
    setResult(null);
    setError(null);
    setScanMode('PRODUCT');
    setFallbackPrompt(null);
    setActiveTab('home');
  }, []);

  const dailyStats = useMemo(() => {
    const today = new Date().setHours(0, 0, 0, 0);
    const todaysScans = history.filter(h => h.timestamp >= today);
    const addedSugarUsed = todaysScans.reduce((acc, h) => acc + (h.nutrition.added_sugars_100g || 0), 0);
    const caloriesUsed = todaysScans.reduce((acc, h) => acc + (h.nutrition.calories_100g || 0), 0);
    const proteinUsed = todaysScans.reduce((acc, h) => acc + (h.nutrition.proteins_100g || 0), 0);
    return {
      addedSugarUsed,
      caloriesUsed,
      proteinUsed,
      sugarProgress: Math.min(100, (addedSugarUsed / (user?.sugarGoal || 30)) * 100),
      calorieProgress: Math.min(100, (caloriesUsed / (user?.calorieGoal || 2000)) * 100),
      proteinProgress: Math.min(100, (proteinUsed / (user?.proteinGoal || 50)) * 100)
    };
  }, [history, user]);

  if (!user) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        {onboardingStep === 'email' ? (
          <div className="w-full max-w-sm flex flex-col items-center animate-in fade-in slide-in-from-bottom-8">
            <div className="w-24 h-24 bg-blue-600 rounded-[2.5rem] flex items-center justify-center shadow-[0_20px_40px_-10px_rgba(37,99,235,0.4)] mb-12">
              <svg className="w-12 h-12 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <h1 className="text-4xl font-black text-gray-900 mb-2 tracking-tighter">SnackCheck</h1>
            <p className="text-gray-400 text-[10px] font-black uppercase tracking-[0.4em] mb-12">Gmail Authentication</p>

            <form onSubmit={handleInitialLogin} className="w-full space-y-4">
              <input
                type="email" required placeholder="yourname@gmail.com"
                disabled={isVerifying}
                className={`w-full px-8 py-6 rounded-[2rem] bg-gray-50 border-2 outline-none font-bold transition-all ${authError ? 'border-red-400 text-red-600 bg-red-50' : 'border-transparent focus:border-blue-600'}`}
                value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)}
              />
              {authError && (
                <div className="px-4 py-2 bg-red-50 text-red-600 rounded-xl text-[10px] font-black uppercase tracking-widest text-center animate-in fade-in zoom-in-95">
                  {authError}
                </div>
              )}
              <button
                type="submit"
                disabled={isVerifying}
                className="w-full bg-gray-900 text-white font-black py-6 rounded-[2rem] shadow-xl active:scale-95 transition-all disabled:opacity-50"
              >
                {isVerifying ? "Verifying..." : "Connect Identity"}
              </button>
            </form>
          </div>
        ) : (
          <div className="w-full max-w-sm animate-in fade-in zoom-in-95">
            <h2 className="text-3xl font-black text-gray-900 mb-4 tracking-tighter text-center">Your Health Goal</h2>
            <p className="text-gray-400 text-xs text-center font-bold mb-10 leading-relaxed uppercase tracking-widest">Calibration Phase</p>
            <div className="space-y-4">
              {[
                { id: 'maintain', label: 'Balanced Wellness' },
                { id: 'energy', label: 'High Protein / Energy' },
                { id: 'mindful', label: 'Sugar Control' }
              ].map((opt) => (
                <button key={opt.id} onClick={() => finalizeUserOnboarding(opt.id as GoalPreference)} className="w-full p-8 rounded-[2.5rem] bg-gray-50 border-2 border-transparent hover:bg-gray-100 active:border-blue-600 text-center font-black text-gray-800 text-lg shadow-sm">
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBFBFB] flex flex-col overflow-x-hidden">
      <header className="max-w-md mx-auto w-full px-6 pt-12 pb-6 flex items-center justify-between sticky top-0 bg-[#FBFBFB]/80 backdrop-blur-xl z-[90]">
        <div>
          <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1">HEALTH DASHBOARD</p>
          <h2 className="text-3xl font-black text-gray-900 tracking-tighter">Hi, {user.name}</h2>
        </div>
        <button onClick={() => setActiveTab('profile')}>
          <img src={user.photo} className="w-14 h-14 rounded-2xl border-4 border-white shadow-lg" alt="Profile" />
        </button>
      </header>

      <main className="max-w-md mx-auto w-full px-6 pb-32 flex-grow">
        {activeTab === 'home' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
            <div className="bg-white p-10 rounded-[3.5rem] shadow-sm border border-gray-100">
              <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mb-10">Daily Stats</h3>
              <div className="space-y-12">
                <div className="space-y-4">
                  <div className="flex justify-between items-end">
                    <span className="text-sm font-black text-gray-900">Sugar Limit</span>
                    <span className="text-2xl font-black text-blue-600">{dailyStats.addedSugarUsed.toFixed(0)}<span className="text-xs text-gray-300 ml-1">/{user.sugarGoal}g</span></span>
                  </div>
                  <div className="w-full h-4 bg-gray-50 rounded-full overflow-hidden border border-gray-100 p-1">
                    <div className={`h-full rounded-full transition-all duration-1000 ${dailyStats.sugarProgress > 80 ? 'bg-red-500' : 'bg-blue-600'}`} style={{ width: `${dailyStats.sugarProgress}%` }} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Energy</span>
                    <p className="text-xl font-black text-gray-900">{dailyStats.caloriesUsed.toFixed(0)} kcal</p>
                  </div>
                  <div className="space-y-3">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Protein</span>
                    <p className="text-xl font-black text-gray-900">{dailyStats.proteinUsed.toFixed(0)}g</p>
                  </div>
                </div>
              </div>
            </div>

            <div onClick={() => setActiveTab('scan')} className="bg-gray-900 text-white p-12 rounded-[3.5rem] shadow-2xl active:scale-95 transition-all text-center relative overflow-hidden group">
              <div className="bg-blue-600 w-16 h-16 rounded-[1.5rem] flex items-center justify-center mx-auto mb-6 shadow-xl">
                <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 4v16m8-8H4" /></svg>
              </div>
              <h3 className="text-3xl font-black mb-1 tracking-tighter">New Scan</h3>
              <p className="text-gray-400 text-sm font-medium">Instantly analyze any food</p>
            </div>
          </div>
        )}

        {activeTab === 'scan' && (
          <div className="animate-in slide-in-from-bottom-8">
            {result ? (
              <AnalysisResultView result={result} onReset={resetScanner} />
            ) : error ? (
              <div className="bg-white p-12 rounded-[4rem] text-center shadow-2xl space-y-8 animate-in zoom-in-95">
                <div className="text-8xl">⚠️</div>
                <h3 className="text-2xl font-black text-gray-900">Scan Interrupted</h3>
                <p className="text-gray-500 text-sm font-medium leading-relaxed">{error}</p>
                <button onClick={resetScanner} className="w-full bg-gray-900 text-white font-black py-6 rounded-[2rem] active:scale-95 transition-all">Retry Scan</button>
              </div>
            ) : (fallbackPrompt && scanMode === 'PRODUCT') ? (
              <div className="bg-white p-12 rounded-[4rem] text-center shadow-2xl space-y-10 animate-in zoom-in-95">
                <div className="w-56 h-56 mx-auto rounded-[3.5rem] overflow-hidden shadow-2xl border-8 border-blue-50">
                  <img src={fallbackPrompt.originalImage.startsWith('data') ? fallbackPrompt.originalImage : `data:image/jpeg;base64,${fallbackPrompt.originalImage}`} className="w-full h-full object-cover" alt="" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-black text-gray-900 tracking-tighter">Recognized Item</h3>
                  <p className="text-gray-500 text-sm font-medium">We see <b>{fallbackPrompt.productName}</b>. A barcode scan is required for precision data.</p>
                </div>
                <button onClick={() => setScanMode('BARCODE')} className="w-full bg-blue-600 text-white font-black py-7 rounded-[2rem] shadow-xl active:scale-95 transition-all">Scan Barcode</button>
                <button onClick={resetScanner} className="text-gray-400 font-black text-[10px] uppercase tracking-widest py-4">Skip</button>
              </div>
            ) : (
              <CameraCapture onCapture={handleCapture} isLoading={loading} label={scanMode === 'PRODUCT' ? "Capture Packaging" : "Center Barcode"} />
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-4 animate-in slide-in-from-right-8 pb-10">
            {history.length === 0 ? (
              <div className="py-40 text-center bg-white rounded-[4rem] border-4 border-dashed border-gray-100">
                <p className="text-gray-300 font-black text-[10px] uppercase tracking-[0.4em]">Journal Empty</p>
              </div>
            ) : history.map(item => (
              <div key={item.id} className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm flex items-center gap-6 active:scale-98 transition-all">
                <img src={item.capturedImage || item.imageUrl} className="w-20 h-20 rounded-2xl object-cover shrink-0 shadow-inner" alt="" />
                <div className="min-w-0">
                  <h4 className="font-black text-gray-900 truncate text-lg leading-tight">{item.productName}</h4>
                  <div className="flex gap-2 items-center mt-2">
                    <span className={`w-3 h-3 rounded-full ${item.grade === HealthGrade.HEALTHY ? 'bg-green-500' : item.grade === HealthGrade.OKAY ? 'bg-amber-500' : 'bg-red-500'}`} />
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{item.grade}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="space-y-8 animate-in slide-in-from-bottom-12 pb-10">
            <div className="bg-white p-12 rounded-[4rem] shadow-2xl text-center border border-gray-50">
              <img src={user.photo} className="w-32 h-32 rounded-[2.5rem] mx-auto border-8 border-white shadow-xl mb-8" alt="" />
              <h3 className="text-4xl font-black text-gray-900 tracking-tighter mb-1">{user.name}</h3>
              <p className="text-gray-400 font-black text-[10px] mb-12 uppercase tracking-widest">{user.email}</p>

              <div className="flex flex-col gap-4">
                <button onClick={handleLogout} className="w-full bg-red-50 text-red-600 font-black py-6 rounded-[2rem] text-xs uppercase tracking-[0.3em] active:scale-95 transition-all">Sign Out</button>
                <button onClick={() => { if (confirm("Wipe all local data?")) { clearHistory(); setHistory([]); } }} className="text-gray-300 font-black text-[9px] uppercase tracking-widest py-4">Clear Logs</button>
              </div>
            </div>
          </div>
        )}
      </main>

      <nav className="fixed bottom-10 left-6 right-6 bg-white/90 backdrop-blur-3xl border border-white/50 p-2 flex items-center justify-around z-[100] rounded-[2.8rem] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.3)] max-w-sm mx-auto">
        {[
          { id: 'home', icon: <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" /> },
          { id: 'scan', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 4v16m8-8H4" />, isSpecial: true },
          { id: 'history', icon: <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" /> },
          { id: 'profile', icon: <img src={user.photo} className={`w-8 h-8 rounded-xl transition-all ${activeTab === 'profile' ? 'shadow-md scale-110' : 'grayscale opacity-60'}`} alt="" />, isImg: true }
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id as any)}
            className={`w-16 h-16 rounded-[1.8rem] flex items-center justify-center transition-all ${activeTab === item.id ? 'bg-blue-600 text-white shadow-xl -translate-y-3' : 'text-gray-300'}`}
          >
            {item.isImg ? item.icon : <svg className="w-8 h-8" fill={item.isSpecial ? "none" : "currentColor"} stroke={item.isSpecial ? "currentColor" : "none"} viewBox="0 0 20 20">{item.icon}</svg>}
          </button>
        ))}
      </nav>
    </div>
  );
};

export default App;
