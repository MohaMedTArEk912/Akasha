import React, { useEffect, useRef } from 'react';
import type { PixelCharacterId, PixelPathId } from '../../../context/SettingsContext';

export interface PixelCharacterOption {
  id: PixelCharacterId;
  name: string;
  tagline: string;
  accent: string;
  palette: Record<string, string>;
  /** 4 frames: [stepLeft, neutral, stepRight, celebrateHop] */
  frames: string[][];
}

export interface PixelPathOption {
  id: PixelPathId;
  label: string;
  description: string;
  angleDeg: number;
}

export const PIXEL_PATHS: PixelPathOption[] = [
  {
    id: 'bottom-left-to-top-right',
    label: 'Bottom-Left -> Top-Right',
    description: 'Diagonal ascent across a linear gradient beam',
    angleDeg: -45,
  },
  {
    id: 'bottom-left-to-top',
    label: 'Left Bottom -> Top',
    description: 'Vertical climb along the left linear gradient rail',
    angleDeg: -90,
  },
  {
    id: 'bottom-to-top-wave',
    label: 'Rising Wave',
    description: 'Sinuous diagonal wave climbing from bottom-left',
    angleDeg: -35,
  },
  {
    id: 'left-to-right',
    label: 'Bottom Patrol',
    description: 'Classic arcade march above the footer dock',
    angleDeg: 0,
  },
  {
    id: 'perimeter',
    label: 'Screen Perimeter',
    description: 'Patrols clockwise around all four edges',
    angleDeg: 45,
  },
  {
    id: 'follow-cursor',
    label: 'Follow Cursor',
    description: 'Playfully trails behind your pointer',
    angleDeg: -20,
  },
];

