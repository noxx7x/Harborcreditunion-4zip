import React, { useCallback, useEffect, useRef, useState } from 'react';
import './index.css';
import { authApi, cmsApi, usersApi } from './api.js';

const defaultSettings = { siteName: 'CashPlus', accent: '#4f46e5', description: 'Everyday money, made clearer.' };

const VIEW_DEDUP_STORAGE_KEY = 'cashplus_viewed_pages_v1';
const VIEW_DEDUP_TTL_MS = 30 * 60 * 1000;

function hasRecentClientView(pageId) {
  try {
    const raw = window.sessionStorage.getItem(VIEW_DEDUP_STORAGE_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw);
    const ts = map && typeof map === 'object' ? Number(map[pageId]) : 0;
    return Number.isFinite(ts) && Date.now() - ts < VIEW_DEDUP_TTL_MS;
  } catch {
    return false;
  }
}

function markClientView(pageId) {
  try {
    const raw = window.sessionStorage.getItem(VIEW_DEDUP_STORAGE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const now = Date.now();
    const cleaned = {};
    if (map && typeof map === 'object') {
      for (const [k, v] of Object.entries(map)) {
        if (now - Number(v) < VIEW_DEDUP_TTL_MS) cleaned[k] = v;
      }
    }
    cleaned[pageId] = now;
    window.sessionStorage.setItem(VIEW_DEDUP_STORAGE_KEY, JSON.stringify(cleaned));
  } catch {
    // Ignore storage restrictions
  }
}

function getInitials(name) {
  return String(name || 'CP')
    .trim()
    .split(/\s+/)
    .map(part => part[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'CP';
}

function isSafeInternalPath(path) {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\');
}

function fmtTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const diffMs = Date.now() - d.getTime();
  if (diffMs < 60 * 1000) return 'Just now';
  if (diffMs < 60 * 60 * 1000) return `${Math.floor(diffMs / 60000)}m ago`;
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return `Today, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  }
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtBytes(bytes) {
  if (!Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function Icon({name,size=17}) {
  const paths={grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',pages:'M6 2h9l5 5v15H6zM15 2v6h5M3 6v16',edit:'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4z',image:'M3 4h18v16H3zM8 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm13 6-5-5-8 9',layers:'M12 3 2 8l10 5 10-5-10-5zM2 12l10 5 10-5M2 16l10 5 10-5',users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm13 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.7 2.94-.1-.02a1.7 1.7 0 0 0-1.7.49l-.07.07h-3.4l-.07-.07a1.7 1.7 0 0 0-1.7-.49l-.1.02-1.7-2.94.06-.06A1.7 1.7 0 0 0 9.6 15l-.1-.06v-3.4l.1-.06a1.7 1.7 0 0 0-.34-1.88L9.2 9.54l1.7-2.94.1.02a1.7 1.7 0 0 0 1.7-.49l.07-.07h3.4l.07.07a1.7 1.7 0 0 0 1.7.49l.1-.02 1.7 2.94-.06.06A1.7 1.7 0 0 0 19.4 11.5l.1.06v3.4z',deploy:'M12 2v12m0 0 4-4m-4 4-4-4M4 17v4h16v-4',menu:'M3 6h18M3 12h18M3 18h18',chevron:'m6 9 6 6 6-6',close:'M18 6 6 18M6 6l12 12',plus:'M12 5v14M5 12h14',arrow:'M5 12h14m-6-6 6 6-6 6',check:'M5 12l4 4L19 6',clock:'M12 8v4l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',search:'M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm10 2-4.3-4.3',globe:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm0-20c2.5 2.7 3.4 6 3.4 10s-.9 7.3-3.4 10m0-20c-2.5 2.7-3.4 6-3.4 10s.9 7.3 3.4 10M2 12h20'};
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]||paths.grid}/></svg>;
}
function Link({to,children,className='',...props}) { return <a href={to} className={className} {...props}>{children}</a>; }
function Brand({siteName='CashPlus'}) {
  const label = siteName || 'CashPlus';
  return <Link to="/" className="brand"><span className="brand-mark">{label.charAt(0).toUpperCase()}</span><span>{label}</span></Link>;
}
function fmtNum(n) { return new Intl.NumberFormat('en-US').format(n || 0); }

function PublicNav({links,settings,onSwitch,onAccount,user,onSignOut}) {
  const [open,setOpen]=useState(false);
  return <header className="public-nav"><Brand siteName={settings?.siteName}/><nav className={`public-links ${open?'mobile-nav-open':''}`} aria-label="Main navigation">{links.filter(l=>l.enabled).sort((a,b)=>a.order-b.order).map(l=><Link key={l.id} to={l.href} onClick={()=>setOpen(false)}>{l.label}</Link>)}</nav><div className="public-actions">{user?(user.role==='Customer'?<><button onClick={onAccount} className="btn btn-primary btn-small" title="Open your CashPlus account">My account</button><button onClick={onSignOut} className="btn btn-outline btn-small">Sign out</button></>:<><button onClick={onSwitch} className="btn btn-primary btn-small" title="Open Admin Studio">Admin Studio</button><button onClick={onSignOut} className="btn btn-outline btn-small">Sign out</button></>):(<><Link className="btn btn-outline btn-small" to="/customer/login">Sign in</Link><Link className="btn btn-primary btn-small" to="/register">Get started</Link><button onClick={onSwitch} className="btn btn-quiet btn-small" title="Sign in to Admin Studio">Studio</button></>)}<button className="btn mobile-menu" aria-label="Open navigation" onClick={()=>setOpen(!open)}><Icon name="menu"/></button></div></header>;
}
function Footer({settings,links}) { return <footer className="public-footer"><div className="footer-inner"><div><Brand siteName={settings?.siteName}/><div className="footer-copy" style={{marginTop:13}}>{settings?.description || 'A demo website experience. No live financial services.'}</div></div><div className="footer-links">{links.filter(l=>l.enabled).sort((a,b)=>a.order-b.order).map(l=><Link key={l.id} to={l.href}>{l.label}</Link>)}<Link to="/admin">Admin studio</Link></div></div></footer>; }
function ChartCard() { return <div className="hero-art" aria-label="Illustrative account dashboard"><div className="finance-top"><div className="finance-tile"><label>Illustrative balance</label><div className="balance">$2,047.37</div><div className="balance-sub">+5.2% this month</div></div><div className="finance-tile reward-tile"><label>Rewards earned</label><div className="reward-number">$86.40</div><span style={{fontSize:11}}>Explore rewards &nbsp; →</span></div></div><div className="chart-box"><div className="chart-head"><span>Monthly overview</span><span>Last 30 days</span></div><svg className="chart-svg" viewBox="0 0 520 150" preserveAspectRatio="none"><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#55d4ae"/><stop offset="1" stopColor="#55d4ae" stopOpacity="0"/></linearGradient></defs><path className="spark-fill" d="M0 116 C22 106 42 100 63 94 C82 87 101 108 120 100 C141 91 153 73 172 85 C195 98 210 96 229 75 C248 57 266 91 286 72 C306 54 320 89 337 59 C356 35 380 78 397 72 C415 67 431 42 453 58 C469 68 490 32 520 27 L520 150 L0 150 Z"/><path className="spark-stroke" d="M0 116 C22 106 42 100 63 94 C82 87 101 108 120 100 C141 91 153 73 172 85 C195 98 210 96 229 75 C248 57 266 91 286 72 C306 54 320 89 337 59 C356 35 380 78 397 72 C415 67 431 42 453 58 C469 68 490 32 520 27"/></svg></div></div>; }

const BLOCK_PALETTE = [
  { type: 'text', icon: 'T', label: 'Text' },
  { type: 'heading', icon: 'H', label: 'Heading' },
  { type: 'features', icon: '▦', label: 'Feature cards' },
  { type: 'faq', icon: '≡', label: 'FAQ' },
  { type: 'cta', icon: '↗', label: 'Call to action' },
  { type: 'stats', icon: '▤', label: 'Stats' },
  { type: 'quote', icon: '“', label: 'Quote' },
  { type: 'image', icon: '▧', label: 'Image & text' },
];

const BLOCK_LABELS = Object.fromEntries(BLOCK_PALETTE.map(b => [b.type, b.label]));

let sectionSeq = 0;
function makeSectionId() {
  sectionSeq += 1;
  return `sec-${Date.now()}-${sectionSeq}-${Math.random().toString(36).slice(2, 6)}`;
}

function createSection(type) {
  const id = makeSectionId();
  switch (type) {
    case 'text':
      return {
        id,
        type: 'text',
        eyebrow: 'Editorial note',
        heading: 'Clear details, written in plain language.',
        body: 'Share helpful context, product details, or guidance that supports your visitors in making their next decision.',
      };
    case 'heading':
      return {
        id,
        type: 'heading',
        eyebrow: 'Section overview',
        heading: 'Designed around everyday clarity.',
        subtitle: 'Introduce a new part of the page with a focused heading and short supporting line.',
      };
    case 'features':
      return {
        id,
        type: 'features',
        eyebrow: 'Highlights',
        heading: 'Built to keep things straightforward.',
        subtitle: 'Three practical benefits visitors can scan at a glance.',
        cards: [
          { id: `${id}-c1`, title: 'Clear everyday tools', description: 'Keep track of what matters without digging through menus.' },
          { id: `${id}-c2`, title: 'Useful member benefits', description: 'Thoughtful rewards that fit naturally into daily spending.' },
          { id: `${id}-c3`, title: 'Support within reach', description: 'Straightforward answers whenever a question comes up.' },
        ],
      };
    case 'faq':
      return {
        id,
        type: 'faq',
        eyebrow: 'Common questions',
        heading: 'Answers before you ask.',
        subtitle: 'Clear responses to the details people look for most.',
        items: [
          { id: `${id}-q1`, question: 'How does this feature work?', answer: 'Everything is organized in one clear view so you can review options at your own pace.' },
          { id: `${id}-q2`, question: 'Can I update my preferences later?', answer: 'Yes. Settings can be adjusted anytime without starting over.' },
        ],
      };
    case 'cta':
      return {
        id,
        type: 'cta',
        eyebrow: 'Take the next step',
        heading: 'Ready to see how it fits your day?',
        body: 'Explore the demo experience at your own pace. No live financial account is required.',
        buttonLabel: 'Get started',
        buttonHref: '/register',
        tone: 'dark',
      };
    case 'stats':
      return {
        id,
        type: 'stats',
        eyebrow: 'At a glance',
        heading: 'Numbers that tell a simple story.',
        subtitle: 'Highlight key figures or service commitments in three balanced tiles.',
        items: [
          { id: `${id}-s1`, value: '24/7', label: 'Clear answers whenever you need them' },
          { id: `${id}-s2`, value: '3 min', label: 'To explore the main demo flows' },
          { id: `${id}-s3`, value: '100%', label: 'Plain language, no fine-print maze' },
        ],
      };
    case 'quote':
      return {
        id,
        type: 'quote',
        eyebrow: 'Member perspective',
        quote: 'Good financial tools should make the next step feel obvious, not overwhelming.',
        author: 'CashPlus Editorial · Product philosophy',
        buttonLabel: 'Read our story',
        buttonHref: '/about',
      };
    case 'image':
      return {
        id,
        type: 'image',
        eyebrow: 'Visual highlight',
        heading: 'A closer look at the experience.',
        body: 'Pair a visual focal point with concise copy to explain a workflow, benefit, or story.',
        imageUrl: '',
        caption: 'Illustrative preview panel',
      };
    default:
      return createSection('text');
  }
}

function cloneSection(section) {
  const freshId = makeSectionId();
  const copy = JSON.parse(JSON.stringify(section));
  copy.id = freshId;
  if (Array.isArray(copy.cards)) {
    copy.cards = copy.cards.map((c, idx) => ({ ...c, id: `${freshId}-c${idx}` }));
  }
  if (Array.isArray(copy.items)) {
    copy.items = copy.items.map((it, idx) => ({ ...it, id: `${freshId}-i${idx}` }));
  }
  return copy;
}

const TEMPLATE_PRESETS = {
  t1: {
    name: 'Editorial landing',
    headline: 'Everyday money, made clearer.',
    description: 'A confident, spacious starting point with clear messaging, modular highlights, and a focused next step.',
    sections: [
      {
        type: 'features',
        eyebrow: 'Highlights',
        heading: 'Built to keep everyday decisions straightforward.',
        subtitle: 'Three practical strengths visitors can scan at a glance.',
        cards: [
          { title: 'Clear everyday tools', description: 'Keep track of balances, activity, and next steps without digging through menus.' },
          { title: 'Thoughtful member benefits', description: 'Rewards and offers designed to fit naturally into daily spending.' },
          { title: 'Support within reach', description: 'Plain-language answers and real guidance whenever a question comes up.' },
        ],
      },
      {
        type: 'stats',
        eyebrow: 'At a glance',
        heading: 'Simple on purpose.',
        subtitle: 'A few grounded numbers that communicate clarity and reliability.',
        items: [
          { value: '24/7', label: 'Helpful information whenever you need it' },
          { value: '3 min', label: 'To explore the core experience' },
          { value: '100%', label: 'Plain language with no fine-print maze' },
        ],
      },
      {
        type: 'quote',
        eyebrow: 'Our perspective',
        quote: 'Financial confidence is not about having every answer. It is about knowing where to find the next one.',
        author: 'CashPlus Editorial · Product philosophy',
        buttonLabel: 'Read our story',
        buttonHref: '/about',
      },
      {
        type: 'cta',
        eyebrow: 'Take the next step',
        heading: 'Ready to see how it fits your day?',
        body: 'Explore the CashPlus demo experience at your own pace. No live financial account is required.',
        buttonLabel: 'Get started',
        buttonHref: '/register',
        tone: 'dark',
      },
    ],
  },
  t2: {
    name: 'Bento showcase',
    headline: 'Money, made more manageable.',
    description: 'Explain product capabilities with a balanced feature grid, a visual highlight, and clear key figures.',
    sections: [
      {
        type: 'features',
        eyebrow: 'Core capabilities',
        heading: 'Thoughtful tools for everyday clarity.',
        subtitle: 'Group key product strengths into scannable cards.',
        cards: [
          { title: 'Everyday overview', description: 'See what matters now and what is coming next in one calm layout.' },
          { title: 'Privacy & controls', description: 'Clear settings and practical safeguards at every step.' },
          { title: 'Digital access', description: 'Review details online whenever it works for your schedule.' },
          { title: 'Spending insights', description: 'Understand monthly patterns with simple visual summaries.' },
        ],
      },
      {
        type: 'image',
        eyebrow: 'Product walkthrough',
        heading: 'A closer look at the workspace.',
        body: 'Pair a visual preview with concise copy to highlight how a key workflow saves time and removes friction.',
        imageUrl: '',
        caption: 'Add a product screenshot or visual from the inspector',
      },
      {
        type: 'stats',
        eyebrow: 'Why teams choose it',
        heading: 'Measured around everyday usefulness.',
        subtitle: 'Back up product claims with three balanced proof points.',
        items: [
          { value: '6', label: 'Core workflows organized in one place' },
          { value: '< 2 min', label: 'To review monthly patterns and highlights' },
          { value: '1 view', label: 'Consistent across desktop and mobile' },
        ],
      },
      {
        type: 'cta',
        eyebrow: 'Explore further',
        heading: 'See every feature in context.',
        body: 'Walk through the interactive pages or reach out if you have questions about how CashPlus works.',
        buttonLabel: 'Explore services',
        buttonHref: '/services',
        tone: 'dark',
      },
    ],
  },
  t3: {
    name: 'Rewards showcase',
    headline: 'A little more back in your day.',
    description: 'Highlight member perks, simple tiers, and real stories in a warm, approachable layout.',
    sections: [
      {
        type: 'features',
        eyebrow: 'Member perks',
        heading: 'Rewards that fit how you already spend.',
        subtitle: 'Present everyday offers and tiers in clear, scannable blocks.',
        cards: [
          { title: 'Curated offers', description: 'Discover relevant benefits across everyday categories without hunting for codes.' },
          { title: 'Earn as you go', description: 'Simple milestones that connect daily activity to meaningful rewards.' },
          { title: 'Clear tracking', description: 'Review earned rewards and upcoming perks in one straightforward view.' },
        ],
      },
      {
        type: 'stats',
        eyebrow: 'Program highlights',
        heading: 'Straightforward from day one.',
        subtitle: 'Summarize the value of your rewards program at a glance.',
        items: [
          { value: '3 tiers', label: 'Simple progression with transparent criteria' },
          { value: '40+', label: 'Illustrative everyday partner categories' },
          { value: '$0', label: 'Extra complexity to track what you earned' },
        ],
      },
      {
        type: 'quote',
        eyebrow: 'Member story',
        quote: 'The best rewards are the ones you do not have to chase—they just show up when you need them.',
        author: 'CashPlus Member Perspectives',
        buttonLabel: 'See features',
        buttonHref: '/features',
      },
      {
        type: 'faq',
        eyebrow: 'Rewards FAQ',
        heading: 'Common questions about benefits.',
        subtitle: 'Set clear expectations right alongside your offers.',
        items: [
          { question: 'How do member rewards work?', answer: 'Eligible activity is summarized in a single rewards view so you can see what you have earned anytime.' },
          { question: 'Are these live financial offers?', answer: 'This workspace is a demonstration experience—replace this copy with your live program terms before publishing.' },
        ],
      },
      {
        type: 'cta',
        eyebrow: 'Get started',
        heading: 'Make everyday moments go further.',
        body: 'Preview the CashPlus onboarding flow or explore more member features.',
        buttonLabel: 'Get started',
        buttonHref: '/register',
        tone: 'dark',
      },
    ],
  },
  t4: {
    name: 'Contact split',
    headline: 'We are here to help.',
    description: 'Point visitors to the right support channel with clear hours, quick answers, and a direct next step.',
    sections: [
      {
        type: 'heading',
        eyebrow: 'Support hours',
        heading: 'A human answer is always close.',
        subtitle: 'Available every day with clear routing for general questions, account guidance, and business inquiries.',
      },
      {
        type: 'features',
        eyebrow: 'Ways to reach us',
        heading: 'Choose the channel that fits your question.',
        subtitle: 'Help visitors land in the right place on the first try.',
        cards: [
          { title: 'General questions', description: 'Quick guidance on getting started, features, and navigating the site.' },
          { title: 'Member support', description: 'Dedicated assistance for everyday questions and account preferences.' },
          { title: 'Business inquiries', description: 'Connect with our team about partnerships and business workflows.' },
        ],
      },
      {
        type: 'faq',
        eyebrow: 'Before you write',
        heading: 'Quick answers to common requests.',
        subtitle: 'Deflect routine questions with concise, helpful replies.',
        items: [
          { question: 'How quickly does the support team respond?', answer: 'Most inquiries receive a clear reply within one business day.' },
          { question: 'Where can I browse self-service help?', answer: 'Visit our Help center for searchable answers on getting started and settings.' },
        ],
      },
      {
        type: 'cta',
        eyebrow: 'Self-service help',
        heading: 'Looking for an immediate answer?',
        body: 'Browse our frequently asked questions for step-by-step guidance.',
        buttonLabel: 'Visit help center',
        buttonHref: '/faq',
        tone: 'dark',
      },
    ],
  },
  t5: {
    name: 'Help center',
    headline: 'Straightforward answers, without the small print.',
    description: 'Organize common questions into scannable topics with a clear path to human support.',
    sections: [
      {
        type: 'features',
        eyebrow: 'Browse by topic',
        heading: 'Find the right guide faster.',
        subtitle: 'Group help articles around the questions visitors ask most often.',
        cards: [
          { title: 'Getting started', description: 'Walk through setup steps and key pages in a few minutes.' },
          { title: 'Everyday features', description: 'Learn how tools, summaries, and preferences work together.' },
          { title: 'Privacy & security', description: 'Understand how settings and controls keep your workspace safe.' },
        ],
      },
      {
        type: 'faq',
        eyebrow: 'Frequently asked',
        heading: 'Answers to the essentials.',
        subtitle: 'Expand any question to review the full explanation.',
        items: [
          { question: 'How do I get started?', answer: 'Start from the main overview or use Get started to preview the onboarding flow.' },
          { question: 'Can I update my preferences later?', answer: 'Yes. Preferences and page settings can be adjusted anytime without starting over.' },
          { question: 'How is workspace content stored?', answer: 'Published pages, navigation links, settings, and media are persisted in the shared database.' },
          { question: 'How can I contact the team?', answer: 'Use the Contact page whenever you want a direct answer from our support team.' },
        ],
      },
      {
        type: 'cta',
        eyebrow: 'Still need a hand?',
        heading: 'Talk with a real person.',
        body: 'If you did not find what you were looking for above, send us a quick note and we will point you in the right direction.',
        buttonLabel: 'Contact our team',
        buttonHref: '/contact',
        tone: 'light',
      },
    ],
  },
  t6: {
    name: 'Editorial story',
    headline: 'A better relationship with money.',
    description: 'Share your company mission, principles, and the people behind the work in a calm editorial layout.',
    sections: [
      {
        type: 'text',
        eyebrow: 'Our mission',
        heading: 'Make the important things easier to understand.',
        body: 'We started with a simple observation: most financial tools bury everyday clarity behind unnecessary jargon. Our work focuses on plain language, thoughtful design, and support that makes the next step feel obvious.',
      },
      {
        type: 'image',
        eyebrow: 'Behind the work',
        heading: 'Designed around real everyday decisions.',
        body: 'Every layout and interaction is tested against one standard: does this help someone make a calmer, better-informed choice?',
        imageUrl: '',
        caption: 'Add a team photo or editorial visual in the inspector',
      },
      {
        type: 'quote',
        eyebrow: 'Guiding principle',
        quote: 'Clarity is a service in itself. When people understand their options, confidence follows naturally.',
        author: 'CashPlus Founders · Design principles',
        buttonLabel: 'Explore features',
        buttonHref: '/features',
      },
      {
        type: 'stats',
        eyebrow: 'How we work',
        heading: 'Built on steady commitments.',
        subtitle: 'Three principles that shape every release.',
        items: [
          { value: 'Plain', label: 'Language before financial jargon' },
          { value: 'Human', label: 'Support when a real question comes up' },
          { value: 'Calm', label: 'Interfaces designed for focus, not noise' },
        ],
      },
      {
        type: 'cta',
        eyebrow: 'Continue exploring',
        heading: 'See our principles in action.',
        body: 'Take a look at the tools and pages built with this approach.',
        buttonLabel: 'Explore CashPlus',
        buttonHref: '/features',
        tone: 'dark',
      },
    ],
  },
};

function resolveTemplatePreset(templateKeyOrName) {
  if (!templateKeyOrName) return TEMPLATE_PRESETS.t1;
  if (TEMPLATE_PRESETS[templateKeyOrName]) return TEMPLATE_PRESETS[templateKeyOrName];
  const normalized = String(templateKeyOrName).trim().toLowerCase();
  const byName = Object.values(TEMPLATE_PRESETS).find(
    preset => preset.name.toLowerCase() === normalized
  );
  return byName || TEMPLATE_PRESETS.t1;
}

function instantiateTemplateSections(preset) {
  const source = preset?.sections || [];
  return source.map(section => cloneSection(section));
}

function buildTemplateContent(templateKeyOrName, pageTitle) {
  const preset = resolveTemplatePreset(templateKeyOrName);
  const cleanTitle = String(pageTitle || '').trim();
  return {
    headline: cleanTitle || preset.headline,
    description: preset.description,
    sections: instantiateTemplateSections(preset),
  };
}

function getTemplateSectionLabels(templateKeyOrName) {
  const preset = resolveTemplatePreset(templateKeyOrName);
  return (preset.sections || []).map(s => BLOCK_LABELS[s.type] || s.type);
}

function getSectionSummary(section) {
  return section.heading || section.quote || BLOCK_LABELS[section.type] || 'Section';
}

function SectionRenderer({ section, preview = false }) {
  const [openFaq, setOpenFaq] = useState(0);
  const ActionButton = ({ href, className, style, children }) =>
    preview ? (
      <span className={className} style={style}>{children}</span>
    ) : (
      <Link to={href || '/'} className={className} style={style}>{children}</Link>
    );

  if (section.type === 'text') {
    return (
      <section className={preview ? 'preview-section' : 'section custom-section'}>
        {section.eyebrow && <span className="eyebrow">{section.eyebrow}</span>}
        {section.heading && <h2>{section.heading}</h2>}
        {section.body && <p className="custom-text-body">{section.body}</p>}
      </section>
    );
  }

  if (section.type === 'heading') {
    return (
      <section className={preview ? 'preview-section' : 'section custom-section'}>
        <div className="section-heading" style={{ marginBottom: 0 }}>
          <div>
            {section.eyebrow && <span className="eyebrow">{section.eyebrow}</span>}
            {section.heading && <h2>{section.heading}</h2>}
          </div>
          {section.subtitle && <p className="section-intro">{section.subtitle}</p>}
        </div>
      </section>
    );
  }

  if (section.type === 'features') {
    const cards = section.cards || [];
    return (
      <section className={preview ? 'preview-section' : 'section custom-section'}>
        {(section.eyebrow || section.heading || section.subtitle) && (
          <div className="section-heading">
            <div>
              {section.eyebrow && <span className="eyebrow">{section.eyebrow}</span>}
              {section.heading && <h2>{section.heading}</h2>}
            </div>
            {section.subtitle && <p className="section-intro">{section.subtitle}</p>}
          </div>
        )}
        <div className="content-grid">
          {cards.map((card, idx) => (
            <article className="content-card" key={card.id || idx}>
              <div className="icon-box">
                <Icon name={['layers', 'check', 'clock', 'users', 'grid', 'globe'][idx % 6]} size={preview ? 14 : 17} />
              </div>
              <h3>{card.title || 'Feature title'}</h3>
              <p>{card.description || 'Add a short description.'}</p>
            </article>
          ))}
        </div>
      </section>
    );
  }

  if (section.type === 'faq') {
    const items = section.items || [];
    return (
      <section className={preview ? 'preview-section' : 'section custom-section'}>
        {(section.eyebrow || section.heading || section.subtitle) && (
          <div className="section-heading">
            <div>
              {section.eyebrow && <span className="eyebrow">{section.eyebrow}</span>}
              {section.heading && <h2>{section.heading}</h2>}
            </div>
            {section.subtitle && <p className="section-intro">{section.subtitle}</p>}
          </div>
        )}
        <div className="faq-list">
          {items.map((item, idx) => {
            const isOpen = preview ? true : openFaq === idx;
            return (
              <div className="faq-item" key={item.id || idx}>
                {preview ? (
                  <div className="faq-question" style={{ cursor: 'inherit' }}>
                    <span>{item.question || 'Question'}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="faq-question"
                    onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                    aria-expanded={isOpen}
                  >
                    {item.question || 'Question'}
                    <Icon name={isOpen ? 'close' : 'plus'} size={16} />
                  </button>
                )}
                {isOpen && <div className="faq-answer">{item.answer || 'Answer text.'}</div>}
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (section.type === 'cta') {
    const dark = section.tone !== 'light';
    return (
      <section className={preview ? 'preview-section' : 'section custom-section'}>
        <div className={`feature-panel ${dark ? 'dark' : ''}`}>
          {section.eyebrow && (
            <span className="eyebrow" style={dark ? { color: '#c7c9ff' } : undefined}>
              {section.eyebrow}
            </span>
          )}
          {section.heading && <h3>{section.heading}</h3>}
          {section.body && <p>{section.body}</p>}
          {section.buttonLabel && (
            <ActionButton
              href={section.buttonHref || '/register'}
              className={`btn ${dark ? 'btn-primary' : 'btn-dark'} ${preview ? 'btn-small' : ''}`}
            >
              {section.buttonLabel} <Icon name="arrow" size={preview ? 12 : 14} />
            </ActionButton>
          )}
        </div>
      </section>
    );
  }

  if (section.type === 'stats') {
    const items = section.items || [];
    return (
      <section className={preview ? 'preview-section' : 'section custom-section'}>
        {(section.eyebrow || section.heading || section.subtitle) && (
          <div className="section-heading">
            <div>
              {section.eyebrow && <span className="eyebrow">{section.eyebrow}</span>}
              {section.heading && <h2>{section.heading}</h2>}
            </div>
            {section.subtitle && <p className="section-intro">{section.subtitle}</p>}
          </div>
        )}
        <div className="stat-grid">
          {items.map((item, idx) => (
            <div className="stat" key={item.id || idx}>
              <strong>{item.value || '0'}</strong>
              <span>{item.label || 'Metric label'}</span>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (section.type === 'quote') {
    return (
      <section className={preview ? 'preview-section' : 'section custom-section'}>
        <div className="testimonial">
          <div>
            {section.eyebrow && <span className="eyebrow">{section.eyebrow}</span>}
            <blockquote>“{section.quote || 'Add a quote.'}”</blockquote>
            {section.author && <div className="test-author">{section.author}</div>}
          </div>
          {section.buttonLabel && (
            <ActionButton
              href={section.buttonHref || '/about'}
              className={`btn btn-outline ${preview ? 'btn-small' : ''}`}
            >
              {section.buttonLabel} <Icon name="arrow" size={preview ? 12 : 14} />
            </ActionButton>
          )}
        </div>
      </section>
    );
  }

  if (section.type === 'image') {
    return (
      <section className={preview ? 'preview-section' : 'section custom-section'}>
        <div className="split-feature">
          <div className="feature-panel">
            {section.eyebrow && <span className="eyebrow">{section.eyebrow}</span>}
            {section.heading && <h3>{section.heading}</h3>}
            {section.body && <p>{section.body}</p>}
          </div>
          <div className="custom-media-box">
            {section.imageUrl ? (
              <>
                <img src={section.imageUrl} alt={section.caption || section.heading || 'Section visual'} />
                {section.caption && <div className="custom-media-caption">{section.caption}</div>}
              </>
            ) : (
              <div className="custom-media-placeholder">
                <Icon name="image" size={preview ? 20 : 26} />
                <span>{section.caption || 'Choose from Media library or add an image URL'}</span>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  return null;
}

function CustomSections({ sections }) {
  if (!Array.isArray(sections) || sections.length === 0) return null;
  return (
    <>
      {sections.map(section => (
        <SectionRenderer key={section.id} section={section} />
      ))}
    </>
  );
}

function HomePage({settings,page}) {
 const headline=page?.content?.headline||'Your financial journey starts here.';
 const split=headline.lastIndexOf(' ');
 return <><main className="page-width"><section className="hero"><div><span className="eyebrow"><span className="eyebrow-dot"/> Your money, in good company</span><h1>{headline.slice(0,split)} <em>{headline.slice(split+1)}</em></h1><p className="hero-copy">{page?.content?.description||'A clearer way to manage everyday money. Thoughtful tools, useful rewards, and support that stays close when you need it.'}</p><div className="hero-ctas"><Link to="/register" className="btn btn-primary">Get started <Icon name="arrow" size={15}/></Link><Link to="/features" className="btn btn-outline">Explore CashPlus</Link></div><div className="hero-note"><span className="eyebrow-dot"/> This is a demonstration website. No banking actions are available.</div></div><ChartCard/></section>
 <section className="bento" aria-label="Highlights">{[['layers','Rewards that add up','Make everyday moments go a little further with considered member benefits.'],['check','Security, taken seriously','Tools designed around your privacy, with clear controls at every step.'],['clock','Everyday access','Manage the details that matter, whenever it works for you.'],['users','Here when you need us','Find straightforward answers and reach a real support team.']].map(([i,t,d])=><article className="bento-card" key={t}><div className="icon-box"><Icon name={i}/></div><h3>{t}</h3><p>{d}</p></article>)}</section>
 <CustomSections sections={page?.content?.sections}/>
 <div className="partner-row"><span>EVERYDAY, MADE CLEARER</span><span>PERSONAL</span><span>THOUGHTFUL</span><span>ALWAYS HERE</span></div>
 <section className="section"><div className="section-heading"><div><span className="eyebrow">A better everyday</span><h2>Good money habits<br/>start with good tools.</h2></div><p className="section-intro">Clarity is a service in itself. CashPlus brings your everyday money into focus without making the small things feel complicated.</p></div><div className="split-feature"><div className="feature-panel dark"><span className="eyebrow" style={{color:'#c7c9ff'}}>Built for real life</span><h3>More confidence in the small decisions.</h3><p>Understand what is happening, see what comes next, and make the choices that work for you.</p><Link to="/features" className="btn btn-outline" style={{background:'transparent',color:'white',borderColor:'#414653'}}>See the details <Icon name="arrow" size={14}/></Link></div><div className="feature-panel"><span className="eyebrow">Rewards, thoughtfully</span><h3>Recognized for the things you already do.</h3><p>Discover member offers and useful benefits that feel relevant to your life, not like another thing to manage.</p><Link to="/rewards" className="btn btn-outline">Explore rewards <Icon name="arrow" size={14}/></Link></div></div></section>
 <section className="section"><div className="testimonial"><div><span className="eyebrow">Our point of view</span><blockquote>“Financial confidence is not about having all the answers. It is about knowing where to find the next one.”</blockquote><div className="test-author">The CashPlus approach · Clear information, useful tools</div></div><Link to="/about" className="btn btn-outline">Our story <Icon name="arrow" size={14}/></Link></div></section>
 <section className="section"><div className="section-heading"><div><span className="eyebrow">Made for momentum</span><h2>Simple on purpose.</h2></div><p className="section-intro">A few thoughtful numbers tell the story of a service built around everyday needs.</p></div><div className="stat-grid"><div className="stat"><strong>24/7</strong><span>Helpful information, whenever you need it</span></div><div className="stat"><strong>6</strong><span>Clear ways to explore and get support</span></div><div className="stat"><strong>1 place</strong><span>For your next step, at your own pace</span></div></div></section></main></>;
}
const featureCards=[['layers','Everyday account','Keep your day-to-day money organized with clear, useful account information.'],['check','Security controls','Simple settings and practical guidance help you stay in control.'],['clock','Digital access','Find the information you need without making a trip or waiting on hold.'],['users','Personal support','Get useful help from people who understand what you are trying to do.'],['grid','Spending insights','Make sense of your everyday patterns with a clear monthly overview.'],['globe','International services','Explore options and guidance for life that crosses borders.']];
const questions=[['What is CashPlus?','CashPlus is a financial service brand. This demonstration showcases its public website and publishing workspace; it does not connect to financial accounts.'],['How do I get started?','Choose Get started to see a sample account creation form. Submitting it only displays a local confirmation; it does not create a real account.'],['Are my details stored?','Form details on the public contact and registration screens are not transmitted. CMS pages, settings, navigation, and media are stored in the shared PostgreSQL database.'],['How can I get support?','Use the contact form on this site to preview a support request. No message is transmitted.'],['Can I use the rewards shown here?','Rewards content is illustrative and is not a live offer.']];
function InfoPage({route,settings,pages}) {
 const pageData=pages.find(p=>p.slug===route&&p.status==='Published');
 const [query,setQuery]=useState(''); const [open,setOpen]=useState(0); const [sent,setSent]=useState(false);
 const title=pageData?.content?.headline||pageData?.title||'';
 const sections=pageData?.content?.sections||[];
 if(route==='/faq'&&pageData) return <main className="page-width"><div className="page-hero"><span className="eyebrow">Help center</span><h1>{title}</h1><p>{pageData.content?.description}</p></div><div className="field" style={{maxWidth:560}}><label htmlFor="faq-search">Search answers</label><input id="faq-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Try “getting started”"/></div><div className="faq-list">{questions.filter(q=>q[0].toLowerCase().includes(query.toLowerCase())||q[1].toLowerCase().includes(query.toLowerCase())).map((q,i)=><div className="faq-item" key={q[0]}><button className="faq-question" onClick={()=>setOpen(open===i?-1:i)} aria-expanded={open===i}>{q[0]} <Icon name={open===i?'close':'plus'} size={16}/></button>{open===i&&<div className="faq-answer">{q[1]}</div>}</div>)}</div><CustomSections sections={sections}/><div style={{marginTop:30}}><Link className="btn btn-primary" to="/contact">Still need help? Contact us</Link></div></main>;
 if(route==='/contact'&&pageData) return <main className="page-width"><div className="page-hero"><span className="eyebrow">Contact</span><h1>{title}</h1><p>{pageData.content?.description}</p></div><div className="contact-layout"><aside className="contact-dark"><span className="eyebrow" style={{color:'#c7c9ff'}}>A human answer is close</span><h2>Let us point you in the right direction.</h2><p>Choose the form for a quick note, or browse help topics for an answer right away.</p><p style={{marginTop:35}}>Support hours<br/><strong style={{color:'white'}}>Every day, around the clock</strong></p><Link to="/faq" className="btn btn-outline" style={{background:'transparent',color:'white',borderColor:'#414653'}}>Visit help center</Link></aside><form className="contact-form" onSubmit={e=>{e.preventDefault();setSent(true)}}><h2 style={{fontSize:22}}>Send a message</h2>{sent&&<div className="form-message" role="status">Thanks. Your demo message has been noted locally and was not sent.</div>}<div className="form-grid"><div className="field"><label htmlFor="contact-name">Name</label><input id="contact-name" required placeholder="Your name"/></div><div className="field"><label htmlFor="contact-email">Email address</label><input id="contact-email" required type="email" placeholder="you@example.com"/></div></div><div className="field"><label htmlFor="contact-topic">What can we help with?</label><select id="contact-topic"><option>General question</option><option>Getting started</option><option>Using CashPlus</option><option>Something else</option></select></div><div className="field"><label htmlFor="contact-message">Message</label><textarea id="contact-message" required placeholder="A few details will help us understand."/></div><button className="btn btn-primary" type="submit">Send message <Icon name="arrow" size={14}/></button><div className="demo-note">Demo only: this form does not transmit or store personal information.</div></form></div><CustomSections sections={sections}/></main>;
 const cards=route==='/services'?[['layers','Account services','Explore practical tools for everyday money and account management.'],['globe','International transfers','Review the information and support options for sending money abroad.'],['grid','Card services','Guidance for managing your card and its everyday use.'],['users','Business services','Find out how CashPlus can support the way your business works.'],['check','Security and support','Helpful information to keep you in control.'],['clock','Digital access','Manage your service details online, on your terms.']]:route==='/rewards'?[['layers','Member offers','Discover selected offers across everyday categories.'],['check','Earn as you go','See how eligible activity can connect to member rewards.'],['clock','Your rewards, clear','Keep track of benefits in one straightforward view.']]:featureCards;
 if(!['/features','/rewards','/services'].includes(route)&&!pageData) return <main className="page-width"><div className="page-hero"><span className="eyebrow">CashPlus</span><h1>This page is not published.</h1><p>This page may be a draft or the address may have changed. Head back to the published website to continue.</p><Link to="/" className="btn btn-primary">Back to home</Link></div></main>;
 if(pageData&&!['/features','/rewards','/services'].includes(route)) return <main className="page-width"><div className="page-hero"><span className="eyebrow">{pageData.title}</span><h1>{title}</h1><p>{pageData.content?.description}</p></div>{sections.length>0?<CustomSections sections={sections}/>:<div className="feature-panel dark"><span className="eyebrow" style={{color:'#c7c9ff'}}>CashPlus</span><h3>Useful information, clearly presented.</h3><p>This page is part of the local CashPlus demo website.</p><Link to="/contact" className="btn btn-outline" style={{background:'transparent',color:'white',borderColor:'#414653'}}>Contact us</Link></div>}</main>;
 return <main className="page-width"><div className="page-hero"><span className="eyebrow">{route==='/rewards'?'Member benefits':route==='/services'?'Services':'Made for everyday'}</span><h1>{title}</h1><p>{pageData?.content?.description||'Thoughtful tools and clear information for your next step.'}</p></div><div className="content-grid">{cards.map(([icon,h,p])=><article className="content-card" key={h}><div className="icon-box"><Icon name={icon}/></div><h3>{h}</h3><p>{p}</p></article>)}</div><CustomSections sections={sections}/><section className="section"><div className="feature-panel dark"><span className="eyebrow" style={{color:'#c7c9ff'}}>Take the next step</span><h3>Find the option that works for you.</h3><p>Explore CashPlus at your own pace. This is a demonstration, not a live financial service.</p><Link className="btn btn-primary" to="/register">Get started <Icon name="arrow" size={14}/></Link></div></section></main>;
}
function AboutPage() { return <main className="page-width"><div className="page-hero"><span className="eyebrow">About CashPlus</span><h1>A better relationship with money.</h1><p>We believe financial services should feel clear, useful, and human. Our work starts by listening to what people need from their everyday money.</p></div><section className="section"><div className="split-feature"><div className="feature-panel"><span className="eyebrow">Our mission</span><h3>Make the important things easier to understand.</h3><p>CashPlus is designed around the practical questions and small decisions that make up real life.</p></div><div className="feature-panel dark"><span className="eyebrow" style={{color:'#c7c9ff'}}>Our promise</span><h3>Clarity before complexity.</h3><p>Plain language, careful design, and support that makes the next step feel possible.</p></div></div></section></main>; }
function AuthPage({register,go,user,onAuthSuccess,onSignOut,redirectTo,requireAdminNotice}) {
 const initialParams = new URLSearchParams(window.location.search);
 const [name,setName]=useState('');
 const [email,setEmail]=useState(()=>register ? (initialParams.get('email') || '') : '');
 const [password,setPassword]=useState('');
 const [inviteToken,setInviteToken]=useState(()=>register ? (initialParams.get('invite') || '') : '');
 const [rememberMe,setRememberMe]=useState(false);
 const [error,setError]=useState('');
 const [submitting,setSubmitting]=useState(false);

 async function handleSubmit(e) {
  e.preventDefault();
  if (submitting) return;
  setError('');
  setSubmitting(true);
  try {
   const data = register
    ? await authApi.register({ name: name.trim(), email: email.trim(), password, inviteToken: inviteToken.trim() })
    : await authApi.login({ email: email.trim(), password, rememberMe });
   await onAuthSuccess(data.user, redirectTo || '/admin');
  } catch (err) {
   setError(err.message || (register ? 'Unable to activate account.' : 'Invalid email or password.'));
  } finally {
   setSubmitting(false);
  }
 }

 function fillAccount(demoEmail, demoPassword) {
  setEmail(demoEmail);
  setPassword(demoPassword);
  setError('');
 }

  if (user?.role === 'Customer') {
   return <CustomerAccountPage user={user} go={go} onSignOut={onSignOut}/>;
  }

 return (
  <div className="auth-wrap">
   <section className="auth-story">
    <Brand/>
    <h1>{register ? 'Activate your invite.' : 'Welcome back.'}</h1>
    <p>{register ? 'Admin Studio access is invite-only. Use the invitation link or code from your CashPlus administrator to set up your account.' : 'Sign in with your CashPlus team account to manage pages, media, and publishing.'}</p>
    <ul className="auth-perks">
     <li>Protected Admin Studio with session cookies</li>
     <li>Role-based access for Administrators and Editors</li>
     <li>Public website remains open to visitors anytime</li>
    </ul>
   </section>
   <main className="auth-main">
    {user ? (
     <div className="auth-card">
      <span className="eyebrow">Signed in</span>
      <h2>You are already signed in</h2>
      <p>Signed in as <strong>{user.name}</strong> ({user.email}) with the <strong>{user.role}</strong> role.</p>
      <div style={{display:'grid',gap:10}}>
       <button type="button" className="btn btn-primary" onClick={()=>go(isSafeInternalPath(redirectTo) ? redirectTo : '/admin')}>Open Admin Studio <Icon name="arrow" size={14}/></button>
       <button type="button" className="btn btn-outline" onClick={onSignOut}>Sign out</button>
       <button type="button" className="btn btn-quiet" onClick={()=>go('/')}>Back to public site</button>
      </div>
     </div>
    ) : (
     <form className="auth-card" onSubmit={handleSubmit}>
      <span className="eyebrow">CashPlus Admin Studio</span>
      <h2>{register ? 'Activate team account' : 'Sign in'}</h2>
      <p>{register ? 'Enter your invited email address and single-use invitation code from an Administrator.' : 'Sign in with your CashPlus team credentials to access the Admin Studio.'}</p>
      {requireAdminNotice && !error && (
       <div className="form-message" role="status">Please sign in to access the Admin Studio.</div>
      )}
      {error && <div className="form-error" role="alert">{error}</div>}
      {register && (
       <div className="field">
        <label htmlFor="invite-code">Invitation code</label>
        <input id="invite-code" required value={inviteToken} onChange={e=>setInviteToken(e.target.value)} placeholder="Paste your invitation code" autoComplete="off" style={{fontFamily:'var(--font-mono)',fontSize:12}}/>
       </div>
      )}
      {register && (
       <div className="field">
        <label htmlFor="fullname">Full name</label>
        <input id="fullname" required value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" autoComplete="name"/>
       </div>
      )}
      <div className="field">
       <label htmlFor="auth-email">Email address</label>
       <input id="auth-email" type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@cashplus.demo" autoComplete="email"/>
      </div>
      <div className="field">
       <label htmlFor="auth-password">Password</label>
       <input id="auth-password" type="password" required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={register ? 'new-password' : 'current-password'}/>
      </div>
      {!register && (
       <div className="auth-aux">
        <label style={{display:'inline-flex',alignItems:'center',gap:6}}><input type="checkbox" checked={rememberMe} onChange={e=>setRememberMe(e.target.checked)}/> Remember me for 30 days</label>
       </div>
      )}
      <button className="btn btn-dark auth-submit" type="submit" disabled={submitting}>
       {submitting ? (register ? 'Activating account…' : 'Signing in…') : (register ? 'Activate account' : 'Sign in')} <Icon name="arrow" size={14}/>
      </button>
      <div className="auth-switch">
       {register ? 'Already have an account? ' : 'Have an invitation code? '}
        <button type="button" className="link-button" onClick={()=>go(register ? '/login?team=1' : '/register?team=1')}>
        {register ? 'Sign in' : 'Activate your account'}
       </button>
      </div>
      {import.meta.env.DEV && !register && (
       <div className="auth-accounts-box">
        <strong>Development workspace accounts</strong>
        <div className="auth-account-row">
         <div className="auth-account-meta">
          <span>Administrator · Maya Chen</span>
          <code>maya@cashplus.demo / AdminPassword123!</code>
         </div>
         <button type="button" className="link-button" onClick={()=>fillAccount('maya@cashplus.demo','AdminPassword123!')}>Fill</button>
        </div>
        <div className="auth-account-row">
         <div className="auth-account-meta">
          <span>Editor · Jordan Lee</span>
          <code>jordan@cashplus.demo / EditorPassword123!</code>
         </div>
         <button type="button" className="link-button" onClick={()=>fillAccount('jordan@cashplus.demo','EditorPassword123!')}>Fill</button>
        </div>
       </div>
      )}
      <div style={{textAlign:'center',marginTop:14}}>
       <Link className="text-link" to="/">← Back to public website</Link>
      </div>
     </form>
    )}
   </main>
  </div>
 );
}

function CustomerAuthPage({register,go,user,onAuthSuccess,onSignOut}) {
 const [name,setName]=useState('');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
 const [error,setError]=useState('');
 const [submitting,setSubmitting]=useState(false);

 async function handleSubmit(e) {
  e.preventDefault();
  if(submitting)return;
  setError('');
  if(register&&password!==confirmPassword){
   setError('Passwords do not match.');
   return;
  }
  setSubmitting(true);
  try {
   const data=register
    ? await authApi.customerRegister({name:name.trim(),email:email.trim(),password})
    : await authApi.customerLogin({email:email.trim(),password});
   await onAuthSuccess(data.user,'/account');
  } catch(err) {
   setError(err.message||(register?'Unable to create your account.':'Invalid email or password.'));
  } finally {
   setSubmitting(false);
  }
 }

 if(user){
  return <CustomerAccountPage user={user} go={go} onSignOut={onSignOut}/>;
 }

 return (
  <div className="auth-wrap">
   <section className="auth-story">
    <Brand/>
    <h1>{register?'A clearer start.':'Welcome back.'}</h1>
    <p>{register?'Create your CashPlus profile to keep your preferences together.':'Sign in to see your CashPlus customer profile.'}</p>
    <ul className="auth-perks">
     <li>Your profile saved securely in CashPlus</li>
     <li>Private sign-in with a protected session</li>
     <li>Public pages stay available to everyone</li>
    </ul>
   </section>
   <main className="auth-main">
    <form className="auth-card" onSubmit={handleSubmit}>
     <span className="eyebrow">CashPlus customer account</span>
     <h2>{register?'Create your account':'Sign in'}</h2>
     <p>{register?'Use your email and a password to create a customer profile.':'Sign in with the email and password for your customer profile.'}</p>
     {error&&<div className="form-error" role="alert">{error}</div>}
     {register&&<div className="field"><label htmlFor="customer-name">Full name</label><input id="customer-name" required minLength={1} maxLength={100} value={name} onChange={e=>setName(e.target.value)} autoComplete="name" placeholder="Your name"/></div>}
     <div className="field"><label htmlFor="customer-email">Email address</label><input id="customer-email" type="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com"/></div>
     <div className="field"><label htmlFor="customer-password">Password</label><input id="customer-password" type="password" required minLength={8} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={register?'new-password':'current-password'} placeholder="At least 8 characters"/></div>
     {register&&<div className="field"><label htmlFor="customer-confirm-password">Confirm password</label><input id="customer-confirm-password" type="password" required minLength={8} maxLength={128} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} autoComplete="new-password" placeholder="Enter your password again"/></div>}
     <button className="btn btn-dark auth-submit" type="submit" disabled={submitting}>{submitting?(register?'Creating account…':'Signing in…'):(register?'Create account':'Sign in')} <Icon name="arrow" size={14}/></button>
     {register&&<div className="demo-note">Customer accounts are separate from Admin Studio team accounts. Email verification is not enabled yet.</div>}
     <div className="auth-switch">{register?'Already have a customer account? ':'New to CashPlus? '}<button type="button" className="link-button" onClick={()=>go(register?'/customer/login':'/register')}>{register?'Sign in':'Create an account'}</button></div>
     <div style={{textAlign:'center',marginTop:14}}><Link className="text-link" to="/">← Back to public website</Link></div>
    </form>
   </main>
  </div>
 );
}

function CustomerAccountPage({user,go,onSignOut}) {
 const isCustomer=user?.role==='Customer';
 return (
  <div className="public-wrap">
   <PublicNav
    links={[]}
    settings={{siteName:'CashPlus'}}
    onSwitch={()=>go('/admin')}
    onAccount={()=>go('/account')}
    user={user}
    onSignOut={onSignOut}
   />
   <main className="page-width customer-account">
    <div className="page-hero">
     <span className="eyebrow">Customer account</span>
     <h1>{isCustomer?`Welcome, ${user.name.split(' ')[0]}.`:'Your CashPlus account'}</h1>
     <p>{isCustomer?'Your customer profile is ready. This account is separate from the CashPlus team workspace.':'You are signed in with a CashPlus team account, not a customer profile.'}</p>
    </div>
    <section className="customer-profile-card">
     <div className="customer-profile-avatar">{getInitials(user?.name)}</div>
     <div className="customer-profile-info">
      <span className="customer-profile-label">Signed in as</span>
      <strong>{user?.name}</strong>
      <span>{user?.email}</span>
      <span className="customer-role-pill">{isCustomer?'Customer account':`${user?.role} · Admin Studio`}</span>
     </div>
     <div className="customer-profile-actions">
      {isCustomer
       ? <button type="button" className="btn btn-primary" onClick={()=>go('/')}>Explore CashPlus</button>
       : <button type="button" className="btn btn-primary" onClick={()=>go('/admin')}>Open Admin Studio</button>}
      <button type="button" className="btn btn-outline" onClick={onSignOut}>Sign out</button>
     </div>
    </section>
    {isCustomer&&<div className="demo-note customer-account-note">Your profile sign-in is active. CashPlus financial accounts and transactions are not connected to this website.</div>}
   </main>
   <Footer settings={{siteName:'CashPlus',description:'Everyday money, made clearer.'}} links={[]}/>
  </div>
 );
}

function ConfirmationPage() { return <main className="page-width"><div className="confirmation-card"><div className="success-mark"><Icon name="check" size={27}/></div><span className="eyebrow">Demo confirmation</span><h1 style={{fontSize:37,letterSpacing:'-1.4px',margin:'13px 0'}}>All set for a closer look.</h1><p style={{color:'#656a74',fontSize:14,lineHeight:1.7,maxWidth:490,margin:'0 auto 24px'}}>This is a sample results screen. No payment, account, or financial transaction has taken place.</p><div className="panel" style={{textAlign:'left',maxWidth:430,margin:'0 auto 22px'}}><div style={{display:'flex',justifyContent:'space-between',padding:'8px 0',fontSize:12,borderBottom:'1px solid #eee'}}><span>Reference</span><span style={{fontFamily:'var(--font-mono)'}}>CP-DEMO-0427</span></div><div style={{display:'flex',justifyContent:'space-between',padding:'8px 0',fontSize:12,borderBottom:'1px solid #eee'}}><span>Status</span><span style={{color:'var(--emerald)'}}>Demo complete</span></div><div style={{display:'flex',justifyContent:'space-between',padding:'8px 0',fontSize:12}}><span>Date</span><span>Sample result</span></div></div><Link className="btn btn-dark" to="/">Back to CashPlus</Link></div></main>; }

const navGroups=[{label:'Workspace',items:[['Overview','/admin','grid'],['Pages','/admin/pages','pages'],['Visual builder','/admin/builder','edit'],['Templates','/admin/templates','layers'],['Media library','/admin/media','image'],['Navigation','/admin/navigation','globe']]},{label:'Management',items:[['Users','/admin/users','users',true],['Settings','/admin/settings','settings'],['Deployment history','/admin/deployment','deploy']]}];
const routeTitles={'/admin':'Overview','/admin/pages':'Pages','/admin/builder':'Visual builder','/admin/templates':'Templates','/admin/media':'Media library','/admin/navigation':'Navigation','/admin/users':'Users','/admin/settings':'Settings','/admin/deployment':'Deployment history'};
function Modal({title,children,onClose,actions,className=''}) { return <div className="modal-backdrop" role="presentation" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><section className={`modal ${className}`.trim()} role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title">{title}</h2>{children}<div className="modal-actions">{actions}</div></section></div>; }
function AdminShell({route,children,publicMode,onPublic,settings,user,onSignOut}) {
 const [menu,setMenu]=useState(false);
 const isAdmin = user?.role === 'Administrator';
 return <div className="admin-shell"><aside className={`sidebar ${menu?'mobile-open':''}`}><Brand siteName={settings?.siteName}/><div className="side-label">{settings?.siteName || 'CashPlus'} studio</div>{navGroups.map(group=>{const visibleItems=group.items.filter(([,,,adminOnly])=>!adminOnly||isAdmin);if(!visibleItems.length)return null;return <React.Fragment key={group.label}><div className="side-label">{group.label}</div><nav className="side-nav">{visibleItems.map(([label,to,icon])=><Link key={to} to={to} className={`side-link ${route===to?'active':''}`}><span className="side-icon"><Icon name={icon} size={15}/></span>{label}</Link>)}</nav></React.Fragment>;})}<div className="sidebar-bottom"><span className="avatar">{getInitials(user?.name)}</span><div style={{minWidth:0,flex:1}}><div style={{whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{user?.name || 'Team member'}</div><small>{user?.role || 'Editor'}</small></div></div></aside><section className="admin-main"><header className="admin-topbar"><div style={{display:'flex',alignItems:'center',gap:12}}><button className="mobile-menu" aria-label="Open admin menu" onClick={()=>setMenu(!menu)}><Icon name="menu"/></button><span className="breadcrumb">Studio / {routeTitles[route]||'Overview'}</span></div><div className="top-actions"><span className={`role-pill ${isAdmin?'admin':'editor'}`}>{user?.role || 'Editor'}</span><button className="btn btn-outline btn-small" onClick={onPublic}><Icon name="globe" size={14}/> View website</button><button className="btn btn-quiet btn-small" onClick={onSignOut}>Sign out</button></div></header>{children}</section></div>;
}
function PageHeader({title,subtitle,action}) { return <div className="admin-title-row"><div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>; }
function AdminHome({pages,templates,activities,viewHistory=[],go,user}) {
  const firstName = (user?.name || 'there').split(' ')[0];
  const isAdmin = user?.role === 'Administrator';
  const totalViews = pages.reduce((sum, p) => sum + (Number(p.views) || 0), 0);
  const history = viewHistory.length === 7
    ? viewHistory
    : Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setUTCHours(0, 0, 0, 0);
        d.setUTCDate(d.getUTCDate() - (6 - i));
        return {
          date: d.toISOString().slice(0, 10),
          label: d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }),
          views: 0,
        };
      });
  const recentTotal = history.reduce((sum, item) => sum + (Number(item.views) || 0), 0);
  const maxViews = Math.max(...history.map(item => Number(item.views) || 0), 1);
  const chartPoints = history.map((item, idx) => {
    const x = Math.round((idx / Math.max(history.length - 1, 1)) * 640);
    const count = Number(item.views) || 0;
    const y = count === 0 ? 174 : Math.round(164 - (count / maxViews) * 136);
    return { x, y, ...item, views: count };
  });
  const linePath = chartPoints.map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${pt.x} ${pt.y}`).join(' ');
  const areaPath = `${linePath} L640 190 L0 190 Z`;

  return <div className="admin-content"><PageHeader title={`Welcome back, ${firstName}`} subtitle="Your CashPlus publishing workspace at a glance." action={<button className="btn btn-primary" onClick={()=>go('/admin/pages')}><Icon name="plus"/> Create a page</button>}/><div className="admin-note">Signed in as <strong>{user?.name}</strong> ({user?.role}). Edits made in Admin Studio persist in PostgreSQL and reflect immediately for all visitors once published.</div><div className="stats-row">{[['Pages',pages.length,'Across your workspace'],['Templates',String(templates.length).padStart(2,'0'),'Ready to use'],['Page views',fmtNum(totalViews),'Live total across pages'],['Published',pages.filter(p=>p.status==='Published').length,'Live public pages']].map(([t,v,f])=><div className="metric-card" key={t}><div className="metric-label">{t}</div><div className="metric-value">{v}</div><div className="metric-foot">{f}</div></div>)}</div><div className="dash-grid"><div className="panel"><h2>Website activity <span style={{float:'right',fontSize:10,fontWeight:400,color:'#777'}}>{fmtNum(recentTotal)} live {recentTotal===1?'visit':'visits'} · last 7 days</span></h2><div className="chart-area"><svg viewBox="0 0 640 190" preserveAspectRatio="none"><defs><linearGradient id="dashfill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#4f46e5" stopOpacity=".22"/><stop offset="1" stopColor="#4f46e5" stopOpacity="0"/></linearGradient></defs><path d={areaPath} fill="url(#dashfill)"/><path d={linePath} fill="none" stroke="#4f46e5" strokeWidth="2.5"/>{chartPoints.map(pt=><circle key={pt.date} cx={pt.x} cy={pt.y} r="3.5" fill="#4f46e5"><title>{`${pt.label}: ${fmtNum(pt.views)} ${pt.views===1?'visit':'visits'}`}</title></circle>)}</svg></div><div style={{display:'flex',justifyContent:'space-between',fontSize:9,color:'#92949a',paddingTop:9}}>{chartPoints.map(pt=><span key={pt.date} title={`${pt.label}: ${fmtNum(pt.views)} ${pt.views===1?'visit':'visits'}`}>{pt.label}</span>)}</div></div><div className="panel"><h2>Recent activity</h2><div className="activity-list">{activities.slice(0,4).map(a=><div className="activity" key={a.id}><span className="activity-dot"/><div>{a.label}<small>{a.actor} · {fmtTime(a.createdAt)}</small></div></div>)}</div><Link className="link-button" to="/admin/deployment">View publishing history →</Link></div></div><div className="dashboard-lower"><div className="panel"><h2>Pages at a glance</h2><div className="table-wrap"><table><thead><tr><th>Page</th><th>Status</th><th>Views</th><th>Updated</th></tr></thead><tbody>{pages.slice(0,5).map(p=><tr key={p.id}><td><strong>{p.title}</strong><small>{p.slug}</small></td><td><span className={`status-pill ${p.status==='Draft'?'draft':''}`}>{p.status}</span></td><td style={{fontFamily:'var(--font-mono)'}}>{fmtNum(p.views)}</td><td>{fmtTime(p.updatedAt)}</td></tr>)}</tbody></table></div></div><div className="panel"><h2>Quick actions</h2><div style={{display:'grid',gap:9}}><button className="btn btn-outline" onClick={()=>go('/admin/builder')}><Icon name="edit"/> Open visual builder</button><button className="btn btn-outline" onClick={()=>go('/admin/navigation')}><Icon name="globe"/> Edit website navigation</button>{isAdmin&&<button className="btn btn-outline" onClick={()=>go('/admin/users')}><Icon name="users"/> Manage workspace users</button>}<button className="btn btn-outline" onClick={()=>go('/admin/settings')}><Icon name="settings"/> {isAdmin?'Update site settings':'View site settings'}</button></div></div></div></div>;
}
function PagesView({pages,templates,onCreatePage,onTogglePublish,onDeletePage,go,confirmAction,user}) {
 const [search,setSearch]=useState(''); const [filter,setFilter]=useState('All'); const [modal,setModal]=useState(null); const [form,setForm]=useState({title:'',template:templates[0]?.name||'Editorial landing'}); const [submitting,setSubmitting]=useState(false);
 const isAdmin = user?.role === 'Administrator';
 const visible=pages.filter(p=>(filter==='All'||p.status===filter)&&p.title.toLowerCase().includes(search.toLowerCase()));
 const selectedTemplateObj = templates.find(t=>t.name===form.template);
 const selectedTemplateSections = getTemplateSectionLabels(selectedTemplateObj?.id || form.template);
 async function create(e){
  e.preventDefault();
  if(submitting)return;
  setSubmitting(true);
  try {
   const created = await onCreatePage({title:form.title.trim(),template:form.template});
   if(created){
    setModal(null);
    setForm({title:'',template:templates[0]?.name||'Editorial landing'});
   }
  } finally {
   setSubmitting(false);
  }
 }
 return <div className="admin-content"><PageHeader title="Pages" subtitle="Create, review, and publish your website content." action={<button className="btn btn-primary" onClick={()=>setModal('create')}><Icon name="plus"/> Create page</button>}/><div className="admin-note">Drafts, edits, and published state are saved in PostgreSQL. Publishing immediately updates the live website for all visitors.{!isAdmin&&' Deleting pages requires Administrator access.'}</div><div className="tool-row"><input className="search-input" aria-label="Search pages" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search pages"/><select className="select-control" value={filter} onChange={e=>setFilter(e.target.value)}><option>All</option><option>Published</option><option>Draft</option></select></div>{visible.length?<div className="table-wrap"><table><thead><tr><th>Page</th><th>Status</th><th>Template</th><th>Views</th><th>Last updated</th><th>Actions</th></tr></thead><tbody>{visible.map(page=><tr key={page.id}><td><strong>{page.title}</strong><small>{page.slug}</small></td><td><span className="status-pill" style={page.status==='Draft'?{color:'#8a5a00',background:'#fef3c7'}:{}}>{page.status}</span></td><td>{page.template}</td><td style={{fontFamily:'var(--font-mono)'}}>{fmtNum(page.views)}</td><td>{fmtTime(page.updatedAt)}</td><td><div className="row-actions"><button className="link-button" onClick={()=>go('/admin/builder?edit='+page.id)}>Edit</button><button className="link-button" onClick={()=>onTogglePublish(page)}>{page.status==='Published'?'Unpublish':'Publish'}</button>{isAdmin&&page.id!=='home'&&<button className="link-button danger" onClick={()=>confirmAction(`Delete “${page.title}”? This cannot be undone.`,()=>onDeletePage(page))}>Delete</button>}</div></td></tr>)}</tbody></table></div>:<div className="empty-state"><h3>No pages match</h3><p>Try a different search or create a new page.</p><button className="btn btn-primary btn-small" onClick={()=>setModal('create')}>Create a page</button></div>}{modal&&<Modal title="Create a page" onClose={()=>setModal(null)} actions={<><button className="btn btn-outline" onClick={()=>setModal(null)}>Cancel</button><button form="create-page" className="btn btn-primary" disabled={submitting}>{submitting?'Creating…':'Create draft'}</button></>}><p>Start with a name and a template. Starter sections will be pre-populated in your draft so you can edit right away.</p><form id="create-page" onSubmit={create}><div className="field"><label htmlFor="page-name">Page name</label><input id="page-name" required autoFocus value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="For example, About us"/></div><div className="field"><label htmlFor="page-template">Starting template</label><select id="page-template" value={form.template} onChange={e=>setForm({...form,template:e.target.value})}>{templates.map(t=><option key={t.id} value={t.name}>{t.name}</option>)}</select></div><div className="template-starter-summary"><strong>Starter layout ({selectedTemplateSections.length} sections)</strong>{selectedTemplateObj?.description&&<p>{selectedTemplateObj.description}</p>}<div className="template-section-chips"><span className="template-chip">Hero</span>{selectedTemplateSections.map((lbl,i)=><span className="template-chip" key={`${lbl}-${i}`}>{lbl}</span>)}</div></div></form></Modal>}</div>;
}

function SectionInspector({
  section,
  index,
  total,
  onChange,
  onMove,
  onDuplicate,
  onDelete,
  onBack,
  mediaItems = [],
  mediaLoading = false,
  mediaUploading = false,
  onOpenMediaPicker,
  onUploadMedia,
}) {
  const updateField = (key, value) => onChange({ ...section, [key]: value });
  const selectMediaItem = (item) => {
    const fallbackCaption = item.name ? item.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ') : '';
    onChange({
      ...section,
      imageUrl: item.url,
      caption: section.caption && section.caption.trim() ? section.caption : fallbackCaption,
    });
  };
  const matchedMedia = section.type === 'image' && section.imageUrl
    ? mediaItems.find(item => item.url === section.imageUrl)
    : null;

  const updateListItem = (listKey, itemId, field, value) => {
    const nextList = (section[listKey] || []).map(item =>
      item.id === itemId ? { ...item, [field]: value } : item
    );
    updateField(listKey, nextList);
  };

  const addListItem = (listKey, template) => {
    const nextId = `${section.id}-${listKey}-${Date.now()}`;
    updateField(listKey, [...(section[listKey] || []), { id: nextId, ...template }]);
  };

  const removeListItem = (listKey, itemId) => {
    updateField(listKey, (section[listKey] || []).filter(item => item.id !== itemId));
  };

  return (
    <div>
      <button type="button" className="builder-back-btn" onClick={onBack}>
        ← Page settings
      </button>
      <div className="inspector-head">
        <h3>{BLOCK_LABELS[section.type] || 'Section'}</h3>
        <span className="inspector-pos">#{index + 1}</span>
      </div>
      <div className="inspector-actions">
        <button type="button" onClick={() => onMove(-1)} disabled={index === 0} title="Move section up">
          ↑ Up
        </button>
        <button type="button" onClick={() => onMove(1)} disabled={index === total - 1} title="Move section down">
          ↓ Down
        </button>
        <button type="button" onClick={onDuplicate} title="Duplicate section">
          Duplicate
        </button>
        <button type="button" className="danger" onClick={onDelete} title="Delete section">
          Delete
        </button>
      </div>

      {'eyebrow' in section && (
        <div className="builder-control">
          <label htmlFor="sec-eyebrow">Eyebrow label</label>
          <input
            id="sec-eyebrow"
            value={section.eyebrow || ''}
            onChange={e => updateField('eyebrow', e.target.value)}
          />
        </div>
      )}

      {'heading' in section && (
        <div className="builder-control">
          <label htmlFor="sec-heading">Heading</label>
          <textarea
            id="sec-heading"
            value={section.heading || ''}
            onChange={e => updateField('heading', e.target.value)}
          />
        </div>
      )}

      {'subtitle' in section && (
        <div className="builder-control">
          <label htmlFor="sec-subtitle">Subtitle</label>
          <textarea
            id="sec-subtitle"
            value={section.subtitle || ''}
            onChange={e => updateField('subtitle', e.target.value)}
          />
        </div>
      )}

      {'body' in section && (
        <div className="builder-control">
          <label htmlFor="sec-body">Body text</label>
          <textarea
            id="sec-body"
            value={section.body || ''}
            onChange={e => updateField('body', e.target.value)}
          />
        </div>
      )}

      {section.type === 'quote' && (
        <>
          <div className="builder-control">
            <label htmlFor="sec-quote">Quote text</label>
            <textarea
              id="sec-quote"
              value={section.quote || ''}
              onChange={e => updateField('quote', e.target.value)}
            />
          </div>
          <div className="builder-control">
            <label htmlFor="sec-author">Attribution</label>
            <input
              id="sec-author"
              value={section.author || ''}
              onChange={e => updateField('author', e.target.value)}
            />
          </div>
        </>
      )}

      {(section.type === 'cta' || section.type === 'quote') && (
        <>
          <div className="builder-control">
            <label htmlFor="sec-btn-label">Button label</label>
            <input
              id="sec-btn-label"
              value={section.buttonLabel || ''}
              onChange={e => updateField('buttonLabel', e.target.value)}
              placeholder="Leave blank to hide button"
            />
          </div>
          <div className="builder-control">
            <label htmlFor="sec-btn-href">Button link</label>
            <input
              id="sec-btn-href"
              value={section.buttonHref || ''}
              onChange={e => updateField('buttonHref', e.target.value)}
              placeholder="/register"
            />
          </div>
        </>
      )}

      {section.type === 'cta' && (
        <div className="builder-control">
          <label htmlFor="sec-tone">Panel style</label>
          <select
            id="sec-tone"
            value={section.tone || 'dark'}
            onChange={e => updateField('tone', e.target.value)}
          >
            <option value="dark">Dark contrast</option>
            <option value="light">Light surface</option>
          </select>
        </div>
      )}

      {section.type === 'image' && (
        <>
          <div className="builder-control">
            <div className="inspector-subhead">
              <label>Media library</label>
              {section.imageUrl && (
                <button
                  type="button"
                  className="link-button danger"
                  onClick={() => updateField('imageUrl', '')}
                >
                  Clear
                </button>
              )}
            </div>
            {section.imageUrl && (
              <div className="inspector-media-preview">
                <img src={section.imageUrl} alt={section.caption || section.heading || 'Selected image preview'} />
                <div className="inspector-media-preview-meta">
                  <strong>{matchedMedia ? matchedMedia.name : 'Selected image'}</strong>
                  <span>{matchedMedia ? fmtBytes(matchedMedia.sizeBytes) : section.imageUrl}</span>
                </div>
              </div>
            )}
            <div className="inspector-media-actions">
              <button
                type="button"
                className="btn btn-outline btn-small"
                onClick={onOpenMediaPicker}
              >
                <Icon name="image" size={13} /> Browse library
              </button>
              <label
                className="btn btn-outline btn-small"
                htmlFor="inspector-upload-media"
                style={mediaUploading ? { opacity: 0.65, pointerEvents: 'none' } : undefined}
              >
                <Icon name="plus" size={13} /> {mediaUploading ? 'Uploading…' : 'Upload'}
              </label>
              <input
                id="inspector-upload-media"
                type="file"
                accept="image/*"
                disabled={mediaUploading}
                hidden
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file && onUploadMedia) onUploadMedia(file);
                  e.target.value = '';
                }}
              />
            </div>
            {mediaLoading ? (
              <p className="inspector-media-hint">Loading Media library…</p>
            ) : mediaItems.length > 0 ? (
              <div className="inspector-media-quick">
                <div className="inspector-media-quick-head">
                  <span>Recent uploads</span>
                  {mediaItems.length > 6 && (
                    <button type="button" className="link-button" onClick={onOpenMediaPicker}>
                      View all ({mediaItems.length})
                    </button>
                  )}
                </div>
                <div className="inspector-media-strip">
                  {mediaItems.slice(0, 6).map(item => (
                    <button
                      type="button"
                      key={item.id}
                      className={`inspector-media-thumb ${section.imageUrl === item.url ? 'is-selected' : ''}`}
                      title={item.name}
                      aria-label={`Select ${item.name}`}
                      onClick={() => selectMediaItem(item)}
                    >
                      <img src={item.url} alt={item.name} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="inspector-media-hint">No images uploaded yet. Upload one here or in the Media library.</p>
            )}
          </div>
          <div className="builder-control">
            <label htmlFor="sec-image-url">Image URL</label>
            <input
              id="sec-image-url"
              value={section.imageUrl || ''}
              onChange={e => updateField('imageUrl', e.target.value)}
              placeholder="https://... or /api/media/..."
            />
          </div>
          <div className="builder-control">
            <label htmlFor="sec-caption">Caption / alt text</label>
            <input
              id="sec-caption"
              value={section.caption || ''}
              onChange={e => updateField('caption', e.target.value)}
            />
          </div>
        </>
      )}

      {section.type === 'features' && (
        <div className="builder-control">
          <div className="inspector-subhead">
            <label>Feature cards ({(section.cards || []).length})</label>
            <button
              type="button"
              className="link-button"
              onClick={() => addListItem('cards', { title: 'New feature', description: 'Describe how this helps your visitors.' })}
            >
              + Add card
            </button>
          </div>
          <div className="inspector-items">
            {(section.cards || []).map((card, idx) => (
              <div className="inspector-item-card" key={card.id}>
                <div className="inspector-item-bar">
                  <span>Card {idx + 1}</span>
                  {(section.cards || []).length > 1 && (
                    <button
                      type="button"
                      className="link-button danger"
                      onClick={() => removeListItem('cards', card.id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <input
                  aria-label={`Card ${idx + 1} title`}
                  value={card.title}
                  onChange={e => updateListItem('cards', card.id, 'title', e.target.value)}
                  placeholder="Card title"
                />
                <textarea
                  aria-label={`Card ${idx + 1} description`}
                  value={card.description}
                  onChange={e => updateListItem('cards', card.id, 'description', e.target.value)}
                  placeholder="Card description"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {section.type === 'faq' && (
        <div className="builder-control">
          <div className="inspector-subhead">
            <label>Questions ({(section.items || []).length})</label>
            <button
              type="button"
              className="link-button"
              onClick={() => addListItem('items', { question: 'New question?', answer: 'Write a clear, concise answer.' })}
            >
              + Add FAQ
            </button>
          </div>
          <div className="inspector-items">
            {(section.items || []).map((item, idx) => (
              <div className="inspector-item-card" key={item.id}>
                <div className="inspector-item-bar">
                  <span>Item {idx + 1}</span>
                  {(section.items || []).length > 1 && (
                    <button
                      type="button"
                      className="link-button danger"
                      onClick={() => removeListItem('items', item.id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <input
                  aria-label={`FAQ ${idx + 1} question`}
                  value={item.question}
                  onChange={e => updateListItem('items', item.id, 'question', e.target.value)}
                  placeholder="Question"
                />
                <textarea
                  aria-label={`FAQ ${idx + 1} answer`}
                  value={item.answer}
                  onChange={e => updateListItem('items', item.id, 'answer', e.target.value)}
                  placeholder="Answer"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {section.type === 'stats' && (
        <div className="builder-control">
          <div className="inspector-subhead">
            <label>Metrics ({(section.items || []).length})</label>
            <button
              type="button"
              className="link-button"
              onClick={() => addListItem('items', { value: '99%', label: 'New metric description' })}
            >
              + Add stat
            </button>
          </div>
          <div className="inspector-items">
            {(section.items || []).map((item, idx) => (
              <div className="inspector-item-card" key={item.id}>
                <div className="inspector-item-bar">
                  <span>Stat {idx + 1}</span>
                  {(section.items || []).length > 1 && (
                    <button
                      type="button"
                      className="link-button danger"
                      onClick={() => removeListItem('items', item.id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <input
                  aria-label={`Stat ${idx + 1} value`}
                  value={item.value}
                  onChange={e => updateListItem('items', item.id, 'value', e.target.value)}
                  placeholder="Value (e.g. 24/7)"
                />
                <input
                  aria-label={`Stat ${idx + 1} label`}
                  value={item.label}
                  onChange={e => updateListItem('items', item.id, 'label', e.target.value)}
                  placeholder="Metric label"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MediaPickerModal({
  items,
  loading,
  uploading,
  selectedUrl,
  onSelect,
  onUpload,
  onRefresh,
  onClose,
}) {
  const [search, setSearch] = useState('');
  const filtered = items.filter(item =>
    item.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <section
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="media-picker-title"
      >
        <div className="media-picker-header">
          <div>
            <h2 id="media-picker-title">Choose from Media library</h2>
            <p>Select an uploaded image to insert into this section, or upload a new file.</p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-small"
            aria-label="Close media library picker"
            onClick={onClose}
          >
            <Icon name="close" size={14} />
          </button>
        </div>

        <div className="media-picker-toolbar">
          <input
            className="search-input"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search uploaded images"
            aria-label="Search uploaded images"
          />
          <div className="media-picker-toolbar-actions">
            <button
              type="button"
              className="btn btn-outline btn-small"
              onClick={onRefresh}
              disabled={loading}
            >
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
            <label
              className="btn btn-primary btn-small"
              htmlFor="modal-upload-media"
              style={uploading ? { opacity: 0.7, pointerEvents: 'none' } : undefined}
            >
              <Icon name="plus" size={14} /> {uploading ? 'Uploading…' : 'Upload image'}
            </label>
            <input
              id="modal-upload-media"
              type="file"
              accept="image/*"
              disabled={uploading}
              hidden
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) onUpload(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <div className="media-picker-body">
          {loading && items.length === 0 ? (
            <div className="empty-state">
              <p>Loading Media library…</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <div className="icon-box" style={{ margin: '0 auto 14px' }}>
                <Icon name="image" size={20} />
              </div>
              <h3>{items.length === 0 ? 'No uploaded images yet' : 'No images match your search'}</h3>
              <p>
                {items.length === 0
                  ? 'Upload an image to save it to the shared Media library and insert it into this section.'
                  : 'Try another filename or upload a new image.'}
              </p>
              <label htmlFor="modal-upload-media" className="btn btn-outline btn-small">
                Choose an image
              </label>
            </div>
          ) : (
            <div className="media-picker-grid">
              {filtered.map(item => {
                const isSelected = selectedUrl === item.url;
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={`media-picker-card ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => onSelect(item)}
                  >
                    <div className="media-picker-thumb">
                      <img src={item.url} alt={item.name} />
                      {isSelected && <span className="media-picker-selected-badge">Selected</span>}
                    </div>
                    <div className="media-picker-meta">
                      <strong>{item.name}</strong>
                      <span>
                        {fmtBytes(item.sizeBytes)} · {fmtTime(item.createdAt)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      </section>
    </div>
  );
}

function BuilderView({pages,templates=[],settings,onSavePage,onMediaActivity,toast,go,initialId,initialTemplate}) {
 const [selected,setSelected]=useState(initialId||pages[0]?.id||'home');
 const page=pages.find(p=>p.id===selected)||pages[0];

 const findTemplateObj = useCallback((keyOrName) => {
  if (!keyOrName) return null;
  const normalized = String(keyOrName).trim().toLowerCase();
  return (
   templates.find(t => t.id === keyOrName || t.name.toLowerCase() === normalized) || null
  );
 }, [templates]);

 const initialTemplateObj = initialTemplate ? findTemplateObj(initialTemplate) : null;
 const initialPreset = initialTemplate ? resolveTemplatePreset(initialTemplateObj?.id || initialTemplate) : null;

 const [headline,setHeadline]=useState(()=>initialPreset ? initialPreset.headline : (page?.content?.headline||''));
 const [description,setDescription]=useState(()=>initialPreset ? initialPreset.description : (page?.content?.description||''));
 const [name,setName]=useState(()=>page?.title||'');
 const [pageTemplate,setPageTemplate]=useState(()=>initialTemplateObj?.name || initialPreset?.name || page?.template || templates[0]?.name || 'Editorial landing');
 const [selectedTemplateId,setSelectedTemplateId]=useState(()=>initialTemplateObj?.id || templates.find(t=>t.name===page?.template)?.id || templates[0]?.id || 't1');
 const [sections,setSections]=useState(()=>initialPreset ? instantiateTemplateSections(initialPreset) : JSON.parse(JSON.stringify(page?.content?.sections||[])));
 const [appliedBanner,setAppliedBanner]=useState(()=>initialPreset ? (initialTemplateObj?.name || initialPreset.name) : null);
 const [selectedSectionId,setSelectedSectionId]=useState(null);
 const [dragId,setDragId]=useState(null);
 const [dragOverId,setDragOverId]=useState(null);
 const [saving,setSaving]=useState(false);
 const [mediaItems,setMediaItems]=useState([]);
 const [mediaLoading,setMediaLoading]=useState(true);
 const [mediaUploading,setMediaUploading]=useState(false);
 const [mediaPickerOpen,setMediaPickerOpen]=useState(false);

 const loadMedia=useCallback(async ()=>{
  setMediaLoading(true);
  try {
   const rows=await cmsApi.listMedia();
   setMediaItems(rows);
  } catch (err) {
   toast(err.message||'Failed to load media library');
  } finally {
   setMediaLoading(false);
  }
 },[toast]);

 useEffect(()=>{loadMedia();},[loadMedia]);

 const prevSelectedRef = useRef(selected);
 const initialToastShownRef = useRef(false);

 useEffect(()=>{
  if (initialPreset && !initialToastShownRef.current) {
   initialToastShownRef.current = true;
   const label = initialTemplateObj?.name || initialPreset.name;
   toast(`Applied “${label}” starter template`);
  }
 },[initialPreset, initialTemplateObj, toast]);

 useEffect(()=>{
  if (prevSelectedRef.current === selected) return;
  prevSelectedRef.current = selected;
  if(page){
   setHeadline(page.content?.headline||'');
   setDescription(page.content?.description||'');
   setName(page.title);
   setPageTemplate(page.template || templates[0]?.name || 'Editorial landing');
   setSelectedTemplateId(templates.find(t=>t.name===page.template)?.id || templates[0]?.id || 't1');
   setSections(JSON.parse(JSON.stringify(page.content?.sections||[])));
   setAppliedBanner(null);
   setSelectedSectionId(null);
  }
 },[selected, page, templates]);

 const selectedIndex=sections.findIndex(s=>s.id===selectedSectionId);
 const selectedSection=selectedIndex>=0?sections[selectedIndex]:null;

 function applyTemplate(templateKeyOrName) {
  const tplObj = findTemplateObj(templateKeyOrName);
  const preset = resolveTemplatePreset(tplObj?.id || templateKeyOrName);
  const tplName = tplObj?.name || preset.name;
  const nextSections = instantiateTemplateSections(preset);
  setHeadline(preset.headline);
  setDescription(preset.description);
  setSections(nextSections);
  setPageTemplate(tplName);
  if (tplObj?.id) setSelectedTemplateId(tplObj.id);
  setSelectedSectionId(null);
  setAppliedBanner(tplName);
  toast(`Applied “${tplName}” template (${nextSections.length} sections)`);
 }

 function revertToSaved() {
  if (!page) return;
  setHeadline(page.content?.headline||'');
  setDescription(page.content?.description||'');
  setName(page.title);
  setPageTemplate(page.template || templates[0]?.name || 'Editorial landing');
  setSelectedTemplateId(templates.find(t=>t.name===page.template)?.id || templates[0]?.id || 't1');
  setSections(JSON.parse(JSON.stringify(page.content?.sections||[])));
  setSelectedSectionId(null);
  setAppliedBanner(null);
  toast('Reverted to saved version');
 }

 function addSection(type) {
  const newSection=createSection(type);
  setSections(prev=>[...prev,newSection]);
  setSelectedSectionId(newSection.id);
  toast(`${BLOCK_LABELS[type]} section added`);
 }

 function updateSection(updated) {
  setSections(prev=>prev.map(s=>s.id===updated.id?updated:s));
 }

 function moveSection(id,dir) {
  setSections(prev=>{
   const i=prev.findIndex(s=>s.id===id);
   const j=i+dir;
   if(i<0||j<0||j>=prev.length) return prev;
   const next=[...prev];
   [next[i],next[j]]=[next[j],next[i]];
   return next;
  });
 }

 function reorderSection(fromId,toId) {
  if(!fromId||!toId||fromId===toId) return;
  setSections(prev=>{
   const from=prev.findIndex(s=>s.id===fromId);
   const to=prev.findIndex(s=>s.id===toId);
   if(from<0||to<0) return prev;
   const next=[...prev];
   const [moved]=next.splice(from,1);
   next.splice(to,0,moved);
   return next;
  });
 }

 function duplicateSection(id) {
  const source=sections.find(s=>s.id===id);
  if(!source) return;
  const copy=cloneSection(source);
  setSections(prev=>{
   const i=prev.findIndex(s=>s.id===id);
   if(i<0) return prev;
   const next=[...prev];
   next.splice(i+1,0,copy);
   return next;
  });
  setSelectedSectionId(copy.id);
  toast('Section duplicated');
 }

 function deleteSection(id) {
  setSections(prev=>prev.filter(s=>s.id!==id));
  if(selectedSectionId===id) setSelectedSectionId(null);
  toast('Section removed');
 }

 function applyMediaToSelectedSection(item) {
  if(!selectedSection || selectedSection.type !== 'image') return;
  const fallbackCaption = item.name ? item.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ') : '';
  updateSection({
   ...selectedSection,
   imageUrl: item.url,
   caption: selectedSection.caption && selectedSection.caption.trim() ? selectedSection.caption : fallbackCaption,
  });
  setMediaPickerOpen(false);
  toast(`Selected ${item.name}`);
 }

 async function handleBuilderMediaUpload(file) {
  if(!file || mediaUploading) return;
  setMediaUploading(true);
  try {
   const created = await cmsApi.uploadMedia(file);
   setMediaItems(prev => [created, ...prev]);
   if(onMediaActivity) onMediaActivity(`Uploaded media ${created.name}`);
   if(selectedSection && selectedSection.type === 'image') {
    const fallbackCaption = created.name ? created.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ') : '';
    updateSection({
     ...selectedSection,
     imageUrl: created.url,
     caption: selectedSection.caption && selectedSection.caption.trim() ? selectedSection.caption : fallbackCaption,
    });
    setMediaPickerOpen(false);
    toast(`Uploaded and selected ${created.name}`);
   } else {
    toast('File uploaded to shared media library');
   }
  } catch (err) {
   toast(err.message || 'Failed to upload media');
  } finally {
   setMediaUploading(false);
  }
 }

 async function save(publish=false){
  if(!page||saving)return;
  setSaving(true);
  try {
   await onSavePage(
    page.id,
    {
     title: name || page.title,
     template: pageTemplate,
     content: { ...page.content, headline, description, sections },
     status: publish ? 'Published' : page.status,
    },
    publish
   );
   setAppliedBanner(null);
  } finally {
   setSaving(false);
  }
 }

 return (
  <div className="builder-shell">
   <header className="builder-top">
    <div className="builder-top-left">
     <button type="button" onClick={()=>go('/admin/pages')}>← Pages</button>
     <strong>Visual page builder</strong>
     <select aria-label="Select page" value={selected} onChange={e=>setSelected(e.target.value)} style={{height:31,border:'1px solid #394052',background:'#181f2d',color:'white',borderRadius:6,padding:'0 8px',fontSize:11}}>
      {pages.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
     </select>
    </div>
    <div className="builder-top-right">
     {page?.status==='Published'&&<button type="button" onClick={()=>go(page.slug)}>View live</button>}
     <button type="button" disabled={saving} onClick={()=>save(false)}>{saving?'Saving…':'Save draft'}</button>
     <button type="button" disabled={saving} style={{background:settings?.accent||'#4f46e5',borderColor:settings?.accent||'#4f46e5'}} onClick={()=>save(true)}>{saving?'Publishing…':'Publish changes'}</button>
    </div>
   </header>
   <div className="builder-body">
    <aside className="builder-panel left">
     <h3>Add content</h3>
     <div className="builder-tools">
      {BLOCK_PALETTE.map(block=>(
       <button type="button" key={block.type} onClick={()=>addSection(block.type)}>
        <strong style={{display:'block',fontSize:18,marginBottom:4}}>{block.icon}</strong>
        {block.label}
       </button>
      ))}
     </div>
     <div className="builder-control">
      <label>Page structure ({sections.length + 1})</label>
      <div className="structure-list">
       <button
        type="button"
        className={`structure-item ${!selectedSectionId?'active':''}`}
        onClick={()=>setSelectedSectionId(null)}
       >
        <span className="structure-tag">Hero</span>
        <span className="structure-title">{name||'Page hero'}</span>
       </button>
       {sections.map((section,idx)=>(
        <button
         type="button"
         key={section.id}
         className={`structure-item ${selectedSectionId===section.id?'active':''}`}
         onClick={()=>setSelectedSectionId(section.id)}
        >
         <span className="structure-tag">{idx+1}. {BLOCK_LABELS[section.type]}</span>
         <span className="structure-title">{getSectionSummary(section)}</span>
        </button>
       ))}
      </div>
     </div>
    </aside>
    <main className="builder-canvas" onClick={e=>{if(e.target===e.currentTarget)setSelectedSectionId(null)}}>
     {appliedBanner&&(
      <div className="builder-template-banner" role="status">
       <span>Starter template <strong>“{appliedBanner}”</strong> loaded for <strong>{name || page?.title}</strong>. Customize, reorder, or remove any section, then save.</span>
       <div className="builder-template-banner-actions">
        <button type="button" onClick={revertToSaved}>Revert</button>
        <button type="button" aria-label="Dismiss template notice" onClick={()=>setAppliedBanner(null)}>×</button>
       </div>
      </div>
     )}
     <article className="preview-page">
      <div className="preview-nav"><Brand/><span>Features　 Rewards　 Services</span><span>Get started</span></div>
      <section
       className={`preview-hero builder-selectable ${!selectedSectionId?'is-selected':''}`}
       onClick={()=>setSelectedSectionId(null)}
      >
       <span className="eyebrow"><span className="eyebrow-dot"/> CashPlus · {name}</span>
       <h1>{headline||'Your headline goes here.'}</h1>
       <p>{description||'Add a concise page introduction to help visitors understand what comes next.'}</p>
       <span className="btn btn-primary btn-small">Explore more <Icon name="arrow" size={12}/></span>
      </section>
      <div className="preview-sections">
       {sections.length===0?(
        <div className="builder-empty-canvas">
         <strong>No custom sections yet</strong>
         <p>Click any block in the left palette to append an editable section, or load a curated starter template.</p>
         {templates.length>0&&(
          <div style={{marginTop:12}}>
           <button type="button" className="btn btn-outline btn-small" onClick={()=>applyTemplate(selectedTemplateId)}>
            Load “{templates.find(t=>t.id===selectedTemplateId)?.name || pageTemplate}” starter sections
           </button>
          </div>
         )}
        </div>
       ):(
        sections.map((section,idx)=>(
         <div
          key={section.id}
          className={`builder-section ${selectedSectionId===section.id?'is-selected':''} ${dragOverId===section.id?'is-drag-over':''}`}
          draggable
          onDragStart={e=>{setDragId(section.id);e.dataTransfer.effectAllowed='move'}}
          onDragOver={e=>{e.preventDefault();if(dragOverId!==section.id)setDragOverId(section.id)}}
          onDragLeave={()=>{if(dragOverId===section.id)setDragOverId(null)}}
          onDrop={e=>{e.preventDefault();reorderSection(dragId,section.id);setDragId(null);setDragOverId(null)}}
          onDragEnd={()=>{setDragId(null);setDragOverId(null)}}
          onClick={e=>{e.stopPropagation();setSelectedSectionId(section.id)}}
         >
          <div className="builder-section-bar">
           <span className="builder-section-badge">⋮⋮ {BLOCK_LABELS[section.type]}</span>
           <div className="builder-section-actions" onClick={e=>e.stopPropagation()}>
            <button type="button" aria-label="Move section up" disabled={idx===0} onClick={()=>moveSection(section.id,-1)}>↑</button>
            <button type="button" aria-label="Move section down" disabled={idx===sections.length-1} onClick={()=>moveSection(section.id,1)}>↓</button>
            <button type="button" aria-label="Duplicate section" onClick={()=>duplicateSection(section.id)}>Duplicate</button>
            <button type="button" aria-label="Delete section" className="danger" onClick={()=>deleteSection(section.id)}>Delete</button>
           </div>
          </div>
          <SectionRenderer section={section} preview/>
         </div>
        ))
       )}
      </div>
     </article>
    </main>
    <aside className="builder-panel right">
     {selectedSection?(
      <SectionInspector
       section={selectedSection}
       index={selectedIndex}
       total={sections.length}
       onChange={updateSection}
       onMove={dir=>moveSection(selectedSection.id,dir)}
       onDuplicate={()=>duplicateSection(selectedSection.id)}
       onDelete={()=>deleteSection(selectedSection.id)}
       onBack={()=>setSelectedSectionId(null)}
       mediaItems={mediaItems}
       mediaLoading={mediaLoading}
       mediaUploading={mediaUploading}
       onOpenMediaPicker={()=>{loadMedia();setMediaPickerOpen(true);}}
       onUploadMedia={handleBuilderMediaUpload}
      />
     ):(
      <>
       <h3>Page settings</h3>
       <div className="builder-control"><label htmlFor="builder-name">Page name</label><input id="builder-name" value={name} onChange={e=>setName(e.target.value)}/></div>
       <div className="builder-control"><label htmlFor="builder-headline">Hero heading</label><textarea id="builder-headline" value={headline} onChange={e=>setHeadline(e.target.value)}/></div>
       <div className="builder-control"><label htmlFor="builder-description">Introduction</label><textarea id="builder-description" value={description} onChange={e=>setDescription(e.target.value)}/></div>
       {templates.length>0&&(
        <div className="builder-control">
         <label htmlFor="builder-template">Starter template</label>
         <div className="builder-template-picker">
          <select id="builder-template" value={selectedTemplateId} onChange={e=>setSelectedTemplateId(e.target.value)}>
           {templates.map(t=>(
            <option key={t.id} value={t.id}>
             {t.name} ({getTemplateSectionLabels(t.id).length} sections)
            </option>
           ))}
          </select>
          <button type="button" className="btn btn-outline btn-small" onClick={()=>applyTemplate(selectedTemplateId)}>
           Apply template layout
          </button>
          <p className="builder-template-hint">Replaces the current canvas sections with this template’s curated starter blocks. Save when ready.</p>
         </div>
        </div>
       )}
       <div className="builder-control"><label>Typography</label><select defaultValue="Space Grotesk"><option>Space Grotesk</option><option>DM Sans</option></select></div>
       <div className="builder-control"><label>Accent color</label><div className="color-setting"><span style={{width:27,height:27,borderRadius:6,background:settings?.accent||'#4f46e5'}}/> {(settings?.accent||'#4f46e5').toUpperCase()}</div></div>
       <div className="builder-control"><label>Shared publishing</label><p style={{fontSize:10,color:'#787c85',lineHeight:1.6}}>Changes save directly to PostgreSQL and immediately reflect for all visitors once published.</p></div>
      </>
     )}
    </aside>
   </div>
   {mediaPickerOpen && (
    <MediaPickerModal
     items={mediaItems}
     loading={mediaLoading}
     uploading={mediaUploading}
     selectedUrl={selectedSection?.imageUrl || ''}
     onSelect={applyMediaToSelectedSection}
     onUpload={handleBuilderMediaUpload}
     onRefresh={loadMedia}
     onClose={()=>setMediaPickerOpen(false)}
    />
   )}
  </div>
 );
}
function TemplatesView({templates,toast,go}) {
 const [search,setSearch]=useState('');
 const [category,setCategory]=useState('All');
 const [previewTemplate,setPreviewTemplate]=useState(null);
 const categories = [...new Set(templates.map(t=>t.category))];
 const visible = templates.filter(t =>
  (category === 'All' || t.category === category) &&
  (t.name.toLowerCase().includes(search.toLowerCase()) || t.description.toLowerCase().includes(search.toLowerCase()))
 );
 const previewPreset = previewTemplate ? resolveTemplatePreset(previewTemplate.id) : null;
 return (
  <div className="admin-content">
   <PageHeader title="Template library" subtitle="A small collection of layouts for a clear first draft." action={<button className="btn btn-outline" onClick={()=>toast('Template submission is not available in this demo')}>Submit a template</button>}/>
   <div className="admin-note">Each template maps to a curated set of editable sections. Click Use template to load its layout straight into the visual builder.</div>
   <div className="tool-row">
    <input className="search-input" placeholder="Search templates" aria-label="Search templates" value={search} onChange={e=>setSearch(e.target.value)}/>
    <select className="select-control" aria-label="Filter template category" value={category} onChange={e=>setCategory(e.target.value)}>
     <option value="All">All</option>
     {categories.map(c=><option key={c} value={c}>{c}</option>)}
    </select>
   </div>
   {visible.length ? (
    <div className="template-grid">
     {visible.map((t,i)=>{
      const sectionLabels = getTemplateSectionLabels(t.id);
      return (
       <article className="template-card" key={t.id} data-template={t.name} data-template-category={t.category}>
        <div className={`template-preview ${t.tone||['indigo','green','warm'][i%3]}`}>
         <span>{t.category.toUpperCase()}</span>
        </div>
        <div className="template-info">
         <div className="template-meta">
          <span style={{fontSize:9,color:'#737780'}}>{t.category}</span>
          <span style={{fontSize:9,color:'#858891'}}>{sectionLabels.length} sections</span>
         </div>
         <h3>{t.name}</h3>
         <p>{t.description}</p>
         <div className="template-section-chips" aria-label="Included sections">
          {sectionLabels.map((lbl,idx)=><span className="template-chip" key={`${t.id}-${lbl}-${idx}`}>{lbl}</span>)}
         </div>
         <div style={{display:'flex',gap:7}}>
          <button type="button" className="btn btn-outline btn-small" onClick={()=>setPreviewTemplate(t)}>Preview</button>
          <button type="button" className="btn btn-dark btn-small" onClick={()=>go(`/admin/builder?template=${encodeURIComponent(t.id)}`)}>Use template</button>
         </div>
        </div>
       </article>
      );
     })}
    </div>
   ) : (
    <div className="empty-state">
     <h3>No templates match</h3>
     <p>Try a different search term or category.</p>
    </div>
   )}
   {previewTemplate && previewPreset && (
    <Modal
     title={previewTemplate.name}
     className="template-preview-modal"
     onClose={()=>setPreviewTemplate(null)}
     actions={
      <>
       <button type="button" className="btn btn-outline" onClick={()=>setPreviewTemplate(null)}>Close</button>
       <button type="button" className="btn btn-primary" onClick={()=>{ const target = previewTemplate.id; setPreviewTemplate(null); go(`/admin/builder?template=${encodeURIComponent(target)}`); }}>
        Use template
       </button>
      </>
     }
    >
     <p>{previewTemplate.description}</p>
     <div className="template-preview-scroll">
      <div className="template-preview-hero">
       <span className="eyebrow"><span className="eyebrow-dot"/> {previewTemplate.category}</span>
       <h3>{previewPreset.headline}</h3>
       <p>{previewPreset.description}</p>
      </div>
      <div className="template-preview-list">
       {previewPreset.sections.map((sec, idx) => (
        <div className="template-preview-item" key={`${previewTemplate.id}-prev-${idx}`}>
         <SectionRenderer section={sec} preview/>
        </div>
       ))}
      </div>
     </div>
    </Modal>
   )}
  </div>
 );
}
function MediaView({toast,onMediaActivity,user}) {
 const [files,setFiles]=useState([]);
 const [loading,setLoading]=useState(true);
 const [uploading,setUploading]=useState(false);
 const [search,setSearch]=useState('');
 const isAdmin = user?.role === 'Administrator';

 const loadMedia = useCallback(async () => {
  setLoading(true);
  try {
   const rows = await cmsApi.listMedia();
   setFiles(rows);
  } catch (err) {
   toast(err.message || 'Failed to load media library');
  } finally {
   setLoading(false);
  }
 }, [toast]);

 useEffect(() => { loadMedia(); }, [loadMedia]);

 async function add(e) {
  const f = e.target.files?.[0];
  if (!f) return;
  setUploading(true);
  try {
   const created = await cmsApi.uploadMedia(f);
   setFiles(prev => [created, ...prev]);
   toast('File uploaded to shared media library');
   if (onMediaActivity) onMediaActivity(`Uploaded media ${created.name}`);
  } catch (err) {
   toast(err.message || 'Failed to upload media');
  } finally {
   setUploading(false);
   e.target.value = '';
  }
 }

 async function remove(item) {
  try {
   await cmsApi.deleteMedia(item.id);
   setFiles(prev => prev.filter(x => x.id !== item.id));
   toast('Media file removed');
   if (onMediaActivity) onMediaActivity(`Removed media ${item.name}`);
  } catch (err) {
   toast(err.message || 'Failed to remove media');
  }
 }

 function copyUrl(url) {
  const fullUrl = `${window.location.origin}${url}`;
  if (navigator.clipboard?.writeText) {
   navigator.clipboard.writeText(fullUrl).then(() => toast('Image URL copied')).catch(() => toast(url));
  } else {
   toast(url);
  }
 }

 const filtered = files.filter(f => f.name.toLowerCase().includes(search.toLowerCase()));

 return (
  <div className="admin-content">
   <PageHeader
    title="Media library"
    subtitle="Keep visual assets organized for your CashPlus pages."
    action={<label className="btn btn-primary" htmlFor="upload-media" style={uploading ? { opacity: 0.7, pointerEvents: 'none' } : undefined}><Icon name="plus"/> {uploading ? 'Uploading…' : 'Upload media'}</label>}
   />
   <input id="upload-media" type="file" accept="image/*" onChange={add} disabled={uploading} hidden/>
   <div className="admin-note">Uploaded images are stored durably in PostgreSQL and served at a permanent URL for all visitors.</div>
   <div className="tool-row">
    <input className="search-input" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search media" aria-label="Search media"/>
   </div>
   {loading ? (
    <div className="empty-state"><p>Loading media library…</p></div>
   ) : filtered.length === 0 ? (
    <div className="empty-state">
     <div className="icon-box" style={{margin:'0 auto 16px'}}><Icon name="image" size={20}/></div>
     <h3>Your media shelf is clear.</h3>
     <p>Upload an image to store it durably and use it across your CashPlus pages.</p>
     <label htmlFor="upload-media" className="btn btn-outline btn-small">Choose an image</label>
    </div>
   ) : (
    <div className="table-wrap">
     <table>
      <thead><tr><th>File</th><th>Type</th><th>Size</th><th>Added</th><th>Action</th></tr></thead>
      <tbody>
       {filtered.map(f => (
        <tr key={f.id}>
         <td>
          <div style={{display:'flex',alignItems:'center',gap:12}}>
           <img src={f.url} alt={f.name} style={{width:44,height:32,objectFit:'cover',borderRadius:6,border:'1px solid var(--line)',background:'#f4f5f7',flexShrink:0}}/>
           <div>
            <strong>{f.name}</strong>
            <small>{f.url}</small>
           </div>
          </div>
         </td>
         <td>{f.mimeType}</td>
         <td>{fmtBytes(f.sizeBytes)}</td>
         <td>{fmtTime(f.createdAt)}</td>
         <td>
          <div className="row-actions">
           <button type="button" className="link-button" onClick={()=>copyUrl(f.url)}>Copy URL</button>
           <a className="link-button" href={f.url} target="_blank" rel="noreferrer">Open</a>
           {isAdmin && <button type="button" className="link-button danger" onClick={()=>remove(f)}>Remove</button>}
          </div>
         </td>
        </tr>
       ))}
      </tbody>
     </table>
    </div>
   )}
  </div>
 );
}

function NavigationView({navigation,onAddNav,onUpdateNav,onReorderNav,onDeleteNav,toast}) {
 const sorted = [...navigation].sort((a,b) => a.order - b.order);
 const [draftHrefs, setDraftHrefs] = useState({});
 const saveTimers = useRef({});

 useEffect(() => {
  return () => {
   Object.values(saveTimers.current).forEach(t => clearTimeout(t));
  };
 }, []);

 function handleHrefChange(item, value) {
  setDraftHrefs(prev => ({ ...prev, [item.id]: value }));
  if (saveTimers.current[item.id]) clearTimeout(saveTimers.current[item.id]);
  saveTimers.current[item.id] = setTimeout(() => {
   onUpdateNav(item.id, { href: value });
  }, 450);
 }

 function handleHrefBlur(item) {
  if (saveTimers.current[item.id]) {
   clearTimeout(saveTimers.current[item.id]);
   delete saveTimers.current[item.id];
  }
  const value = draftHrefs[item.id];
  if (value !== undefined && value !== item.href) {
   onUpdateNav(item.id, { href: value });
  }
 }

 function move(id, dir) {
  const i = sorted.findIndex(n => n.id === id);
  const j = i + dir;
  if (j < 0 || j >= sorted.length) return;
  const next = [...sorted];
  [next[i], next[j]] = [next[j], next[i]];
  onReorderNav(next.map(x => x.id));
 }

 async function addLink() {
  const label = prompt('Navigation label?');
  if (!label || !label.trim()) return;
  await onAddNav({ label: label.trim(), href: '/about', enabled: true });
 }

 return (
  <div className="admin-content">
   <PageHeader
    title="Navigation"
    subtitle="Control which links appear in the public website header."
    action={<button className="btn btn-outline" onClick={addLink}><Icon name="plus"/> Add link</button>}
   />
   <div className="admin-note">Navigation changes save directly to PostgreSQL and update the public header for all visitors.</div>
   <div className="panel">
    <div className="nav-row" style={{fontWeight:700,color:'#696d77',fontSize:10}}>
     <span>Order</span><span>Label</span><span>Destination</span><span>Visible</span><span>Move</span>
    </div>
    {sorted.map((n, i) => (
     <div className="nav-row" key={n.id}>
      <span style={{fontFamily:'var(--font-mono)',color:'#999'}}>{String(i+1).padStart(2,'0')}</span>
      <strong>{n.label}</strong>
      <input
       aria-label={`${n.label} link destination`}
       value={draftHrefs[n.id] !== undefined ? draftHrefs[n.id] : n.href}
       onChange={e => handleHrefChange(n, e.target.value)}
       onBlur={() => handleHrefBlur(n)}
       style={{border:'1px solid var(--line)',borderRadius:6,padding:7,minWidth:0}}
      />
      <button type="button" className="link-button" onClick={() => onUpdateNav(n.id, { enabled: !n.enabled })}>
       {n.enabled ? 'On' : 'Off'}
      </button>
      <div className="nav-arrows">
       <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(n.id, -1)}>↑</button>
       <button type="button" aria-label="Move down" disabled={i === sorted.length - 1} onClick={() => move(n.id, 1)}>↓</button>
       {sorted.length > 1 && (
        <button type="button" aria-label={`Remove ${n.label}`} onClick={() => onDeleteNav(n)} title="Remove link">×</button>
       )}
      </div>
     </div>
    ))}
   </div>
  </div>
 );
}

function UsersView({user,toast,confirmAction,onUserActivity,go}) {
 const isAdmin = user?.role === 'Administrator';
 const [usersList,setUsersList]=useState([]);
 const [loading,setLoading]=useState(true);
 const [inviteOpen,setInviteOpen]=useState(false);
 const [inviteForm,setInviteForm]=useState({name:'',email:'',role:'Editor'});
 const [generatedInvite,setGeneratedInvite]=useState(null);
 const [resetResult,setResetResult]=useState(null);
 const [submitting,setSubmitting]=useState(false);
 const [busyId,setBusyId]=useState(null);

 const loadUsers = useCallback(async () => {
  if (!isAdmin) {
   setLoading(false);
   return;
  }
  setLoading(true);
  try {
   const rows = await usersApi.list();
   setUsersList(rows);
  } catch (err) {
   toast(err.message || 'Failed to load workspace users');
  } finally {
   setLoading(false);
  }
 }, [isAdmin, toast]);

 useEffect(() => { loadUsers(); }, [loadUsers]);

 if (!isAdmin) {
  return (
   <div className="admin-content">
    <div className="access-denied-card">
     <div className="icon-box" style={{margin:'0 auto'}}><Icon name="users" size={20}/></div>
     <h2>Administrator access required</h2>
     <p>Only Administrators can manage workspace users and roles. You are currently signed in as an Editor.</p>
     <button type="button" className="btn btn-primary" onClick={()=>go('/admin')}>Back to Overview</button>
    </div>
   </div>
  );
 }

 async function handleInvite(e) {
  e.preventDefault();
  if (submitting) return;
  setSubmitting(true);
  try {
   const created = await usersApi.invite({
    name: inviteForm.name.trim(),
    email: inviteForm.email.trim(),
    role: inviteForm.role,
   });
   setUsersList(prev => [...prev, created]);
   setInviteOpen(false);
   setInviteForm({ name: '', email: '', role: 'Editor' });
   setGeneratedInvite(created);
   toast(`Invited ${created.email} as ${created.role}`);
   if (onUserActivity) onUserActivity(`Invited ${created.email} (${created.role})`);
  } catch (err) {
   toast(err.message || 'Failed to invite user');
  } finally {
   setSubmitting(false);
  }
 }

 async function handleReinvite(targetUser) {
  setBusyId(targetUser.id);
  try {
   const updated = await usersApi.reinvite(targetUser.id);
   setGeneratedInvite(updated);
   toast(`Generated a fresh invite link for ${updated.email}`);
  } catch (err) {
   toast(err.message || 'Failed to generate invite link');
  } finally {
   setBusyId(null);
  }
 }

 async function handleResetPassword(targetUser) {
  setBusyId(targetUser.id);
  try {
   const result = await usersApi.resetPassword(targetUser.id);
   setResetResult(result);
   toast(`Issued temporary password for ${result.email}`);
   if (onUserActivity) onUserActivity(`Reset password for ${result.email}`);
  } catch (err) {
   toast(err.message || 'Failed to reset password');
  } finally {
   setBusyId(null);
  }
 }

 function copyInviteText(text, label) {
  if (navigator.clipboard?.writeText) {
   navigator.clipboard.writeText(text).then(() => toast(`${label} copied`)).catch(() => toast(text));
  } else {
   toast(text);
  }
 }

 async function handleRoleChange(targetUser, nextRole) {
  if (targetUser.role === nextRole) return;
  setBusyId(targetUser.id);
  try {
   const updated = await usersApi.updateRole(targetUser.id, nextRole);
   setUsersList(prev => prev.map(u => u.id === updated.id ? updated : u));
   toast(`Updated ${updated.name} to ${updated.role}`);
   if (onUserActivity) onUserActivity(`Changed ${updated.name}'s role to ${updated.role}`);
  } catch (err) {
   toast(err.message || 'Failed to update role');
  } finally {
   setBusyId(null);
  }
 }

 async function handleRemove(targetUser) {
  setBusyId(targetUser.id);
  try {
   await usersApi.remove(targetUser.id);
   setUsersList(prev => prev.filter(u => u.id !== targetUser.id));
   toast(`Removed ${targetUser.name}`);
   if (onUserActivity) onUserActivity(`Removed workspace user ${targetUser.email}`);
  } catch (err) {
   toast(err.message || 'Failed to remove user');
  } finally {
   setBusyId(null);
  }
 }

 return (
  <div className="admin-content">
   <PageHeader
    title="Workspace users"
    subtitle="Manage CashPlus team members and their Admin Studio roles."
    action={<button type="button" className="btn btn-primary" onClick={()=>setInviteOpen(true)}><Icon name="plus"/> Invite user</button>}
   />
   <div className="admin-note">Administrators can invite team members, assign roles, update site settings, and delete pages or media. Invited users activate their account on the Create account page using their invited email address.</div>
   {loading ? (
    <div className="empty-state"><p>Loading workspace users…</p></div>
   ) : (
    <div className="panel">
     {usersList.map(u => {
      const isSelf = u.id === user?.id;
      return (
       <div className="user-row" key={u.id}>
        <div style={{display:'flex',gap:10,alignItems:'center'}}>
         <span className="avatar">{getInitials(u.name)}</span>
         <span>
          <strong>{u.name}{isSelf ? ' (You)' : ''}</strong>
          <small style={{display:'block',color:'#858891',marginTop:4}}>{u.email}</small>
         </span>
        </div>
        <div>
         {isSelf ? (
          <span className={`role-pill ${u.role==='Administrator'?'admin':'editor'}`}>{u.role}</span>
         ) : (
          <select
           className="role-select"
           aria-label={`Role for ${u.name}`}
           value={u.role}
           disabled={busyId === u.id}
           onChange={e => handleRoleChange(u, e.target.value)}
          >
           <option value="Administrator">Administrator</option>
           <option value="Editor">Editor</option>
          </select>
         )}
        </div>
        <span className="status-pill" style={u.status==='Invited'?{color:'#8a5a00',background:'#fef3c7'}:{}}>{u.status}</span>
        <div className="row-actions">
         {u.status === 'Invited' && (
          <button
           type="button"
           className="link-button"
           disabled={busyId === u.id}
           onClick={() => handleReinvite(u)}
          >
           Invite link
          </button>
         )}
         {!isSelf && u.status === 'Active' && (
          <button
           type="button"
           className="link-button"
           disabled={busyId === u.id}
           onClick={() => confirmAction(`Reset password for ${u.name} (${u.email})? A one-time temporary password will be issued and all of their active sessions will be signed out immediately.`, () => handleResetPassword(u))}
          >
           Reset password
          </button>
         )}
         {!isSelf && (
          <button
           type="button"
           className="link-button danger"
           disabled={busyId === u.id}
           onClick={() => confirmAction(`Remove ${u.name} (${u.email}) from Admin Studio? Their active sessions will be revoked immediately.`, () => handleRemove(u))}
          >
           Remove
          </button>
         )}
        </div>
       </div>
      );
     })}
    </div>
   )}
   {inviteOpen && (
    <Modal
     title="Invite team member"
     onClose={()=>setInviteOpen(false)}
     actions={
      <>
       <button type="button" className="btn btn-outline" onClick={()=>setInviteOpen(false)}>Cancel</button>
       <button form="invite-user-form" type="submit" className="btn btn-primary" disabled={submitting}>{submitting ? 'Inviting…' : 'Create invitation'}</button>
      </>
     }
    >
     <p>Invited team members can set their password on the registration page to activate access with the role selected below.</p>
     <form id="invite-user-form" onSubmit={handleInvite}>
      <div className="field">
       <label htmlFor="invite-name">Full name</label>
       <input id="invite-name" required autoFocus value={inviteForm.name} onChange={e=>setInviteForm({...inviteForm,name:e.target.value})} placeholder="Alex Rivera"/>
      </div>
      <div className="field">
       <label htmlFor="invite-email">Email address</label>
       <input id="invite-email" type="email" required value={inviteForm.email} onChange={e=>setInviteForm({...inviteForm,email:e.target.value})} placeholder="alex@cashplus.demo"/>
      </div>
      <div className="field">
       <label htmlFor="invite-role">Role</label>
       <select id="invite-role" value={inviteForm.role} onChange={e=>setInviteForm({...inviteForm,role:e.target.value})}>
        <option value="Editor">Editor — create, edit, and publish pages</option>
        <option value="Administrator">Administrator — full studio, settings, and user management</option>
       </select>
      </div>
     </form>
    </Modal>
   )}
   {generatedInvite && (
    <Modal
     title="Single-use invitation ready"
     onClose={()=>setGeneratedInvite(null)}
     actions={<button type="button" className="btn btn-primary" onClick={()=>setGeneratedInvite(null)}>Done</button>}
    >
     <p>Share this link or code with <strong>{generatedInvite.name}</strong> ({generatedInvite.email}). It is shown once, works for one activation, and expires in 7 days.</p>
     <div className="field">
      <label htmlFor="generated-invite-link">Activation link</label>
      <div style={{display:'flex',gap:8}}>
       <input id="generated-invite-link" readOnly value={`${window.location.origin}${generatedInvite.invitePath}`} style={{flex:1,fontFamily:'var(--font-mono)',fontSize:11}}/>
       <button type="button" className="btn btn-outline btn-small" onClick={()=>copyInviteText(`${window.location.origin}${generatedInvite.invitePath}`,'Invite link')}>Copy</button>
      </div>
     </div>
     <div className="field">
      <label htmlFor="generated-invite-code">Invitation code</label>
      <div style={{display:'flex',gap:8}}>
       <input id="generated-invite-code" readOnly value={generatedInvite.inviteToken} style={{flex:1,fontFamily:'var(--font-mono)',fontSize:11}}/>
       <button type="button" className="btn btn-outline btn-small" onClick={()=>copyInviteText(generatedInvite.inviteToken,'Invitation code')}>Copy</button>
      </div>
     </div>
    </Modal>
   )}
   {resetResult && (
    <Modal
     title="Temporary password ready"
     onClose={()=>setResetResult(null)}
     actions={<button type="button" className="btn btn-primary" onClick={()=>setResetResult(null)}>Done</button>}
    >
     <p>
      Share this temporary password with <strong>{resetResult.name}</strong> ({resetResult.email}). It is shown once,{' '}
      {resetResult.sessionsRevoked > 0
       ? `${resetResult.sessionsRevoked} active ${resetResult.sessionsRevoked === 1 ? 'session was' : 'sessions were'} signed out immediately`
       : 'any existing sessions have been revoked'},
      {' '}and they should update it in Settings after signing in.
     </p>
     <div className="field">
      <label htmlFor="generated-temp-password">Temporary password</label>
      <div style={{display:'flex',gap:8}}>
       <input id="generated-temp-password" readOnly value={resetResult.temporaryPassword} style={{flex:1,fontFamily:'var(--font-mono)',fontSize:12}}/>
       <button type="button" className="btn btn-outline btn-small" onClick={()=>copyInviteText(resetResult.temporaryPassword,'Temporary password')}>Copy</button>
      </div>
     </div>
    </Modal>
   )}
  </div>
 );
}

function SettingsView({settings,onSaveSettings,user,toast,onPasswordActivity}) {
 const isAdmin = user?.role === 'Administrator';
 const [form,setForm]=useState(settings);
 const [saving,setSaving]=useState(false);
 const [pwForm,setPwForm]=useState({currentPassword:'',newPassword:'',confirmPassword:''});
 const [pwSaving,setPwSaving]=useState(false);
 const [pwError,setPwError]=useState('');
 const [pwSuccess,setPwSuccess]=useState('');
 useEffect(()=>setForm(settings),[settings]);
 async function save(e){
  e.preventDefault();
  if(!isAdmin||saving)return;
  setSaving(true);
  try {
   await onSaveSettings(form);
  } finally {
   setSaving(false);
  }
 }
 async function handlePasswordSubmit(e){
  e.preventDefault();
  if(pwSaving)return;
  setPwError('');
  setPwSuccess('');
  if(!pwForm.currentPassword){
   setPwError('Enter your current password.');
   return;
  }
  if(pwForm.newPassword.length < 8){
   setPwError('New password must be at least 8 characters.');
   return;
  }
  if(pwForm.newPassword !== pwForm.confirmPassword){
   setPwError('New password and confirmation do not match.');
   return;
  }
  if(pwForm.newPassword === pwForm.currentPassword){
   setPwError('New password must be different from your current password.');
   return;
  }
  setPwSaving(true);
  try {
   await authApi.changePassword({
    currentPassword: pwForm.currentPassword,
    newPassword: pwForm.newPassword,
   });
   setPwForm({currentPassword:'',newPassword:'',confirmPassword:''});
   setPwSuccess('Your password has been updated and other active sessions were signed out.');
   if(toast) toast('Password updated');
   if(onPasswordActivity) onPasswordActivity('Updated account password');
  } catch (err) {
   setPwError(err.message || 'Failed to update password.');
  } finally {
   setPwSaving(false);
  }
 }
 return (
  <div className="admin-content">
   <PageHeader title="Settings" subtitle="Manage your account security and shape the public site's branding."/>
   <div className="admin-note">{isAdmin ? 'Settings are saved in PostgreSQL and apply immediately across the public website for all visitors.' : 'You are signed in as an Editor. Only Administrators can update global site settings, but you can update your own password below.'}</div>
   <form onSubmit={save}>
    <div className="setting-grid">
     <section className="setting-card">
      <h2>Brand details</h2>
      <div className="field"><label htmlFor="site-name">Site name</label><input id="site-name" disabled={!isAdmin} value={form.siteName} onChange={e=>setForm({...form,siteName:e.target.value})}/></div>
      <div className="field"><label htmlFor="site-description">Short description</label><textarea id="site-description" disabled={!isAdmin} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></div>
     </section>
     <section className="setting-card">
      <h2>Color system</h2>
      <p style={{fontSize:12,color:'#747780'}}>Choose the primary action color for the public experience.</p>
      <div className="color-setting"><input type="color" aria-label="Accent color" disabled={!isAdmin} value={form.accent} onChange={e=>setForm({...form,accent:e.target.value})}/><span style={{fontFamily:'var(--font-mono)',fontSize:12}}>{form.accent.toUpperCase()}</span></div>
      <div style={{background:form.accent,color:'white',borderRadius:8,padding:'12px 15px',display:'inline-flex',marginTop:19,fontSize:12,fontWeight:700}}>Preview action</div>
     </section>
    </div>
    {isAdmin && <button className="btn btn-primary" style={{marginTop:16}} type="submit" disabled={saving}>{saving?'Saving…':'Save settings'}</button>}
   </form>
   <section className="setting-card" style={{marginTop:20,maxWidth:560}}>
    <h2>Account security</h2>
    <p style={{fontSize:12,color:'#747780',marginTop:-8,marginBottom:16}}>
     Update the password for <strong>{user?.email}</strong>. Changing your password signs out any other active sessions automatically.
    </p>
    {pwError && <div className="form-error" role="alert">{pwError}</div>}
    {pwSuccess && <div className="form-message" role="status">{pwSuccess}</div>}
    <form onSubmit={handlePasswordSubmit}>
     <div className="field">
      <label htmlFor="current-password">Current password</label>
      <input
       id="current-password"
       type="password"
       required
       autoComplete="current-password"
       value={pwForm.currentPassword}
       onChange={e=>{setPwForm({...pwForm,currentPassword:e.target.value});setPwError('');setPwSuccess('');}}
       placeholder="Enter your current password"
      />
     </div>
     <div className="field">
      <label htmlFor="new-password">New password</label>
      <input
       id="new-password"
       type="password"
       required
       minLength={8}
       autoComplete="new-password"
       value={pwForm.newPassword}
       onChange={e=>{setPwForm({...pwForm,newPassword:e.target.value});setPwError('');setPwSuccess('');}}
       placeholder="At least 8 characters"
      />
     </div>
     <div className="field">
      <label htmlFor="confirm-new-password">Confirm new password</label>
      <input
       id="confirm-new-password"
       type="password"
       required
       minLength={8}
       autoComplete="new-password"
       value={pwForm.confirmPassword}
       onChange={e=>{setPwForm({...pwForm,confirmPassword:e.target.value});setPwError('');setPwSuccess('');}}
       placeholder="Re-enter your new password"
      />
     </div>
     <button className="btn btn-primary" type="submit" disabled={pwSaving}>{pwSaving?'Updating…':'Update password'}</button>
    </form>
   </section>
  </div>
 );
}

function DeploymentView({pages,deployments,activities,onCreateDeployment,onRestoreDeployment,toast}) {
 const [publishing,setPublishing]=useState(false);
 const [previewLoadingId,setPreviewLoadingId]=useState(null);
 const [previewData,setPreviewData]=useState(null);
 const [pendingRestore,setPendingRestore]=useState(null);
 const [restoring,setRestoring]=useState(false);

 async function publish(){
  if(publishing)return;
  setPublishing(true);
  try {
   await onCreateDeployment();
  } finally {
   setPublishing(false);
  }
 }

 async function openPreview(deployment){
  if(previewLoadingId)return;
  setPreviewLoadingId(deployment.id);
  try {
   const full=await cmsApi.getDeployment(deployment.id);
   setPreviewData(full);
  } catch (err) {
   toast(err.message||'Failed to load snapshot preview');
  } finally {
   setPreviewLoadingId(null);
  }
 }

 async function confirmRestore(){
  if(!pendingRestore||restoring)return;
  setRestoring(true);
  try {
   const ok=await onRestoreDeployment(pendingRestore);
   if(ok){
    setPendingRestore(null);
    setPreviewData(null);
   }
  } finally {
   setRestoring(false);
  }
 }

 const publishedCount = pages.filter(p=>p.status==='Published').length;
 const previewPages = Array.isArray(previewData?.snapshot?.pages) ? previewData.snapshot.pages : [];
 const previewNav = Array.isArray(previewData?.snapshot?.navigation) ? previewData.snapshot.navigation : [];
 const previewSettings = previewData?.snapshot?.settings || null;

 return (
  <div className="admin-content">
   <PageHeader
    title="Deployment history"
    subtitle="Review saved publishing snapshots and workspace activity."
    action={<button className="btn btn-primary" disabled={publishing} onClick={publish}><Icon name="deploy"/> {publishing?'Recording…':'Publish snapshot'}</button>}
   />
   <div className="admin-note">Publishing snapshots are persisted in PostgreSQL with a full record of published pages, navigation, and site settings. Preview any snapshot or restore it to roll back the live site.</div>
   <div className="panel">
    <h2>Publishing timeline</h2>
    {deployments.length===0 && (
     <div className="empty-state" style={{padding:28,marginBottom:15}}>
      <h3>No snapshots recorded yet</h3>
      <p>Publish a snapshot to store a durable history entry in the shared database.</p>
     </div>
    )}
    {[
     ...deployments.map(d=>({id:d.id,name:d.name,pages:d.publishedPagesCount,hash:d.hash,time:fmtTime(d.createdAt),isSnapshot:true,raw:d})),
     ...activities.map(a=>({id:a.id,name:a.label,pages:publishedCount,hash:'activity',time:fmtTime(a.createdAt),isSnapshot:false,raw:null}))
    ].map(v=>(
     <div className="activity deployment-row" key={v.id}>
      <span className="activity-dot" style={{background:v.isSnapshot?'var(--emerald)':'#9ca3af'}}/>
      <div style={{flex:1,minWidth:0}}>
       <strong>{v.name}</strong>
       <small>{v.time} · {v.pages} published {v.pages===1?'page':'pages'}</small>
      </div>
      <div className="deployment-row-actions">
       <code className="deployment-hash">{v.hash}</code>
       {v.isSnapshot && (
        <>
         <button
          type="button"
          className="btn btn-outline btn-small"
          disabled={previewLoadingId===v.id || restoring}
          onClick={()=>openPreview(v.raw)}
         >
          {previewLoadingId===v.id?'Loading…':'Preview'}
         </button>
         <button
          type="button"
          className="btn btn-outline btn-small"
          disabled={restoring}
          onClick={()=>setPendingRestore(v.raw)}
         >
          Restore
         </button>
        </>
       )}
      </div>
     </div>
    ))}
   </div>

   {previewData && (
    <Modal
     title={previewData.name}
     className="snapshot-preview-modal"
     onClose={()=>!restoring&&setPreviewData(null)}
     actions={
      <>
       <button type="button" className="btn btn-outline" disabled={restoring} onClick={()=>setPreviewData(null)}>Close</button>
       <button
        type="button"
        className="btn btn-primary"
        disabled={restoring}
        onClick={()=>setPendingRestore(previewData)}
       >
        Restore this snapshot
       </button>
      </>
     }
    >
     <div className="snapshot-preview-meta">
      <code className="deployment-hash">{previewData.hash}</code>
      <span>Recorded {fmtTime(previewData.createdAt)}</span>
      <span>·</span>
      <span>{previewPages.length} published {previewPages.length===1?'page':'pages'}</span>
     </div>
     <div className="snapshot-preview-body">
      <div className="snapshot-preview-section">
       <h3>Site settings</h3>
       {previewSettings ? (
        <div className="snapshot-settings-card">
         <div>
          <span className="snapshot-field-label">Site name</span>
          <strong>{previewSettings.siteName || 'CashPlus'}</strong>
         </div>
         <div>
          <span className="snapshot-field-label">Accent</span>
          <span className="snapshot-accent-value">
           <span className="snapshot-accent-swatch" style={{background:previewSettings.accent || '#4f46e5'}}/>
           <code>{previewSettings.accent || '#4f46e5'}</code>
          </span>
         </div>
         <div className="snapshot-settings-desc">
          <span className="snapshot-field-label">Description</span>
          <span>{previewSettings.description || '—'}</span>
         </div>
        </div>
       ) : (
        <p className="snapshot-empty-note">No site settings stored in this snapshot.</p>
       )}
      </div>

      <div className="snapshot-preview-section">
       <h3>Published pages ({previewPages.length})</h3>
       {previewPages.length===0 ? (
        <p className="snapshot-empty-note">No published pages in this snapshot.</p>
       ) : (
        <div className="snapshot-preview-list">
         {previewPages.map((p,idx)=>{
          const secCount = Array.isArray(p.content?.sections) ? p.content.sections.length : 0;
          return (
           <div className="snapshot-preview-item" key={p.id || idx}>
            <div style={{minWidth:0}}>
             <strong>{p.title}</strong>
             <small>{p.slug} · {p.template || 'Editorial landing'}</small>
            </div>
            <span className="snapshot-pill">{secCount} {secCount===1?'section':'sections'}</span>
           </div>
          );
         })}
        </div>
       )}
      </div>

      <div className="snapshot-preview-section">
       <h3>Navigation links ({previewNav.length})</h3>
       {previewNav.length===0 ? (
        <p className="snapshot-empty-note">No navigation links in this snapshot.</p>
       ) : (
        <div className="snapshot-preview-list">
         {previewNav.map((n,idx)=>(
          <div className="snapshot-preview-item" key={n.id || idx}>
           <div style={{minWidth:0}}>
            <strong>{n.label}</strong>
            <small>{n.href}</small>
           </div>
           <span className={`snapshot-pill ${n.enabled===false?'muted':''}`}>{n.enabled===false?'Hidden':'Visible'}</span>
          </div>
         ))}
        </div>
       )}
      </div>
     </div>
    </Modal>
   )}

   {pendingRestore && (
    <Modal
     title="Restore deployment snapshot"
     onClose={()=>!restoring&&setPendingRestore(null)}
     actions={
      <>
       <button type="button" className="btn btn-outline" disabled={restoring} onClick={()=>setPendingRestore(null)}>Cancel</button>
       <button type="button" className="btn btn-danger" disabled={restoring} onClick={confirmRestore}>
        {restoring?'Restoring…':'Restore snapshot'}
       </button>
      </>
     }
    >
     <p>
      Restore <strong>{pendingRestore.name}</strong> (<code>{pendingRestore.hash}</code>)? This will replace all current pages, navigation links, and site settings with this snapshot and immediately update the public website.
     </p>
    </Modal>
   )}
  </div>
 );
}

function App() {
 const [route,setRoute]=useState(window.location.pathname);
 const [store,setStore]=useState({pages:[],templates:[],navigation:[],settings:defaultSettings,activities:[],deployments:[],viewHistory:[]});
 const [currentUser,setCurrentUser]=useState(null);
 const [loading,setLoading]=useState(true);
 const [loadError,setLoadError]=useState('');
 const [toastText,setToastText]=useState('');
 const [confirm,setConfirm]=useState(null);
 const [builderId,setBuilderId]=useState(()=>new URLSearchParams(window.location.search).get('edit'));
 const [builderTemplate,setBuilderTemplate]=useState(()=>new URLSearchParams(window.location.search).get('template'));
 const [publicMode,setPublicMode]=useState(!window.location.pathname.startsWith('/admin'));
 const viewedInMemoryRef=useRef(new Map());
 const lastCmsFetchRef=useRef(0);

 const toast=useCallback((msg)=>{
  setToastText(msg);
  window.clearTimeout(window.__cashToast);
  window.__cashToast=window.setTimeout(()=>setToastText(''),3000);
 },[]);

 const fetchCms=useCallback(async()=>{
  setLoadError('');
  try {
   lastCmsFetchRef.current=Date.now();
   const data=await cmsApi.getBootstrap();
   setCurrentUser(data.user||null);
   setStore({
    pages:data.pages||[],
    templates:data.templates||[],
    navigation:data.navigation||[],
    settings:data.settings||defaultSettings,
    activities:data.activities||[],
    deployments:data.deployments||[],
    viewHistory:data.viewHistory||[],
   });
  } catch (err) {
   setLoadError(err.message||'Unable to connect to the CMS database.');
  } finally {
   setLoading(false);
  }
 },[]);

 useEffect(()=>{fetchCms()},[fetchCms]);

 useEffect(()=>{
   if(loading||(currentUser&&currentUser.role!=='Customer'))return;
  if(route.startsWith('/admin')||route==='/login'||route==='/register'||route==='/confirmation')return;
  const normalizedRoute=route==='/'?'/':route.replace(/\/+$/,'')||'/';
  const matchedPage=store.pages.find(p=>p.slug===normalizedRoute&&p.status==='Published');
  if(!matchedPage)return;

  const now=Date.now();
  const memTs=viewedInMemoryRef.current.get(matchedPage.id)||0;
  if(now-memTs<VIEW_DEDUP_TTL_MS||hasRecentClientView(matchedPage.id))return;

  viewedInMemoryRef.current.set(matchedPage.id,now);
  markClientView(matchedPage.id);

  let cancelled=false;
  cmsApi.recordPageView(matchedPage.slug).then(res=>{
   if(cancelled)return;
   if(res&&typeof res.views==='number'){
    setStore(s=>({
     ...s,
     pages:s.pages.map(p=>p.id===matchedPage.id?{...p,views:res.views}:p),
    }));
   }
  }).catch(()=>{
   viewedInMemoryRef.current.delete(matchedPage.id);
  });

  return()=>{cancelled=true;};
 },[loading,currentUser,route,store.pages]);

 useEffect(()=>{
  if(loading||!currentUser)return;
  if(route!=='/admin'&&route!=='/admin/pages')return;
  if(Date.now()-lastCmsFetchRef.current<1500)return;
  fetchCms();
 },[route,currentUser,loading,fetchCms]);

 useEffect(()=>{
  if(loading||!currentUser)return;
  if(route!=='/admin'&&route!=='/admin/pages')return;
  const onFocus=()=>{
   if(Date.now()-lastCmsFetchRef.current<1500)return;
   fetchCms();
  };
  window.addEventListener('focus',onFocus);
  return()=>window.removeEventListener('focus',onFocus);
 },[route,currentUser,loading,fetchCms]);

 useEffect(()=>{
  const pop=()=>{
   setRoute(window.location.pathname);
   setPublicMode(!window.location.pathname.startsWith('/admin'));
   if(window.location.pathname==='/admin/builder'){
    const params=new URLSearchParams(window.location.search);
    setBuilderId(params.get('edit'));
    setBuilderTemplate(params.get('template'));
   }else{
    setBuilderId(null);
    setBuilderTemplate(null);
   }
  };
  window.addEventListener('popstate',pop);
  return()=>window.removeEventListener('popstate',pop);
 },[]);

 useEffect(()=>{
  if(route.startsWith('/admin'))setPublicMode(false);
  else setPublicMode(true);
 },[route]);

 useEffect(()=>{
  if(store.settings?.accent){
   document.documentElement.style.setProperty('--indigo',store.settings.accent);
  }
  if(store.settings?.siteName){
   document.title=`${store.settings.siteName} — Website & Publishing Studio`;
  }
 },[store.settings]);

 const go=(to)=>{
  const [path,query]=to.split('?');
  history.pushState({},'',path+(query?'?'+query:''));
  setRoute(path);
  setPublicMode(!path.startsWith('/admin'));
  if(path==='/admin/builder'){
   const params=new URLSearchParams(query||'');
   setBuilderId(params.get('edit'));
   setBuilderTemplate(params.get('template'));
  }else{
   setBuilderId(null);
   setBuilderTemplate(null);
  }
  window.scrollTo(0,0);
 };

 const recordActivity=useCallback(async(label)=>{
  try {
   const created=await cmsApi.createActivity(label,currentUser?.name||'Team');
   setStore(s=>({...s,activities:[created,...s.activities].slice(0,20)}));
  } catch {
   // Activity log failure should not block primary action
  }
 },[currentUser]);

 const handleAuthSuccess=async(user,targetPath)=>{
  setCurrentUser(user);
  await fetchCms();
  const safeTarget = isSafeInternalPath(targetPath) ? targetPath : '/admin';
  go(safeTarget);
  toast(`Signed in as ${user.name} (${user.role})`);
 };

 const handleSignOut=async()=>{
  try {
   await authApi.logout();
  } catch {
   // Clear local state even if session already expired
  }
  setCurrentUser(null);
  await fetchCms();
  toast('Signed out');
   if(route.startsWith('/admin')||route==='/login'||route==='/register'){
   go('/login');
   }else if(route==='/account'||route.startsWith('/customer/')){
    go('/customer/login');
  }
 };

 const handleCreatePage=async({title,template})=>{
  try {
   const tplObj = store.templates.find(t=>t.name===template || t.id===template);
   const content = buildTemplateContent(tplObj?.id || template, title);
   const created=await cmsApi.createPage({title,template:tplObj?.name || template,content});
   setStore(s=>({...s,pages:[...s.pages,created]}));
   recordActivity(`Created ${created.title} page`);
   toast(`Created draft “${created.title}” with ${content.sections.length} starter sections`);
   return true;
  } catch (err) {
   toast(err.message||'Failed to create page');
   return false;
  }
 };

 const handleTogglePublish=async(page)=>{
  const nextStatus=page.status==='Published'?'Draft':'Published';
  try {
   const updated=await cmsApi.updatePage(page.id,{status:nextStatus});
   setStore(s=>({...s,pages:s.pages.map(p=>p.id===updated.id?updated:p)}));
   recordActivity(`${nextStatus==='Published'?'Published':'Unpublished'} ${updated.title}`);
   toast(nextStatus==='Published'?`Published “${updated.title}”`:`Unpublished “${updated.title}”`);
  } catch (err) {
   toast(err.message||'Failed to update page status');
  }
 };

 const handleDeletePage=async(page)=>{
  try {
   await cmsApi.deletePage(page.id);
   setStore(s=>({...s,pages:s.pages.filter(p=>p.id!==page.id)}));
   recordActivity(`Deleted ${page.title}`);
   toast(`Deleted “${page.title}”`);
  } catch (err) {
   toast(err.message||'Failed to delete page');
  }
 };

 const handleSavePage=async(id,payload,publish)=>{
  try {
   const updated=await cmsApi.updatePage(id,payload);
   setStore(s=>({...s,pages:s.pages.map(p=>p.id===updated.id?updated:p)}));
   recordActivity(`${publish?'Published':'Saved'} ${updated.title} ${publish?'from builder':'draft'}`);
   toast(publish?'Page published to the live site':'Draft saved to database');
  } catch (err) {
   toast(err.message||'Failed to save page');
  }
 };

 const handleAddNav=async(payload)=>{
  try {
   const created=await cmsApi.createNavigation(payload);
   setStore(s=>({...s,navigation:[...s.navigation,created]}));
   recordActivity(`Added navigation link ${created.label}`);
   toast('Navigation link saved');
  } catch (err) {
   toast(err.message||'Failed to add navigation link');
  }
 };

 const handleUpdateNav=async(id,payload)=>{
  try {
   const updated=await cmsApi.updateNavigation(id,payload);
   setStore(s=>({...s,navigation:s.navigation.map(n=>n.id===updated.id?updated:n)}));
   toast('Navigation updated');
  } catch (err) {
   toast(err.message||'Failed to update navigation');
  }
 };

 const handleReorderNav=async(orderedIds)=>{
  try {
   const reordered=await cmsApi.reorderNavigation(orderedIds);
   setStore(s=>({...s,navigation:reordered}));
   toast('Navigation order saved');
  } catch (err) {
   toast(err.message||'Failed to reorder navigation');
  }
 };

 const handleDeleteNav=async(item)=>{
  try {
   await cmsApi.deleteNavigation(item.id);
   setStore(s=>({...s,navigation:s.navigation.filter(n=>n.id!==item.id)}));
   recordActivity(`Removed navigation link ${item.label}`);
   toast('Navigation link removed');
  } catch (err) {
   toast(err.message||'Failed to remove navigation link');
  }
 };

 const handleSaveSettings=async(form)=>{
  try {
   const saved=await cmsApi.updateSettings(form);
   setStore(s=>({...s,settings:saved}));
   recordActivity('Updated site settings');
   toast('Site settings saved');
  } catch (err) {
   toast(err.message||'Failed to save settings');
  }
 };

 const handleCreateDeployment=async()=>{
  try {
   const created=await cmsApi.createDeployment();
   setStore(s=>({...s,deployments:[created,...s.deployments]}));
   recordActivity(`Published snapshot ${created.hash}`);
   toast('Deployment snapshot saved');
  } catch (err) {
   toast(err.message||'Failed to record deployment snapshot');
  }
 };

 const handleRestoreDeployment=async(deployment)=>{
  try {
   const restored=await cmsApi.restoreDeployment(deployment.id);
   setStore(s=>({
    ...s,
    pages:restored.pages||[],
    navigation:restored.navigation||[],
    settings:restored.settings||defaultSettings,
    activities:restored.activities||s.activities,
   }));
   toast(`Restored snapshot ${deployment.hash}`);
   return true;
  } catch (err) {
   toast(err.message||'Failed to restore deployment snapshot');
   return false;
  }
 };

 const confirmAction=(message,action)=>setConfirm({message,action});

 if(loading){
  return <div style={{minHeight:'100vh',display:'grid',placeItems:'center',fontFamily:'var(--font-sans)',color:'#666'}}>Loading workspace…</div>;
 }
 if(loadError){
  return <div style={{minHeight:'100vh',display:'grid',placeItems:'center',padding:24}}><div className="panel" style={{maxWidth:420,textAlign:'center'}}><h2>Could not load CMS data</h2><p style={{color:'#666',fontSize:13,margin:'10px 0 18px'}}>{loadError}</p><button className="btn btn-primary" onClick={()=>{setLoading(true);fetchCms();}}>Retry</button></div></div>;
 }

 const admin=route.startsWith('/admin');
  if(admin&&currentUser?.role==='Customer'){
   return (
    <div className="auth-wrap">
     <section className="auth-story">
      <Brand/>
      <h1>Customer access stays separate.</h1>
      <p>CashPlus customer accounts cannot open the team-only Admin Studio.</p>
     </section>
     <main className="auth-main">
      <div className="auth-card">
       <span className="eyebrow">Signed in as a customer</span>
       <h2>Admin Studio is for the team</h2>
       <p>Sign out of your customer profile before using a separate team account.</p>
       <div style={{display:'grid',gap:10}}>
        <button type="button" className="btn btn-primary" onClick={()=>go('/account')}>Return to my account</button>
        <button type="button" className="btn btn-outline" onClick={handleSignOut}>Sign out</button>
       </div>
      </div>
     </main>
    </div>
   );
  }
 if(admin&&!currentUser){
  const requested = route + (window.location.search || '');
  return (
   <>
    <AuthPage
     key="admin-gate"
     register={false}
     go={go}
     user={null}
     onAuthSuccess={handleAuthSuccess}
     onSignOut={handleSignOut}
     redirectTo={requested}
     requireAdminNotice
    />
    {toastText&&<div role="status" className="toast">{toastText}</div>}
   </>
  );
 }
 if(route==='/admin/builder')return <><BuilderView key={`${builderId||'default'}-${builderTemplate||'none'}`} pages={store.pages} templates={store.templates} settings={store.settings} onSavePage={handleSavePage} onMediaActivity={recordActivity} toast={toast} go={go} initialId={builderId} initialTemplate={builderTemplate}/>{toastText&&<div role="status" className="toast">{toastText}</div>}</>;
 if(admin) {
  const pages=store.pages;let view;
  if(route==='/admin')view=<AdminHome pages={pages} templates={store.templates} activities={store.activities} viewHistory={store.viewHistory} go={go} user={currentUser}/>;
  else if(route==='/admin/pages')view=<PagesView pages={pages} templates={store.templates} onCreatePage={handleCreatePage} onTogglePublish={handleTogglePublish} onDeletePage={handleDeletePage} go={go} confirmAction={confirmAction} user={currentUser}/>;
  else if(route==='/admin/templates')view=<TemplatesView templates={store.templates} toast={toast} go={go}/>;
  else if(route==='/admin/media')view=<MediaView toast={toast} onMediaActivity={recordActivity} user={currentUser}/>;
  else if(route==='/admin/navigation')view=<NavigationView navigation={store.navigation} onAddNav={handleAddNav} onUpdateNav={handleUpdateNav} onReorderNav={handleReorderNav} onDeleteNav={handleDeleteNav} toast={toast}/>;
  else if(route==='/admin/users')view=<UsersView user={currentUser} toast={toast} confirmAction={confirmAction} onUserActivity={recordActivity} go={go}/>;
  else if(route==='/admin/settings')view=<SettingsView settings={store.settings} onSaveSettings={handleSaveSettings} user={currentUser} toast={toast} onPasswordActivity={recordActivity}/>;
  else if(route==='/admin/deployment')view=<DeploymentView pages={pages} deployments={store.deployments} activities={store.activities} onCreateDeployment={handleCreateDeployment} onRestoreDeployment={handleRestoreDeployment} toast={toast}/>;
  else view=<AdminHome pages={pages} templates={store.templates} activities={store.activities} viewHistory={store.viewHistory} go={go} user={currentUser}/>;
  return <><AdminShell route={route} publicMode={publicMode} onPublic={()=>go('/')} settings={store.settings} user={currentUser} onSignOut={handleSignOut}>{view}</AdminShell>{confirm&&<Modal title="Please confirm" onClose={()=>setConfirm(null)} actions={<><button className="btn btn-outline" onClick={()=>setConfirm(null)}>Cancel</button><button className="btn btn-danger" onClick={()=>{confirm.action();setConfirm(null)}}>Confirm</button></>}><p>{confirm.message}</p></Modal>}{toastText&&<div role="status" className="toast">{toastText}</div>}</>;
 }
  if(route==='/customer/login'||route==='/customer/register'){
   return (
    <>
     <CustomerAuthPage
      key={route}
      register={route==='/customer/register'}
      go={go}
      user={currentUser}
      onAuthSuccess={handleAuthSuccess}
      onSignOut={handleSignOut}
     />
     {toastText&&<div role="status" className="toast">{toastText}</div>}
    </>
   );
  }
  if(route==='/account'){
   if(!currentUser){
    return <CustomerAuthPage register={false} go={go} user={null} onAuthSuccess={handleAuthSuccess} onSignOut={handleSignOut}/>;
   }
   return <CustomerAccountPage user={currentUser} go={go} onSignOut={handleSignOut}/>;
  }
  const inviteRegistration=route==='/register'&&(
   new URLSearchParams(window.location.search).has('invite')||
   new URLSearchParams(window.location.search).get('team')==='1'
  );
  if(route==='/register'&&!inviteRegistration){
   return <CustomerAuthPage register go={go} user={currentUser} onAuthSuccess={handleAuthSuccess} onSignOut={handleSignOut}/>;
  }
  if(route==='/login'||route==='/register'){
  const nextParam = new URLSearchParams(window.location.search).get('next');
  return (
   <>
    <AuthPage
     key={route}
     register={route==='/register'}
     go={go}
     user={currentUser}
     onAuthSuccess={handleAuthSuccess}
     onSignOut={handleSignOut}
     redirectTo={isSafeInternalPath(nextParam) ? nextParam : '/admin'}
    />
    {toastText&&<div role="status" className="toast">{toastText}</div>}
   </>
  );
 }
  if(route==='/confirmation')return <div className="public-wrap"><PublicNav links={store.navigation} settings={store.settings} onSwitch={()=>go('/admin')} onAccount={()=>go('/account')} user={currentUser} onSignOut={handleSignOut}/><ConfirmationPage/><Footer settings={store.settings} links={store.navigation}/></div>;
 const homePage=store.pages.find(p=>p.slug==='/'&&p.status==='Published');
  return <div className="public-wrap"><PublicNav links={store.navigation} settings={store.settings} onSwitch={()=>go('/admin')} onAccount={()=>go('/account')} user={currentUser} onSignOut={handleSignOut}/>{route==='/'?<HomePage settings={store.settings} page={homePage}/>:<InfoPage route={route} settings={store.settings} pages={store.pages}/>}<Footer settings={store.settings} links={store.navigation}/>{toastText&&<div role="status" className="toast">{toastText}</div>}</div>;
}

export default App;
