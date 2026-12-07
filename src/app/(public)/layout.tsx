import { JsonLd, organization, website } from "@/lib/seo";
import { SiteChrome } from "../(home2)/SiteChrome";

// Marketplace and info pages use the homepage header and footer.
// Contact + social links now live in the homepage footer (SiteFooter).
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteChrome>
      <JsonLd data={[organization(), website()]} />
      {children}
    </SiteChrome>
  );
}
