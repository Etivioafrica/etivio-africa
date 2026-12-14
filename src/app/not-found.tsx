import { SiteChrome } from "./(home2)/SiteChrome";
import { NotFoundContent } from "@/components/site/NotFoundContent";

export const metadata = { title: "Page not found | Etivio", robots: { index: false } };

export default function NotFound() {
  return (
    <SiteChrome>
      <NotFoundContent />
    </SiteChrome>
  );
}
