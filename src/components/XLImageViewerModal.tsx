import React, { useState } from 'react';
import { 
  X, 
  ZoomIn, 
  ZoomOut, 
  RotateCw, 
  Download, 
  Maximize2, 
  Scale, 
  Lock, 
  ArrowLeft, 
  ArrowRight,
  Printer
} from 'lucide-react';
import { Language } from '../types';
import { sanitizeImageUrl } from '../utils/security';

export interface XLImagePayload {
  imageUrl: string;
  title: string;
  subtitle?: string;
  customerName?: string;
  vaultBox?: string;
  weightInfo?: string;
  altImageUrl?: string;
  altTitle?: string;
}

interface XLImageViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: XLImagePayload | null;
  lang: Language;
}

export const XLImageViewerModal: React.FC<XLImageViewerModalProps> = ({
  isOpen,
  onClose,
  payload,
  lang,
}) => {
  const [scale, setScale] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [activeImageKey, setActiveImageKey] = useState<'primary' | 'alt'>('primary');

  if (!isOpen || !payload) return null;

  const rawCurrentImage = activeImageKey === 'primary'
    ? payload.imageUrl
    : (payload.altImageUrl || payload.imageUrl);
  const safeImageUrl = sanitizeImageUrl(rawCurrentImage);

  const currentTitle = activeImageKey === 'primary' 
    ? payload.title 
    : (payload.altTitle || payload.title);

  const handleZoomIn = () => setScale(prev => Math.min(prev + 0.3, 3));
  const handleZoomOut = () => setScale(prev => Math.max(prev - 0.3, 0.5));
  const handleRotate = () => setRotation(prev => (prev + 90) % 360);
  const handleReset = () => {
    setScale(1);
    setRotation(0);
  };

  const handleDownload = () => {
    if (!safeImageUrl) return;
    const a = document.createElement('a');
    a.href = safeImageUrl;
    a.download = `ASJ_XL_Image_${Date.now()}.jpg`;
    a.rel = 'noopener noreferrer';
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md animate-in fade-in duration-200">
      {/* Top Floating Control Bar */}
      <div className="absolute top-0 inset-x-0 p-4 flex items-center justify-between z-20 bg-gradient-to-b from-black/80 to-transparent">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-950/80 border border-emerald-700/80 flex items-center justify-center text-emerald-400">
            <Maximize2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <span>{currentTitle}</span>
              {payload.vaultBox && (
                <span className="text-xs font-mono font-bold text-amber-400 bg-amber-950/70 border border-amber-800/80 px-2 py-0.5 rounded">
                  {payload.vaultBox}
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-400">
              {payload.customerName && <span>{payload.customerName} · </span>}
              {payload.weightInfo && <span className="text-emerald-400">{payload.weightInfo} · </span>}
              <span className="text-slate-500">{lang === 'bn' ? 'বড় আকারের ছবি প্রিভিউ (XL Image View)' : 'Extra Large (XL) Image Viewer'}</span>
            </p>
          </div>
        </div>

        {/* Action Controls & Close */}
        <div className="flex items-center gap-2">
          {/* Toggle between Gold & Voucher if alt exists */}
          {payload.altImageUrl && (
            <div className="hidden sm:flex items-center bg-[#151E28] border border-[#263749] p-1 rounded-lg mr-2">
              <button
                type="button"
                onClick={() => { setActiveImageKey('primary'); handleReset(); }}
                className={`text-xs px-2.5 py-1 rounded font-medium transition-colors ${
                  activeImageKey === 'primary' 
                    ? 'bg-emerald-600 text-white font-bold' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {payload.title}
              </button>
              <button
                type="button"
                onClick={() => { setActiveImageKey('alt'); handleReset(); }}
                className={`text-xs px-2.5 py-1 rounded font-medium transition-colors ${
                  activeImageKey === 'alt' 
                    ? 'bg-emerald-600 text-white font-bold' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {payload.altTitle || (lang === 'bn' ? 'ভাউচার ছবি' : 'Voucher Photo')}
              </button>
            </div>
          )}

          {/* Zoom In */}
          <button
            onClick={handleZoomIn}
            className="p-2 bg-[#17212C] hover:bg-[#223142] border border-[#27384A] text-slate-200 rounded-lg transition-colors cursor-pointer"
            title="Zoom In (+)"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          {/* Zoom Out */}
          <button
            onClick={handleZoomOut}
            className="p-2 bg-[#17212C] hover:bg-[#223142] border border-[#27384A] text-slate-200 rounded-lg transition-colors cursor-pointer"
            title="Zoom Out (-)"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          {/* Rotate */}
          <button
            onClick={handleRotate}
            className="p-2 bg-[#17212C] hover:bg-[#223142] border border-[#27384A] text-slate-200 rounded-lg transition-colors cursor-pointer"
            title="Rotate 90°"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          {/* Download */}
          <button
            onClick={handleDownload}
            className="p-2 bg-[#17212C] hover:bg-[#223142] border border-[#27384A] text-emerald-400 hover:text-white rounded-lg transition-colors cursor-pointer"
            title="Download XL Image"
          >
            <Download className="w-4 h-4" />
          </button>

          {/* Close */}
          <button
            onClick={onClose}
            className="p-2 bg-rose-950/60 hover:bg-rose-900 border border-rose-800 text-rose-300 rounded-lg transition-colors ml-2 cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main XL Image Display Area */}
      <div 
        className="w-full h-full flex items-center justify-center p-6 sm:p-12 overflow-hidden select-none cursor-grab active:cursor-grabbing"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div 
          className="relative transition-transform duration-200 ease-out max-w-full max-h-full flex items-center justify-center"
          style={{
            transform: `scale(${scale}) rotate(${rotation}deg)`,
          }}
        >
          {safeImageUrl ? (
            <img
              src={safeImageUrl}
              alt={currentTitle}
              className="max-h-[82vh] max-w-[88vw] object-contain rounded-xl shadow-2xl border border-[#253545] bg-[#0A0E13]"
              draggable={false}
            />
          ) : (
            <div className="px-6 py-10 rounded-xl border border-[#253545] bg-[#0A0E13] text-xs text-slate-400">
              {lang === 'bn' ? 'প্রদর্শনের জন্য বৈধ ছবি পাওয়া যায়নি।' : 'No valid image available to preview.'}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Floating Info Pill */}
      <div className="absolute bottom-4 inset-x-0 flex items-center justify-center z-20 pointer-events-none">
        <div className="pointer-events-auto bg-[#121922]/90 backdrop-blur-md border border-[#223244] px-4 py-2 rounded-full flex items-center gap-4 text-xs text-slate-300 shadow-xl">
          <span>
            {lang === 'bn' ? 'জুম স্তর:' : 'Zoom:'} <strong className="font-mono text-emerald-400">{Math.round(scale * 100)}%</strong>
          </span>
          <span>·</span>
          <span>
            {lang === 'bn' ? 'ঘূর্ণন:' : 'Rotation:'} <strong className="font-mono text-white">{rotation}°</strong>
          </span>
          <button
            onClick={handleReset}
            className="text-[11px] font-semibold text-emerald-400 hover:underline cursor-pointer ml-1"
          >
            {lang === 'bn' ? 'রিসেট ভিউ' : 'Reset View'}
          </button>
        </div>
      </div>
    </div>
  );
};
