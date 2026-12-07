import React from 'react';
import type { BodySystemId } from '../../types/bodyverse';

interface AnatomicalMiniIconProps {
  systemId: BodySystemId;
  className?: string;
}

export const AnatomicalMiniIcon: React.FC<AnatomicalMiniIconProps> = ({
  systemId,
  className = 'w-10 h-10',
}) => {
  switch (systemId) {
    case 'cardiovascular':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="21" stroke="rgba(239,68,68,0.28)" strokeWidth="1.2" />
          <path
            d="M24 38C24 38 11 30 11 20.5C11 16 14.5 13 18.5 13C21 13 23 14.4 24 16.3C25 14.4 27 13 29.5 13C33.5 13 37 16 37 20.5C37 30 24 38 24 38Z"
            fill="rgba(239,68,68,0.18)"
            stroke="#F87171"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M14 24H19L21.2 19.5L23.8 28.5L26.2 22.2L28 24H34"
            stroke="#FCA5A5"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'respiratory':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="21" stroke="rgba(56,189,248,0.28)" strokeWidth="1.2" />
          <path d="M24 10V20M24 20L19 24M24 20L29 24" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M21 20.5C16.5 20.5 12 24.5 12 30.5C12 34 14.5 36 17.5 36C19.8 36 21.5 34.4 21.5 31.5V22.5"
            fill="rgba(56,189,248,0.16)"
            stroke="#38BDF8"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M27 20.5C31.5 20.5 36 24.5 36 30.5C36 34 33.5 36 30.5 36C28.2 36 26.5 34.4 26.5 31.5V22.5"
            fill="rgba(56,189,248,0.16)"
            stroke="#38BDF8"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'muscular':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="21" stroke="rgba(245,158,11,0.28)" strokeWidth="1.2" />
          <path
            d="M15 35C15 26 18 16 24 13C30 16 33 26 33 35"
            fill="rgba(245,158,11,0.15)"
            stroke="#FBBF24"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path d="M19 19C22 23 22 28 19 33" stroke="#FCD34D" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M24 16V34" stroke="#F59E0B" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M29 19C26 23 26 28 29 33" stroke="#FCD34D" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'skeletal':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="21" stroke="rgba(148,163,184,0.32)" strokeWidth="1.2" />
          <path d="M24 11V37" stroke="#E2E8F0" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M15 17C18 15.5 30 15.5 33 17" stroke="#CBD5E1" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M14 22.5C18 21 30 21 34 22.5" stroke="#CBD5E1" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M16 28C19 26.8 29 26.8 32 28" stroke="#CBD5E1" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M18 35.5C20 33.5 28 33.5 30 35.5" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'digestive':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="21" stroke="rgba(20,184,166,0.3)" strokeWidth="1.2" />
          <path
            d="M22 11V16C22 17.8 27.5 18 29 21.5C30.2 24.2 27.5 26.8 24 26.8C19.5 26.8 16.5 28.5 17 31.2C17.4 33.4 20.5 34.5 25 34.5C29 34.5 30.5 36.2 29.5 38"
            stroke="#2DD4BF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse cx="26" cy="21" rx="4.5" ry="3.2" fill="rgba(45,212,191,0.18)" />
        </svg>
      );

    case 'nervous':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="21" stroke="rgba(139,92,246,0.32)" strokeWidth="1.2" />
          <path
            d="M24 12C18.5 12 15 15.5 15 19.5C15 22.8 17.5 25 21 25.5V36M24 12C29.5 12 33 15.5 33 19.5C33 22.8 30.5 25 27 25.5V36"
            fill="rgba(139,92,246,0.16)"
            stroke="#A78BFA"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="24" cy="19" r="2.2" fill="#C4B5FD" />
          <circle cx="19" cy="18.5" r="1.5" fill="#38BDF8" />
          <circle cx="29" cy="18.5" r="1.5" fill="#38BDF8" />
        </svg>
      );
  }
};
