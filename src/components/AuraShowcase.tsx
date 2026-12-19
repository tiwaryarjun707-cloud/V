import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight, CheckCircle2, Crown, Lock, Sparkles } from 'lucide-react';
import type { AppTheme, AppView } from '../types/vplatform';
import { AuraChromeScene, type AuraFinish, type AuraViewMode } from './AuraChromeScene';
import { validateContactInquiry, type ContactInquiryErrors } from '../utils/vlogic';

gsap.registerPlugin(ScrollTrigger);

interface AuraShowcaseProps {
  theme: AppTheme;
  isPremium: boolean;
  reducedMotion: boolean;
  onSelectTheme: (theme: AppTheme) => void;
  onNavigate: (view: AppView) => void;
  onOpenActivation: () => void;
}

const INNOVATION_PILLARS = [
  {
    index: '01',
    title: 'Real-Time Physically Based 3D',
    description:
      'Every reflective curve inside Aura renders live with studio environment reflections, ACES Filmic tone mapping, and adaptive software-WebGL pacing.',
  },
  {
    index: '02',
    title: 'Two Sovereign Visual Worlds',
    description:
      'Switch seamlessly between V Local’s electric blue glass architecture and V Premium’s pearl white, platinum silver, and metallic gold sanctuary.',
  },
  {
    index: '03',
    title: 'Server-Verified Crown Vault',
    description:
      'Premium elevation never trusts the browser. Secret invitations are validated server-side with constant-time comparison, rate limits, and audit logs.',
  },
  {
    index: '04',
    title: 'Motion Tuned for Every Device',
    description:
      'Particle budgets scale automatically on phones, scroll animations yield to reduced-motion preferences, and composers stay fluid across desktop and mobile.',
  },
];

const GALLERY_EDITIONS = [
  {
    id: 'royal-crown',
    title: 'V Premium — Royal Edition',
    subtitle: 'Gold · Pearl White · Platinum Silver',
    summary:
      'Animated 3D crown identity, gilded message highlights, private Royal Lounge access, and full activation audit history.',
    lockedForRegular: true,
  },
  {
    id: 'local-core',
    title: 'V Local — Original Edition',
    subtitle: 'Obsidian · Electric Blue · Violet',
    summary:
      'Minimalist dark glass messaging with live Firestore channels, smooth bubble motion, notifications, and personal preferences.',
    lockedForRegular: false,
  },
  {
    id: 'aura-spatial',
    title: 'Aura — Your Class',
    subtitle: 'Interactive Chrome · Scroll Choreography',
    summary:
      'A kinetic 3D showcase synchronizing camera drift, orbital rings, and surface finishes directly to your scroll and pointer.',
    lockedForRegular: false,
  },
];