export const PIXEL_CHARACTERS: PixelCharacterOption[] = [
  {
    id: 'bot',
    name: 'Pixel Bot',
    tagline: '8-bit studio droid',
    accent: '#00f5d4',
    palette: {
      O: '#111114',
      B: '#38bdf8',
      C: '#00f5d4',
      W: '#f8fafc',
      A: '#f59e0b',
      D: '#0f172a',
    },
    frames: [
      // Frame 0: step left
      [
        '.....AA.....',
        '.....CC.....',
        '..OOOOOOOO..',
        '.OBBBBBBBBO.',
        '.OBWWBBWWBO.',
        '.OBDCBBDCBO.',
        '.OBBBBBBBBO.',
        '..OOCCCCOO..',
        '.OOBBBBBBOO.',
        '.O.OBBBBO.O.',
        '..OO....OO..',
        '..CC....CC..',
      ],
      // Frame 1: neutral
      [
        '.....AA.....',
        '.....CC.....',
        '..OOOOOOOO..',
        '.OBBBBBBBBO.',
        '.OBWWBBWWBO.',
        '.OBCCBBCCBO.',
        '.OBBBBBBBBO.',
        '..OOCCCCOO..',
        '.OOBBBBBBOO.',
        '.O.OBBBBO.O.',
        '...OO..OO...',
        '...CC..CC...',
      ],
      // Frame 2: step right
      [
        '....AA......',
        '.....CC.....',
        '..OOOOOOOO..',
        '.OBBBBBBBBO.',
        '.OBCCBBCCBO.',
        '.OBDCBBDCBO.',
        '.OBBBBBBBBO.',
        '..OOCCCCOO..',
        '.OOBBBBBBOO.',
        '..OOBBBBOO..',
        '...OO..OO...',
        '..CC....CC..',
      ],
      // Frame 3: celebrate hop + sparkles
      [
        '.A...AA...A.',
        '..C..CC..C..',
        '..OOOOOOOO..',
        '.OBBBBBBBBO.',
        '.OBCCBBCCBO.',
        '.OBWWBBWWBO.',
        '.OBBBBBBBBO.',
        'O.OOCCCCOO.O',
        '.OOBBBBBBOO.',
        '...OBBBBO...',
        '..OO....OO..',
        '..AA....AA..',
      ],
    ],
  },
  {
    id: 'cat',
    name: 'Cyber Cat',
    tagline: 'Neon whisker walker',
    accent: '#f472b6',
    palette: {
      O: '#111114',
      P: '#f472b6',
      L: '#fbcfe8',
      W: '#ffffff',
      C: '#22d3ee',
      Y: '#facc15',
    },
    frames: [
      [
        '.OO......OO.',
        '.OPO....OPO.',
        '.OPPOOOOPPO.',
        '.OPPPPPPPPO.',
        '.OPCCPPCCPO.',
        '.OPPPWWPPPO.',
        '..OPPPPPPO..',
        '..OOPPPPOO..',
        '.OOPPPPPPOOO',
        '.O.OPPPPO.OP',
        '..OO....OO..',
        '..LL....LL..',
      ],
      [
        '.OO......OO.',
        '.OPO....OPO.',
        '.OPPOOOOPPO.',
        '.OPPPPPPPPO.',
        '.OPCCPPCCPO.',
        '.OPPPWWPPPO.',
        '..OPPPPPPO..',
        '..OOPPPPOO..',
        '.OOPPPPPPOO.',
        '.O.OPPPPO.O.',
        '...OO..OO...',
        '...LL..LL...',
      ],
      [
        '.OO......OO.',
        '.OPO....OPO.',
        '.OPPOOOOPPO.',
        '.OPPPPPPPPO.',
        '.OPYYPPYYPO.',
        '.OPPPWWPPPO.',
        '..OPPPPPPO..',
        '..OOPPPPOO..',
        '.OOPPPPPPOO.',
        '..OOPPPPOOPO',
        '..OO....OO..',
        '...LL..LL...',
      ],
      [
        '.OO..CC..OO.',
        '.OPO....OPO.',
        '.OPPOOOOPPO.',
        '.OPPPPPPPPO.',
        '.OPYYPPYYPO.',
        '.OPPPWWPPPO.',
        '.OOPPPPPPOO.',
        'C.OOPPPPOO.C',
        '..OPPPPPPO..',
        '..OO....OO..',
        '.LL......LL.',
        '............',
      ],
    ],
  },
  {
    id: 'astronaut',
    name: 'Star Pilot',
    tagline: 'Zero-G pixel explorer',
    accent: '#a78bfa',
    palette: {
      O: '#111114',
      W: '#f4f4f5',
      V: '#38bdf8',
      D: '#1e1b4b',
      R: '#fb7185',
      G: '#a78bfa',
    },
    frames: [
      [
        '...OOOOOO...',
        '..OWWWWWWO..',
        '.OWDDDDDDWO.',
        '.OWDVVVVVWO.',
        '.OWDDDDDDWO.',
        '..OOWWWWOO..',
        '.OOWWRRWWOO.',
        '.OGWWWWWWGO.',
        '..OOWWWWOO..',
        '..OO....OO..',
        '..WW....WW..',
        '..OO....OO..',
      ],
      [
        '...OOOOOO...',
        '..OWWWWWWO..',
        '.OWDDDDDDWO.',
        '.OWDVVVVVWO.',
        '.OWDDDDDDWO.',
        '..OOWWWWOO..',
        '.OOWWRRWWOO.',
        '.OGWWWWWWGO.',
        '..OOWWWWOO..',
        '...OO..OO...',
        '...WW..WW...',
        '...OO..OO...',
      ],
      [
        '...OOOOOO...',
        '..OWWWWWWO..',
        '.OWDDDDDDWO.',
        '.OWDVVVVVWO.',
        '.OWDDDDDDWO.',
        '..OOWWWWOO..',
        '.OOWWRRWWOO.',
        '.OGWWWWWWGO.',
        '..OOWWWWOO..',
        '..OO....OO..',
        '...WW..WW...',
        '...OO..OO...',
      ],
      [
        '.V.OOOOOO.V.',
        '..OWWWWWWO..',
        '.OWDDDDDDWO.',
        '.OWDVVVVVWO.',
        '.OWDDDDDDWO.',
        'G.OOWWWWOO.G',
        '.OOWWRRWWOO.',
        '..GWWWWWWG..',
        '..OOWWWWOO..',
        '..OO....OO..',
        '.WW......WW.',
        '............',
      ],
    ],
  },
  {
    id: 'ghost',
    name: 'Pixel Ghost',
    tagline: 'Retro arcade phantom',
    accent: '#fbbf24',
    palette: {
      O: '#111114',
      G: '#fde047',
      H: '#fef08a',
      W: '#ffffff',
      E: '#2563eb',
    },
    frames: [
      [
        '...OOOOOO...',
        '..OGGGGGGO..',
        '.OGHHHHHHGO.',
        '.OGWWGGWWGO.',
        '.OGEWGGWEGO.',
        '.OGGGGGGGGO.',
        '.OGGGGGGGGO.',
        '.OGGGGGGGGO.',
        '.OGGGGGGGGO.',
        '.OGGOGGOGGO.',
        '.OO..OO..OO.',
        '............',
      ],
      [
        '...OOOOOO...',
        '..OGGGGGGO..',
        '.OGHHHHHHGO.',
        '.OGWWGGWWGO.',
        '.OGWEGGWEGO.',
        '.OGGGGGGGGO.',
        '.OGGGGGGGGO.',
        '.OGGGGGGGGO.',
        '.OGGGGGGGGO.',
        '.OOGGOOGGOO.',
        '..OO....OO..',
        '............',
      ],
      [
        '...OOOOOO...',
        '..OGGGGGGO..',
        '.OGHHHHHHGO.',
        '.OGWWGGWWGO.',
        '.OGGGGGGGGO.',
        '.OGEWGGWEGO.',
        '.OGGGGGGGGO.',
        '.OGGGGGGGGO.',
        '.OGGGGGGGGO.',
        '.OGGOGGOGGO.',
        '..OO....OO..',
        '............',
      ],
      [
        '.H.OOOOOO.H.',
        '..OGGGGGGO..',
        '.OGHHHHHHGO.',
        '.OGWWGGWWGO.',
        '.OGEEGGEEGO.',
        '.OGGGGGGGGO.',
        'H.OGGGGGGO.H',
        '.OGGGGGGGGO.',
        '.OOGGOOGGOO.',
        '..OO....OO..',
        '............',
        '............',
      ],
    ],
  },
  {
    id: 'slime',
    name: 'Arcade Slime',
    tagline: 'Bouncy emerald sprite',
    accent: '#34d399',
    palette: {
      O: '#111114',
      G: '#10b981',
      L: '#6ee7b7',
      W: '#ecfdf5',
      E: '#022c22',
    },
    frames: [
      [
        '............',
        '....OOOO....',
        '..OOGGGGOO..',
        '.OGLLGGGGGO.',
        '.OGWGGGGGGGO',
        '.OGGEGGGGEGO',
        '.OGGGGGGGGGO',
        '.OGGGGGGGGGO',
        '.OOGGGGGGOO.',
        '..OOOOOOOO..',
        '............',
        '............',
      ],
      [
        '............',
        '............',
        '....OOOO....',
        '..OOGGGGOO..',
        '.OGLLGGGGGO.',
        'OGWGGGGGGGGO',
        'OGGEGGGGGEGO',
        'OGGGGGGGGGGO',
        '.OOOOOOOOOO.',
        '............',
        '............',
        '............',
      ],
      [
        '............',
        '...OOOOOO...',
        '..OGGGGGGO..',
        '.OGLLGGGGGO.',
        '.OGWGGGGGGGO',
        '.OGGEGGGGEGO',
        '.OGGGGGGGGGO',
        '.OOGGGGGGOO.',
        '..OOOOOOOO..',
        '............',
        '............',
        '............',
      ],
      [
        '.L..OOOO..L.',
        '..OOGGGGOO..',
        '.OGLLGGGGGO.',
        '.OGWGGGGGGGO',
        '.OGGEGGGGEGO',
        '.OGGGGGGGGGO',
        'L.OGGGGGGO.L',
        '.OOGGGGGGOO.',
        '..OOOOOOOO..',
        '............',
        '............',
        '............',
      ],
    ],
  },
];

