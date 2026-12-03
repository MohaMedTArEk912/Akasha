import type { PixelCharacterOption, PixelEmoteType } from './pixelSprites';
import {
  PIXEL_CHARACTERS,
  drawPixelEmoteBubble,
  drawPixelOrb,
  drawPixelSprite,
  getPixelCharacter,
} from './pixelSprites';
import type { PixelPathId } from '../../../context/SettingsContext';

export type SquadActivityKind =
  | 'patrol'
  | 'high-five'
  | 'pixel-pass'
  | 'chatting'
  | 'dance-party'
  | 'tag-chase'
  | 'nap'
  | 'fetch-coin';

export interface SquadBurstEvent {
  x: number;
  y: number;
  count: number;
  color: string;
}

interface AfterimagePoint {
  x: number;
  y: number;
  flipX: boolean;
  frame: number;
  alpha: number;
  color: string;
}

interface CollectibleCoin {
  id: number;
  x: number;
  y: number;
  age: number;
  claimedBy: number | null;
}

interface PassOrbState {
  active: boolean;
  fromIdx: number;
  toIdx: number;
  t: number;
  passesLeft: number;
  color: string;
}

interface SquadMember {
  id: number;
  char: PixelCharacterOption;
  x: number;
  y: number;
  vx: number;
  vy: number;
  jumpY: number;
  jumpVy: number;
  squashX: number;
  squashY: number;
  flipX: boolean;
  progress: number;
  speedMult: number;
  path: PixelPathId;
  state: SquadActivityKind;
  stateTimer: number;
  partnerIdx: number | null;
  targetX: number;
  targetY: number;
  emote: PixelEmoteType | null;
  emoteTimer: number;
  reactionTimer: number;
  afterimages: AfterimagePoint[];
  didMidAction: boolean;
}

const SQUAD_PATHS: PixelPathId[] = [
  'bottom-left-to-top-right',
  'bottom-to-top-wave',
  'perimeter',
  'left-to-right',
  'bottom-left-to-top',
];
const SQUAD_SPEEDS = [1.0, 0.88, 1.12, 0.95, 1.05];
const SQUAD_PHASES = [0.05, 0.36, 0.68, 0.21, 0.54];
const WALK_FRAMES = [0, 1, 2, 1];
const CHAT_EMOTES: PixelEmoteType[] = ['code', 'star', 'note', 'heart', 'bolt', 'question'];

export function computePatrolAnchor(
  path: PixelPathId,
  progress: number,
  width: number,
  height: number,
  pointer: { x: number; y: number; active: boolean },
  current: { x: number; y: number }
): { x: number; y: number; flipX: boolean; start: [number, number]; end: [number, number] } {
  const padX = 56;
  const padTop = 74;
  const padBottom = 74;
  const usableW = Math.max(140, width - padX * 2);
  const usableH = Math.max(140, height - padTop - padBottom);

  switch (path) {
    case 'bottom-left-to-top': {
      const x = 52 + Math.sin(progress * Math.PI * 6) * 14;
      const y = height - padBottom - progress * usableH;
      return { x, y, flipX: false, start: [52, height - padBottom], end: [52, padTop] };
    }
    case 'bottom-to-top-wave': {
      const x = padX + progress * usableW;
      const linearY = height - padBottom - progress * usableH;
      const waveY = Math.sin(progress * Math.PI * 4) * Math.min(60, usableH * 0.16);
      return { x, y: linearY + waveY, flipX: false, start: [padX, height - padBottom], end: [width - padX, padTop] };
    }
    case 'left-to-right': {
      const pingPong = progress < 0.5 ? progress * 2 : 2 - progress * 2;
      const x = padX + pingPong * usableW;
      const y = height - 74 + Math.abs(Math.sin(progress * Math.PI * 14)) * -8;
      return { x, y, flipX: progress >= 0.5, start: [padX, height - 74], end: [width - padX, height - 74] };
    }
    case 'perimeter': {
      const seg = progress * 4;
      if (seg < 1) {
        return { x: padX + seg * usableW, y: height - padBottom, flipX: false, start: [padX, height - padBottom], end: [width - padX, height - padBottom] };
      }
      if (seg < 2) {
        const t = seg - 1;
        return { x: width - padX, y: height - padBottom - t * usableH, flipX: true, start: [width - padX, height - padBottom], end: [width - padX, padTop] };
      }
      if (seg < 3) {
        const t = seg - 2;
        return { x: width - padX - t * usableW, y: padTop, flipX: true, start: [width - padX, padTop], end: [padX, padTop] };
      }
      const t = seg - 3;
      return { x: padX, y: padTop + t * usableH, flipX: false, start: [padX, padTop], end: [padX, height - padBottom] };
    }
    case 'follow-cursor': {
      const targetX = pointer.active ? pointer.x - 32 : width * 0.5;
      const targetY = pointer.active ? pointer.y + 28 : height * 0.5;
      return {
        x: current.x + (targetX - current.x) * 0.08,
        y: current.y + (targetY - current.y) * 0.08,
        flipX: targetX < current.x,
        start: [current.x, current.y],
        end: [targetX, targetY],
      };
    }
    case 'bottom-left-to-top-right':
    default: {
      const x = padX + progress * usableW;
      const y = height - padBottom - progress * usableH;
      return { x, y, flipX: false, start: [padX, height - padBottom], end: [width - padX, padTop] };
    }
  }
}

