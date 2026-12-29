import React from "react";
import { createRoot } from "react-dom/client";
import "../styles.css";
import "./index.css";
import "./legacy-bridge.js";
import { MobileNavigation } from "./components/mobile-navigation";

function App() {
  return <MobileNavigation />;
}

const root = document.getElementById("mobile-navigation-root");
if (root) createRoot(root).render(<App />);
