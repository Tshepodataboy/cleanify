import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CalendarPlus,
  CheckCheck,
  ChevronRight,
  MapPin,
  Recycle,
} from 'lucide-react';
import type { NavNotificationItem } from './TopNav';
import { formatRelativeTime } from '../utils/formatters';

interface NotificationsViewProps {
  notifications: NavNotificationItem[];
  readNotificationIds: string[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onBack: () => void;
  defaultLocationLabel?: string;
  locationFilterActive?: boolean;
  onToggleLocationFilter?: () => void;
}

type NotificationFilter = 'all' | 'unread' | 'job' | 'spot' | 'recycle' | 'article';

function CategoryBadge({ category }: { category: NavNotificationItem['category'] }) {
  if (category === 'job') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8]">
        <CalendarPlus className="w-3 h-3" aria-hidden="true" />
        <span>Cleanup Job</span>
      </span>
    );
  }
  if (category === 'recycle') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#28643E]">
        <Recycle className="w-3 h-3" aria-hidden="true" />
        <span>Recycle</span>
      </span>
    );
  }
  if (category === 'article') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4E8C56]">
        <BookOpen className="w-3 h-3" aria-hidden="true" />
        <span>Article</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D96D20]">
      <MapPin className="w-3 h-3" aria-hidden="true" />
      <span>Spot</span>
    </span>
  );
}

function CategoryCircleIcon({ category }: { category: NavNotificationItem['category'] }) {
  if (category === 'job') {
    return <CalendarPlus className="w-4 h-4 text-[#28643E]" aria-hidden="true" />;
  }
  if (category === 'recycle') {
    return <Recycle className="w-4 h-4 text-[#28643E]" aria-hidden="true" />;
  }
  if (category === 'article') {
    return <BookOpen className="w-4 h-4 text-[#28643E]" aria-hidden="true" />;
  }
  return <MapPin className="w-4 h-4 text-[#28643E]" aria-hidden="true" />;
}

export function NotificationsView({
  notifications,
  readNotificationIds,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onBack,
  defaultLocationLabel,
  locationFilterActive = false,
  onToggleLocationFilter,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<NotificationFilter>('all');

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readNotificationIds.includes(n.id)).length,
    [notifications, readNotificationIds]
  );

  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      if (filter === 'unread') return !readNotificationIds.includes(item.id);
      if (filter === 'all') return true;
      return item.category === filter;
    });
  }, [notifications, readNotificationIds, filter]);

  const filterTabs: { id: NotificationFilter; label: string }[] = [
    { id: 'all', label: `All (${notifications.length})` },
    { id: 'unread', label: `Unread (${unreadCount})` },
    { id: 'job', label: 'Jobs' },
    { id: 'spot', label: 'Spots' },
    { id: 'recycle', label: 'Recycle' },
    { id: 'article', label: 'Articles' },
  ];

  return (
    <div className="md:hidden flex-1 overflow-y-auto overflow-x-hidden bg-[#B5D294] pb-24 relative">
      <div className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {/* Top Action Bar */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/95 hover:bg-white border border-[#DCE7CE] text-xs font-semibold text-[#111512] shadow-xs cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllNotificationsRead}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/95 hover:bg-white border border-[#DCE7CE] text-xs font-semibold text-[#28643E] shadow-xs cursor-pointer transition-colors"
            >
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mark all read</span>
            </button>
          )}
        </div>

        {/* Title Header */}
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#111512]">
              Notifications
            </h1>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-white text-[#28643E] text-xs font-bold tabular-nums border border-[#DCE7CE]">
                {unreadCount} new
              </span>
            )}
          </div>
          <p className="text-xs font-medium text-[#1E3B25]/85">
            Updates across nearby cleanup spots, volunteer jobs, recyclable lots, and guides.
          </p>
        </div>

        {defaultLocationLabel && onToggleLocationFilter && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-white/90 border border-[#DCE7CE] flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111512] min-w-0 truncate">
              <MapPin className="w-3.5 h-3.5 text-[#28643E] shrink-0" aria-hidden="true" />
              <span className="truncate">{defaultLocationLabel}</span>
            </span>
            <button
              type="button"
              onClick={onToggleLocationFilter}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                locationFilterActive
                  ? 'bg-[#28643E] text-white'
                  : 'bg-[#F4F8EE] text-[#303B2F] border border-[#C8D7B2]'
              }`}
            >
              {locationFilterActive ? 'Default Area Active' : 'Showing All Areas'}
            </button>
          </div>
        )}

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter notifications"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        >
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#111512] text-white shadow-xs'
                    : 'bg-white/85 hover:bg-white text-[#303B2F] border border-[#DCE7CE]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Full-Page Feed Card */}
        <div className="bg-white border border-[#DCE7CE] rounded-3xl shadow-sm overflow-hidden divide-y divide-[#EEF4E5]">
          {filteredNotifications.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-full bg-[#F4F8EE] border border-[#DCE7CE] flex items-center justify-center mx-auto">
                <Bell className="w-5 h-5 text-[#28643E]" aria-hidden="true" />
              </div>
              <p className="font-display text-sm font-bold text-[#111512]">
                {filter === 'unread' ? 'No unread notifications' : 'No notifications here yet'}
              </p>
              <p className="text-xs text-[#5E6B5C] max-w-xs mx-auto leading-relaxed">
                {filter === 'unread'
                  ? "You're all caught up. Switch to All to review recent neighborhood activity."
                  : 'New spots, cleanup jobs, recyclable offers, and articles will appear here.'}
              </p>
            </div>
          ) : (
            filteredNotifications.map((item) => {
              const isUnread = !readNotificationIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onMarkNotificationRead(item.id);
                    item.onSelect();
                  }}
                  className={`w-full px-4 py-4 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                    isUnread ? 'bg-[#F8FBF3] hover:bg-[#EEF6E3]' : 'bg-white hover:bg-[#F9FCF5]'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-[#EAF3DD] flex items-center justify-center shrink-0 mt-0.5">
                    <CategoryCircleIcon category={item.category} />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <CategoryBadge category={item.category} />
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.timestamp && (
                          <span className="text-[11px] text-[#7B8C74] tabular-nums">
                            {formatRelativeTime(item.timestamp)}
                          </span>
                        )}
                        {isUnread && (
                          <span
                            aria-label="Unread"
                            className="w-2 h-2 rounded-full bg-[#28643E] shrink-0"
                          />
                        )}
                      </div>
                    </div>

                    <p
                      className={`text-sm leading-snug ${
                        isUnread ? 'font-bold text-[#111512]' : 'font-semibold text-[#303B2F]'
                      }`}
                    >
                      {item.title}
                    </p>

                    <p className="text-xs text-[#5E6B5C] leading-relaxed">{item.subtitle}</p>
                  </div>

                  <ChevronRight
                    className="w-4 h-4 text-[#7B8C74] shrink-0 self-center"
                    aria-hidden="true"
                  />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
