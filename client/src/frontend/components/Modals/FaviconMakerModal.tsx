import React, { useEffect, useMemo, useRef, useState } from "react";
import Modal from "../ui/Modal";
import {
  ProjectFavicon,
  generatePixelFaviconSvg,
} from "../ui/PixelFavicon/ProjectFavicon";
import {
  Eraser,
  FlipHorizontal,
  Link2,
  PaintBucket,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";

interface FaviconMakerModalProps {
  isOpen: boolean;
  projectId: string;
  projectName: string;
  currentFavicon?: string | null;
  onClose: () => void;
  onSave: (favicon: string) => Promise<void> | void;
}

const GRID_SIZE = 12;

const RETRO_SWATCHES = [
  "#00f5d4",
  "#29adff",
  "#38b000",
  "#ffec27",
  "#ffa300",
  "#ff004d",
  "#ff77a8",
  "#a78bfa",
  "#ffffff",
  "#c2c3c7",
  "#5f574f",
  "#1d2b53",
  "#7e2553",
  "#008751",
  "#ab5236",
  "#111114",
];

type DrawTool = "pencil" | "eraser" | "fill";

function createEmptyGrid(): string[] {
  return Array.from({ length: GRID_SIZE * GRID_SIZE }, () => "");
}

function makeStampGrid(
  kind: "star" | "bolt" | "crown" | "heart" | "bot" | "code",
  fg: string,
  accent: string
): string[] {
  const patterns: Record<typeof kind, string[]> = {
    star: [
      "............",
      ".....XX.....",
      ".....XX.....",
      "....XXXX....",
      ".XXXXXXXXXX.",
      "..XXXXXXXX..",
      "...XXXXXX...",
      "...XX..XX...",
      "..XX....XX..",
      ".XX......XX.",
      "............",
      "............",
    ],
    bolt: [
      "............",
      "......XXXX..",
      ".....XXXX...",
      "....XXXX....",
      "...XXXXXX...",
      "..XXXXXXXX..",
      ".....XXXX...",
      "....XXXX....",
      "...XXX......",
      "..XX........",
      "............",
      "............",
    ],
    crown: [
      "............",
      ".X...XX...X.",
      ".XX..XX..XX.",
      ".XXXXXXXXXX.",
      ".XAXXAAXXAX.",
      ".XXXXXXXXXX.",
      ".XXXXXXXXXX.",
      "..XXXXXXXX..",
      "..AAAAAAAA..",
      "............",
      "............",
      "............",
    ],
    heart: [
      "............",
      "..XXX..XXX..",
      ".XXXXXXXXXX.",
      ".XXAXXXXXXX.",
      ".XXXXXXXXXX.",
      "..XXXXXXXX..",
      "...XXXXXX...",
      "....XXXX....",
      ".....XX.....",
      "............",
      "............",
      "............",
    ],
    bot: [
      ".....AA.....",
      ".....XX.....",
      "..XXXXXXXX..",
      ".XXXXXXXXXX.",
      ".XXAAXXAAXX.",
      ".XXXXXXXXXX.",
      ".XXAAAAAAXX.",
      "..XXXXXXXX..",
      "...XX..XX...",
      "..XXX..XXX..",
      "............",
      "............",
    ],
    code: [
      "............",
      "...XX..XX...",
      "..XX....XX..",
      ".XX..AA..XX.",
      "XX...AA...XX",
      "XX..AA....XX",
      ".XX.AA...XX.",
      "..XX....XX..",
      "...XX..XX...",
      "............",
      "............",
      "............",
    ],
  };

  const rows = patterns[kind];
  const grid = createEmptyGrid();
  for (let y = 0; y < GRID_SIZE; y++) {
    const row = rows[y] || "";
    for (let x = 0; x < GRID_SIZE; x++) {
      const ch = row[x];
      if (ch === "X") grid[y * GRID_SIZE + x] = fg;
      else if (ch === "A") grid[y * GRID_SIZE + x] = accent;
    }
  }
  return grid;
}

function renderGridToDataUrl(grid: string[], bgColor: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.imageSmoothingEnabled = false;

  if (bgColor && bgColor !== "transparent") {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 64, 64);
  } else {
    ctx.clearRect(0, 0, 64, 64);
  }

  const cellPx = 4; // 12 * 4 = 48 inside 64 with 8px padding
  const offset = 8;
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const color = grid[y * GRID_SIZE + x];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(offset + x * cellPx, offset + y * cellPx, cellPx, cellPx);
    }
  }
  return canvas.toDataURL("image/png");
}

