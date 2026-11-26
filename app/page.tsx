import { MomentsFeed } from "@/components/moments-feed";
import Script from "next/script";

const siteBeian = process.env.NEXT_PUBLIC_SITE_BEIAN || null;
const displayVoidIcon = process.env.DISPLAY_VOID_ICON === "true";
export default function Home() {
  return (
    <div>
      <MomentsFeed displayVoidIcon={displayVoidIcon} />
      {siteBeian && (
        <>
          <div id="site-beian">
            <a href="https://beian.miit.gov.cn/" className="fixed bottom-0 left-0 right-0 p-4 text-xs text-gray-400">{siteBeian}</a>
          </div>
          <Script id="remove-beian-on-non-cn-domain" strategy="afterInteractive">
            {`const removeBeian = () => {
  if (!location.hostname.endsWith(".cn")) document.getElementById("site-beian")?.remove();
};
if (document.readyState === "complete") removeBeian();
else window.addEventListener("load", removeBeian, { once: true });`}
          </Script>
        </>
      )}
    </div>
  );
}
