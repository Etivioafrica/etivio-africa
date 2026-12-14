import { SiteChrome } from "../(home2)/SiteChrome";
import "./legal.css";

// Privacy, terms and refunds use the homepage header and footer.
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteChrome>
      <div className="et-legal">
        <article className="et-legal-doc">{children}</article>
      </div>
    </SiteChrome>
  );
}
