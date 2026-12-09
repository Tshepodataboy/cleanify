import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Image as ImageIcon, PenSquare, Upload, X } from 'lucide-react';
import type { ArticleTopic, CommunityArticle } from '../types';
import { api } from '../api/client';
import { ResilientImage } from './ResilientImage';

interface CreateArticleModalProps {
  isOpen: boolean;
  authToken: string | null;
  authorName: string;
  onClose: () => void;
  onCreated: (article: CommunityArticle) => void;
}

const COVER_PRESETS: { label: string; url: string }[] = [
  {
    label: 'Home Sorting',
    url: '/src/assets/images/course_home_sorting_1796492325227.jpg',
  },
  {
    label: 'Recycling Hub',
    url: '/src/assets/images/course_recycling_hub_1796492326063.jpg',
  },
  {
    label: 'Community Cleanup',
    url: '/src/assets/images/course_community_leader_1796492327039.jpg',
  },
  {
    label: 'E-Waste & Metals',
    url: '/src/assets/images/course_metals_ewaste_1796492327036.jpg',
  },
  {
    label: 'Cardboard Bales',
    url: '/src/assets/images/home_cardboard_paper_1796477925708.jpg',
  },
  {
    label: 'Restored Lane',
    url: '/src/assets/images/spot_alley_cleaned_1795254462196.jpg',
  },
];

const TOPIC_OPTIONS: { id: ArticleTopic; label: string; hint: string }[] = [
  { id: 'homeowners', label: 'Homeowners', hint: 'Household sorting, rinsing, and selling' },
  { id: 'recycling_business', label: 'Recycling Co.', hint: 'Buy-back hubs, pricing, and logistics' },
  { id: 'community', label: 'Community Hosts', hint: 'Local cleanups, safety, and impact' },
];

