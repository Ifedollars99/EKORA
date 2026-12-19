import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Ban,
  Banknote,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  EyeOff,
  Flag,
  HeartHandshake,
  LifeBuoy,
  LockKeyhole,
  MailCheck,
  MapPin,
  MessageCircleOff,
  PhoneCall,
  Scale,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
  UserX,
  Users,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { cn } from '../../utils/cn';

const principles = [
  {
    icon: UserRoundCheck,
    title: 'Be real',
    body: 'One account, your real age and photographs that genuinely show you. No impersonation, no invented identity.',
  },
  {
    icon: HeartHandshake,
    title: 'Be intentional',
    body: 'Treat every like, message and match as a person with feelings — not a number to collect or a game to win.',
  },
  {
    icon: ShieldCheck,
    title: 'Be safe',
    body: 'Protect your private details, move at your own pace and use blocking and reporting whenever something feels wrong.',
  },
];

const sections = [
  {
    id: 'real-people',
    number: '01',
    icon: BadgeCheck,
    title: 'Real people, real profiles',
    intro:
      'EKORA only works when the person on the other side is exactly who they say they are. Authenticity is the first courtesy.',
    rules: [
      'Use your own recent photographs. Do not use someone else’s photos, stock images or heavily filtered images that misrepresent you.',
      'Give your real first name, age and location. Date of birth is fixed after onboarding and reviewed by support if it is wrong.',
      'Keep one account per person and one email address per account. Duplicate or shared accounts may be removed.',
      'Do not impersonate a public figure, another member or an EKORA staff member.',
      'If you are a public figure or use a stage name, contact support before creating a profile so we can verify you properly.',
    ],
    note: 'The verified badge means our team has reviewed the member’s email and submitted identity evidence. It is not a guarantee of character — always use your own judgement.',
  },
  {
    id: 'respect',
    number: '02',
    icon: HeartHandshake,
    title: 'Consent, kindness and boundaries',
    intro:
      'Interest is an invitation, never an entitlement. Everyone deserves to say no, change their mind and disengage without pressure.',
    rules: [
      'Respect a pass, an unmatch, a block or a slow reply. Do not create another account to get around someone’s boundary.',
      'Do not send sexual, violent or degrading content unless it is clearly welcomed. When in doubt, do not send it.',
      'Harassment, threats, hate speech, body-shaming and discriminatory abuse are never acceptable.',
      'Do not pressure anyone for their personal contact details, address, social handles or a meeting.',
      'Keep conversations respectful even when you are disappointed. You can simply stop replying or unmatch.',
    ],
    note: 'A match is permission to start a conversation, not permission to demand attention. You can unmatch at any time without explaining yourself.',
  },
  {
    id: 'privacy',
    number: '03',
    icon: LockKeyhole,
    title: 'Your privacy comes first',
    intro:
      'Your email address is never shown publicly. Treat your personal information the way you would treat your house keys.',
    rules: [
      'Never share your EKORA OTP, password, BVN, bank details, PIN or full home address with another member.',
      'EKORA staff will never ask for your OTP, password or card PIN in a chat, by email or by phone.',
      'Be careful with your workplace, daily routine and family details until you have built real trust.',
      'Use the visibility controls in Settings to hide from discovery or hide your online status whenever you need to.',
      'Screenshotting or sharing someone’s private photos or conversations without consent is a serious violation.',
    ],
    note: 'If someone claims to be from EKORA and asks for sensitive information, stop the conversation and report the account immediately.',
  },
  {
    id: 'money',
    number: '04',
    icon: Banknote,
    title: 'No money requests. Ever.',
    intro:
      'Romance fraud often begins with a small favour and ends with serious loss. A genuine connection will not require your wallet.',
    rules: [
      'Do not ask other members for money, airtime, gift cards, cryptocurrency or financial “help”.',
      'Do not offer investment opportunities, business deals or “guaranteed returns” on EKORA.',
      'Be wary of urgent stories involving hospitals, visas, customs, accidents or blocked accounts.',
      'Never send money to prove your love, secure a visit or unlock a supposed prize.',
      'Report anyone who asks for bank details, card details or a transfer — even if you are unsure.',
    ],
    note: 'We may remove accounts that solicit money or promote financial schemes. Reporting early helps protect the next person.',
  },
  {
    id: 'photos',
    number: '05',
    icon: Camera,
    title: 'Photos and content standards',
    intro:
      'Your gallery should help someone recognise you in real life. It should also be safe for every adult member to see.',
    rules: [
      'Your primary photo must clearly show your face and be a real photograph of you.',
      'No nudity, sexually explicit content, violence, weapons, self-harm or content involving minors.',
      'Do not include contact details, social handles, QR codes or advertising in images.',
      'Do not upload images you do not have the right to use, including stolen or AI-generated likenesses of real people.',
      'Photos are reviewed before they appear publicly in production. Rejected photos are removed.',
    ],
    note: 'In development, seed and test photos are approved automatically so the product can be evaluated. Production uploads require manual review.',
  },
  {
    id: 'reporting',
    number: '06',
    icon: Flag,
    title: 'Reporting and enforcement',
    intro:
      'You do not need proof to report a concern. Our safety team reviews context, patterns and any prior reports.',
    rules: [
      'Use the report option on a profile, message or photo. Choose the reason that fits best and add what happened.',
      'Blocking immediately removes the connection and prevents further contact. Reporting and blocking can be used together.',
      'Our team may review messages, photos and account history that are relevant to a report.',
      'We may issue a warning, remove content, restrict features, suspend an account or permanently ban it.',
      'Serious threats or suspected crimes may be referred to the relevant authorities. We do not promise a particular outcome.',
    ],
    note: 'Your identity as a reporter is kept private from the person you report. False reports intended to harm someone are themselves a violation.',
  },
];

