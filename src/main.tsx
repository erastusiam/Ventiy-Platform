import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { DataProvider } from "./lib/store";
import Colours from "./pages/Colours";
import Heal from "./pages/Heal";
import Home from "./pages/Home";
import Insights from "./pages/Insights";
import Journal from "./pages/Journal";
import Sanctuary from "./pages/Sanctuary";
import VentPage from "./pages/Vent";
import "./styles.css";
import "./places.css";
import "./redesign.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DataProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="vent" element={<VentPage />} />
            <Route path="colours" element={<Colours />} />
            <Route path="insights" element={<Insights />} />
            <Route path="heal" element={<Heal />} />
            <Route path="journal" element={<Journal />} />
            <Route path="sanctuary" element={<Sanctuary />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </DataProvider>
  </StrictMode>,
);
