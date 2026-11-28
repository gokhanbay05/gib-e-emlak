import React from 'react';
import { cn } from '../../lib/utils';
import '../../css/core/Input.css';

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
  rightElement?: React.ReactNode;
  pill?: boolean;
  inputSize?: 'sm' | 'md' | 'lg';
  multiline?: boolean;
  rows?: number;
  showCharCount?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = 'text',
      label,
      error,
      icon,
      rightElement,
      pill = false,
      inputSize = 'md',
      multiline = false,
      rows = 3,
      showCharCount = false,
      ...props
    },
    ref,
  ) => {
    const currentLen =
      typeof props.value === 'string' ? props.value.length : 0;
    const maxLen = props.maxLength;
    const isNearLimit =
      typeof maxLen === 'number' && maxLen > 0 && currentLen >= maxLen;

    return (
      <div className="input-container">
        {(label || (showCharCount && typeof maxLen === 'number')) && (
          <div className="input-label-row">
            {label ? <label className="input-label">{label}</label> : <span />}
            {showCharCount && typeof maxLen === 'number' && (
              <span
                className={cn(
                  'input-char-count',
                  isNearLimit && 'is-limit',
                )}
              >
                {currentLen}/{maxLen}
              </span>
            )}
          </div>
        )}

        <div className="input-wrapper">
          {icon && <div className="input-icon-left">{icon}</div>}

          {multiline ? (
            <textarea
              rows={rows}
              maxLength={maxLen}
              className={cn(
                'input-field',
                'input-textarea',
                error && 'has-error',
                className,
              )}
              value={props.value}
              onChange={
                props.onChange as unknown as React.ChangeEventHandler<HTMLTextAreaElement>
              }
              placeholder={props.placeholder}
              disabled={props.disabled}
            />
          ) : (
            <input
              ref={ref}
              type={type}
              className={cn(
                'input-field',
                inputSize !== 'md' && `input-${inputSize}`,
                pill && 'input-pill',
                Boolean(icon) && 'input-has-icon-left',
                Boolean(rightElement) && 'input-has-right',
                Boolean(error) && 'has-error',
                className,
              )}
              {...props}
            />
          )}

          {rightElement && (
            <div className="input-right-element">{rightElement}</div>
          )}
        </div>

        {error && <span className="input-error-text">{error}</span>}
      </div>
    );
  },
);

Input.displayName = 'Input';
export default Input;
