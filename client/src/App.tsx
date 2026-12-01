import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { SmoothScroll } from './components/SmoothScroll';
import { PageVeil } from './components/PageVeil';
import { ScrollProgress } from './components/ScrollProgress';
import { ScrollRevealInit } from './components/ScrollRevealInit';
import { LanguageGate } from './components/LanguageGate';
import { LanguageToastProvider } from './components/LanguageToast';
import { I18nRemountBoundary } from './components/I18nRemountBoundary';
import { HomePage } from './pages/HomePage';
import { MastersPage } from './pages/MastersPage';
import { BookingLinkPage } from './pages/BookingLinkPage';
import { AdminPage } from './components/AdminPage';
import { Seo } from './components/Seo';

export default function App() {
  return (
    <BrowserRouter>
      <Seo />
      <Routes>
        <Route path="/booking/confirm/:token" element={<BookingLinkPage action="confirm" />} />
        <Route path="/booking/cancel/:token" element={<BookingLinkPage action="cancel" />} />
        <Route path="*" element={<GatedSite />} />
      </Routes>
    </BrowserRouter>
  );
}

function GatedSite() {
  return (
      <LanguageToastProvider>
        <ScrollRevealInit />
        <LanguageGate>
          <I18nRemountBoundary>
            <div className="grain">
              <Routes>
          <Route
            path="/"
            element={
              <SmoothScroll>
                <PageVeil />
                <ScrollProgress />
                <HomePage />
              </SmoothScroll>
            }
          />
          <Route path="/masters" element={<MastersPage />} />
          <Route path="/admin" element={<AdminPage />} />
          {/* Unknown URLs used to render a blank page: send visitors to the home page instead. */}
          <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </I18nRemountBoundary>
        </LanguageGate>
      </LanguageToastProvider>
  );
}