export class PixelSquadEngine {
  private members: SquadMember[] = [];
  private coins: CollectibleCoin[] = [];
  private nextCoinId = 1;
  private passOrb: PassOrbState = { active: false, fromIdx: 0, toIdx: 1, t: 0, passesLeft: 0, color: '#00f5d4' };
  private directorCooldown = 3.2;
  private hoverCheckCooldown = 0;

  constructor(width: number, height: number) {
    this.members = Array.from({ length: 5 }, (_, idx) => ({
      id: idx,
      char: PIXEL_CHARACTERS[idx % PIXEL_CHARACTERS.length]!,
      x: 70 + ((width - 140) * idx) / 4,
      y: height - 90 - idx * 36,
      vx: 0,
      vy: 0,
      jumpY: 0,
      jumpVy: 0,
      squashX: 1,
      squashY: 1,
      flipX: idx % 2 === 1,
      progress: SQUAD_PHASES[idx] ?? 0,
      speedMult: SQUAD_SPEEDS[idx] ?? 1.0,
      path: SQUAD_PATHS[idx % SQUAD_PATHS.length]!,
      state: 'patrol',
      stateTimer: 0,
      partnerIdx: null,
      targetX: 100,
      targetY: 100,
      emote: null,
      emoteTimer: 0,
      reactionTimer: 0,
      afterimages: [],
      didMidAction: false,
    }));
  }

  private clampPos(x: number, y: number, width: number, height: number): { x: number; y: number } {
    return {
      x: Math.max(48, Math.min(width - 48, x)),
      y: Math.max(70, Math.min(height - 72, y)),
    };
  }

  private triggerJump(m: SquadMember, power = 210, emote?: PixelEmoteType): void {
    m.jumpVy = -power;
    m.squashX = 0.84;
    m.squashY = 1.18;
    m.reactionTimer = Math.max(m.reactionTimer, 0.45);
    if (emote) {
      m.emote = emote;
      m.emoteTimer = 1.6;
    }
  }

  public onPointerDown(
    x: number,
    y: number,
    width: number,
    height: number,
    activeCount: number,
    activitiesEnabled: boolean
  ): void {
    const safe = this.clampPos(x, y, width, height);
    const active = this.members.slice(0, activeCount);

    // Clicking near a napping buddy wakes them playfully
    for (const m of active) {
      if (Math.hypot(m.x - safe.x, m.y - safe.y) < 72 && m.state === 'nap') {
        m.state = 'patrol';
        m.stateTimer = 0;
        this.triggerJump(m, 220, 'exclaim');
      }
    }

    if (!activitiesEnabled || activeCount < 1) return;

    // Drop a collectible 8-bit coin if under cap (max 3 active coins)
    if (this.coins.length >= 3) {
      this.coins.shift();
    }
    const coinId = this.nextCoinId++;
    this.coins.push({ id: coinId, x: safe.x, y: safe.y, age: 0, claimedBy: null });

    // Assign nearest available patrol/chat member to fetch it
    let best: SquadMember | null = null;
    let bestDist = Infinity;
    for (const m of active) {
      if (m.state === 'patrol' || m.state === 'nap') {
        const d = Math.hypot(m.x - safe.x, m.y - safe.y);
        if (d < bestDist) {
          bestDist = d;
          best = m;
        }
      }
    }
    if (best) {
      const targetCoin = this.coins[this.coins.length - 1]!;
      targetCoin.claimedBy = best.id;
      best.state = 'fetch-coin';
      best.stateTimer = 4.2;
      best.targetX = safe.x;
      best.targetY = safe.y;
      best.emote = 'exclaim';
      best.emoteTimer = 1.1;
    }
  }

