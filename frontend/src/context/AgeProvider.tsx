import { useEffect, useState, type ReactNode } from 'react';
import { AgeContext } from './contexts';
import { useAuth } from '../hooks/useAuth';
import { canViewAdultArt, GUEST_BIRTH_DATE_KEY } from '../utils/age';
import { AgeVerificationModal } from '../components/ui/AgeVerificationModal/AgeVerificationModal';

const readBirthDate = () => {
    try { return localStorage.getItem(GUEST_BIRTH_DATE_KEY); }
    catch { return null; }
};

export const AgeProvider = ({ children }: { children: ReactNode }) => {
    const { user, isLoading } = useAuth();
    const [birthDate, setBirthDate] = useState(readBirthDate);
    const [requested, setRequested] = useState(false);
    const [today, setToday] = useState(() => new Date());
    useEffect(() => setRequested(false), [user?.id]);
    useEffect(() => {
        const update = () => { setBirthDate(readBirthDate()); setToday(new Date()); };
        window.addEventListener('storage', update);
        window.addEventListener('focus', update);
        const timer = setInterval(() => setToday(new Date()), 60000);
        return () => { window.removeEventListener('storage', update); window.removeEventListener('focus', update); clearInterval(timer); };
    }, []);
    const confirm = (value: string) => {
        setBirthDate(value);
        try { localStorage.setItem(GUEST_BIRTH_DATE_KEY, value); } catch { return; }
    };
    const allowed = canViewAdultArt(user, birthDate, isLoading, today);
    return <AgeContext.Provider value={{ canViewAdult: allowed, isGuest: !user, isLoading, requestVerification: () => setRequested(true) }}>
        {children}
        {requested && !user && !isLoading && !allowed && <AgeVerificationModal onClose={() => setRequested(false)} onConfirm={confirm} />}
    </AgeContext.Provider>;
};
