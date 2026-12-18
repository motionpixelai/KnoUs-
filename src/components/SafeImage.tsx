import React, {useEffect, useState} from 'react';
import {Users} from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  compact?: boolean;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  compact = false,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    if (compact) {
      return (
        <div
          role="img"
          aria-label={alt}
          className={`flex items-center justify-center bg-[#1C1A24] text-[#D8B4FE] font-display font-bold text-sm ${className}`}
        >
          {fallbackLabel || alt.slice(0, 1).toUpperCase()}
        </div>
      );
    }
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1C1A24] to-[#0B0B0D] text-[#C4A7F5] p-6 text-center ${className}`}
      >
        <Users className="w-8 h-8 mb-2 opacity-80" />
        <span className="text-sm font-medium text-white/80">{fallbackLabel || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
