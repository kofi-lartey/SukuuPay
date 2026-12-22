import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Compass, LifeBuoy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  HELPDESK_PHONE,
  NAV_LINKS,
  ROUTES,
  roleLabel,
  visibleAdminNav,
  visibleDashboardNav,
} from '../utils/constants';

/**
 * The path, shortened from the middle so both ends stay readable.
 *
 * `/admin/revenue/series?period=ytd` has to survive the truncation as a path a
 * reader can still act on, so the head (which says *where*) and the tail (which
 * says *what*) are kept and only the middle is elided. A leading slice would
 * render eight school modules as identical prefixes.
 */
const shortenPath = (pathname) => {
  const value = pathname || '';
  if (value.length <= 64) return value;
  return `${value.slice(0, 40)}…${value.slice(-20)}`;
};

/**
 * Where a lost visitor goes next, per shell.
 *
 * This is the whole reason the component takes a `variant`. A 404 inside the
 * school console that offered marketing links was sending a bursar out of the
 * app to look at a website, and one inside the platform console offering
 * `/features` was worse — those links are for people deciding whether to buy
 * the product, and a platform admin already runs it.
 *
 * The module pills come from the same `visible*Nav` helpers the rail uses, so
 * the exits can never name a module the rail is hiding from this role.
 */
const exitsFor = (variant, role) => {
  if (variant === 'admin') {
    return {
      eyebrow: '404',
      heading: 'That console module does not exist',
      blurb: 'The platform console has five modules. Pick one below, or go back to the platform overview.',
      primary: { to: ROUTES.ADMIN, label: 'Platform overview' },
      modules: visibleAdminNav('super_admin').flatMap((group) => group.items),
    };
  }

  if (variant === 'app') {
    return {
      eyebrow: '404',
      heading: 'We couldn’t find that module',
      blurb: 'The module may have been renamed, or the link may be out of date. Your work is not affected.',
      primary: { to: ROUTES.DASHBOARD, label: 'Back to dashboard' },
      modules: visibleDashboardNav(role).flatMap((group) => group.items),
    };
  }

  if (variant === 'pay') {
    /*
     * The page a parent lands on from an SMS link. There is no account here and
     * no shell to inherit, so this is the one variant with nothing to offer but
     * contact: the token is the only credential involved, there is no console to
     * link to, and a footer of product links under a dead fee link reads as
     * advertising at the worst possible moment.
     *
     * `ROUTES.CONTACT` rather than a bursar's phone number, because a wrong
     * contact route is honest and an unassigned number is not — see
     * `HELPDESK_PHONE` in constants.js.
     */
    return {
      eyebrow: 'Link expired',
      heading: 'This fee link is no longer valid',
      blurb:
        'Payment links are single-use and expire. If you were sent this by SMS, ask the school to send a fresh link — your account is unaffected either way.',
      primary: { to: ROUTES.CONTACT, label: 'Contact the school' },
      modules: [],
      variant,
    };
  }

  return {
    eyebrow: '404',
    heading: 'We couldn’t find that page',
    blurb: 'The link may be out of date. The pages below cover everything SukuuPay does.',
    primary: { to: ROUTES.HOME, label: 'Back to home' },
    modules: NAV_LINKS,
    variant,
  };
};

/**
 * Catch-all for unmatched routes.
 *
 * Previously a bad path rendered the bare chrome around an empty `<main>`, which
 * looked like a rendering bug rather than a missing page. Then the catch-all was
 * moved inside the `AppChrome` route group to fix that — which fixed the
 * marketing pages and quietly broke the other two shells, because a match under
 * `/dashboard` or `/pay` fell through to *this* route and arrived wearing the
 * marketing navbar and a footer of product links. Each guarded subtree now
 * carries its own catch-all; this component's job is to render correctly inside
 * whichever one matched.
 *
 * The other thing worth stating: the attempted path is shown. "We couldn't find
 * that page" reads as *the site is broken*; "we couldn't find `/dashboard/repotrs`"
 * reads as *I clicked the wrong thing*, and the second one is almost always the
 * truth. It is the single highest-value line on the page.
 */
