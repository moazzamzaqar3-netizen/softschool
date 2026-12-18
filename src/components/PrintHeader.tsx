import React from 'react';
import { SchoolSettings } from '../types/school';
import { SchoolLogo } from './SchoolLogo';

interface PrintHeaderProps {
  settings: SchoolSettings;
  documentTitle: string;
  compact?: boolean;
}

export const PrintHeader: React.FC<PrintHeaderProps> = ({
  settings,
  documentTitle,
  compact = false,
}) => {
  const isBw = settings.printerMode === 'bw';
  return (
    <div
      className={`border-b-2 pb-3 ${isBw ? 'border-slate-900' : 'border-[#7F1D1D]'} ${
        compact ? 'pb-2' : 'pb-3'
      }`}
    >
      <div className="flex items-center gap-3">
        <SchoolLogo
          customLogoDataUrl={settings.customLogoDataUrl}
          schoolName={settings.schoolShortName}
          size={compact ? 'sm' : 'md'}
        />
        <div className="flex-1 text-center">
          <h3
            className={`font-extrabold tracking-tight uppercase leading-tight ${
              isBw ? 'text-slate-900' : 'text-[#7F1D1D]'
            } ${compact ? 'text-sm' : 'text-lg'}`}
          >
            {settings.schoolName}
          </h3>
          <p className={`uppercase font-medium text-slate-700 ${compact ? 'text-[9px]' : 'text-[11px]'}`}>
            {settings.address}
          </p>
          <p className={`text-slate-600 font-mono ${compact ? 'text-[8.5px]' : 'text-[10.5px]'}`}>
            Affi. No.: {settings.affiliationNo} · UDISE Code: {settings.udiseCode} · Ph: {settings.principalPhone} / {settings.managerPhone}
          </p>
          {documentTitle && (
            <p
              className={`mt-1 inline-block px-3 py-0.5 font-bold uppercase tracking-wide ${
                isBw
                  ? 'border border-slate-900 text-slate-900 bg-white'
                  : 'bg-[#7F1D1D] text-white'
              } ${compact ? 'text-[9px]' : 'text-[11px] rounded-xs'}`}
            >
              {documentTitle}
            </p>
          )}
        </div>
        <div className={compact ? 'w-10 shrink-0 hidden sm:block' : 'w-14 shrink-0 hidden sm:block'} aria-hidden="true" />
      </div>
    </div>
  );
};
