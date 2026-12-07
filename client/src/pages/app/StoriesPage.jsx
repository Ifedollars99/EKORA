import { Link, useSearchParams } from 'react-router-dom';
import { Clock3, Lock, ShieldCheck, Sparkles, UsersRound } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import StoriesTray from '../../components/stories/StoriesTray';

const privacyPoints = [
  {
    icon: Lock,
    title: 'Private by design',
    body: 'There is no public story feed. Every story is shared with a chosen audience of matches, communities or specific people.',
  },
  {
    icon: Clock3,
    title: 'Gone in 24 hours',
    body: 'Stories expire automatically after a day. You can still delete one earlier at any time from your own story viewer.',
  },
  {
    icon: UsersRound,
    title: 'Your circles only',
    body: 'Community stories are visible to active members. Specific viewers must be matched with you or share an active community.',
  },
];

export default function StoriesPage() {
  const [searchParams] = useSearchParams();
  const initialStoryId = searchParams.get('story');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Private moments"
        title="Stories"
        description="Little moments for the people you trust. Share a photo or short video with your matches and communities — it disappears after 24 hours."
        actions={
          <Link
            to="/guidelines"
            className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white px-4 py-2.5 text-[11px] font-bold text-ink/60 transition hover:border-gold-400 hover:text-ink"
          >
            <ShieldCheck size={14} className="text-gold-600" /> Sharing guidelines
          </Link>
        }
      />

      <StoriesTray initialStoryId={initialStoryId} />

      <section className="rounded-[28px] border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-gold-600" />
          <h2 className="font-display text-xl font-semibold text-ink">How private stories work</h2>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {privacyPoints.map((point) => {
            const Icon = point.icon;
            return (
              <div key={point.title} className="rounded-2xl bg-mist/60 p-4">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-gold-700 shadow-sm">
                  <Icon size={16} />
                </span>
                <p className="mt-3 text-xs font-bold text-ink">{point.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink/45">{point.body}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
