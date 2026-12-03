import React, { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import { useSettings, type PixelCharacterId } from '../../context/SettingsContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { useApi } from '../../hooks/useApi';
import { PIXEL_CHARACTERS, PixelSpritePreview } from '../ui/PixelCanvas/pixelSprites';
import { UserAvatarPreview } from '../ui/PixelCanvas/UserAvatarPreview';
import { Check, GitBranch, LogOut, PlugZap, UserCheck } from 'lucide-react';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectCount: number;
  onOpenSettingsTab?: (tab: 'profile' | 'theme' | 'character' | 'mcp' | 'appearance') => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  projectCount,
  onOpenSettingsTab,
}) => {
  const { userProfile, updateUserProfile, mcpStatus } = useSettings();
  const { isPixelWhite } = useTheme();
  const toast = useToast();
  const api = useApi();

  const [displayName, setDisplayName] = useState(userProfile.displayName);
  const [handle, setHandle] = useState(userProfile.handle);
  const [role, setRole] = useState(userProfile.role);
  const [bio, setBio] = useState(userProfile.bio);
  const [avatarId, setAvatarId] = useState<PixelCharacterId>(userProfile.avatarId);

  const [ghConnected, setGhConnected] = useState(false);
  const [ghUser, setGhUser] = useState<any>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDisplayName(userProfile.displayName);
    setHandle(userProfile.handle);
    setRole(userProfile.role);
    setBio(userProfile.bio);
    setAvatarId(userProfile.avatarId);

    void api
      .githubStatus()
      .then((status) => {
        setGhConnected(Boolean(status.connected));
        setGhUser(status.user || null);
      })
      .catch(() => {
        setGhConnected(false);
      });
  }, [isOpen, userProfile, api]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile({
      displayName: displayName.trim() || 'Akasha Builder',
      handle: handle.trim() || '@builder',
      role: role.trim() || 'Full-Stack Architect',
      bio: bio.trim(),
      avatarId,
    });
    toast.success('Profile updated');
    onClose();
  };

  const handleDisconnectGithub = async () => {
    try {
      await api.githubDisconnect();
      setGhConnected(false);
      setGhUser(null);
      toast.info('GitHub account disconnected');
    } catch {
      toast.error('Failed to disconnect GitHub');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Workspace Profile" size="lg" width="560px">
      <form onSubmit={handleSave} className="space-y-4">
        {/* Top Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl pixel-surface animate-pixel-enter">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-xl bg-[#e4e4de] dark:bg-[#08080a] border-2 border-[#18181b] dark:border-white/15 flex items-center justify-center shrink-0">
              <UserAvatarPreview
                avatarId={avatarId}
                customAvatar={userProfile.customAvatar}
                size={42}
                isLightTheme={isPixelWhite}
                animated
              />
            </div>
            <div>
              <div className="text-sm font-bold text-[#111114] dark:text-white">
                {displayName || 'Akasha Builder'}
              </div>
              <div className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
                {handle || '@builder'} · {role || 'Architect'}
              </div>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-black/10 dark:bg-white/10 text-[#111114] dark:text-neutral-200">
                  {projectCount} {projectCount === 1 ? 'Project' : 'Projects'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border ${
                    mcpStatus.status === 'connected'
                      ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-600/35'
                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-600/35'
                  }`}
                >
                  MCP: {mcpStatus.status === 'connected' ? `${mcpStatus.tools.length} TOOLS` : 'READY'}
                </span>
              </div>
            </div>
          </div>

          {onOpenSettingsTab && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettingsTab('theme');
              }}
              className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#111114] text-[#f5f5f0] dark:bg-white dark:text-[#08080a] pixel-interactive cursor-pointer shrink-0"
            >
              Theme &amp; Cards
            </button>
          )}
        </div>

        {/* Avatar Picker */}
        <div className="space-y-2">
          <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
            8-Bit Avatar
          </label>
          <div className="grid grid-cols-5 gap-2">
            {PIXEL_CHARACTERS.map((char) => {
              const selected = avatarId === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => setAvatarId(char.id)}
                  className={`p-2 rounded-xl border-2 flex flex-col items-center gap-1.5 pixel-interactive cursor-pointer ${
                    selected
                      ? 'bg-black/10 dark:bg-white/15 border-[#18181b] dark:border-white shadow-sm'
                      : 'bg-transparent border-black/20 dark:border-white/15 hover:border-[#18181b] dark:hover:border-white/30'
                  }`}
                >
                  <PixelSpritePreview
                    characterId={char.id}
                    size={30}
                    isLightTheme={isPixelWhite}
                    animated={selected}
                  />
                  <span className="text-[10px] font-semibold text-[#111114] dark:text-neutral-200 truncate w-full text-center">
                    {char.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Profile Form Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#08080a] border-2 border-[#18181b]/40 dark:border-white/15 text-xs font-medium text-[#111114] dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
              Handle
            </label>
            <input
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#08080a] border-2 border-[#18181b]/40 dark:border-white/15 text-xs font-mono text-[#111114] dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
              Role
            </label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#08080a] border-2 border-[#18181b]/40 dark:border-white/15 text-xs text-[#111114] dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
              Bio
            </label>
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#08080a] border-2 border-[#18181b]/40 dark:border-white/15 text-xs text-[#111114] dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>
        </div>

        {/* Connections Summary (GitHub + MCP) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-[#18181b]/30 dark:border-white/15 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <GitBranch className="w-4 h-4 text-neutral-600 dark:text-neutral-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#111114] dark:text-white truncate">
                  {ghConnected && ghUser ? `@${ghUser.login}` : 'GitHub'}
                </div>
                <div className="text-[10px] text-neutral-600 dark:text-neutral-400">
                  {ghConnected ? 'OAuth Connected' : 'Not connected'}
                </div>
              </div>
            </div>
            {ghConnected ? (
              <button
                type="button"
                onClick={handleDisconnectGithub}
                className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                title="Disconnect GitHub"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const w = 600;
                  const h = 700;
                  const left = window.screen.width / 2 - w / 2;
                  const top = window.screen.height / 2 - h / 2;
                  window.open(
                    '/api/github/login',
                    'github-oauth',
                    `width=${w},height=${h},top=${top},left=${left}`
                  );
                }}
                className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-[#111114] text-white dark:bg-white dark:text-[#08080a] cursor-pointer"
              >
                Connect
              </button>
            )}
          </div>

          <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-[#18181b]/30 dark:border-white/15 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <PlugZap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#111114] dark:text-white truncate">
                  MCP Agent Bridge
                </div>
                <div className="text-[10px] text-neutral-600 dark:text-neutral-400">
                  {mcpStatus.status === 'connected'
                    ? `${mcpStatus.tools.length} tools verified`
                    : 'Built-in stdio ready'}
                </div>
              </div>
            </div>
            {onOpenSettingsTab && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettingsTab('mcp');
                }}
                className="px-2.5 py-1 rounded-md text-[10px] font-semibold border border-[#18181b]/30 dark:border-white/15 text-[#111114] dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                Test
              </button>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-black/15 dark:border-white/10">
          <div className="flex items-center gap-1.5 text-[10px] font-mono text-neutral-600 dark:text-neutral-400">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Saved locally</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-[#111114] text-white dark:bg-white dark:text-[#08080a] pixel-interactive cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save Profile</span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default ProfileModal;
