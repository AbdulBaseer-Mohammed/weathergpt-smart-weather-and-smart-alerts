/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          bg: '#F7FBF8',
          surface: '#FFFFFF',
          green: '#21865B',
          greenDark: '#176645',
          mint: '#E9F7EF',
          sky: '#75C8EA',
          softBlue: '#EAF5FC',
          ink: '#183A30',
          muted: '#71827B',
        },
      },
      boxShadow: {
        soft: '0 10px 30px rgba(24, 58, 48, 0.06)',
        card: '0 4px 20px rgba(33, 134, 91, 0.08)',
        elevated: '0 18px 44px rgba(24, 58, 48, 0.11)',
      },
    },
  },
  plugins: [],
};
