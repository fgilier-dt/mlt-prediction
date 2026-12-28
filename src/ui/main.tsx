import React from "react";
import { createRoot } from "react-dom/client";
import { AppRoot } from "@dynatrace/strato-components/core";
import { App } from "./app/App";
import { LangProvider } from "./app/i18n";
import "./app/styles.css";

createRoot(document.getElementById("root")!).render(
  <AppRoot>
    <LangProvider><App /></LangProvider>
  </AppRoot>
);
