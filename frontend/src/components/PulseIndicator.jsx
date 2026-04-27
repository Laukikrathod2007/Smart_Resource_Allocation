import React from 'react';

const PulseIndicator = ({ color = 'primary', size = 'md' }) => {
  const colors = {
    primary: 'bg-primary',
    secondary: 'bg-secondary',
    tertiary: 'bg-primary-container',
    error: 'bg-error',
    success: 'bg-green-500'
  };

  const sizes = {
    sm: 'w-2 h-2',
    md: 'w-3 h-3',
    lg: 'w-4 h-4'
  };

  return (
    <div className={`relative flex items-center justify-center ${sizes[size]}`}>
      <div className={`absolute ${sizes[size]} rounded-full ${colors[color]} animate-pulse-indicator opacity-40`}></div>
      <div className={`relative ${sizes[size]} rounded-full ${colors[color]}`}></div>
    </div>
  );
};

export default PulseIndicator;