  public onDanceParty(width: number, height: number, activeCount: number): SquadBurstEvent[] {
    const count = Math.max(1, Math.min(5, activeCount));
    const centerX = width * 0.5;
    const baseY = Math.max(130, Math.min(height - 96, height * 0.72));
    const spacing = Math.min(110, Math.max(66, (width - 140) / Math.max(1, count)));
    const bursts: SquadBurstEvent[] = [];

    for (let i = 0; i < count; i++) {
      const m = this.members[i]!;
      const offsetX = (i - (count - 1) / 2) * spacing;
      m.state = 'dance-party';
      m.stateTimer = 5.4;
      m.partnerIdx = null;
      m.targetX = centerX + offsetX;
      m.targetY = baseY;
      this.triggerJump(m, 230, i % 2 === 0 ? 'note' : 'star');
      m.reactionTimer = 2.0;
      bursts.push({ x: m.x, y: m.y, count: 8, color: m.char.accent });
    }
    this.passOrb.active = false;
    return bursts;
  }

  public onAgentActivity(activeCount: number): SquadBurstEvent[] {
    const count = Math.max(1, Math.min(5, activeCount));
    const bursts: SquadBurstEvent[] = [];
    for (let i = 0; i < count; i++) {
      const m = this.members[i]!;
      this.triggerJump(m, 250, i === 0 ? 'bolt' : i % 2 === 0 ? 'star' : 'heart');
      m.reactionTimer = 1.35;
      bursts.push({ x: m.x, y: m.y, count: 10, color: m.char.accent });
    }
    return bursts;
  }

  public onTypingPulse(activeCount: number): void {
    const count = Math.max(1, Math.min(5, activeCount));
    const idx = Math.floor(Math.random() * count);
    const m = this.members[idx];
    if (m && !m.emote && m.state === 'patrol') {
      m.emote = Math.random() > 0.4 ? 'code' : 'bolt';
      m.emoteTimer = 1.25;
    }
  }

  private launchGroupActivity(width: number, height: number, count: number): void {
    const free = this.members.slice(0, count).filter((m) => m.state === 'patrol');
    if (free.length === 0) return;

    // 1. Occasionally launch an all-squad Dance Party when >=3 free
    if (count >= 3 && free.length === count && Math.random() < 0.22) {
      this.onDanceParty(width, height, count);
      return;
    }

    // 2. Pair activities when at least 2 patrol buddies are free
    if (free.length >= 2) {
      const a = free[Math.floor(Math.random() * free.length)]!;
      const others = free.filter((m) => m.id !== a.id);
      const b = others[Math.floor(Math.random() * others.length)]!;
      const roll = Math.random();
      const midX = Math.max(120, Math.min(width - 120, (a.x + b.x) / 2));
      const midY = Math.max(110, Math.min(height - 105, (a.y + b.y) / 2));

      if (roll < 0.28) {
        // High-Five Duo
        a.state = 'high-five';
        b.state = 'high-five';
        a.partnerIdx = b.id;
        b.partnerIdx = a.id;
        a.stateTimer = 3.8;
        b.stateTimer = 3.8;
        a.targetX = midX - 34;
        a.targetY = midY;
        b.targetX = midX + 34;
        b.targetY = midY;
        a.didMidAction = false;
        b.didMidAction = false;
        a.emote = 'exclaim';
        a.emoteTimer = 1.1;
        return;
      }

      if (roll < 0.54) {
        // Pixel Pass Ball Toss
        a.state = 'pixel-pass';
        b.state = 'pixel-pass';
        a.partnerIdx = b.id;
        b.partnerIdx = a.id;
        a.stateTimer = 5.2;
        b.stateTimer = 5.2;
        const leftX = Math.max(110, midX - 95);
        const rightX = Math.min(width - 110, midX + 95);
        a.targetX = leftX;
        a.targetY = midY;
        b.targetX = rightX;
        b.targetY = midY;
        this.passOrb = {
          active: true,
          fromIdx: a.id,
          toIdx: b.id,
          t: 0,
          passesLeft: 4,
          color: a.char.accent,
        };
        a.emote = 'note';
        a.emoteTimer = 1.4;
        return;
      }

      if (roll < 0.78) {
        // Tag Chase
        a.state = 'tag-chase';
        b.state = 'tag-chase';
        a.partnerIdx = b.id; // a chases b
        b.partnerIdx = a.id;
        a.stateTimer = 4.4;
        b.stateTimer = 4.4;
        b.targetX = Math.max(90, Math.min(width - 90, midX + (Math.random() - 0.5) * 320));
        b.targetY = Math.max(100, Math.min(height - 100, midY + (Math.random() - 0.5) * 200));
        a.didMidAction = false;
        a.emote = 'bolt';
        b.emote = 'exclaim';
        a.emoteTimer = 1.2;
        b.emoteTimer = 1.2;
        return;
      }

      // Friendly Pixel Chatting
      a.state = 'chatting';
      b.state = 'chatting';
      a.partnerIdx = b.id;
      b.partnerIdx = a.id;
      a.stateTimer = 4.0;
      b.stateTimer = 4.0;
      a.targetX = midX - 38;
      a.targetY = midY;
      b.targetX = midX + 38;
      b.targetY = midY;
      a.didMidAction = false;
      b.didMidAction = false;
      a.emote = CHAT_EMOTES[Math.floor(Math.random() * CHAT_EMOTES.length)]!;
      a.emoteTimer = 1.8;
      return;
    }

    // 3. Single buddy solo nap or joyful hop
    const solo = free[0]!;
    if (Math.random() < 0.55) {
      solo.state = 'nap';
      solo.stateTimer = 4.5;
      solo.emote = 'zzz';
      solo.emoteTimer = 2.0;
    } else {
      this.triggerJump(solo, 210, 'star');
    }
  }

