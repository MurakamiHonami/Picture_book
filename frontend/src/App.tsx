import React, { useState, useEffect } from "react";
import { ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine, Label } from "recharts";
import { BookOpen, Star, RefreshCw, Map as MapIcon, Search, ArrowLeft, Sparkles, Heart } from 'lucide-react';

// 型定義
type MapPoint = {
  type: "book" | "user";
  id: string;
  title: string;
  cover?: string;
  x: number;
  y: number;
};

type Book = {
  id: string;
  title: string;
  desc: string;
  cover: string;
  score: number;
};

const API_URL = "http://localhost:5000/api";

const App: React.FC = () => {
  const [userId, setUserId] = useState<number | null>(null);
  const [username, setUsername] = useState<string>("");
  const [keyword, setKeyword] = useState("");
  const [isInitialized, setIsInitialized] = useState(false);
  const [loading, setLoading] = useState(false);

  const [mapData, setMapData] = useState<MapPoint[]>([]);
  const [recommendations, setRecommendations] = useState<Book[]>([]);
  
  // グラフの表示範囲
  const [chartRange, setChartRange] = useState<number>(1);

  // 評価用State
  const [ratedBooks, setRatedBooks] = useState<Record<string, number>>({});

  // フォント読み込みと全体スタイル設定
  useEffect(() => {
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@400;700;800&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);

    return () => {
      document.head.removeChild(link);
    };
  }, []);

  // ログイン処理
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username) return;
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });

      if (!res.ok) throw new Error("Login failed");

      const data = await res.json();
      setUserId(data.user_id);
      setIsInitialized(data.is_initialized);

      if (data.is_initialized) {
        loadDashboardData(data.user_id);
      }
    } catch (error) {
      console.error(error);
      alert("ログインに失敗しました");
    } finally {
      setLoading(false);
    }
  };

  // 初期化・検索処理
  const handleInit = async () => {
    if (!userId) return;
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/init`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keywords: [keyword],
          user_id: userId
        }),
      });

      if (!res.ok) throw new Error("Init failed");

      setRatedBooks({});
      setIsInitialized(true);
      loadDashboardData(userId);
    } catch (error) {
      console.error(error);
      alert("検索に失敗しました");
    } finally {
      setLoading(false);
    }
  };

  // データ取得
  const loadDashboardData = async (currentUserId: number) => {
    try {
      const mapRes = await fetch(`${API_URL}/map?user_id=${currentUserId}`);
      const recRes = await fetch(`${API_URL}/recommend?user_id=${currentUserId}`);

      if (!mapRes.ok || !recRes.ok) throw new Error("data fetch failed");

      const rawMapData: MapPoint[] = await mapRes.json();
      const recDataJson = await recRes.json();

      if (rawMapData.length > 0) {
        const maxCoord = Math.max(
          ...rawMapData.map(p => Math.abs(p.x)),
          ...rawMapData.map(p => Math.abs(p.y))
        );
        setChartRange(maxCoord * 1.2 || 1); 
      }

      setMapData(rawMapData);
      setRecommendations(recDataJson);
    } catch (error) {
      console.error("データ取得エラー", error);
    }
  };

  const handleResetSearch = () => {
    setIsInitialized(false);
    setKeyword("");
  };

  const handleFeedback = async (bookId: string, rating: number) => {
    if (!userId) return;
    setRatedBooks(prev => ({ ...prev, [bookId]: rating }));

    try {
      const res = await fetch(`${API_URL}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ book_id: bookId, rating, user_id: userId }),
      });
      if (!res.ok) throw new Error("Feedback failed");
      loadDashboardData(userId);
    } catch (error) {
      console.error(error);
    }
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white/95 p-3 border-2 border-orange-200 rounded-2xl shadow-lg text-sm z-50 text-[#5d4037]">
          <p className="font-bold mb-1 text-base">{data.title}</p>
          {data.cover && <img src={data.cover} alt="" className="w-20 h-auto rounded-md mx-auto my-1"/>}
          {data.type === "user" && (
            <p className="text-pink-400 font-bold mt-1 flex items-center justify-center gap-1">
              <Heart size={14} fill="currentColor" /> あなた
            </p>
          )}
        </div>
      );
    }
    return null;
  };
  const baseStyle = "min-h-screen w-full font-['M_PLUS_Rounded_1c',_sans-serif] bg-[#fffbf0] text-[#5d4037] selection:bg-pink-200 selection:text-pink-800";

  // ログイン画面
  if (!userId) {
    return (
      <div className={`${baseStyle} flex items-center justify-center p-4 bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')]`}>
        <div className="bg-white p-8 rounded-[40px] shadow-xl border-4 border-dashed border-orange-100 max-w-sm w-full relative overflow-hidden">
          <div className="absolute -top-10 -left-10 w-24 h-24 bg-yellow-100 rounded-full opacity-50 blur-xl"></div>
          <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-pink-100 rounded-full opacity-50 blur-xl"></div>

          <div className="flex justify-center mb-4 relative z-10">
            <div className="bg-yellow-100 p-4 rounded-full text-yellow-500 shadow-inner">
              <BookOpen size={48} />
            </div>
          </div>
          <h1 className="text-2xl font-extrabold mb-2 text-center text-orange-400">えほんのお便り✉</h1>
          <p className="text-[#8d7b68] mb-8 text-center text-sm font-bold">あなただけの絵本をみつけよう</p>
          
          <form onSubmit={handleLogin} className="flex flex-col gap-4 relative z-10">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="お名前"
              className="border-2 border-orange-100 p-3 rounded-2xl text-center bg-orange-50/50 text-lg placeholder:text-orange-200 focus:outline-none focus:border-orange-300 transition-colors"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-gradient-to-r from-orange-300 to-pink-300 text-white py-3 rounded-2xl font-bold shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:translate-y-0 text-lg tracking-wider"
            >
              {loading ? "準備中..." : "はじめる"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // メイン画面
  return (
    <div className={`${baseStyle} p-4 md:p-6`}>
      <header className="max-w-6xl mx-auto flex justify-between items-center mb-8 bg-white px-6 py-4 rounded-full shadow-sm border border-orange-100 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-200 via-pink-200 to-yellow-200"></div>
        <div className="flex items-center gap-3">
          <div className="bg-yellow-100 p-2 rounded-full text-yellow-500">
            <BookOpen size={24} />
          </div>
          <h1 className="text-xl font-extrabold text-orange-400 hidden sm:block">えほんのお便り✉</h1>
        </div>
        <div className="flex items-center gap-4 text-sm font-bold">
          <span className="bg-orange-50 px-3 py-1 rounded-full text-[#8d7b68]">
            こんにちは、<span className="text-orange-400 text-lg ml-1">{username}</span> さん
          </span>
          <button 
            onClick={() => setUserId(null)} 
            className="text-pink-400 hover:text-pink-500 hover:bg-pink-50 px-3 py-1 rounded-full transition-colors"
          >
            ログアウト
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="bg-white p-6 rounded-[40px] shadow-lg border-2 border-blue-50 h-[550px] flex flex-col relative overflow-hidden group">
          <div className="flex justify-between items-center mb-4 z-10">
            <h2 className="font-extrabold text-lg flex items-center gap-2 text-[#5d4037]">
              <div className="bg-blue-100 p-2 rounded-full text-blue-400">
                <MapIcon size={20}/>
              </div>
              えほんのちず
            </h2>
            {isInitialized && (
              <div className="flex gap-2">
                <button onClick={handleResetSearch} className="p-3 bg-blue-50 text-blue-400 rounded-full hover:bg-blue-100 transition-colors shadow-sm" title="さがしなおす">
                  <Search size={18} strokeWidth={3} />
                </button>
                <button onClick={() => userId && loadDashboardData(userId)} className="p-3 bg-green-50 text-green-400 rounded-full hover:bg-green-100 transition-colors shadow-sm" title="こうしん">
                  <RefreshCw size={18} strokeWidth={3} />
                </button>
              </div>
            )}
          </div>

          {!isInitialized ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-6 relative z-10">
              <div className="bg-blue-50 p-6 rounded-full">
                <Sparkles className="text-blue-300 w-16 h-16 animate-pulse" />
              </div>
              <p className="text-[#8d7b68] text-lg font-bold">どんな本がいいかな？</p>
              <div className="flex flex-col gap-3 w-full max-w-xs">
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="キーワード"
                  className="border-2 border-blue-100 p-4 rounded-3xl text-center bg-white text-lg placeholder:text-blue-200 focus:outline-none focus:border-blue-300 transition-all shadow-inner"
                />
                <button
                  onClick={handleInit}
                  disabled={loading}
                  className="bg-blue-300 text-white p-4 rounded-3xl font-bold hover:bg-blue-400 disabled:opacity-50 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all"
                >
                  {loading ? "えほんを選んでいます..." : "えほんを探す"}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 w-full h-full overflow-hidden relative bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:20px_20px] rounded-3xl">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 20, right: 30, bottom: 20, left: 30 }}>
                  <XAxis type="number" dataKey="x" domain={[-chartRange, chartRange]} hide />
                  <YAxis type="number" dataKey="y" domain={[-chartRange, chartRange]} hide />
                  <ZAxis type="number" range={[150, 450]} />
                  <ReferenceLine x={0} stroke="#e5e7eb" strokeWidth={3} strokeDasharray="5 5">
                    <Label value="おとな向け" position="insideTop" offset={10} fill="#bcaaa4" fontSize={14} fontWeight="800" />
                    <Label value="こども向け" position="insideBottom" offset={10} fill="#bcaaa4" fontSize={14} fontWeight="800" />
                  </ReferenceLine>
                  <ReferenceLine y={0} stroke="#e5e7eb" strokeWidth={3} strokeDasharray="5 5">
                      <Label value="ファンタジー" position="insideRight" offset={10} fill="#bcaaa4" fontSize={14} fontWeight="800" className="writing-vertical-rl" />
                      <Label value="リアル" position="insideLeft" offset={10} fill="#bcaaa4" fontSize={14} fontWeight="800" />
                  </ReferenceLine>

                  <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#fbbf24', strokeWidth: 2, strokeDasharray: '5 5' }} />
                  <Scatter name="Books" data={mapData}>
                    {mapData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.type === 'user' ? '#fca5a5' : '#93c5fd'} 
                        stroke="white"
                        strokeWidth={3}
                      />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
              
              <div className="absolute bottom-3 left-3 flex gap-3 text-xs font-bold bg-white/80 p-2 rounded-xl backdrop-blur-sm shadow-sm border border-gray-100">
                <div className="flex items-center gap-1.5 text-[#5d4037]">
                  <span className="w-3 h-3 rounded-full bg-red-300 border-2 border-white shadow-sm inline-block"></span> あなた
                </div>
                <div className="flex items-center gap-1.5 text-[#5d4037]">
                  <span className="w-3 h-3 rounded-full bg-blue-300 border-2 border-white shadow-sm inline-block"></span> えほん
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-4 h-[550px] overflow-y-auto pr-2 relative custom-scrollbar">
          <style>{`
            .custom-scrollbar::-webkit-scrollbar { width: 8px; }
            .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
            .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #e5e7eb; border-radius: 20px; border: 2px solid #fff; }
          `}</style>

          <h2 className="font-extrabold text-lg flex items-center gap-2 bg-white/90 backdrop-blur p-4 rounded-2xl shadow-sm border border-orange-100 sticky top-0 z-20 text-[#5d4037]">
            <div className="bg-yellow-100 p-2 rounded-full text-yellow-500">
              <Star size={20} fill="currentColor"/>
            </div>
            おすすめのえほん
          </h2>
          
          {!isInitialized ? (
             <div className="flex-1 flex flex-col items-center justify-center text-gray-300 gap-4 h-full bg-white rounded-[40px] border-4 border-dashed border-gray-100">
               <div className="bg-gray-50 p-4 rounded-full">
                 <ArrowLeft size={32} className="text-gray-300" />
               </div>
               <p className="text-center font-bold text-gray-400">ひだりがわで キーワードをいれて<br/>えほんを さがしてみてね！</p>
             </div>
          ) : (
            <>
              {recommendations.length === 0 && (
                <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 text-center text-gray-400 font-bold animate-pulse">
                  選んでいます...
                </div>
              )}

              {recommendations.map((book, idx) => (
                <div key={book.id} className="bg-white p-5 rounded-3xl shadow-sm border-2 border-transparent hover:border-orange-100 hover:shadow-md transition-all flex gap-5 group transform hover:-translate-y-1 duration-300">
                  <div className="flex-shrink-0 relative">
                    <span className="absolute -top-2 -left-2 bg-yellow-300 text-white w-8 h-8 flex items-center justify-center rounded-full shadow-sm font-black border-2 border-white z-10">
                      {idx + 1}
                    </span>
                    {book.cover ? (
                      <img src={book.cover} alt={book.title} className="w-24 h-auto rounded-xl shadow-md object-cover rotate-[-2deg] group-hover:rotate-0 transition-transform duration-300 bg-gray-100"/>
                    ) : (
                      <div className="w-24 h-32 bg-gray-100 rounded-xl flex items-center justify-center text-xs text-gray-400 font-bold border-2 border-dashed border-gray-300">No Image</div>
                    )}
                  </div>
                  
                  <div className="flex-1 flex flex-col justify-between py-1">
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-bold text-lg text-[#5d4037] leading-snug">{book.title}</h3>
                        <span className="text-xs bg-blue-50 text-blue-400 px-2 py-1 rounded-full font-bold whitespace-nowrap ml-2">
                           {Math.round(book.score * 100)}% マッチ
                        </span>
                      </div>
                      <p className="text-sm text-[#8d7b68] mb-3 line-clamp-2 leading-relaxed opacity-80">{book.desc}</p>
                    </div>
                    
                    <div className="flex items-center gap-1 justify-end bg-orange-50/50 p-2 rounded-xl self-end">
                      <span className="text-xs text-orange-300 font-bold mr-1">この本どうだった？</span>
                      {[1, 2, 3, 4, 5].map((star) => {
                        const userRating = ratedBooks[book.id] || 0;
                        return (
                          <button
                            key={star}
                            onClick={() => handleFeedback(book.id, star)}
                            className="hover:scale-125 transition-transform focus:outline-none"
                          >
                            <Star 
                              size={20} 
                              className={`transition-colors duration-300 ${star <= userRating ? "text-yellow-400 fill-yellow-400 drop-shadow-sm" : "text-gray-200"}`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}
        </section>

      </main>
    </div>
  );
};

export default App;