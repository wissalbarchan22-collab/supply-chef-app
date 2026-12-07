/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        switzer: ['Switzer', 'system-ui', 'sans-serif'],
      },
      colors: {
        'green-primary': '#22C55E',
        'green-dark': '#166534',
        'green-light': '#DCFCE7',
        'gray-light': '#F6F7F6',
        'blue-primary': '#4169CC',
        'blue-light': '#E0EAF9',
        'yellow-primary': '#EAB308',
        'yellow-light': '#FEF9C3',
        'red-primary': '#EF4444',
        'red-light': '#FEE2E2',
      },
      animation: {
        'spin-slow': 'spin 3s linear infinite',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'bounce-slow': 'bounce 3s infinite',
      },
      boxShadow: {
        'inner-lg': 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)',
      },
      transitionProperty: {
        'height': 'height',
        'spacing': 'margin, padding',
      },
      zIndex: {
        '60': '60',
        '70': '70',
        '80': '80',
        '90': '90',
        '100': '100',
      },
      screens: {
        'xs': '480px',
      },
      typography: {
        DEFAULT: {
          css: {
            a: {
              color: '#22C55E',
              '&:hover': {
                color: '#166534',
              },
            },
          },
        },
      },
    },
  },
  plugins: [],
  safelist: [
    // Status colors
    'bg-green-50',
    'bg-yellow-50',
    'bg-red-50',
    'bg-blue-50',
    'bg-gray-50',
    'text-green-800',
    'text-yellow-800',
    'text-red-800',
    'text-blue-800',
    'text-gray-800',
    'border-green-200',
    'border-yellow-200',
    'border-red-200',
    'border-blue-200',
    'border-gray-200',
  ],
};