import React, { useEffect, useRef } from 'react';

interface OtpCodeBoxesProps {
  value: string;
  onChange: (nextOtp: string) => void;
  disabled?: boolean;
  hasError?: boolean;
  length?: number;
  label?: string;
}

export const OtpCodeBoxes: React.FC<OtpCodeBoxesProps> = ({
  value,
  onChange,
  disabled = false,
  hasError = false,
  length = 6,
  label = '6-digit OTP',
}) => {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] || '');

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const updateDigitAt = (index: number, digit: string) => {
    const next = Array.from({ length }, (_, idx) => (idx === index ? digit : value[idx] || ''));
    onChange(next.join('').slice(0, length));
  };

  const handleChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      updateDigitAt(index, '');
      return;
    }

    if (cleaned.length > 1) {
      const merged = Array.from({ length }, (_, idx) => {
        if (idx >= index && idx - index < cleaned.length) {
          return cleaned[idx - index];
        }
        return value[idx] || '';
      }).join('');
      onChange(merged.slice(0, length));
      const nextFocusIndex = Math.min(length - 1, index + cleaned.length);
      inputRefs.current[nextFocusIndex]?.focus();
      return;
    }

    updateDigitAt(index, cleaned);
    if (index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      if (digits[index]) {
        event.preventDefault();
        updateDigitAt(index, '');
        return;
      }
      if (index > 0) {
        event.preventDefault();
        updateDigitAt(index - 1, '');
        inputRefs.current[index - 1]?.focus();
      }
      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
      return;
    }

    if (event.key === 'ArrowRight' && index < length - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (index: number, event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    event.preventDefault();
    const startIndex = pasted.length >= length ? 0 : index;
    const next = Array.from({ length }, (_, idx) => {
      if (idx >= startIndex && idx - startIndex < pasted.length) {
        return pasted[idx - startIndex];
      }
      return value[idx] || '';
    }).join('');
    onChange(next.slice(0, length));
    const focusIndex = Math.min(length - 1, startIndex + pasted.length - 1);
    inputRefs.current[focusIndex]?.focus();
  };

  return (
    <div className="space-y-2">
      <span className="auth-label block">{label}</span>
      <div
        className="grid grid-cols-6 gap-2 sm:gap-2.5"
        role="group"
        aria-label="Enter 6-digit verification code"
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={1}
            disabled={disabled}
            value={digit}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={(e) => handlePaste(index, e)}
            onFocus={(e) => e.currentTarget.select()}
            aria-label={`OTP digit ${index + 1} of ${length}`}
            aria-invalid={hasError}
            className={`h-12 w-full rounded-[10px] border bg-white text-center text-lg font-semibold text-slate-900 tabular-nums outline-none transition-all focus:ring-2 disabled:bg-slate-50 disabled:opacity-60 ${
              hasError
                ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
                : 'border-slate-300 focus:border-[#0c3976] focus:ring-[#0c3976]/15'
            }`}
          />
        ))}
      </div>
    </div>
  );
};