export function getPixelCharacter(id: PixelCharacterId): PixelCharacterOption {
  return PIXEL_CHARACTERS.find((c) => c.id === id) || PIXEL_CHARACTERS[0]!;
}

export function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  character: PixelCharacterOption,
  frameIndex: number,
  x: number,
  y: number,
  pixelSize: number,
  flipX = false,
  isLightTheme = false,
  squashX = 1,
  squashY = 1
): void {
  const frame = character.frames[frameIndex % character.frames.length] || character.frames[0]!;
  const rows = frame.length;
  const cols = frame[0]?.length || 12;
  const width = cols * pixelSize;
  const height = rows * pixelSize;
  const startX = -width / 2;
  const startY = -height / 2;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (squashX !== 1 || squashY !== 1) {
    ctx.scale(squashX, squashY);
  }
  ctx.imageSmoothingEnabled = false;

  for (let r = 0; r < rows; r++) {
    const row = frame[r];
    if (!row) continue;
    for (let c = 0; c < cols; c++) {
      const ch = row[c];
      if (!ch || ch === '.') continue;
      let fill = character.palette[ch] || '#ffffff';
      if (ch === 'O') {
        fill = isLightTheme ? '#111114' : '#020617';
      }
      ctx.fillStyle = fill;
      const drawCol = flipX ? cols - 1 - c : c;
      ctx.fillRect(
        Math.round(startX + drawCol * pixelSize),
        Math.round(startY + r * pixelSize),
        pixelSize,
        pixelSize
      );
    }
  }

  ctx.restore();
}

