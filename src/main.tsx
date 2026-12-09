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
import { Privacy, Terms } from "./pages/Legal";
import LiveChat from "./pages/live/Chat";
import Lobby from "./pages/live/Lobby";
import LiveRoom from "./pages/live/Room";
import Sanctuary from "./pages/Sanctuary";
import VentPage from "./pages/Vent";
import "./styles.css";
import "./places.css";
import "./redesign.css";
import "./live.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DataProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="vent" element={<VentPage />} />
            <Route path="live" element={<Lobby />} />
            <Route path="live/room/:id" element={<LiveRoom />} />
            <Route path="live/chat/:id" element={<LiveChat />} />
            <Route path="colours" element={<Colours />} />
            <Route path="insights" element={<Insights />} />
            <Route path="heal" element={<Heal />} />
            <Route path="journal" element={<Journal />} />
            <Route path="sanctuary" element={<Sanctuary />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="terms" element={<Terms />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </DataProvider>
  </StrictMode>,
);
