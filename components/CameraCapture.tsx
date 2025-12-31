
import React, { useRef, useState, useEffect, useCallback } from 'react';

interface CameraCaptureProps {
  onCapture: (base64: string) => void;
  isLoading: boolean;
  label?: string;
}

const CameraCapture: React.FC<CameraCaptureProps> = ({ onCapture, isLoading, label = "Analyze" }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isStreamActive, setIsStreamActive] = useState(false);
  const [mode, setMode] = useState<'camera' | 'upload'>('camera');

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setIsStreamActive(false);
    }
  }, []);

  const startCamera = useCallback(async () => {
    try {
      stopStream();
      const constraints: MediaStreamConstraints = {
        video: { 
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        }
      };

      const newStream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = newStream;

      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play();
          setIsStreamActive(true);
        };
      }
    } catch (err) {
      setMode('upload');
    }
  }, [stopStream]);

  useEffect(() => {
    if (mode === 'camera') startCamera();
    return () => stopStream();
  }, [mode, startCamera, stopStream]);

  const handleCapture = () => {
    if (videoRef.current && canvasRef.current) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        onCapture(canvas.toDataURL('image/jpeg', 0.85).split(',')[1]);
      }
    }
  };

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="flex justify-center mb-2">
        <div className="bg-white p-1 rounded-2xl border border-gray-100 flex gap-1 shadow-sm">
          <button onClick={() => setMode('camera')} className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${mode === 'camera' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-400'}`}>Camera</button>
          <button onClick={() => setMode('upload')} className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${mode === 'upload' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-400'}`}>Upload</button>
        </div>
      </div>

      <div className="relative h-[75vh] w-full bg-black rounded-[3.5rem] overflow-hidden shadow-2xl border-[6px] border-white group">
        {mode === 'camera' ? (
          <>
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            <div className="absolute inset-0 border-[20px] border-black/5 pointer-events-none rounded-[3rem]" />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-64 h-64 border-2 border-white/10 rounded-[3rem] animate-pulse" />
            </div>
            <div className="absolute bottom-12 left-0 right-0 flex justify-center items-center">
              <button 
                onClick={handleCapture}
                disabled={isLoading || !isStreamActive}
                className="w-28 h-28 rounded-full border-[10px] border-white/20 flex items-center justify-center bg-white/10 backdrop-blur-md active:scale-90 transition-all disabled:opacity-30"
              >
                <div className="w-16 h-16 rounded-full bg-white shadow-2xl" />
              </button>
            </div>
            <div className="absolute top-8 left-0 right-0 text-center">
              <span className="bg-black/60 backdrop-blur-lg text-white px-6 py-2.5 rounded-full text-[11px] font-black uppercase tracking-[0.2em] shadow-xl">
                {label}
              </span>
            </div>
          </>
        ) : (
          <div onClick={() => fileInputRef.current?.click()} className="w-full h-full bg-white flex flex-col items-center justify-center cursor-pointer">
            <div className="w-24 h-24 bg-blue-50 text-blue-600 rounded-[2.5rem] flex items-center justify-center mb-6 shadow-sm">
              <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
            </div>
            <p className="font-black text-gray-900 text-xl tracking-tight">Select Product Image</p>
            <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest mt-2">Tap to browse</p>
          </div>
        )}

        {isLoading && (
          <div className="absolute inset-0 bg-blue-600/95 backdrop-blur-3xl flex flex-col items-center justify-center text-white z-[60] animate-in fade-in duration-500">
            <div className="w-20 h-20 border-[6px] border-white/20 border-t-white rounded-full animate-spin mb-8" />
            <p className="text-3xl font-black tracking-tighter">AI Analysis...</p>
            <p className="text-[10px] font-black uppercase tracking-[0.5em] opacity-60 mt-3 animate-pulse">Vision Processing</p>
          </div>
        )}
      </div>

      <input type="file" ref={fileInputRef} onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onloadend = () => onCapture((reader.result as string).split(',')[1]);
          reader.readAsDataURL(file);
        }
      }} accept="image/*" className="hidden" />
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};

export default CameraCapture;
