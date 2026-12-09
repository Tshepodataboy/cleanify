import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  PenSquare,
  Search,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ArticleTopic, AuthUser, CommunityArticle } from '../types';
import { api } from '../api/client';
import { BotanicalWaveBackdrop } from './EcoIllustrations';
import { CreateArticleModal } from './CreateArticleModal';
import { ResilientImage } from './ResilientImage';

interface ArticlesViewProps {
  articles: CommunityArticle[];
  currentUser: AuthUser | null;
  authToken: string | null;
  onRequireAuth: (reason: string) => void;
  onArticleCreated: (article: CommunityArticle) => void;
  onArticleDeleted: (articleId: string) => void;
}

type FilterTab = 'all' | ArticleTopic | 'mine';

function formatPublishedDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Recently';
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function renderArticleBlocks(body: string) {
  const rawChunks = body
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  return rawChunks.map((chunk, idx) => {
    if (chunk.startsWith('## ')) {
      return (
        <h2
          key={`h-${idx}`}
          className="font-display text-lg sm:text-xl font-bold text-[#111512] pt-3"
        >
          {chunk.slice(3).trim()}
        </h2>
      );
    }

    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
    const isList = lines.length > 0 && lines.every((l) => /^[-*•]\s+/.test(l));
    if (isList) {
      return (
        <ul key={`ul-${idx}`} className="list-disc pl-5 space-y-1.5 text-[#232D24]">
          {lines.map((line, lineIdx) => (
            <li key={lineIdx} className="leading-[1.7]">
              {line.replace(/^[-*•]\s+/, '')}
            </li>
          ))}
        </ul>
      );
    }

    if (lines.length > 1 && lines[0].startsWith('## ')) {
      return (
        <div key={`sec-${idx}`} className="space-y-3 pt-2">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#111512]">
            {lines[0].slice(3).trim()}
          </h2>
          {lines.slice(1).map((p, pIdx) => (
            <p key={pIdx} className="text-[#232D24] leading-[1.75]">
              {p}
            </p>
          ))}
        </div>
      );
    }

    return (
      <p key={`p-${idx}`} className="text-[#232D24] leading-[1.75]">
        {chunk}
      </p>
    );
  });
}

