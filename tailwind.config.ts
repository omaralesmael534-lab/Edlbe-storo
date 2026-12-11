import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: "#05050A",
          900: "#0B0B14",
          800: "#121222",
          700: "#1B1B32",
        },
        neon: {
          blue: "#38BDF8",
          cyan: "#06B6D4",
          gold: "#F59E0B",
        },
      },
      boxShadow: {
        "neon-blue": "0 0 24px rgba(56, 189, 248, 0.35)",
        "neon-gold": "0 0 20px rgba(245, 158, 11, 0.3)",
      },
      backgroundImage: {
        "luxury-gradient": "linear-gradient(135deg, rgba(37,99,235,0.20), rgba(6,182,212,0.12))",
      },
    },
  },
  plugins: [],
};

export default config;
