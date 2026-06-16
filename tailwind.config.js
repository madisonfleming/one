/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          "sans-serif",
        ],
      },
      colors: {
        finance: {
          bg: "#0B0614",
          surface: "#140D22",
          card: "#1A1028",
          border: "#2A1B3D",
          muted: "#9CA3AF",
          purple: "#8B5CF6",
          pink: "#EC4899",
          teal: "#14B8A6",
          red: "#F43F5E",
        },
      },
      boxShadow: {
        card: "0 0 0 1px rgba(139, 92, 246, 0.08), 0 8px 32px rgba(0, 0, 0, 0.35)",
      },
    },
  },
  plugins: [],
};
