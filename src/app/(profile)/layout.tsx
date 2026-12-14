import { JsonLd, organization, website } from "@/lib/seo";
import { SiteChrome } from "../(home2)/SiteChrome";

// Public profiles (/@username) use the homepage header and footer.
export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteChrome>
      <JsonLd data={[organization(), website()]} />
      {children}
    </SiteChrome>
  );
}
