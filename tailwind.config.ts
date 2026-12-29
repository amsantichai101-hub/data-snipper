import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        excel: {
          green: "#217346",
          greenDark: "#185C37",
          greenLight: "#E6F4EA",
          ribbon: "#F3F2F1",
          border: "#D4D4D4",
          header: "#F8F9FA",
          selection: "#E8F2EC",
        },
        snip: {
          text: "#2563EB",
          sum: "#7C3AED",
          validation: "#16A34A",
          exception: "#DC2626",
          table: "#0D9488",
        },
      },
      fontFamily: {
        sans: ["Segoe UI", "Inter", "Sarabun", "system-ui", "sans-serif"],
        mono: ["Consolas", "JetBrains Mono", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
