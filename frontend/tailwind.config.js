/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#0B0E14",
        surface: "#131720",
        border: "#232838",
        "text-primary": "#E4E7EC",
        "text-muted": "#7C8494",
        accent: "#5B8DEF",
        risk: {
          low: "#3FB950",
          medium: "#D4A72C",
          high: "#DB6B2A",
          critical: "#E5484D",
        },
      },
      fontFamily: {
        sans: ["IBM Plex Sans", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "monospace"],
      },
    },
  },
  plugins: [],
}
