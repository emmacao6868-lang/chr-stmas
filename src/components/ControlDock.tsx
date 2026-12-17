import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileCode2,
  Image as ImageIcon,
  ImagePlus,
  Link2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TreePosition, WeatherMode } from '../types/scene';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  paused: boolean;
  onTogglePause: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onReplay: () => void;
  weatherMode: WeatherMode;
  onChangeWeather: (mode: WeatherMode) => void;
  treePosition: TreePosition;
  onChangeTreePosition: (pos: TreePosition) => void;
  signText: string;
  onChangeSignText: (text: string) => void;
  hasCustomPhoto: boolean;
  onSelectPhoto: (file: File) => void;
  onClearPhoto: () => void;
  hasCustomAudio: boolean;
  onSelectAudio: (file: File) => void;
  onClearAudio: () => void;
  onExportImage: () => void;
  onExportHtml: () => void;
  onCopyShareLink: () => void;
  copiedLink: boolean;
}

const WEATHER_OPTIONS: Array<{ id: WeatherMode; label: string }> = [
  { id: 'auto', label: 'Tự động' },
  { id: 'snow', label: 'Tuyết' },
  { id: 'rain', label: 'Mưa' },
  { id: 'sun', label: 'Nắng' },
  { id: 'rainbow', label: 'Cầu vồng' },
];

const POSITION_OPTIONS: Array<{ id: TreePosition; label: string }> = [
  { id: 'left', label: 'Trái' },
  { id: 'center', label: 'Giữa' },
  { id: 'right', label: 'Phải' },
];

