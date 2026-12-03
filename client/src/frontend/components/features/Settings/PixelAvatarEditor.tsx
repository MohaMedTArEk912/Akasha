import React, { useEffect, useState } from "react";
import type {
  CustomPixelAvatar,
  PixelCharacterId,
} from "../../../context/SettingsContext";
import { UserAvatarPreview } from "../../ui/PixelCanvas/UserAvatarPreview";
import {
  Dices,
  Eraser,
  FlipHorizontal2,
  PaintBucket,
  Paintbrush,
  Pipette,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  Volume2,
} from "lucide-react";

interface PixelAvatarEditorProps {
  avatarId: PixelCharacterId;
  customAvatar?: CustomPixelAvatar | null;
  isLightTheme: boolean;
  accentColor: string;
  onChange: (next: CustomPixelAvatar | null) => void;
}

type EditorTab = "builder" | "paint";
type PaintTool = "brush" | "eraser" | "eyedropper" | "fill";

type RpgRecipe = NonNullable<CustomPixelAvatar["recipe"]>;

const DEFAULT_RECIPE: RpgRecipe = {
  base: "bot",
  hat: "antenna",
  visor: "classic",
  primaryColor: "#38bdf8",
  accentColor: "#00f5d4",
  skinColor: "#fde68a",
  eyeColor: "#111114",
};

const RETRO_SWATCHES = [
  "#00f5d4",
  "#38bdf8",
  "#6366f1",
  "#a78bfa",
  "#ff4ecd",
  "#fb7185",
  "#ffbe0b",
  "#fb923c",
  "#34d399",
  "#4ade80",
  "#f8fafc",
  "#cbd5e1",
  "#fde68a",
  "#f4a261",
  "#334155",
  "#111114",
];

const BASE_TEMPLATES = [
  { id: "bot", label: "Bot" },
  { id: "hero", label: "Hero" },
  { id: "cat", label: "Cyber Cat" },
  { id: "astro", label: "Astro" },
  { id: "wizard", label: "Wizard" },
  { id: "ghost", label: "Ghost" },
];

const HAT_OPTIONS = [
  { id: "none", label: "None" },
  { id: "crown", label: "Crown" },
  { id: "headphones", label: "Phones" },
  { id: "cap", label: "Cap" },
  { id: "antenna", label: "Antenna" },
  { id: "wizard", label: "Wiz Hat" },
];

const VISOR_OPTIONS = [
  { id: "classic", label: "Classic" },
  { id: "cyber", label: "Visor" },
  { id: "shades", label: "Shades" },
  { id: "happy", label: "Happy" },
  { id: "star", label: "Star" },
];

