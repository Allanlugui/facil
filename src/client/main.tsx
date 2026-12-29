/**
 * Facil — Plataforma de Gestão de Facilities.
 * Assinado por Allan Luiz Silveira Lima (ver SIGNATURE.json / docs/ASSINATURA.md).
 */
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { router } from "./app/router";
import { SessionProvider } from "./lib/session";
import { ToastProvider } from "./lib/ui";
import "./styles.css";

declare global {
  interface Window {
    /** Definido por `/boot-splash.js` (index.html): remove o splash com fade. */
    facilBootDone?: () => void;
  }
}

/**
 * Avisa o splash estático de `index.html` depois do primeiro commit do React
 * (dois frames para o navegador pintar a tela montada antes do fade).
 */
function BootDone() {
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => window.facilBootDone?.());
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return null;
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Elemento #root não encontrado.");

createRoot(rootElement).render(
  <StrictMode>
    <ToastProvider>
      <SessionProvider>
        <BootDone />
        <RouterProvider router={router} />
      </SessionProvider>
    </ToastProvider>
  </StrictMode>,
);

// PWA Fase 2: shell offline. Falha silenciosa — sem SW o app segue online.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