export type PixelEmoteType =
  | 'heart'
  | 'star'
  | 'note'
  | 'bolt'
  | 'code'
  | 'zzz'
  | 'exclaim'
  | 'question'
  | 'coin'
  | 'plus1';

const EMOTE_BITMAPS: Record<PixelEmoteType, { color: string; rows: string[] }> = {
  heart: {
    color: '#ff4ecd',
    rows: [
      '.XX.XX.',
      'XXXXXXX',
      'XXXXXXX',
      '.XXXXX.',
      '..XXX..',
      '...X...',
      '.......',
    ],
  },
  star: {
    color: '#ffbe0b',
    rows: [
      '...X...',
      '..XXX..',
      'XXXXXXX',
      '.XXXXX.',
      '..XXX..',
      '.XX.XX.',
      '.......',
    ],
  },
  note: {
    color: '#00f5d4',
    rows: [
      '..XXXX.',
      '..X..X.',
      '..X..X.',
      '..X..X.',
      'XXX.XX.',
      'XXX.XX.',
      '.......',
    ],
  },
  bolt: {
    color: '#ffec27',
    rows: [
      '...XXX.',
      '..XX...',
      '.XXXX..',
      'XXXX...',
      '..XXX..',
      '.XX....',
      'X......',
    ],
  },
  code: {
    color: '#38bdf8',
    rows: [
      '.X...X.',
      'X..X..X',
      'X.X...X',
      '.X...X.',
      '..X....',
      '.......',
      '.......',
    ],
  },
  zzz: {
    color: '#a78bfa',
    rows: [
      '.XXXX..',
      '...XX..',
      '..XX...',
      '.XXXX..',
      '....XXX',
      '.....X.',
      '....XXX',
    ],
  },
  exclaim: {
    color: '#fb7185',
    rows: [
      '...X...',
      '...X...',
      '...X...',
      '...X...',
      '.......',
      '...X...',
      '.......',
    ],
  },
  question: {
    color: '#34d399',
    rows: [
      '..XXX..',
      '.X...X.',
      '....XX.',
      '...XX..',
      '...X...',
      '.......',
      '...X...',
    ],
  },
  coin: {
    color: '#ffbe0b',
    rows: [
      '..XXX..',
      '.XX.XX.',
      '.XX.XX.',
      '.XX.XX.',
      '.XX.XX.',
      '..XXX..',
      '.......',
    ],
  },
  plus1: {
    color: '#34d399',
    rows: [
      '.X...X.',
      'XXX.XX.',
      '.X...X.',
      '.....X.',
      '....XXX',
      '.......',
      '.......',
    ],
  },
};

