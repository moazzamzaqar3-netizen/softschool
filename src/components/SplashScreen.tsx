import React, { useEffect } from 'react';
import { SchoolSettings } from '../types/school';
import { SchoolLogo } from './SchoolLogo';

interface SplashScreenProps {
  settings: SchoolSettings;
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ settings, onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      className="min-h-screen w-full bg-[#5F0F1C] text-white flex flex-col items-center justify-center p-6 text-center"
      role="status"
      aria-label={`Loading ${settings.schoolName}`}
    >
      <div className="bg-white rounded-full p-2.5 shadow-lg mb-5">
        <SchoolLogo
          customLogoDataUrl={settings.customLogoDataUrl}
          schoolName={settings.schoolShortName}
          size="lg"
        />
      </div>
      <h1 className="text-xl sm:text-2xl font-extrabold tracking-wide max-w-2xl uppercase">
        {settings.schoolName}
      </h1>
      <p className="mt-1.5 text-xs sm:text-sm text-rose-100 uppercase tracking-wider">
        {settings.address}
      </p>
      <p className="mt-2 text-xs font-mono text-rose-200/90">
        Affi. No.: {settings.affiliationNo} · UDISE Code: {settings.udiseCode}
      </p>
      <div className="mt-8 w-44 h-1 rounded-full bg-white/20 overflow-hidden">
        <div className="h-full w-2/3 bg-white rounded-full animate-pulse" />
      </div>
      <p className="mt-3 text-xs text-rose-200">
        Opening Principal Workspace · Session {settings.academicSession}
      </p>
      <button
        type="button"
        onClick={onComplete}
        className="mt-6 text-xs text-rose-100/80 hover:text-white underline cursor-pointer"
      >
        Skip
      </button>
    </div>
  );
};
