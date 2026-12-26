import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <section className={`glass-surface rounded-2xl shadow-card ${className}`}>
      {children}
    </section>
  );
}
