import { MomentsFeed } from "@/components/moments-feed";
import Script from "next/script";

const siteBeianICP = process.env.NEXT_PUBLIC_SITE_ICP || null;
const siteBeianGongAn = process.env.NEXT_PUBLIC_SITE_GONGAN || null;
const siteBeianOwner = process.env.NEXT_PUBLIC_SITE_OWNER || null;
const displayVoidIcon = process.env.DISPLAY_VOID_ICON === "true";
const currentYear = new Date().getFullYear();
const digitsOnly = (input: string): string => input.replace(/\D/g, "");
export default function Home() {
  return (
    <div>
      <MomentsFeed displayVoidIcon={displayVoidIcon} />
      {siteBeianICP && (
        <>
          {/* <div id="site-beian">
            <a href="https://beian.miit.gov.cn/" className="fixed bottom-0 left-0 right-0 p-4 text-xs text-gray-400">{siteBeian}</a>
          </div> */}
          <div className="border-t border-gray-700 bg-gray-950" id="site-beian">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
              <div
                className="w-full text-center text-sm text-[#aaaaaa]"
              >
                <p>
                  Copyright © {currentYear} {siteBeianOwner}. 保留所有权利.
                </p>
                <p className="my-[5px]">
                  <a
                    href="https://beian.miit.gov.cn"
                    target="_blank"
                    className="text-[#aaaaaa] no-underline"
                  >
                    {siteBeianICP}
                  </a>
                </p>
                <p className="my-[5px]">
                  <a
                    href={
                      "http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=" +
                      digitsOnly(siteBeianGongAn || "")
                    }
                    target="_blank"
                    className="text-[#aaaaaa] no-underline"
                  >
                    {siteBeianGongAn}
                  </a>
                </p>
              </div>
            </div>
          </div>
          <Script
            id="remove-beian-on-non-cn-domain"
            strategy="afterInteractive"
          >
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
