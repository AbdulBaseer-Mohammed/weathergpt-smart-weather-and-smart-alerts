/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#050b1a',
          900: '#09132b',
          800: '#0f1f42',
          700: '#172c59',
        },
      },
      boxShadow: {
        glow: '0 0 30px rgba(34, 211, 238, 0.16)',
        'glow-blue': '0 0 36px rgba(59, 130, 246, 0.22)',
      },
    },
  },
  plugins: [],
};
