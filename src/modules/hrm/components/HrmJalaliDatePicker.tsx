import React from 'react';
import { JalaliDatePicker } from '../../../components/ui/JalaliDatePicker';
import { isoToJalaliInputValue, jalaliInputValueToIso } from '../hrmDateBridge';

export interface HrmJalaliDatePickerProps {
  id?: string;
  value: string;
  onChange: (nextIsoDate: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  clearable?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Unified Jalali (Shamsi) Date Picker for HRM forms that stores canonical ISO
 * strings (YYYY-MM-DD) for deterministic HRM business rules while displaying
 * and selecting Persian Shamsi dates in the UI.
 */
export const HrmJalaliDatePicker: React.FC<HrmJalaliDatePickerProps> = ({
  id,
  value,
  onChange,
  placeholder = 'انتخاب تاریخ شمسی...',
  ariaLabel = 'انتخاب تاریخ شمسی',
  disabled = false,
  clearable = false,
  size = 'md',
  className = '',
}) => {
  const jalaliValue = isoToJalaliInputValue(value);

  return (
    <JalaliDatePicker
      id={id}
      value={jalaliValue}
      onChange={(nextJalali) => {
        if (!nextJalali) {
          onChange('');
          return;
        }
        const iso = jalaliInputValueToIso(nextJalali);
        if (iso) onChange(iso);
      }}
      placeholder={placeholder}
      ariaLabel={ariaLabel}
      disabled={disabled}
      clearable={clearable}
      size={size}
      className={className}
    />
  );
};
