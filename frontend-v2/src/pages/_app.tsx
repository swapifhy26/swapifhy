import "../styles/globals.css";
import type { AppProps } from "next/app";
import { Layout } from "../components/Layout";
import { Loader } from "../components/ui/Loader";
import { useEffect, useState, useRef } from "react";
import { API_URL } from "../lib/api";
import MaintenancePage from "../components/MaintenancePage";
import OfflinePage from "../components/OfflinePage";
import { useRouter } from "next/router";

export default function App({ Component, pageProps }: AppProps) {
    const [isMaintenance, setIsMaintenance] = useState(false);
    const [maintenanceRemark, setMaintenanceRemark] = useState("");
    const [maintenanceEndTime, setMaintenanceEndTime] = useState<string | null>(null);
    const [isOffline, setIsOffline] = useState(false);
    const [isRouteBarVisible, setIsRouteBarVisible] = useState(false);
    const [isRouteLoaderVisible, setIsRouteLoaderVisible] = useState(false);
    const routeDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const router = useRouter();
    const isAdminRoute = router.pathname.startsWith("/admin");

    useEffect(() => {
        if (typeof window !== "undefined") {
            if ("serviceWorker" in navigator) {
                navigator.serviceWorker.register("/sw.js").catch((err) => {
                    console.log("SW registration skipped:", err);
                });
            }

            setIsOffline(!navigator.onLine);
            const handleOnline = () => setIsOffline(false);
            const handleOffline = () => setIsOffline(true);
            window.addEventListener("online", handleOnline);
            window.addEventListener("offline", handleOffline);
            return () => {
                window.removeEventListener("online", handleOnline);
                window.removeEventListener("offline", handleOffline);
            };
        }
    }, []);

    // Route change progress bar + delayed full Loader overlay for slower transitions
    useEffect(() => {
        const handleStart = (url: string) => {
            if (url === router.asPath) return;
            setIsRouteBarVisible(true);
            if (routeDelayTimerRef.current) clearTimeout(routeDelayTimerRef.current);
            routeDelayTimerRef.current = setTimeout(() => {
                setIsRouteLoaderVisible(true);
            }, 180);
        };

        const handleDone = () => {
            if (routeDelayTimerRef.current) {
                clearTimeout(routeDelayTimerRef.current);
                routeDelayTimerRef.current = null;
            }
            setIsRouteBarVisible(false);
            setIsRouteLoaderVisible(false);
        };

        router.events.on("routeChangeStart", handleStart);
        router.events.on("routeChangeComplete", handleDone);
        router.events.on("routeChangeError", handleDone);
        return () => {
            if (routeDelayTimerRef.current) clearTimeout(routeDelayTimerRef.current);
            router.events.off("routeChangeStart", handleStart);
            router.events.off("routeChangeComplete", handleDone);
            router.events.off("routeChangeError", handleDone);
        };
    }, [router]);

    useEffect(() => {
        const checkHealth = async () => {
            try {
                const res = await fetch(`${API_URL}/api/health`);
                const data = await res.json();
                if (data.maintenanceMode) {
                    setIsMaintenance(true);
                    setMaintenanceRemark(data.maintenanceRemark || "");
                    setMaintenanceEndTime(data.maintenanceEndTime || null);
                } else {
                    setIsMaintenance(false);
                }
            } catch {
                // Ignore network errors here
            }
        };

        checkHealth();
        const interval = setInterval(checkHealth, 30000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        const beat = () => {
            const token = localStorage.getItem("swapifhy_token");
            if (!token) return;
            fetch(`${API_URL}/api/chat/heartbeat`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` }
            }).catch(() => {});
        };

        beat();
        const interval = setInterval(beat, 25000);
        return () => clearInterval(interval);
    }, []);

    if (isOffline) {
        return <OfflinePage />;
    }

    if (isMaintenance && !isAdminRoute) {
        return <MaintenancePage remark={maintenanceRemark} endTime={maintenanceEndTime} />;
    }

    return (
        <>
            {isRouteBarVisible && (
                <div className="fixed top-0 left-0 right-0 h-[3px] z-[999] bg-slate-200/40 dark:bg-white/10 overflow-hidden pointer-events-none">
                    <div className="w-1/2 h-full bg-gradient-to-r from-sky-500 via-cyan-400 to-indigo-600 animate-beam-travel" />
                </div>
            )}
            {isRouteLoaderVisible && <Loader message="Opening page..." />}
            <Layout>
                <Component {...pageProps} />
            </Layout>
        </>
    );
}
