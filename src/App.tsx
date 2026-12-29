import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { ClosetPage } from './features/closet/ClosetPage';
import { AddGarmentPage } from './features/garment/AddGarmentPage';
import { EditGarmentPage } from './features/garment/EditGarmentPage';
import { GarmentDetailPage } from './features/garment/GarmentDetailPage';
import { OutfitEditorPage } from './features/collage/OutfitEditorPage';
import { OutfitDetailPage } from './features/outfits/OutfitDetailPage';
import { OutfitsPage } from './features/outfits/OutfitsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { StatsPage } from './features/stats/StatsPage';
import { TodayPage } from './features/today/TodayPage';
import { WeekPage } from './features/week/WeekPage';
import { WelcomePage } from './features/welcome/WelcomePage';
import { LoginPage } from './features/login/LoginPage';
import { AppShell } from './ui/AppShell';
import { RequireUser } from './ui/RequireUser';
import { UpdateBanner } from './ui/UpdateBanner';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<RequireUser />}>
          <Route element={<AppShell />}>
            <Route index element={<TodayPage />} />
            <Route path="armario" element={<ClosetPage />} />
            <Route path="outfits" element={<OutfitsPage />} />
            <Route path="semana" element={<WeekPage />} />
            <Route path="estadisticas" element={<StatsPage />} />
          </Route>
          <Route path="prenda/nueva" element={<AddGarmentPage />} />
          <Route path="prenda/:id" element={<GarmentDetailPage />} />
          <Route path="prenda/:id/editar" element={<EditGarmentPage />} />
          <Route path="outfit/nuevo" element={<OutfitEditorPage />} />
          <Route path="outfit/:id" element={<OutfitDetailPage />} />
          <Route path="outfit/:id/editar" element={<OutfitEditorPage />} />
          <Route path="ajustes" element={<SettingsPage />} />
        </Route>
        <Route path="ingresar" element={<LoginPage />} />
        <Route path="bienvenida" element={<WelcomePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <UpdateBanner />
    </BrowserRouter>
  );
}