export function drawPixelEmoteBubble(
  ctx: CanvasRenderingContext2D,
  emote: PixelEmoteType,
  x: number,
  y: number,
  unit: number,
  isLightTheme: boolean,
  alpha = 1
): void {
  const def = EMOTE_BITMAPS[emote];
  if (!def || alpha <= 0.02) return;

  const px = Math.max(2, unit);
  const w = 9 * px;
  const h = 9 * px;
  const left = Math.round(x - w / 2);
  const top = Math.round(y - h);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = isLightTheme ? '#18181b' : '#ffffff';
  ctx.fillRect(left - 2, top - 2, w + 4, h + 4);
  ctx.fillRect(Math.round(x - px), top + h + 2, px * 2, px);

  ctx.fillStyle = isLightTheme ? '#f4f3eb' : '#0e0e13';
  ctx.fillRect(left, top, w, h);

  ctx.fillStyle = isLightTheme && emote === 'bolt' ? '#d97706' : def.color;
  for (let r = 0; r < def.rows.length; r++) {
    const row = def.rows[r]!;
    for (let c = 0; c < row.length; c++) {
      if (row[c] === 'X') {
        ctx.fillRect(left + (c + 1) * px, top + (r + 1) * px, px, px);
      }
    }
  }

  ctx.restore();
}

export function drawPixelOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  isLightTheme: boolean,
  isCoin = false
): void {
  const s = Math.max(3, Math.round(size));
  const cx = Math.round(x);
  const cy = Math.round(y);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = isLightTheme ? '#18181b' : '#020617';
  ctx.fillRect(cx - s, cy - s * 1.5, s * 2, s * 3);
  ctx.fillRect(cx - s * 1.5, cy - s, s * 3, s * 2);

  ctx.fillStyle = isCoin ? '#ffbe0b' : color;
  ctx.fillRect(cx - s, cy - s, s * 2, s * 2);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - s + 1, cy - s + 1, Math.max(2, Math.floor(s * 0.7)), Math.max(2, Math.floor(s * 0.7)));

  ctx.restore();
}

interface PixelSpritePreviewProps {
  characterId: PixelCharacterId;
  size?: number;
  isLightTheme?: boolean;
  animated?: boolean;
  className?: string;
}

const WALK_SEQUENCE = [0, 1, 2, 1];

export const PixelSpritePreview: React.FC<PixelSpritePreviewProps> = ({
  characterId,
  size = 36,
  isLightTheme = false,
  animated = true,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const char = getPixelCharacter(characterId);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let step = 0;
    const pixelSize = Math.max(2, Math.floor(size / 13));

    const render = () => {
      ctx.clearRect(0, 0, size, size);
      const frameIndex = WALK_SEQUENCE[step % WALK_SEQUENCE.length] ?? 0;
      drawPixelSprite(ctx, char, frameIndex, size / 2, size / 2, pixelSize, false, isLightTheme);
    };

    render();
    if (!animated) return;

    const id = window.setInterval(() => {
      step = (step + 1) % WALK_SEQUENCE.length;
      render();
    }, 240);

    return () => window.clearInterval(id);
  }, [characterId, size, isLightTheme, animated]);

  return React.createElement('canvas', {
    ref: canvasRef,
    width: size,
    height: size,
    style: { width: size, height: size },
    className: `pixel-art block ${className}`,
  });
};
