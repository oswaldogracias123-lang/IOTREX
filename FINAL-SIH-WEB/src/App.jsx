import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { AiScanProvider } from './context/AiScanContext';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import About from './pages/About';
import Monitoring from './pages/Monitoring';
import Contact from './pages/Contact';
import DashboardLanding from './pages/DashboardLanding';
import Login from './pages/Login';
import Register from './pages/Register';
import AirPollutionDashboard from './dashboard/air_pollution/air';
import WaterQualityDashboard from './dashboard/waterquality/WaterQualityDashboard';
import PlantHealthDashboard from './dashboard/plantgrowth_disease/plant';
import PestDetectionDashboard from './dashboard/pest_detection/pd';

import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import KisanHub from './pages/KisanHub';
import IpConfig from './pages/IpConfig';
import AskIotrexVoice from './components/AskIotrexVoice';
import OfflineLiteBanner from './components/OfflineLiteBanner';

function App() {
    return (
        <LanguageProvider>
            <AuthProvider>
                <AiScanProvider>
                    <BrowserRouter>
                        <OfflineLiteBanner />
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
                        <AskIotrexVoice />
                    </BrowserRouter>
                </AiScanProvider>
            </AuthProvider>
        </LanguageProvider>
    );
}

export default App;
