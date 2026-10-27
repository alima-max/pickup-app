import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { TooltipProvider } from "@figma-demos/pickup-design-system";

import { AppShell } from "@/components/app-shell";
import { ColorSchemeSync } from "@/components/color-scheme";
import { RouteSheet } from "@/components/route-sheet";
import HomePage from "@/app/page";
import MapPage from "@/app/map/page";
import SearchPage from "@/app/search/page";
import CategoriesPage from "@/app/categories/page";
import YouPage from "@/app/you/page";
import ItemPage from "@/app/item/[id]/page";
import CheckoutPage from "@/app/checkout/[id]/page";
import DeliveryPage from "@/app/delivery/[orderId]/page";
import SavesPage from "@/app/saves/page";
import SellPage from "@/app/sell/page";
import SellingPage from "@/app/selling/page";
import PurchasesPage from "@/app/purchases/page";
import AccountPage from "@/app/account/page";
import DesignSystemPage from "@/app/design-system/page";

import "maplibre-gl/dist/maplibre-gl.css";
import "@figma-demos/pickup-design-system/fonts.css";
import "@/app/globals.css";

function App() {
  const location = useLocation();
  const backgroundLocation = location.state?.backgroundLocation;

  useEffect(() => {
    document.title = location.pathname === "/design-system"
      ? "Visual Design System — Pickup"
      : "Pickup — Bengaluru";
  }, [location.pathname]);

  return (
    <TooltipProvider>
      <ColorSchemeSync />
      <AppShell>
        <Routes location={backgroundLocation ?? location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/browse" element={<Navigate to="/" replace />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/you" element={<YouPage />} />
          <Route path="/item/:id" element={<ItemPage />} />
          <Route path="/checkout/:id" element={<CheckoutPage />} />
          <Route path="/delivery/:orderId" element={<DeliveryPage />} />
          <Route path="/saves" element={<SavesPage />} />
          <Route path="/saved" element={<Navigate to="/saves" replace />} />
          <Route path="/sell" element={<SellPage />} />
          <Route path="/selling" element={<SellingPage />} />
          <Route path="/purchases" element={<PurchasesPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/design-system" element={<DesignSystemPage />} />
        </Routes>
      </AppShell>
      {backgroundLocation && (
        <Routes>
          <Route path="/search" element={<RouteSheet><SearchPage /></RouteSheet>} />
          <Route path="/categories" element={<RouteSheet><CategoriesPage /></RouteSheet>} />
          <Route path="/you" element={<RouteSheet><YouPage /></RouteSheet>} />
          <Route path="/item/:id" element={<RouteSheet><ItemPage /></RouteSheet>} />
        </Routes>
      )}
    </TooltipProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