export function generateAvatarPixelsFromRecipe(recipe: RpgRecipe): string[] {
  const grid = Array.from({ length: 12 }, () => Array<string>(12).fill(""));
  const outline = "#111114";
  const P = recipe.primaryColor;
  const A = recipe.accentColor;
  const S = recipe.skinColor;
  const E = recipe.eyeColor;
  const W = "#f8fafc";

  const set = (r: number, c: number, col: string) => {
    if (r >= 0 && r < 12 && c >= 0 && c < 12) grid[r]![c] = col;
  };
  const rect = (r0: number, c0: number, r1: number, c1: number, col: string) => {
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        set(r, c, col);
      }
    }
  };

  // Base Silhouette & Body
  if (recipe.base === "ghost") {
    rect(2, 3, 2, 8, outline);
    rect(3, 2, 9, 9, outline);
    rect(3, 3, 9, 8, P);
    set(4, 3, W);
    set(4, 4, W);
    // Wavy bottom
    set(10, 2, outline);
    set(10, 4, outline);
    set(10, 7, outline);
    set(10, 9, outline);
    set(10, 3, P);
    set(10, 8, P);
  } else if (recipe.base === "astro") {
    rect(2, 2, 7, 9, outline);
    rect(3, 3, 6, 8, W);
    rect(4, 4, 5, 7, A);
    rect(8, 2, 10, 9, outline);
    rect(8, 3, 9, 8, P);
    set(9, 5, A);
    set(9, 6, A);
    set(11, 3, outline);
    set(11, 4, outline);
    set(11, 7, outline);
    set(11, 8, outline);
  } else if (recipe.base === "bot") {
    rect(2, 2, 7, 9, outline);
    rect(3, 3, 6, 8, P);
    rect(8, 3, 10, 8, outline);
    rect(8, 4, 9, 7, A);
    set(9, 2, outline);
    set(9, 9, outline);
    set(11, 3, A);
    set(11, 4, outline);
    set(11, 7, outline);
    set(11, 8, A);
  } else {
    // Hero, Cat, Wizard base head + torso
    const headFill = recipe.base === "cat" ? P : S;
    rect(2, 2, 7, 9, outline);
    rect(3, 3, 6, 8, headFill);
    if (recipe.base === "cat") {
      // Cat ears
      set(1, 2, outline);
      set(1, 3, outline);
      set(1, 8, outline);
      set(1, 9, outline);
      set(2, 3, A);
      set(2, 8, A);
    }
    if (recipe.base === "hero" || recipe.base === "wizard") {
      // Hair / hood fringe
      rect(2, 3, 3, 8, recipe.base === "wizard" ? P : A);
      set(3, 4, headFill);
      set(3, 5, headFill);
      set(3, 6, headFill);
      set(3, 7, headFill);
    }
    // Tunic / armor body
    rect(8, 2, 10, 9, outline);
    rect(8, 3, 9, 8, P);
    set(8, 5, A);
    set(8, 6, A);
    set(11, 3, outline);
    set(11, 4, A);
    set(11, 7, A);
    set(11, 8, outline);
  }

  // Eyes / Visor layer (rows 4..5, cols 3..8)
  if (recipe.visor === "cyber") {
    rect(4, 3, 5, 8, E);
    set(4, 4, W);
    set(4, 5, A);
    set(4, 7, A);
  } else if (recipe.visor === "shades") {
    rect(4, 3, 4, 8, outline);
    set(5, 4, E);
    set(5, 7, E);
    set(4, 4, W);
    set(4, 7, W);
  } else if (recipe.visor === "happy") {
    set(4, 4, E);
    set(4, 7, E);
    set(6, 5, A);
    set(6, 6, A);
  } else if (recipe.visor === "star") {
    set(4, 4, "#ffbe0b");
    set(5, 4, E);
    set(4, 7, "#ffbe0b");
    set(5, 7, E);
  } else {
    // Classic 8-bit eyes
    set(4, 4, W);
    set(5, 4, E);
    set(4, 7, W);
    set(5, 7, E);
  }

  // Hat / Headgear layer (rows 0..2)
  if (recipe.hat === "crown") {
    set(0, 3, "#ffbe0b");
    set(0, 6, "#ffbe0b");
    set(0, 8, "#ffbe0b");
    rect(1, 3, 2, 8, "#ffbe0b");
    set(1, 5, A);
  } else if (recipe.hat === "headphones") {
    rect(1, 3, 1, 8, A);
    rect(3, 1, 5, 2, outline);
    set(4, 1, A);
    rect(3, 9, 5, 10, outline);
    set(4, 10, A);
  } else if (recipe.hat === "cap") {
    rect(1, 3, 2, 8, A);
    rect(2, 7, 2, 10, outline);
    set(2, 9, A);
  } else if (recipe.hat === "antenna") {
    set(0, 5, A);
    set(0, 6, "#ffbe0b");
    set(1, 5, outline);
    set(1, 6, outline);
  } else if (recipe.hat === "wizard") {
    set(0, 5, P);
    set(0, 6, "#ffbe0b");
    rect(1, 4, 1, 7, P);
    rect(2, 1, 2, 10, outline);
    rect(2, 2, 2, 9, P);
  }

  return grid.flat();
}

