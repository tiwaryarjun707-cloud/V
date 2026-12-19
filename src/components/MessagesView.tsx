import { useState } from 'react';
import { Crown, Lock, Send, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppTheme, ChannelId, ChatMessage, RoyalBroadcast } from '../types/vplatform';
import { canAccessChannel, formatRelativeTime, validateMessageBody } from '../utils/vlogic';
import { FounderCrownLogo, FounderVerifiedTick } from './FounderBadge';

interface MessagesViewProps {
  theme: AppTheme;
  user: User | null;
  isPremium: boolean;
  isFounder?: boolean;
  activeChannel: ChannelId;
  messages: ChatMessage[];
  broadcasts: RoyalBroadcast[];
  onChannelChange: (channel: ChannelId) => void;
  onSendMessage: (body: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onSendBroadcast: (message: string) => Promise<{ ok: boolean; error?: string }>;
  onSignIn: () => Promise<void>;
  onOpenActivation: () => void;
  onOpenApply: () => void;
}

const CHANNELS: { id: ChannelId; label: string; description: string; colorClass: string; activeLocalClass: string; royalOnly?: boolean }[] = [
  {
    id: 'global',
    label: 'General',
    description: 'Open conversation for everyone',
    colorClass: 'bg-sky-500',
    activeLocalClass: 'bg-sky-500/18 text-white border border-sky-400/50',
  },
  {
    id: 'design-lab',
    label: 'Design',
    description: 'Ideas, feedback, and updates',
    colorClass: 'bg-emerald-400',
    activeLocalClass: 'bg-emerald-500/18 text-white border border-emerald-400/50',
  },
  {
    id: 'royal-lounge',
    label: 'Royal Lounge',
    description: 'V Premium members only',
    colorClass: 'bg-amber-400',
    activeLocalClass: 'bg-amber-500/18 text-amber-100 border border-amber-400/50',
    royalOnly: true,
  },
];

const AVATAR_COLORS = [
  'bg-sky-500 text-white',
  'bg-violet-500 text-white',
  'bg-emerald-500 text-white',
  'bg-pink-500 text-white',
  'bg-amber-500 text-stone-950',
];

function getAvatarColor(name: string): string {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

export function MessagesView({
  theme,
  user,
  isPremium,
  isFounder = false,
  activeChannel,
  messages,
  broadcasts,
  onChannelChange,
  onSendMessage,
  onDeleteMessage,
  onSendBroadcast,
  onSignIn,
  onOpenActivation,
  onOpenApply,
}: MessagesViewProps) {
  const isRoyal = theme === 'royal';
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);

  const [broadcastDraft, setBroadcastDraft] = useState('');
  const [broadcastError, setBroadcastError] = useState<string | null>(null);
  const [broadcastSending, setBroadcastSending] = useState(false);

  const channelMeta = CHANNELS.find((c) => c.id === activeChannel) || CHANNELS[0];
  const hasChannelAccess = canAccessChannel(activeChannel, isPremium);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setInputError(null);
    const check = validateMessageBody(draft);
    if (!check.valid) {
      setInputError(check.error || 'Please enter a message.');
      return;
    }
    if (!user) {
      setInputError('Sign in with Google to send messages.');
      return;
    }
    setSending(true);
    try {
      await onSendMessage(check.cleaned);
      setDraft('');
    } catch {
      setInputError('Could not send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setBroadcastError(null);
    if (!isPremium) {
      onOpenActivation();
      return;
    }
    if (broadcastDraft.trim().length < 2) {
      setBroadcastError('Enter at least 2 characters.');
      return;
    }
    setBroadcastSending(true);
    try {
      const res = await onSendBroadcast(broadcastDraft.trim());
      if (res.ok) {
        setBroadcastDraft('');
      } else {
        setBroadcastError(res.error || 'Could not send announcement.');
      }
    } finally {
      setBroadcastSending(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-6">
      <div className="grid lg:grid-cols-12 gap-5 min-h-[calc(100vh-124px)]">
        {/* Channel Sidebar */}
        <aside className={`lg:col-span-3 rounded-xl p-4 flex flex-col gap-5 ${isRoyal ? 'royal-card' : 'local-card'}`}>
          <div>
            <h2 className={`text-sm font-semibold mb-1 ${isRoyal ? '' : 'text-sky-300'}`}>Channels</h2>
            <p className={`text-xs ${isRoyal ? 'text-stone-500' : 'text-indigo-200/70'}`}>
              {user ? 'Synced with Firestore' : 'Sign in to post messages'}
            </p>
          </div>

          <div className="space-y-1.5">
            {CHANNELS.map((ch) => {
              const active = ch.id === activeChannel;
              const locked = Boolean(ch.royalOnly && !isPremium);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onChannelChange(ch.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg transition-colors cursor-pointer ${
                    active
                      ? isRoyal
                        ? 'bg-amber-50 text-[#1c1917] border border-amber-300/70'
                        : ch.activeLocalClass
                      : isRoyal
                      ? 'text-stone-700 hover:bg-stone-100 border border-transparent'
                      : 'text-slate-200 hover:bg-white/8 border border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium truncate inline-flex items-center gap-2">
                      {!isRoyal && <span className={`w-2 h-2 rounded-sm ${ch.colorClass}`} aria-hidden="true" />}
                      <span>#{ch.label}</span>
                    </span>
                    {ch.royalOnly && (
                      locked ? (
                        <Lock className={`w-3.5 h-3.5 shrink-0 ${isRoyal ? 'text-stone-400' : 'text-amber-300/80'}`} />
                      ) : (
                        <Crown className="w-3.5 h-3.5 shrink-0 text-[#b08a2e]" />
                      )
                    )}
                  </div>
                  <p className={`text-[11px] mt-0.5 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/65'}`}>
                    {ch.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Announcements / Royal Broadcasts */}
          <div className={`mt-auto pt-4 border-t ${isRoyal ? 'border-stone-200' : 'border-indigo-400/20'}`}>
            <div className="flex items-center gap-1.5 mb-2.5">
              <Crown className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              <span className="text-xs font-semibold">Royal Announcements</span>
            </div>
            <div className="space-y-2 max-h-36 overflow-y-auto mb-3 pr-1">
              {broadcasts.slice(0, 3).map((item) => {
                const isFounderBroadcast = Boolean(item.isFounder);
                const displaySender = isFounderBroadcast
                  ? item.senderName.replace(/\s*\(Supreme Founder\)\s*/g, '').trim() || 'Supreme Founder'
                  : item.senderName;
                return (
                  <p key={item.id} className={`text-xs leading-relaxed ${isRoyal ? 'text-stone-600' : 'text-indigo-100/80'}`}>
                    <span className={`font-semibold inline-flex items-center gap-1 align-middle mr-1 ${isRoyal ? 'text-stone-900' : 'text-amber-300'}`}>
                      {isFounderBroadcast && <FounderCrownLogo className="w-3.5 h-3.5 shrink-0" />}
                      <span>{displaySender}</span>
                      {isFounderBroadcast && <FounderVerifiedTick className="w-3.5 h-3.5" />}
                      <span>:</span>
                    </span>
                    {item.message}
                  </p>
                );
              })}
            </div>
            <form onSubmit={handleBroadcast} className="space-y-2">
              <input
                type="text"
                value={broadcastDraft}
                onChange={(e) => {
                  setBroadcastDraft(e.target.value);
                  if (broadcastError) setBroadcastError(null);
                }}
                disabled={!isPremium || broadcastSending}
                placeholder={isPremium ? 'Post announcement…' : 'V Premium only'}
                className={`w-full rounded-lg px-3 py-2 text-xs border focus:outline-none disabled:opacity-55 ${
                  isRoyal
                    ? 'bg-white border-stone-300 focus:border-[#b08a2e] text-stone-900'
                    : 'bg-[#0e1226] border-indigo-400/30 focus:border-violet-400 text-white'
                }`}
              />
              {broadcastError && <p className="text-[11px] text-rose-400">{broadcastError}</p>}
              <button
                type="submit"
                disabled={broadcastSending}
                className="royal-btn w-full py-2 rounded-lg text-xs font-medium cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                {isPremium ? (
                  <span>{broadcastSending ? 'Posting…' : 'Post'}</span>
                ) : (
                  <>
                    <Lock className="w-3 h-3" />
                    <span>Unlock</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </aside>

        {/* Main Chat Area */}
        <section className={`lg:col-span-9 rounded-xl flex flex-col overflow-hidden ${isRoyal ? 'royal-card' : 'local-card'}`}>
          <div className={`px-5 py-3.5 border-b flex items-center justify-between gap-4 ${isRoyal ? 'border-stone-200' : 'border-indigo-400/20 bg-gradient-to-r from-sky-500/10 via-violet-500/10 to-pink-500/10'}`}>
            <div>
              <h1 className="text-base font-semibold">#{channelMeta.label}</h1>
              <p className={`text-xs ${isRoyal ? 'text-stone-500' : 'text-indigo-200/75'}`}>
                {channelMeta.description}
              </p>
            </div>
            {!user && (
              <button
                type="button"
                onClick={onSignIn}
                className={`px-4 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                  isRoyal ? 'royal-btn' : 'local-btn'
                }`}
              >
                Sign In to Chat
              </button>
            )}
          </div>

          {!hasChannelAccess ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-10">
              <Lock className={`w-8 h-8 mb-3 ${isRoyal ? 'text-stone-400' : 'text-amber-300'}`} />
              <h2 className="text-lg font-semibold mb-1.5">Royal Lounge is locked</h2>
              <p className={`text-sm max-w-sm mb-5 ${isRoyal ? 'text-stone-600' : 'text-indigo-100/75'}`}>
                Apply for Supreme Founder approval or activate a verified code to unlock the private Royal Lounge.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenApply}
                  className="gold-luxury-btn px-5 py-2.5 rounded-xl text-xs cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Apply for Premium</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenActivation}
                  className={`px-4 py-2.5 rounded-xl text-xs font-medium border cursor-pointer ${
                    isRoyal
                      ? 'border-stone-300 text-stone-700 hover:bg-stone-100'
                      : 'border-amber-400/35 text-amber-200 hover:bg-amber-500/10'
                  }`}
                >
                  Activate Code
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-5 space-y-4 max-h-[520px]">
                {messages.length === 0 ? (
                  <p className={`text-sm text-center py-20 ${isRoyal ? 'text-stone-500' : 'text-indigo-200/70'}`}>
                    No messages yet. Say hello below.
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isMine = user?.uid === msg.senderUid;
                    const isFounderMsg = isMine && isFounder;
                    const isGolden = msg.themeOrigin === 'royal' || isFounderMsg;
                    const initial = msg.senderName.trim()[0]?.toUpperCase() || 'V';
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-start gap-3 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}
                      >
                        <div className="relative shrink-0">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold ${
                              isGolden
                                ? 'bg-amber-400 text-stone-950'
                                : isRoyal
                                ? 'bg-stone-200 text-stone-700'
                                : getAvatarColor(msg.senderName)
                            }`}
                          >
                            {initial}
                          </div>
                          {isFounderMsg && (
                            <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-white p-[1px] shadow-sm">
                              <FounderVerifiedTick className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <div className={`flex flex-col max-w-[78%] ${isMine ? 'items-end' : 'items-start'}`}>
                          <div className={`flex items-center gap-1.5 mb-1 px-0.5 text-[11px] ${isRoyal ? 'text-stone-500' : 'text-indigo-200/70'}`}>
                            <span className="font-medium inline-flex items-center gap-1">
                              {isFounderMsg ? (
                                <FounderCrownLogo className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                isGolden && <Crown className="w-3 h-3 text-amber-400" aria-hidden="true" />
                              )}
                              <span>{msg.senderName}</span>
                              {isFounderMsg && <FounderVerifiedTick className="w-3.5 h-3.5" />}
                            </span>
                            <span>·</span>
                            <span className="tabular-nums">{formatRelativeTime(msg.createdAtMs)}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div
                              className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed border ${
                                isGolden
                                  ? isRoyal
                                    ? 'bg-amber-50 border-amber-300 text-stone-900'
                                    : 'bg-amber-400/15 border-amber-400/45 text-amber-50'
                                  : isMine
                                  ? isRoyal
                                    ? 'bg-[#1c1917] border-[#1c1917] text-white'
                                    : 'bg-gradient-to-r from-blue-600 to-violet-600 border-violet-400/40 text-white'
                                  : isRoyal
                                  ? 'bg-stone-100 border-stone-200 text-stone-900'
                                  : 'bg-[#202746] border-indigo-400/30 text-slate-50'
                              }`}
                            >
                              {msg.body}
                            </div>
                            {isMine && !msg.isDemo && (
                              <button
                                type="button"
                                onClick={() => onDeleteMessage(msg.id)}
                                aria-label="Delete message"
                                className={`p-1.5 rounded-lg opacity-55 hover:opacity-100 cursor-pointer ${
                                  isRoyal ? 'text-stone-500 hover:text-red-600' : 'text-indigo-200 hover:text-rose-400'
                                }`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleSend}
                className={`p-4 border-t ${isRoyal ? 'border-stone-200 bg-stone-50/70' : 'border-indigo-400/20 bg-[#141931]'}`}
              >
                <div className="flex items-center gap-2.5">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      if (inputError) setInputError(null);
                    }}
                    placeholder={
                      user ? `Message #${channelMeta.label}` : 'Sign in with Google to send messages'
                    }
                    className={`flex-1 rounded-lg px-4 py-2.5 text-sm border focus:outline-none ${
                      isRoyal
                        ? 'bg-white border-stone-300 focus:border-[#b08a2e] text-stone-900'
                        : 'bg-[#0e1226] border-indigo-400/35 focus:border-sky-400 text-white placeholder:text-indigo-200/45'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    aria-label="Send message"
                    className={`px-4 py-2.5 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                      isRoyal ? 'royal-btn' : 'local-btn'
                    }`}
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden sm:inline">{sending ? 'Sending…' : 'Send'}</span>
                  </button>
                </div>
                {inputError && <p className="text-xs text-rose-400 mt-1.5 px-1">{inputError}</p>}
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
