import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Bell,
  BookOpen,
  CalendarPlus,
  CheckCheck,
  LogIn,
  LogOut,
  MapPin,
  Plus,
  Recycle,
  User,
  UserCheck,
} from 'lucide-react';
import type { AuthUser } from '../types';
import { formatRelativeTime } from '../utils/formatters';

export type ActiveTab =
  | 'board'
  | 'spots'
  | 'recycle'
  | 'map'
  | 'articles'
  | 'profile'
  | 'notifications';

export interface NavNotificationItem {
  id: string;
  category: 'spot' | 'job' | 'recycle' | 'article';
  title: string;
  subtitle: string;
  timestamp?: string;
  onSelect: () => void;
}

interface NotificationProps {
  notifications?: NavNotificationItem[];
  readNotificationIds?: string[];
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: () => void;
  defaultLocationLabel?: string;
  locationFilterActive?: boolean;
  onToggleLocationFilter?: () => void;
}

interface QuickActions {
  onQuickReportSpot?: () => void;
  onQuickSellRecyclables?: () => void;
}

interface TopNavProps extends NotificationProps, QuickActions {
  activeTab: ActiveTab;
  currentUser: AuthUser | null;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenAuthModal: () => void;
  onLogout: () => void;
}

function CurvedCenterArch() {
  return (
    <svg
      viewBox="0 0 156 26"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute -top-[14px] left-1/2 -translate-x-1/2 w-[156px] h-[26px]"
    >
      <path
        d="M 0 26 L 0 14.5 C 34 14.5, 48 1, 78 1 C 108 1, 122 14.5, 156 14.5 L 156 26 Z"
        fill="#FFFFFF"
      />
      <path
        d="M 0 14.5 C 34 14.5, 48 1, 78 1 C 108 1, 122 14.5, 156 14.5"
        stroke="#DCE7CE"
        strokeWidth="1"
      />
    </svg>
  );
}

function NotificationCategoryIcon({ category }: { category: NavNotificationItem['category'] }) {
  if (category === 'job') {
    return <CalendarPlus className="w-4 h-4 text-[#28643E] shrink-0" aria-hidden="true" />;
  }
  if (category === 'recycle') {
    return <Recycle className="w-4 h-4 text-[#28643E] shrink-0" aria-hidden="true" />;
  }
  if (category === 'article') {
    return <BookOpen className="w-4 h-4 text-[#28643E] shrink-0" aria-hidden="true" />;
  }
  return <MapPin className="w-4 h-4 text-[#28643E] shrink-0" aria-hidden="true" />;
}