export const PixelAvatarEditor: React.FC<PixelAvatarEditorProps> = ({
  avatarId,
  customAvatar,
  isLightTheme,
  accentColor,
  onChange,
}) => {
  const [tab, setTab] = useState<EditorTab>("builder");
  const [recipe, setRecipe] = useState<RpgRecipe>(
    () => customAvatar?.recipe || DEFAULT_RECIPE
  );
  const [pixels, setPixels] = useState<string[]>(() =>
    customAvatar?.pixels?.length === 144
      ? [...customAvatar.pixels]
      : generateAvatarPixelsFromRecipe(customAvatar?.recipe || DEFAULT_RECIPE)
  );
  const [history, setHistory] = useState<string[][]>([]);

  const [tool, setTool] = useState<PaintTool>("brush");
  const [paintColor, setPaintColor] = useState<string>("#00f5d4");
  const [mirrorX, setMirrorX] = useState<boolean>(false);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [testTalking, setTestTalking] = useState<boolean>(true);

  useEffect(() => {
    if (customAvatar?.pixels?.length === 144) {
      setPixels([...customAvatar.pixels]);
      if (customAvatar.recipe) setRecipe(customAvatar.recipe);
    }
  }, [customAvatar]);

  useEffect(() => {
    const stop = () => setIsDrawing(false);
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, []);

  const commitPixels = (nextPixels: string[], nextRecipe?: RpgRecipe) => {
    setPixels(nextPixels);
    onChange({
      size: 12,
      pixels: nextPixels,
      recipe: nextRecipe ?? recipe,
    });
  };

  const applyRecipe = (patch: Partial<RpgRecipe>) => {
    const nextRecipe = { ...recipe, ...patch };
    setRecipe(nextRecipe);
    const nextPixels = generateAvatarPixelsFromRecipe(nextRecipe);
    commitPixels(nextPixels, nextRecipe);
  };

  const handleRandomHero = () => {
    const rand = <T,>(arr: T[]): T =>
      arr[Math.floor(Math.random() * arr.length)]!;
    const nextRecipe: RpgRecipe = {
      base: rand(BASE_TEMPLATES).id,
      hat: rand(HAT_OPTIONS).id,
      visor: rand(VISOR_OPTIONS).id,
      primaryColor: rand(RETRO_SWATCHES.slice(0, 10)),
      accentColor: rand(RETRO_SWATCHES.slice(0, 10)),
      skinColor: rand(["#fde68a", "#f4a261", "#f8fafc", "#cbd5e1"]),
      eyeColor: rand(["#111114", "#0f766e", "#6366f1", "#be123c"]),
    };
    setRecipe(nextRecipe);
    commitPixels(generateAvatarPixelsFromRecipe(nextRecipe), nextRecipe);
    window.dispatchEvent(new CustomEvent("akasha:agent-activity"));
  };

  const floodFill = (startIdx: number, fillCol: string) => {
    const targetCol = pixels[startIdx] ?? "";
    if (targetCol === fillCol) return;
    setHistory((h) => [...h.slice(-15), [...pixels]]);
    const next = [...pixels];
    const queue = [startIdx];
    const visited = new Set<number>();
    while (queue.length > 0) {
      const idx = queue.shift()!;
      if (visited.has(idx)) continue;
      visited.add(idx);
      if ((next[idx] ?? "") !== targetCol) continue;
      next[idx] = fillCol;
      const r = Math.floor(idx / 12);
      const c = idx % 12;
      if (r > 0) queue.push((r - 1) * 12 + c);
      if (r < 11) queue.push((r + 1) * 12 + c);
      if (c > 0) queue.push(r * 12 + (c - 1));
      if (c < 11) queue.push(r * 12 + (c + 1));
    }
    commitPixels(next);
  };

  const paintCell = (idx: number, pushHistory = false) => {
    if (tool === "eyedropper") {
      const picked = pixels[idx];
      if (picked) {
        setPaintColor(picked);
        setTool("brush");
      }
      return;
    }
    if (tool === "fill") {
      floodFill(idx, paintColor);
      return;
    }

    if (pushHistory) {
      setHistory((h) => [...h.slice(-15), [...pixels]]);
    }

    const r = Math.floor(idx / 12);
    const c = idx % 12;
    const mirrorCol = 11 - c;
    const colVal = tool === "eraser" ? "" : paintColor;

    setPixels((prev) => {
      if (prev[idx] === colVal && (!mirrorX || prev[r * 12 + mirrorCol] === colVal)) {
        return prev;
      }
      const next = [...prev];
      next[idx] = colVal;
      if (mirrorX) {
        next[r * 12 + mirrorCol] = colVal;
      }
      onChange({ size: 12, pixels: next, recipe });
      return next;
    });
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1]!;
    setHistory((h) => h.slice(0, -1));
    commitPixels(prev);
  };

  const handleClearCanvas = () => {
    setHistory((h) => [...h.slice(-15), [...pixels]]);
    commitPixels(Array(144).fill(""));
  };

  return (
    <div className="p-4 sm:p-5 rounded-[4px] pixel-surface space-y-3.5 animate-pixel-enter">
      {/* Header + Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-black/15 dark:border-white/10">
        <div>
          <h2 className="font-pixel text-sm font-bold text-[#111114] dark:text-white flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" style={{ color: accentColor }} />
            <span>8-Bit Character Avatar Editor (12x12)</span>
          </h2>
          <p className="text-[11px] text-neutral-600 dark:text-zinc-400">
            Customize or pixel-paint your character — talks with the AI in RPG game dialogue!
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab("builder")}
            className={`px-2.5 py-1 rounded-[4px] font-pixel text-[11px] font-bold border-2 cursor-pointer ${
              tab === "builder"
                ? "bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-[#18181b] dark:border-[#00f5d4]"
                : "bg-[#e5e4da] dark:bg-[#08080a] border-[#18181b]/40 dark:border-white/20"
            }`}
          >
            RPG Builder
          </button>
          <button
            type="button"
            onClick={() => setTab("paint")}
            className={`px-2.5 py-1 rounded-[4px] font-pixel text-[11px] font-bold border-2 cursor-pointer ${
              tab === "paint"
                ? "bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-[#18181b] dark:border-[#00f5d4]"
                : "bg-[#e5e4da] dark:bg-[#08080a] border-[#18181b]/40 dark:border-white/20"
            }`}
          >
            Pixel Paint
          </button>
        </div>
      </div>

      {/* Main Editor Body + Talking Stage Box */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Controls / Paint Canvas */}
        <div className="lg:col-span-8 space-y-3">
          {tab === "builder" ? (
            <div className="space-y-3">
              {/* Base Template */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-zinc-400">
                    Character Class
                  </span>
                  <button
                    type="button"
                    onClick={handleRandomHero}
                    className="pixel-interactive inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] font-pixel text-[11px] font-bold bg-[#111114] text-white dark:bg-[#ffbe0b] dark:text-[#08080a] border border-[#18181b] cursor-pointer"
                  >
                    <Dices className="w-3 h-3" />
                    <span>Random Hero</span>
                  </button>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {BASE_TEMPLATES.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => applyRecipe({ base: b.id })}
                      className={`py-1.5 px-2 rounded-[4px] font-pixel text-[11px] font-bold border-2 cursor-pointer truncate ${
                        recipe.base === b.id
                          ? "bg-[#111114] text-white dark:bg-white dark:text-[#08080a] border-[#18181b] dark:border-white"
                          : "bg-[#e5e4da] dark:bg-[#08080a] border-[#18181b]/40 dark:border-white/20"
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Headgear & Eyes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-zinc-400">
                    Headgear
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {HAT_OPTIONS.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => applyRecipe({ hat: h.id })}
                        className={`py-1 px-1.5 rounded-[4px] font-pixel text-[10px] font-bold border-2 cursor-pointer truncate ${
                          recipe.hat === h.id
                            ? "bg-[#0f766e] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-[#18181b]"
                            : "bg-[#e5e4da] dark:bg-[#08080a] border-[#18181b]/40 dark:border-white/20"
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase text-neutral-600 dark:text-zinc-400">
                    Eyes / Visor
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {VISOR_OPTIONS.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => applyRecipe({ visor: v.id })}
                        className={`py-1 px-1.5 rounded-[4px] font-pixel text-[10px] font-bold border-2 cursor-pointer truncate ${
                          recipe.visor === v.id
                            ? "bg-[#4f46e5] text-white dark:bg-[#a78bfa] dark:text-[#08080a] border-[#18181b]"
                            : "bg-[#e5e4da] dark:bg-[#08080a] border-[#18181b]/40 dark:border-white/20"
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 4 Part Colors */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {(
                  [
                    { key: "primaryColor", label: "Armor" },
                    { key: "accentColor", label: "Glow" },
                    { key: "skinColor", label: "Skin" },
                    { key: "eyeColor", label: "Eyes" },
                  ] as const
                ).map((slot) => (
                  <label
                    key={slot.key}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[4px] bg-[#e5e4da] dark:bg-[#08080a] border-2 border-[#18181b]/40 dark:border-white/20 cursor-pointer"
                  >
                    <span className="text-[10px] font-mono font-bold">
                      {slot.label}
                    </span>
                    <input
                      type="color"
                      value={recipe[slot.key]}
                      onChange={(e) => applyRecipe({ [slot.key]: e.target.value })}
                      className="w-6 h-5 p-0 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3 items-start">
              {/* 12x12 Interactive Canvas */}
              <div
                onPointerLeave={() => setIsDrawing(false)}
                className="grid grid-cols-12 border-2 border-[#18181b] dark:border-white/30 bg-[#dcdbd0] dark:bg-[#08080a] select-none shrink-0 touch-none"
                style={{ width: 216, height: 216 }}
              >
                {pixels.map((col, idx) => {
                  const r = Math.floor(idx / 12);
                  const c = idx % 12;
                  const checker = (r + c) % 2 === 0;
                  return (
                    <div
                      key={idx}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        setIsDrawing(true);
                        paintCell(idx, true);
                      }}
                      onPointerEnter={() => {
                        if (isDrawing) paintCell(idx, false);
                      }}
                      className="w-[18px] h-[18px] border border-black/5 dark:border-white/5 cursor-crosshair"
                      style={{
                        backgroundColor:
                          col ||
                          (isLightTheme
                            ? checker
                              ? "#ecebe2"
                              : "#dcdbd0"
                            : checker
                            ? "#111118"
                            : "#08080a"),
                      }}
                    />
                  );
                })}
              </div>

              {/* Paint Tools & Swatches */}
              <div className="flex-1 space-y-2.5 min-w-0 w-full">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "brush", label: "Draw", icon: Paintbrush },
                      { id: "eraser", label: "Erase", icon: Eraser },
                      { id: "fill", label: "Fill", icon: PaintBucket },
                      { id: "eyedropper", label: "Pick", icon: Pipette },
                    ] as const
                  ).map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTool(t.id)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-[4px] font-pixel text-[10px] font-bold border-2 cursor-pointer ${
                          tool === t.id
                            ? "bg-[#111114] text-white dark:bg-[#00f5d4] dark:text-[#08080a] border-[#18181b]"
                            : "bg-[#e5e4da] dark:bg-[#08080a] border-[#18181b]/40 dark:border-white/20"
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setMirrorX((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-[4px] font-pixel text-[10px] font-bold border-2 cursor-pointer ${
                      mirrorX
                        ? "bg-violet-600 text-white border-[#18181b]"
                        : "bg-[#e5e4da] dark:bg-[#08080a] border-[#18181b]/40 dark:border-white/20"
                    }`}
                    title="Symmetrical horizontal mirror drawing"
                  >
                    <FlipHorizontal2 className="w-3 h-3" />
                    <span>Mirror</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={history.length === 0}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] font-pixel text-[10px] font-bold border-2 bg-[#e5e4da] dark:bg-[#08080a] border-[#18181b]/40 dark:border-white/20 disabled:opacity-40 cursor-pointer"
                  >
                    <Undo2 className="w-3 h-3" />
                    <span>Undo</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearCanvas}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] font-pixel text-[10px] font-bold border-2 bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-700/40 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                </div>

                {/* Color Palette */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span>Color Swatch</span>
                    <input
                      type="color"
                      value={paintColor}
                      onChange={(e) => {
                        setPaintColor(e.target.value);
                        if (tool === "eraser") setTool("brush");
                      }}
                      className="w-6 h-5 p-0 border-0 bg-transparent cursor-pointer"
                    />
                  </div>
                  <div className="grid grid-cols-8 gap-1">
                    {RETRO_SWATCHES.map((sw) => (
                      <button
                        key={sw}
                        type="button"
                        onClick={() => {
                          setPaintColor(sw);
                          if (tool === "eraser") setTool("brush");
                        }}
                        style={{ backgroundColor: sw }}
                        className={`h-5 rounded-[3px] border-2 cursor-pointer ${
                          paintColor.toLowerCase() === sw.toLowerCase()
                            ? "border-[#111114] dark:border-white scale-110"
                            : "border-black/35 dark:border-white/20"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Talking Animation & Reset Preview Box */}
        <div className="lg:col-span-4 p-3 rounded-[4px] bg-[#e5e4da] dark:bg-[#08080a] border-2 border-[#18181b]/50 dark:border-white/20 flex flex-col items-center gap-2.5 text-center">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-600 dark:text-zinc-400">
            In-Game Avatar Preview
          </div>
          <div className="w-20 h-20 rounded-[4px] bg-[#f4f3eb] dark:bg-[#111118] border-2 border-[#18181b] dark:border-white/25 flex items-center justify-center">
            <UserAvatarPreview
              avatarId={avatarId}
              customAvatar={{ size: 12, pixels, recipe }}
              size={64}
              isLightTheme={isLightTheme}
              animated
              talking={testTalking}
            />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5 w-full">
            <button
              type="button"
              onClick={() => setTestTalking((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] font-pixel text-[10px] font-bold border-2 cursor-pointer ${
                testTalking
                  ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border-emerald-700 dark:border-emerald-400/50"
                  : "bg-white dark:bg-[#14141c] border-[#18181b]/40 dark:border-white/20"
              }`}
            >
              <Volume2 className="w-3 h-3" />
              <span>{testTalking ? "Talking ON" : "Idle"}</span>
            </button>
            <button
              type="button"
              onClick={() => onChange(null)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] font-pixel text-[10px] font-bold border-2 border-[#18181b]/40 dark:border-white/20 bg-white dark:bg-[#14141c] cursor-pointer"
              title="Revert to built-in 4-frame preset sprite"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Use Preset Only</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PixelAvatarEditor;
