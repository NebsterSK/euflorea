import { createInertiaApp } from '@inertiajs/react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';
import SiteLayout from '@/layouts/site-layout';
import { plumHex } from '@/lib/brand';
import { siteVisitOptions } from '@/lib/view-transitions';

const appName = import.meta.env.VITE_APP_NAME || 'Euflorea';

void createInertiaApp({
    defaults: {
        visitOptions: siteVisitOptions,
    },
    // Public pages get complete titles from the server (laravel/head).
    title: (title) =>
        !title
            ? `${appName} · Svadobný a kvetinový styling`
            : title.includes(appName)
              ? title
              : `${title} · ${appName}`,
    layout: (name) => {
        switch (true) {
            case name.startsWith('site/'):
                return SiteLayout;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                {app}
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: plumHex,
    },
});
