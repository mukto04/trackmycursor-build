'use client';

import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { authInput } from './field-styles';

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  visible: boolean;
  onToggle: () => void;
  showLabel: string;
  hideLabel: string;
};

/**
 * Password field with a show/hide toggle. Presentational only: the form owns
 * `visible` state and every input prop (value, onChange, required…) passes through.
 */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(function PasswordInput(
  { visible, onToggle, showLabel, hideLabel, className, ...props },
  ref,
) {
  return (
    <div className="relative">
      <input ref={ref} type={visible ? 'text' : 'password'} className={cn(authInput, 'pe-12', className)} {...props} />
      <button
        type="button"
        onClick={onToggle}
        aria-label={visible ? hideLabel : showLabel}
        aria-pressed={visible}
        title={visible ? hideLabel : showLabel}
        className="absolute inset-y-0 end-0 grid w-12 cursor-pointer place-items-center text-muted-foreground transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-mint-deep"
      >
        {visible ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
      </button>
    </div>
  );
});
