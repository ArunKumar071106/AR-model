import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
const Page =
  location.pathname.replace(/\/$/, "") === "/admin"
    ? lazy(() => import("./pages/Admin"))
    : lazy(() => import("./pages/Menu"));
createRoot(document.querySelector("#root")).render(
  <Suspense fallback={<p>Opening Creamy Bites…</p>}>
    <Page />
  </Suspense>,
);
