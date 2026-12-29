/** @type {import("tailwindcss").Config} */
export default {
  content: ["./index.html", "./app.js", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: { extend: { colors: { aria: { bg: "var(--bg)", surface: "var(--surface)", text: "var(--text)", muted: "var(--muted)", accent: "var(--accent)" } } } },
  corePlugins: { preflight: false },
  plugins: [],
};
