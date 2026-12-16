const brand = {
  '50': '#f0f5ff',
  '100': '#e3edff',
  '200': '#c7dcff',
  '300': '#a6c7ff',
  '400': '#83b2fc',
  '500': '#427cd3',
  '600': '#2355a9',
  '700': '#17458F',
  '800': '#10356f',
  '900': '#10294f',
  '950': '#0d203c'
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        matte: {
          950: '#090A0C',
          900: '#111317',
          850: '#16191E',
          800: '#1C1D20',
          700: '#2A2F39',
        },
        storm: {
          50: '#F3F4F6',
          100: '#E6E9EE',
          200: '#CFD5DF',
          300: '#B0B8C5',
          400: '#858E9E',
          500: '#5A6068',
          600: '#49505C',
          700: '#353B45',
          800: '#242931',
          900: '#1C1D20',
        },
        brand,
      },
    },
  },
  plugins: [],
};
