import { Link, useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const DashboardSubNav = () => {
    const { pathname } = useLocation();
    const { language, t } = useLanguage();

    const simpleLabel = language === 'hi' ? 'किसान सरल मोड' : language === 'mr' ? 'किसान सोपा मोड' : 'SIMPLE MODE';
    const kisanHubLabel = language === 'hi' ? 'किसान स्मार्ट हब' : language === 'mr' ? 'किसान स्मार्ट केंद्र' : 'KISAN HUB';

    const links = [
        { to: '/dashboard/simple', label: simpleLabel },
        { to: '/dashboard/air', label: t('dashboardSubNav.air') },
        { to: '/dashboard/water', label: t('dashboardSubNav.water') },
        { to: '/dashboard/plant', label: t('dashboardSubNav.plant') },
        { to: '/dashboard/pest', label: t('dashboardSubNav.pest') },
        { to: '/dashboard/kisan-hub', label: kisanHubLabel },
    ];

    return (
        <div className="sub-nav">
            <div className="nav-links2">
                {links.map((link) => (
                    <Link
                        key={link.to}
                        to={link.to}
                        className={pathname === link.to ? 'active' : ''}
                    >
                        {link.label}
                    </Link>
                ))}
            </div>
        </div>
    );
};

export default DashboardSubNav;
