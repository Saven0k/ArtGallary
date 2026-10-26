import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { useLanguage } from '../../../hooks/useLanguage';
import { claimAnnouncement, respondToAnnouncement, type Announcement } from '../../../api/announcements/main.api';
import AnnouncementCard from './AnnouncementCard';
import { announcementTranslations } from './lang';

const AnnouncementDrawer = () => {
    const { user, isLoading } = useAuth();
    const { language } = useLanguage();
    const { pathname } = useLocation();
    const [current, setCurrent] = useState<{ userId: number; item: Announcement } | null>(null);
    const opened = useRef<number | null>(null);
    const dialog = useRef<HTMLDialogElement>(null);
    const userId = user?.id;
    const blocked = /^\/(?:admin|login|register|reset-password)(?:\/|$)/.test(pathname);
    const visible = !blocked && !isLoading && current?.userId === userId ? current?.item : null;

    useEffect(() => {
        if (!userId || isLoading || blocked) {
            opened.current = null;
            setCurrent(null);
            return;
        }
        if (opened.current !== userId) opened.current = null;
        const controller = new AbortController();
        let pending = false;
        const check = async () => {
            if (
                pending ||
                opened.current ||
                document.visibilityState === 'hidden' ||
                document.querySelector('dialog[open], [role="dialog"]') ||
                document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')
            )
                return;
            pending = true;
            try {
                const item = await claimAnnouncement(controller.signal);
                if (item && !controller.signal.aborted) {
                    opened.current = userId;
                    setCurrent({ userId, item });
                }
            } catch {
                return;
            } finally {
                pending = false;
            }
        };
        void check();
        const timer = setInterval(() => void check(), 60000);
        const onFocus = () => {
            void check();
        };
        document.addEventListener('visibilitychange', onFocus);
        return () => {
            controller.abort();
            clearInterval(timer);
            document.removeEventListener('visibilitychange', onFocus);
        };
    }, [userId, isLoading, blocked]);

    useEffect(() => {
        if (!visible || !dialog.current) return;
        const element = dialog.current;
        const previous = document.body.style.overflow;
        element.showModal();
        document.body.style.overflow = 'hidden';
        return () => {
            element.close();
            document.body.style.overflow = previous;
        };
    }, [visible]);

    const close = (answered = false) => {
        if (visible && !answered) void respondToAnnouncement(visible.id, 'dismissed').catch(() => undefined);
        opened.current = null;
        setCurrent(null);
    };
    if (!visible) return null;
    return (
        <dialog
            ref={dialog}
            className="announcement-drawer"
            aria-labelledby="announcement-title"
            onCancel={(event) => {
                event.preventDefault();
                close();
            }}
            onClick={(event) => {
                if (event.target === event.currentTarget) close();
            }}
        >
            <div className="announcement-drawer__inner">
                <div className="announcement-drawer__toolbar">
                    <button
                        className="announcement-drawer__close"
                        type="button"
                        aria-label={announcementTranslations[language].close}
                        onClick={() => close()}
                    >
                        <X size={22} aria-hidden="true" />
                    </button>
                </div>
                <AnnouncementCard
                    key={`${userId}-${visible.id}`}
                    announcement={visible}
                    language={language}
                    onClose={close}
                />
            </div>
        </dialog>
    );
};

export default AnnouncementDrawer;