export function ControlDock({
  collapsed,
  onToggleCollapse,
  paused,
  onTogglePause,
  muted,
  onToggleMute,
  onReplay,
  weatherMode,
  onChangeWeather,
  treePosition,
  onChangeTreePosition,
  signText,
  onChangeSignText,
  hasCustomPhoto,
  onSelectPhoto,
  onClearPhoto,
  hasCustomAudio,
  onSelectAudio,
  onClearAudio,
  onExportImage,
  onExportHtml,
  onCopyShareLink,
  copiedLink,
}: ControlDockProps) {
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const exportWrapRef = useRef<HTMLDivElement | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    if (!exportOpen) return;
    const onDocPointer = (e: PointerEvent) => {
      if (exportWrapRef.current && !exportWrapRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDocPointer);
    return () => window.removeEventListener('pointerdown', onDocPointer);
  }, [exportOpen]);

  return (
    <div
      className="pointer-events-none fixed bottom-4 left-1/2 z-20 flex w-[min(980px,95vw)] -translate-x-1/2 flex-col items-center"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-md border border-white/15 bg-zinc-950/88 px-3 py-1 text-xs font-medium text-white/90 transition-colors hover:bg-zinc-900"
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        <span>{collapsed ? 'Hiện bảng điều khiển' : 'Ẩn bảng điều khiển'}</span>
      </button>

      {!collapsed && (
        <div className="pointer-events-auto w-full rounded-xl border border-white/15 bg-zinc-950/90 p-2.5 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Playback & music actions */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onReplay}
                className="flex items-center gap-1.5 rounded-md border border-white/15 bg-white/8 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/15"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Chạy lại</span>
              </button>

              <button
                type="button"
                onClick={onTogglePause}
                className="flex items-center gap-1.5 rounded-md border border-white/15 bg-white/8 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/15"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                <span>{paused ? 'Tiếp tục' : 'Tạm dừng'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                title={
                  hasCustomAudio
                    ? 'Đang phát file nhạc của bạn'
                    : 'All I Want for Christmas Is You'
                }
                className="flex items-center gap-1.5 rounded-md border border-white/15 bg-white/8 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/15"
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5 text-rose-300" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
                )}
                <span>{muted ? 'Bật nhạc' : 'Tắt nhạc'}</span>
              </button>

              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onSelectAudio(file);
                  e.currentTarget.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                title="Chọn file nhạc MP3/M4A từ máy"
                className="flex items-center gap-1 rounded-md border border-white/15 bg-white/8 px-2 py-1.5 text-xs font-medium text-white/85 transition-colors hover:bg-white/15"
              >
                <Music className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{hasCustomAudio ? 'Đổi MP3' : 'MP3 riêng'}</span>
              </button>

              {hasCustomAudio && (
                <button
                  type="button"
                  onClick={onClearAudio}
                  title="Quay lại nhạc mặc định"
                  aria-label="Quay lại nhạc mặc định"
                  className="flex items-center justify-center rounded-md border border-white/15 bg-white/8 p-1.5 text-white/80 transition-colors hover:bg-rose-500/25 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Tree horizontal position switcher */}
            <div className="flex items-center gap-1 rounded-md border border-white/10 bg-black/40 p-1">
              <span className="px-1.5 text-[11px] font-medium text-white/55">Cây:</span>
              {POSITION_OPTIONS.map((opt) => {
                const active = treePosition === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeTreePosition(opt.id)}
                    className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border border-emerald-300/40 bg-emerald-400/25 text-emerald-200'
                        : 'border border-transparent text-white/75 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Weather mode switcher */}
            <div className="flex flex-wrap items-center gap-1 rounded-md border border-white/10 bg-black/40 p-1">
              {WEATHER_OPTIONS.map((opt) => {
                const active = weatherMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeWeather(opt.id)}
                    className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border border-amber-300/40 bg-amber-400/25 text-amber-200'
                        : 'border border-transparent text-white/75 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Custom 3D sign text + portrait background photo + export */}
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={signText}
                maxLength={28}
                onChange={(e) => onChangeSignText(e.target.value)}
                placeholder="Chữ trên cây thông..."
                aria-label="Chữ hiển thị trên cây thông"
                className="w-32 rounded-md border border-white/15 bg-black/45 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-pink-300/60 focus:outline-none sm:w-36"
              />

              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onSelectPhoto(file);
                  e.currentTarget.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-md border border-white/15 bg-white/8 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/15"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{hasCustomPhoto ? 'Đổi ảnh' : 'Ảnh nền'}</span>
              </button>

              {hasCustomPhoto && (
                <button
                  type="button"
                  onClick={onClearPhoto}
                  title="Xóa ảnh nền"
                  aria-label="Xóa ảnh nền"
                  className="flex items-center justify-center rounded-md border border-white/15 bg-white/8 p-1.5 text-white/80 transition-colors hover:bg-rose-500/25 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}

              {/* Export final preview state */}
              <div ref={exportWrapRef} className="relative">
                <button
                  type="button"
                  onClick={() => setExportOpen((o) => !o)}
                  className="flex items-center gap-1.5 rounded-md border border-pink-300/35 bg-pink-500/20 px-2.5 py-1.5 text-xs font-semibold text-pink-100 transition-colors hover:bg-pink-500/30"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Xuất</span>
                </button>

                {exportOpen && (
                  <div className="absolute right-0 bottom-full z-30 mb-2 w-56 rounded-lg border border-white/15 bg-zinc-950/95 p-1.5 shadow-2xl">
                    <button
                      type="button"
                      onClick={() => {
                        setExportOpen(false);
                        onExportImage();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-white transition-colors hover:bg-white/10"
                    >
                      <ImageIcon className="h-3.5 w-3.5 text-amber-300" />
                      <span>Tải ảnh đang xem (PNG)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setExportOpen(false);
                        onExportHtml();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-white transition-colors hover:bg-white/10"
                    >
                      <FileCode2 className="h-3.5 w-3.5 text-emerald-300" />
                      <span>Xuất file HTML hoàn chỉnh</span>
                    </button>

                    <button
                      type="button"
                      onClick={onCopyShareLink}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-white transition-colors hover:bg-white/10"
                    >
                      {copiedLink ? (
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5 text-sky-300" />
                      )}
                      <span>{copiedLink ? 'Đã sao chép link!' : 'Sao chép link cài đặt'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
