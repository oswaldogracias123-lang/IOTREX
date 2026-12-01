import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { AiScanProvider } from './context/AiScanContext';
import ProtectedRoute from './components/ProtectedRoute';
import AskIotrexVoice from './components/AskIotrexVoice';
import OfflineLiteBanner from './components/OfflineLiteBanner';

const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/About'));
const Monitoring = lazy(() => import('./pages/Monitoring'));
const Contact = lazy(() => import('./pages/Contact'));
const DashboardLanding = lazy(() => import('./pages/DashboardLanding'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const AirPollutionDashboard = lazy(() => import('./dashboard/air_pollution/air'));
const WaterQualityDashboard = lazy(() => import('./dashboard/waterquality/WaterQualityDashboard'));
const PlantHealthDashboard = lazy(() => import('./dashboard/plantgrowth_disease/plant'));
const PestDetectionDashboard = lazy(() => import('./dashboard/pest_detection/pd'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Profile = lazy(() => import('./pages/Profile'));
const KisanHub = lazy(() => import('./pages/KisanHub'));
const KisanSimpleMode = lazy(() => import('./pages/KisanSimpleMode'));
const IpConfig = lazy(() => import('./pages/IpConfig'));

function App() {
    return (
        <LanguageProvider>
            <AuthProvider>
                <AiScanProvider>
                    <BrowserRouter>
                        <OfflineLiteBanner />
                        <Suspense fallback={<div style={{ padding: '40px', textAlign: 'center', color: '#14532d', fontWeight: 600 }}>Loading IOTREX...</div>}>
                            <Routes>
                            <Route path="/" element={<Home />} />
                            <Route path="/about" element={<About />} />
                            <Route path="/monitoring" element={<Monitoring />} />
                            <Route path="/contact" element={<Contact />} />
                            <Route path="/dashboard" element={<DashboardLanding />} />
                            <Route path="/login" element={<Login />} />
                            <Route path="/register" element={<Register />} />
                            <Route
                                path="/notifications"
                                element={
                                    <ProtectedRoute>
                                        <Notifications />
                                    </ProtectedRoute>
                                }
                            />
                            <Route
                                path="/profile"
                                element={
                                    <ProtectedRoute>
                                        <Profile />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/dashboard/simple"
                                element={
                                    <ProtectedRoute>
                                        <KisanSimpleMode />
                                    </ProtectedRoute>
                                }
                            />
                            <Route
                                path="/dashboard/air"
                                element={
                                    <ProtectedRoute>
                                        <AirPollutionDashboard />
                                    </ProtectedRoute>
                                }
                            />
                            <Route
                                path="/dashboard/water"
                                element={
                                    <ProtectedRoute>
                                        <WaterQualityDashboard />
                                    </ProtectedRoute>
                                }
                            />
                            <Route
                                path="/dashboard/plant"
                                element={
                                    <ProtectedRoute>
                                        <PlantHealthDashboard />
                                    </ProtectedRoute>
                                }
                            />
                            <Route
                                path="/dashboard/pest"
                                element={
                                    <ProtectedRoute>
                                        <PestDetectionDashboard />
                                    </ProtectedRoute>
                                }
                            />
                            <Route
                                path="/dashboard/weather"
                                element={<Navigate to="/dashboard/pest" replace />}
                            />
                            <Route
                                path="/plant"
                                element={
                                    <ProtectedRoute>
                                        <PlantHealthDashboard />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/dashboard/kisan-hub"
                                element={
                                    <ProtectedRoute>
                                        <KisanHub />
                                    </ProtectedRoute>
                                }
                            />

                            {/* Hidden Diagnostic & Hardware 3-Way Network Configuration Routes */}
                            <Route
                                path="/dashboard/ipconfig"
                                element={<IpConfig />}
                            />
                            <Route
                                path="/ipconfig"
                                element={<IpConfig />}
                            />

                            <Route path="*" element={<Navigate to="/" replace />} />
                            </Routes>
                        </Suspense>
                        <AskIotrexVoice />
                    </BrowserRouter>
                </AiScanProvider>
            </AuthProvider>
        </LanguageProvider>
    );
}

export default App;