const enforcement = [
  {
    icon: CheckCircle2,
    title: 'Reviewed',
    body: 'We look at the report, the surrounding context and any relevant history. We may ask for more information.',
  },
  {
    icon: Scale,
    title: 'Weighed',
    body: 'We apply the guidelines consistently, considering severity, intent, repetition and risk to other members.',
  },
  {
    icon: Ban,
    title: 'Actioned',
    body: 'Outcomes can include no action, a warning, content removal, feature limits, suspension or a permanent ban.',
  },
  {
    icon: LifeBuoy,
    title: 'Followed up',
    body: 'You receive an in-app notification when your report is resolved or dismissed. Account actions are explained to the member.',
  },
];

const quickLinks = [
  { href: '#real-people', label: 'Real profiles' },
  { href: '#respect', label: 'Respect & consent' },
  { href: '#privacy', label: 'Privacy' },
  { href: '#money', label: 'Money & scams' },
  { href: '#photos', label: 'Photo standards' },
  { href: '#reporting', label: 'Reporting' },
];

export default function GuidelinesPage() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Safety is a shared practice"
        title="Community guidelines"
        description="EKORA is a space for intentional Nigerian dating. These guidelines protect the honesty, privacy and dignity of every member — including you."
        actions={
          <Button variant="outline" icon={ShieldCheck} onClick={() => navigate('/settings')}>
            Privacy & safety settings
          </Button>
        }
      />

      <section className="relative overflow-hidden rounded-[32px] bg-ink text-white shadow-soft">
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-gold-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-royal-500/20 blur-3xl" />
        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.15fr_0.85fr] lg:p-10">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-white/55">
                <Sparkles size={11} className="text-gold-300" /> Version 1.0 · Launch edition
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-emerald-200">
                <ShieldCheck size={11} /> Applies to everyone
              </span>
            </div>
            <h2 className="mt-5 max-w-xl font-display text-3xl font-semibold leading-tight sm:text-[40px]">
              Be real. Be kind. Keep each other safe.
            </h2>
            <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-white/50">
              Premium membership does not change these rules. Safety tools, blocking, reporting and moderation are
              available on every plan, for every member, at no cost.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {[
                { icon: UserRoundCheck, label: '18+ only' },
                { icon: MailCheck, label: 'Email verified' },
                { icon: EyeOff, label: 'Private by default' },
                { icon: LockKeyhole, label: 'Safety never paywalled' },
              ].map((item) => (
                <span
                  key={item.label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[10px] font-semibold text-white/60"
                >
                  <item.icon size={12} className="text-gold-300" /> {item.label}
                </span>
              ))}
            </div>
          </div>

          <div className="grid gap-2.5 self-center">
            {principles.map((principle) => (
              <div
                key={principle.title}
                className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 backdrop-blur-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gold-400/15 text-gold-300">
                    <principle.icon size={16} />
                  </span>
                  <p className="text-[12px] font-bold text-white">{principle.title}</p>
                </div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-white/45">{principle.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
        {quickLinks.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-ink/10 bg-white px-3.5 py-2 text-[11px] font-bold text-ink/60 shadow-sm transition hover:border-royal/30 hover:text-royal-700"
          >
            {link.label}
            <ArrowRight size={12} className="text-ink/25" />
          </a>
        ))}
      </div>

      <div className="space-y-5">
        {sections.map((section, index) => {
          const Icon = section.icon;
          return (
            <section
              key={section.id}
              id={section.id}
              className={cn(
                'scroll-mt-24 overflow-hidden rounded-3xl border border-ink/[0.06] bg-white shadow-card',
                index % 2 === 1 && 'bg-gradient-to-br from-white to-mist/60'
              )}
            >
              <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-royal-50 text-royal-600">
                      <Icon size={20} />
                    </span>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-gold-600">
                        Section {section.number}
                      </p>
                      <h2 className="font-display text-2xl font-semibold text-ink">{section.title}</h2>
                    </div>
                  </div>
                  <p className="mt-4 text-[12px] leading-relaxed text-ink/55">{section.intro}</p>
                  <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-gold-500/15 bg-gold-50/70 px-3.5 py-3">
                    <BadgeCheck size={14} className="mt-0.5 shrink-0 text-gold-700" />
                    <p className="text-[10px] leading-relaxed text-gold-900/60">{section.note}</p>
                  </div>
                </div>

                <ul className="space-y-2.5">
                  {section.rules.map((rule) => (
                    <li
                      key={rule}
                      className="flex items-start gap-2.5 rounded-2xl border border-ink/[0.05] bg-white/80 px-3.5 py-3"
                    >
                      <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                        <CheckCircle2 size={10} />
                      </span>
                      <span className="text-[11px] leading-relaxed text-ink/60">{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>

      <section className="card overflow-hidden">
        <div className="border-b border-ink/[0.06] p-5 sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">What happens after you report</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">A clear, human review</h2>
            </div>
            <p className="max-w-md text-[11px] leading-relaxed text-ink/40">
              We review reports as quickly as we can and prioritise immediate safety risks. Every decision is made with
              context, not a single click.
            </p>
          </div>
        </div>
        <div className="grid gap-px bg-ink/[0.06] sm:grid-cols-2 xl:grid-cols-4">
          {enforcement.map((step, index) => (
            <div key={step.title} className="bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-ink text-gold-300">
                  <step.icon size={18} />
                </span>
                <span className="font-display text-2xl font-semibold text-ink/10">0{index + 1}</span>
              </div>
              <p className="mt-3 text-[12px] font-bold text-ink">{step.title}</p>
              <p className="mt-1.5 text-[10px] leading-relaxed text-ink/45">{step.body}</p>
            </div>
          ))}
        </div>
        <div className="border-t border-ink/[0.06] bg-mist/60 px-5 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Clock size={15} className="mt-0.5 shrink-0 text-royal-600" />
              <p className="text-[10px] leading-relaxed text-ink/50">
                You can review the reports you have submitted and their outcomes in{' '}
                <span className="font-bold text-ink/70">Settings → Your reports</span>.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate('/settings')}>
              Open settings
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-red-600 to-red-800 p-5 text-white shadow-soft sm:p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-white/75">
              <AlertTriangle size={11} /> Immediate danger
            </span>
            <h2 className="mt-3 font-display text-2xl font-semibold">EKORA is not an emergency service</h2>
            <p className="mt-2 max-w-md text-[11px] leading-relaxed text-white/65">
              If you are in immediate physical danger, contact the Nigerian Police Force emergency line on{' '}
              <span className="font-bold text-white">112</span> or go to your nearest police station. Reach out to a
              trusted friend or family member as well.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-semibold text-white/80">
                <PhoneCall size={11} /> Emergency: 112
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-semibold text-white/80">
                <MapPin size={11} /> Nearest police station
              </span>
            </div>
            <p className="mt-4 text-[9px] leading-relaxed text-white/40">
              In-app reports are reviewed by our safety team, but they do not dispatch emergency responders.
            </p>
          </div>
        </section>

        <section className="card flex flex-col justify-between p-5 sm:p-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-royal-50 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-royal-700">
              <Users size={11} /> Community over everything
            </span>
            <h2 className="mt-3 font-display text-2xl font-semibold text-ink">Help us keep EKORA trustworthy</h2>
            <p className="mt-2 text-[11px] leading-relaxed text-ink/50">
              If a profile feels off, a message crosses a line or a photo breaks these standards, tell us. You do not
              need to confront the person or prove anything.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {[
                { icon: Flag, label: 'Report a profile or message' },
                { icon: MessageCircleOff, label: 'Block and stop contact' },
                { icon: EyeOff, label: 'Control your visibility' },
                { icon: UserX, label: 'Unmatch without explanation' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-2 rounded-xl border border-ink/[0.05] bg-mist/70 px-3 py-2.5"
                >
                  <item.icon size={13} className="shrink-0 text-royal-600" />
                  <span className="text-[10px] font-semibold text-ink/55">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button variant="primary" icon={ShieldCheck} onClick={() => navigate('/settings')} className="flex-1">
              Safety settings
            </Button>
            <Button variant="outline" icon={CreditCard} onClick={() => navigate('/membership')} className="flex-1">
              Membership & safety
            </Button>
          </div>
        </section>
      </div>

      <div className="flex flex-col items-center gap-2 rounded-2xl bg-mist px-4 py-4 text-center">
        <div className="flex items-center gap-1.5">
          <Badge tone="gold" size="sm" icon={Sparkles}>
            Thank you
          </Badge>
          <span className="text-[10px] font-semibold text-ink/45">for helping EKORA stay intentional</span>
        </div>
        <p className="max-w-2xl text-[10px] leading-relaxed text-ink/40">
          These guidelines may evolve as our community grows. Material changes will be communicated in the app. By using
          EKORA, you agree to follow them and to treat every member with dignity.
        </p>
      </div>
    </div>
  );
}
