import { BookOpen, LogIn, LogOut, MapPin, User, UserCheck } from 'lucide-react';
import type { AuthUser } from '../types';

export type ActiveTab = 'board' | 'spots' | 'recycle' | 'map' | 'articles' | 'profile';

interface TopNavProps {
  activeTab: ActiveTab;
  currentUser: AuthUser | null;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenAuthModal: () => void;
  onLogout: () => void;
}

export function TopNav({
  activeTab,
  currentUser,
  onSelectTab,
  onOpenAuthModal,
  onLogout,
}: TopNavProps) {
  const desktopItems: { id: ActiveTab; label: string }[] = [
    { id: 'map', label: 'Map' },
    { id: 'articles', label: 'Articles' },
    { id: 'profile', label: 'Profile' },
  ];

  return (
    <>
      {/* Desktop Top Navigation Bar (md+) — Clean White Bar with Forest Green & Charcoal CTA */}
      <header className="hidden md:block bg-white text-[#111512] border-b border-[#DCE7CE] shrink-0 z-30">
        <div className="h-14 px-4 lg:px-6 max-w-7xl mx-auto flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('map')}
            className="font-display text-lg font-bold tracking-tight text-[#28643E] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#28643E]"
          >
            Eco&Clean
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav aria-label="Primary" className="flex items-center gap-3.5 lg:gap-6">
            {desktopItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-4 text-xs lg:text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#28643E] ${
                    isActive ? 'text-[#111512]' : 'text-[#5E6B5C] hover:text-[#111512]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-[#28643E] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Account Status & Primary CTA */}
          <div className="flex items-center gap-2 lg:gap-2.5 shrink-0">
            {currentUser ? (
              <div className="flex items-center gap-1.5 bg-[#F4F8EE] border border-[#C8D7B2] rounded-full pl-2.5 lg:pl-3 pr-1.5 py-1">
                <button
                  type="button"
                  onClick={() => onSelectTab('profile')}
                  title={currentUser.displayName}
                  aria-label="Open profile"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#111512] hover:text-[#28643E] cursor-pointer whitespace-nowrap"
                >
                  <UserCheck className="w-3.5 h-3.5 text-[#28643E] shrink-0" aria-hidden="true" />
                  <span className="hidden xl:inline max-w-[120px] truncate">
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
                className="flex items-center gap-1.5 px-3.5 lg:px-4 py-1.5 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#E7F0DB] border border-[#C8D7B2] rounded-full transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                <span>Login</span>
              </button>
            )}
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

interface MobileBottomNavProps {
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
}: MobileBottomNavProps) {
  const items: {
    id: ActiveTab;
    label: string;
    ariaLabel: string;
    icon: typeof MapPin;
    onClick: () => void;
  }[] = [
    {
      id: 'map',
      label: 'Map',
      ariaLabel: 'Map',
      icon: MapPin,
      onClick: () => onSelectTab('map'),
    },
    {
      id: 'articles',
      label: 'Articles',
      ariaLabel: 'Articles',
      icon: BookOpen,
      onClick: () => onSelectTab('articles'),
    },
    {
      id: 'profile',
      label: currentUser ? 'Profile' : 'Login',
      ariaLabel: currentUser ? 'Profile' : 'Login',
      icon: currentUser ? UserCheck : User,
      onClick: () => (currentUser ? onSelectTab('profile') : onOpenAuthScreen()),
    },
  ];

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DCE7CE] h-14 px-1 grid grid-cols-3 items-center shadow-[0_-6px_22px_-8px_rgba(17,21,18,0.1)]"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-label={item.ariaLabel}
            onClick={item.onClick}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 cursor-pointer transition-colors ${
              isActive ? 'text-[#28643E]' : 'text-[#5E6B5C] hover:text-[#111512]'
            }`}
          >
            <span
              className={`px-2.5 py-1 rounded-full transition-colors ${
                isActive ? 'bg-[#EAF3DD] text-[#28643E]' : ''
              }`}
            >
              <Icon
                className="w-4 h-4"
                strokeWidth={isActive ? 2.4 : 1.9}
                aria-hidden="true"
              />
            </span>
            <span
              className={`text-[10px] tracking-tight ${
                isActive ? 'font-bold text-[#28643E]' : 'font-medium text-[#5E6B5C]'
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
