import type { ReactNode } from 'react';

type EmptyStateProps = {
  icon: ReactNode;
  title: string;
  text: string;
  children?: ReactNode;
};

export function EmptyState({ icon, title, text, children }: EmptyStateProps) {
  return (
    <section className="empty-state">
      <div className="empty-state__art">{icon}</div>
      <h2 className="empty-state__title">{title}</h2>
      <p className="empty-state__text">{text}</p>
      {children}
    </section>
  );
}