export function CreateArticleModal({
  isOpen,
  authToken,
  authorName,
  onClose,
  onCreated,
}: CreateArticleModalProps) {
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState<ArticleTopic>('community');
  const [summary, setSummary] = useState('');
  const [coverUrl, setCoverUrl] = useState(COVER_PRESETS[2].url);
  const [body, setBody] = useState('');
  const [takeawaysText, setTakeawaysText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const wordCount = `${summary} ${body}`.trim().split(/\s+/).filter(Boolean).length;
  const estMinutes = Math.max(2, Math.min(25, Math.ceil(wordCount / 180)));

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPG, PNG, or WebP cover image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Cover image must be under 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!authToken) {
      setError('Please sign in first to publish an article.');
      return;
    }

    const cleanTitle = title.trim();
    const cleanSummary = summary.trim();
    const cleanBody = body.trim();

    if (cleanTitle.length < 5) {
      setError('Please enter a headline of at least 5 characters.');
      return;
    }
    if (cleanSummary.length < 15) {
      setError('Please write a brief summary (at least 15 characters).');
      return;
    }
    if (cleanBody.length < 40) {
      setError('Please write at least 40 characters for your article.');
      return;
    }

    const keyTakeaways = takeawaysText
      .split('\n')
      .map((line) => line.replace(/^[-*•]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 5);

    setSubmitting(true);
    try {
      const created = await api.articles.create(
        {
          title: cleanTitle,
          summary: cleanSummary,
          topic,
          coverUrl: coverUrl.trim() || undefined,
          body: cleanBody,
          keyTakeaways,
        },
        authToken
      );
      setTitle('');
      setSummary('');
      setBody('');
      setTakeawaysText('');
      setTopic('community');
      setCoverUrl(COVER_PRESETS[2].url);
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish article.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111512]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-article-heading"
    >
      <div className="bg-white border border-[#DCE7CE] rounded-t-[32px] sm:rounded-[32px] shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#F4F8EE] border-b border-[#DCE7CE] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#28643E] text-white flex items-center justify-center shrink-0">
              <PenSquare className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="create-article-heading"
                className="font-display text-lg font-bold text-[#111512] truncate"
              >
                Write a Community Article
              </h2>
              <p className="text-xs text-[#5E6B5C] truncate">
                Publishing as {authorName || 'Eco&Clean Member'} · ~{estMinutes} min read
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close article composer"
            className="w-9 h-9 rounded-full bg-white border border-[#DCE7CE] text-[#111512] hover:bg-[#EAF3DD] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          {/* Headline */}
          <div>
            <label htmlFor="art-title" className="block text-xs font-semibold text-[#111512] mb-1">
              Article Headline
            </label>
            <input
              id="art-title"
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., How Our Street Doubled PET Recovery in 30 Days"
              className="w-full h-11 px-4 text-sm bg-white border border-[#C8D7B2] rounded-2xl text-[#111512] placeholder:text-[#8E9B87] focus:outline-none focus:border-[#28643E]"
            />
          </div>

          {/* Topic Selection */}
          <div>
            <span className="block text-xs font-semibold text-[#111512] mb-1.5">Topic</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {TOPIC_OPTIONS.map((opt) => {
                const active = topic === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTopic(opt.id)}
                    className={`p-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EAF3DD] border-[#28643E] text-[#111512]'
                        : 'bg-white border-[#DCE7CE] text-[#4D5E4E] hover:bg-[#F4F8EE]'
                    }`}
                  >
                    <p className="text-xs font-bold">{opt.label}</p>
                    <p className="text-[11px] text-[#5E6B5C] leading-snug mt-0.5">{opt.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Summary */}
          <div>
            <label htmlFor="art-summary" className="block text-xs font-semibold text-[#111512] mb-1">
              Short Summary
            </label>
            <textarea
              id="art-summary"
              required
              rows={2}
              maxLength={320}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="A 1–2 sentence preview explaining what readers will learn from your article."
              className="w-full p-3.5 text-sm bg-white border border-[#C8D7B2] rounded-2xl text-[#111512] placeholder:text-[#8E9B87] focus:outline-none focus:border-[#28643E] resize-none"
            />
          </div>

          {/* Cover Image */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#111512] flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                <span>Cover Image</span>
              </span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F8EE] border border-[#C8D7B2] text-[11px] font-semibold text-[#111512] hover:bg-[#EAF3DD] cursor-pointer">
                <Upload className="w-3 h-3" aria-hidden="true" />
                <span>Upload photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {COVER_PRESETS.map((preset) => {
                const selected = coverUrl === preset.url;
                return (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setCoverUrl(preset.url)}
                    className={`relative aspect-4/3 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                      selected
                        ? 'border-[#28643E] ring-2 ring-[#28643E]/25'
                        : 'border-[#DCE7CE] opacity-80 hover:opacity-100'
                    }`}
                    title={preset.label}
                  >
                    <ResilientImage
                      src={preset.url}
                      alt={preset.label}
                      fallbackLabel={preset.label}
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>

            <input
              type="url"
              value={coverUrl.startsWith('data:') ? '' : coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="Or paste an https:// cover image URL"
              aria-label="Cover image URL"
              className="w-full h-10 px-3.5 text-xs bg-white border border-[#C8D7B2] rounded-full text-[#111512] placeholder:text-[#8E9B87] focus:outline-none focus:border-[#28643E]"
            />
          </div>

          {/* Article Body */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="art-body" className="text-xs font-semibold text-[#111512]">
                Article Body
              </label>
              <span className="text-[11px] text-[#5E6B5C]">
                Tip: Start a line with <code className="font-mono text-[#28643E]">## </code> for a subheading
              </span>
            </div>
            <textarea
              id="art-body"
              required
              rows={7}
              maxLength={12000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={
                'Share your experience, step-by-step advice, or local story...\n\n## What Worked Best\nDescribe practical tips other neighbors, hosts, or recycling hubs can use.'
              }
              className="w-full p-3.5 text-sm bg-white border border-[#C8D7B2] rounded-2xl text-[#111512] placeholder:text-[#8E9B87] focus:outline-none focus:border-[#28643E] leading-relaxed"
            />
          </div>

          {/* Key Takeaways */}
          <div>
            <label htmlFor="art-takeaways" className="block text-xs font-semibold text-[#111512] mb-1">
              Key Takeaways <span className="font-normal text-[#5E6B5C]">(optional, one per line)</span>
            </label>
            <textarea
              id="art-takeaways"
              rows={3}
              value={takeawaysText}
              onChange={(e) => setTakeawaysText(e.target.value)}
              placeholder={'Rinse PET bottles before bagging\nKeep dry cardboard off concrete floors'}
              className="w-full p-3.5 text-xs sm:text-sm bg-white border border-[#C8D7B2] rounded-2xl text-[#111512] placeholder:text-[#8E9B87] focus:outline-none focus:border-[#28643E] resize-none"
            />
          </div>

          {/* Footer Submit */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#EEF4E5]">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-5 rounded-full bg-white border border-[#C8D7B2] text-xs font-semibold text-[#111512] hover:bg-[#F4F8EE] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-6 rounded-full bg-[#111512] hover:bg-[#232A25] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              {submitting ? 'Publishing...' : 'Publish Article'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
