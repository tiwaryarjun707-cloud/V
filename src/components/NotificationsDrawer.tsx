import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Check, Trash2, X } from 'lucide-react';
import type { AppTheme, NotificationItem } from '../types/vplatform';
import { formatRelativeTime } from '../utils/vlogic';

interface NotificationsDrawerProps {
  open: boolean;
  theme: AppTheme;
  items: NotificationItem[];
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDelete: (id: string) => void;
}

export function NotificationsDrawer({
  open,
  theme,
  items,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onDelete,
}: NotificationsDrawerProps) {
  const isRoyal = theme === 'royal';
  const unreadCount = items.filter((i) => !i.read).length;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/62"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Notifications"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className={`fixed top-0 right-0 bottom-0 z-50 w-full max-w-md flex flex-col border-l shadow-2xl ${
              isRoyal
                ? 'bg-[#faf8f3] border-amber-500/25 text-[#1a1712]'
                : 'bg-[#131830] border-indigo-400/25 text-slate-100'
            }`}
          >
            <div
              className={`flex items-center justify-between px-6 py-5 border-b ${
                isRoyal ? 'border-amber-500/20' : 'border-indigo-400/20'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Bell className={`w-4 h-4 ${isRoyal ? 'text-amber-700' : 'text-sky-400'}`} />
                <h2 className="text-base font-semibold tracking-tight">
                  Notifications
                  {unreadCount > 0 && (
                    <span className={`ml-2 text-xs font-medium tabular-nums ${isRoyal ? 'text-amber-700' : 'text-pink-400'}`}>
                      ({unreadCount} unread)
                    </span>
                  )}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className={`text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      isRoyal ? 'text-amber-800 hover:bg-amber-500/10' : 'text-blue-300 hover:bg-blue-500/10'
                    }`}
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close notifications"
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isRoyal ? 'hover:bg-amber-900/10 text-stone-600' : 'hover:bg-white/10 text-slate-300'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 py-16">
                  <Bell className={`w-8 h-8 mb-3 opacity-35 ${isRoyal ? 'text-amber-700' : 'text-blue-400'}`} />
                  <p className="text-sm font-medium mb-1">All caught up</p>
                  <p className={`text-xs ${isRoyal ? 'text-stone-500' : 'text-slate-400'}`}>
                    New messages, security alerts, and royal dispatches appear here.
                  </p>
                </div>
              ) : (
                items.map((item) => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 40 }}
                    className={`rounded-2xl p-4 border transition-colors ${
                      isRoyal
                        ? item.read
                          ? 'bg-white/60 border-amber-500/15'
                          : 'bg-white border-amber-500/40 shadow-sm'
                        : item.read
                        ? 'bg-indigo-950/45 border-indigo-400/15'
                        : 'bg-violet-500/15 border-violet-400/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-snug">{item.title}</p>
                        <p className={`text-xs mt-1 leading-relaxed ${isRoyal ? 'text-stone-600' : 'text-indigo-100/80'}`}>
                          {item.body}
                        </p>
                        <p className={`text-[11px] mt-2 tabular-nums ${isRoyal ? 'text-stone-400' : 'text-indigo-200/60'}`}>
                          {item.category} · {formatRelativeTime(item.createdAtMs)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {!item.read && (
                          <button
                            type="button"
                            onClick={() => onMarkRead(item.id)}
                            aria-label={`Mark "${item.title}" as read`}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              isRoyal ? 'hover:bg-amber-500/15 text-amber-800' : 'hover:bg-blue-500/15 text-blue-300'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDelete(item.id)}
                          aria-label={`Delete "${item.title}"`}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            isRoyal ? 'hover:bg-red-500/10 text-stone-500 hover:text-red-700' : 'hover:bg-red-500/15 text-slate-400 hover:text-red-300'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