const NotFound = ({ variant = 'marketing' }) => {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const config = exitsFor(variant, user?.role);
  const attempted = shortenPath(pathname);

  // In-shell the shell already supplies the way out, the navigation and the
  // background, so the panel is compact. Everything else — marketing and the pay
  // link — renders standalone and carries all three, because there is no shell
  // behind those routes to inherit anything from.
  const inShell = variant === 'app' || variant === 'admin';

  const panel = (
    <section className="relative isolate overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_28px_80px_-36px_rgba(15,55,35,0.28)]">
      <div className="grid lg:grid-cols-[0.82fr_1.18fr]">
        <div className="relative flex min-h-52 flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0d6b3b] via-[#0b5b32] to-[#073d24] p-7 text-white sm:min-h-64 sm:p-10 lg:min-h-full">
          <div aria-hidden="true" className="absolute -right-16 -top-20 h-64 w-64 rounded-full border border-white/10" />
          <div aria-hidden="true" className="absolute -right-4 -top-8 h-40 w-40 rounded-full border border-white/10" />
          <div aria-hidden="true" className="absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-white/[0.04]" />
          <div className="relative flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-white/70">
            <Compass className="h-4 w-4" aria-hidden="true" />
            SukuuPay · {config.eyebrow}
          </div>
          <div className="relative mt-8 flex items-end justify-between lg:mt-16">
            <span aria-hidden="true" className="font-display text-[6.5rem] font-black leading-[0.8] tracking-[-0.09em] text-white sm:text-[8rem]">
              404
            </span>
            <span aria-hidden="true" className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10 backdrop-blur-sm sm:h-14 sm:w-14">
              <Compass className="h-6 w-6 sm:h-7 sm:w-7" />
            </span>
          </div>
        </div>

        <div className={`relative px-6 py-8 sm:px-10 sm:py-10 ${inShell ? 'lg:px-9' : 'lg:px-12 lg:py-14'}`}>
          <p aria-hidden="true" className="text-xs font-extrabold uppercase tracking-[0.2em] text-brand-700">
            Let’s get you back on track
          </p>
          <h1 className={`mt-3 font-display font-extrabold leading-tight tracking-tight text-ink ${inShell ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'}`}>
            {config.heading}
          </h1>

          {attempted && attempted !== '/' && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Requested address</p>
              <code className="mt-1 block break-all font-mono text-[13px] font-semibold text-slate-700">
                {attempted}
              </code>
            </div>
          )}

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600">{config.blurb}</p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              to={config.primary.to}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-brand-900/15 transition hover:-translate-y-0.5 hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700/40 focus-visible:ring-offset-2"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {config.primary.label}
            </Link>

            {variant === 'marketing' && user && (
              <Link
                to={user.role === 'super_admin' ? ROUTES.ADMIN : ROUTES.DASHBOARD}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 transition hover:border-brand-200 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700/40"
              >
                {user.role === 'super_admin' ? 'Platform console' : 'Your dashboard'}
                <span className="ml-1.5 text-[11px] font-semibold text-slate-400">{roleLabel(user.role)}</span>
              </Link>
            )}
          </div>

          {config.modules.length > 0 && (
            <div className="mt-8 border-t border-slate-100 pt-5">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-slate-400">Or jump to a section</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {config.modules.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700/40"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-slate-100 pt-5">
            <Link
              to={ROUTES.CONTACT}
              className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 transition hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700/40"
            >
              <LifeBuoy className="h-4 w-4" aria-hidden="true" />
              Report a broken link
            </Link>
            {HELPDESK_PHONE && (
              <p className="text-xs font-semibold text-slate-400">
                Need help? Call {HELPDESK_PHONE}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );

  if (inShell) {
    // The shell already supplies the background, the rail and the width.
    return <div className="py-8 sm:py-12">{panel}</div>;
  }

  return (
    <div className="relative min-h-[70vh] overflow-hidden bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-50 via-slate-50 to-white">
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-20 h-72 w-72 rounded-full bg-emerald-100/50 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-amber-100/40 blur-3xl" />
      <div className="relative mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">{panel}</div>
    </div>
  );
};

export default NotFound;