  public update(
    dt: number,
    now: number,
    width: number,
    height: number,
    pointer: { x: number; y: number; active: boolean },
    config: {
      enabled: boolean;
      character: PixelCharacterOption['id'];
      path: PixelPathId;
      speed: number;
      count: number;
      scale: number;
      activitiesEnabled: boolean;
      showGradientTrack: boolean;
    },
    reducedMotion: boolean
  ): { bursts: SquadBurstEvent[]; leadTrack: { start: [number, number]; end: [number, number]; visible: boolean } } {
    const bursts: SquadBurstEvent[] = [];
    const leadTrack = { start: [0, 0] as [number, number], end: [0, 0] as [number, number], visible: false };
    if (!config.enabled) return { bursts, leadTrack };

    const count = Math.min(5, Math.max(1, Number(config.count) || 3));
    const spriteScale = Math.min(7, Math.max(3, Number(config.scale) || 5));
    const speedFactor = reducedMotion ? 0.02 : 0.052 * (config.speed || 1);
    const leadIdx = Math.max(0, PIXEL_CHARACTERS.findIndex((c) => c.id === config.character));

    // Assign active roster identities & paths smoothly
    for (let i = 0; i < count; i++) {
      const m = this.members[i]!;
      m.char =
        i === 0
          ? getPixelCharacter(config.character)
          : PIXEL_CHARACTERS[(leadIdx + i) % PIXEL_CHARACTERS.length]!;
      m.path =
        i === 0
          ? config.path
          : config.path === 'follow-cursor'
          ? SQUAD_PATHS[i % SQUAD_PATHS.length]!
          : SQUAD_PATHS[(SQUAD_PATHS.indexOf(config.path) + i) % SQUAD_PATHS.length]!;
    }

    // Expire unclaimed old coins
    for (let i = this.coins.length - 1; i >= 0; i--) {
      this.coins[i]!.age += dt;
      if (this.coins[i]!.age > 9) {
        this.coins.splice(i, 1);
      }
    }

    // Activity Director
    if (config.activitiesEnabled && !reducedMotion) {
      this.directorCooldown -= dt;
      if (this.directorCooldown <= 0) {
        this.launchGroupActivity(width, height, count);
        this.directorCooldown = 4.2 + Math.random() * 2.8;
      }
    }

    // Hover curiosity check
    this.hoverCheckCooldown = Math.max(0, this.hoverCheckCooldown - dt);
    if (pointer.active && !reducedMotion && this.hoverCheckCooldown <= 0) {
      for (let i = 0; i < count; i++) {
        const m = this.members[i]!;
        if (m.state === 'patrol' && Math.hypot(pointer.x - m.x, pointer.y - m.y) < 58) {
          this.triggerJump(m, 165, Math.random() > 0.5 ? 'heart' : 'question');
          m.flipX = pointer.x < m.x;
          this.hoverCheckCooldown = 1.8;
          break;
        }
      }
    }

    // Update each active squad member
    for (let i = 0; i < count; i++) {
      const m = this.members[i]!;
      if (m.reactionTimer > 0) m.reactionTimer = Math.max(0, m.reactionTimer - dt);
      if (m.emoteTimer > 0) {
        m.emoteTimer = Math.max(0, m.emoteTimer - dt);
        if (m.emoteTimer === 0) m.emote = null;
      }

      // Gravity + Jump arc + Squash recovery
      if (m.jumpY < 0 || m.jumpVy < 0) {
        m.jumpVy += 720 * dt;
        m.jumpY += m.jumpVy * dt;
        if (m.jumpY >= 0) {
          m.jumpY = 0;
          m.jumpVy = 0;
          m.squashX = 1.18;
          m.squashY = 0.84;
        }
      }
      m.squashX += (1 - m.squashX) * Math.min(1, dt * 12);
      m.squashY += (1 - m.squashY) * Math.min(1, dt * 12);

      // Update pixel afterimages
      for (let a = m.afterimages.length - 1; a >= 0; a--) {
        m.afterimages[a]!.alpha -= dt * 2.8;
        if (m.afterimages[a]!.alpha <= 0) m.afterimages.splice(a, 1);
      }

      if (m.state !== 'patrol') {
        m.stateTimer -= dt;
        if (m.stateTimer <= 0) {
          if (m.state === 'pixel-pass') this.passOrb.active = false;
          m.state = 'patrol';
          m.partnerIdx = null;
          m.didMidAction = false;
        }
      }

      if (m.state === 'patrol') {
        m.progress = (m.progress + dt * speedFactor * m.speedMult) % 1;
        const anchor = computePatrolAnchor(m.path, m.progress, width, height, pointer, m);
        if (i === 0 && config.showGradientTrack && m.path !== 'follow-cursor') {
          leadTrack.start = anchor.start;
          leadTrack.end = anchor.end;
          leadTrack.visible = true;
        }
        const dx = anchor.x - m.x;
        const dy = anchor.y - m.y;
        m.vx = dx * 4.5;
        m.vy = dy * 4.5;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.flipX = Math.abs(dx) > 1.5 ? dx < 0 : anchor.flipX;
      } else if (m.state === 'fetch-coin') {
        const dx = m.targetX - m.x;
        const dy = m.targetY - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 14) {
          const rush = 240;
          m.x += (dx / dist) * rush * dt;
          m.y += (dy / dist) * rush * dt;
          m.flipX = dx < 0;
          if (Math.random() < 0.45) {
            m.afterimages.push({ x: m.x, y: m.y + m.jumpY, flipX: m.flipX, frame: 0, alpha: 0.42, color: m.char.accent });
          }
        } else {
          // Claim matching coin
          const cIdx = this.coins.findIndex((c) => c.claimedBy === m.id);
          if (cIdx !== -1) this.coins.splice(cIdx, 1);
          this.triggerJump(m, 230, 'plus1');
          bursts.push({ x: m.x, y: m.y, count: 10, color: '#ffbe0b' });
          m.state = 'patrol';
          m.stateTimer = 0;
        }
      } else if (m.state === 'high-five') {
        const partner = m.partnerIdx !== null ? this.members[m.partnerIdx] : null;
        const dx = m.targetX - m.x;
        const dy = m.targetY - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 10) {
          const speed = 185;
          m.x += (dx / dist) * speed * dt;
          m.y += (dy / dist) * speed * dt;
          m.flipX = dx < 0;
        } else if (partner) {
          m.flipX = partner.x < m.x;
          if (!m.didMidAction) {
            m.didMidAction = true;
            this.triggerJump(m, 240, m.id < partner.id ? 'heart' : 'star');
            if (m.id < partner.id) {
              bursts.push({ x: (m.x + partner.x) / 2, y: (m.y + partner.y) / 2 - spriteScale * 3, count: 12, color: '#ffbe0b' });
            }
          }
        }
      } else if (m.state === 'pixel-pass') {
        const partner = m.partnerIdx !== null ? this.members[m.partnerIdx] : null;
        const dx = m.targetX - m.x;
        const dy = m.targetY - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 10) {
          const speed = 175;
          m.x += (dx / dist) * speed * dt;
          m.y += (dy / dist) * speed * dt;
          m.flipX = dx < 0;
        } else if (partner) {
          m.flipX = partner.x < m.x;
        }
      } else if (m.state === 'chatting') {
        const partner = m.partnerIdx !== null ? this.members[m.partnerIdx] : null;
        const dx = m.targetX - m.x;
        const dy = m.targetY - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 10) {
          m.x += (dx / dist) * 140 * dt;
          m.y += (dy / dist) * 140 * dt;
          m.flipX = dx < 0;
        } else if (partner) {
          m.flipX = partner.x < m.x;
          if (!m.didMidAction && m.stateTimer < 2.2) {
            m.didMidAction = true;
            partner.emote = CHAT_EMOTES[Math.floor(Math.random() * CHAT_EMOTES.length)]!;
            partner.emoteTimer = 1.8;
            this.triggerJump(partner, 150);
          }
        }
      } else if (m.state === 'tag-chase') {
        const partner = m.partnerIdx !== null ? this.members[m.partnerIdx] : null;
        if (partner) {
          const isChaser = m.id < partner.id;
          if (isChaser) {
            const dx = partner.x - m.x;
            const dy = partner.y - m.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 32) {
              m.x += (dx / dist) * 235 * dt;
              m.y += (dy / dist) * 235 * dt;
              m.flipX = dx < 0;
              if (Math.random() < 0.5) {
                m.afterimages.push({ x: m.x, y: m.y + m.jumpY, flipX: m.flipX, frame: 2, alpha: 0.35, color: m.char.accent });
              }
            } else if (!m.didMidAction) {
              m.didMidAction = true;
              this.triggerJump(m, 210, 'star');
              this.triggerJump(partner, 220, 'heart');
              bursts.push({ x: (m.x + partner.x) / 2, y: m.y, count: 10, color: m.char.accent });
            }
          } else {
            const dx = m.targetX - m.x;
            const dy = m.targetY - m.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 18) {
              m.x += (dx / dist) * 195 * dt;
              m.y += (dy / dist) * 195 * dt;
              m.flipX = dx < 0;
            } else {
              m.targetX = Math.max(90, Math.min(width - 90, m.x + (Math.random() - 0.5) * 280));
              m.targetY = Math.max(100, Math.min(height - 100, m.y + (Math.random() - 0.5) * 200));
            }
          }
        }
      } else if (m.state === 'dance-party') {
        const dx = m.targetX - m.x;
        const dy = m.targetY - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 10) {
          m.x += (dx / dist) * 200 * dt;
          m.y += (dy / dist) * 200 * dt;
          m.flipX = dx < 0;
        } else {
          // Synchronized 8-bit rhythm dance + flip!
          m.flipX = Math.floor(now / 360 + i) % 2 === 0;
          if (m.jumpY === 0 && Math.floor((now + i * 120) / 520) !== Math.floor((now - dt * 1000 + i * 120) / 520)) {
            this.triggerJump(m, 165, i % 2 === 0 ? 'note' : 'star');
            if (Math.random() < 0.4) {
              bursts.push({ x: m.x, y: m.y - 12, count: 5, color: m.char.accent });
            }
          }
        }
      } else if (m.state === 'nap') {
        m.vx *= 0.85;
        m.vy *= 0.85;
        if (!m.emote) {
          m.emote = 'zzz';
          m.emoteTimer = 1.6;
        }
      }

      const clamped = this.clampPos(m.x, m.y, width, height);
      m.x = clamped.x;
      m.y = clamped.y;
    }

    // Update bouncing Pixel Pass Orb
    if (this.passOrb.active) {
      this.passOrb.t += dt * 1.45;
      if (this.passOrb.t >= 1) {
        const receiver = this.members[this.passOrb.toIdx];
        if (receiver) {
          this.triggerJump(receiver, 150, this.passOrb.passesLeft === 1 ? 'star' : undefined);
          bursts.push({ x: receiver.x, y: receiver.y - 10, count: 6, color: this.passOrb.color });
        }
        this.passOrb.passesLeft--;
        if (this.passOrb.passesLeft <= 0) {
          this.passOrb.active = false;
        } else {
          const prevFrom = this.passOrb.fromIdx;
          this.passOrb.fromIdx = this.passOrb.toIdx;
          this.passOrb.toIdx = prevFrom;
          this.passOrb.t = 0;
          this.passOrb.color = this.members[this.passOrb.fromIdx]?.char.accent || '#00f5d4';
        }
      }
    }

    return { bursts, leadTrack };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    now: number,
    config: { enabled: boolean; count: number; scale: number },
    isLightTheme: boolean,
    reducedMotion: boolean
  ): void {
    if (!config.enabled) return;
    const count = Math.min(5, Math.max(1, Number(config.count) || 3));
    const spriteScale = Math.min(7, Math.max(3, Number(config.scale) || 5));

    // Render dropped collectible click coins
    for (const c of this.coins) {
      const bob = Math.round(Math.sin(now * 0.008 + c.id) * 4);
      drawPixelOrb(ctx, c.x, c.y + bob, Math.max(4, spriteScale), '#ffbe0b', isLightTheme, true);
    }

    // Draw squad back-to-front by Y so depth looks natural
    const activeOrder = this.members
      .slice(0, count)
      .sort((a, b) => a.y - b.y);

    const walkStep = Math.floor(now / 170) % WALK_FRAMES.length;

    for (const m of activeOrder) {
      // 1. Afterimage dash ghosts
      for (const ghost of m.afterimages) {
        ctx.save();
        ctx.globalAlpha = ghost.alpha * 0.45;
        drawPixelSprite(ctx, m.char, ghost.frame, ghost.x, ghost.y, spriteScale, ghost.flipX, isLightTheme);
        ctx.restore();
      }

      // 2. Crisp elliptical pixel ground shadow (shrinks when jumping!)
      const jumpScale = Math.max(0.45, 1 + m.jumpY / 110);
      const shadowW = Math.round(spriteScale * 9 * jumpScale);
      const shadowH = Math.max(4, Math.round(spriteScale * 1.4));
      const footY = Math.round(m.y + spriteScale * 6);
      ctx.save();
      ctx.fillStyle = isLightTheme ? 'rgba(24, 24, 27, 0.25)' : 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(Math.round(m.x - shadowW / 2), footY, shadowW, shadowH);
      ctx.restore();

      // 3. Soft accent halo behind sprite
      const haloR = spriteScale * 12;
      const halo = ctx.createRadialGradient(m.x, m.y + m.jumpY, 3, m.x, m.y + m.jumpY, haloR);
      halo.addColorStop(0, `${m.char.accent}${isLightTheme ? '22' : '33'}`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(m.x, m.y + m.jumpY, haloR, 0, Math.PI * 2);
      ctx.fill();

      // 4. Sprite frame selection
      const isJumpingOrReacting = m.jumpY < -4 || m.reactionTimer > 0;
      const spriteFrame = isJumpingOrReacting
        ? 3
        : m.state === 'nap'
        ? 1
        : (WALK_FRAMES[walkStep] ?? 0);
      const idleBob =
        m.state === 'nap' || reducedMotion
          ? 0
          : Math.round(Math.sin(now * 0.008 + m.id * 1.5) * 2);

      drawPixelSprite(
        ctx,
        m.char,
        spriteFrame,
        m.x,
        m.y + m.jumpY + idleBob,
        spriteScale,
        m.flipX,
        isLightTheme,
        m.squashX,
        m.squashY
      );

      // 5. Floating 8-Bit Emote Speech Bubble above buddy's head
      if (m.emote && m.emoteTimer > 0) {
        const bubbleAlpha = Math.min(1, m.emoteTimer * 2);
        const bubbleY = m.y + m.jumpY - spriteScale * 7.5 + idleBob;
        drawPixelEmoteBubble(
          ctx,
          m.emote,
          m.x,
          bubbleY,
          Math.max(2, Math.floor(spriteScale * 0.65)),
          isLightTheme,
          bubbleAlpha
        );
      }
    }

    // Render Pixel Pass bouncing orb
    if (this.passOrb.active) {
      const a = this.members[this.passOrb.fromIdx];
      const b = this.members[this.passOrb.toIdx];
      if (a && b) {
        const t = this.passOrb.t;
        const ox = a.x + (b.x - a.x) * t;
        const arcHeight = Math.min(90, Math.hypot(b.x - a.x, b.y - a.y) * 0.45 + 24);
        const oy = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * arcHeight;
        drawPixelOrb(ctx, ox, oy, Math.max(4, spriteScale), this.passOrb.color, isLightTheme, false);
      }
    }
  }
}
