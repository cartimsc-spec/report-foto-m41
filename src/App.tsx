import React, { useState, useEffect, useRef } from 'react';
import { Camera, Package, Send, LogIn, LogOut, CheckCircle2, AlertCircle, Loader2, ChevronRight, Image as ImageIcon, History, Info, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'create' | 'history'>('create');
  const [history, setHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  
  const [formData, setFormData] = useState({
    projectName: '',
    material: '',
    description: ''
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    checkAuthStatus();
    
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        setIsAuthenticated(true);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    if (isAuthenticated && activeTab === 'history') {
      fetchHistory();
    }
  }, [isAuthenticated, activeTab]);

  const fetchHistory = async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch('/api/history');
      const data = await res.json();
      if (data.reports) {
        setHistory(data.reports);
      }
    } catch (err) {
      console.error("Error fetching history:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const checkAuthStatus = async () => {
    try {
      const res = await fetch('/api/auth/status');
      const data = await res.json();
      setIsAuthenticated(data.isAuthenticated);
    } catch (err) {
      setIsAuthenticated(false);
    }
  };

  const handleLogin = async () => {
    try {
      const res = await fetch('/api/auth/url');
      const { url } = await res.json();
      window.open(url, 'google_oauth', 'width=600,height=700');
    } catch (err) {
      console.error("Login error:", err);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setIsAuthenticated(false);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhoto(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo) {
      setStatus({ type: 'error', message: 'Silakan ambil foto terlebih dahulu.' });
      return;
    }

    setLoading(true);
    setStatus(null);

    const data = new FormData();
    data.append('projectName', formData.projectName);
    data.append('material', formData.material);
    data.append('description', formData.description);
    data.append('photo', photo);

    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        body: data
      });

      if (res.ok) {
        setStatus({ type: 'success', message: 'Laporan berhasil dikirim ke Cloud!' });
        setFormData({ projectName: '', material: '', description: '' });
        setPhoto(null);
        setPhotoPreview(null);
        // Clear status after 5 seconds
        setTimeout(() => setStatus(null), 5000);
      } else {
        const err = await res.json();
        setStatus({ type: 'error', message: err.error || 'Gagal mengirim laporan.' });
      }
    } catch (err) {
      setStatus({ type: 'error', message: 'Terjadi kesalahan koneksi.' });
    } finally {
      setLoading(false);
    }
  };

  if (isAuthenticated === null) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <div className="w-12 h-12 border-4 border-orange-100 border-t-orange-600 rounded-full animate-spin" />
          <p className="text-sm font-medium text-neutral-400 tracking-wide uppercase">Memuat Sistem...</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] font-sans text-neutral-900 selection:bg-orange-100 selection:text-orange-900">
      {/* Top Navigation */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-neutral-200/60 sticky top-0 z-50">
        <div className="max-w-md mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center shadow-lg shadow-orange-600/20">
              <Package className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-[17px] tracking-tight">LogistikPro</span>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setShowTutorial(true)}
              className="w-10 h-10 rounded-full flex items-center justify-center text-neutral-400 hover:text-orange-600 hover:bg-orange-50 transition-all"
              title="Tutorial"
            >
              <Info className="w-5 h-5" />
            </button>
            {isAuthenticated && (
              <button 
                onClick={handleLogout}
                className="w-10 h-10 rounded-full flex items-center justify-center text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-all"
                title="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Tutorial Modal */}
      <AnimatePresence>
        {showTutorial && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowTutorial(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white rounded-[32px] w-full max-w-sm overflow-hidden shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="bg-orange-600 p-8 text-white">
                <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-4">
                  <Info className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-bold tracking-tight">Tutorial Penggunaan</h3>
                <p className="text-orange-100 text-sm mt-1">Langkah mudah menggunakan LogistikPro</p>
              </div>
              <div className="p-8 space-y-6">
                {[
                  { step: '01', title: 'Login Google', desc: 'Masuk menggunakan akun Google Anda untuk akses Cloud.' },
                  { step: '02', title: 'Isi Detail', desc: 'Masukkan nama project, jenis material, dan keterangan.' },
                  { step: '03', title: 'Ambil Foto', desc: 'Klik area foto untuk membuka kamera dan ambil bukti fisik.' },
                  { step: '04', title: 'Kirim Laporan', desc: 'Klik tombol kirim, data akan otomatis masuk ke Sheets & Photos.' }
                ].map((item, i) => (
                  <div key={i} className="flex gap-4">
                    <span className="text-orange-600 font-mono font-bold text-sm pt-1">{item.step}</span>
                    <div>
                      <h4 className="font-bold text-neutral-900">{item.title}</h4>
                      <p className="text-xs text-neutral-500 leading-relaxed mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                ))}
                <button 
                  onClick={() => setShowTutorial(false)}
                  className="w-full bg-neutral-900 text-white py-4 rounded-2xl font-bold mt-4 hover:bg-black transition-all"
                >
                  Saya Mengerti
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="max-w-md mx-auto px-6 py-8 pb-32">
        {!isAuthenticated ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center text-center pt-12"
          >
            <div className="relative mb-8">
              <div className="absolute -inset-4 bg-orange-100 rounded-full blur-2xl opacity-50 animate-pulse" />
              <div className="relative w-24 h-24 bg-white rounded-3xl shadow-xl flex items-center justify-center border border-neutral-100">
                <Package className="w-12 h-12 text-orange-600" />
              </div>
            </div>
            
            <h2 className="text-3xl font-extrabold tracking-tight mb-3">Sistem Laporan Pengiriman</h2>
            <p className="text-neutral-500 text-lg leading-relaxed mb-10 px-4">
              Kelola dokumentasi material gudang Anda dengan sinkronisasi otomatis ke Google Cloud.
            </p>

            <button 
              onClick={handleLogin}
              className="group w-full bg-neutral-900 text-white py-4.5 rounded-2xl font-semibold flex items-center justify-center gap-3 hover:bg-black transition-all shadow-xl shadow-neutral-900/10 active:scale-[0.98]"
            >
              <img src="https://www.google.com/favicon.ico" className="w-5 h-5 brightness-0 invert" alt="Google" />
              Masuk dengan Google
              <ChevronRight className="w-4 h-4 opacity-50 group-hover:translate-x-1 transition-transform" />
            </button>

            <div className="mt-12 grid grid-cols-3 gap-4 w-full">
              <div className="flex flex-col items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center border border-neutral-100">
                  <ImageIcon className="w-5 h-5 text-neutral-400" />
                </div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400">Photos</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center border border-neutral-100">
                  <FileText className="w-5 h-5 text-neutral-400" />
                </div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400">Sheets</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center border border-neutral-100">
                  <History className="w-5 h-5 text-neutral-400" />
                </div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400">Sync</span>
              </div>
            </div>
          </motion.div>
        ) : (
          <div className="space-y-8">
            {/* Tab Switcher */}
            <div className="bg-neutral-200/50 p-1.5 rounded-2xl flex items-center">
              <button 
                onClick={() => setActiveTab('create')}
                className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all ${activeTab === 'create' ? 'bg-white shadow-sm text-neutral-900' : 'text-neutral-500'}`}
              >
                Buat Laporan
              </button>
              <button 
                onClick={() => setActiveTab('history')}
                className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all ${activeTab === 'history' ? 'bg-white shadow-sm text-neutral-900' : 'text-neutral-500'}`}
              >
                Riwayat
              </button>
            </div>

            {activeTab === 'create' ? (
              <>
                <header>
                  <h2 className="text-2xl font-bold tracking-tight">Buat Laporan Baru</h2>
                  <p className="text-neutral-500 text-sm">Lengkapi detail pengiriman material di bawah ini.</p>
                </header>

                <form onSubmit={handleSubmit} className="space-y-7">
                  {/* Form Card */}
                  <div className="bg-white rounded-[32px] p-6 shadow-sm border border-neutral-200/60 space-y-6">
                    {/* Project Name */}
                    <div className="space-y-2.5">
                      <label className="text-[11px] font-bold uppercase tracking-[0.1em] text-neutral-400 ml-1">
                        Nama Project
                      </label>
                      <div className="relative group">
                        <input
                          required
                          type="text"
                          placeholder="Masukkan nama project..."
                          className="w-full bg-neutral-50 border border-neutral-200 p-4 rounded-2xl focus:outline-none focus:ring-4 focus:ring-orange-500/5 focus:border-orange-500 focus:bg-white transition-all placeholder:text-neutral-300"
                          value={formData.projectName}
                          onChange={e => setFormData({ ...formData, projectName: e.target.value })}
                        />
                      </div>
                    </div>

                    {/* Material */}
                    <div className="space-y-2.5">
                      <label className="text-[11px] font-bold uppercase tracking-[0.1em] text-neutral-400 ml-1">
                        Jenis Material
                      </label>
                      <input
                        required
                        type="text"
                        placeholder="Contoh: Semen, Besi, Kabel..."
                        className="w-full bg-neutral-50 border border-neutral-200 p-4 rounded-2xl focus:outline-none focus:ring-4 focus:ring-orange-500/5 focus:border-orange-500 focus:bg-white transition-all placeholder:text-neutral-300"
                        value={formData.material}
                        onChange={e => setFormData({ ...formData, material: e.target.value })}
                      />
                    </div>

                    {/* Description */}
                    <div className="space-y-2.5">
                      <label className="text-[11px] font-bold uppercase tracking-[0.1em] text-neutral-400 ml-1">
                        Keterangan Tambahan
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Catatan pengiriman (opsional)..."
                        className="w-full bg-neutral-50 border border-neutral-200 p-4 rounded-2xl focus:outline-none focus:ring-4 focus:ring-orange-500/5 focus:border-orange-500 focus:bg-white transition-all resize-none placeholder:text-neutral-300"
                        value={formData.description}
                        onChange={e => setFormData({ ...formData, description: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Photo Section */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <label className="text-[11px] font-bold uppercase tracking-[0.1em] text-neutral-400">
                        Bukti Foto
                      </label>
                      {photo && (
                        <button 
                          type="button"
                          onClick={() => { setPhoto(null); setPhotoPreview(null); }}
                          className="text-[10px] font-bold text-red-500 uppercase tracking-wider"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                    
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className={`relative aspect-[4/3] rounded-[32px] border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden group ${
                        photoPreview 
                          ? 'border-orange-500 shadow-xl shadow-orange-500/10' 
                          : 'border-neutral-200 hover:border-neutral-300 bg-white'
                      }`}
                    >
                      {photoPreview ? (
                        <>
                          <img src={photoPreview} className="w-full h-full object-cover" alt="Preview" />
                          <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 flex items-center justify-center transition-all">
                            <div className="w-14 h-14 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center border border-white/30">
                              <Camera className="w-6 h-6 text-white" />
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center gap-4">
                          <div className="w-20 h-20 bg-neutral-50 rounded-full flex items-center justify-center border border-neutral-100 group-hover:scale-110 transition-transform">
                            <Camera className="w-8 h-8 text-neutral-300" />
                          </div>
                          <div className="text-center">
                            <p className="text-sm font-bold text-neutral-600">Ambil Foto Material</p>
                            <p className="text-[11px] text-neutral-400 mt-1">Gunakan kamera smartphone Anda</p>
                          </div>
                        </div>
                      )}
                    </div>
                    <input
                      type="file"
                      ref={fileInputRef}
                      className="hidden"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoChange}
                    />
                  </div>

                  {/* Status Message */}
                  <AnimatePresence>
                    {status && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className={`p-5 rounded-2xl flex items-start gap-4 shadow-sm ${
                          status.type === 'success' 
                            ? 'bg-green-50 text-green-800 border border-green-100' 
                            : 'bg-red-50 text-red-800 border border-red-100'
                        }`}
                      >
                        <div className={`mt-0.5 p-1 rounded-full ${status.type === 'success' ? 'bg-green-200' : 'bg-red-200'}`}>
                          {status.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-bold leading-tight">{status.type === 'success' ? 'Berhasil!' : 'Terjadi Kesalahan'}</p>
                          <p className="text-xs opacity-80 mt-1">{status.message}</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Submit Button */}
                  <button
                    disabled={loading}
                    type="submit"
                    className="w-full bg-orange-600 text-white py-5 rounded-[24px] font-bold text-lg shadow-2xl shadow-orange-600/30 hover:bg-orange-700 active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-3"
                  >
                    {loading ? (
                      <div className="flex items-center gap-3">
                        <Loader2 className="w-6 h-6 animate-spin" />
                        <span>Mengirim...</span>
                      </div>
                    ) : (
                      <>
                        <Send className="w-5 h-5" />
                        Kirim Laporan
                      </>
                    )}
                  </button>
                </form>
              </>
            ) : (
              <div className="space-y-6">
                <header>
                  <h2 className="text-2xl font-bold tracking-tight">Riwayat Laporan</h2>
                  <p className="text-neutral-500 text-sm">Daftar pengiriman yang telah tercatat di Google Sheets.</p>
                </header>

                {historyLoading ? (
                  <div className="flex flex-col items-center py-20 gap-4">
                    <Loader2 className="w-8 h-8 text-orange-600 animate-spin" />
                    <p className="text-sm text-neutral-400 font-medium">Mengambil data...</p>
                  </div>
                ) : history.length === 0 ? (
                  <div className="bg-white rounded-[32px] p-12 border border-neutral-200/60 text-center space-y-4">
                    <div className="w-16 h-16 bg-neutral-50 rounded-full flex items-center justify-center mx-auto border border-neutral-100">
                      <FileText className="w-8 h-8 text-neutral-200" />
                    </div>
                    <p className="text-neutral-400 text-sm font-medium">Belum ada laporan yang tersedia.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {history.map((item, idx) => (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        key={idx} 
                        className="bg-white p-5 rounded-3xl border border-neutral-200/60 shadow-sm"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-orange-600 bg-orange-50 px-2 py-1 rounded-md">
                              {item.projectName}
                            </span>
                            <h4 className="text-lg font-bold mt-2">{item.material}</h4>
                          </div>
                          <span className="text-[10px] font-medium text-neutral-400">
                            {new Date(item.timestamp).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                          </span>
                        </div>
                        <p className="text-sm text-neutral-500 leading-relaxed line-clamp-2">
                          {item.description || 'Tidak ada keterangan.'}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Bottom Info */}
      <footer className="max-w-md mx-auto px-8 py-12 text-center">
        <div className="flex items-center justify-center gap-2 mb-4">
          <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
          <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400">Cloud Sync Active</span>
        </div>
        <p className="text-[11px] text-neutral-400 leading-relaxed max-w-[240px] mx-auto">
          Aplikasi ini mematuhi standar keamanan data logistik perusahaan.
        </p>
      </footer>
    </div>
  );
}
