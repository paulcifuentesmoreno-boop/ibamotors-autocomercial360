/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0b0d12', 900: '#0b0d12', 800: '#141821', 700: '#1e2430' },
        navy: { DEFAULT: '#D9161F', 600: '#CB071D', 500: '#E43A1E', 400: '#F2611D' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
}
