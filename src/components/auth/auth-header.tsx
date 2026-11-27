type AuthHeaderProps = {
  title: string;
  subtitle?: string;
};

/** Title block for auth forms: the page's single `h1` + one-line subtitle. */
export function AuthHeader({ title, subtitle }: AuthHeaderProps) {
  return (
    <header className="mb-8">
      <h1 className="font-display text-fluid-xl leading-tight font-bold tracking-[-0.01em] text-balance text-ink">{title}</h1>
      {subtitle ? <p className="mt-2 text-body leading-relaxed text-pretty text-muted-foreground">{subtitle}</p> : null}
    </header>
  );
}