export function ArticlesView({
  articles,
  currentUser,
  authToken,
  onRequireAuth,
  onArticleCreated,
  onArticleDeleted,
}: ArticlesViewProps) {
  const [topicFilter, setTopicFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeArticleId, setActiveArticleId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const speechActiveRef = useRef(false);

  const stopSpeech = () => {
    setIsListening(false);
    if (speechActiveRef.current && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      speechActiveRef.current = false;
    }
  };

  useEffect(() => {
    stopSpeech();
  }, [activeArticleId]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!currentUser && topicFilter === 'mine') {
      setTopicFilter('all');
    }
  }, [currentUser, topicFilter]);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((article) => {
      if (topicFilter === 'mine' && !article.isOwner) return false;
      if (
        topicFilter !== 'all' &&
        topicFilter !== 'mine' &&
        article.topic !== topicFilter
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = `${article.title} ${article.summary} ${article.body} ${article.keyTakeaways.join(' ')} ${article.authorName} ${article.topicLabel}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [articles, topicFilter, searchQuery]);

  const activeArticle = useMemo(
    () => articles.find((a) => a.id === activeArticleId) || null,
    [articles, activeArticleId]
  );

  const handleOpenComposer = () => {
    if (!currentUser || !authToken) {
      onRequireAuth('Sign in to write and publish your own article.');
      return;
    }
    setComposerOpen(true);
  };

  const handleDeleteArticle = async (article: CommunityArticle) => {
    if (!authToken || !article.isOwner) return;
    setDeletingId(article.id);
    try {
      await api.articles.remove(article.id, authToken);
      if (activeArticleId === article.id) {
        setActiveArticleId(null);
      }
      onArticleDeleted(article.id);
    } catch {
      // Keep UI stable if delete fails
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleListen = (article: CommunityArticle) => {
    if (isListening) {
      stopSpeech();
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const plainBody = article.body.replace(/^##\s+/gm, '');
      const utterance = new SpeechSynthesisUtterance(
        `${article.title}. Written by ${article.authorName}. ${article.summary} ${plainBody}`
      );
      utterance.onend = () => {
        speechActiveRef.current = false;
        setIsListening(false);
      };
      utterance.onerror = () => {
        speechActiveRef.current = false;
        setIsListening(false);
      };
      speechActiveRef.current = true;
      setIsListening(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsListening(false);
    }
  };

  // Editorial Reader View
  if (activeArticle) {
    return (
      <div className="flex-1 overflow-y-auto overflow-x-hidden bg-[#F4F8EE] pb-24 md:pb-12 relative">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-5">
          {/* Reader Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveArticleId(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#DCE7CE] hover:bg-[#EAF3DD] text-xs font-semibold text-[#111512] cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>All Articles</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggleListen(activeArticle)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                  isListening
                    ? 'bg-[#28643E] border-[#28643E] text-white'
                    : 'bg-white border-[#DCE7CE] text-[#111512] hover:bg-[#EAF3DD]'
                }`}
              >
                {isListening ? (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                )}
                <span>{isListening ? 'Stop Audio' : 'Listen'}</span>
              </button>

              {activeArticle.isOwner && (
                <button
                  type="button"
                  disabled={deletingId === activeArticle.id}
                  onClick={() => handleDeleteArticle(activeArticle)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleOpenComposer}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                <PenSquare className="w-3.5 h-3.5 text-[#F6D155]" aria-hidden="true" />
                <span>Write Article</span>
              </button>
            </div>
          </div>

          {/* Main Article Sheet */}
          <article className="bg-white border border-[#DCE7CE] rounded-[28px] shadow-sm overflow-hidden">
            <div className="px-6 sm:px-10 lg:px-14 pt-8 pb-6 space-y-5">
              {/* Meta Line */}
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#5E6B5C]">
                <span className="px-2.5 py-1 rounded-md bg-[#EAF3DD] text-[#28643E]">
                  {activeArticle.topicLabel}
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-[#4E8C56]" aria-hidden="true" />
                  {activeArticle.readTimeMinutes} min read
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#4E8C56]" aria-hidden="true" />
                  {formatPublishedDate(activeArticle.publishedAt)}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#111512] leading-[1.16] [text-wrap:balance]">
                {activeArticle.title}
              </h1>

              <p className="text-base sm:text-lg text-[#4D5E4E] leading-relaxed">
                {activeArticle.summary}
              </p>

              <div className="flex items-center gap-2.5 pt-1 text-xs font-semibold text-[#111512]">
                <span className="w-7 h-7 rounded-full bg-[#F4F8EE] border border-[#C8D7B2] flex items-center justify-center text-[#28643E]">
                  <User className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span>Written by {activeArticle.authorName}</span>
                {activeArticle.isOwner && (
                  <span className="text-[11px] text-[#28643E] font-semibold">· Your article</span>
                )}
              </div>
            </div>

            {/* Hero Cover Image */}
            <div className="px-6 sm:px-10 lg:px-14">
              <div className="aspect-16/9 rounded-[22px] overflow-hidden bg-[#EAF3DD] border border-[#DCE7CE]">
                <ResilientImage
                  src={activeArticle.coverUrl}
                  alt={activeArticle.title}
                  fallbackLabel={activeArticle.topicLabel}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Editorial Prose */}
            <div className="px-6 sm:px-10 lg:px-14 py-8 max-w-3xl space-y-4 text-[15px] sm:text-base">
              {renderArticleBlocks(activeArticle.body)}

              {activeArticle.keyTakeaways.length > 0 && (
                <div className="mt-8 p-5 rounded-2xl bg-[#F4F8EE] border border-[#C8D7B2] space-y-3">
                  <h3 className="font-display text-sm font-bold text-[#111512]">
                    Key Takeaways
                  </h3>
                  <ul className="space-y-2">
                    {activeArticle.keyTakeaways.map((tip, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1E3B25] leading-relaxed"
                      >
                        <span className="w-5 h-5 rounded-full bg-[#28643E] text-white flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3 h-3" strokeWidth={3} aria-hidden="true" />
                        </span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Article Footer */}
            <div className="px-6 sm:px-10 lg:px-14 py-5 bg-[#FAFBF9] border-t border-[#EEF4E5] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveArticleId(null)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E6B5C] hover:text-[#111512] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Browse more articles</span>
              </button>
            </div>
          </article>
        </div>

        <CreateArticleModal
          isOpen={composerOpen}
          authToken={authToken}
          authorName={currentUser?.displayName || ''}
          onClose={() => setComposerOpen(false)}
          onCreated={(created) => {
            onArticleCreated(created);
            setActiveArticleId(created.id);
          }}
        />
      </div>
    );
  }

  // Editorial Articles Catalog View
  const showLatestBadge = topicFilter === 'all' && !searchQuery.trim();

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden bg-[#B5D294] pb-24 md:pb-12 relative">
      <BotanicalWaveBackdrop className="fixed inset-0 w-full h-full pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-5 space-y-3 sm:space-y-4">
        {/* Compact Header & Filter Card */}
        <section className="bg-white rounded-[18px] sm:rounded-[24px] px-3 py-2.5 sm:p-5 shadow-sm space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-2xl font-bold tracking-tight text-[#111512] truncate">
                Community <span className="text-[#4E8C56]">Articles</span>
              </h1>
              <p className="hidden sm:block text-xs text-[#5E6B5C] truncate mt-0.5">
                Field stories, recycling guides, and neighborhood insights written by the community.
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenComposer}
              className="h-7 sm:h-9 px-3 sm:px-4 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <PenSquare className="w-3.5 h-3.5 text-[#F6D155]" aria-hidden="true" />
              <span>Write Article</span>
            </button>
          </div>

          <div className="pt-2 sm:pt-2.5 border-t border-[#E6EEDF] flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-2.5">
            <label className="flex items-center gap-1.5 w-full sm:w-80 h-8 sm:h-9 px-2.5 sm:px-3 bg-[#FBFDF8] border border-[#C8D7B2] rounded-full focus-within:bg-white focus-within:border-[#28643E] transition-colors shrink-0">
              <Search
                className="w-3.5 h-3.5 text-[#5E6B5C] shrink-0"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search articles or authors..."
                aria-label="Search articles"
                className="flex-1 min-w-0 py-0 bg-transparent text-xs text-[#111512] placeholder:text-[#8E9B87] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="p-0.5 text-[#5E6B5C] hover:text-[#111512] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </label>

            <div className="relative inline-flex items-center self-start lg:self-auto shrink-0">
              <select
                value={topicFilter}
                onChange={(e) => setTopicFilter(e.target.value as FilterTab)}
                aria-label="Filter articles by topic"
                className="appearance-none h-8 sm:h-9 pl-3 pr-8 text-[11px] sm:text-xs font-semibold bg-[#FBFDF8] hover:bg-white border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:border-[#28643E] cursor-pointer transition-colors"
              >
                <option value="all">All Topics</option>
                <option value="homeowners">Homeowners</option>
                <option value="recycling_business">Recycling Co.</option>
                <option value="community">Community</option>
                {currentUser && <option value="mine">My Articles</option>}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-[#5E6B5C] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>
          </div>
        </section>

        {/* Articles Split Editorial Grid */}
        {filteredArticles.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-5">
            {filteredArticles.map((article, idx) => {
              const isLatest = showLatestBadge && idx === 0;
              return (
                <article
                  key={article.id}
                  className="bg-white rounded-[22px] sm:rounded-[26px] p-2.5 sm:p-3.5 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="grid grid-cols-12 gap-2.5 sm:gap-3.5 items-stretch">
                    {/* Left Editorial Column */}
                    <div className="col-span-5 flex flex-col justify-between py-1.5 pl-1.5 pr-0.5 sm:py-2 sm:pl-2 sm:pr-1 min-w-0">
                      <p className="text-[11px] sm:text-xs font-medium text-[#8E9B87] truncate">
                        {article.topicLabel}
                      </p>

                      <div className="space-y-1.5 sm:space-y-2 my-auto py-3 min-w-0">
                        <p className="text-xs sm:text-[13px] font-semibold text-[#111512] truncate">
                          {article.authorName}
                        </p>
                        <p className="text-[11px] sm:text-xs text-[#7B8C74] tabular-nums truncate">
                          {article.readTimeMinutes} min read
                        </p>
                        <p className="text-[11px] sm:text-xs text-[#7B8C74] flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">{formatPublishedDate(article.publishedAt)}</span>
                          {(isLatest || article.isOwner) && (
                            <span className="font-semibold text-[#D96D20] shrink-0">
                              {article.isOwner ? 'Yours' : 'New'}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setActiveArticleId(article.id)}
                          className="h-8 sm:h-9 px-3 sm:px-4 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          <span className="hidden sm:inline">Read Article</span>
                          <span className="sm:hidden">Read</span>
                          <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </button>

                        {article.isOwner && (
                          <button
                            type="button"
                            disabled={deletingId === article.id}
                            onClick={() => handleDeleteArticle(article)}
                            aria-label={`Delete ${article.title}`}
                            className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-[#FAFBF9] border border-red-200 text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Right Full-Bleed Visual Card */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveArticleId(article.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveArticleId(article.id);
                        }
                      }}
                      className="col-span-7 relative rounded-[16px] sm:rounded-[20px] overflow-hidden min-h-[200px] sm:min-h-[235px] bg-[#162017] cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111512]"
                    >
                      <ResilientImage
                        src={article.coverUrl}
                        alt={article.title}
                        fallbackLabel={article.topicLabel}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/15 to-black/80 pointer-events-none"
                      />

                      <div className="relative z-10 h-full p-3.5 sm:p-4 flex flex-col justify-between text-white">
                        <div>
                          <p className="text-[10px] sm:text-[11px] font-medium text-white/80 truncate">
                            {isLatest ? 'Latest article' : article.topicLabel}
                          </p>
                          <h2 className="font-display text-sm sm:text-base font-bold text-white leading-snug mt-1 line-clamp-3">
                            {article.title}
                          </h2>
                        </div>

                        <p className="text-[11px] sm:text-xs text-white/85 leading-relaxed line-clamp-3">
                          {article.summary}
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-[28px] p-10 text-center space-y-3 shadow-sm">
            <BookOpen className="w-8 h-8 text-[#4E8C56] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[#111512]">
              No matching articles yet
            </h2>
            <p className="text-xs sm:text-sm text-[#5E6B5C] max-w-md mx-auto">
              {topicFilter === 'mine'
                ? 'You have not published an article yet. Share a sorting tip or cleanup story with the community!'
                : 'Try another topic filter or be the first to write an article on this topic.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {(searchQuery || topicFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setTopicFilter('all');
                  }}
                  className="h-10 px-4 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-[#111512] text-xs font-semibold cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenComposer}
                className="h-10 px-5 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <PenSquare className="w-3.5 h-3.5 text-[#F6D155]" aria-hidden="true" />
                <span>Write an Article</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <CreateArticleModal
        isOpen={composerOpen}
        authToken={authToken}
        authorName={currentUser?.displayName || ''}
        onClose={() => setComposerOpen(false)}
        onCreated={(created) => {
          onArticleCreated(created);
          setActiveArticleId(created.id);
        }}
      />
    </div>
  );
}