function NotificationsPopover({
  notifications,
  readNotificationIds,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  defaultLocationLabel,
  locationFilterActive,
  onToggleLocationFilter,
  onClose,
  className,
}: {
  notifications: NavNotificationItem[];
  readNotificationIds: string[];
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: () => void;
  defaultLocationLabel?: string;
  locationFilterActive?: boolean;
  onToggleLocationFilter?: () => void;
  onClose: () => void;
  className: string;
}) {
  const unreadCount = notifications.filter((n) => !readNotificationIds.includes(n.id)).length;

  return (
    <div
      role="dialog"
      aria-label="Notifications"
      className={`bg-white border border-[#DCE7CE] rounded-2xl shadow-xl overflow-hidden z-50 ${className}`}
    >
      <div className="px-4 py-3 border-b border-[#EEF4E5] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold text-[#111512]">Notifications</span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#EAF3DD] text-[#28643E] text-[10px] font-bold tabular-nums">
              {unreadCount} new
            </span>
          )}
        </div>
        {unreadCount > 0 && onMarkAllNotificationsRead && (
          <button
            type="button"
            onClick={onMarkAllNotificationsRead}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#28643E] hover:text-[#1F5132] cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {defaultLocationLabel && onToggleLocationFilter && (
        <div className="px-4 py-2 bg-[#F8FBF3] border-b border-[#EEF4E5] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#435141] min-w-0 truncate">
            <MapPin className="w-3 h-3 text-[#28643E] shrink-0" aria-hidden="true" />
            <span className="truncate">{defaultLocationLabel}</span>
          </span>
          <button
            type="button"
            onClick={onToggleLocationFilter}
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors cursor-pointer shrink-0 ${
              locationFilterActive
                ? 'bg-[#28643E] text-white'
                : 'bg-white text-[#4D5E4E] border border-[#C8D7B2] hover:bg-[#EAF3DD]'
            }`}
          >
            {locationFilterActive ? 'Area Only' : 'All Areas'}
          </button>
        </div>
      )}

      <div className="max-h-72 overflow-y-auto divide-y divide-[#EEF4E5]">
        {notifications.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-[#5E6B5C]">
            {locationFilterActive && defaultLocationLabel
              ? `No notifications found in ${defaultLocationLabel}.`
              : "You're all caught up. Activity on spots, cleanup jobs, and recyclables appears here."}
          </div>
        ) : (
          notifications.map((item) => {
            const isUnread = !readNotificationIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onMarkNotificationRead?.(item.id);
                  onClose();
                  item.onSelect();
                }}
                className={`w-full px-4 py-3 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                  isUnread ? 'bg-[#F8FBF3] hover:bg-[#EEF6E3]' : 'bg-white hover:bg-[#F9FCF5]'
                }`}
              >
                <div className="w-8 h-8 rounded-full bg-[#EAF3DD] flex items-center justify-center shrink-0 mt-0.5">
                  <NotificationCategoryIcon category={item.category} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`text-xs truncate ${
                        isUnread ? 'font-bold text-[#111512]' : 'font-semibold text-[#303B2F]'
                      }`}
                    >
                      {item.title}
                    </p>
                    {isUnread && (
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full bg-[#28643E] shrink-0"
                      />
                    )}
                  </div>
                  <p className="text-[11px] text-[#5E6B5C] line-clamp-2 mt-0.5">{item.subtitle}</p>
                  {item.timestamp && (
                    <p className="text-[10px] text-[#7B8C74] mt-1">
                      {formatRelativeTime(item.timestamp)}
                    </p>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export function TopNav({
  activeTab,
  currentUser,
  onSelectTab,
  onOpenAuthModal,
  onLogout,
  notifications = [],
  readNotificationIds = [],
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  defaultLocationLabel,
  locationFilterActive,
  onToggleLocationFilter,
  onQuickReportSpot,
  onQuickSellRecyclables,
}: TopNavProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const desktopNotifRef = useRef<HTMLDivElement>(null);
  const desktopQuickRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !readNotificationIds.includes(n.id)).length;

  useEffect(() => {
    if (!notifOpen && !quickMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (desktopNotifRef.current && !desktopNotifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (desktopQuickRef.current && !desktopQuickRef.current.contains(target)) {
        setQuickMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setQuickMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen, quickMenuOpen]);

  const handleDesktopQuickAction = (action?: () => void) => {
    setQuickMenuOpen(false);
    action?.();
  };

  const navItems: {
    id: ActiveTab;
    label: string;
    renderIcon: (isActive: boolean) => ReactNode;
  }[] = [
    {
      id: 'map',
      label: 'Map',
      renderIcon: (isActive) => (
        <MapPin
          className={`w-4 h-4 shrink-0 ${
            isActive ? 'fill-[#111512] text-white' : 'text-[#5E6B5C]'
          }`}
          strokeWidth={isActive ? 1.8 : 2}
          aria-hidden="true"
        />
      ),
    },
    {
      id: 'articles',
      label: 'Articles',
      renderIcon: (isActive) => (
        <BookOpen
          className={`w-4 h-4 shrink-0 ${
            isActive ? 'text-[#111512] fill-[#111512]/15' : 'text-[#5E6B5C]'
          }`}
          strokeWidth={activeTab === 'articles' ? 2.4 : 2}
          aria-hidden="true"
        />
      ),
    },
    {
      id: 'profile',
      label: 'Profile',
      renderIcon: (isActive) =>
        currentUser ? (
          <UserCheck
            className={`w-4 h-4 shrink-0 ${
              isActive ? 'text-[#111512] fill-[#111512]/15' : 'text-[#5E6B5C]'
            }`}
            strokeWidth={isActive ? 2.4 : 2}
            aria-hidden="true"
          />
        ) : (
          <User
            className={`w-4 h-4 shrink-0 ${
              isActive ? 'text-[#111512] fill-[#111512]/15' : 'text-[#5E6B5C]'
            }`}
            strokeWidth={isActive ? 2.4 : 2}
            aria-hidden="true"
          />
        ),
    },
  ];

  return (
    <>
      {/* Desktop Top Navigation Bar (md+) — Balanced Floating Pill Matching Mobile Theme */}
      <header
        className={`hidden md:block px-4 lg:px-6 py-2.5 shrink-0 z-40 ${
          activeTab === 'board' ||
          activeTab === 'spots' ||
          activeTab === 'recycle' ||
          activeTab === 'notifications'
            ? 'bg-[#B5D294]'
            : activeTab === 'map'
            ? 'bg-white'
            : 'bg-[#F4F8EE]'
        }`}
      >
        <div className="max-w-5xl mx-auto h-14 px-6 bg-white border border-[#DCE7CE] rounded-full shadow-[0_10px_28px_-10px_rgba(17,21,18,0.14)] grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          {/* Zone 1: Brand Wordmark */}
          <div className="justify-self-start flex items-center">
            <button
              type="button"
              onClick={() => onSelectTab('map')}
              className="font-display text-lg font-bold tracking-tight text-[#28643E] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#28643E]"
            >
              Eco&Clean
            </button>
          </div>

          {/* Zone 2: Centered Single-Line Navigation Links */}
          <nav aria-label="Primary" className="justify-self-center flex items-center gap-6 lg:gap-8">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative flex items-center gap-1.5 py-2 text-xs lg:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#28643E] ${
                    isActive ? 'text-[#111512]' : 'text-[#5E6B5C] hover:text-[#111512]'
                  }`}
                >
                  {item.renderIcon(isActive)}
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#28643E]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quick Actions, Account Status & Notifications (Rightmost) */}
          <div className="justify-self-end flex items-center gap-2 shrink-0">
            {currentUser ? (
              <div className="flex items-center gap-1.5 bg-[#F4F8EE] border border-[#C8D7B2] rounded-full pl-3 pr-1.5 py-1">
                <button
                  type="button"
                  onClick={() => onSelectTab('profile')}
                  title={currentUser.displayName}
                  aria-label="Open profile"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#111512] hover:text-[#28643E] cursor-pointer whitespace-nowrap"
                >
                  <UserCheck className="w-3.5 h-3.5 text-[#28643E] shrink-0" aria-hidden="true" />
                  <span className="hidden lg:inline max-w-[120px] truncate">
                    {currentUser.displayName}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-1 text-[#5E6B5C] hover:text-[#111512] hover:bg-white rounded-full transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#E7F0DB] border border-[#C8D7B2] rounded-full transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                <span>Login</span>
              </button>
            )}

            <div ref={desktopQuickRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setQuickMenuOpen((prev) => !prev);
                }}
                aria-label={quickMenuOpen ? 'Close quick actions' : 'Open quick actions'}
                aria-expanded={quickMenuOpen}
                aria-haspopup="menu"
                title="Quick Actions"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  quickMenuOpen
                    ? 'bg-[#1F5132] text-white ring-2 ring-[#28643E]/25'
                    : 'bg-[#28643E] hover:bg-[#1F5132] text-white'
                }`}
              >
                <Plus
                  className={`w-4 h-4 transition-transform duration-150 ${
                    quickMenuOpen ? 'rotate-45' : ''
                  }`}
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
              </button>

              {quickMenuOpen && (
                <div
                  role="menu"
                  aria-label="Quick actions"
                  className="absolute top-12 right-0 w-52 bg-white border border-[#DCE7CE] rounded-2xl shadow-xl p-1.5 z-50 space-y-0.5"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleDesktopQuickAction(onQuickReportSpot)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-[#111512] hover:bg-[#F4F8EE] rounded-xl cursor-pointer transition-colors text-left"
                  >
                    <MapPin className="w-4 h-4 text-[#28643E] shrink-0" aria-hidden="true" />
                    <span>Report Spot</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleDesktopQuickAction(onQuickSellRecyclables)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-[#111512] hover:bg-[#F4F8EE] rounded-xl cursor-pointer transition-colors text-left"
                  >
                    <Recycle className="w-4 h-4 text-[#28643E] shrink-0" aria-hidden="true" />
                    <span>Sell Recyclables</span>
                  </button>
                </div>
              )}
            </div>

            <div ref={desktopNotifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setQuickMenuOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
                aria-expanded={notifOpen}
                title="Notifications"
                className={`relative w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                  notifOpen
                    ? 'bg-[#EAF3DD] border-[#28643E] text-[#111512]'
                    : 'bg-[#F4F8EE] hover:bg-[#EAF3DD] border-[#C8D7B2] text-[#111512]'
                }`}
              >
                <Bell className="w-4 h-4 text-[#28643E]" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#28643E] ring-2 ring-white"
                  />
                )}
              </button>

              {notifOpen && (
                <NotificationsPopover
                  notifications={notifications}
                  readNotificationIds={readNotificationIds}
                  onMarkNotificationRead={onMarkNotificationRead}
                  onMarkAllNotificationsRead={onMarkAllNotificationsRead}
                  defaultLocationLabel={defaultLocationLabel}
                  locationFilterActive={locationFilterActive}
                  onToggleLocationFilter={onToggleLocationFilter}
                  onClose={() => setNotifOpen(false)}
                  className="absolute top-12 right-0 w-80"
                />
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Top Bar across all pages (< md) */}
      <header className="md:hidden bg-white border-b border-[#DCE7CE] px-3.5 h-12 flex items-center justify-between gap-2 shrink-0 z-30">
        <button
          type="button"
          onClick={() => onSelectTab('map')}
          className="font-display text-base font-bold tracking-tight text-[#28643E] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Eco&Clean
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {currentUser ? (
            <div className="flex items-center gap-1 bg-[#F4F8EE] border border-[#C8D7B2] rounded-full pl-2.5 pr-1 py-0.5">
              <button
                type="button"
                onClick={() => onSelectTab('profile')}
                title={currentUser.displayName}
                aria-label="Open profile"
                className="flex items-center gap-1 text-xs font-semibold text-[#111512] hover:text-[#28643E] cursor-pointer whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#28643E] shrink-0" aria-hidden="true" />
                <span className="max-w-[110px] truncate">{currentUser.displayName}</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Sign out"
                aria-label="Sign out"
                className="p-1 text-[#5E6B5C] hover:text-[#111512] hover:bg-white rounded-full transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#E7F0DB] border border-[#C8D7B2] rounded-full whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
              <span>Login</span>
            </button>
          )}
        </div>
      </header>
    </>
  );
}

interface MobileBottomNavProps extends QuickActions, NotificationProps {
  activeTab: ActiveTab;
  currentUser: AuthUser | null;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenAuthScreen: () => void;
}

export function MobileBottomNav({
  activeTab,
  currentUser,
  onSelectTab,
  onOpenAuthScreen,
  onQuickReportSpot,
  onQuickSellRecyclables,
  notifications = [],
  readNotificationIds = [],
}: MobileBottomNavProps) {
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const mobileNavRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !readNotificationIds.includes(n.id)).length;

  useEffect(() => {
    if (!quickMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (mobileNavRef.current && !mobileNavRef.current.contains(e.target as Node)) {
        setQuickMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuickMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [quickMenuOpen]);

  const handleQuickAction = (action?: () => void) => {
    setQuickMenuOpen(false);
    action?.();
  };

  const mapActive = activeTab === 'map';
  const articlesActive = activeTab === 'articles';
  const profileActive = activeTab === 'profile';
  const notifActive = activeTab === 'notifications';

  return (
    <nav
      ref={mobileNavRef}
      aria-label="Mobile Bottom Navigation"
      className="md:hidden fixed bottom-3 inset-x-3 mx-auto max-w-md z-40"
    >
      {quickMenuOpen && (
        <div
          role="menu"
          aria-label="Quick actions"
          className="absolute bottom-[78px] left-1/2 -translate-x-1/2 w-56 bg-white border border-[#DCE7CE] rounded-2xl shadow-xl p-1.5 z-50 space-y-0.5"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handleQuickAction(onQuickReportSpot)}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-[#111512] hover:bg-[#F4F8EE] rounded-xl cursor-pointer transition-colors text-left"
          >
            <MapPin className="w-4 h-4 text-[#28643E] shrink-0" aria-hidden="true" />
            <span>Report Spot</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => handleQuickAction(onQuickSellRecyclables)}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-[#111512] hover:bg-[#F4F8EE] rounded-xl cursor-pointer transition-colors text-left"
          >
            <Recycle className="w-4 h-4 text-[#28643E] shrink-0" aria-hidden="true" />
            <span>Sell Recyclables</span>
          </button>
        </div>
      )}

      <div className="relative h-[58px] px-2 bg-white border border-[#DCE7CE] rounded-full shadow-[0_12px_30px_-8px_rgba(17,21,18,0.18)] grid grid-cols-5 items-center">
        <CurvedCenterArch />

        {/* Slot 1: Map */}
        <button
          type="button"
          aria-label="Map"
          title="Map"
          onClick={() => {
            setQuickMenuOpen(false);
            onSelectTab('map');
          }}
          className="relative z-10 min-h-[44px] min-w-[44px] flex flex-col items-center justify-center cursor-pointer transition-colors"
        >
          <MapPin
            className={`w-5 h-5 ${
              mapActive ? 'fill-[#111512] text-white' : 'text-[#5E6B5C] hover:text-[#111512]'
            }`}
            strokeWidth={mapActive ? 1.75 : 2}
            aria-hidden="true"
          />
          <span
            aria-hidden="true"
            className={`mt-1 w-1.5 h-1.5 rounded-full transition-opacity ${
              mapActive ? 'bg-[#28643E] opacity-100' : 'opacity-0'
            }`}
          />
        </button>

        {/* Slot 2: Articles */}
        <button
          type="button"
          aria-label="Articles"
          title="Articles"
          onClick={() => {
            setQuickMenuOpen(false);
            onSelectTab('articles');
          }}
          className="relative z-10 min-h-[44px] min-w-[44px] flex flex-col items-center justify-center cursor-pointer transition-colors"
        >
          <BookOpen
            className={`w-5 h-5 ${
              articlesActive
                ? 'text-[#111512] fill-[#111512]/15'
                : 'text-[#5E6B5C] hover:text-[#111512]'
            }`}
            strokeWidth={articlesActive ? 2.4 : 1.9}
            aria-hidden="true"
          />
          <span
            aria-hidden="true"
            className={`mt-1 w-1.5 h-1.5 rounded-full transition-opacity ${
              articlesActive ? 'bg-[#28643E] opacity-100' : 'opacity-0'
            }`}
          />
        </button>

        {/* Slot 3: Center '+' Action Button */}
        <div className="relative z-10 flex items-center justify-center">
          <button
            type="button"
            aria-label={quickMenuOpen ? 'Close quick actions' : 'Open quick actions'}
            aria-expanded={quickMenuOpen}
            onClick={() => {
              setQuickMenuOpen((prev) => !prev);
            }}
            className="-mt-1 w-11 h-11 rounded-full bg-[#28643E] hover:bg-[#1F5132] text-white flex items-center justify-center ring-[5px] ring-[#28643E]/15 shadow-[0_6px_18px_rgba(40,100,62,0.34)] transition-all duration-150 active:scale-95 cursor-pointer"
          >
            <Plus
              className={`w-5 h-5 transition-transform duration-150 ${
                quickMenuOpen ? 'rotate-45' : ''
              }`}
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Slot 4: Profile */}
        <button
          type="button"
          aria-label={currentUser ? 'Profile' : 'Profile (Sign in)'}
          title={currentUser ? 'Profile' : 'Sign in to view profile'}
          onClick={() => {
            setQuickMenuOpen(false);
            if (currentUser) {
              onSelectTab('profile');
            } else {
              onOpenAuthScreen();
            }
          }}
          className="relative z-10 min-h-[44px] min-w-[44px] flex flex-col items-center justify-center cursor-pointer transition-colors"
        >
          {currentUser ? (
            <UserCheck
              className={`w-5 h-5 ${
                profileActive
                  ? 'text-[#111512] fill-[#111512]/15'
                  : 'text-[#5E6B5C] hover:text-[#111512]'
              }`}
              strokeWidth={profileActive ? 2.4 : 1.9}
              aria-hidden="true"
            />
          ) : (
            <User
              className={`w-5 h-5 ${
                profileActive
                  ? 'text-[#111512] fill-[#111512]/15'
                  : 'text-[#5E6B5C] hover:text-[#111512]'
              }`}
              strokeWidth={profileActive ? 2.4 : 1.9}
              aria-hidden="true"
            />
          )}
          <span
            aria-hidden="true"
            className={`mt-1 w-1.5 h-1.5 rounded-full transition-opacity ${
              profileActive ? 'bg-[#28643E] opacity-100' : 'opacity-0'
            }`}
          />
        </button>

        {/* Slot 5 (Rightmost): Notifications Full Page on Mobile */}
        <button
          type="button"
          aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
          aria-current={notifActive ? 'page' : undefined}
          title="Notifications"
          onClick={() => {
            setQuickMenuOpen(false);
            onSelectTab('notifications');
          }}
          className="relative z-10 min-h-[44px] min-w-[44px] flex flex-col items-center justify-center cursor-pointer transition-colors"
        >
          <span className="relative inline-flex">
            <Bell
              className={`w-5 h-5 ${
                notifActive
                  ? 'text-[#111512] fill-[#111512]/15'
                  : 'text-[#5E6B5C] hover:text-[#111512]'
              }`}
              strokeWidth={notifActive ? 2.4 : 1.9}
              aria-hidden="true"
            />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#28643E] ring-2 ring-white"
              />
            )}
          </span>
          <span
            aria-hidden="true"
            className={`mt-1 w-1.5 h-1.5 rounded-full transition-opacity ${
              notifActive ? 'bg-[#28643E] opacity-100' : 'opacity-0'
            }`}
          />
        </button>
      </div>
    </nav>
  );
}
