import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { ClosetPage } from './features/closet/ClosetPage';
import { OutfitsPage } from './features/outfits/OutfitsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { StatsPage } from './features/stats/StatsPage';
import { TodayPage } from './features/today/TodayPage';
import { WeekPage } from './features/week/WeekPage';
import { WelcomePage } from './features/welcome/WelcomePage';
import { AppShell } from './ui/AppShell';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<TodayPage />} />
          <Route path="armario" element={<ClosetPage />} />
          <Route path="outfits" element={<OutfitsPage />} />
          <Route path="semana" element={<WeekPage />} />
          <Route path="estadisticas" element={<StatsPage />} />
        </Route>
        <Route path="ajustes" element={<SettingsPage />} />
        <Route path="bienvenida" element={<WelcomePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
