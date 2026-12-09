import React from 'react';

interface BrandLogoProps {
  className?: string;
  alt?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className, alt = 'Bzead logo' }) => (
  <img src="/logo.png" alt={alt} className={className} />
);
