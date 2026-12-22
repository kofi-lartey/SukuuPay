const TeacherPageHeader = ({
  eyebrow = 'Teacher workspace',
  title,
  description,
  icon: Icon,
  children,
}) => (
  <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0d6b3b] via-[#0b5b32] to-[#073d24] px-5 py-5 text-white shadow-lg shadow-[#0d6b3b]/10 sm:px-7 sm:py-6">
    <div className="pointer-events-none absolute -right-10 -top-20 h-56 w-56 rounded-full border-[26px] border-white/[0.06]" />
    <div className="pointer-events-none absolute -bottom-24 right-24 h-44 w-44 rounded-full bg-white/[0.04]" />
    <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/65">
            {eyebrow}
          </p>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">{title}</h1>
          {description && (
            <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-white/75 sm:text-[13px]">
              {description}
            </p>
          )}
        </div>
      </div>
      {children && (
        <div className="relative flex shrink-0 items-center gap-2 sm:pl-3">
          {children}
        </div>
      )}
    </div>
  </header>
);

export default TeacherPageHeader;
