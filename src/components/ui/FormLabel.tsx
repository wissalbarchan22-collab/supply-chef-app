import React from 'react';

interface FormLabelProps {
  htmlFor?: string;
  children: React.ReactNode;
}

export default function FormLabel({ htmlFor, children }: FormLabelProps) {
  // Convert text to title case
  const titleCase = (str: string) => {
    return str
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  };

  return (
    <label
      htmlFor={htmlFor}
      className="block text-[14px] leading-5 font-semibold text-[#111827] mb-2"
    >
      {typeof children === 'string' ? titleCase(children) : children}
    </label>
  );
}