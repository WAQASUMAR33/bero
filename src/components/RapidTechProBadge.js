'use client';

/**
 * Reusable RAPIDTECHPRO Software Development Company branding badge.
 * Variants:
 *  - 'header': Sleek compact horizontal pill for Admin & Care Worker top headers
 *  - 'sidebar': Compact dark-teal badge designed for Admin & Care Worker sidebars
 *  - 'card': Sleek pill card for login pages & portal selector
 *  - 'footer': Dark footer attribution bar for landing page & dashboards
 */
export default function RapidTechProBadge({ variant = 'card', className = '' }) {
  if (variant === 'header') {
    return (
      <div
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-teal-500/40 shadow-xs shrink-0 ${className}`}
      >
        <div className="w-6 h-6 rounded-md bg-black border border-teal-500/45 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
          <img
            src="/assets/rapidtechpro_logo.png"
            alt="RAPIDTECHPRO Logo"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="leading-none text-left">
          <div className="flex items-center gap-1.5">
            <span className="text-[8px] font-bold uppercase tracking-widest text-teal-400">
              By
            </span>
            <span className="text-[11px] font-extrabold tracking-wider text-white">
              RAPIDTECHPRO
            </span>
          </div>
          <p className="text-[8.5px] text-slate-300 font-medium mt-0.5 hidden sm:block">
            A Software Development Company
          </p>
        </div>
      </div>
    );
  }

  if (variant === 'sidebar') {
    return (
      <div
        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-slate-950 border border-teal-500/30 shadow-xs ${className}`}
      >
        <div className="w-7 h-7 rounded-lg bg-black border border-teal-500/40 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
          <img
            src="/assets/rapidtechpro_logo.png"
            alt="RAPIDTECHPRO Logo"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0 leading-tight">
          <p className="text-[8.5px] font-bold uppercase tracking-widest text-teal-300">
            Developed by
          </p>
          <p className="text-[11px] font-extrabold tracking-wider text-white truncate">
            RAPIDTECHPRO
          </p>
          <p className="text-[9px] text-slate-400 truncate">
            A Software Development Company
          </p>
        </div>
      </div>
    );
  }

  if (variant === 'footer') {
    return (
      <div
        className={`inline-flex items-center gap-3 px-4 py-2 rounded-xl bg-slate-950/90 border border-teal-500/35 shadow-sm ${className}`}
      >
        <div className="w-9 h-9 rounded-lg bg-black border border-teal-500/45 flex items-center justify-center shrink-0 overflow-hidden p-1">
          <img
            src="/assets/rapidtechpro_logo.png"
            alt="RAPIDTECHPRO Logo"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="leading-tight text-left">
          <p className="text-[9px] font-bold uppercase tracking-widest text-teal-400">
            Developed by
          </p>
          <p className="text-xs font-extrabold tracking-wider text-white">
            RAPIDTECHPRO
          </p>
          <p className="text-[10px] text-slate-400">
            A Software Development Company
          </p>
        </div>
      </div>
    );
  }

  // Default 'card' variant for login pages and login-choice
  return (
    <div
      className={`inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-950 border border-teal-500/40 shadow-md ${className}`}
    >
      <div className="w-9 h-9 rounded-xl bg-black border border-teal-500/50 flex items-center justify-center shrink-0 overflow-hidden p-1">
        <img
          src="/assets/rapidtechpro_logo.png"
          alt="RAPIDTECHPRO Logo"
          className="w-full h-full object-contain"
        />
      </div>
      <div className="text-left leading-tight">
        <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-teal-400">
          Developed by
        </p>
        <p className="text-xs font-extrabold tracking-wider text-white">
          RAPIDTECHPRO
        </p>
        <p className="text-[10px] text-slate-300 font-medium">
          A Software Development Company
        </p>
      </div>
    </div>
  );
}
