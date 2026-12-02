import type { ReactNode } from "react";

export function PageHeader({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children?: ReactNode;
}) {
  return (
    <header className="space-y-2 pt-6 pb-4">
      <h1 className="text-2xl font-bold text-brand md:text-3xl">{title}</h1>
      {intro && <p className="text-lg text-muted-foreground">{intro}</p>}
      {children}
    </header>
  );
}