export function AuraShowcase({
  theme,
  isPremium,
  reducedMotion,
  onSelectTheme,
  onNavigate,
  onOpenActivation,
}: AuraShowcaseProps) {
  const isRoyal = theme === 'royal';
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollProgressRef = useRef(0);

  const [finish, setFinish] = useState<AuraFinish>(isRoyal ? 'gold' : 'chrome');
  const [viewMode, setViewMode] = useState<AuraViewMode>('orbital');

  // Contact form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [projectType, setProjectType] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<ContactInquiryErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    setFinish(theme === 'royal' ? 'gold' : 'chrome');
  }, [theme]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      // Master ScrollTrigger syncing scroll progress to Three.js sphere choreography
      ScrollTrigger.create({
        trigger: root,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          scrollProgressRef.current = self.progress;
        },
      });

      if (!reducedMotion) {
        gsap.utils.toArray<HTMLElement>('.aura-reveal').forEach((el) => {
          gsap.fromTo(
            el,
            { y: 20, opacity: 0.35 },
            {
              y: 0,
              opacity: 1,
              duration: 0.55,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: el,
                start: 'top 92%',
                once: true,
              },
            }
          );
        });
      }
    }, root);

    return () => {
      ctx.revert();
    };
  }, [reducedMotion]);

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const nextErrors = validateContactInquiry({ name, email, projectType, message });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const resp = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, projectType, message }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setServerError(data.error || 'Could not send inquiry. Please review your details.');
      } else {
        setSubmittedRef(String(data.referenceId || 'INQ-V2026'));
        setName('');
        setEmail('');
        setProjectType('');
        setMessage('');
        setErrors({});
      }
    } catch {
      setServerError('Unable to reach the server. Please try again shortly.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      {/* Persistent full-screen 3D chrome canvas behind the Aura scroll story */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <AuraChromeScene
          theme={theme}
          finish={finish}
          viewMode={viewMode}
          reducedMotion={reducedMotion}
          scrollProgressRef={scrollProgressRef}
        />
      </div>

      {/* Subtle readability gradient scrim */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-0 pointer-events-none transition-colors duration-500 ${
          isRoyal
            ? 'bg-gradient-to-b from-[#faf8f3]/38 via-[#f5f1e7]/52 to-[#faf8f3]/86'
            : 'bg-gradient-to-b from-[#05060a]/35 via-[#05060a]/55 to-[#05060a]/88'
        }`}
      />

      {/* 1. CINEMATIC HERO */}
      <section className="relative z-10 min-h-[calc(100vh-76px)] flex flex-col justify-between px-6 md:px-12 lg:px-16 pt-16 pb-10 max-w-7xl mx-auto">
        <div className="max-w-3xl my-auto">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className={`text-xs uppercase tracking-[0.28em] mb-5 font-medium ${
              isRoyal ? 'text-[#8c6b22]' : 'text-blue-300'
            }`}
          >
            Aura — Your Class · Powered by V
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            style={{
              fontFamily: isRoyal ? 'var(--font-royal)' : 'var(--font-display)',
              fontSize: 'clamp(2.85rem, 7vw, 6.1rem)',
              textWrap: 'balance',
            }}
            className="font-semibold leading-[0.98] tracking-tight mb-6"
          >
            <span className={isRoyal ? 'royal-text-gradient' : 'local-text-gradient'}>
              BEYOND REALITY
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.18 }}
            className={`text-base md:text-lg max-w-xl leading-relaxed mb-9 ${
              isRoyal ? 'text-[#4c4437]' : 'text-slate-300'
            }`}
          >
            A futuristic digital kingdom combining real-time 3D sculpture, live messaging, and two distinct worlds. Enter the electric Original Edition or elevate into V Premium.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.28 }}
            className="flex flex-wrap items-center gap-4"
          >
            <button
              type="button"
              onClick={() => onNavigate('messages')}
              className={`px-7 py-3.5 rounded-full text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                isRoyal ? 'royal-btn' : 'local-btn'
              }`}
            >
              <span>Enter Messages</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('interactive-showcase');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`px-7 py-3.5 rounded-full text-sm font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                isRoyal
                  ? 'border-amber-700/35 bg-white/75 text-[#2b2419] hover:border-amber-700/65'
                  : 'border-slate-500/40 bg-slate-900/70 text-slate-100 hover:border-blue-400/65'
              }`}
            >
              Explore 3D Showcase
            </button>
          </motion.div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-6 pt-10 border-t border-current/10">
          <p
            style={{ fontFamily: isRoyal ? 'var(--font-royal)' : 'var(--font-display)' }}
            className={`text-sm tracking-[0.14em] uppercase ${
              isRoyal ? 'text-[#7d5e19]' : 'text-slate-300'
            }`}
          >
            V — NOT EVERYONE GETS THE CROWN.
          </p>

          <a
            href="#about-nexora"
            className={`inline-flex items-center gap-2 text-xs tracking-widest uppercase transition-opacity hover:opacity-100 opacity-75 ${
              isRoyal ? 'text-[#5c5344]' : 'text-slate-300'
            }`}
          >
            <span>Scroll to discover</span>
            <ArrowDown className="w-3.5 h-3.5 animate-bounce" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* 2. ABOUT NEXORA */}
      <section
        id="about-nexora"
        className="relative z-10 py-24 md:py-32 px-6 md:px-12 lg:px-16 max-w-7xl mx-auto"
      >
        <div className="grid lg:grid-cols-12 gap-12 items-start aura-reveal">
          <div className="lg:col-span-5">
            <p className={`text-xs uppercase tracking-[0.22em] mb-3 ${isRoyal ? 'text-amber-800' : 'text-blue-400'}`}>
              01 · About Nexora
            </p>
            <h2
              style={{ fontFamily: isRoyal ? 'var(--font-royal)' : 'var(--font-display)' }}
              className="text-3xl md:text-5xl font-semibold tracking-tight leading-tight"
            >
              Crafted for presence, motion, and distinction.
            </h2>
          </div>
          <div className="lg:col-span-7 space-y-6">
            <p className={`text-base md:text-lg leading-relaxed ${isRoyal ? 'text-[#4c4437]' : 'text-slate-300'}`}>
              Nexora built the V platform and the Aura spatial interface on a single conviction: software should feel alive under your hands without sacrificing clarity, speed, or real security.
            </p>
            <div className="grid sm:grid-cols-3 gap-6 pt-6 border-t border-current/12 tabular-nums">
              <div>
                <p className={`text-3xl font-semibold ${isRoyal ? 'text-[#7d5b14]' : 'text-blue-300'}`}>2</p>
                <p className={`text-xs mt-1 ${isRoyal ? 'text-stone-600' : 'text-slate-400'}`}>Independent Visual Worlds</p>
              </div>
              <div>
                <p className={`text-3xl font-semibold ${isRoyal ? 'text-[#7d5b14]' : 'text-purple-300'}`}>60 fps</p>
                <p className={`text-xs mt-1 ${isRoyal ? 'text-stone-600' : 'text-slate-400'}`}>Adaptive Motion Budget</p>
              </div>
              <div>
                <p className={`text-3xl font-semibold ${isRoyal ? 'text-[#7d5b14]' : 'text-slate-100'}`}>100%</p>
                <p className={`text-xs mt-1 ${isRoyal ? 'text-stone-600' : 'text-slate-400'}`}>Server-Verified Elevation</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE 3D SHOWCASE */}
      <section
        id="interactive-showcase"
        className="relative z-10 py-24 md:py-28 px-6 md:px-12 lg:px-16 max-w-7xl mx-auto"
      >
        <div className={`rounded-3xl p-8 md:p-12 aura-reveal ${isRoyal ? 'royal-metallic-border' : 'local-card'}`}>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-xl">
              <p className={`text-xs uppercase tracking-[0.22em] mb-3 ${isRoyal ? 'text-amber-800' : 'text-blue-400'}`}>
                02 · Interactive 3D Showcase
              </p>
              <h2
                style={{ fontFamily: isRoyal ? 'var(--font-royal)' : 'var(--font-display)' }}
                className="text-3xl md:text-4xl font-semibold tracking-tight mb-3"
              >
                Command the chrome sphere directly.
              </h2>
              <p className={`text-sm leading-relaxed ${isRoyal ? 'text-stone-600' : 'text-slate-300'}`}>
                Move your pointer or scroll the page to steer the live Three.js sculpture behind this deck. Switch finishes and ring choreography below.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              {/* Surface Finish Switcher */}
              <div>
                <p className={`text-[11px] uppercase tracking-widest mb-2 ${isRoyal ? 'text-stone-500' : 'text-slate-400'}`}>
                  Surface Finish
                </p>
                <div className={`inline-flex p-1 rounded-xl border ${isRoyal ? 'bg-white/70 border-amber-500/25' : 'bg-black/40 border-slate-700/60'}`}>
                  {([
                    { id: 'chrome', label: 'Chrome' },
                    { id: 'gold', label: 'Gold' },
                    { id: 'obsidian', label: 'Obsidian' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFinish(opt.id)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        finish === opt.id
                          ? isRoyal
                            ? 'bg-amber-600 text-white'
                            : 'bg-blue-600 text-white'
                          : isRoyal
                          ? 'text-stone-600 hover:text-stone-900'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Geometry View Mode */}
              <div>
                <p className={`text-[11px] uppercase tracking-widest mb-2 ${isRoyal ? 'text-stone-500' : 'text-slate-400'}`}>
                  Formation
                </p>
                <div className={`inline-flex p-1 rounded-xl border ${isRoyal ? 'bg-white/70 border-amber-500/25' : 'bg-black/40 border-slate-700/60'}`}>
                  {([
                    { id: 'orbital', label: 'Orbital' },
                    { id: 'sculptural', label: 'Expanded' },
                    { id: 'minimal', label: 'Pure Core' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setViewMode(opt.id)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        viewMode === opt.id
                          ? isRoyal
                            ? 'bg-[#1a1712] text-amber-200'
                            : 'bg-indigo-600 text-white'
                          : isRoyal
                          ? 'text-stone-600 hover:text-stone-900'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. INNOVATION AND TECHNOLOGY */}
      <section className="relative z-10 py-24 px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
        <div className="mb-12 aura-reveal">
          <p className={`text-xs uppercase tracking-[0.22em] mb-3 ${isRoyal ? 'text-amber-800' : 'text-blue-400'}`}>
            03 · Innovation &amp; Technology
          </p>
          <h2
            style={{ fontFamily: isRoyal ? 'var(--font-royal)' : 'var(--font-display)' }}
            className="text-3xl md:text-5xl font-semibold tracking-tight max-w-2xl"
          >
            Engineered as an interactive kingdom.
          </h2>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {INNOVATION_PILLARS.map((pillar) => (
            <div
              key={pillar.index}
              className={`aura-reveal rounded-3xl p-8 transition-transform duration-200 hover:-translate-y-1 ${
                isRoyal ? 'royal-card' : 'local-card'
              }`}
            >
              <p className={`text-xs font-semibold tabular-nums mb-4 ${isRoyal ? 'text-amber-700' : 'text-blue-400'}`}>
                {pillar.index}.
              </p>
              <h3 className="text-xl font-semibold tracking-tight mb-3">{pillar.title}</h3>
              <p className={`text-sm leading-relaxed ${isRoyal ? 'text-stone-600' : 'text-slate-300'}`}>
                {pillar.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. INTERACTIVE PRODUCT GALLERY */}
      <section className="relative z-10 py-24 px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
        <div className="mb-12 aura-reveal">
          <p className={`text-xs uppercase tracking-[0.22em] mb-3 ${isRoyal ? 'text-amber-800' : 'text-blue-400'}`}>
            04 · Interactive Gallery
          </p>
          <h2
            style={{ fontFamily: isRoyal ? 'var(--font-royal)' : 'var(--font-display)' }}
            className="text-3xl md:text-5xl font-semibold tracking-tight"
          >
            Explore the V ecosystem.
          </h2>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {GALLERY_EDITIONS.map((item) => {
            const isLocked = item.lockedForRegular && !isPremium;
            return (
              <div
                key={item.id}
                className={`aura-reveal rounded-3xl p-8 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-1 ${
                  item.id === 'royal-crown'
                    ? isRoyal
                      ? 'royal-metallic-border'
                      : 'border border-amber-500/40 bg-gradient-to-br from-[#19140a] to-[#0a0805] text-amber-50'
                    : isRoyal
                    ? 'royal-card'
                    : 'local-card'
                }`}
              >
                <div>
                  <p
                    className={`text-xs mb-3 ${
                      item.id === 'royal-crown'
                        ? isRoyal
                          ? 'text-amber-800'
                          : 'text-amber-300'
                        : isRoyal
                        ? 'text-stone-500'
                        : 'text-slate-400'
                    }`}
                  >
                    {item.subtitle}
                  </p>
                  <h3
                    style={item.id === 'royal-crown' ? { fontFamily: 'var(--font-royal)' } : undefined}
                    className="text-2xl font-semibold tracking-tight mb-3"
                  >
                    {item.title}
                  </h3>
                  <p
                    className={`text-sm leading-relaxed mb-8 ${
                      item.id === 'royal-crown'
                        ? isRoyal
                          ? 'text-stone-600'
                          : 'text-amber-100/75'
                        : isRoyal
                        ? 'text-stone-600'
                        : 'text-slate-300'
                    }`}
                  >
                    {item.summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {item.id === 'royal-crown' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onSelectTheme('royal')}
                        className="royal-btn px-5 py-2.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {isPremium ? 'Active Royal Edition' : 'Preview Royal Edition'}
                      </button>
                      {isLocked && (
                        <button
                          type="button"
                          onClick={onOpenActivation}
                          className="inline-flex items-center gap-1.5 text-xs font-medium underline underline-offset-4 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Unlock</span>
                        </button>
                      )}
                    </>
                  ) : item.id === 'local-core' ? (
                    <button
                      type="button"
                      onClick={() => onSelectTheme('local')}
                      className="local-btn px-5 py-2.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Enter Original Edition
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate('profile')}
                      className={`px-5 py-2.5 rounded-full text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                        isRoyal
                          ? 'border-amber-700/35 hover:bg-amber-900/5'
                          : 'border-slate-500/40 hover:bg-white/10'
                      }`}
                    >
                      View 3D Profile
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. CINEMATIC EXPERIENCE: DUAL-THEME COMPARISON */}
      <section className="relative z-10 py-24 px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
        <div className="aura-reveal rounded-3xl overflow-hidden grid md:grid-cols-2 border border-current/15 shadow-2xl">
          {/* Royal Edition side */}
          <div className="bg-gradient-to-br from-[#fdfbf7] via-[#f5eee0] to-[#eceef2] text-[#1a1712] p-10 md:p-12 flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.22em] text-[#8c6b22] mb-4 font-semibold">
                <Crown className="w-4 h-4" aria-hidden="true" />
                <span>Theme 01 · Royal Edition</span>
              </div>
              <h3
                style={{ fontFamily: 'var(--font-royal)' }}
                className="text-3xl font-semibold mb-3"
              >
                Gold, Pearl &amp; Platinum
              </h3>
              <p className="text-sm text-[#5c5344] leading-relaxed mb-8">
                Designed for verified V Premium members with gilded message highlights, animated 3D crown identity, metallic borders, and private Royal Lounge access.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectTheme('royal')}
                className="royal-btn px-6 py-3 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {theme === 'royal' ? 'Viewing Royal Edition' : 'Switch to Royal'}
              </button>
              {!isPremium && (
                <button
                  type="button"
                  onClick={onOpenActivation}
                  className="text-xs font-semibold text-[#7d5b14] underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Activate V Premium
                </button>
              )}
            </div>
          </div>

          {/* Local Edition side */}
          <div className="bg-gradient-to-br from-[#05070e] via-[#0b1020] to-[#120d26] text-slate-100 p-10 md:p-12 flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.22em] text-blue-300 mb-4 font-semibold">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Theme 02 · Original Edition</span>
              </div>
              <h3
                style={{ fontFamily: 'var(--font-display)' }}
                className="text-3xl font-semibold mb-3"
              >
                Obsidian, Electric Blue &amp; Violet
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed mb-8">
                The signature V Local environment. Sleek dark glass surfaces, responsive animated message bubbles, and minimalist focus built for everyday speed.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onSelectTheme('local')}
                className="local-btn px-6 py-3 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {theme === 'local' ? 'Viewing Original Edition' : 'Switch to Original'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 7. CONTACT SECTION */}
      <section
        id="contact-section"
        className="relative z-10 py-24 px-6 md:px-12 lg:px-16 max-w-7xl mx-auto"
      >
        <div className={`aura-reveal rounded-3xl p-8 md:p-12 grid lg:grid-cols-12 gap-10 ${isRoyal ? 'royal-card' : 'local-card'}`}>
          <div className="lg:col-span-5">
            <p className={`text-xs uppercase tracking-[0.22em] mb-3 ${isRoyal ? 'text-amber-800' : 'text-blue-400'}`}>
              05 · Contact Nexora &amp; V
            </p>
            <h2
              style={{ fontFamily: isRoyal ? 'var(--font-royal)' : 'var(--font-display)' }}
              className="text-3xl md:text-4xl font-semibold tracking-tight mb-4"
            >
              Start a private conversation.
            </h2>
            <p className={`text-sm leading-relaxed mb-6 ${isRoyal ? 'text-stone-600' : 'text-slate-300'}`}>
              Request custom enterprise experiences, design collaborations, or private membership guidance. Inquiries are validated and saved on the V server.
            </p>
            <p className={`text-xs tabular-nums ${isRoyal ? 'text-stone-500' : 'text-slate-400'}`}>
              concierge@v-kingdom.app · Response within 24 hours
            </p>
          </div>

          <div className="lg:col-span-7">
            {submittedRef ? (
              <div className={`rounded-2xl border p-8 text-center ${isRoyal ? 'bg-white border-amber-500/35' : 'bg-slate-900/80 border-blue-500/35'}`}>
                <CheckCircle2 className={`w-10 h-10 mx-auto mb-4 ${isRoyal ? 'text-amber-700' : 'text-blue-400'}`} />
                <h3 className="text-xl font-semibold mb-2">Inquiry received</h3>
                <p className={`text-sm mb-4 ${isRoyal ? 'text-stone-600' : 'text-slate-300'}`}>
                  Saved securely with reference <span className="font-mono font-semibold">{submittedRef}</span>.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className={`px-6 py-2.5 rounded-full text-xs font-semibold cursor-pointer ${
                    isRoyal ? 'royal-btn' : 'local-btn'
                  }`}
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleInquirySubmit} className="space-y-4" noValidate>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="aura-name" className="block text-xs font-medium mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="aura-name"
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                      }}
                      placeholder="Your name"
                      className={`w-full rounded-xl px-4 py-3 text-sm border focus:outline-none transition-colors ${
                        isRoyal
                          ? 'bg-white/90 border-amber-600/25 focus:border-amber-600 text-stone-900'
                          : 'bg-black/45 border-slate-700 focus:border-blue-500 text-white'
                      }`}
                    />
                    {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
                  </div>
                  <div>
                    <label htmlFor="aura-email" className="block text-xs font-medium mb-1.5">
                      Email Address
                    </label>
                    <input
                      id="aura-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                      }}
                      placeholder="you@domain.com"
                      className={`w-full rounded-xl px-4 py-3 text-sm border focus:outline-none transition-colors ${
                        isRoyal
                          ? 'bg-white/90 border-amber-600/25 focus:border-amber-600 text-stone-900'
                          : 'bg-black/45 border-slate-700 focus:border-blue-500 text-white'
                      }`}
                    />
                    {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="aura-focus" className="block text-xs font-medium mb-1.5">
                    Inquiry Focus
                  </label>
                  <select
                    id="aura-focus"
                    value={projectType}
                    onChange={(e) => {
                      setProjectType(e.target.value);
                      if (errors.projectType) setErrors((prev) => ({ ...prev, projectType: undefined }));
                    }}
                    className={`w-full rounded-xl px-4 py-3 text-sm border focus:outline-none transition-colors ${
                      isRoyal
                        ? 'bg-white/90 border-amber-600/25 focus:border-amber-600 text-stone-900'
                        : 'bg-[#0b0f1b] border-slate-700 focus:border-blue-500 text-white'
                    }`}
                  >
                    <option value="">Select focus</option>
                    <option value="V Premium Membership">V Premium Membership</option>
                    <option value="Spatial 3D Web Design">Spatial 3D Web Design</option>
                    <option value="Brand Collaboration">Brand Collaboration</option>
                    <option value="Technical Support">Technical Support</option>
                  </select>
                  {errors.projectType && <p className="text-xs text-red-500 mt-1">{errors.projectType}</p>}
                </div>

                <div>
                  <label htmlFor="aura-message" className="block text-xs font-medium mb-1.5">
                    Message
                  </label>
                  <textarea
                    id="aura-message"
                    rows={4}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
                    }}
                    placeholder="Share your goals or inquiry details…"
                    className={`w-full rounded-xl px-4 py-3 text-sm border focus:outline-none transition-colors resize-none ${
                      isRoyal
                        ? 'bg-white/90 border-amber-600/25 focus:border-amber-600 text-stone-900'
                        : 'bg-black/45 border-slate-700 focus:border-blue-500 text-white'
                    }`}
                  />
                  {errors.message && <p className="text-xs text-red-500 mt-1">{errors.message}</p>}
                </div>

                {serverError && <p className="text-xs text-red-500">{serverError}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-7 py-3.5 rounded-full text-sm font-semibold cursor-pointer disabled:opacity-60 ${
                    isRoyal ? 'royal-btn' : 'local-btn'
                  }`}
                >
                  {submitting ? 'Sending…' : 'Submit Inquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* 8. PREMIUM FOOTER */}
      <footer
        className={`relative z-10 border-t px-6 md:px-12 lg:px-16 py-12 ${
          isRoyal ? 'border-amber-600/20 text-[#5c5344]' : 'border-slate-800/80 text-slate-400'
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p
              style={{ fontFamily: 'var(--font-royal)' }}
              className={`text-lg font-semibold tracking-wider ${isRoyal ? 'text-[#1a1712]' : 'text-white'}`}
            >
              V · Aura
            </p>
            <p className="text-xs mt-1">V — Not everyone gets the crown.</p>
          </div>
          <nav className="flex flex-wrap items-center gap-6 text-xs font-medium">
            <button type="button" onClick={() => onNavigate('showcase')} className="hover:underline cursor-pointer">
              Showcase
            </button>
            <button type="button" onClick={() => onNavigate('messages')} className="hover:underline cursor-pointer">
              Messages
            </button>
            <button type="button" onClick={() => onNavigate('profile')} className="hover:underline cursor-pointer">
              Profile
            </button>
            <button type="button" onClick={() => onNavigate('settings')} className="hover:underline cursor-pointer">
              Settings
            </button>
          </nav>
          <p className="text-xs tabular-nums">© 2026 V &amp; Nexora Studio</p>
        </div>
      </footer>
    </div>
  );
}
