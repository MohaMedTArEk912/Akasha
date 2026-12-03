import React, { useEffect, useRef } from 'react';
import type { CustomPixelAvatar, PixelCharacterId } from '../../../context/SettingsContext';
import { drawPixelSprite, getPixelCharacter } from './pixelSprites';

export interface UserAvatarPreviewProps {
  avatarId: PixelCharacterId;
  customAvatar?: CustomPixelAvatar | null;
  size?: number;
  isLightTheme?: boolean;
  animated?: boolean;
  talking?: boolean;
  flipX?: boolean;
  className?: string;
}

const WALK_SEQUENCE = [0, 1, 2, 1];
const TALK_SEQUENCE = [1, 3, 2, 3];

export const UserAvatarPreview: React.FC<UserAvatarPreviewProps> = ({
  avatarId,
  customAvatar,
  size = 36,
  isLightTheme = false,
  animated = true,
  talking = false,
  flipX = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    const hasCustom =
      Boolean(customAvatar) &&
      Array.isArray(customAvatar?.pixels) &&
      customAvatar!.pixels.length === 144;
    const presetChar = getPixelCharacter(avatarId);

    let tick = 0;

    const renderFrame = () => {
      ctx.clearRect(0, 0, size, size);

      if (hasCustom && customAvatar) {
        const grid = 12;
        const unit = Math.max(1, size / 14);
        const total = grid * unit;
        const offsetX = (size - total) / 2;
        const bobY = talking
          ? tick % 2 === 1
            ? -Math.max(1.5, unit * 0.9)
            : 0
          : animated && tick % 4 === 1
          ? -Math.max(1, unit * 0.45)
          : 0;
        const offsetY = (size - total) / 2 + bobY;

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        for (let r = 0; r < grid; r++) {
          for (let c = 0; c < grid; c++) {
            const col = customAvatar.pixels[r * grid + c];
            if (!col) continue;
            const drawCol = flipX ? grid - 1 - c : c;
            ctx.fillStyle = col;
            ctx.fillRect(
              Math.floor(offsetX + drawCol * unit),
              Math.floor(offsetY + r * unit),
              Math.ceil(unit),
              Math.ceil(unit)
            );
          }
        }

        // Animated mouth-open pixel + speaking sparkle while talking
        if (talking && tick % 2 === 1) {
          ctx.fillStyle = isLightTheme ? '#0f766e' : '#00f5d4';
          const mouthCol = flipX ? 5 : 6;
          ctx.fillRect(
            Math.floor(offsetX + mouthCol * unit),
            Math.floor(offsetY + 6 * unit),
            Math.ceil(unit),
            Math.ceil(unit)
          );
          const sparkCol = flipX ? 0 : 11;
          ctx.fillStyle = '#ffbe0b';
          ctx.fillRect(
            Math.floor(offsetX + sparkCol * unit),
            Math.floor(offsetY + unit),
            Math.max(2, Math.floor(unit)),
            Math.max(2, Math.floor(unit))
          );
        }
        ctx.restore();
      } else {
        const pixelSize = Math.max(2, Math.floor(size / 13));
        const seq = talking ? TALK_SEQUENCE : WALK_SEQUENCE;
        const frameIndex = talking || animated ? (seq[tick % seq.length] ?? 1) : 1;
        const hopY = talking && tick % 2 === 1 ? -Math.max(1.5, size * 0.06) : 0;
        drawPixelSprite(
          ctx,
          presetChar,
          frameIndex,
          size / 2,
          size / 2 + hopY,
          pixelSize,
          flipX,
          isLightTheme
        );
      }
    };

    renderFrame();
    if (!animated && !talking) return;

    const intervalMs = talking ? 160 : 260;
    const id = window.setInterval(() => {
      tick += 1;
      renderFrame();
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [avatarId, customAvatar, size, isLightTheme, animated, talking, flipX]);

  return React.createElement('canvas', {
    ref: canvasRef,
    width: size,
    height: size,
    style: { width: size, height: size },
    className: `pixel-art block ${className}`,
  });
};

export default UserAvatarPreview;
