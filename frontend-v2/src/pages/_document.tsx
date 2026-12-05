import { Html, Head, Main, NextScript } from 'next/document'

export default function Document() {
    return (
        <Html lang="en">
            <Head>
                <meta name="description" content="Learn with people. Not from them. Swapifhy peer skill exchange." />
                <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover" />
                <link rel="manifest" href="/manifest.json?v=3" />
                <meta name="theme-color" content="#f8fafc" />
                <meta name="mobile-web-app-capable" content="yes" />
                <meta name="apple-mobile-web-app-capable" content="yes" />
                <meta name="apple-mobile-web-app-status-bar-style" content="default" />
                <meta name="apple-mobile-web-app-title" content="Swapifhy" />
                <meta name="format-detection" content="telephone=no" />
                <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3" />
                <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=3" />
                <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=3" />
                <link rel="icon" type="image/png" sizes="64x64" href="/favicon.png?v=3" />
                <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png?v=3" />
                <link rel="shortcut icon" href="/favicon.ico?v=3" />
                
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
                <link href="https://fonts.googleapis.com/css2?family=Lexend:wght@400;600;700;800;900&family=Quicksand:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&display=swap" rel="stylesheet" />
            </Head>
            <body className="antialiased bg-background text-foreground font-sans">
                <script
                    dangerouslySetInnerHTML={{
                        __html: `(function(){try{var s=localStorage.getItem('swapifhy_theme');var d=s==='dark';var r=document.documentElement;if(d){r.classList.add('dark');r.classList.remove('light');}else{r.classList.remove('dark');r.classList.add('light');}var m=document.querySelectorAll('meta[name="theme-color"]');var c=d?'#090d16':'#f8fafc';for(var i=0;i<m.length;i++){m[i].setAttribute('content',c);}}catch(e){}})();`
                    }}
                />
                <Main />
                <NextScript />
            </body>
        </Html>
    )
}
