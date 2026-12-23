/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        peppa: {
          pink: '#FF7BAC',
          'pink-dark': '#E6538A',
          'pink-soft': '#FFE3EE',
          sky: '#5CC8FF',
          'sky-dark': '#2B9FD9',
          'sky-soft': '#E0F4FF',
          butter: '#FFD15C',
          'butter-dark': '#E5A823',
          'butter-soft': '#FFF6D6',
          mint: '#5CE1A0',
          'mint-dark': '#2FB577',
          'mint-soft': '#DDFBEB',
          berry: '#B388FF',
          'berry-dark': '#8757E0',
          'berry-soft': '#F0E8FF',
          cream: '#FFFBF2',
          cocoa: '#4B362C',
        },
      },
      fontFamily: {
        rounded: [
          'Fredoka',
          'Nunito',
          '"PingFang SC"',
          '"Hiragino Maru Gothic ProN"',
          '"Microsoft YaHei"',
          'system-ui',
          'sans-serif',
        ],
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(-4deg)' },
          '50%': { transform: 'rotate(4deg)' },
        },
        'pop-in': {
          '0%': { opacity: '0', transform: 'scale(0.82) translateY(14px)' },
          '70%': { opacity: '1', transform: 'scale(1.04) translateY(-2px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        'bounce-soft': {
          '0%, 100%': { transform: 'translateY(0) scale(1)' },
          '50%': { transform: 'translateY(-6px) scale(1.04)' },
        },
      },
      animation: {
        float: 'float 3.4s ease-in-out infinite',
        wiggle: 'wiggle 1.8s ease-in-out infinite',
        'pop-in': 'pop-in 0.34s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'bounce-soft': 'bounce-soft 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
