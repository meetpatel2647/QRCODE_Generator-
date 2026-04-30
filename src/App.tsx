/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect, ChangeEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import bwipjs from 'bwip-js';
import { 
  QrCode, 
  Barcode, 
  Download, 
  History, 
  Settings2, 
  Type, 
  Palette, 
  Maximize2,
  Trash2,
  Copy,
  Check,
  Search,
  Activity,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Code Types
type CodeType = 'QR' | 'CODE128' | 'EAN13' | 'ISBN' | 'UPCA';
type ExportFormat = 'PNG' | 'SVG' | 'JPG';

interface SavedCode {
  id: string;
  type: CodeType;
  value: string;
  timestamp: number;
}

export default function App() {
  const [isBoarded, setIsBoarded] = useState(false);
  const [userName, setUserName] = useState('');
  const [userRole, setUserRole] = useState('');
  const [value, setValue] = useState('');
  const [codeType, setCodeType] = useState<CodeType>('QR');
  const [fgColor, setFgColor] = useState('#000000');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [includeText, setIncludeText] = useState(true);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('PNG');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [history, setHistory] = useState<SavedCode[]>([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [searchHistory, setSearchHistory] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const barcodeRef = useRef<HTMLCanvasElement>(null);
  const expandedBarcodeRef = useRef<HTMLCanvasElement>(null);

  // Validation Helper
  useEffect(() => {
    if (!value) {
      setValidationError(null);
      return;
    }

    if (codeType === 'EAN13' && !/^\d{12,13}$/.test(value)) {
      setValidationError('EAN-13 requires 12 or 13 digits');
    } else if (codeType === 'UPCA' && !/^\d{11,12}$/.test(value)) {
      setValidationError('UPC-A requires 11 or 12 digits');
    } else if (codeType === 'CODE39' && !/^[A-Z0-9\-\.\ \$\/\+\%]+$/.test(value.toUpperCase())) {
      setValidationError('CODE39 supports alphanumeric + few symbols');
    } else {
      setValidationError(null);
    }
  }, [value, codeType]);

  // Load history
  useEffect(() => {
    const saved = localStorage.getItem('qc_pro_history');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse history');
      }
    }
  }, []);

  // Save history to localStorage when it changes
  useEffect(() => {
    localStorage.setItem('qc_pro_history', JSON.stringify(history));
  }, [history]);

  // Save history helper
  const saveToHistory = (item: Omit<SavedCode, 'id' | 'timestamp'>) => {
    setHistory(prev => {
      // Avoid immediate duplicates in history
      if (prev.length > 0 && prev[0].value === item.value && prev[0].type === item.type) {
        return prev;
      }
      const newItem: SavedCode = {
        ...item,
        id: Math.random().toString(36).substring(2, 11),
        timestamp: Date.now()
      };
      return [newItem, ...prev].slice(0, 50); // Keep last 50
    });
  };

  const deleteHistoryItem = (id: string) => {
    const updated = history.filter(item => item.id !== id);
    setHistory(updated);
    localStorage.setItem('qc_pro_history', JSON.stringify(updated));
  };

  const clearHistory = () => {
    if (window.confirm('Wipe archival records? This operation is irreversible.')) {
      setHistory([]);
      localStorage.removeItem('qc_pro_history');
    }
  };

  const loadFromHistory = (item: SavedCode) => {
    setValue(item.value);
    setCodeType(item.type);
    setIsHistoryOpen(false);
  };

  const clearPayload = () => {
    setValue('');
    setError(null);
  };

  // Sync expanded barcode
  useEffect(() => {
    if (isExpanded && codeType !== 'QR' && expandedBarcodeRef.current && value && !validationError) {
       try {
        bwipjs.toCanvas(expandedBarcodeRef.current, {
          bcid: codeType.toLowerCase(),
          text: value,
          scale: 4,
          height: 15,
          includetext: includeText,
          textxalign: 'center',
          barcolor: fgColor.replace('#', ''),
        });
      } catch (err: any) {
        console.error('Expanded barcode generation failed:', err);
      }
    }
  }, [isExpanded, value, codeType, fgColor, includeText, validationError]);

  // Initialize onboarding from localStorage
  useEffect(() => {
    const onboarded = localStorage.getItem('qc_pro_onboarded');
    if (onboarded === 'true') {
      setIsBoarded(true);
      setUserName(localStorage.getItem('qc_pro_user_name') || '');
      setUserRole(localStorage.getItem('qc_pro_user_role') || '');
    }
  }, []);

  const completeOnboarding = () => {
    if (!userName.trim()) return;
    setIsBoarded(true);
    localStorage.setItem('qc_pro_onboarded', 'true');
    localStorage.setItem('qc_pro_user_name', userName);
    localStorage.setItem('qc_pro_user_role', userRole);
  };

  // Update barcode canvas
  useEffect(() => {
    setError(null);
    if (codeType !== 'QR' && barcodeRef.current && value && !validationError) {
      try {
        bwipjs.toCanvas(barcodeRef.current, {
          bcid: codeType.toLowerCase(),
          text: value,
          scale: 3,
          height: 10,
          includetext: includeText,
          textxalign: 'center',
          barcolor: fgColor.substring(1),
          backgroundcolor: bgColor.substring(1),
        });
      } catch (e) {
        console.error('Barcode generation error:', e);
      }
    } else if (barcodeRef.current) {
      const canvas = barcodeRef.current;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [value, codeType, fgColor, bgColor, includeText, validationError]);

  const copyToClipboard = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        // Fallback for non-secure contexts or older browsers
        const textArea = document.createElement("textarea");
        textArea.value = value;
        document.body.appendChild(textArea);
        textArea.select();
        try {
          document.execCommand('copy');
        } catch (err) {
          console.error('Fallback copy failed', err);
        }
        document.body.removeChild(textArea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy!', err);
    }
  };

  const downloadCode = async () => {
    setIsExporting(true);
    try {
      const fileName = `qc-artifact-${codeType.toLowerCase()}-${Date.now()}`;
      let blob: Blob | null = null;
      let extension = 'png';

      if (exportFormat === 'SVG' && codeType === 'QR') {
        const svg = document.getElementById('qr-svg');
        if (!svg) throw new Error('SVG not found');
        const svgData = new XMLSerializer().serializeToString(svg);
        blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
        extension = 'svg';
      } else {
        let canvas: HTMLCanvasElement | null = null;

        if (codeType === 'QR') {
          const svg = document.getElementById('qr-svg');
          if (!svg) throw new Error('SVG not found');
          const svgData = new XMLSerializer().serializeToString(svg);
          canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          const img = new Image();
          
          await new Promise((resolve, reject) => {
            img.onload = () => {
              canvas!.width = 2000;
              canvas!.height = 2000;
              if (exportFormat === 'JPG') {
                ctx!.fillStyle = bgColor;
                ctx!.fillRect(0, 0, 2000, 2000);
              }
              ctx?.drawImage(img, 0, 0, 2000, 2000);
              resolve(null);
            };
            img.onerror = reject;
            const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
            img.src = URL.createObjectURL(svgBlob);
          });
        } else {
          canvas = barcodeRef.current;
        }

        if (canvas) {
          const mime = exportFormat === 'JPG' ? 'image/jpeg' : 'image/png';
          extension = exportFormat.toLowerCase();
          
          blob = await new Promise<Blob | null>((resolve) => {
            canvas!.toBlob((b) => resolve(b), mime, 0.95);
          });
        }
      }

      if (blob) {
        const file = new File([blob], `${fileName}.${extension}`, { type: blob.type });

        // TRY WEB SHARE API (Mobile/Gallery Direct)
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: 'QuickCode Pro Export',
              text: 'Generated Matrix/Linear Identifier'
            });
            saveToHistory({ type: codeType, value: value });
            return;
          } catch (shareErr) {
            console.log('Share canceled or failed, falling back to download', shareErr);
          }
        }

        // FALLBACK DOWNLOAD
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${fileName}.${extension}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        saveToHistory({ type: codeType, value: value });
      }
    } catch (err) {
      console.error(err);
      setError('Export interface failure. Please verify device permissions.');
    } finally {
      setTimeout(() => setIsExporting(false), 800);
    }
  };

  if (!isBoarded) {
    return (
      <div className="min-h-screen bg-slate-50 font-sans text-slate-900 px-6 flex flex-col items-center justify-center overflow-hidden relative">
        <div className="absolute inset-0 opacity-[0.04] pointer-events-none select-none">
          <div className="absolute top-0 left-0 w-full h-full" style={{ backgroundImage: 'radial-gradient(#000 1.5px, transparent 0)', backgroundSize: '48px 48px' }} />
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="max-w-md w-full bg-white border border-slate-200 p-14 rounded-[56px] shadow-[0_40px_100px_-20px_rgba(15,23,42,0.1)] flex flex-col items-center text-center gap-12 z-10 relative overflow-hidden"
        >
          {/* Subtle accent line */}
          <div className="absolute top-0 left-0 w-full h-2 bg-slate-900" />
          
          <div className="flex flex-col items-center gap-6">
            <div className="w-16 h-16 bg-slate-900 rounded-3xl flex items-center justify-center shadow-2xl shadow-slate-900/20 rotate-3">
              <QrCode className="text-white w-8 h-8 -rotate-3" />
            </div>
            <div className="space-y-1">
               <h1 className="text-2xl font-black tracking-tight text-slate-900">QC PRO</h1>
               <p className="text-[10px] uppercase tracking-[0.4em] font-bold text-slate-400">Secure Workspace v4.0</p>
            </div>
          </div>
          
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-500 leading-relaxed px-4">
              Access the high-precision environment for matrix identifiers and regulated industrial linear codes.
            </p>
          </div>

          <div className="w-full space-y-8">
            <div className="space-y-5">
              <div className="space-y-2 text-left">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-4">Identity Specification</label>
                <input 
                  type="text" 
                  placeholder="e.g. Alexander Pierce"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-3xl px-8 py-5 text-sm font-bold focus:outline-none focus:border-slate-900 focus:bg-white transition-all placeholder:text-slate-200 outline-none"
                />
              </div>
              <div className="space-y-2 text-left">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-4">Security Role</label>
                <input 
                  type="text" 
                  placeholder="e.g. System Architect"
                  value={userRole}
                  onChange={(e) => setUserRole(e.target.value)}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-3xl px-8 py-5 text-sm font-bold focus:outline-none focus:border-slate-900 focus:bg-white transition-all placeholder:text-slate-200 outline-none"
                />
              </div>
            </div>

            <button 
              disabled={!userName.trim()}
              onClick={completeOnboarding}
              className="w-full bg-slate-900 hover:bg-slate-800 disabled:bg-slate-100 disabled:text-slate-300 disabled:cursor-not-allowed transition-all text-white font-black text-[11px] uppercase tracking-[0.3em] py-6 rounded-3xl active:scale-[0.98] shadow-2xl shadow-slate-900/20 group"
            >
              Initialize Workspace
            </button>
          </div>
        </motion.div>
        
        <p className="absolute bottom-10 text-[9px] font-bold text-slate-300 uppercase tracking-widest">Authorized Personnel Only • Proprietary Protocol 88-X</p>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-[100dvh] bg-slate-50 font-sans text-slate-900 px-4 md:px-8 lg:px-12 py-6 md:py-8 flex flex-col max-w-[1700px] mx-auto overflow-x-hidden overflow-y-auto relative no-scrollbar">
        {/* Professional Header */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6 pb-6 border-b border-slate-200/60">
          <div className="flex items-center gap-4 md:gap-5">
            <div className="w-10 h-10 md:w-12 md:h-12 bg-slate-900 rounded-xl md:rounded-2xl flex items-center justify-center shadow-2xl shadow-slate-900/20">
              <QrCode className="text-white w-5 h-5 md:w-6 md:h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg md:text-xl font-black tracking-tight text-slate-900">QC</h1>
                <div className="h-4 w-px bg-slate-200 mx-0.5 md:mx-1" />
                 <h1 className="text-base md:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">QuickCode <span className="text-slate-400 font-medium">Pro</span></h1>
              </div>
              <div className="flex items-center gap-2 md:gap-3 mt-0.5">
                <p className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] flex items-center gap-1.5">
                  <span className="w-1 h-1 md:w-1.5 md:h-1.5 bg-emerald-500 rounded-full animate-pulse" /> Cluster 04-A
                </p>
                <span className="text-[9px] md:text-[10px] text-slate-300 font-mono">v4.0.2-prod</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 md:gap-6 w-full md:w-auto">
            <nav className="hidden xl:flex items-center gap-8 mr-4">
              {['Dashboard', 'Analytics', 'Enterprise'].map(item => (
                <button key={item} className="text-[11px] font-bold uppercase tracking-widest text-slate-400 hover:text-slate-900 transition-colors">
                  {item}
                </button>
              ))}
            </nav>
            <div className="hidden sm:flex flex-col items-end pr-4 md:pr-6 md:border-r border-slate-200">
               <div className="flex items-center gap-2">
                 <span className="text-[8px] md:text-[9px] font-bold text-slate-300 uppercase tracking-widest">Active Operator</span>
                 <button 
                  onClick={() => {
                    setIsBoarded(false);
                    localStorage.removeItem('qc_pro_onboarded');
                  }}
                  className="text-[8px] font-bold text-red-300 hover:text-red-500 uppercase tracking-tighter transition-colors"
                 >
                  [Terminate]
                 </button>
               </div>
               <span className="text-xs font-bold text-slate-700">{userName}</span>
            </div>
            <div className="flex gap-2 md:gap-3 ml-auto md:ml-0">
               <button 
                onClick={() => setIsHistoryOpen(true)}
                className="h-10 px-4 flex items-center gap-2 bg-white border border-slate-200 hover:border-slate-300 rounded-xl md:rounded-2xl transition-all shadow-sm active:scale-95 group relative"
               >
                  <History size={16} className="text-slate-400 group-hover:text-slate-900 transition-colors" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 group-hover:text-slate-900">Archive</span>
                  {history.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-slate-900 text-white text-[8px] font-bold flex items-center justify-center rounded-full border-2 border-slate-50">
                      {history.length}
                    </span>
                  )}
               </button>
               <button className="h-10 px-4 md:h-11 md:px-5 bg-slate-900 text-white flex items-center justify-center hover:bg-slate-800 rounded-xl md:rounded-2xl transition-all shadow-lg active:scale-95 shadow-slate-900/10 text-[10px] md:text-[11px] font-bold uppercase tracking-wider">
                  Upgrade
               </button>
            </div>
          </div>
        </header>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex-grow grid grid-cols-1 xl:grid-cols-12 gap-8 md:gap-12"
        >
          {/* Controls Column */}
          <div className="xl:col-span-7 flex flex-col gap-8 md:gap-10">
            
            {/* Input Section */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-1.5 h-6 bg-slate-900 rounded-full" />
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500">Source definition</label>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                   <button 
                    onClick={clearPayload}
                    className="text-[9px] md:text-[10px] font-bold text-slate-400 px-2.5 py-1 bg-white border border-slate-200 rounded-full hover:bg-red-50 hover:text-red-500 transition-colors"
                   >
                    CLEAR_STACK
                   </button>
                   <span className="text-[9px] md:text-[10px] font-mono text-slate-400 px-2.5 py-1 bg-white border border-slate-200 rounded-full whitespace-nowrap">ASCII_UTF8</span>
                   <span className="text-[9px] md:text-[10px] font-mono text-slate-400 px-2.5 py-1 bg-white border border-slate-200 rounded-full whitespace-nowrap">LENGTH: {value.length}</span>
                </div>
              </div>
              <div className="relative group">
                <textarea
                  className={`w-full bg-white border-2 ${validationError ? 'border-red-400' : 'border-slate-200/80'} p-6 md:p-8 h-40 md:h-48 lg:h-64 text-sm font-mono tracking-tight focus:outline-none ${validationError ? 'focus:border-red-500' : 'focus:border-slate-900'} focus:ring-4 md:focus:ring-8 ${validationError ? 'ring-red-500/5' : 'ring-slate-900/5'} transition-all outline-none resize-none shadow-sm placeholder:text-slate-300 leading-relaxed rounded-2xl md:rounded-[32px]`}
                  placeholder="Enter content payload for identifier generation..."
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
                {validationError && (
                  <div className="absolute top-4 right-4 md:top-6 md:right-6 bg-red-500 text-white px-3 py-1.5 rounded-lg text-[9px] md:text-[10px] font-black uppercase tracking-widest shadow-lg flex items-center gap-2 animate-bounce">
                    <Activity size={12} /> {validationError}
                  </div>
                )}
                {value && !validationError && (
                  <button 
                    onClick={copyToClipboard}
                    className="absolute bottom-4 right-4 md:bottom-6 md:right-6 px-4 md:px-6 py-3 md:py-4 bg-slate-900 text-white hover:bg-slate-800 transition-all flex items-center gap-2 md:gap-3 active:scale-90 shadow-2xl rounded-xl md:rounded-2xl"
                  >
                    <span className="text-[9px] md:text-[10px] font-bold uppercase tracking-[0.2em]">{copied ? 'Captured' : 'Copy'}</span>
                    {copied ? <Check size={12} className="md:size-3.5" /> : <Copy size={12} className="md:size-3.5" />}
                  </button>
                )}
              </div>
            </div>

            {/* Params Grid */}
            <div className="space-y-8">
               <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
                  <div className="w-1.5 h-6 bg-slate-900 rounded-full" />
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500">Architectural Protocol</label>
               </div>
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
                {/* Type Select */}
                <div className="bg-white p-5 md:p-7 rounded-2xl md:rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl hover:border-slate-300 transition-all group">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 md:mb-3 pl-1">Matrix Standard</span>
                  <div className="relative">
                    <select 
                      className="w-full bg-transparent text-sm font-bold text-slate-800 focus:outline-none appearance-none cursor-pointer pr-10"
                      value={codeType}
                      onChange={(e) => setCodeType(e.target.value as CodeType)}
                    >
                      <option value="QR">QR Matrix (ISO/IEC 18004)</option>
                      <option value="CODE128">Linear 128 (Professional)</option>
                      <option value="EAN13">EAN-13 (Trading Unit)</option>
                      <option value="UPCA">UPC-A (Regional Sales)</option>
                      <option value="ISBN">ISBN (Publishing Std)</option>
                    </select>
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none text-slate-300 group-hover:text-slate-900 transition-colors">
                      <QrCode size={16} md:size={18} />
                    </div>
                  </div>
                </div>

                {/* Export Format */}
                <div className="bg-white p-5 md:p-7 rounded-2xl md:rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl hover:border-slate-300 transition-all group">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 md:mb-3 pl-1">Output Channel</span>
                  <div className="relative">
                    <select 
                      className="w-full bg-transparent text-sm font-bold text-slate-800 focus:outline-none appearance-none cursor-pointer pr-10"
                      value={exportFormat}
                      onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                    >
                      <option value="PNG">PNG Optimized (Lossless)</option>
                      <option value="SVG" disabled={codeType !== 'QR'}>SVG Linear (Scalable)</option>
                      <option value="JPG">JPG Compressed (Standard)</option>
                    </select>
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none text-slate-300 group-hover:text-slate-900 transition-colors">
                      <Download size={16} md:size={18} />
                    </div>
                  </div>
                </div>

                {/* Color Control */}
                <div className="bg-white p-5 md:p-7 rounded-2xl md:rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl hover:border-slate-300 transition-all group relative overflow-hidden flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5 md:mb-2 pl-1">Foreground</span>
                    <div className="flex items-center gap-3 md:gap-4">
                      <div className="w-5 h-5 md:w-6 md:h-6 rounded-lg shadow-sm border border-slate-200" style={{ backgroundColor: fgColor }} />
                      <span className="text-xs md:text-sm font-mono font-black text-slate-800">{fgColor.toUpperCase()}</span>
                    </div>
                  </div>
                  <input 
                    type="color" 
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                  />
                  <div className="text-slate-300 group-hover:text-slate-900 transition-colors">
                    <Palette size={18} />
                  </div>
                </div>

                {/* Bg Color Control */}
                <div className="bg-white p-5 md:p-7 rounded-2xl md:rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl hover:border-slate-300 transition-all group relative overflow-hidden flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5 md:mb-2 pl-1">Background</span>
                    <div className="flex items-center gap-3 md:gap-4">
                      <div className="w-5 h-5 md:w-6 md:h-6 rounded-lg shadow-sm border border-slate-200" style={{ backgroundColor: bgColor }} />
                      <span className="text-xs md:text-sm font-mono font-black text-slate-800">{bgColor.toUpperCase()}</span>
                    </div>
                  </div>
                  <input 
                    type="color" 
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                  />
                  <div className="text-slate-300 group-hover:text-slate-900 transition-colors">
                    <Palette size={18} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Preview Column */}
          <div className="xl:col-span-12 xl:col-span-5 flex flex-col gap-8 md:gap-10 pb-10 xl:pb-0">
            <div className="bg-slate-900 rounded-3xl md:rounded-[48px] p-6 md:p-10 flex flex-col items-center justify-center min-h-[480px] sm:min-h-[520px] shadow-[0_32px_64px_-16px_rgba(15,23,42,0.3)] relative overflow-hidden group">
               {/* Decorative Tech Grid Overlay */}
               <div className="absolute inset-0 opacity-[0.05] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#FFF 1px, transparent 0)', backgroundSize: '32px 32px' }} />
               <div className="absolute top-6 left-6 md:top-10 md:left-10 flex items-center gap-2 md:gap-3 z-10">
                  <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                  <span className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-[0.4em]">Live Output</span>
               </div>
               
               <div className="flex-grow flex items-center justify-center w-full mb-8 md:mb-12 z-10">
                {!value ? (
                  <div className="flex flex-col items-center gap-8 md:gap-12 text-center">
                    <div className="w-56 h-56 md:w-72 md:h-72 border-2 border-white/5 rounded-3xl md:rounded-[56px] flex items-center justify-center bg-white/[0.02] backdrop-blur-sm relative">
                       <div className="absolute inset-0 border border-white/10 rounded-3xl md:rounded-[56px] animate-pulse" />
                       <QrCode size={80} md:size={120} strokeWidth={0.5} className="text-white/10" />
                    </div>
                    <div className="space-y-2">
                       <p className="text-[10px] md:text-xs font-bold uppercase tracking-[0.4em] text-white/40">Inert State</p>
                       <p className="text-[9px] md:text-[11px] text-white/20 font-medium italic px-4">System awaiting volumetric data definitions</p>
                    </div>
                  </div>
                ) : (
                  <motion.div 
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="relative"
                  >
                    {error && (
                      <div className="absolute inset-[-40px] md:inset-[-60px] bg-slate-900/95 backdrop-blur-xl z-30 flex items-center justify-center p-8 md:p-12 text-center rounded-3xl md:rounded-[56px] border border-white/10">
                        <div className="space-y-5 md:space-y-6">
                          <div className="w-12 h-12 md:w-16 md:h-16 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center mx-auto mb-2 shadow-2xl shadow-red-500/20">
                            <Trash2 size={24} md:size={32} />
                          </div>
                          <div className="space-y-2">
                            <p className="text-red-500 font-bold text-[10px] md:text-xs uppercase tracking-[0.3em]">Protocol Fault</p>
                            <p className="text-xs md:text-sm text-slate-400 font-medium leading-relaxed max-w-[220px] md:max-w-[260px]">{error}</p>
                          </div>
                          <button onClick={() => setValue('')} className="bg-white text-slate-900 px-6 md:px-8 py-2 md:py-3 rounded-xl md:rounded-2xl text-[10px] md:text-xs font-bold uppercase tracking-widest hover:scale-105 transition-transform active:scale-95 shadow-xl">Clear Stack</button>
                        </div>
                      </div>
                    )}
                    
                    <div className="p-8 sm:p-10 md:p-14 bg-white rounded-3xl md:rounded-[40px] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.5)] relative overflow-hidden group/artifact transition-all duration-500">
                      {/* Scanner Animation */}
                      <motion.div 
                        initial={{ top: '-10%' }}
                        animate={{ top: '110%' }}
                        transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                        className="absolute left-0 right-0 h-[2px] bg-sky-400/30 blur-[2px] z-20 pointer-events-none group-hover/artifact:bg-sky-400/60"
                      />
                      <motion.div 
                        initial={{ top: '-10%' }}
                        animate={{ top: '110%' }}
                        transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                        className="absolute left-0 right-0 h-[1px] bg-sky-400/50 z-20 pointer-events-none group-hover/artifact:bg-sky-400"
                      />
                      {/* Corner markings */}
                      <div className="absolute top-4 left-4 md:top-6 md:left-6 w-3 h-3 md:w-4 md:h-4 border-t-2 border-l-2 border-slate-100 rounded-tl-sm md:rounded-tl-lg group-hover/artifact:border-slate-900 transition-colors duration-500" />
                      <div className="absolute top-4 right-4 md:top-6 md:right-6 w-3 h-3 md:w-4 md:h-4 border-t-2 border-r-2 border-slate-100 rounded-tr-sm md:rounded-tr-lg group-hover/artifact:border-slate-900 transition-colors duration-500" />
                      <div className="absolute bottom-4 left-4 md:bottom-6 md:left-6 w-3 h-3 md:w-4 md:h-4 border-b-2 border-l-2 border-slate-100 rounded-bl-sm md:rounded-bl-lg group-hover/artifact:border-slate-900 transition-colors duration-500" />
                      <div className="absolute bottom-4 right-4 md:bottom-6 md:right-6 w-3 h-3 md:w-4 md:h-4 border-b-2 border-r-2 border-slate-100 rounded-br-sm md:rounded-br-lg group-hover/artifact:border-slate-900 transition-colors duration-500" />

                      {codeType === 'QR' ? (
                        <div className="relative z-10 transition-transform duration-700 group-hover/artifact:scale-[1.05]">
                          <QRCodeSVG
                            id="qr-svg"
                            value={value}
                            size={undefined}
                            style={{ width: '100%', height: '100%', maxWidth: '240px', maxHeight: '240px' }}
                            level="H"
                            includeMargin={false}
                            fgColor={fgColor}
                            bgColor={bgColor}
                          />
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-6 md:gap-8 w-full">
                           <canvas ref={barcodeRef} className="max-w-full h-auto" />
                           {includeText && <span className="font-mono text-xs md:text-sm tracking-[0.4em] md:tracking-[0.5em] text-slate-400 font-bold text-center break-all">{value}</span>}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </div>

              <div className="w-full space-y-4 md:space-y-5 z-10">
                <button
                  disabled={!value || !!error || isExporting}
                  onClick={downloadCode}
                  className="w-full bg-white text-slate-900 hover:bg-slate-50 disabled:bg-white/5 disabled:text-white/10 disabled:cursor-not-allowed transition-all font-bold text-[11px] md:text-xs uppercase tracking-[0.25em] py-5 md:py-7 rounded-2xl md:rounded-[32px] flex items-center justify-center gap-3 md:gap-4 active:scale-[0.98] shadow-2xl shadow-black/20"
                >
                  {isExporting ? <div className="w-5 h-5 md:w-6 md:h-6 border-2 border-slate-900/30 border-t-slate-900 rounded-full animate-spin" /> : <Download size={18} md:size={20} />}
                  {isExporting ? 'Synthesizing...' : `Deploy Artifact (${exportFormat})`}
                </button>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
                  <button
                    disabled={!value}
                    onClick={copyToClipboard}
                    className="bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-20 transition-all text-white/60 font-bold text-[10px] md:text-[11px] uppercase tracking-widest py-4 md:py-5 rounded-xl md:rounded-2xl flex items-center justify-center gap-2 md:gap-3"
                  >
                    <Copy size={14} md:size={16} className="opacity-40" /> {copied ? 'In Memory' : 'Copy'}
                  </button>
                  <button
                    disabled={!value}
                    onClick={() => {
                      saveToHistory({ type: codeType, value });
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-20 transition-all text-white/60 font-bold text-[10px] md:text-[11px] uppercase tracking-widest py-4 md:py-5 rounded-xl md:rounded-2xl flex items-center justify-center gap-2 md:gap-3"
                  >
                    <History size={14} md:size={16} className="opacity-40" /> Archive
                  </button>
                  <button
                    disabled={!value}
                    onClick={() => setIsExpanded(true)}
                    className="bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-20 transition-all text-white/60 font-bold text-[10px] md:text-[11px] uppercase tracking-widest py-4 md:py-5 rounded-xl md:rounded-2xl flex items-center justify-center gap-2 md:gap-3 col-span-2 md:col-span-1"
                  >
                    <Maximize2 size={14} md:size={16} className="opacity-40" /> Inspect
                  </button>
                </div>
              </div>

              {/* Technical Branding Overlay */}
              <div className="absolute right-[-40px] bottom-[-40px] opacity-[0.03] select-none pointer-events-none group-hover:opacity-[0.06] transition-opacity duration-700">
                <QrCode size={400} strokeWidth={0.5} />
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      <AnimatePresence>
        {isHistoryOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsHistoryOpen(false)}
              className="absolute inset-0 bg-slate-900/20 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-white shadow-2xl border-l border-slate-200 flex flex-col"
            >
              <div className="p-8 border-b border-slate-100">
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-3">
                    <History className="text-slate-900" size={20} />
                    <h2 className="text-sm font-black uppercase tracking-[0.2em]">Deployment Archive</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    {history.length > 0 && (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          clearHistory();
                        }}
                        className="flex items-center gap-2 px-3 py-1.5 bg-red-50 text-red-500 hover:bg-red-100 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
                        title="Clear all records"
                      >
                        <Trash2 size={12} /> Wipe
                      </button>
                    )}
                    <button 
                      onClick={() => setIsHistoryOpen(false)}
                      className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-50 transition-colors"
                    >
                      <X size={20} className="text-slate-400" />
                    </button>
                  </div>
                </div>

                <div className="relative group">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-slate-900 transition-colors" size={16} />
                  <input 
                    type="text"
                    placeholder="Search payloads..."
                    value={searchHistory}
                    onChange={(e) => setSearchHistory(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-11 pr-4 py-4 text-xs font-bold focus:outline-none focus:border-slate-900 transition-all placeholder:text-slate-300"
                  />
                </div>
              </div>

              <div className="flex-grow overflow-y-auto no-scrollbar p-8">
                <div className="space-y-4">
                  {history.length === 0 ? (
                    <div className="py-20 flex flex-col items-center text-center opacity-20">
                      <History size={48} strokeWidth={1} className="mb-4" />
                      <p className="text-[10px] font-bold uppercase tracking-widest">No archival data found</p>
                    </div>
                  ) : history.filter(item => item.value.toLowerCase().includes(searchHistory.toLowerCase())).length === 0 ? (
                    <div className="py-20 flex flex-col items-center text-center opacity-20">
                      <Search size={48} strokeWidth={1} className="mb-4" />
                      <p className="text-[10px] font-bold uppercase tracking-widest">No matching records</p>
                    </div>
                  ) : (
                    history
                      .filter(item => item.value.toLowerCase().includes(searchHistory.toLowerCase()))
                      .map((item) => (
                        <motion.div 
                          layout
                          key={item.id}
                          className="group relative bg-slate-50 border border-slate-100 hover:border-slate-900 rounded-2xl p-5 cursor-pointer transition-all active:scale-[0.98]"
                          onClick={() => loadFromHistory(item)}
                        >
                          <div className="flex items-start justify-between gap-4 mb-3">
                            <div className="flex items-center gap-2">
                              <span className="px-2.5 py-1 bg-slate-900 text-white text-[8px] font-black uppercase tracking-widest rounded-md">
                                {item.type}
                              </span>
                              <span className="text-[9px] font-bold text-slate-300 uppercase tracking-widest">
                                {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigator.clipboard.writeText(item.value);
                                }}
                                className="p-1.5 hover:bg-slate-200 text-slate-400 hover:text-slate-900 rounded-lg transition-all"
                                title="Copy Value"
                              >
                                <Copy size={12} />
                              </button>
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteHistoryItem(item.id);
                                }}
                                className="p-1.5 hover:bg-red-50 text-red-400 hover:text-red-500 rounded-lg transition-all"
                                title="Remove Record"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                          <p className="text-xs font-mono font-bold text-slate-600 line-clamp-2 break-all pr-8">
                            {item.value}
                          </p>
                        </motion.div>
                      ))
                  )}
                </div>
              </div>

              {history.length > 0 && (
                <div className="p-8 border-t border-slate-100">
                  <button 
                    onClick={clearHistory}
                    className="w-full py-4 text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-red-500 transition-colors flex items-center justify-center gap-2"
                  >
                    <Trash2 size={14} /> Wipe Records
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}

        {isExpanded && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/95 backdrop-blur-2xl flex items-center justify-center p-6 sm:p-12"
          >
            <motion.button 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              onClick={() => setIsExpanded(false)}
              className="absolute top-8 right-8 w-14 h-14 bg-white/10 hover:bg-white/20 text-white rounded-full flex items-center justify-center transition-colors backdrop-blur-md"
            >
              <X size={24} />
            </motion.button>

            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white rounded-[64px] p-16 sm:p-24 shadow-[0_80px_160px_-40px_rgba(0,0,0,0.4)] relative max-w-4xl w-full flex flex-col items-center gap-12 overflow-hidden mx-auto group/inspect"
            >
              <div className="absolute top-12 left-12 flex items-center gap-3">
                 <div className="w-1.5 h-1.5 bg-slate-900 rounded-full animate-pulse" />
                 <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em]">Inspection View</span>
              </div>

              {/* Scanning Ray for Expanded Mode */}
              <motion.div 
                initial={{ top: '-5%' }}
                animate={{ top: '105%' }}
                transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                className="absolute left-0 right-0 h-[4px] bg-slate-400/10 blur-[4px] z-0 pointer-events-none group-hover/inspect:bg-sky-500/20"
              />

              <div className="flex-grow flex items-center justify-center w-full z-10 transition-transform duration-700 group-hover/inspect:scale-[1.02]">
                {codeType === 'QR' ? (
                  <div className="p-12 md:p-16 bg-white rounded-[48px] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.1)] border border-slate-100 relative">
                     {/* Corner markings for Expanded */}
                    <div className="absolute top-8 left-8 w-6 h-6 border-t-2 border-l-2 border-slate-200 rounded-tl-xl" />
                    <div className="absolute top-8 right-8 w-6 h-6 border-t-2 border-r-2 border-slate-200 rounded-tr-xl" />
                    <div className="absolute bottom-8 left-8 w-6 h-6 border-b-2 border-l-2 border-slate-200 rounded-bl-xl" />
                    <div className="absolute bottom-8 right-8 w-6 h-6 border-b-2 border-r-2 border-slate-200 rounded-br-xl" />
                    
                    <QRCodeSVG
                      value={value}
                      size={undefined}
                      style={{ width: '100%', height: '100%', maxWidth: '400px', maxHeight: '400px' }}
                      level="H"
                      includeMargin={false}
                      fgColor={fgColor}
                      bgColor={bgColor}
                    />
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-8 bg-white p-12 md:p-16 rounded-[48px] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.1)] border border-slate-100 relative">
                     {/* Corner markings for Expanded Barcode */}
                    <div className="absolute top-8 left-8 w-6 h-6 border-t-2 border-l-2 border-slate-200 rounded-tl-xl" />
                    <div className="absolute top-8 right-8 w-6 h-6 border-t-2 border-r-2 border-slate-200 rounded-tr-xl" />
                    <div className="absolute bottom-8 left-8 w-6 h-6 border-b-2 border-l-2 border-slate-200 rounded-bl-xl" />
                    <div className="absolute bottom-8 right-8 w-6 h-6 border-b-2 border-r-2 border-slate-200 rounded-br-xl" />
                    
                    <canvas ref={expandedBarcodeRef} className="max-w-[100%] scale-150" />
                  </div>
                )}
              </div>

              <div className="text-center space-y-4 z-10">
                 <p className="text-2xl font-mono font-bold tracking-tight text-slate-800 break-all max-w-3xl">{value}</p>
                 <div className="flex items-center justify-center gap-6">
                    <span className="px-4 py-1.5 bg-slate-50 border border-slate-100 rounded-full text-[10px] font-bold text-slate-500 uppercase tracking-widest">{codeType} Protocol</span>
                    <span className="px-4 py-1.5 bg-slate-50 border border-slate-100 rounded-full text-[10px] font-bold text-slate-500 uppercase tracking-widest">{exportFormat} Export</span>
                 </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 z-10 w-full justify-center">
                <button
                  onClick={downloadCode}
                  className="w-full sm:w-auto bg-slate-900 text-white px-10 py-5 rounded-2xl font-bold uppercase tracking-widest text-[11px] flex items-center justify-center gap-3 hover:scale-105 transition-transform active:scale-95 shadow-2xl shadow-slate-900/30"
                >
                  <Download size={18} /> Download Artifact
                </button>
                <button
                  onClick={() => setIsExpanded(false)}
                  className="w-full sm:w-auto bg-slate-50 text-slate-400 hover:text-slate-900 px-10 py-5 rounded-2xl font-bold uppercase tracking-widest text-[11px] flex items-center justify-center gap-3 hover:bg-slate-100 transition-all active:scale-95 border border-slate-100"
                >
                  <X size={18} /> Exit Inspection
                </button>
              </div>

              {/* Background technical accent */}
              <div className="absolute inset-0 opacity-[0.02] pointer-events-none select-none" style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 0)', backgroundSize: '32px 32px' }} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        body {
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }
        select {
          background-image: none;
        }
        .no-scrollbar {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </>
  );
}