export const FaviconMakerModal: React.FC<FaviconMakerModalProps> = ({
  isOpen,
  projectId,
  projectName,
  currentFavicon,
  onClose,
  onSave,
}) => {
  const [tab, setTab] = useState<"draw" | "upload">("draw");
  const [grid, setGrid] = useState<string[]>(() =>
    makeStampGrid("bot", "#00f5d4", "#ffffff")
  );
  const [bgColor, setBgColor] = useState<string>("#0d2b45");
  const [brushColor, setBrushColor] = useState<string>("#00f5d4");
  const [tool, setTool] = useState<DrawTool>("pencil");
  const [mirrorX, setMirrorX] = useState<boolean>(false);
  const [isPainting, setIsPainting] = useState<boolean>(false);

  const [uploadValue, setUploadValue] = useState<string>(currentFavicon || "");
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setUploadValue(currentFavicon || "");
      setTab(currentFavicon ? "upload" : "draw");
    }
  }, [isOpen, currentFavicon, projectId]);

  useEffect(() => {
    if (!isPainting) return;
    const stop = () => setIsPainting(false);
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, [isPainting]);

  const drawnPreviewUrl = useMemo(
    () => renderGridToDataUrl(grid, bgColor),
    [grid, bgColor]
  );

  const autoSvgPreview = useMemo(
    () => generatePixelFaviconSvg(projectName),
    [projectName]
  );

  const activePreviewSrc =
    tab === "draw"
      ? drawnPreviewUrl
      : uploadValue.trim() || autoSvgPreview;

  const paintCell = (x: number, y: number, forceTool?: DrawTool) => {
    const activeTool = forceTool || tool;
    setGrid((prev) => {
      const next = [...prev];
      const idx = y * GRID_SIZE + x;
      if (activeTool === "fill") {
        const targetColor = prev[idx] ?? "";
        const replacement = brushColor;
        if (targetColor === replacement) return prev;
        const queue: Array<[number, number]> = [[x, y]];
        const seen = new Set<number>();
        while (queue.length > 0) {
          const [cx, cy] = queue.shift()!;
          const cIdx = cy * GRID_SIZE + cx;
          if (seen.has(cIdx)) continue;
          seen.add(cIdx);
          if ((next[cIdx] ?? "") !== targetColor) continue;
          next[cIdx] = replacement;
          if (cx > 0) queue.push([cx - 1, cy]);
          if (cx < GRID_SIZE - 1) queue.push([cx + 1, cy]);
          if (cy > 0) queue.push([cx, cy - 1]);
          if (cy < GRID_SIZE - 1) queue.push([cx, cy + 1]);
        }
        return next;
      }

      const val = activeTool === "eraser" ? "" : brushColor;
      next[idx] = val;
      if (mirrorX) {
        const mx = GRID_SIZE - 1 - x;
        next[y * GRID_SIZE + mx] = val;
      }
      return next;
    });
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.type === "image/svg+xml") {
        const text = await file.text();
        setUploadValue(`data:image/svg+xml;utf8,${encodeURIComponent(text)}`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const raw = typeof reader.result === "string" ? reader.result : "";
        if (!raw) return;
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = 64;
          canvas.height = 64;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(img, 0, 0, 64, 64);
            setUploadValue(canvas.toDataURL("image/png"));
          } else {
            setUploadValue(raw);
          }
        };
        img.onerror = () => setUploadValue(raw);
        img.src = raw;
      };
      reader.readAsDataURL(file);
    } finally {
      e.target.value = "";
    }
  };

  const handleApplyDrawn = async () => {
    setSaving(true);
    try {
      await onSave(drawnPreviewUrl);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleApplyUpload = async () => {
    setSaving(true);
    try {
      await onSave(uploadValue.trim());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleResetAuto = async () => {
    setSaving(true);
    try {
      await onSave("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`8-Bit Favicon Studio · ${projectName}`}
      size="lg"
    >
      <div className="space-y-4">
        {/* Top Mode Tabs + Live Multi-Size Preview */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-black/15 dark:border-white/15">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab("draw")}
              className={`pixel-interactive px-3 py-1.5 rounded-lg text-xs font-pixel font-bold flex items-center gap-1.5 border-2 cursor-pointer ${
                tab === "draw"
                  ? "bg-[#111114] text-white border-[#111114] dark:bg-white dark:text-[#08080a] dark:border-white"
                  : "border-[#18181b]/30 dark:border-white/15"
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Draw 8-Bit Icon</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("upload")}
              className={`pixel-interactive px-3 py-1.5 rounded-lg text-xs font-pixel font-bold flex items-center gap-1.5 border-2 cursor-pointer ${
                tab === "upload"
                  ? "bg-[#111114] text-white border-[#111114] dark:bg-white dark:text-[#08080a] dark:border-white"
                  : "border-[#18181b]/30 dark:border-white/15"
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Put / Upload Favicon</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-black/20 dark:border-white/15 bg-black/5 dark:bg-white/5">
              <img
                src={activePreviewSrc}
                alt="16px tab icon"
                className="w-4 h-4 pixel-art rounded-sm"
              />
              <span className="text-[10px] font-mono text-neutral-600 dark:text-neutral-400">
                16px
              </span>
              <img
                src={activePreviewSrc}
                alt="32px header icon"
                className="w-7 h-7 pixel-art rounded border border-[#18181b] dark:border-white/25"
              />
            </div>
          </div>
        </div>

        {tab === "draw" ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* Pixel Canvas Grid */}
            <div className="md:col-span-6 flex flex-col items-center gap-3">
              <div
                style={{
                  backgroundColor:
                    bgColor === "transparent" ? undefined : bgColor,
                  gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
                }}
                className="grid gap-[1px] p-2 rounded-xl border-2 border-[#18181b] dark:border-white/25 shadow-[4px_4px_0px_#18181b] dark:shadow-[4px_4px_0px_#000] select-none touch-none bg-neutral-900/15"
              >
                {grid.map((cellColor, idx) => {
                  const x = idx % GRID_SIZE;
                  const y = Math.floor(idx / GRID_SIZE);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        setIsPainting(true);
                        paintCell(x, y);
                      }}
                      onPointerEnter={() => {
                        if (isPainting && tool !== "fill") paintCell(x, y);
                      }}
                      style={{ backgroundColor: cellColor || "transparent" }}
                      className="w-5 h-5 sm:w-6 sm:h-6 border border-black/10 dark:border-white/10 hover:outline hover:outline-1 hover:outline-cyan-400 cursor-crosshair"
                      aria-label={`Pixel ${x},${y}`}
                    />
                  );
                })}
              </div>

              {/* Tool Controls */}
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {(
                  [
                    { id: "pencil", label: "Draw", icon: Pencil },
                    { id: "fill", label: "Fill", icon: PaintBucket },
                    { id: "eraser", label: "Erase", icon: Eraser },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTool(item.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer ${
                        tool === item.id
                          ? "bg-[#111114] text-white border-[#111114] dark:bg-white dark:text-[#08080a]"
                          : "border-black/20 dark:border-white/15"
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setMirrorX((p) => !p)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer ${
                    mirrorX
                      ? "bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/40"
                      : "border-black/20 dark:border-white/15"
                  }`}
                >
                  <FlipHorizontal className="w-3 h-3" />
                  <span>Mirror</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGrid(createEmptyGrid())}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border border-rose-500/30 text-rose-600 dark:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            {/* Palette, Background & 8-Bit Stamps */}
            <div className="md:col-span-6 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                  <span>Brush Color</span>
                  <span className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={brushColor}
                      onChange={(e) => {
                        setBrushColor(e.target.value);
                        if (tool === "eraser") setTool("pencil");
                      }}
                      className="w-6 h-5 p-0 border-0 bg-transparent cursor-pointer"
                    />
                    {brushColor}
                  </span>
                </div>
                <div className="grid grid-cols-8 gap-1.5">
                  {RETRO_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        setBrushColor(hex);
                        if (tool === "eraser") setTool("pencil");
                      }}
                      style={{ backgroundColor: hex }}
                      className={`h-6 rounded border-2 cursor-pointer ${
                        brushColor.toLowerCase() === hex.toLowerCase()
                          ? "border-cyan-400 scale-105"
                          : "border-[#18181b]/50 dark:border-white/20"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                  <span>Tile Background</span>
                  <button
                    type="button"
                    onClick={() => setBgColor("transparent")}
                    className="text-[10px] underline cursor-pointer"
                  >
                    Transparent
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {[
                    "#0d2b45",
                    "#2b193d",
                    "#143625",
                    "#3a1c0e",
                    "#111114",
                    "#f2f2ec",
                  ].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setBgColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`h-6 rounded border-2 cursor-pointer ${
                        bgColor.toLowerCase() === hex.toLowerCase()
                          ? "border-cyan-400 scale-105"
                          : "border-[#18181b]/50 dark:border-white/20"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400">
                  Quick 8-Bit Presets
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["bot", "star", "bolt", "crown", "heart", "code"] as const).map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setGrid(
                            makeStampGrid(
                              preset,
                              brushColor,
                              bgColor === "#f2f2ec" ? "#111114" : "#ffffff"
                            )
                          )
                        }
                        className="pixel-interactive py-1.5 px-2 rounded-lg text-[11px] font-pixel font-bold uppercase border border-black/20 dark:border-white/15 bg-black/5 dark:bg-white/5 cursor-pointer"
                      >
                        {preset}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-black/15 dark:border-white/15">
                <button
                  type="button"
                  onClick={handleResetAuto}
                  disabled={saving}
                  className="px-3 py-2 rounded-xl text-xs font-bold border border-black/20 dark:border-white/15 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Use Auto 8-Bit Name Icon</span>
                </button>
                <button
                  type="button"
                  onClick={handleApplyDrawn}
                  disabled={saving}
                  className="pixel-interactive px-4 py-2 rounded-xl text-xs font-pixel font-bold bg-[#111114] text-white dark:bg-white dark:text-[#08080a] cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save 8-Bit Favicon"}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl border-2 border-[#18181b]/30 dark:border-white/15 bg-black/5 dark:bg-white/5">
              <ProjectFavicon
                name={projectName}
                favicon={uploadValue.trim() || null}
                size={64}
              />
              <div className="flex-1 space-y-1 text-center sm:text-left">
                <div className="text-xs font-pixel font-bold">
                  {uploadValue.trim()
                    ? "Custom Favicon Selected"
                    : "Auto 8-Bit Name Emblem Active"}
                </div>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  Upload any PNG, SVG, ICO, or WebP icon (auto-crisp at 64x64) or paste a direct image URL below.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/svg+xml,image/x-icon,image/jpeg,image/webp"
                onChange={handleImageFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="pixel-interactive px-3.5 py-2 rounded-xl text-xs font-bold bg-[#111114] text-white dark:bg-white dark:text-[#08080a] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload File</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-mono font-bold uppercase text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5">
                <Link2 className="w-3 h-3" />
                <span>Or Paste Favicon Image URL / Data URI</span>
              </label>
              <input
                type="text"
                value={uploadValue}
                onChange={(e) => setUploadValue(e.target.value)}
                placeholder="https://example.com/favicon.png or leave empty for 8-bit name icon"
                className="w-full h-9 px-3 rounded-xl bg-white dark:bg-[#08080a] border border-black/25 dark:border-white/15 text-xs font-mono"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/15 dark:border-white/15">
              <button
                type="button"
                onClick={handleResetAuto}
                disabled={saving}
                className="px-3 py-2 rounded-xl text-xs font-bold border border-black/20 dark:border-white/15 flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Reset to Auto 8-Bit Emblem</span>
              </button>
              <button
                type="button"
                onClick={handleApplyUpload}
                disabled={saving}
                className="pixel-interactive px-4 py-2 rounded-xl text-xs font-pixel font-bold bg-[#111114] text-white dark:bg-white dark:text-[#08080a] cursor-pointer disabled:opacity-50"
              >
                {saving ? "Saving..." : "Apply Favicon"}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default FaviconMakerModal;
